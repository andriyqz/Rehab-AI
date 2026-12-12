import { useEffect, useSyncExternalStore } from 'react'

/**
 * Work that would be lost if the page went away: a recording, an upload, an analysis.
 * The update and "no internet" screens wait until there is none.
 */
let running = 0
const listeners = new Set<() => void>()

function change(by: number) {
  running += by
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Marks this component's work as one that must not be interrupted. */
export function useKeepWork(active: boolean) {
  useEffect(() => {
    if (!active) return
    change(1)
    return () => change(-1)
  }, [active])
}

export function useWorkInProgress(): boolean {
  return useSyncExternalStore(subscribe, () => running > 0)
}
