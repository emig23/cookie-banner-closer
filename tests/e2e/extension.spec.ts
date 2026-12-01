import type { Page, Worker } from '@playwright/test';

import { expect, test } from './fixtures';

declare global {
  interface Window {
    clickedText: string[];
  }
  // code inside worker.evaluate runs in the extension, where chrome exists
  const chrome: typeof browser;
}

// records every click, so tests can prove accept was never pressed
async function recordClicks(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.clickedText = [];
    document.addEventListener(
      'click',
      (event) => {
        const target = event.target as HTMLElement;
        window.clickedText.push(target.textContent?.trim() ?? '');
      },
      true,
    );
  });
}

function getStats(worker: Worker) {
  return worker.evaluate(
    async () => (await chrome.storage.local.get('stats')).stats ?? null,
  );
}

async function getBadge(worker: Worker, page: Page): Promise<string> {
  const url = page.url();
  return worker.evaluate(async (pageUrl) => {
    const tabs = await chrome.tabs.query({});
    const tab = tabs.find((t) => t.url === pageUrl) ?? tabs.at(-1);
    return chrome.action.getBadgeText({ tabId: tab?.id });
  }, url);
}

const hiddenElements = (page: Page) => page.locator('[data-cbc-hidden="true"]');

test('rejects a OneTrust banner, counts it and shows the badge', async ({
  page,
  serviceWorker,
}) => {
  await recordClicks(page);
  await page.goto('/onetrust.html');

  await expect(hiddenElements(page)).toHaveCount(1);
  expect(await page.evaluate(() => window.clickedText)).toEqual(['Reject All']);
  await expect
    .poll(() => getStats(serviceWorker))
    .toEqual({
      rejected: 1,
      hidden: 0,
    });
  await expect.poll(() => getBadge(serviceWorker, page)).toBe('1');
});

test('hides a notice-only banner without clicking accept', async ({
  page,
  serviceWorker,
}) => {
  await recordClicks(page);
  await page.goto('/accept-only.html');

  await expect(page.locator('.banner')).toBeHidden();
  expect(await page.evaluate(() => window.clickedText)).toEqual([]);
  await expect
    .poll(() => getStats(serviceWorker))
    .toEqual({
      rejected: 0,
      hidden: 1,
    });
});

test('catches a banner that appears after the page loads', async ({ page }) => {
  await page.goto('/late-banner.html');
  const banner = page.locator('#onetrust-consent-sdk');

  // hidden also passes before the banner exists, so wait for it first
  await expect(banner).toBeAttached({ timeout: 5000 });
  await expect(banner).toBeHidden();
  await expect(banner).toHaveAttribute('data-cbc-hidden', 'true');
});

test('rejects inside the Sourcepoint iframe and unlocks scrolling', async ({
  page,
  serviceWorker,
}) => {
  await page.goto('/sourcepoint-top.html');
  const frame = page.frameLocator('#sp_message_iframe_1294937');

  await expect(frame.locator('body')).toHaveAttribute(
    'data-result',
    'rejected',
  );
  await expect(page.locator('#sp_message_container_1294937')).toBeHidden();
  await expect(page.locator('html')).toHaveCSS('overflow', 'auto');
  // the page hid it and the iframe rejected it: one banner, counted once
  await expect
    .poll(() => getStats(serviceWorker))
    .toEqual({
      rejected: 1,
      hidden: 0,
    });
});

test('leaves a page without a cookie banner alone', async ({
  page,
  serviceWorker,
}) => {
  await recordClicks(page);
  await page.goto('/no-banner.html');
  await page.waitForTimeout(2000);

  await expect(hiddenElements(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.clickedText)).toEqual([]);
  expect(await getStats(serviceWorker)).toBeNull();
});

test('does nothing on a site in the skip list', async ({
  page,
  serviceWorker,
}) => {
  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({
      settings: {
        enabled: true,
        hideNoticeOnly: true,
        disabledSites: ['localhost'],
        theme: 'system',
      },
    }),
  );
  await recordClicks(page);
  await page.goto('/onetrust.html');
  await page.waitForTimeout(2000);

  await expect(page.locator('#onetrust-banner-sdk')).toBeVisible();
  expect(await page.evaluate(() => window.clickedText)).toEqual([]);
});

test('popup shows the totals', async ({ page, context, extensionId }) => {
  await page.goto('/onetrust.html');
  await expect(hiddenElements(page)).toHaveCount(1);

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);

  await expect(popup.locator('#rejected-count')).toHaveText('1');
  await expect(popup.locator('#hidden-count')).toHaveText('0');
});
