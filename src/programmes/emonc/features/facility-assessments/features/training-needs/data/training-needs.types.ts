import type {
  AssessmentRecommendation,
  RecommendationPriority,
} from '../../findings/data/findings.types'

export type NeedClassification = 'UNREVIEWED' | 'TRAINING' | 'NON_TRAINING'

export interface TrainingNeedDraft {
  classification: NeedClassification
  competencyArea: string
  targetStaff: string
  priority: RecommendationPriority
  rationale: string
  proposedIntervention: string
}

export const createTrainingNeedDraft = (
  recommendation: AssessmentRecommendation,
): TrainingNeedDraft => ({
  classification: 'UNREVIEWED',
  competencyArea: '',
  targetStaff: '',
  priority: recommendation.priority,
  rationale: '',
  proposedIntervention: '',
})
