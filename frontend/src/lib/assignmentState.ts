import type { AssignmentStatus } from '../api/statuses'

/** What people see: a plan on hold is still active for the server, but says "Призупинене". */
export type AssignmentState = AssignmentStatus | 'paused'

export const ASSIGNMENT_STATE_LABELS: Record<AssignmentState, string> = {
  active: 'Активне',
  paused: 'Призупинене',
  completed: 'Завершене',
  cancelled: 'Скасоване',
}

export function assignmentState(assignment: {
  status: AssignmentStatus
  paused_on: string | null
}): AssignmentState {
  return assignment.status === 'active' && assignment.paused_on !== null
    ? 'paused'
    : assignment.status
}

/** True once nothing more will be done in the plan. */
export function isFinished(state: AssignmentState): boolean {
  return state === 'completed' || state === 'cancelled'
}
