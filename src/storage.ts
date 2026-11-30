import { storage } from 'wxt/utils/storage';

export type Theme = 'system' | 'dark' | 'light';

export interface Settings {
  enabled: boolean;
  hideNoticeOnly: boolean;
  disabledSites: string[];
  theme: Theme;
}

export interface Stats {
  rejected: number;
  hidden: number;
}

export type Outcome = keyof Stats;

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  hideNoticeOnly: true,
  disabledSites: [],
  theme: 'system',
};

// sync follows the user across computers
export const settingsItem = storage.defineItem<Settings>('sync:settings', {
  fallback: DEFAULT_SETTINGS,
});

export const statsItem = storage.defineItem<Stats>('local:stats', {
  fallback: { rejected: 0, hidden: 0 },
});

// what was counted on each tab's current page, cleared when the browser closes
export const tabOutcomesItem = storage.defineItem<Record<string, Outcome>>(
  'session:tabOutcomes',
  { fallback: {} },
);

// fills in settings added in later versions
export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await settingsItem.getValue()) };
}

export function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  return serialize(async () => {
    const next = { ...(await getSettings()), ...patch };
    await settingsItem.setValue(next);
    return next;
  });
}

// www.example.com and example.com count as the same site
export function normalizeHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}

export async function isSiteDisabled(hostname: string): Promise<boolean> {
  const { disabledSites } = await getSettings();
  return disabledSites.includes(normalizeHost(hostname));
}

export function setSiteDisabled(
  hostname: string,
  disabled: boolean,
): Promise<Settings> {
  return serialize(async () => {
    const settings = await getSettings();
    const host = normalizeHost(hostname);
    const others = settings.disabledSites.filter((site) => site !== host);
    const next = {
      ...settings,
      disabledSites: disabled ? [...others, host] : others,
    };
    await settingsItem.setValue(next);
    return next;
  });
}

export type PageChange = 'added' | 'upgraded' | 'unchanged';

// one banner per page. sourcepoint reports from both the page and its
// iframe, so a later reject replaces an earlier hide instead of adding one
export function recordPageOutcome(
  tabId: number,
  outcome: Outcome,
): Promise<PageChange> {
  return serialize(async () => {
    const outcomes = await tabOutcomesItem.getValue();
    const previous = outcomes[tabId];
    // copy, so the shared fallback object is never changed
    const stats = { ...(await statsItem.getValue()) };

    let change: PageChange;
    if (!previous) {
      change = 'added';
      stats[outcome] += 1;
    } else if (previous === 'hidden' && outcome === 'rejected') {
      change = 'upgraded';
      stats.hidden = Math.max(0, stats.hidden - 1);
      stats.rejected += 1;
    } else {
      return 'unchanged';
    }

    await statsItem.setValue(stats);
    await tabOutcomesItem.setValue({ ...outcomes, [tabId]: outcome });
    return change;
  });
}

export function clearTab(tabId: number): Promise<void> {
  return serialize(async () => {
    const outcomes = await tabOutcomesItem.getValue();
    if (tabId in outcomes) {
      const rest = { ...outcomes };
      delete rest[tabId];
      await tabOutcomesItem.setValue(rest);
    }
  });
}

// one read-modify-write at a time, so two updates never overwrite each other
let queue: Promise<unknown> = Promise.resolve();

function serialize<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result.catch(() => undefined);
  return result;
}
