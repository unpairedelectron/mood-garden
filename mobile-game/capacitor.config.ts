import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Permanent once the first build is uploaded to a store. Change it before then if you own a domain.
  appId: 'app.moodgarden.forest',
  appName: 'Mood Garden',
  webDir: 'dist',
  backgroundColor: '#0e1622',
  loggingBehavior: 'debug',
  ios: { contentInset: 'never', scrollEnabled: false, allowsLinkPreview: false },
  android: { allowMixedContent: false },
  plugins: {
    SplashScreen: { launchAutoHide: false, backgroundColor: '#0e1622', androidScaleType: 'CENTER_CROP', showSpinner: false },
  },
};
export default config;
