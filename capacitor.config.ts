import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Fun with Flags as an iOS and Android app. The apps load the web build from `dist-native`
 * (made by `npm run app:sync`), so the website and the apps share every line of game code.
 */
const config: CapacitorConfig = {
  appId: 'io.github.aishvaryaramesh08.funwithflags',
  appName: 'Fun with Flags',
  webDir: 'dist-native',
  backgroundColor: '#f3ebde',
  ios: {
    // The page handles the notch and home indicator itself (env(safe-area-inset-*))
    contentInset: 'never',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 3000, // upper bound; the app hides it as soon as the first screen draws
      launchAutoHide: true,
      backgroundColor: '#f3ebde',
      showSpinner: false,
    },
  },
}

export default config
