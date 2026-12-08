import type {
  BackendAssessmentSection,
} from '../../data/assessment-backend.types'
import AssessmentSectionRenderer from '../../components/AssessmentSectionRenderer'
import './equipment-and-supplies.scss'

interface EquipmentAndSuppliesSectionProps {
  section: BackendAssessmentSection
  answers: Record<string, unknown>
  onAnswerChange: (questionId: string, answer: unknown) => void
  readOnly: boolean
}

export default function EquipmentAndSuppliesSection({
  section,
  answers,
  onAnswerChange,
  readOnly,
}: EquipmentAndSuppliesSectionProps) {
  return (
    <div className="equipment-and-supplies">
      <AssessmentSectionRenderer
        section={section}
        answers={answers}
        onAnswerChange={onAnswerChange}
        readOnly={readOnly}
      />
    </div>
  )
}
