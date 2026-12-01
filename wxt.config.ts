import { defineConfig } from 'wxt';

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  manifest: {
    name: 'Cookie Banner Closer',
    // activeTab: the popup can read the current site only when opened
    permissions: ['storage', 'activeTab'],
    action: { default_title: 'Cookie Banner Closer' },
    homepage_url: 'https://github.com/emig23/cookie-banner-closer',
  },
});
