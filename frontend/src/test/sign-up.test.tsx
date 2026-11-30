import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { requestSignUpCode, verifySignUpCode } from '../api/auth'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { RegisterPage } from '../pages/RegisterPage'

vi.mock('../api/auth', () => ({
  requestSignUpCode: vi.fn(),
  verifySignUpCode: vi.fn(),
}))
vi.mock('../auth/useAuth', () => ({ useAuth: vi.fn() }))

const register = vi.fn()

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue({
    authenticated: false,
    initError: null,
    register,
  } as unknown as ReturnType<typeof useAuth>)
  vi.mocked(requestSignUpCode).mockResolvedValue({ message: 'ok' })
})

afterEach(() => {
  vi.clearAllMocks()
})

function renderPage() {
  render(
    <MemoryRouter>
      <RegisterPage />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

async function sendCode(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Email'), 'olena@example.com')
  await user.click(screen.getByRole('button', { name: 'Надіслати код підтвердження' }))
}

describe('Sign-up with a confirmed email', () => {
  it('does not let anyone sign up before the email is confirmed', () => {
    renderPage()

    expect(screen.getByRole('button', { name: 'Зареєструватися як пацієнт' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Надіслати код підтвердження' })).toBeDisabled()
  })

  it('sends a code, accepts it, then creates the account with the confirmation', async () => {
    vi.mocked(verifySignUpCode).mockResolvedValue({ email_token: 'confirmed-token' })
    const user = renderPage()

    await sendCode(user)
    expect(requestSignUpCode).toHaveBeenCalledWith('olena@example.com')
    expect(screen.getByText(/Ми надіслали код на olena@example.com/)).toBeInTheDocument()

    await user.type(screen.getByLabelText('Код із листа'), '12a34 56')
    await user.click(screen.getByRole('button', { name: 'Підтвердити код' }))

    expect(verifySignUpCode).toHaveBeenCalledWith('olena@example.com', '123456')
    expect(await screen.findByText('Пошту підтверджено.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Ім’я'), 'Олена')
    await user.type(screen.getByLabelText('Прізвище'), 'Коваль')
    await user.type(screen.getByLabelText(/^Пароль/), 'correct-horse-battery')
    await user.click(screen.getByRole('button', { name: 'Зареєструватися як пацієнт' }))

    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'olena@example.com',
        email_token: 'confirmed-token',
        role: 'patient',
      }),
    )
  })

  it('says when the code is wrong', async () => {
    vi.mocked(verifySignUpCode).mockRejectedValue(
      new ApiError('Сервер відхилив запит.', 'unknown', 400, 'Wrong code'),
    )
    const user = renderPage()

    await sendCode(user)
    await user.type(screen.getByLabelText('Код із листа'), '000000')
    await user.click(screen.getByRole('button', { name: 'Підтвердити код' }))

    expect(await screen.findByText(/Невірний код/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Зареєструватися як пацієнт' })).toBeDisabled()
  })

  it('waits before another code and says how long', async () => {
    vi.mocked(requestSignUpCode).mockRejectedValue(
      new ApiError('Забагато запитів.', 'unknown', 429, undefined, undefined, 40),
    )
    const user = renderPage()

    await sendCode(user)

    expect(await screen.findByText(/Новий можна попросити через 40 с/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Новий код через/ })).toBeDisabled()
  })

  it('asks to confirm again when the address is changed', async () => {
    vi.mocked(verifySignUpCode).mockResolvedValue({ email_token: 'confirmed-token' })
    const user = renderPage()
    await sendCode(user)
    await user.type(screen.getByLabelText('Код із листа'), '123456')
    await user.click(screen.getByRole('button', { name: 'Підтвердити код' }))
    await screen.findByText('Пошту підтверджено.')

    await user.click(screen.getByRole('button', { name: 'Змінити пошту' }))

    expect(screen.getByRole('button', { name: 'Зареєструватися як пацієнт' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Надіслати код підтвердження' })).toBeEnabled()
  })
})
