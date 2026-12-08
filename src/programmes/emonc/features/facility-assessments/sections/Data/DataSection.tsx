import type {
  BackendAssessmentSection,
} from '../../data/assessment-backend.types'
import AssessmentSectionRenderer from '../../components/AssessmentSectionRenderer'
import './data.scss'

interface DataSectionProps {
  section: BackendAssessmentSection
  answers: Record<string, unknown>
  onAnswerChange: (questionId: string, answer: unknown) => void
  readOnly: boolean
}

export default function DataSection({
  section,
  answers,
  onAnswerChange,
  readOnly,
}: DataSectionProps) {
  return (
    <div className="data">
      <AssessmentSectionRenderer
        section={section}
        answers={answers}
        onAnswerChange={onAnswerChange}
        readOnly={readOnly}
      />
    </div>
  )
}
