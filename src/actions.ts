import { getButtonText, isVisible } from './dom';
import type { Detection } from './types';

export interface ActionResult {
  clicked: 'reject' | 'necessary' | null;
  buttonText: string | null;
  hidden: boolean;
}

export interface ActionOptions {
  // false in iframes and when the user turns hiding off
  canHide: boolean;
  // time for the site to react to the click
  verifyDelayMs?: number;
}

// reject, then necessary-only, then hide. never clicks accept
export async function handleBanner(
  detection: Detection,
  { canHide, verifyDelayMs = 1000 }: ActionOptions,
): Promise<ActionResult> {
  const result: ActionResult = {
    clicked: null,
    buttonText: null,
    hidden: false,
  };

  const button = detection.rejectButton ?? detection.necessaryButton;
  if (button) {
    result.clicked = detection.rejectButton ? 'reject' : 'necessary';
    result.buttonText = getButtonText(button).trim();
    button.click();

    await wait(verifyDelayMs);
    if (!isStillShowing(detection.banner)) {
      return result;
    }
  }

  if (canHide) {
    hideElements(detection.hideTargets);
    result.hidden = true;
  }
  return result;
}

export function isStillShowing(banner: HTMLElement): boolean {
  return banner.isConnected && isVisible(banner);
}

export function hideElements(elements: HTMLElement[]): void {
  for (const el of elements) {
    el.style.setProperty('display', 'none', 'important');
    el.dataset.cbcHidden = 'true';
  }
  if (elements[0]) {
    unlockScroll(elements[0].ownerDocument);
  }
}

// popups often freeze scrolling with overflow: hidden
export function unlockScroll(doc: Document): void {
  const view = doc.defaultView;
  if (!view) {
    return;
  }
  for (const el of [doc.documentElement, doc.body]) {
    const style = view.getComputedStyle(el);
    if (style.overflow === 'hidden' || style.overflowY === 'hidden') {
      el.style.setProperty('overflow', 'auto', 'important');
    }
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
