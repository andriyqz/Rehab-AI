import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { AppSidebar } from '../components/AppSidebar'
import { Brand } from '../components/Brand'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { MenuIcon } from '../components/Icons'

/** Pages that render their own full-screen split layout without site chrome. */
const STANDALONE_PATHS = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/confirm-email',
]

function SkipLink() {
  return (
    <a className="skip-link" href="#main-content">
      Перейти до вмісту
    </a>
  )
}

function WorkspaceLayout() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="app-layout">
      <SkipLink />
      <AppSidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="app-layout__content">
        <header className="mobile-bar">
          <Brand />
          <button
            type="button"
            className="icon-button"
            onClick={() => setMenuOpen(true)}
            aria-label="Відкрити меню"
            aria-expanded={menuOpen}
          >
            <MenuIcon />
          </button>
        </header>

        <main className="workspace-main" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export function App() {
  const { authenticated, role } = useAuth()
  const { pathname } = useLocation()

  if (STANDALONE_PATHS.includes(pathname)) {
    return (
      <div className="standalone-shell">
        <SkipLink />
        <main id="main-content">
          <Outlet />
        </main>
      </div>
    )
  }

  if (authenticated && (role === 'patient' || role === 'therapist')) {
    return <WorkspaceLayout />
  }

  return (
    <div className="app-shell">
      <SkipLink />
      <Header />

      <main
        className={pathname === '/' ? 'app-main app-main--landing' : 'app-main'}
        id="main-content"
      >
        <Outlet />
      </main>

      <Footer />
    </div>
  )
}
