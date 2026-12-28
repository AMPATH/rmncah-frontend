import { InlineNotification } from '@carbon/react'
import { Link } from 'react-router'

import { DetailHeader, Facts, Trail } from '../../../county-mentor/components/shared/DetailParts'
import { StatusTag } from '../../../county-mentor/components/shared/PageParts'
import RecordTable from '../../../county-mentor/components/shared/RecordTable'
import { formatDate } from '../../../county-mentor/components/shared/labels'
import { scoreOf } from '../../services/assessmentResults'
import type { AssessmentResult } from '../../services/assessmentResults'
import { assessmentType, menteeAddress } from '../shared/mentorLabels'

interface AssessmentResultDetailsProps {
  result: AssessmentResult
  rootTitle: string
  onBack: () => void
}

// Every attempt of one mentee at one quiz or exam.
function AssessmentResultDetails({ result, rootTitle, onBack }: AssessmentResultDetailsProps) {
  const [latest] = result.attempts
  const finished = result.attempts.filter((attempt) => scoreOf(attempt) !== null).length

  return (
    <div>
      <Trail steps={[{ label: rootTitle, onClick: onBack }, { label: `${result.menteeName}: ${result.title}`, onClick: () => {} }]} />
      <DetailHeader title={result.title} subtitle={`${assessmentType(result.type)} · ${result.moduleTitle}`} tag={<StatusTag status={result.status} />} />
      {result.status === 'FAILED' && (
        <InlineNotification
          kind="info"
          lowContrast
          hideCloseButton
          title="Not passed yet."
          subtitle={`${result.menteeName} has finished ${finished === 1 ? '1 attempt' : `${finished} attempts`} and can try again.`}
        />
      )}
      <Facts
        facts={[
          ['Mentee', <Link key="mentee" className="cds--link" to={menteeAddress(result.menteeId)}>{result.menteeName}</Link>],
          ['Cohort', result.cohortName],
          ['Pass mark', latest.passMark === null ? '' : `${latest.passMark}%`],
        ]}
      />
      <RecordTable
        title="Attempts"
        rows={result.attempts}
        rowId={(attempt) => attempt.id}
        empty="No attempts yet."
        columns={[
          { key: 'number', header: 'Attempt', value: (attempt) => attempt.attemptNumber },
          {
            key: 'score',
            header: 'Score',
            onPhone: true,
            value: scoreOf,
            cell: (attempt) => (scoreOf(attempt) === null ? '–' : `${scoreOf(attempt)}%`),
          },
          {
            key: 'submitted',
            header: 'Handed in',
            value: (attempt) => attempt.submittedAt,
            cell: (attempt) => (attempt.submittedAt ? formatDate(attempt.submittedAt) : 'Not yet'),
          },
          { key: 'status', header: 'Result', onPhone: true, value: (attempt) => attempt.status, cell: (attempt) => <StatusTag status={attempt.status} /> },
        ]}
      />
    </div>
  )
}

export default AssessmentResultDetails
