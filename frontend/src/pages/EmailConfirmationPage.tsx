import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { confirmEmail, requestEmailConfirmation } from '../api/auth'
import { AuthLayout } from '../components/AuthLayout'
import { ErrorMessage } from '../components/ErrorMessage'
import { MailIcon } from '../components/Icons'
import { EMAIL_RESEND_SECONDS, formatWait, useCooldown, waitAfter } from '../lib/useCooldown'

export function EmailConfirmationPage() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const token = searchParams.get('token') ?? ''
  const email =
    typeof location.state === 'object' && location.state && 'email' in location.state
      ? String(location.state.email)
      : ''
  const [busy, setBusy] = useState(Boolean(token))
  const [confirmed, setConfirmed] = useState(false)
  const [resent, setResent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Sign-up has just sent the first email: the next one only after a minute.
  const cooldown = useCooldown(email && !token ? EMAIL_RESEND_SECONDS : 0)

  useEffect(() => {
    if (!token) return
    confirmEmail(token)
      .then(() => setConfirmed(true))
      .catch(() => setError('Посилання вже використано або його термін минув.'))
      .finally(() => setBusy(false))
  }, [token])

  const resend = async () => {
    if (!email || cooldown.secondsLeft > 0) return
    setBusy(true)
    setError(null)
    try {
      await requestEmailConfirmation(email)
      setResent(true)
      cooldown.start(EMAIL_RESEND_SECONDS)
    } catch (reason: unknown) {
      const wait = waitAfter(reason)
      if (wait !== null) {
        cooldown.start(wait)
        setError(`Лист уже надіслано. Новий можна попросити через ${formatWait(wait)}.`)
      } else {
        setError('Не вдалося надіслати лист. Спробуйте ще раз.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Пошта"
      title={confirmed ? 'Пошту підтверджено' : 'Перевірте пошту'}
      description={
        confirmed
          ? 'Тепер ви можете користуватися обліковим записом.'
          : 'Ми надіслали посилання для підтвердження пошти.'
      }
      icon={<MailIcon />}
      asideTitle="Останній крок реєстрації"
      asideText="Відкрийте лист і натисніть посилання для підтвердження."
      asidePoints={['Посилання дійсне деякий час', 'Лист можна надіслати ще раз']}
      footer={
        <Link to="/login" className="text-link">
          Перейти до входу
        </Link>
      }
    >
      {error && <ErrorMessage title="Не вдалося підтвердити пошту" message={error} />}
      {confirmed ? (
        <div className="auth-success" role="status">
          <strong>Готово</strong>
          <p>Вашу пошту успішно підтверджено.</p>
        </div>
      ) : (
        <div className="auth-card__body">
          {email && (
            <p>
              Ми надіслали лист на <strong>{email}</strong>.
            </p>
          )}
          {resent && <p role="status">Лист надіслано ще раз.</p>}
          {email && (
            <button
              type="button"
              className="button button--secondary button--lg button--block"
              onClick={resend}
              disabled={busy || cooldown.secondsLeft > 0}
            >
              {cooldown.secondsLeft > 0
                ? `Надіслати ще раз через ${formatWait(cooldown.secondsLeft)}`
                : 'Надіслати лист ще раз'}
            </button>
          )}
        </div>
      )}
    </AuthLayout>
  )
}
