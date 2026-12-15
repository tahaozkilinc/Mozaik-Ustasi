import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mozaikustasi.game',
  appName: 'Mozaik Ustası',
  webDir: 'dist',
  backgroundColor: '#f3e8d2',
  ios: {
    contentInset: 'never',
  },
  android: {
    backgroundColor: '#f3e8d2',
  },
};

export default config;
