import type {
  BackendAssessmentSection,
} from '../../data/assessment-backend.types'
import AssessmentSectionRenderer from '../../components/AssessmentSectionRenderer'
import './other-essential-services.scss'

interface OtherEssentialServicesSectionProps {
  section: BackendAssessmentSection
  answers: Record<string, unknown>
  onAnswerChange: (questionId: string, answer: unknown) => void
  readOnly: boolean
}

export default function OtherEssentialServicesSection({
  section,
  answers,
  onAnswerChange,
  readOnly,
}: OtherEssentialServicesSectionProps) {
  return (
    <div className="other-essential-services">
      <AssessmentSectionRenderer
        section={section}
        answers={answers}
        onAnswerChange={onAnswerChange}
        readOnly={readOnly}
      />
    </div>
  )
}
