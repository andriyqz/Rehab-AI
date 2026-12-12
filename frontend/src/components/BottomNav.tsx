import { NavLink } from 'react-router-dom'
import { useNavItems, type NavItem } from '../lib/useNavItems'
import { UserIcon } from './Icons'

const PROFILE: NavItem = { to: '/profile', label: 'Профіль', icon: UserIcon }

/** The menu of a phone or a small tablet, within reach of the thumb. */
export function BottomNav() {
  const items = [...useNavItems(), PROFILE]

  return (
    <nav className="bottom-nav" aria-label="Меню">
      {items.map(({ to, label, shortLabel, icon: Icon, end, badge, badgeLabel }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            isActive ? 'bottom-nav__link bottom-nav__link--active' : 'bottom-nav__link'
          }
        >
          <span className="bottom-nav__icon">
            <Icon />
            {badge ? (
              <span className="nav-badge" aria-label={badgeLabel}>
                {badge > 99 ? '99+' : badge}
              </span>
            ) : null}
          </span>
          <span className="bottom-nav__label">{shortLabel ?? label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
