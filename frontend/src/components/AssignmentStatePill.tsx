import { ASSIGNMENT_STATE_LABELS, type AssignmentState } from '../lib/assignmentState'

const PILL_STYLES: Record<AssignmentState, string> = {
  active: 'status-pill--success',
  paused: 'status-pill--pending',
  completed: 'status-pill--neutral',
  cancelled: 'status-pill--danger',
}

export function AssignmentStatePill({ state }: { state: AssignmentState }) {
  return (
    <span className={`status-pill ${PILL_STYLES[state]} status-pill--sm`}>
      {ASSIGNMENT_STATE_LABELS[state]}
    </span>
  )
}
