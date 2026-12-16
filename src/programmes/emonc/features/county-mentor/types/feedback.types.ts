
import type {
  Feedback,
  FeedbackResponse,
} from '../../../data/models'

export interface FeedbackRecord extends Feedback {
  responses: FeedbackResponse[]
  responseCount: number
}

export interface FeedbackFormData {
  subject: string
  message: string
  recordType: Feedback['recordType']
  category: Feedback['category']
  direction: Feedback['direction']
  priority: Feedback['priority']
  senderId?: string | null
  senderName: string
  senderRole: Feedback['senderRole']
  recipientId?: string | null
  recipientName: string
  recipientRole: Feedback['recipientRole']
  facilityId?: string | null
  cohortId?: string | null
  assignedToId?: string | null
  assignedToName?: string | null
  followUp?: string
  dueDate?: string | null
}

export interface FeedbackResponseFormData {
  responderId?: string | null
  responderName: string
  responderRole: Feedback['senderRole']
  message: string
}

export interface FeedbackSummary {
  totalFeedback: number
  totalChallenges: number
  pending: number
  inProgress: number
  resolved: number
  urgent: number
}

export type CountyFeedbackStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'RESPONDED'
  | 'CLOSED'

export type CountyFeedbackCategory =
  | 'TRAINING'
  | 'MENTORSHIP'
  | 'LEARNING_MATERIALS'
  | 'FACILITY'
  | 'ORGANIZATION'
  | 'GENERAL'

export interface CountyFeedbackUser {
  id: string
  firstName: string
  lastName: string
  email: string
}

export interface CountyFeedbackCohort {
  id: string
  name: string
}

export interface CountyFeedbackTrainingModule {
  id: string
  title: string
}

export interface CountyFeedbackRecord {
  id: string
  submittedById: string
  submittedBy: CountyFeedbackUser
  category: CountyFeedbackCategory
  subject: string
  description: string
  status: CountyFeedbackStatus
  cohortId: string
  cohort: CountyFeedbackCohort
  trainingModuleId: string
  trainingModule: CountyFeedbackTrainingModule
  reviewedById: string | null
  reviewedBy: CountyFeedbackUser | null
  reviewedAt: string | null
  response: string | null
  createdAt: string
  updatedAt: string
}

export interface CountyFeedbackReviewPayload {
  status: 'UNDER_REVIEW' | 'RESPONDED'
  response?: string
}

export type CountyChallengeStatus =
  | 'REPORTED'
  | 'UNDER_REVIEW'
  | 'ACKNOWLEDGED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REJECTED'

export type CountyChallengePriority =
  | 'LOW'
  | 'MEDIUM'
  | 'HIGH'
  | 'CRITICAL'

export type CountyChallengeCategory =
  | 'TRAINING'
  | 'MENTORSHIP'
  | 'LEARNING_MATERIALS'
  | 'FACILITY'
  | 'EQUIPMENT'
  | 'ORGANIZATION'
  | 'TECHNICAL'
  | 'OTHER'

export interface CountyChallengeFacility {
  id: string
  name: string
}

export interface CountyChallengeFeedback {
  id: string
  subject: string
}

export interface CountyChallengeRecord {
  id: string
  reportedById: string
  reportedBy: CountyFeedbackUser
  facilityId: string
  facility: CountyChallengeFacility
  cohortId: string | null
  cohort: CountyFeedbackCohort | null
  trainingModuleId: string | null
  trainingModule: CountyFeedbackTrainingModule | null
  feedbackId: string | null
  feedback: CountyChallengeFeedback | null
  category: CountyChallengeCategory
  title: string
  description: string
  priority: CountyChallengePriority
  status: CountyChallengeStatus
  reviewedById: string | null
  reviewedBy: CountyFeedbackUser | null
  reviewedAt: string | null
  reviewNotes: string | null
  resolutionSummary: string | null
  resolvedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface CountyChallengeReviewPayload {
  status: CountyChallengeStatus
  priority?: CountyChallengePriority
  reviewNotes?: string
  resolutionSummary?: string
}
