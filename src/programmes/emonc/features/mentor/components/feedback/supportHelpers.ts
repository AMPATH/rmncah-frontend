import type { MentorActionRecord, MentorActionStatus, MentorChallengeCategory, MentorChallengePriority, MentorChallengeRecord } from '../../types/mentor-challenge.types'
import type { MentorFeedbackCategory, MentorFeedbackRecord } from '../../types/mentor-feedback.types'
import { today } from '../cohorts/cohortHelpers'

export const FEEDBACK_CATEGORIES: MentorFeedbackCategory[] = ['TRAINING', 'MENTORSHIP', 'LEARNING_MATERIALS', 'FACILITY', 'ORGANIZATION', 'GENERAL']

export const CHALLENGE_CATEGORIES: MentorChallengeCategory[] = [
  'TRAINING',
  'MENTORSHIP',
  'LEARNING_MATERIALS',
  'FACILITY',
  'EQUIPMENT',
  'ORGANIZATION',
  'TECHNICAL',
  'OTHER',
]

// From the lowest to the highest.
export const PRIORITIES: MentorChallengePriority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']

export const ACTION_STATUS: Record<MentorActionStatus, { label: string; color: 'blue' | 'cyan' | 'gray' | 'green' | 'purple' | 'red' }> = {
  PENDING: { label: 'To do', color: 'blue' },
  IN_PROGRESS: { label: 'In progress', color: 'purple' },
  NEEDS_REVISION: { label: 'Needs changes', color: 'red' },
  SUBMITTED_FOR_REVIEW: { label: 'Being checked', color: 'cyan' },
  COMPLETED: { label: 'Completed', color: 'green' },
  CANCELLED: { label: 'Cancelled', color: 'gray' },
}

export const isWaiting = (item: MentorFeedbackRecord) => ['SUBMITTED', 'UNDER_REVIEW'].includes(item.status)
export const isUnsolved = (item: MentorChallengeRecord) => !['RESOLVED', 'CLOSED', 'REJECTED'].includes(item.status)

// The Mentor still has to do it and hand it in.
export const isToDo = (item: MentorActionRecord) => ['PENDING', 'IN_PROGRESS', 'NEEDS_REVISION'].includes(item.status)
export const isOverdue = (item: MentorActionRecord) => isToDo(item) && item.dueDate.slice(0, 10) < today()
