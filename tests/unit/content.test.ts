import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import content from '../../entrypoints/content';
import { DEFAULT_SETTINGS, updateSettings } from '../../src/storage';
import { loadFixture, resetDocument } from '../helpers';

const messages: unknown[] = [];

beforeEach(() => {
  fakeBrowser.reset();
  messages.length = 0;
  fakeBrowser.runtime.onMessage.addListener((message) => {
    messages.push(message);
  });
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  resetDocument();
  vi.restoreAllMocks();
});

const run = () => content.main(undefined as never);

// clicks happen right away, reports only after the 1 second check
function watchRejectClicks(): () => boolean {
  let clicked = false;
  document
    .getElementById('onetrust-reject-all-handler')!
    .addEventListener('click', () => (clicked = true));
  return () => clicked;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('content script', () => {
  it('rejects a banner and reports it to the background', async () => {
    loadFixture('onetrust.html');
    let clicked = false;
    document
      .getElementById('onetrust-reject-all-handler')!
      .addEventListener('click', () => {
        clicked = true;
        document.getElementById('onetrust-consent-sdk')!.remove();
      });

    await run();

    await vi.waitFor(
      () =>
        expect(messages).toEqual([
          { type: 'banner-handled', outcome: 'rejected' },
        ]),
      { timeout: 3000 },
    );
    expect(clicked).toBe(true);
  });

  it('reports a hidden notice-only banner', async () => {
    loadFixture('accept-only.html');
    await run();

    await vi.waitFor(() =>
      expect(messages).toEqual([{ type: 'banner-handled', outcome: 'hidden' }]),
    );
  });

  it('leaves notice-only banners alone when that setting is off', async () => {
    await updateSettings({ hideNoticeOnly: false });
    loadFixture('accept-only.html');
    await run();
    await sleep(100);

    expect(messages).toEqual([]);
    expect(
      (document.querySelector('.banner') as HTMLElement).style.display,
    ).toBe('');
  });

  it('does nothing when the extension is turned off', async () => {
    await updateSettings({ enabled: false });
    loadFixture('onetrust.html');
    const wasClicked = watchRejectClicks();
    await run();
    await sleep(100);

    expect(wasClicked()).toBe(false);
    expect(messages).toEqual([]);
    expect(document.getElementById('onetrust-consent-sdk')!.style.display).toBe(
      '',
    );
  });

  it('does nothing on a site in the skip list', async () => {
    await updateSettings({
      ...DEFAULT_SETTINGS,
      disabledSites: [location.hostname],
    });
    loadFixture('onetrust.html');
    const wasClicked = watchRejectClicks();
    await run();
    await sleep(100);

    expect(wasClicked()).toBe(false);
    expect(messages).toEqual([]);
  });
});
