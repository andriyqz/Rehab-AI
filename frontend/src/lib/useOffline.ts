import { useCallback, useEffect, useState } from 'react'
import { isServerReachable } from './appVersion'

const RETRY_MS = 5000

/** True while there is no internet. `retry` checks at once instead of waiting. */
export function useOffline() {
  const [offline, setOffline] = useState(false)

  const check = useCallback(async () => {
    // Browsers are sometimes wrong about being offline, so ask the server before saying so.
    setOffline(!navigator.onLine && !(await isServerReachable()))
  }, [])

  useEffect(() => {
    const onChange = () => void check()
    window.addEventListener('online', onChange)
    window.addEventListener('offline', onChange)
    const start = window.setTimeout(onChange, 0)
    return () => {
      window.clearTimeout(start)
      window.removeEventListener('online', onChange)
      window.removeEventListener('offline', onChange)
    }
  }, [check])

  useEffect(() => {
    if (!offline) return
    const timer = window.setInterval(() => void check(), RETRY_MS)
    return () => window.clearInterval(timer)
  }, [check, offline])

  return { offline, retry: check }
}
