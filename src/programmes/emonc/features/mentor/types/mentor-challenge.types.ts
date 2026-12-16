export type MentorChallengeCategory =
  | 'TRAINING'
  | 'MENTORSHIP'
  | 'LEARNING_MATERIALS'
  | 'FACILITY'
  | 'EQUIPMENT'
  | 'ORGANIZATION'
  | 'TECHNICAL'
  | 'OTHER'

export type MentorChallengePriority =
  | 'LOW'
  | 'MEDIUM'
  | 'HIGH'
  | 'CRITICAL'

export type MentorChallengeStatus =
  | 'REPORTED'
  | 'UNDER_REVIEW'
  | 'ACKNOWLEDGED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REJECTED'

export interface MentorChallengeFacility {
  id: string
  name: string
}

export interface MentorChallengeRecord {
  id: string
  reportedById: string
  facilityId: string
  facility: MentorChallengeFacility
  cohortId: string | null
  cohort: { id: string; name: string } | null
  trainingModuleId: string | null
  trainingModule: { id: string; title: string } | null
  feedbackId: string | null
  feedback: { id: string; subject: string } | null
  category: MentorChallengeCategory
  title: string
  description: string
  priority: MentorChallengePriority
  status: MentorChallengeStatus
  reviewedById: string | null
  reviewedBy: { id: string } | null
  reviewedAt: string | null
  reviewNotes: string | null
  resolutionSummary: string | null
  resolvedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateMentorChallengePayload {
  facilityId: string
  category: MentorChallengeCategory
  title: string
  description: string
  priority: MentorChallengePriority
}
