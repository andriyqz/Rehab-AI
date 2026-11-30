import type { ComponentType, SVGProps } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { getDisplayName, getInitials, getRoleLabel } from '../lib/profile'
import { useTherapistQuestions } from '../lib/therapistQuestionsContext'
import {
  ActivityIcon,
  BookIcon,
  CalendarIcon,
  CloseIcon,
  HomeIcon,
  MailIcon,
  MessageIcon,
  TagIcon,
  UsersIcon,
} from './Icons'
import { Brand } from './Brand'

interface NavItem {
  to: string
  label: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  end?: boolean
  badge?: number
  badgeLabel?: string
}

interface AppSidebarProps {
  open: boolean
  onClose: () => void
}

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive ? 'sidebar-nav__link sidebar-nav__link--active' : 'sidebar-nav__link'
}

export function AppSidebar({ open, onClose }: AppSidebarProps) {
  const { user, role } = useAuth()
  const { data: questions } = useTherapistQuestions()
  const displayName = getDisplayName(user)
  const openQuestions = questions?.total ?? 0

  const items: NavItem[] =
    role === 'therapist'
      ? [
          { to: '/therapist/today', label: 'Сьогодні', icon: CalendarIcon },
          { to: '/therapist/patients', label: 'Пацієнти', icon: UsersIcon },
          { to: '/therapist/exercises', label: 'Вправи', icon: BookIcon },
          {
            to: '/therapist/questions',
            label: 'Запитання',
            icon: MessageIcon,
            badge: openQuestions,
            badgeLabel: `${openQuestions} нових запитань`,
          },
        ]
      : [
          { to: '/patient', label: 'Головна', icon: HomeIcon, end: true },
          { to: '/patient/exercises', label: 'Мій цикл вправ', icon: ActivityIcon },
          { to: '/patient/therapists', label: 'Лікарі', icon: UsersIcon },
          { to: '/patient/invitations', label: 'Запрошення', icon: MailIcon },
        ]

  return (
    <>
      <div
        className={open ? 'sidebar-scrim sidebar-scrim--visible' : 'sidebar-scrim'}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={open ? 'sidebar sidebar--open' : 'sidebar'} aria-label="Кабінет">
        <div className="sidebar__top">
          <Brand />
          <button
            type="button"
            className="icon-button sidebar__close"
            onClick={onClose}
            aria-label="Закрити меню"
          >
            <CloseIcon />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Головна навігація">
          {items.map(({ to, label, icon: Icon, end, badge, badgeLabel }) => (
            <NavLink key={to} to={to} end={end} className={navLinkClass} onClick={onClose}>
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
            <NavLink to="/pricing" className={navLinkClass} onClick={onClose}>
              <TagIcon />
              <span>Тарифи</span>
            </NavLink>
          )}
          <Link
            to="/profile"
            className="sidebar-user"
            aria-label="Відкрити профіль"
            onClick={onClose}
          >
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
    </>
  )
}
