import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import {
  clearTabCount,
  DEFAULT_SETTINGS,
  getSettings,
  incrementTabCount,
  isSiteDisabled,
  normalizeHost,
  recordOutcome,
  setSiteDisabled,
  settingsItem,
  statsItem,
  tabCountsItem,
  updateSettings,
} from '../../src/storage';

beforeEach(() => {
  fakeBrowser.reset();
});

describe('settings', () => {
  it('starts with the defaults', async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('saves changes in sync storage', async () => {
    await updateSettings({ hideNoticeOnly: false });

    expect(await getSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      hideNoticeOnly: false,
    });
    expect(await fakeBrowser.storage.sync.get('settings')).toEqual({
      settings: { ...DEFAULT_SETTINGS, hideNoticeOnly: false },
    });
  });

  it('fills in settings missing from older saved data', async () => {
    await fakeBrowser.storage.sync.set({ settings: { enabled: false } });

    expect(await getSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      enabled: false,
    });
  });
});

describe('disabled sites', () => {
  it('normalizes hostnames', () => {
    expect(normalizeHost('WWW.Example.com')).toBe('example.com');
    expect(normalizeHost('shop.example.com')).toBe('shop.example.com');
  });

  it('adds and removes a site', async () => {
    await setSiteDisabled('www.example.com', true);
    expect(await isSiteDisabled('example.com')).toBe(true);
    expect(await isSiteDisabled('other.com')).toBe(false);

    await setSiteDisabled('example.com', false);
    expect(await isSiteDisabled('www.example.com')).toBe(false);
  });

  it('never stores a site twice', async () => {
    await setSiteDisabled('example.com', true);
    await setSiteDisabled('www.example.com', true);

    expect((await getSettings()).disabledSites).toEqual(['example.com']);
  });
});

describe('stats', () => {
  it('counts rejected and hidden banners separately', async () => {
    await recordOutcome('rejected');
    await recordOutcome('rejected');
    await recordOutcome('hidden');

    expect(await statsItem.getValue()).toEqual({ rejected: 2, hidden: 1 });
  });

  it('does not lose counts when updates happen at the same time', async () => {
    await Promise.all(
      Array.from({ length: 20 }, () => recordOutcome('rejected')),
    );

    expect((await statsItem.getValue()).rejected).toBe(20);
  });
});

describe('tab counts', () => {
  it('counts per tab and clears one tab', async () => {
    expect(await incrementTabCount(1)).toBe(1);
    expect(await incrementTabCount(1)).toBe(2);
    expect(await incrementTabCount(2)).toBe(1);

    await clearTabCount(1);

    expect(await tabCountsItem.getValue()).toEqual({ 2: 1 });
  });

  it('keeps tab counts in session storage', async () => {
    await incrementTabCount(7);
    expect(await fakeBrowser.storage.session.get('tabCounts')).toEqual({
      tabCounts: { 7: 1 },
    });
  });
});

describe('storage item keys', () => {
  it('uses the expected storage areas', () => {
    expect(settingsItem.key).toBe('sync:settings');
    expect(statsItem.key).toBe('local:stats');
    expect(tabCountsItem.key).toBe('session:tabCounts');
  });
});
