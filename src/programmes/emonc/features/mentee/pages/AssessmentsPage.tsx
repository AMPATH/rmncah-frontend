import { useState } from 'react'
import { Button, InlineNotification } from '@carbon/react'
import { Certificate, Checkmark, Locked, PlayOutline } from '@carbon/icons-react'

import QuizRunner from '../components/assessments/QuizRunner'
import MenteeLoadState from '../components/MenteeLoadState'
import { Bar, Empty, Kpi, PageHeader, Panel, Status } from '../components/ui/MenteeUi'
import { assessmentTone, formatDate } from '../components/ui/menteeFormat'

import { useMenteeData } from '../hooks/useMenteeData'
import {
  getMenteeAssessments,
  startQuiz,
  submitQuiz,
  type MenteeAssessment,
  type QuizAttempt,
} from '../services/mentee.service.ts'

interface AssessmentsPageProps {
  title: string
}

function AssessmentsPage({ title }: AssessmentsPageProps) {
  const { data: assessments, loading, error, reload } = useMenteeData(getMenteeAssessments)
  const [quiz, setQuiz] = useState<QuizAttempt | null>(null)
  const [openingId, setOpeningId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  async function handleTake(assessment: MenteeAssessment) {
    if (openingId) return
    setOpeningId(assessment.id)
    setActionError(null)
    try {
      setQuiz(await startQuiz(assessment))
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'This quiz could not be opened.')
    } finally {
      setOpeningId(null)
    }
  }

  function handleClose() {
    setQuiz(null)
    // Starting a quiz already changes its status, so reload either way.
    void reload()
  }

  const header = (
    <PageHeader title={title} subtitle="Every quiz on your modules. Quizzes open as you finish sections and their materials." />
  )

  if (quiz) {
    return (
      <div className="mws-page">
        {header}
        <QuizRunner quiz={quiz} onSubmit={(answers) => submitQuiz(quiz.attemptId, answers)} onClose={handleClose} />
      </div>
    )
  }

  if (!assessments) {
    return (
      <div className="mws-page">
        {header}
        <MenteeLoadState loading={loading} error={error} onRetry={() => void reload()} what="quizzes" />
      </div>
    )
  }

  const passed = assessments.filter((assessment) => assessment.status === 'Passed').length
  const ready = assessments.filter((assessment) => !assessment.locked && assessment.status !== 'Passed').length
  const locked = assessments.filter((assessment) => assessment.locked).length

  // Ready to take first, then unfinished, locked, and passed last.
  const rank = (assessment: MenteeAssessment) =>
    assessment.status === 'Passed' ? 3 : assessment.locked ? 2 : assessment.status === 'In progress' ? 1 : 0
  const rows = [...assessments].sort((a, b) => rank(a) - rank(b))

  return (
    <div className="mws-page">
      {header}

      <section className="mws-kpis" aria-label="Summary">
        <Kpi icon={<Certificate size={16} />} label="Quizzes" value={assessments.length} sub="On your modules" />
        <Kpi icon={<Checkmark size={16} />} label="Passed" value={passed} sub="Reached the pass mark" />
        <Kpi icon={<PlayOutline size={16} />} label="Ready to take" value={ready} sub="Open for you now" />
        <Kpi icon={<Locked size={16} />} label="Locked" value={locked} sub="Open later in the module" />
      </section>

      {actionError && (
        <InlineNotification
          className="mws-notice"
          kind="error"
          lowContrast
          title="That did not work."
          subtitle={actionError}
          onCloseButtonClick={() => setActionError(null)}
        />
      )}

      <Panel id="mentee-quizzes" title="My quizzes" count={assessments.length}>
        {rows.length === 0 ? (
          <Empty title="No quizzes yet">
            <p>Quizzes on your modules will appear here.</p>
          </Empty>
        ) : (
          <div className="mws-table-wrap">
            <table className="mws-table">
              <thead>
                <tr>
                  <th scope="col">Quiz</th>
                  <th scope="col">Score</th>
                  <th scope="col">Attempts</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="mws-table__end">
                    <span className="cds--visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((assessment) => (
                  <tr key={assessment.id}>
                    <td>
                      <span className="mws-row-title__name">{assessment.title}</span>
                      <span className="mws-row-title__meta">
                        {assessment.moduleTitle}
                        {assessment.sectionTitle ? ` · ${assessment.sectionTitle}` : ''} · {assessment.kind}
                      </span>
                    </td>
                    <td className="mws-table__score">
                      <div className="mws-quiz-score__labels">
                        <span>
                          <strong>{assessment.score === null ? 'No result yet' : `${assessment.score}%`}</strong>
                        </span>
                        <span>Pass {assessment.passMark}%</span>
                      </div>
                      <Bar
                        value={assessment.score ?? 0}
                        label={`Score for ${assessment.title}`}
                        tone={assessment.status === 'Passed' ? 'green' : 'red'}
                        mark={assessment.passMark}
                      />
                    </td>
                    <td className="mws-table__nowrap">
                      {assessment.attemptCount}
                      {assessment.lastSubmittedAt && (
                        <span className="mws-row-title__meta">Last on {formatDate(assessment.lastSubmittedAt, 'short')}</span>
                      )}
                    </td>
                    <td>
                      {assessment.locked ? (
                        <Status tone="gray">Locked</Status>
                      ) : (
                        <Status tone={assessmentTone[assessment.status]}>{assessment.status}</Status>
                      )}
                    </td>
                    <td className="mws-table__end">
                      {assessment.locked ? (
                        <span className="mws-row-title__meta mws-table__reason">{assessment.lockedReason}</span>
                      ) : assessment.status === 'Not started' || assessment.status === 'Not passed' ? (
                        <Button
                          size="sm"
                          disabled={openingId === assessment.id || !assessment.assignmentId}
                          aria-label={`${assessment.status === 'Not started' ? 'Start' : 'Try again'}: ${assessment.title}`}
                          onClick={() => void handleTake(assessment)}
                        >
                          {openingId === assessment.id
                            ? 'Opening...'
                            : assessment.status === 'Not started'
                              ? 'Start'
                              : 'Try again'}
                        </Button>
                      ) : assessment.status === 'In progress' ? (
                        <span className="mws-row-title__meta mws-table__reason">An attempt is still open. It can&apos;t be reopened here yet.</span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}

export default AssessmentsPage
