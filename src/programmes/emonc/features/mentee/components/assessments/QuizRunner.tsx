import { useState } from 'react'
import { Button, InlineNotification, RadioButton, RadioButtonGroup } from '@carbon/react'

import { Bar } from '../ui/MenteeUi'
import type { QuizAttempt, QuizResult } from '../../services/mentee.service.ts'

interface QuizRunnerProps {
  quiz: QuizAttempt
  onSubmit: (answers: Record<string, string>) => Promise<QuizResult>
  onClose: (changed: boolean) => void
}

const trueFalseLabel: Record<string, string> = { TRUE: 'True', FALSE: 'False' }

// One quiz attempt: every question must be answered before it can be sent.
function QuizRunner({ quiz, onSubmit, onClose }: QuizRunnerProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<QuizResult | null>(null)

  const answered = quiz.questions.filter((question) => answers[question.id]).length
  const complete = answered === quiz.questions.length

  async function handleSubmit() {
    if (!complete || sending) return
    setSending(true)
    setError(null)
    try {
      setResult(await onSubmit(answers))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your answers could not be sent.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="mws-panel mws-quiz" aria-labelledby="mentee-quiz-title">
      <div className="mws-panel__header">
        <div>
          <span className="mws-page__eyebrow">Attempt {quiz.attemptNumber}</span>
          <h2 id="mentee-quiz-title" className="mws-panel__title">
            {quiz.title}
          </h2>
          <p className="mws-kpi__sub">
            {quiz.questions.length} questions · pass mark {quiz.passMark}%
          </p>
        </div>
        <Button kind="ghost" size="sm" onClick={() => onClose(result !== null)}>
          {result ? 'Back to quizzes' : 'Leave for now'}
        </Button>
      </div>

      {result ? (
        <div className={`mws-quiz__result mws-quiz__result--${result.passed ? 'passed' : 'failed'}`} role="status">
          <strong className="mws-quiz__score">{result.score}%</strong>
          <h3>{result.passed ? 'Passed' : 'Not passed'}</h3>
          <p>{result.message}</p>
          <div className="mws-quiz__result-bar">
            <Bar value={result.score} label="Your score" tone={result.passed ? 'green' : 'red'} mark={result.passMark} />
          </div>
          <p>Pass mark: {result.passMark}%</p>
        </div>
      ) : (
        <>
          <ol className="mws-quiz__questions">
            {quiz.questions.map((question, index) => (
              <li key={question.id} className="mws-quiz__question">
                <RadioButtonGroup
                  legendText={`${index + 1}. ${question.text}`}
                  name={`question-${question.id}`}
                  orientation="vertical"
                  valueSelected={answers[question.id] ?? ''}
                  onChange={(value) => setAnswers((current) => ({ ...current, [question.id]: String(value) }))}
                >
                  {question.options.map((option) => (
                    <RadioButton
                      key={option}
                      id={`question-${question.id}-${option}`}
                      labelText={trueFalseLabel[option] && question.type === 'TRUE_FALSE' ? trueFalseLabel[option] : option}
                      value={option}
                    />
                  ))}
                </RadioButtonGroup>
              </li>
            ))}
          </ol>

          {error && (
            <div className="mws-quiz__error">
              <InlineNotification kind="error" lowContrast hideCloseButton title="Not sent." subtitle={error} />
            </div>
          )}

          <div className="mws-quiz__actions">
            <span>
              {answered} of {quiz.questions.length} answered
            </span>
            <Button disabled={!complete || sending} onClick={() => void handleSubmit()}>
              {sending ? 'Sending...' : 'Submit answers'}
            </Button>
          </div>
        </>
      )}
    </section>
  )
}

export default QuizRunner
