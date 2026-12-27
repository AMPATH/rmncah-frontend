import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@carbon/react'
import { Link } from 'react-router'

import { ProgressCell, ProgressStatusTag } from '../progress/ProgressCell'
import type { MentorPlanMentee } from '../../types/mentor.types.ts'

interface LearningPlanMenteesProps {
  cohortName: string
  mentees: MentorPlanMentee[] | null
  activeMentees: number | null
}

function LearningPlanMentees({ cohortName, mentees, activeMentees }: LearningPlanMenteesProps) {
  if (!mentees) {
    return <p className="learning-plan-sessions__empty">Mentee progress is unavailable.</p>
  }

  const withoutRecords = Math.max(0, (activeMentees ?? 0) - mentees.length)

  return (
    <>
      {mentees.length === 0 ? (
        <p className="learning-plan-sessions__empty">
          There is no mentee progress yet. It appears once the cohort has active mentees and
          assigned modules.
        </p>
      ) : (
        <TableContainer className="learning-plan-mentees">
          <Table size="md" aria-label={`Mentee progress in ${cohortName}`}>
            <TableHead>
              <TableRow>
                <TableHeader>Mentee</TableHeader>
                <TableHeader>Average progress</TableHeader>
                <TableHeader>Modules completed</TableHeader>
                <TableHeader>Status</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {mentees.map((mentee) => (
                <TableRow key={mentee.id}>
                  <TableCell>
                    <Link
                      className="cds--link"
                      to={`/emonc/mentor/mentees?mentee=${encodeURIComponent(mentee.id)}`}
                    >
                      {mentee.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <ProgressCell
                      value={mentee.averageProgress}
                      label={`Average progress of ${mentee.name}`}
                    />
                  </TableCell>
                  <TableCell>
                    {mentee.completedModules} of {mentee.totalModules}
                  </TableCell>
                  <TableCell>
                    <ProgressStatusTag status={mentee.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {mentees.length > 0 && withoutRecords > 0 && (
        <p className="learning-plan-sessions__empty">
          {withoutRecords} active {withoutRecords === 1 ? 'mentee has' : 'mentees have'} no
          progress record and {withoutRecords === 1 ? 'is' : 'are'} not listed.
        </p>
      )}
    </>
  )
}

export default LearningPlanMentees
