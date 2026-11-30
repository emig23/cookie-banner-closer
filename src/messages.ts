import { browser } from 'wxt/browser';

import type { Outcome } from './storage';

export interface BannerHandledMessage {
  type: 'banner-handled';
  outcome: Outcome;
}

export type Message = BannerHandledMessage;

// messages can come from anywhere, so check the shape before trusting it
export function isMessage(value: unknown): value is Message {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const { type, outcome } = value as Record<string, unknown>;
  return (
    type === 'banner-handled' &&
    (outcome === 'rejected' || outcome === 'hidden')
  );
}

export async function sendBannerHandled(outcome: Outcome): Promise<void> {
  const message: Message = { type: 'banner-handled', outcome };
  try {
    await browser.runtime.sendMessage(message);
  } catch {
    // fails after the extension reloads, counting is not worth an error
  }
}
