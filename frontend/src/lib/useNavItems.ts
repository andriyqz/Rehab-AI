import type { ComponentType, SVGProps } from 'react'
import { useAuth } from '../auth/useAuth'
import {
  ActivityIcon,
  BookIcon,
  CalendarIcon,
  HomeIcon,
  MailIcon,
  MessageIcon,
  UsersIcon,
} from '../components/Icons'
import { useTherapistQuestions } from './therapistQuestionsContext'

export interface NavItem {
  to: string
  label: string
  /** For the bottom menu of a phone, where the full label does not fit. */
  shortLabel?: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  end?: boolean
  badge?: number
  badgeLabel?: string
}

const PATIENT_ITEMS: NavItem[] = [
  { to: '/patient', label: 'Головна', icon: HomeIcon, end: true },
  { to: '/patient/exercises', label: 'Мій цикл вправ', shortLabel: 'Вправи', icon: ActivityIcon },
  { to: '/patient/therapists', label: 'Лікарі', icon: UsersIcon },
  { to: '/patient/invitations', label: 'Запрошення', icon: MailIcon },
]

/** The sections of the signed-in person's workspace, for the sidebar and the bottom menu. */
export function useNavItems(): NavItem[] {
  const { role } = useAuth()
  const { data: questions } = useTherapistQuestions()
  if (role !== 'therapist') return PATIENT_ITEMS

  const openQuestions = questions?.total ?? 0
  return [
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
}
