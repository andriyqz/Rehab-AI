import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { HomePage } from './HomePage'

const ROLE_HOME: Record<string, string> = {
  patient: '/patient',
  therapist: '/therapist/today',
}

export function StartPage() {
  const { authenticated, role } = useAuth()

  if (!authenticated) return <HomePage />
  return <Navigate to={(role && ROLE_HOME[role]) || '/profile'} replace />
}
