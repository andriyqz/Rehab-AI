import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { getDisplayName, getInitials, getRoleLabel } from '../lib/profile'
import { useNavItems } from '../lib/useNavItems'
import { Brand } from './Brand'
import { TagIcon } from './Icons'

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive ? 'sidebar-nav__link sidebar-nav__link--active' : 'sidebar-nav__link'
}

/** The menu of a wide screen; below 900px BottomNav takes its place. */
export function AppSidebar() {
  const { user, role } = useAuth()
  const items = useNavItems()
  const displayName = getDisplayName(user)

  return (
    <aside className="sidebar" aria-label="Кабінет">
      <div className="sidebar__top">
        <Brand />
      </div>

      <nav className="sidebar-nav" aria-label="Головна навігація">
        {items.map(({ to, label, icon: Icon, end, badge, badgeLabel }) => (
          <NavLink key={to} to={to} end={end} className={navLinkClass}>
            <Icon />
            <span>{label}</span>
            {badge ? (
              <span className="nav-badge" aria-label={badgeLabel}>
                {badge}
              </span>
            ) : null}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar__bottom">
        {role === 'therapist' && (
          <NavLink to="/pricing" className={navLinkClass}>
            <TagIcon />
            <span>Тарифи</span>
          </NavLink>
        )}
        <Link to="/profile" className="sidebar-user" aria-label="Відкрити профіль">
          <span className="avatar avatar--sm" aria-hidden="true">
            {getInitials(displayName)}
          </span>
          <span className="sidebar-user__text">
            <strong>{displayName}</strong>
            <small>{getRoleLabel(role ?? '')}</small>
          </span>
        </Link>
      </div>
    </aside>
  )
}
