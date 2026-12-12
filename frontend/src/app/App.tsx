import { Outlet, useLocation, useMatch } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { AppSidebar } from '../components/AppSidebar'
import { BottomNav } from '../components/BottomNav'
import { Brand } from '../components/Brand'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'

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
  // Nothing to tap by accident while the patient records an exercise.
  const focused = useMatch('/patient/exercises/:assignmentId/execute') !== null

  return (
    <div className={focused ? 'app-layout app-layout--focused' : 'app-layout'}>
      <SkipLink />
      <AppSidebar />

      <div className="app-layout__content">
        <header className="mobile-bar">
          <Brand />
        </header>

        <main className="workspace-main" id="main-content">
          <Outlet />
        </main>
      </div>

      {!focused && <BottomNav />}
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
