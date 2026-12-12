import { useEffect, useState } from 'react'

/** Set by vite.config.ts; null in development and in tests, where nothing is checked. */
export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : null

const CHECK_INTERVAL_MS = 5 * 60 * 1000
const ATTEMPT_KEY = 'rehab-ai.update-attempt'

async function fetchVersionFile(): Promise<Response | null> {
  try {
    return await fetch('/version.json', { cache: 'no-store', credentials: 'omit' })
  } catch {
    return null
  }
}

/** True when our server answers, whatever the browser thinks about the network. */
export async function isServerReachable(): Promise<boolean> {
  return (await fetchVersionFile()) !== null
}

/** The version the server gives out now, or null when it cannot be told. */
export async function fetchPublishedVersion(): Promise<string | null> {
  const response = await fetchVersionFile()
  if (!response?.ok) return null
  try {
    const body: unknown = await response.json()
    if (typeof body !== 'object' || body === null || !('version' in body)) return null
    return typeof body.version === 'string' && body.version !== '' ? body.version : null
  } catch {
    return null
  }
}

function readAttempt(): string | null {
  try {
    return window.sessionStorage.getItem(ATTEMPT_KEY)
  } catch {
    return null
  }
}

/** Loads the new version. */
export function updateTo(version: string) {
  try {
    window.sessionStorage.setItem(ATTEMPT_KEY, version)
  } catch {
    // Only protects from asking twice for the same version.
  }
  window.location.reload()
}

/**
 * The version to update to, or null when this page is up to date. Checked at the start, when
 * the person comes back to the app, every few minutes, and when a part of an old page is gone.
 */
export function useNewVersion(current: string | null): string | null {
  const [newVersion, setNewVersion] = useState<string | null>(null)

  useEffect(() => {
    if (current === null) return
    let disposed = false
    const check = async () => {
      if (document.visibilityState === 'hidden') return
      const published = await fetchPublishedVersion()
      if (disposed || published === null) return
      // Reloaded for this version already and still the old page: a server problem. Asking again
      // would lock everyone out, so let people work.
      const pointless = readAttempt() === published
      setNewVersion(published !== current && !pointless ? published : null)
    }
    const onChange = () => void check()

    onChange()
    const timer = window.setInterval(onChange, CHECK_INTERVAL_MS)
    document.addEventListener('visibilitychange', onChange)
    window.addEventListener('vite:preloadError', onChange)
    return () => {
      disposed = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onChange)
      window.removeEventListener('vite:preloadError', onChange)
    }
  }, [current])

  return newVersion
}
