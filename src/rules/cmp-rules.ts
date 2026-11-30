import type { CmpRule } from '../types';

// selectors checked against duckduckgo/autoconsent (MPL-2.0), nov 2026
export const cmpRules: CmpRule[] = [
  {
    id: 'onetrust',
    name: 'OneTrust',
    banner: ['#onetrust-banner-sdk'],
    reject: ['#onetrust-reject-all-handler', '.ot-pc-refuse-all-handler'],
    necessary: [],
    accept: ['#onetrust-accept-btn-handler'],
    hide: ['#onetrust-consent-sdk'],
  },
  {
    id: 'cookiebot',
    name: 'Cookiebot',
    banner: ['#CybotCookiebotDialog'],
    reject: [
      '#CybotCookiebotDialogBodyButtonDecline',
      '#CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll',
    ],
    necessary: [],
    accept: [
      '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll',
      '#CybotCookiebotDialogBodyButtonAccept',
    ],
    hide: ['#CybotCookiebotDialog', '#CybotCookiebotDialogBodyUnderlay'],
  },
  {
    id: 'didomi',
    name: 'Didomi',
    banner: ['#didomi-notice', '#didomi-popup'],
    reject: [
      '#didomi-notice-disagree-button',
      '.didomi-continue-without-agreeing',
    ],
    necessary: [],
    accept: ['#didomi-notice-agree-button'],
    hide: ['#didomi-host'],
  },
  {
    id: 'quantcast',
    name: 'Quantcast Choice',
    banner: ['#qc-cmp2-ui'],
    reject: ['#disagree-btn'],
    necessary: [],
    accept: ['.qc-cmp2-summary-buttons button[mode="primary"]'],
    hide: ['#qc-cmp2-container'],
  },
  {
    id: 'trustarc',
    name: 'TrustArc',
    banner: ['#truste-consent-track'],
    reject: [
      '#truste-consent-required',
      'button[data-button-key="decline_all"]',
      '.trustarc-declineall-btn',
    ],
    necessary: [],
    accept: ['#truste-consent-button'],
    hide: ['#truste-consent-track', '.truste_overlay', '.truste_box_overlay'],
  },
  {
    id: 'usercentrics',
    name: 'Usercentrics',
    // lives inside a shadow root
    banner: ['[data-testid="uc-container"]'],
    reject: ['[data-testid="uc-deny-all-button"]'],
    necessary: [],
    accept: ['[data-testid="uc-accept-all-button"]'],
    hide: ['#usercentrics-root'],
  },
  {
    id: 'usercentrics-v3',
    name: 'Usercentrics',
    banner: ['#usercentrics-cmp-ui'],
    reject: ['[data-action-type="deny"]'],
    necessary: [],
    // us (ccpa) banners only have this one
    accept: ['[data-action-type="accept"]', '#uc-ccpa-ok-button'],
  },
  {
    id: 'osano',
    name: 'Osano',
    banner: ['.osano-cm-dialog'],
    reject: ['.osano-cm-denyAll', '.osano-cm-deny'],
    necessary: [],
    accept: ['.osano-cm-accept-all', '.osano-cm-accept'],
    hide: ['.osano-cm-window'],
  },
  {
    // buttons are in an iframe, so the top page only hides the popup
    id: 'sourcepoint',
    name: 'Sourcepoint',
    banner: ['body > div[id^="sp_message_container_"]'],
    reject: [],
    necessary: [],
    accept: [],
  },
  {
    // runs inside sourcepoint's iframe, the whole frame is the banner
    id: 'sourcepoint-frame',
    name: 'Sourcepoint',
    banner: ['body'],
    reject: ['.sp_choice_type_13'],
    necessary: [],
    accept: ['.sp_choice_type_11', '.sp_choice_type_ACCEPT_ALL'],
    context: 'frame',
  },
];
