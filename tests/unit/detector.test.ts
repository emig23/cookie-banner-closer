import { afterEach, describe, expect, it } from 'vitest';

import { detect } from '../../src/detector';
import { loadFixture, resetDocument } from '../helpers';

afterEach(resetDocument);

describe('known consent platforms', () => {
  it.each([
    ['onetrust.html', 'onetrust', 'onetrust-reject-all-handler'],
    ['cookiebot.html', 'cookiebot', 'CybotCookiebotDialogBodyButtonDecline'],
    ['didomi.html', 'didomi', 'didomi-notice-disagree-button'],
    ['quantcast.html', 'quantcast', 'disagree-btn'],
    ['trustarc.html', 'trustarc', 'truste-consent-required'],
  ])('%s is detected with its reject button', (fixture, cmpId, rejectId) => {
    loadFixture(fixture);
    const result = detect();

    expect(result).not.toBeNull();
    expect(result!.source).toBe('cmp');
    expect(result!.cmpId).toBe(cmpId);
    expect(result!.rejectButton?.id).toBe(rejectId);
  });

  it('detects Osano and its "Deny Non-Essential" button', () => {
    loadFixture('osano.html');
    const result = detect();

    expect(result?.cmpId).toBe('osano');
    expect(result?.rejectButton?.textContent?.trim()).toBe(
      'Deny Non-Essential',
    );
    expect(result?.hideTargets[0]?.className).toBe('osano-cm-window');
  });

  it('detects Usercentrics inside a shadow root', () => {
    document.body.innerHTML = '<div id="usercentrics-root"></div>';
    const shadow = document
      .getElementById('usercentrics-root')!
      .attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <div data-testid="uc-container">
        <p>We use cookies.</p>
        <button data-testid="uc-deny-all-button">Deny</button>
        <button data-testid="uc-accept-all-button">Accept All</button>
      </div>`;

    const result = detect();

    expect(result?.cmpId).toBe('usercentrics');
    expect(result?.rejectButton?.dataset.testid).toBe('uc-deny-all-button');
  });

  it('ignores a banner that is hidden after the user already chose', () => {
    loadFixture('onetrust-dismissed.html');
    expect(detect()).toBeNull();
  });

  it('skips a disabled reject button', () => {
    loadFixture('quantcast.html');
    (document.getElementById('disagree-btn') as HTMLButtonElement).disabled =
      true;

    const result = detect();

    expect(result?.cmpId).toBe('quantcast');
    expect(result?.rejectButton).toBeNull();
  });

  it('uses the next selector when the first reject button is hidden', () => {
    loadFixture('onetrust.html');
    document.getElementById('onetrust-reject-all-handler')!.style.display =
      'none';
    document
      .getElementById('onetrust-banner-sdk')!
      .insertAdjacentHTML(
        'beforeend',
        '<button class="ot-pc-refuse-all-handler">Reject All</button>',
      );

    const result = detect();

    expect(result?.rejectButton?.className).toBe('ot-pc-refuse-all-handler');
  });

  it('never returns a "consent or pay" button', () => {
    loadFixture('didomi-paywall.html');
    const result = detect();

    expect(result?.cmpId).toBe('didomi');
    expect(result?.rejectButton).toBeNull();
  });
});

describe('hide targets', () => {
  it('uses the platform wrapper so the dark overlay is hidden too', () => {
    loadFixture('onetrust.html');
    expect(detect()?.hideTargets.map((el) => el.id)).toEqual([
      'onetrust-consent-sdk',
    ]);
  });

  it('includes a backdrop that wraps a custom modal', () => {
    loadFixture('generic-modal.html');
    const result = detect();

    expect(result?.banner.className).toBe('box');
    expect(result?.hideTargets[0]?.className).toBe('backdrop');
  });

  it('ignores a platform banner whose buttons are all hidden', () => {
    loadFixture('onetrust.html');
    for (const button of document.querySelectorAll('button')) {
      button.style.display = 'none';
    }
    expect(detect()).toBeNull();
  });
});

describe('text fallback', () => {
  it('finds a reject button in a fixed cookie banner', () => {
    loadFixture('generic-reject.html');
    const result = detect();

    expect(result?.source).toBe('heuristic');
    expect(result?.cmpId).toBeNull();
    expect(result?.rejectButton?.textContent?.trim()).toBe('Reject all');
    expect(result?.banner.classList.contains('banner')).toBe(true);
  });

  it('finds a necessary-only button when there is no reject button', () => {
    loadFixture('generic-necessary.html');
    const result = detect();

    expect(result?.rejectButton).toBeNull();
    expect(result?.necessaryButton?.textContent).toBe('Only necessary');
  });

  it('finds a banner that is named like a cookie notice', () => {
    loadFixture('generic-named.html');
    const result = detect();

    expect(result?.banner.className).toBe('site-cookie-notice');
    expect((result?.rejectButton as HTMLInputElement).value).toBe('Decline');
  });

  it('treats "Deny Non-Essential" as a reject button', () => {
    document.body.innerHTML = `
      <div style="position: fixed">
        <p>We use cookies.</p>
        <button>Accept</button>
        <button>Deny Non-Essential</button>
      </div>`;
    const result = detect();

    expect(result?.source).toBe('heuristic');
    expect(result?.rejectButton?.textContent).toBe('Deny Non-Essential');
  });

  it('prefers a known platform over the text fallback', () => {
    loadFixture('onetrust.html');
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div style="position: fixed">Cookies! <button>Reject all</button></div>',
    );
    expect(detect()?.source).toBe('cmp');
  });
});

describe('notice-only banners', () => {
  it('detects a cookie banner that only has accept-style buttons', () => {
    loadFixture('accept-only.html');
    const result = detect();

    expect(result?.source).toBe('heuristic');
    expect(result?.rejectButton).toBeNull();
    expect(result?.necessaryButton).toBeNull();
    expect(result?.hideTargets).toEqual([result?.banner]);
  });

  it('detects a Usercentrics US banner with only an OK button', () => {
    document.body.innerHTML = '<aside id="usercentrics-cmp-ui"></aside>';
    const shadow = document
      .getElementById('usercentrics-cmp-ui')!
      .attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <div>
        <p>We use cookies.</p>
        <button id="uc-ccpa-ok-button" data-action-type="save">Accept</button>
      </div>`;

    const result = detect();

    expect(result?.cmpId).toBe('usercentrics-v3');
    expect(result?.rejectButton).toBeNull();
  });

  it('ignores an empty Usercentrics container after the user chose', () => {
    document.body.innerHTML = '<aside id="usercentrics-cmp-ui"></aside>';
    document
      .getElementById('usercentrics-cmp-ui')!
      .attachShadow({ mode: 'open' });
    expect(detect()).toBeNull();
  });
});

