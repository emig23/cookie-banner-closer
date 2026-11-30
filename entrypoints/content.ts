import { handleBanner, type ActionResult } from '@/src/actions';
import { detect } from '@/src/detector';
import { sendBannerHandled } from '@/src/messages';
import { watchForBanner } from '@/src/observer';
import { getSettings, normalizeHost, type Outcome } from '@/src/storage';
import type { Detection } from '@/src/types';

export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: true,
  async main() {
    const topFrame = window === window.top;
    if (topFrame) {
      console.log(`[Cookie Banner Closer] Loaded on ${location.hostname}`);
    }

    const settings = await getSettings();
    const skipSite = settings.disabledSites.includes(normalizeHost(siteHost()));
    if (!settings.enabled || skipSite) {
      if (topFrame) {
        console.log('[Cookie Banner Closer] Turned off for this site');
      }
      return;
    }

    const handled = new WeakSet<HTMLElement>();

    watchForBanner(
      async () => {
        const detection = detect(document, { topFrame });
        if (!detection || handled.has(detection.banner)) {
          return false;
        }
        handled.add(detection.banner);

        const noticeOnly =
          !detection.rejectButton && !detection.necessaryButton;
        const result = await handleBanner(detection, {
          canHide: topFrame && (!noticeOnly || settings.hideNoticeOnly),
        });
        console.log(
          `[Cookie Banner Closer] ${describe(detection, result)}`,
          detection,
        );

        const outcome = outcomeOf(result);
        if (outcome) {
          void sendBannerHandled(outcome);
        }
        return true;
      },
      // ad iframes get a shorter watch
      { timeoutMs: topFrame ? 15000 : 5000 },
    );
  },
});

// iframes check the site in the address bar, not their own address
function siteHost(): string {
  const origins = location.ancestorOrigins;
  const top = origins?.length ? origins[origins.length - 1] : undefined;
  return top ? new URL(top).hostname : location.hostname;
}

// necessary-only counts as rejected
function outcomeOf(result: ActionResult): Outcome | null {
  if (result.clicked) {
    return 'rejected';
  }
  return result.hidden ? 'hidden' : null;
}

function describe(detection: Detection, result: ActionResult): string {
  const source = detection.cmpName ?? 'Unknown platform (text match)';
  const steps: string[] = [];
  if (result.clicked) {
    steps.push(`clicked ${result.clicked} button "${result.buttonText}"`);
  }
  if (result.hidden) {
    steps.push(result.clicked ? 'banner stayed, so hid it' : 'hid banner');
  }
  if (steps.length === 0) {
    steps.push('left alone');
  }
  return `${source}: ${steps.join(', ')}`;
}
