import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.billarcontrol.app',
  appName: 'Billar Control',
  android: {
    loggingBehavior: 'none'
  },
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: false
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#0a140f',
      showSpinner: false,
      androidSplashResourceName: 'splash'
    }
  }
};

export default config;
