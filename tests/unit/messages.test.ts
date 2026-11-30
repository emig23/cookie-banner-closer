import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { isMessage, sendBannerHandled } from '../../src/messages';

beforeEach(() => {
  fakeBrowser.reset();
});

describe('isMessage', () => {
  it('accepts valid banner messages', () => {
    expect(isMessage({ type: 'banner-handled', outcome: 'rejected' })).toBe(
      true,
    );
    expect(isMessage({ type: 'banner-handled', outcome: 'hidden' })).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isMessage(null)).toBe(false);
    expect(isMessage('banner-handled')).toBe(false);
    expect(isMessage({ type: 'banner-handled', outcome: 'accepted' })).toBe(
      false,
    );
    expect(isMessage({ type: 'other', outcome: 'rejected' })).toBe(false);
  });
});

describe('sendBannerHandled', () => {
  it('sends the outcome to the background', async () => {
    const listener = vi.fn();
    fakeBrowser.runtime.onMessage.addListener(listener);

    await sendBannerHandled('rejected');

    expect(listener).toHaveBeenCalledWith(
      { type: 'banner-handled', outcome: 'rejected' },
      expect.anything(),
      expect.anything(),
    );
  });

  it('does not throw when nothing is listening', async () => {
    await expect(sendBannerHandled('hidden')).resolves.toBeUndefined();
  });
});
