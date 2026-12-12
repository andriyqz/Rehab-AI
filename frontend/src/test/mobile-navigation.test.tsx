import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../app/App'
import { AuthContext, type AuthContextValue } from '../auth/AuthContext'
import { TherapistQuestionsProvider } from '../lib/TherapistQuestionsProvider'

vi.mock('../api/helpRequests', () => ({
  listNeedsAttention: vi.fn(() => new Promise(() => undefined)),
}))

function open(path: string, role: 'patient' | 'therapist') {
  const auth: AuthContextValue = {
    initialized: true,
    authenticated: true,
    initError: null,
    role,
    user: null,
    userLoading: false,
    userError: null,
    refreshUser: vi.fn(),
    updateUser: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  }
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="*"
            element={
              <TherapistQuestionsProvider>
                <App />
              </TherapistQuestionsProvider>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

const menuLinks = () =>
  within(screen.getByRole('navigation', { name: 'Меню' }))
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')])

describe('The bottom menu of a phone', () => {
  it('has every section of the patient', () => {
    open('/patient/exercises', 'patient')
    expect(menuLinks()).toEqual([
      ['Головна', '/patient'],
      ['Вправи', '/patient/exercises'],
      ['Лікарі', '/patient/therapists'],
      ['Запрошення', '/patient/invitations'],
      ['Профіль', '/profile'],
    ])
    const menu = screen.getByRole('navigation', { name: 'Меню' })
    expect(within(menu).getByRole('link', { current: 'page' })).toHaveTextContent('Вправи')
  })

  it('has every section of the doctor', () => {
    open('/therapist/today', 'therapist')
    expect(menuLinks().map(([label]) => label)).toEqual([
      'Сьогодні',
      'Пацієнти',
      'Вправи',
      'Запитання',
      'Профіль',
    ])
  })

  it('is out of the way while an exercise is recorded', () => {
    open('/patient/exercises/assignment-1/execute', 'patient')
    expect(screen.queryByRole('navigation', { name: 'Меню' })).not.toBeInTheDocument()
  })
})
