import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { UserProfile } from '../../api/auth'
import { DownloadIcon, LogoutIcon, ShieldCheckIcon, TagIcon } from '../../components/Icons'
import { RoleBadge } from '../../components/RoleBadge'
import { readAndroidVersion } from '../../lib/androidApp'
import { getInitials, getRoleDescription } from '../../lib/profile'

interface ProfileSidebarProps {
  profile: UserProfile
  displayName: string
  isLoggingOut: boolean
  logoutError: string | null
  onLogout: () => void
}

export function ProfileSidebar({
  profile,
  displayName,
  isLoggingOut,
  logoutError,
  onLogout,
}: ProfileSidebarProps) {
  const initials = getInitials(displayName)
  const [inApp] = useState(() => readAndroidVersion() !== null)

  return (
    <aside className="profile-sidebar">
      <section className="card profile-identity" aria-labelledby="identity-name">
        <span className="avatar avatar--xl" aria-hidden="true">
          {initials}
        </span>

        <h2 id="identity-name">{displayName}</h2>

        <RoleBadge role={profile.role} />

        <span
          className={
            profile.is_active
              ? 'status-pill status-pill--success'
              : 'status-pill status-pill--danger'
          }
        >
          <span className="status-pill__dot" aria-hidden="true" />
          {profile.is_active ? 'Обліковий запис активний' : 'Обліковий запис неактивний'}
        </span>

        <p className="profile-identity__role-text">{getRoleDescription(profile.role)}</p>
      </section>

      <section className="card session-card" aria-labelledby="session-title">
        <span className="session-card__icon" aria-hidden="true">
          <ShieldCheckIcon />
        </span>
        <h2 id="session-title">Захищена сесія</h2>
        <p>Сесія завершиться, коли ви вийдете, або через 14 днів без активності.</p>

        {/* On a wide screen this link is in the sidebar. */}
        {profile.role === 'therapist' && (
          <Link to="/pricing" className="button button--ghost button--block session-card__pricing">
            <TagIcon aria-hidden="true" />
            Тарифи
          </Link>
        )}

        {!inApp && (
          <Link to="/download" className="button button--ghost button--block">
            <DownloadIcon aria-hidden="true" />
            Додаток для телефона
          </Link>
        )}

        {logoutError && <p className="form-error">{logoutError}</p>}

        <button
          type="button"
          className="button button--danger-ghost button--block"
          onClick={onLogout}
          disabled={isLoggingOut}
        >
          {isLoggingOut ? (
            <span className="spinner spinner--sm" aria-hidden="true" />
          ) : (
            <LogoutIcon aria-hidden="true" />
          )}
          {isLoggingOut ? 'Завершуємо сесію…' : 'Вийти'}
        </button>
      </section>
    </aside>
  )
}
