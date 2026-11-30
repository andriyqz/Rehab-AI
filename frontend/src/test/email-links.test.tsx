import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestEmailConfirmation, requestPasswordReset } from '../api/auth'
import { ApiError } from '../api/client'
import { EmailConfirmationPage } from '../pages/EmailConfirmationPage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { EmailConfirmationNotice } from '../pages/profile/EmailConfirmationNotice'

vi.mock('../api/auth', () => ({
  confirmEmail: vi.fn(),
  requestEmailConfirmation: vi.fn(),
  requestPasswordReset: vi.fn(),
}))

const tooSoon = (seconds: number) =>
  new ApiError('Забагато запитів.', 'unknown', 429, undefined, undefined, seconds)

afterEach(() => {
  vi.clearAllMocks()
})

describe('Sending an email with a link again', () => {
  it('waits a minute after sign-up before offering another confirmation email', () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/confirm-email', state: { email: 'a@b.c' } }]}>
        <EmailConfirmationPage />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('button', { name: /Надіслати ще раз через (1 хв|59 с)/ }),
    ).toBeDisabled()
  })

  it('tells how long to wait when the server refuses a new reset email', async () => {
    const user = userEvent.setup()
    vi.mocked(requestPasswordReset).mockRejectedValue(tooSoon(42))
    render(
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Пошта'), 'ivan@example.com')
    await user.click(screen.getByRole('button', { name: 'Надіслати посилання' }))

    expect(await screen.findByText(/Спробуйте через 42 с\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Спробуйте через 4[12] с/ })).toBeDisabled()
  })

  it('offers to send the reset email again only after a minute', async () => {
    const user = userEvent.setup()
    vi.mocked(requestPasswordReset).mockResolvedValue({ message: 'ok' })
    render(
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Пошта'), 'ivan@example.com')
    await user.click(screen.getByRole('button', { name: 'Надіслати посилання' }))

    expect(await screen.findByText('Перевірте пошту')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Надіслати ще раз через/ })).toBeDisabled()
  })
})

describe('Email status in the profile', () => {
  it('sends the confirmation email and then waits before the next one', async () => {
    const user = userEvent.setup()
    vi.mocked(requestEmailConfirmation).mockResolvedValue({ message: 'ok' })
    render(<EmailConfirmationNotice email="ivan@example.com" />)

    await user.click(screen.getByRole('button', { name: 'Надіслати лист для підтвердження' }))

    expect(requestEmailConfirmation).toHaveBeenCalledWith('ivan@example.com')
    expect(await screen.findByText(/Лист надіслано на ivan@example.com/)).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Надіслати ще раз через/ })).toBeDisabled(),
    )
  })
})
