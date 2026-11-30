import { defineConfig } from 'wxt';

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  manifest: {
    name: 'Cookie Banner Closer',
    permissions: ['storage'],
    // needed for the toolbar badge until the popup exists
    action: { default_title: 'Cookie Banner Closer' },
  },
});
