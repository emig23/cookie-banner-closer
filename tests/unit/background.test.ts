import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import background from '../../entrypoints/background';
import { statsItem } from '../../src/storage';

const setBadgeText = vi.fn();

beforeEach(() => {
  fakeBrowser.reset();
  setBadgeText.mockReset();
  fakeBrowser.action.setBadgeText = setBadgeText;
  fakeBrowser.action.setBadgeBackgroundColor = vi.fn();
  background.main();
});

const tab = (id: number) => ({ tab: { id } }) as Browser.runtime.MessageSender;

async function report(tabId: number, outcome: 'rejected' | 'hidden') {
  await fakeBrowser.runtime.onMessage.trigger(
    { type: 'banner-handled', outcome },
    tab(tabId),
    () => undefined,
  );
  await vi.waitFor(async () => {
    expect((await statsItem.getValue())[outcome]).toBeGreaterThan(0);
  });
}

describe('background', () => {
  it('counts a reported banner and shows the badge on that tab', async () => {
    await report(5, 'rejected');

    expect(await statsItem.getValue()).toEqual({ rejected: 1, hidden: 0 });
    await vi.waitFor(() =>
      expect(setBadgeText).toHaveBeenCalledWith({ tabId: 5, text: '1' }),
    );
  });

  it('clears the badge when the tab loads a new page', async () => {
    await report(5, 'hidden');
    await fakeBrowser.tabs.onUpdated.trigger(
      5,
      { status: 'loading' },
      {} as Browser.tabs.Tab,
    );

    await vi.waitFor(() =>
      expect(setBadgeText).toHaveBeenLastCalledWith({ tabId: 5, text: '' }),
    );
  });

  it('ignores messages that are not from a tab or not valid', async () => {
    await fakeBrowser.runtime.onMessage.trigger(
      { type: 'banner-handled', outcome: 'rejected' },
      {} as Browser.runtime.MessageSender,
      () => undefined,
    );
    await fakeBrowser.runtime.onMessage.trigger(
      { type: 'something-else' },
      tab(5),
      () => undefined,
    );
    await new Promise((r) => setTimeout(r, 20));

    expect(await statsItem.getValue()).toEqual({ rejected: 0, hidden: 0 });
    expect(setBadgeText).not.toHaveBeenCalled();
  });
});
