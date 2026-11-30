import {
  collectRoots,
  getButtonText,
  isUsable,
  isVisible,
  normalizeText,
  parentAcrossShadow,
  queryAll,
  type SearchRoot,
} from './dom';
import { cmpRules } from './rules/cmp-rules';
import { en } from './rules/phrases/en';
import type { CmpRule, Detection, PhraseSet } from './types';

const BUTTON_SELECTOR =
  'button, a, [role="button"], input[type="button"], input[type="submit"]';

// longer text is a sentence, not a button label
const MAX_BUTTON_TEXT_LENGTH = 60;

const CONTAINER_NAME_PATTERN = /cookie|consent|gdpr|cmp/i;

export interface DetectOptions {
  phrases?: PhraseSet;
  rules?: CmpRule[];
  topFrame?: boolean;
}

// known platforms first, then text fallback. never clicks anything
export function detect(
  doc: Document = document,
  options: DetectOptions = {},
): Detection | null {
  const {
    phrases = en,
    rules = cmpRules,
    topFrame = doc.defaultView === doc.defaultView?.top,
  } = options;

  const context = topFrame ? 'top' : 'frame';
  const activeRules = rules.filter(
    (rule) => (rule.context ?? 'top') === context,
  );
  const roots = collectRoots(doc);

  const known = detectKnownCmp(roots, activeRules, phrases);
  if (known || !topFrame) {
    return known;
  }
  // text fallback only in the top page, iframes are mostly ads
  return detectByText(roots, phrases);
}

// layer 1: known platforms
export function detectKnownCmp(
  roots: SearchRoot[],
  rules: CmpRule[],
  phrases: PhraseSet,
): Detection | null {
  for (const rule of rules) {
    const banner = firstMatch(roots, rule.banner, isVisible);
    if (!banner) {
      continue;
    }

    // only search inside the banner
    const bannerRoots = collectRoots(banner);
    const canUse = (el: HTMLElement) =>
      isUsable(el) && !isPayWall(getButtonText(el), phrases);

    const rejectButton = firstMatch(bannerRoots, rule.reject, canUse);
    const necessaryButton = firstMatch(bannerRoots, rule.necessary, canUse);

    // if the rule knows its buttons, one must be showing
    const knownButtons = [...rule.reject, ...rule.necessary, ...rule.accept];
    if (
      knownButtons.length > 0 &&
      !rejectButton &&
      !necessaryButton &&
      !firstMatch(bannerRoots, knownButtons, isUsable)
    ) {
      continue;
    }

    const hideTargets = rule.hide
      ? rule.hide.flatMap((selector) => queryAll(roots, selector))
      : [banner];

    return {
      source: 'cmp',
      cmpId: rule.id,
      cmpName: rule.name,
      banner,
      rejectButton,
      necessaryButton,
      hideTargets: hideTargets.length > 0 ? hideTargets : [banner],
    };
  }
  return null;
}

// layer 2: text fallback
export function detectByText(
  roots: SearchRoot[],
  phrases: PhraseSet,
): Detection | null {
  const rejectPhrases = new Set(phrases.reject);
  const necessaryPhrases = new Set(phrases.necessary);
  const acceptPhrases = new Set(phrases.accept);

  // matching buttons grouped by banner
  const found = new Map<
    HTMLElement,
    {
      reject: HTMLElement | null;
      necessary: HTMLElement | null;
      accept: HTMLElement | null;
    }
  >();

  for (const button of queryAll(roots, BUTTON_SELECTOR)) {
    const rawText = getButtonText(button);
    if (rawText.length > MAX_BUTTON_TEXT_LENGTH) {
      continue;
    }

    const text = normalizeText(rawText);
    const kind = rejectPhrases.has(text)
      ? 'reject'
      : necessaryPhrases.has(text)
        ? 'necessary'
        : acceptPhrases.has(text)
          ? 'accept'
          : null;
    if (!kind || !isUsable(button)) {
      continue;
    }
    if (kind !== 'accept' && isPayWall(rawText, phrases)) {
      continue;
    }

    const banner = findBannerContainer(button, phrases);
    if (!banner) {
      continue;
    }

    const entry = found.get(banner) ?? {
      reject: null,
      necessary: null,
      accept: null,
    };
    entry[kind] ??= button;
    found.set(banner, entry);
  }

  // reject first, then necessary-only, then notice-only
  const entries = [...found.entries()];
  const best =
    entries.find(([, buttons]) => buttons.reject) ??
    entries.find(([, buttons]) => buttons.necessary) ??
    entries.find(([, buttons]) => buttons.accept);
  if (!best) {
    return null;
  }

  const [banner, buttons] = best;
  return {
    source: 'heuristic',
    cmpId: null,
    cmpName: null,
    banner,
    rejectButton: buttons.reject,
    necessaryButton: buttons.necessary,
    hideTargets: [expandToWrapper(banner)],
  };
}

// nearest ancestor that looks like an overlay and mentions cookies
export function findBannerContainer(
  button: HTMLElement,
  phrases: PhraseSet,
): HTMLElement | null {
  let node = parentAcrossShadow(button);

  while (node && node !== node.ownerDocument.body) {
    if (
      node instanceof HTMLElement &&
      looksLikeContainer(node) &&
      mentionsCookies(node, phrases)
    ) {
      return node;
    }
    node = parentAcrossShadow(node);
  }
  return null;
}

// include a dark backdrop that wraps the banner and has no other content
export function expandToWrapper(banner: HTMLElement): HTMLElement {
  const text = (el: Element) => (el.textContent ?? '').trim();
  let current = banner;
  let parent = current.parentElement;

  while (
    parent &&
    parent !== parent.ownerDocument.body &&
    looksLikeContainer(parent) &&
    text(parent) === text(current)
  ) {
    current = parent;
    parent = current.parentElement;
  }
  return current;
}

function looksLikeContainer(el: HTMLElement): boolean {
  const position = el.ownerDocument.defaultView?.getComputedStyle(el).position;
  if (position === 'fixed' || position === 'sticky') {
    return true;
  }

  const role = el.getAttribute('role');
  if (
    el.tagName === 'DIALOG' ||
    role === 'dialog' ||
    role === 'alertdialog' ||
    el.getAttribute('aria-modal') === 'true'
  ) {
    return true;
  }

  const names = `${el.id} ${el.getAttribute('class') ?? ''}`;
  return CONTAINER_NAME_PATTERN.test(names);
}

function mentionsCookies(el: HTMLElement, phrases: PhraseSet): boolean {
  const text = (el.textContent ?? '').toLowerCase();
  return phrases.bannerKeywords.some((keyword) => text.includes(keyword));
}

// "consent or pay" buttons
function isPayWall(text: string, phrases: PhraseSet): boolean {
  const lower = text.toLowerCase();
  return phrases.payWall.some((word) => lower.includes(word));
}

function firstMatch(
  roots: SearchRoot[],
  selectors: string[],
  check: (el: HTMLElement) => boolean,
): HTMLElement | null {
  for (const selector of selectors) {
    const match = queryAll(roots, selector).find(check);
    if (match) {
      return match;
    }
  }
  return null;
}
