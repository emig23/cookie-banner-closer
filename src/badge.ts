import { browser } from 'wxt/browser';

import { clearTab, recordPageOutcome, type Outcome } from './storage';

export const BADGE_COLOR = '#2563eb';

export async function handleBannerReport(
  tabId: number,
  outcome: Outcome,
): Promise<void> {
  const change = await recordPageOutcome(tabId, outcome);
  if (change === 'added') {
    await browser.action.setBadgeText({ tabId, text: '1' });
  }
}

// a new page starts with no badge
export async function resetTab(tabId: number): Promise<void> {
  await clearTab(tabId);
  await browser.action.setBadgeText({ tabId, text: '' });
}
