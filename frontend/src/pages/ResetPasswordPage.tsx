import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { confirmPasswordReset } from '../api/auth'
import { AuthLayout } from '../components/AuthLayout'
import { ErrorMessage } from '../components/ErrorMessage'
import { LockIcon } from '../components/Icons'

const MIN_PASSWORD_LENGTH = 12

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [passwordAgain, setPasswordAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)

    if (!token) {
      setError('Посилання недійсне або неповне.')
      return
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Пароль має містити щонайменше ${MIN_PASSWORD_LENGTH} символів.`)
      return
    }
    if (password !== passwordAgain) {
      setError('Паролі не співпадають.')
      return
    }

    setBusy(true)
    try {
      await confirmPasswordReset(token, password)
      setDone(true)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Посилання вже використано або його термін минув.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Новий пароль"
      title="Створіть новий пароль"
      description="Використайте фразу, яку ви легко запам’ятаєте."
      icon={<LockIcon />}
      asideTitle="Після зміни пароль буде оновлено"
      asideText="Інші відкриті входи будуть завершені."
      asidePoints={['Пароль перевіряється під час збереження', 'Посилання діє лише один раз']}
      footer={
        <Link to="/login" className="text-link">
          Повернутися до входу
        </Link>
      }
    >
      {error && <ErrorMessage title="Не вдалося змінити пароль" message={error} />}
      {done ? (
        <div className="auth-success" role="status">
          <strong>Пароль змінено</strong>
          <p>Тепер можна увійти з новим паролем.</p>
          <Link to="/login" className="button button--primary button--lg button--block">
            Увійти
          </Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="form-field">
            <span>Новий пароль</span>
            <input
              type="password"
              name="new-password"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              required
            />
          </label>
          <label className="form-field">
            <span>Повторіть пароль</span>
            <input
              type="password"
              name="new-password-again"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              value={passwordAgain}
              onChange={(event) => setPasswordAgain(event.currentTarget.value)}
              required
            />
          </label>
          <button
            type="submit"
            className="button button--primary button--lg button--block"
            disabled={busy || !token}
          >
            {busy ? 'Зберігаємо…' : 'Змінити пароль'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
