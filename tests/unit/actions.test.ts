import { afterEach, describe, expect, it } from 'vitest';

import { handleBanner, unlockScroll } from '../../src/actions';
import { detect } from '../../src/detector';
import type { Detection } from '../../src/types';
import { loadFixture, resetDocument } from '../helpers';

afterEach(() => {
  resetDocument();
  document.documentElement.removeAttribute('style');
  document.body.removeAttribute('style');
});

function detectOrFail(): Detection {
  const result = detect();
  if (!result) {
    throw new Error('Expected a banner');
  }
  return result;
}

describe('handleBanner', () => {
  it('clicks reject and stops when the banner goes away', async () => {
    loadFixture('onetrust.html');
    const detection = detectOrFail();
    let clicked = false;
    detection.rejectButton!.addEventListener('click', () => {
      clicked = true;
      detection.banner.remove();
    });

    const result = await handleBanner(detection, {
      canHide: true,
      verifyDelayMs: 0,
    });

    expect(clicked).toBe(true);
    expect(result).toEqual({
      clicked: 'reject',
      buttonText: 'Reject All',
      hidden: false,
    });
  });

  it('hides the banner if it is still showing after the click', async () => {
    loadFixture('onetrust.html');
    const detection = detectOrFail();

    const result = await handleBanner(detection, {
      canHide: true,
      verifyDelayMs: 0,
    });

    expect(result.clicked).toBe('reject');
    expect(result.hidden).toBe(true);
    const wrapper = document.getElementById('onetrust-consent-sdk')!;
    expect(wrapper.style.getPropertyValue('display')).toBe('none');
    expect(wrapper.style.getPropertyPriority('display')).toBe('important');
  });

  it('clicks necessary-only when there is no reject button', async () => {
    loadFixture('generic-necessary.html');
    const detection = detectOrFail();
    detection.necessaryButton!.addEventListener('click', () =>
      detection.banner.remove(),
    );

    const result = await handleBanner(detection, {
      canHide: true,
      verifyDelayMs: 0,
    });

    expect(result.clicked).toBe('necessary');
    expect(result.buttonText).toBe('Only necessary');
  });

  it('hides a notice-only banner without clicking anything', async () => {
    loadFixture('accept-only.html');
    const detection = detectOrFail();
    let anyClick = false;
    document.addEventListener('click', () => (anyClick = true), true);

    const result = await handleBanner(detection, {
      canHide: true,
      verifyDelayMs: 0,
    });

    expect(anyClick).toBe(false);
    expect(result).toEqual({ clicked: null, buttonText: null, hidden: true });
    expect(detection.banner.style.display).toBe('none');
  });

  it('does nothing to a notice-only banner when hiding is off', async () => {
    loadFixture('accept-only.html');
    const detection = detectOrFail();

    const result = await handleBanner(detection, {
      canHide: false,
      verifyDelayMs: 0,
    });

    expect(result).toEqual({ clicked: null, buttonText: null, hidden: false });
    expect(detection.banner.style.display).toBe('');
  });

  it('hides the backdrop and unlocks scrolling for a modal', async () => {
    loadFixture('generic-modal.html');
    const detection = detectOrFail();

    await handleBanner(detection, { canHide: true, verifyDelayMs: 0 });

    expect(
      (document.querySelector('.backdrop') as HTMLElement).style.display,
    ).toBe('none');
    expect(document.body.style.overflow).toBe('auto');
  });
});

describe('unlockScroll', () => {
  it('leaves scrolling alone when it is not locked', () => {
    unlockScroll(document);
    expect(document.body.style.overflow).toBe('');
    expect(document.documentElement.style.overflow).toBe('');
  });
});
