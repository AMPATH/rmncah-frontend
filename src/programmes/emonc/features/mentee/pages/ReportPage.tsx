import { useState } from 'react'
import { Button, InlineNotification } from '@carbon/react'
import { Certificate, Dashboard, Download, Education, UserMultiple } from '@carbon/icons-react'

import MenteeLoadState from '../components/MenteeLoadState'
import { Bar, Empty, Kpi, OutOf, PageHeader, Panel, Progress, Status } from '../components/ui/MenteeUi'
import { cohortTone, formatDate, moduleTone, type Tone } from '../components/ui/menteeFormat'

import { useMenteeData } from '../hooks/useMenteeData'
import { useMenteePlaceId } from '../hooks/useMenteeFacilities'
import { downloadMyReport, saveFile } from '../services/mentee.service.ts'
import { getMyReport, type ReportAttempt } from '../services/report.service.ts'

interface ReportPageProps {
  title: string
}

const resultTone: Record<ReportAttempt['result'], Tone> = {
  Passed: 'green',
  'Not passed': 'red',
  Unfinished: 'blue',
}

// The mentee's full training record, and the same record as a PDF.
function ReportPage({ title }: ReportPageProps) {
  const placeId = useMenteePlaceId()
  const { data: report, loading, error, reload } = useMenteeData(() => getMyReport(placeId))
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState<string | null>(null)

  async function handleDownload() {
    if (downloading) return
    setDownloading(true)
    setDownloadError(null)
    try {
      saveFile(await downloadMyReport(placeId), 'emonc-mentee-report.pdf')
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Your report could not be downloaded.')
    } finally {
      setDownloading(false)
    }
  }

  const header = (
    <PageHeader
      eyebrow="Training record"
      title={title}
      subtitle="Everything you have done in your training. Download it as a PDF to keep, print or share."
      actions={
        <Button size="md" renderIcon={Download} disabled={downloading} onClick={() => void handleDownload()}>
          {downloading ? 'Preparing PDF...' : 'Download PDF'}
        </Button>
      }
    />
  )

  const downloadNotice = downloadError && (
    <InlineNotification
      className="mws-notice"
      kind="error"
      lowContrast
      title="Your report could not be downloaded."
      subtitle={downloadError}
      onCloseButtonClick={() => setDownloadError(null)}
    />
  )

  if (!report) {
    return (
      <div className="mws-page">
        {header}
        {downloadNotice}
        <MenteeLoadState loading={loading} error={error} onRetry={() => void reload()} what="report" />
      </div>
    )
  }

  const { summary } = report

  return (
    <div className="mws-page">
      {header}
      {downloadNotice}

      <section className="mws-kpis" aria-label="Summary">
        <Kpi icon={<Dashboard size={16} />} label="Average progress" value={`${summary.progress}%`} sub="Across your modules">
          <Bar value={summary.progress} label="Average progress" />
        </Kpi>
        <Kpi
          icon={<Education size={16} />}
          label="Modules completed"
          value={<OutOf value={summary.completedModules} total={summary.totalModules} />}
          sub={`${summary.inProgressModules} in progress`}
        />
        <Kpi
          icon={<Certificate size={16} />}
          label="Quiz attempts passed"
          value={<OutOf value={summary.passedAttempts} total={summary.attempts} />}
          sub={`${summary.failedAttempts} not passed`}
        />
        <Kpi icon={<UserMultiple size={16} />} label="Cohorts" value={report.cohorts.length} sub="You have been part of" />
      </section>

      <Panel id="mentee-report-modules" title="Modules" count={report.modules.length}>
        {report.modules.length === 0 ? (
          <Empty title="No modules yet">
            <p>Modules show here once you start them.</p>
          </Empty>
        ) : (
          <div className="mws-table-wrap">
            <table className="mws-table">
              <thead>
                <tr>
                  <th scope="col">Module</th>
                  <th scope="col">Progress</th>
                  <th scope="col">Sections</th>
                  <th scope="col">Materials</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {report.modules.map((module) => (
                  <tr key={module.id}>
                    <td>
                      <span className="mws-row-title__name">{module.title}</span>
                      <span className="mws-row-title__meta">
                        {module.cohortName}
                        {module.completedAt ? ` · completed ${formatDate(module.completedAt, 'short')}` : ''}
                      </span>
                    </td>
                    <td className="mws-table__progress">
                      <Progress value={module.progress} label={`${module.title} progress`} />
                    </td>
                    <td className="mws-table__nowrap">
                      {module.sectionsDone} of {module.sectionsTotal}
                    </td>
                    <td className="mws-table__nowrap">
                      {module.materialsDone} of {module.materialsTotal}
                    </td>
                    <td>
                      <Status tone={moduleTone[module.status]}>{module.status}</Status>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="mws-columns mws-section-gap">
        <Panel id="mentee-report-attempts" title="Quiz attempts" count={report.attempts.length}>
          {report.attempts.length === 0 ? (
            <Empty title="No attempts yet">
              <p>Every attempt you make on a quiz is recorded here.</p>
            </Empty>
          ) : (
            <div className="mws-table-wrap">
              <table className="mws-table">
                <thead>
                  <tr>
                    <th scope="col">Quiz</th>
                    <th scope="col">Attempt</th>
                    <th scope="col">Score</th>
                    <th scope="col">Result</th>
                    <th scope="col">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {report.attempts.map((attempt) => (
                    <tr key={attempt.id}>
                      <td>
                        <span className="mws-row-title__name">{attempt.quiz}</span>
                        <span className="mws-row-title__meta">
                          {attempt.moduleTitle} · {attempt.kind}
                        </span>
                      </td>
                      <td>{attempt.attemptNumber}</td>
                      <td className="mws-table__nowrap">
                        {attempt.score === null ? '–' : `${attempt.score}%`}
                        <span className="mws-row-title__meta">Pass {attempt.passMark}%</span>
                      </td>
                      <td>
                        <Status tone={resultTone[attempt.result]}>{attempt.result}</Status>
                      </td>
                      <td className="mws-table__nowrap">{attempt.date ? formatDate(attempt.date, 'short') : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel id="mentee-report-cohorts" title="Cohort history" count={report.cohorts.length}>
          {report.cohorts.length === 0 ? (
            <Empty title="No cohort yet">
              <p>Your cohorts show here once you are added to one.</p>
            </Empty>
          ) : (
            <ul className="mws-list">
              {report.cohorts.map((cohort) => (
                <li key={cohort.id} className="mws-list__row--center">
                  <div className="mws-list__main">
                    <strong>{cohort.name}</strong>
                    <p>
                      Joined {formatDate(cohort.joinedAt, 'short')}
                      {cohort.finishedAt ? ` · finished ${formatDate(cohort.finishedAt, 'short')}` : ''}
                    </p>
                  </div>
                  <Status tone={cohortTone[cohort.status]}>{cohort.status}</Status>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {report.generatedAt && <p className="mws-report__generated">Report made {formatDate(report.generatedAt)}.</p>}
    </div>
  )
}

export default ReportPage
