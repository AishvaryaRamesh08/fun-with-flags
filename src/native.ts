/**
 * Bits that only apply inside the iOS/Android app (Capacitor). On the website these do nothing.
 */
import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { SplashScreen } from '@capacitor/splash-screen'
import { StatusBar, Style } from '@capacitor/status-bar'

export const isNativeApp = Capacitor.isNativePlatform()

/** Real haptic taps on phones (iPhones have no navigator.vibrate) */
export const nativeHaptics = {
  right: () => Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}),
  wrong: () => Haptics.notification({ type: NotificationType.Error }).catch(() => {}),
  finish: () => Haptics.notification({ type: NotificationType.Success }).catch(() => {}),
}

/** Status bar icons dark on light themes (Paper), light on dark themes; bar colour matches the page on Android */
export function syncStatusBar(theme: string, background: string) {
  if (!isNativeApp) return
  const light = theme === 'paper'
  StatusBar.setStyle({ style: light ? Style.Light : Style.Dark }).catch(() => {})
  if (Capacitor.getPlatform() === 'android') StatusBar.setBackgroundColor({ color: background }).catch(() => {})
}

/** Hide the launch screen once the first screen has drawn */
export function appReady() {
  if (isNativeApp) SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {})
}
