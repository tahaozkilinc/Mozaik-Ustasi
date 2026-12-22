import type { CapacitorConfig } from '@capacitor/cli';

/** Set MOZAIK_WEBVIEW_DEBUG=1 before `npx cap sync` to inspect the page on a test phone. */
const debugWebView = process.env.MOZAIK_WEBVIEW_DEBUG === '1';

const config: CapacitorConfig = {
  appId: 'com.mozaikustasi.game',
  appName: 'Mozaik Ustası',
  webDir: 'dist',
  backgroundColor: '#f3e8d2',
  // Nothing about the bridge's traffic goes to the system log.
  loggingBehavior: debugWebView ? 'debug' : 'none',
  server: {
    // The game is served from inside the app over a secure origin; it never navigates to
    // or loads pages from anywhere else.
    androidScheme: 'https',
    allowNavigation: [],
  },
  ios: {
    contentInset: 'never',
    webContentsDebuggingEnabled: debugWebView,
    allowsLinkPreview: false,
  },
  plugins: {
    // Reminders are scheduled on the phone; the icon is written by configure-android.ts.
    LocalNotifications: { smallIcon: 'ic_stat_mosaic', iconColor: '#2448a2' },
  },
  android: {
    backgroundColor: '#f3e8d2',
    allowMixedContent: false,
    webContentsDebuggingEnabled: debugWebView,
  },
};

export default config;
