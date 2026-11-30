import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import {
  getPageStatus,
  initPopup,
  resolveTheme,
  siteFromUrl,
} from '../../src/popup';
import {
  DEFAULT_SETTINGS,
  getSettings,
  recordPageOutcome,
  updateSettings,
} from '../../src/storage';

const popupHtml = readFileSync(
  join(import.meta.dirname, '../../entrypoints/popup/index.html'),
  'utf8',
);

function loadPopup(): void {
  const parsed = new DOMParser().parseFromString(popupHtml, 'text/html');
  document.body.innerHTML = parsed.body.innerHTML;
}

function openTab(url: string, id = 1): void {
  fakeBrowser.tabs.query = vi.fn(async () => [{ id, url }]) as never;
}

const el = (id: string) => document.getElementById(id)!;
const text = (id: string) => el(id).textContent?.trim();
const pressed = (id: string) => el(id).getAttribute('aria-pressed');

beforeEach(() => {
  fakeBrowser.reset();
  loadPopup();
  openTab('https://www.onetrust.com/products');
});

afterEach(() => {
  document.body.innerHTML = '';
  delete document.documentElement.dataset.theme;
});

describe('siteFromUrl', () => {
  it('returns the site for web pages only', () => {
    expect(siteFromUrl('https://www.example.com/a')).toBe('example.com');
    expect(siteFromUrl('http://shop.example.com')).toBe('shop.example.com');
    expect(siteFromUrl('chrome://extensions')).toBeNull();
    expect(siteFromUrl(undefined)).toBeNull();
    expect(siteFromUrl('not a url')).toBeNull();
  });
});

describe('getPageStatus', () => {
  const on = DEFAULT_SETTINGS;

  it('describes what happened on the page', () => {
    expect(getPageStatus(on, 'a.com', 'rejected').text).toBe('Banner rejected');
    expect(getPageStatus(on, 'a.com', 'hidden').tone).toBe('hidden');
    expect(getPageStatus(on, 'a.com', undefined).text).toBe('No banner found');
  });

  it('puts off and skipped states first', () => {
    expect(
      getPageStatus({ ...on, enabled: false }, 'a.com', 'rejected').text,
    ).toBe('Extension is off');
    expect(
      getPageStatus({ ...on, disabledSites: ['a.com'] }, 'a.com', 'rejected')
        .text,
    ).toBe('Turned off for this site');
    expect(getPageStatus(on, null, undefined).text).toBe(
      'Not available on this page',
    );
  });
});

describe('resolveTheme', () => {
  it('follows the system until a theme is chosen', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
  });
});

describe('popup', () => {
  it('shows the site, page status and totals', async () => {
    await recordPageOutcome(1, 'rejected');
    await recordPageOutcome(2, 'hidden');
    await initPopup(document);

    expect(text('site')).toBe('onetrust.com');
    expect(text('status-text')).toBe('Banner rejected');
    expect(el('status-dot').className).toBe('dot rejected');
    expect(text('rejected-count')).toBe('1');
    expect(text('hidden-count')).toBe('1');
    expect(el('reload-bar').hidden).toBe(true);
  });

  it('turns the extension off and offers a reload', async () => {
    await initPopup(document);
    el('enabled').click();

    await vi.waitFor(() => expect(pressed('enabled')).toBe('false'));
    expect((await getSettings()).enabled).toBe(false);
    expect(el('content').classList.contains('is-off')).toBe(true);
    expect(text('status-text')).toBe('Extension is off');
    expect(el('reload-bar').hidden).toBe(false);
  });

  it('adds the current site to the skip list and back', async () => {
    await initPopup(document);

    el('site-toggle').click();
    await vi.waitFor(() =>
      expect(text('site-toggle')).toBe('Turn on for this site'),
    );
    expect((await getSettings()).disabledSites).toEqual(['onetrust.com']);

    el('site-toggle').click();
    await vi.waitFor(() =>
      expect(text('site-toggle')).toBe('Turn off for this site'),
    );
    expect((await getSettings()).disabledSites).toEqual([]);
  });

  it('saves the notice-only setting', async () => {
    await initPopup(document);
    el('hide-notice').click();

    await vi.waitFor(() => expect(pressed('hide-notice')).toBe('false'));
    expect((await getSettings()).hideNoticeOnly).toBe(false);
  });

  it('switches brightness without offering a reload', async () => {
    await initPopup(document);
    const before = document.documentElement.dataset.theme;
    el('brightness').click();

    await vi.waitFor(() =>
      expect(document.documentElement.dataset.theme).not.toBe(before),
    );
    expect((await getSettings()).theme).toBe(
      document.documentElement.dataset.theme,
    );
    expect(el('reload-bar').hidden).toBe(true);
  });

  it('opens in the saved theme', async () => {
    await updateSettings({ theme: 'light' });
    await initPopup(document);

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(pressed('brightness')).toBe('false');
  });

  it('reloads the tab and closes the popup', async () => {
    const reload = vi.fn(async () => undefined);
    fakeBrowser.tabs.reload = reload as never;
    const close = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    await initPopup(document);

    el('hide-notice').click();
    await vi.waitFor(() => expect(el('reload-bar').hidden).toBe(false));
    el('reload').click();

    await vi.waitFor(() => expect(close).toHaveBeenCalled());
    expect(reload).toHaveBeenCalledWith(1);
  });

  it('disables the site button on pages it cannot run on', async () => {
    openTab('chrome://newtab/');
    await initPopup(document);

    expect(text('status-text')).toBe('Not available on this page');
    expect((el('site-toggle') as HTMLButtonElement).disabled).toBe(true);
    expect(el('site').hidden).toBe(true);
  });

  it('updates when a banner is closed while it is open', async () => {
    await initPopup(document);
    expect(text('status-text')).toBe('No banner found');

    await recordPageOutcome(1, 'hidden');

    await vi.waitFor(() =>
      expect(text('status-text')).toBe('Banner hidden, no reject option'),
    );
  });
});
