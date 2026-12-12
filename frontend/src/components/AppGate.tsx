import { useEffect, useRef, type ReactNode } from 'react'
import { APP_VERSION, updateTo, useNewVersion } from '../lib/appVersion'
import { useOffline } from '../lib/useOffline'
import { useWorkInProgress } from '../lib/workInProgress'
import { RefreshIcon, WifiOffIcon } from './Icons'

interface AppGateProps {
  children: ReactNode
  version?: string | null
}

/**
 * Lets people use only the current version, and only online. Neither screen interrupts a
 * recording or an analysis: they appear once it is finished.
 */
export function AppGate({ children, version = APP_VERSION }: AppGateProps) {
  const newVersion = useNewVersion(version)
  const { offline, retry } = useOffline()
  const working = useWorkInProgress()

  if (newVersion && !offline && !working) {
    return (
      <main className="app-gate">
        <section className="error-card" aria-labelledby="update-title">
          <span className="error-card__icon" aria-hidden="true">
            <RefreshIcon />
          </span>
          <p className="eyebrow">AIRehab · оновлення</p>
          <h1 id="update-title">Доступна нова версія</h1>
          <p className="error-card__text">
            Оновіть застосунок, щоб продовжити. Це займе кілька секунд, усе збережене залишиться.
          </p>
          <div className="error-card__actions">
            <button
              type="button"
              className="button button--primary"
              onClick={() => updateTo(newVersion)}
            >
              Оновити
            </button>
          </div>
        </section>
      </main>
    )
  }

  return (
    <>
      {children}
      {offline && !working && <OfflineScreen onRetry={retry} />}
    </>
  )
}

/** Covers the page but keeps it, so a half-written text is still there when the network is back. */
function OfflineScreen({ onRetry }: { onRetry: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const show = () => {
      if (!dialog.open) dialog.showModal?.()
    }
    show()
    // Escape or the phone's "back" must not open the page again.
    dialog.addEventListener('close', show)
    return () => {
      dialog.removeEventListener('close', show)
      if (dialog.open) dialog.close?.()
    }
  }, [])

  return (
    <dialog ref={ref} className="app-gate app-gate--dialog" aria-labelledby="offline-title">
      <section className="error-card">
        <span className="error-card__icon" aria-hidden="true">
          <WifiOffIcon />
        </span>
        <p className="eyebrow">AIRehab · з’єднання</p>
        <h1 id="offline-title">Немає інтернету</h1>
        <p className="error-card__text">
          Перевірте Wi-Fi або мобільний інтернет. Щойно з’єднання з’явиться, ви продовжите з того
          самого місця.
        </p>
        <div className="error-card__actions">
          <button type="button" className="button button--primary" onClick={onRetry}>
            Спробувати ще раз
          </button>
        </div>
      </section>
    </dialog>
  )
}
