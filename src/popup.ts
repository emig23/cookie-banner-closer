import { browser } from 'wxt/browser';

import {
  getSettings,
  normalizeHost,
  setSiteDisabled,
  statsItem,
  tabOutcomesItem,
  updateSettings,
  type Outcome,
  type Settings,
  type Theme,
} from './storage';

export interface PageStatus {
  text: string;
  tone: Outcome | 'idle';
}

// null for pages the extension can't run on, like chrome:// or the new tab page
export function siteFromUrl(url: string | undefined): string | null {
  if (!url) {
    return null;
  }
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'http:' || protocol === 'https:'
      ? normalizeHost(hostname)
      : null;
  } catch {
    return null;
  }
}

export function getPageStatus(
  settings: Settings,
  site: string | null,
  outcome: Outcome | undefined,
): PageStatus {
  if (!settings.enabled) {
    return { text: 'Extension is off', tone: 'idle' };
  }
  if (!site) {
    return { text: 'Not available on this page', tone: 'idle' };
  }
  if (settings.disabledSites.includes(site)) {
    return { text: 'Turned off for this site', tone: 'idle' };
  }
  if (outcome === 'rejected') {
    return { text: 'Banner rejected', tone: 'rejected' };
  }
  if (outcome === 'hidden') {
    return { text: 'Banner hidden, no reject option', tone: 'hidden' };
  }
  return { text: 'No banner found', tone: 'idle' };
}

export function resolveTheme(
  theme: Theme,
  systemDark: boolean,
): 'dark' | 'light' {
  if (theme === 'system') {
    return systemDark ? 'dark' : 'light';
  }
  return theme;
}

export async function initPopup(doc: Document): Promise<void> {
  const el = <T extends HTMLElement>(id: string) => doc.getElementById(id) as T;

  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const site = siteFromUrl(tab?.url);
  const tabId = tab?.id;

  let settings = await getSettings();
  const systemDark =
    doc.defaultView?.matchMedia?.('(prefers-color-scheme: dark)').matches ??
    true;

  const render = async () => {
    const stats = await statsItem.getValue();
    const outcomes = await tabOutcomesItem.getValue();
    const outcome = tabId === undefined ? undefined : outcomes[tabId];
    const status = getPageStatus(settings, site, outcome);
    const theme = resolveTheme(settings.theme, systemDark);
    const siteOff = site !== null && settings.disabledSites.includes(site);

    doc.documentElement.dataset.theme = theme;
    setPressed(el('enabled'), settings.enabled);
    setPressed(el('hide-notice'), settings.hideNoticeOnly);
    setPressed(el('brightness'), theme === 'dark');
    el('content').classList.toggle('is-off', !settings.enabled);

    el('site').textContent = site ?? '';
    el('site').hidden = site === null;
    el('status-text').textContent = status.text;
    el('status-dot').className = `dot ${status.tone}`;

    const siteButton = el<HTMLButtonElement>('site-toggle');
    siteButton.textContent = siteOff
      ? 'Turn on for this site'
      : 'Turn off for this site';
    siteButton.disabled = !settings.enabled || site === null;

    el('rejected-count').textContent = stats.rejected.toLocaleString();
    el('hidden-count').textContent = stats.hidden.toLocaleString();
  };

  // these change what the page does, so they need a reload
  const changeAndOfferReload = async (change: () => Promise<Settings>) => {
    settings = await change();
    el('reload-bar').hidden = site === null;
    await render();
  };

  el('enabled').addEventListener('click', () =>
    changeAndOfferReload(() => updateSettings({ enabled: !settings.enabled })),
  );
  el('hide-notice').addEventListener('click', () =>
    changeAndOfferReload(() =>
      updateSettings({ hideNoticeOnly: !settings.hideNoticeOnly }),
    ),
  );
  el('site-toggle').addEventListener('click', () => {
    if (site) {
      const siteOff = settings.disabledSites.includes(site);
      void changeAndOfferReload(() => setSiteDisabled(site, !siteOff));
    }
  });

  // only the popup changes, so no reload needed
  el('brightness').addEventListener('click', async () => {
    const current = resolveTheme(settings.theme, systemDark);
    settings = await updateSettings({
      theme: current === 'dark' ? 'light' : 'dark',
    });
    await render();
  });

  el('reload').addEventListener('click', async () => {
    if (tabId !== undefined) {
      await browser.tabs.reload(tabId);
    }
    doc.defaultView?.close();
  });

  // a banner can be closed while the popup is open
  tabOutcomesItem.watch(() => void render());
  statsItem.watch(() => void render());

  await render();
}

function setPressed(button: HTMLElement, pressed: boolean): void {
  button.setAttribute('aria-pressed', String(pressed));
}
