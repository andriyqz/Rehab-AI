import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../api/client'

/** The server lets a new email with a link go out only once a minute per address. */
export const EMAIL_RESEND_SECONDS = 60

/** A countdown in whole seconds: a button stays disabled until it reaches zero. */
export function useCooldown(initialSeconds = 0) {
  const [until, setUntil] = useState(() =>
    initialSeconds > 0 ? Date.now() + initialSeconds * 1000 : 0,
  )
  const [now, setNow] = useState(() => Date.now())
  const secondsLeft = Math.max(0, Math.ceil((until - now) / 1000))

  useEffect(() => {
    if (until <= Date.now()) return
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [until])

  const start = useCallback((seconds: number) => {
    const startedAt = Date.now()
    setNow(startedAt)
    setUntil(startedAt + seconds * 1000)
  }, [])

  return { secondsLeft, start }
}

/** How long to wait after a refused request: what the server said, or a minute. */
export function waitAfter(reason: unknown): number | null {
  if (!(reason instanceof ApiError) || reason.status !== 429) return null
  return reason.retryAfter ?? EMAIL_RESEND_SECONDS
}

/** "1 хв 5 с" or "45 с". */
export function formatWait(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  if (minutes === 0) return `${rest} с`
  return rest === 0 ? `${minutes} хв` : `${minutes} хв ${rest} с`
}
