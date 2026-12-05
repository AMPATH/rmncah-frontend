import type {
  BackendAssessmentSection,
} from '../../data/assessment-backend.types'
import AssessmentSectionRenderer from '../../components/AssessmentSectionRenderer'
import './human-resources.scss'

interface HumanResourcesSectionProps {
  section: BackendAssessmentSection
  answers: Record<string, unknown>
  onAnswerChange: (questionId: string, answer: unknown) => void
  readOnly: boolean
}

export default function HumanResourcesSection({
  section,
  answers,
  onAnswerChange,
  readOnly,
}: HumanResourcesSectionProps) {
  return (
    <div className="human-resources">
      <AssessmentSectionRenderer
        section={section}
        answers={answers}
        onAnswerChange={onAnswerChange}
        readOnly={readOnly}
      />
    </div>
  )
}
