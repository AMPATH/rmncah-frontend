import type {
  BackendAssessmentSection,
} from '../../data/assessment-backend.types'
import AssessmentSectionRenderer from '../../components/AssessmentSectionRenderer'
import './exit-questionnaire.scss'

interface ExitQuestionnaireSectionProps {
  section: BackendAssessmentSection
  answers: Record<string, unknown>
  onAnswerChange: (questionId: string, answer: unknown) => void
  readOnly: boolean
}

export default function ExitQuestionnaireSection({
  section,
  answers,
  onAnswerChange,
  readOnly,
}: ExitQuestionnaireSectionProps) {
  return (
    <div className="exit-questionnaire">
      <AssessmentSectionRenderer
        section={section}
        answers={answers}
        onAnswerChange={onAnswerChange}
        readOnly={readOnly}
      />
    </div>
  )
}
