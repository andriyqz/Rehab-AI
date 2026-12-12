import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { getDisplayName, getInitials } from '../lib/profile'
import { Brand } from './Brand'

/** Site header for public pages. Signed-in patients and therapists use the sidebar instead. */
export function Header() {
  const { initialized, authenticated, user, initError } = useAuth()
  const displayName = getDisplayName(user)

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Brand />

        <nav className="site-nav" aria-label="Головна навігація">
          <a href="/#features" className="site-nav__link">
            Можливості
          </a>
          <Link to="/pricing" className="site-nav__link">
            Тарифи
          </Link>
          <Link to="/download" className="site-nav__link">
            Додаток
          </Link>
        </nav>

        <div className="site-header__actions">
          {!initialized ? (
            <span className="header-status" aria-live="polite">
              <span className="spinner spinner--sm" aria-hidden="true" />
              Перевіряємо сесію
            </span>
          ) : authenticated ? (
            <Link to="/profile" className="user-chip" aria-label="Відкрити профіль">
              <span className="avatar avatar--sm" aria-hidden="true">
                {getInitials(displayName)}
              </span>
              <span className="user-chip__name">{displayName}</span>
            </Link>
          ) : initError ? (
            <Link to="/login" className="button button--ghost button--sm">
              Проблема з входом
            </Link>
          ) : (
            <>
              <Link to="/login" className="site-nav__link site-nav__link--login">
                Увійти
              </Link>
              <Link to="/register" className="button button--primary">
                Почати реабілітацію
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
