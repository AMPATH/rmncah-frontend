import type {
  BackendAssessmentSection,
} from '../../data/assessment-backend.types'
import AssessmentSectionRenderer from '../../components/AssessmentSectionRenderer'
import './signal-function-capacity.scss'

interface SignalFunctionCapacitySectionProps {
  section: BackendAssessmentSection
  answers: Record<string, unknown>
  onAnswerChange: (questionId: string, answer: unknown) => void
  readOnly: boolean
}

export default function SignalFunctionCapacitySection({
  section,
  answers,
  onAnswerChange,
  readOnly,
}: SignalFunctionCapacitySectionProps) {
  return (
    <div className="signal-function-capacity">
      <AssessmentSectionRenderer
        section={section}
        answers={answers}
        onAnswerChange={onAnswerChange}
        readOnly={readOnly}
      />
    </div>
  )
}
