import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { requestPasswordReset } from '../api/auth'
import { AuthLayout } from '../components/AuthLayout'
import { ErrorMessage } from '../components/ErrorMessage'
import { MailIcon } from '../components/Icons'
import { EMAIL_RESEND_SECONDS, formatWait, useCooldown, waitAfter } from '../lib/useCooldown'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cooldown = useCooldown()

  const send = async () => {
    if (cooldown.secondsLeft > 0) return
    setBusy(true)
    setError(null)

    try {
      await requestPasswordReset(email.trim())
      setSent(true)
      cooldown.start(EMAIL_RESEND_SECONDS)
    } catch (reason: unknown) {
      const wait = waitAfter(reason)
      if (wait !== null) {
        cooldown.start(wait)
        setError(`Лист уже надіслано нещодавно. Спробуйте через ${formatWait(wait)}.`)
      } else {
        setError('Не вдалося надіслати лист. Спробуйте ще раз.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Відновлення доступу"
      title="Забули пароль?"
      description="Вкажіть пошту, яку використовували для входу."
      icon={<MailIcon />}
      asideTitle="Відновіть доступ спокійно"
      asideText="Посилання для зміни пароля дійсне лише деякий час."
      asidePoints={['Посилання можна використати один раз', 'Зміна пароля завершує інші входи']}
      footer={
        <Link to="/login" className="text-link">
          Повернутися до входу
        </Link>
      }
    >
      {error && <ErrorMessage title="Не вдалося продовжити" message={error} />}
      {sent ? (
        <div className="auth-success" role="status">
          <strong>Перевірте пошту</strong>
          <p>Якщо цей обліковий запис існує, ми надіслали посилання для зміни пароля.</p>
          <button
            type="button"
            className="button button--secondary button--block"
            onClick={() => void send()}
            disabled={busy || cooldown.secondsLeft > 0}
          >
            {cooldown.secondsLeft > 0
              ? `Надіслати ще раз через ${formatWait(cooldown.secondsLeft)}`
              : 'Надіслати лист ще раз'}
          </button>
        </div>
      ) : (
        <form
          className="auth-form"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault()
            void send()
          }}
        >
          <label className="form-field">
            <span>Пошта</span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              required
            />
          </label>
          <button
            type="submit"
            className="button button--primary button--lg button--block"
            disabled={busy || cooldown.secondsLeft > 0}
          >
            {busy
              ? 'Надсилаємо…'
              : cooldown.secondsLeft > 0
                ? `Спробуйте через ${formatWait(cooldown.secondsLeft)}`
                : 'Надіслати посилання'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