describe('sourcepoint', () => {
  it('hides the popup container in the top page', () => {
    loadFixture('sourcepoint-top.html');
    const result = detect();

    expect(result?.cmpId).toBe('sourcepoint');
    expect(result?.rejectButton).toBeNull();
    expect(result?.hideTargets[0]?.id).toBe('sp_message_container_1294937');
  });

  it('finds the reject button inside the iframe', () => {
    loadFixture('sourcepoint-frame.html');
    const result = detect(document, { topFrame: false });

    expect(result?.cmpId).toBe('sourcepoint-frame');
    expect(result?.rejectButton?.textContent?.trim()).toBe('Reject All');
  });

  it('finds no button to click in a notice-only iframe', () => {
    loadFixture('sourcepoint-frame-notice.html');
    const result = detect(document, { topFrame: false });

    expect(result?.cmpId).toBe('sourcepoint-frame');
    expect(result?.rejectButton).toBeNull();
  });

  it('only uses iframe rules inside iframes', () => {
    loadFixture('sourcepoint-frame.html');
    expect(detect(document, { topFrame: true })?.cmpId).not.toBe(
      'sourcepoint-frame',
    );

    loadFixture('generic-reject.html');
    expect(detect(document, { topFrame: false })).toBeNull();
  });
});

describe('false positives', () => {
  it('ignores "Decline", "No thanks" and "OK" outside cookie banners', () => {
    loadFixture('no-banner.html');
    expect(detect()).toBeNull();
  });

  it('ignores long text that only contains a reject phrase', () => {
    document.body.innerHTML = `
      <div style="position: fixed">
        <p>We use cookies.</p>
        <a href="/policy">Learn how to reject all cookies in your browser settings</a>
      </div>`;
    expect(detect()).toBeNull();
  });

  it('returns nothing on an empty page', () => {
    expect(detect()).toBeNull();
  });
});
