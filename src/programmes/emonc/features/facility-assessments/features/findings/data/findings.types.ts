export type FindingSource = 'AUTOMATIC' | 'MANUAL'

export type FindingStatus = 'OPEN' | 'ADDRESSED'

export type RecommendationPriority = 'LOW' | 'MEDIUM' | 'HIGH'

export type RecommendationStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'COMPLETED'

export interface FindingSection {
  id: string
  code: string
  title: string
}

export interface FindingQuestion {
  id: string
  sectionId: string
  code: string
  question: string
  type?: string
}

export interface AssessmentFinding {
  id: string
  facilityAssessmentId: string
  sectionId: string | null
  questionId: string | null
  title: string
  description: string
  source: FindingSource
  status: FindingStatus
  createdAt: string
  updatedAt: string
  section?: FindingSection | null
  question?: FindingQuestion | null
}

export interface AssessmentRecommendation {
  id: string
  findingId: string
  title: string
  description: string
  priority: RecommendationPriority
  status: RecommendationStatus
  targetDate: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateFindingPayload {
  facilityAssessmentId: string
  sectionId?: string
  questionId?: string
  title: string
  description: string
}

export interface UpdateFindingPayload {
  title: string
  description: string
}

export interface CreateRecommendationPayload {
  findingId: string
  title: string
  description: string
  priority?: RecommendationPriority
  targetDate?: string
}

export interface UpdateRecommendationPayload {
  title?: string
  description?: string
  priority?: RecommendationPriority
  // Null removes the date.
  targetDate?: string | null
}

export interface FindingSummary {
  total: number
  open: number
  addressed: number
  sections: number
}
