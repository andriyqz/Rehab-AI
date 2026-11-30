import { useState } from 'react'
import { requestEmailConfirmation } from '../../api/auth'
import { MailIcon } from '../../components/Icons'
import { EMAIL_RESEND_SECONDS, formatWait, useCooldown, waitAfter } from '../../lib/useCooldown'

/** Shown in the profile while the email is not confirmed: sends the confirmation link again. */
export function EmailConfirmationNotice({ email }: { email: string }) {
  const cooldown = useCooldown()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const send = async () => {
    setBusy(true)
    setMessage(null)
    try {
      await requestEmailConfirmation(email)
      cooldown.start(EMAIL_RESEND_SECONDS)
      setMessage(`Лист надіслано на ${email}. Відкрийте його й натисніть посилання.`)
    } catch (reason: unknown) {
      const wait = waitAfter(reason)
      if (wait !== null) {
        cooldown.start(wait)
        setMessage(`Лист уже надіслано нещодавно. Новий можна попросити через ${formatWait(wait)}.`)
      } else {
        setMessage('Не вдалося надіслати лист. Спробуйте ще раз.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card email-notice" aria-labelledby="email-notice-title">
      <span className="card__header-icon" aria-hidden="true">
        <MailIcon />
      </span>
      <div>
        <h2 id="email-notice-title">Пошту не підтверджено</h2>
        <p>Підтвердьте пошту, щоб за потреби відновити пароль через лист.</p>
        {message && <p role="status">{message}</p>}
        <button
          type="button"
          className="button button--secondary button--sm"
          onClick={() => void send()}
          disabled={busy || cooldown.secondsLeft > 0}
        >
          {cooldown.secondsLeft > 0
            ? `Надіслати ще раз через ${formatWait(cooldown.secondsLeft)}`
            : 'Надіслати лист для підтвердження'}
        </button>
      </div>
    </section>
  )
}
