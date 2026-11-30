import { BADGE_COLOR, handleBannerReport, resetTab } from '@/src/badge';
import { isMessage } from '@/src/messages';
import { clearTab } from '@/src/storage';

export default defineBackground(() => {
  void browser.action.setBadgeBackgroundColor({ color: BADGE_COLOR });

  browser.runtime.onMessage.addListener((message, sender) => {
    const tabId = sender.tab?.id;
    if (isMessage(message) && tabId !== undefined) {
      void handleBannerReport(tabId, message.outcome);
    }
  });

  browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === 'loading') {
      void resetTab(tabId);
    }
  });

  browser.tabs.onRemoved.addListener((tabId) => {
    void clearTab(tabId);
  });
});
