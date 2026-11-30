import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import {
  clearTab,
  DEFAULT_SETTINGS,
  getSettings,
  isSiteDisabled,
  normalizeHost,
  recordPageOutcome,
  setSiteDisabled,
  settingsItem,
  statsItem,
  tabOutcomesItem,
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

describe('page outcomes and stats', () => {
  it('counts one banner per page and adds it to the totals', async () => {
    expect(await recordPageOutcome(1, 'rejected')).toBe('added');
    expect(await recordPageOutcome(2, 'hidden')).toBe('added');

    expect(await statsItem.getValue()).toEqual({ rejected: 1, hidden: 1 });
    expect(await tabOutcomesItem.getValue()).toEqual({
      1: 'rejected',
      2: 'hidden',
    });
  });

  it('turns a hide into a reject when the iframe rejects later', async () => {
    await recordPageOutcome(1, 'hidden');
    expect(await recordPageOutcome(1, 'rejected')).toBe('upgraded');

    expect(await statsItem.getValue()).toEqual({ rejected: 1, hidden: 0 });
    expect((await tabOutcomesItem.getValue())[1]).toBe('rejected');
  });

  it('ignores a second report for the same page', async () => {
    await recordPageOutcome(1, 'rejected');
    expect(await recordPageOutcome(1, 'hidden')).toBe('unchanged');
    expect(await recordPageOutcome(1, 'rejected')).toBe('unchanged');

    expect(await statsItem.getValue()).toEqual({ rejected: 1, hidden: 0 });
  });

  it('counts again after the tab is cleared for a new page', async () => {
    await recordPageOutcome(1, 'rejected');
    await clearTab(1);
    await recordPageOutcome(1, 'rejected');

    expect((await statsItem.getValue()).rejected).toBe(2);
  });

  it('does not lose counts when updates happen at the same time', async () => {
    await Promise.all(
      Array.from({ length: 20 }, (_, tabId) =>
        recordPageOutcome(tabId, 'rejected'),
      ),
    );

    expect((await statsItem.getValue()).rejected).toBe(20);
  });

  it('keeps page outcomes in session storage', async () => {
    await recordPageOutcome(7, 'hidden');
    expect(await fakeBrowser.storage.session.get('tabOutcomes')).toEqual({
      tabOutcomes: { 7: 'hidden' },
    });
  });
});

describe('storage item keys', () => {
  it('uses the expected storage areas', () => {
    expect(settingsItem.key).toBe('sync:settings');
    expect(statsItem.key).toBe('local:stats');
    expect(tabOutcomesItem.key).toBe('session:tabOutcomes');
  });
});
