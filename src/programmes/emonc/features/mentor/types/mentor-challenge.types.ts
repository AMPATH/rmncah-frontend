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
  reviewedBy: { id: string; firstName?: string; lastName?: string } | null
  reviewedAt: string | null
  reviewNotes: string | null
  resolutionSummary: string | null
  resolvedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface MentorChallengeInput {
  facilityId: string
  // Null when the challenge is not about one cohort or module.
  cohortId: string | null
  trainingModuleId: string | null
  category: MentorChallengeCategory
  title: string
  description: string
  priority: MentorChallengePriority
}

export type MentorActionStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'SUBMITTED_FOR_REVIEW'
  | 'NEEDS_REVISION'
  | 'COMPLETED'
  | 'CANCELLED'

// Follow-up work the County Mentor gave to this Mentor.
export interface MentorActionRecord {
  id: string
  challengeId: string
  challenge?: { id: string; title: string } | null
  title: string
  description: string
  expectedOutcome: string | null
  dueDate: string
  status: MentorActionStatus
  completionNotes: string | null
  reviewNotes: string | null
  submittedAt: string | null
  createdBy?: { firstName?: string; lastName?: string } | null
}
