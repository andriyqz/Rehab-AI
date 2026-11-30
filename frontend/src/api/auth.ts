import { clearSession, setSession } from '../auth/session'
import { apiRequest, type RequestOptions } from './client'

export type AppRole = 'patient' | 'therapist'

export interface UserProfile {
  id: string
  email: string
  role: AppRole
  is_active: boolean
  first_name: string | null
  last_name: string | null
  date_of_birth: string | null
  email_confirmed: boolean
}

export interface AuthSession {
  access_token: string
  token_type: 'bearer'
  expires_in: number
  user: UserProfile
}

export interface RegisterInput {
  email: string
  /** From verifySignUpCode: proof that the email was confirmed with the code. */
  email_token: string
  password: string
  first_name: string
  last_name: string
  role: 'patient' | 'therapist'
}

export interface AuthMessage {
  message: string
}

/** Sign-up, step 1: email a 6-digit code to the address. */
export function requestSignUpCode(email: string): Promise<AuthMessage> {
  return apiRequest<AuthMessage>(
    '/api/v1/auth/sign-up/code',
    { method: 'POST', body: JSON.stringify({ email }) },
    { authenticated: false },
  )
}

/** Sign-up, step 2: the code from the email; returns the token sign-up requires. */
export function verifySignUpCode(email: string, code: string): Promise<{ email_token: string }> {
  return apiRequest<{ email_token: string }>(
    '/api/v1/auth/sign-up/verify',
    { method: 'POST', body: JSON.stringify({ email, code }) },
    { authenticated: false },
  )
}

export function requestPasswordReset(email: string): Promise<AuthMessage> {
  return apiRequest<AuthMessage>(
    '/api/v1/auth/password-reset/request',
    { method: 'POST', body: JSON.stringify({ email }) },
    { authenticated: false },
  )
}

export function confirmPasswordReset(token: string, newPassword: string): Promise<AuthMessage> {
  return apiRequest<AuthMessage>(
    '/api/v1/auth/password-reset/confirm',
    { method: 'POST', body: JSON.stringify({ token, new_password: newPassword }) },
    { authenticated: false },
  )
}

export function requestEmailConfirmation(email: string): Promise<AuthMessage> {
  return apiRequest<AuthMessage>(
    '/api/v1/auth/email-confirmation/request',
    { method: 'POST', body: JSON.stringify({ email }) },
    { authenticated: false },
  )
}

export function confirmEmail(token: string): Promise<AuthMessage> {
  return apiRequest<AuthMessage>(
    '/api/v1/auth/email-confirmation/confirm',
    { method: 'POST', body: JSON.stringify({ token }) },
    { authenticated: false },
  )
}

// The refresh cookie travels only on the /auth requests that set, use or clear it.
const WITH_COOKIE = { credentials: 'include' } as const

async function startSession(path: string, body: unknown): Promise<AuthSession> {
  const session = await apiRequest<AuthSession>(
    path,
    { method: 'POST', body: JSON.stringify(body) },
    { authenticated: false, ...WITH_COOKIE },
  )
  setSession(session)
  return session
}

export function fetchCurrentUser(options: RequestOptions = {}): Promise<UserProfile> {
  return apiRequest<UserProfile>('/api/v1/auth/me', options)
}

export function login(email: string, password: string): Promise<AuthSession> {
  return startSession('/api/v1/auth/login', { email, password })
}

export function register(input: RegisterInput): Promise<AuthSession> {
  return startSession('/api/v1/auth/register', input)
}

export async function logout(): Promise<void> {
  try {
    await apiRequest<void>(
      '/api/v1/auth/logout',
      { method: 'POST' },
      { authenticated: false, ...WITH_COOKIE },
    )
  } finally {
    clearSession()
  }
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<AuthSession> {
  const session = await apiRequest<AuthSession>(
    '/api/v1/auth/change-password',
    {
      method: 'POST',
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    },
    WITH_COOKIE,
  )
  setSession(session)
  return session
}
