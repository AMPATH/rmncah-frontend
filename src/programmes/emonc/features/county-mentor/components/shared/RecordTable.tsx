import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  Pagination,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
} from '@carbon/react'

import '../../styles/county-mentor.scss'

export interface Column<Row> {
  key: string
  header: string
  // Used for sorting, and shown as it is when there is no cell.
  value: (row: Row) => string | number | null
  cell?: (row: Row) => ReactNode
  // For columns that hold buttons.
  notSortable?: boolean
  // Other columns are hidden on phones.
  onPhone?: boolean
}

export interface Filter<Row> {
  key: string
  // The first choice, e.g. "All facilities".
  all: string
  value: (row: Row) => string
}

interface RecordTableProps<Row> {
  title: string
  description?: string
  rows: Row[]
  rowId: (row: Row) => string
  columns: Column<Row>[]
  filters?: Filter<Row>[]
  // The text a row is searched by. Leave out for a short list with no search.
  searchText?: (row: Row) => string
  empty: string
}

const PAGE_SIZES = [10, 25, 50]

function compare(a: string | number | null, b: string | number | null): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b))
}

// A Carbon table with search, filters, sorting and pages. The first column names the row.
function RecordTable<Row>({ title, description, rows, rowId, columns, filters = [], searchText, empty }: RecordTableProps<Row>) {
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const [sort, setSort] = useState<{ key: string; direction: 'ASC' | 'DESC' } | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0])

  const term = search.trim().toLowerCase()
  const found = rows.filter(
    (row) =>
      (!term || searchText?.(row).toLowerCase().includes(term)) &&
      filters.every((filter) => !chosen[filter.key] || filter.value(row) === chosen[filter.key]),
  )

  const sortColumn = columns.find((column) => column.key === sort?.key)
  if (sort && sortColumn) {
    found.sort((a, b) => {
      const [first, second] = [sortColumn.value(a), sortColumn.value(b)]
      // Rows with nothing recorded stay last in both directions.
      if (first === null || second === null) return Number(first === null) - Number(second === null)
      return sort.direction === 'ASC' ? compare(first, second) : compare(second, first)
    })
  }

  // The list can become shorter while a later page is open.
  const lastPage = Math.max(1, Math.ceil(found.length / pageSize))
  const shownPage = Math.min(page, lastPage)
  const shown = found.slice((shownPage - 1) * pageSize, shownPage * pageSize)

  function handleSort(key: string) {
    setSort((current) => {
      if (current?.key !== key) return { key, direction: 'ASC' }
      return current.direction === 'ASC' ? { key, direction: 'DESC' } : null
    })
  }

  const phoneClass = (column: Column<Row>, index: number) =>
    index === 0 || column.onPhone ? undefined : 'county-table__wide-only'

  return (
    <TableContainer className="county-table" title={title} description={description}>
      {(searchText || filters.length > 0) && (
        <TableToolbar aria-label={`Search and filter ${title}`}>
          <TableToolbarContent>
            {searchText && (
              <TableToolbarSearch
                persistent
                labelText={`Search ${title.toLowerCase()}`}
                placeholder="Search"
                value={search}
                onChange={(_event, value) => {
                  setSearch(value ?? '')
                  setPage(1)
                }}
              />
            )}
            {filters.map((filter) => (
              <Select
                key={filter.key}
                id={`${title}-${filter.key}`.replaceAll(' ', '-').toLowerCase()}
                labelText={filter.all}
                hideLabel
                size="lg"
                value={chosen[filter.key] ?? ''}
                onChange={(event) => {
                  setChosen({ ...chosen, [filter.key]: event.target.value })
                  setPage(1)
                }}
              >
                <SelectItem value="" text={filter.all} />
                {[...new Set(rows.map(filter.value))].filter(Boolean).sort().map((value) => (
                  <SelectItem key={value} value={value} text={value} />
                ))}
              </Select>
            ))}
          </TableToolbarContent>
        </TableToolbar>
      )}

      {found.length === 0 ? (
        <p className="county-page__empty">{rows.length === 0 ? empty : 'Nothing matches your search or filters.'}</p>
      ) : (
        <Table aria-label={title}>
          <TableHead>
            <TableRow>
              {columns.map((column, index) => (
                <TableHeader
                  key={column.key}
                  className={phoneClass(column, index)}
                  isSortable={!column.notSortable}
                  isSortHeader={sort?.key === column.key}
                  sortDirection={sort?.key === column.key ? sort.direction : 'NONE'}
                  onClick={() => handleSort(column.key)}
                >
                  {column.header}
                </TableHeader>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {shown.map((row) => (
              <TableRow key={rowId(row)}>
                {columns.map((column, index) => (
                  <TableCell key={column.key} className={phoneClass(column, index)}>
                    {column.cell ? column.cell(row) : column.value(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {found.length > PAGE_SIZES[0] && (
        <Pagination
          page={shownPage}
          pageSize={pageSize}
          pageSizes={PAGE_SIZES}
          totalItems={found.length}
          onChange={(next) => {
            setPage(next.page)
            setPageSize(next.pageSize)
          }}
        />
      )}
    </TableContainer>
  )
}

export default RecordTable
