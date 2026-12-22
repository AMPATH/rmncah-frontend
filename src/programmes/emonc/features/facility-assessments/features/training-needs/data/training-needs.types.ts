import type {
  AssessmentRecommendation,
  RecommendationPriority,
} from '../../findings/data/findings.types'

export type NeedClassification =
  | 'UNREVIEWED'
  | 'TRAINING'
  | 'NON_TRAINING'

export type TrainingNeedsStatus = 'DRAFT' | 'SUBMITTED'

export interface TrainingNeedsModule {
  id: string
  title: string
  description?: string | null
  learningObjectives?: string | null
  sections?: Array<{
    id: string
    title?: string
    displayOrder?: number
  }>
}

export interface TrainingNeedsItem {
  id: string
  trainingNeedsAssessmentId: string
  recommendationId: string
  recommendation?: AssessmentRecommendation
  classification: 'TRAINING' | 'NON_TRAINING' | null
  justification: string | null
  targetCadres: string[] | null
  competencies: string[] | null
  learningObjectives: string[] | null
  interventionDetails: string | null
  trainingModules: TrainingNeedsModule[]
}

export interface TrainingNeedsAssessment {
  id: string
  facilityAssessmentId: string
  preparedBy: string
  status: TrainingNeedsStatus
  submittedBy: string | null
  submittedAt: string | null
  createdAt: string
  updatedAt: string
  items: TrainingNeedsItem[]
}

export interface TrainingNeedDraft {
  classification: NeedClassification
  competencyArea: string
  targetStaff: string
  priority: RecommendationPriority
  rationale: string
  proposedIntervention: string
  learningObjectives: string
  trainingModuleIds: string[]
}

export interface CreateTrainingNeedsAssessmentPayload {
  facilityAssessmentId: string
}

export interface CreateTrainingNeedsItemPayload {
  recommendationId: string
  classification?: 'TRAINING' | 'NON_TRAINING'
  justification?: string
  targetCadres?: string[]
  competencies?: string[]
  learningObjectives?: string[]
  interventionDetails?: string
  trainingModuleIds?: string[]
}

export type UpdateTrainingNeedsItemPayload =
  Partial<CreateTrainingNeedsItemPayload>

export const createTrainingNeedDraft = (
  recommendation: AssessmentRecommendation,
): TrainingNeedDraft => ({
  classification: 'UNREVIEWED',
  competencyArea: '',
  targetStaff: '',
  priority: recommendation.priority,
  rationale: '',
  proposedIntervention: '',
  learningObjectives: '',
  trainingModuleIds: [],
})