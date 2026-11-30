import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { requestSignUpCode, verifySignUpCode, type RegisterInput } from '../api/auth'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { describeAuthError } from '../auth/messages'
import { describeCodeError } from '../auth/signUpCodeMessages'
import { readReturnPath } from '../auth/returnPath'
import { AuthLayout } from '../components/AuthLayout'
import { ErrorMessage } from '../components/ErrorMessage'
import { CheckIcon, HeartPulseIcon, MailIcon, UserIcon } from '../components/Icons'
import { EMAIL_RESEND_SECONDS, formatWait, useCooldown, waitAfter } from '../lib/useCooldown'

const MIN_PASSWORD_LENGTH = 12

export function RegisterPage() {
  const { authenticated, initError, register } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [role, setRole] = useState<RegisterInput['role']>('patient')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  // Email confirmation comes first: a code is sent, and only a confirmed email can sign up.
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [emailToken, setEmailToken] = useState<string | null>(null)
  const [codeBusy, setCodeBusy] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)
  const cooldown = useCooldown()

  const returnPath = readReturnPath(location.state)

  if (authenticated) {
    return <Navigate to={returnPath} replace />
  }

  const trimmedEmail = email.trim()
  const confirmed = emailToken !== null

  const sendCode = async () => {
    if (!trimmedEmail || cooldown.secondsLeft > 0) return
    setCodeBusy(true)
    setCodeError(null)
    try {
      await requestSignUpCode(trimmedEmail)
      setCodeSentTo(trimmedEmail)
      setCode('')
      cooldown.start(EMAIL_RESEND_SECONDS)
    } catch (error) {
      const wait = waitAfter(error)
      if (wait !== null) {
        cooldown.start(wait)
        setCodeSentTo(trimmedEmail)
        setCodeError(`Код уже надіслано. Новий можна попросити через ${formatWait(wait)}.`)
      } else {
        setCodeError(
          error instanceof ApiError ? error.message : 'Не вдалося надіслати код. Спробуйте ще раз.',
        )
      }
    } finally {
      setCodeBusy(false)
    }
  }

  const checkCode = async () => {
    if (!codeSentTo || code.length !== 6) return
    setCodeBusy(true)
    setCodeError(null)
    try {
      const { email_token } = await verifySignUpCode(codeSentTo, code)
      setEmailToken(email_token)
    } catch (error) {
      setCodeError(describeCodeError(error))
    } finally {
      setCodeBusy(false)
    }
  }

  const changeEmail = () => {
    setEmailToken(null)
    setCodeSentTo(null)
    setCode('')
    setCodeError(null)
    // The server counts the pause per address; for the same address it still says how long.
    cooldown.start(0)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setActionError(null)

    if (!emailToken || !codeSentTo) {
      setActionError('Спершу підтвердьте пошту кодом із листа.')
      return
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setActionError(`Пароль має містити щонайменше ${MIN_PASSWORD_LENGTH} символів.`)
      return
    }

    setBusy(true)

    try {
      await register({
        email: codeSentTo,
        email_token: emailToken,
        password,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        role,
      })
      navigate(returnPath, { replace: true })
    } catch (error) {
      // An expired confirmation (it lasts 30 minutes) means confirming the email again.
      if (error instanceof ApiError && error.status === 400) changeEmail()
      setActionError(describeAuthError(error, 'register'))
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Новий обліковий запис"
      title="Реєстрація в AIRehab"
      description="Оберіть, як ви будете користуватися AIRehab, і створіть захищений обліковий запис."
      icon={<UserIcon />}
      asideTitle="Почніть реабілітацію з правильного доступу"
      asideText="Пацієнт і лікар отримують доступ до свого кабінету одразу після реєстрації."
      asidePoints={[
        'Доступ до кабінету захищено',
        'Кабінет лікаря доступний одразу після реєстрації',
      ]}
      footer={
        <>
          Вже маєте обліковий запис?{' '}
          <Link to="/login" className="text-link">
            Увійти
          </Link>
        </>
      }
    >
      {initError && (
        <ErrorMessage
          title="AIRehab тимчасово недоступний"
          message={initError}
          onRetry={() => window.location.reload()}
          retryLabel="Перевірити знову"
        />
      )}

      {actionError && <ErrorMessage title="Не вдалося зареєструватися" message={actionError} />}

      <form className="auth-form" onSubmit={handleSubmit}>
        <fieldset className="role-choice">
          <legend className="role-choice__legend">Я створюю обліковий запис як</legend>

          <div className="role-choice__options">
            <label
              className={role === 'patient' ? 'role-option role-option--selected' : 'role-option'}
            >
              <input
                type="radio"
                name="registration-role"
                value="patient"
                checked={role === 'patient'}
                onChange={() => setRole('patient')}
                className="role-option__input"
              />
              <span className="role-option__icon" aria-hidden="true">
                <UserIcon />
              </span>
              <span className="role-option__body">
                <span className="role-option__title">Пацієнт</span>
                <span className="role-option__text">
                  Власний кабінет, план реабілітації та результати занять.
                </span>
              </span>
              <span className="role-option__check" aria-hidden="true">
                <CheckIcon />
              </span>
            </label>

            <label
              className={role === 'therapist' ? 'role-option role-option--selected' : 'role-option'}
            >
              <input
                type="radio"
                name="registration-role"
                value="therapist"
                checked={role === 'therapist'}
                onChange={() => setRole('therapist')}
                className="role-option__input"
              />
              <span className="role-option__icon" aria-hidden="true">
                <HeartPulseIcon />
              </span>
              <span className="role-option__body">
                <span className="role-option__title">Лікар</span>
                <span className="role-option__text">
                  Робота з пацієнтами, призначення вправ і контроль прогресу.
                </span>
              </span>
              <span className="role-option__check" aria-hidden="true">
                <CheckIcon />
              </span>
            </label>
          </div>
        </fieldset>

        <div className="info-note" aria-live="polite">
          {role === 'therapist' ? (
            <>
              <strong>Доступ лікаря активний одразу.</strong> Ви зможете запрошувати пацієнтів,
              призначати вправи та стежити за прогресом. Роль обирається під час реєстрації й
              пізніше не змінюється.
            </>
          ) : (
            <>
              <strong>Доступ пацієнта активний одразу.</strong> Ви зможете бачити власний план
              реабілітації, виконувати вправи та переглядати результати занять.
            </>
          )}
        </div>

        <fieldset className="role-choice form-step" aria-labelledby="email-step-title">
          <legend id="email-step-title" className="role-choice__legend">
            Підтвердіть пошту
          </legend>
          <label className="form-field">
            <span>Email</span>
            <input
              type="email"
              name="email"
              autoComplete="username"
              value={email}
              onChange={(event) => {
                setEmail(event.currentTarget.value)
                if (codeSentTo) changeEmail()
              }}
              readOnly={confirmed}
              required
            />
          </label>
          {!codeSentTo && (
            <p className="form-field__hint">
              Ми надішлемо на цю пошту код із 6 цифр. Без підтвердження зареєструватися не можна.
            </p>
          )}

          {confirmed ? (
            <div className="info-note" role="status">
              <strong>Пошту підтверджено.</strong> Заповніть решту даних і завершіть реєстрацію.{' '}
              <button type="button" className="text-link" onClick={changeEmail}>
                Змінити пошту
              </button>
            </div>
          ) : codeSentTo ? (
            <>
              <label className="form-field">
                <span>Код із листа</span>
                <input
                  type="text"
                  name="one-time-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(event) =>
                    setCode(event.currentTarget.value.replace(/\D/g, '').slice(0, 6))
                  }
                />
              </label>
              <p className="form-field__hint">
                Ми надіслали код на {codeSentTo}. Він дійсний 15 хвилин.
              </p>
              {codeError && <ErrorMessage title="Пошту не підтверджено" message={codeError} />}
              <div className="form-row">
                <button
                  type="button"
                  className="button button--primary button--block"
                  onClick={() => void checkCode()}
                  disabled={codeBusy || code.length !== 6}
                >
                  <CheckIcon aria-hidden="true" />
                  Підтвердити код
                </button>
                <button
                  type="button"
                  className="button button--ghost button--block"
                  onClick={() => void sendCode()}
                  disabled={codeBusy || cooldown.secondsLeft > 0}
                >
                  {cooldown.secondsLeft > 0
                    ? `Новий код через ${formatWait(cooldown.secondsLeft)}`
                    : 'Надіслати новий код'}
                </button>
              </div>
            </>
          ) : (
            <>
              {codeError && <ErrorMessage title="Код не надіслано" message={codeError} />}
              <button
                type="button"
                className="button button--ghost button--block"
                onClick={() => void sendCode()}
                disabled={codeBusy || !trimmedEmail || cooldown.secondsLeft > 0}
              >
                <MailIcon aria-hidden="true" />
                {codeBusy ? 'Надсилаємо код…' : 'Надіслати код підтвердження'}
              </button>
            </>
          )}
        </fieldset>

        <div className="form-row">
          <label className="form-field">
            <span>Ім’я</span>
            <input
              type="text"
              name="given-name"
              autoComplete="given-name"
              maxLength={100}
              value={firstName}
              onChange={(event) => setFirstName(event.currentTarget.value)}
              required
            />
          </label>

          <label className="form-field">
            <span>Прізвище</span>
            <input
              type="text"
              name="family-name"
              autoComplete="family-name"
              maxLength={100}
              value={lastName}
              onChange={(event) => setLastName(event.currentTarget.value)}
              required
            />
          </label>
        </div>

        <label className="form-field">
          <span>Пароль</span>
          <input
            type="password"
            name="new-password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
            required
          />
          <span className="form-field__hint">
            Щонайменше {MIN_PASSWORD_LENGTH} символів. Фраза з кількох слів підійде найкраще.
          </span>
        </label>

        <button
          type="submit"
          className="button button--primary button--lg button--block"
          disabled={busy || Boolean(initError) || !confirmed}
        >
          {busy ? (
            <span className="spinner spinner--sm" aria-hidden="true" />
          ) : (
            <UserIcon aria-hidden="true" />
          )}
          {busy
            ? 'Створюємо обліковий запис…'
            : role === 'therapist'
              ? 'Зареєструватися як лікар'
              : 'Зареєструватися як пацієнт'}
        </button>
      </form>
    </AuthLayout>
  )
}
