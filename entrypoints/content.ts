import { handleBanner, type ActionResult } from '@/src/actions';
import { detect } from '@/src/detector';
import { watchForBanner } from '@/src/observer';
import type { Detection } from '@/src/types';

const settings = { hideNoticeOnly: true };

export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: true,
  main() {
    const topFrame = window === window.top;
    if (topFrame) {
      console.log(`[Cookie Banner Closer] Loaded on ${location.hostname}`);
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
        return true;
      },
      // ad iframes get a shorter watch
      { timeoutMs: topFrame ? 15000 : 5000 },
    );
  },
});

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
