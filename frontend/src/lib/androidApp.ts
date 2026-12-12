/** The APK of the latest release; mobile/README.md tells how it gets there. */
export const ANDROID_APK_URL =
  'https://github.com/andriyqz/Rehab-AI/releases/latest/download/airehab.apk'

/**
 * Older apps ask to install a new APK before anything else. Most changes reach the app with the
 * site, so raise it only after the APK itself had to change and its release is published.
 */
export const MIN_ANDROID_VERSION = 1

const STORAGE_KEY = 'rehab-ai.android-version'

/**
 * The version of the Android app this page is opened in, or null in a browser. The app opens the
 * site at /?android=<version>; it is kept for this tab only, because the phone's browser shares
 * its other storage with the app.
 */
export function readAndroidVersion(): number | null {
  const given = new URLSearchParams(window.location.search).get('android')
  try {
    if (given && /^\d{1,6}$/.test(given)) window.sessionStorage.setItem(STORAGE_KEY, given)
    const stored = window.sessionStorage.getItem(STORAGE_KEY)
    return stored === null ? null : Number(stored)
  } catch {
    return null
  }
}
