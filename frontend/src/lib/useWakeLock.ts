import { useEffect } from 'react'

/** Keeps the screen on: a phone that falls asleep stops its camera. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let disposed = false
    let lock: WakeLockSentinel | null = null

    const acquire = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (disposed) void next.release().catch(() => undefined)
        else lock = next
      } catch {
        // Refused, for example in battery saving mode: everything else still works.
      }
    }

    void acquire()
    // The browser lets the lock go whenever the page is hidden.
    const onChange = () => void acquire()
    document.addEventListener('visibilitychange', onChange)
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', onChange)
      void lock?.release().catch(() => undefined)
    }
  }, [active])
}
