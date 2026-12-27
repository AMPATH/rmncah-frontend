import { useState } from 'react'
import {
  Button,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@carbon/react'
import { View } from '@carbon/icons-react'

import { ProgressCell, ProgressStatusTag } from '../progress/ProgressCell'
import type { MentorAssignedMentee } from '../../types/mentor.types'

interface MenteeTableProps {
  mentees: MentorAssignedMentee[]
  hasFilters: boolean
  onViewMentee: (menteeId: string) => void
}

type SortKey = 'name' | 'cohort' | 'facility' | 'progress' | 'modules' | 'status'

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'name', label: 'Mentee' },
  { key: 'cohort', label: 'Cohort' },
  { key: 'facility', label: 'Facility' },
  { key: 'progress', label: 'Average progress' },
  { key: 'modules', label: 'Modules completed' },
  { key: 'status', label: 'Status' },
]

const STATUS_ORDER = ['Not started', 'In progress', 'Completed']

// The value a column sorts by; null means there is nothing to compare.
function sortValue(mentee: MentorAssignedMentee, key: SortKey): string | number | null {
  switch (key) {
    case 'name':
      return mentee.name
    case 'cohort':
      return mentee.cohortNames.join(', ')
    case 'facility':
      return mentee.facilityNames.join(', ') || null
    case 'progress':
      return mentee.averageProgress
    case 'modules':
      return mentee.progressAvailable && mentee.modules.length > 0 ? mentee.completedModules : null
    case 'status':
      return mentee.status ? STATUS_ORDER.indexOf(mentee.status) : null
  }
}

function compare(a: MentorAssignedMentee, b: MentorAssignedMentee, key: SortKey, descending: boolean) {
  const first = sortValue(a, key)
  const second = sortValue(b, key)
  // Missing values stay at the end in both directions.
  if (first === null || second === null) {
    return first === second ? 0 : first === null ? 1 : -1
  }
  const order =
    typeof first === 'string' ? first.localeCompare(String(second)) : first - Number(second)
  return descending ? -order : order
}

export default function MenteeTable({ mentees, hasFilters, onViewMentee }: MenteeTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [descending, setDescending] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  if (mentees.length === 0) {
    return (
      <div className="mentee-table__empty">
        <h3>{hasFilters ? 'No matching mentees' : 'No assigned mentees'}</h3>
        <p>
          {hasFilters
            ? 'Change your search or filters to see more mentees.'
            : 'Mentees appear here once you add them to one of your cohorts.'}
        </p>
      </div>
    )
  }

  const sorted = [...mentees].sort((a, b) => compare(a, b, sortKey, descending))
  // Filtering can leave fewer pages than the one that was open.
  const currentPage = Math.min(page, Math.ceil(sorted.length / pageSize))
  const visible = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  function handleSort(key: SortKey) {
    setDescending(key === sortKey ? !descending : false)
    setSortKey(key)
    setPage(1)
  }

  return (
    <>
      <TableContainer className="mentee-table">
        <Table size="lg" aria-label="Assigned mentees">
          <TableHead>
            <TableRow>
              {COLUMNS.map((column) => (
                <TableHeader
                  key={column.key}
                  isSortable
                  isSortHeader={sortKey === column.key}
                  sortDirection={sortKey !== column.key ? 'NONE' : descending ? 'DESC' : 'ASC'}
                  onClick={() => handleSort(column.key)}
                >
                  {column.label}
                </TableHeader>
              ))}
              <TableHeader>Action</TableHeader>
            </TableRow>
          </TableHead>

          <TableBody>
            {visible.map((mentee) => {
              const emptyText = mentee.progressAvailable ? 'No modules' : 'Unavailable'
              return (
                <TableRow key={mentee.id}>
                  <TableCell>
                    <div className="mentee-table__person">
                      <strong>{mentee.name}</strong>
                      <span>{mentee.email}</span>
                    </div>
                  </TableCell>
                  <TableCell>{mentee.cohortNames.join(', ')}</TableCell>
                  <TableCell>{mentee.facilityNames.join(', ') || '—'}</TableCell>
                  <TableCell>
                    <ProgressCell
                      value={mentee.averageProgress}
                      label={`Average progress of ${mentee.name}`}
                      emptyText={mentee.modules.length > 0 ? 'Unavailable' : emptyText}
                    />
                  </TableCell>
                  <TableCell>
                    {mentee.progressAvailable && mentee.modules.length > 0
                      ? `${mentee.completedModules} of ${mentee.modules.length}`
                      : '—'}
                  </TableCell>
                  <TableCell>
                    <ProgressStatusTag
                      status={mentee.status}
                      emptyText={mentee.modules.length > 0 ? 'Unavailable' : emptyText}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      kind="ghost"
                      size="sm"
                      renderIcon={View}
                      aria-label={`View progress of ${mentee.name}`}
                      onClick={() => onViewMentee(mentee.id)}
                    >
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <Pagination
        page={currentPage}
        pageSize={pageSize}
        pageSizes={[10, 25, 50]}
        totalItems={sorted.length}
        itemsPerPageText="Mentees per page"
        onChange={(change) => {
          setPage(change.page)
          setPageSize(change.pageSize)
        }}
      />
    </>
  )
}
