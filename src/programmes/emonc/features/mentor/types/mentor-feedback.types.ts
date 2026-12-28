export type MentorFeedbackCategory =
  | 'TRAINING'
  | 'MENTORSHIP'
  | 'LEARNING_MATERIALS'
  | 'FACILITY'
  | 'ORGANIZATION'
  | 'GENERAL'

export type MentorFeedbackStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'RESPONDED'
  | 'CLOSED'

export interface MentorFeedbackRecord {
  id: string
  category: MentorFeedbackCategory
  subject: string
  description: string
  status: MentorFeedbackStatus

  cohortId: string
  trainingModuleId: string

  reviewedById: string | null
  reviewedAt: string | null
  response: string | null

  createdAt: string
  updatedAt: string

  cohort?: {
    id: string
    name: string
  } | null

  trainingModule?: {
    id: string
    title: string
  } | null

  reviewedBy?: {
    id: string
    firstName?: string
    lastName?: string
  } | null
}

export interface MentorFeedbackInput {
  category: MentorFeedbackCategory
  subject: string
  description: string
  cohortId: string
  trainingModuleId: string
}
