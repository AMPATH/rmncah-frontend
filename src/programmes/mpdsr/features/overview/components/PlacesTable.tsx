import { Table, TableBody, TableCell, TableContainer, TableHead, TableHeader, TableRow } from '@carbon/react';
import { CheckmarkOutline } from '@carbon/icons-react';
import TablePager from '../../../components/shared/TablePager';
import { pageOf, usePager } from '../../../components/shared/tablePagerUtils';
import type { FacilityRow } from '../utils/trackerFigures';

interface PlacesTableProps {
  rows: FacilityRow[];
  periodLabel: string;
  colours: { maternal: string; perinatal: string; nearMiss: string };
}

// Issues by place in the chosen period, highest first, with a bar showing the split by type.
function PlacesTable({ rows, periodLabel, colours }: PlacesTableProps) {
  const pager = usePager(10);
  const most = Math.max(1, ...rows.map((row) => row.total));

  return (
    <section className="overview-chart places-table" aria-labelledby="placesTitle">
      <div className="overview-chart__head">
        <h2 id="placesTitle">Issues by place</h2>
        <span className="overview-chart__note">{periodLabel}, highest first</span>
      </div>
      <TableContainer>
        <Table aria-label="Issues by place" size="md">
          <TableHead>
            <TableRow>
              <TableHeader>#</TableHeader>
              <TableHeader>Place</TableHeader>
              <TableHeader>Sub-county</TableHeader>
              <TableHeader className="places-table__number">Maternal</TableHeader>
              <TableHeader className="places-table__number">Perinatal</TableHeader>
              <TableHeader className="places-table__number">Near miss</TableHeader>
              <TableHeader>
                <span className="cds--visually-hidden">Split</span>
              </TableHeader>
              <TableHeader className="places-table__number">Total</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8}>
                  <span className="table-empty">
                    <CheckmarkOutline size={16} />
                    No issues logged in this period.
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              pageOf(rows, pager.page, pager.pageSize).map((row, index) => (
                <TableRow key={row.id}>
                  <TableCell>{(pager.page - 1) * pager.pageSize + index + 1}</TableCell>
                  <TableCell className="places-table__name">{row.facility}</TableCell>
                  <TableCell>{row.subCounty}</TableCell>
                  <TableCell className="places-table__number">{row.maternal}</TableCell>
                  <TableCell className="places-table__number">{row.perinatal}</TableCell>
                  <TableCell className="places-table__number">{row.nearMiss}</TableCell>
                  <TableCell className="places-table__bar-cell">
                    <span className="places-table__bar" style={{ width: `${(row.total / most) * 100}%` }} aria-hidden="true">
                      <span style={{ flex: row.maternal, background: colours.maternal }} />
                      <span style={{ flex: row.perinatal, background: colours.perinatal }} />
                      <span style={{ flex: row.nearMiss, background: colours.nearMiss }} />
                    </span>
                  </TableCell>
                  <TableCell className="places-table__number places-table__total">{row.total}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {rows.length > 10 && <TablePager total={rows.length} pager={pager} />}
    </section>
  );
}

export default PlacesTable;
