import type {
  BackendAssessmentSection,
} from '../../data/assessment-backend.types'
import AssessmentSectionRenderer from '../../components/AssessmentSectionRenderer'
import './infection-prevention-and-control.scss'

interface InfectionPreventionAndControlSectionProps {
  section: BackendAssessmentSection
  answers: Record<string, unknown>
  onAnswerChange: (questionId: string, answer: unknown) => void
  readOnly: boolean
}

export default function InfectionPreventionAndControlSection({
  section,
  answers,
  onAnswerChange,
  readOnly,
}: InfectionPreventionAndControlSectionProps) {
  return (
    <div className="infection-prevention-and-control">
      <AssessmentSectionRenderer
        section={section}
        answers={answers}
        onAnswerChange={onAnswerChange}
        readOnly={readOnly}
      />
    </div>
  )
}
