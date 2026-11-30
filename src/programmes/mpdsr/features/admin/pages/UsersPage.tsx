import TablePager from '../../../components/shared/TablePager';
import { pageOf, usePager } from '../../../components/shared/tablePagerUtils';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Button,
  DataTable,
  DataTableSkeleton,
  Search,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
} from '@carbon/react';
import { Add } from '@carbon/icons-react';
import { useCurrentUser } from '../../../context/currentUserContext';
import { roleLabels } from '../../../auth/permissions';
import type { Role } from '../../../auth/permissions';
import { filterUsers, noUserFilters, userStatus } from '../utils/userFilters';
import type { UserFilterValues, UserStatusFilter } from '../utils/userFilters';
import '../admin.scss';

const headers = [
  { key: 'fullName', header: 'Name' },
  { key: 'role', header: 'Role' },
  { key: 'cadre', header: 'Cadre' },
  { key: 'email', header: 'Email' },
  { key: 'places', header: 'Locations' },
  { key: 'status', header: 'Status' },
];

const statusOptions: { value: UserStatusFilter; text: string }[] = [
  { value: 'current', text: 'Active and deactivated' },
  { value: 'active', text: 'Active' },
  { value: 'deactivated', text: 'Deactivated' },
  { value: 'deleted', text: 'Deleted' },
  { value: 'all', text: 'All, including deleted' },
];

function UsersPage() {
  const pager = usePager();
  const navigate = useNavigate();
  const { users, locations, ready } = useCurrentUser();
  const [filters, setFilters] = useState<UserFilterValues>(noUserFilters);

  const counties = locations
    .filter((location) => location.type === 'county')
    .map((location) => location.name)
    .sort((a, b) => a.localeCompare(b));
  const shown = filterUsers(users, filters, locations);
  const filtered = JSON.stringify(filters) !== JSON.stringify(noUserFilters);

  function change<K extends keyof UserFilterValues>(name: K, value: UserFilterValues[K]) {
    setFilters((current) => ({ ...current, [name]: value }));
    pager.setPage(1);
  }

  function clearFilters() {
    setFilters(noUserFilters);
    pager.setPage(1);
  }

  const rows = shown.map((user) => ({
    id: user.id,
    fullName: user.fullName,
    role: roleLabels[user.role],
    cadre: user.cadre,
    email: user.email,
    places: user.assignedLocations.join(', ') || '—',
    status: userStatus(user),
  }));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Users</h1>
          <p className="page-subtitle">Who can use MPDSR, their role, and the locations they cover.</p>
        </div>
        <Button renderIcon={Add} onClick={() => navigate('/admin/users/new')}>
          Add user
        </Button>
      </div>

      <div className="user-filters" role="search" aria-label="Filter users">
        <Search
          id="userSearch"
          size="md"
          labelText="Search"
          placeholder="Search by name, email, cadre or location"
          value={filters.search}
          onChange={(event) => change('search', event.target.value)}
        />
        <Select id="userRoleFilter" labelText="Role" value={filters.role} onChange={(event) => change('role', event.target.value as Role | '')}>
          <SelectItem value="" text="All roles" />
          {(Object.keys(roleLabels) as Role[]).map((role) => (
            <SelectItem key={role} value={role} text={roleLabels[role]} />
          ))}
        </Select>
        <Select id="userCountyFilter" labelText="County" value={filters.county} onChange={(event) => change('county', event.target.value)}>
          <SelectItem value="" text="All counties" />
          {counties.map((county) => (
            <SelectItem key={county} value={county} text={county} />
          ))}
        </Select>
        <Select
          id="userStatusFilter"
          labelText="Status"
          value={filters.status}
          onChange={(event) => change('status', event.target.value as UserStatusFilter)}
        >
          {statusOptions.map((option) => (
            <SelectItem key={option.value} value={option.value} text={option.text} />
          ))}
        </Select>
        <Button kind="ghost" size="md" onClick={clearFilters} disabled={!filtered}>
          Clear filters
        </Button>
      </div>

      <p className="user-filters__count" aria-live="polite">
        Showing {shown.length} of {users.length} users
      </p>

      {!ready ? (
        <DataTableSkeleton columnCount={5} rowCount={5} />
      ) : (
        <DataTable rows={rows} headers={headers} isSortable>
          {({ rows, headers, getHeaderProps, getRowProps, getTableProps, getCellProps }) => (
            <TableContainer>
              <Table {...getTableProps()} aria-label="Users">
                <TableHead>
                  <TableRow>
                    {headers.map((header) => {
                      const { key, ...headerProps } = getHeaderProps({ header });
                      return (
                        <TableHeader key={key} {...headerProps}>
                          {header.header}
                        </TableHeader>
                      );
                    })}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={headers.length}>No users match these filters.</TableCell>
                    </TableRow>
                  )}
                  {pageOf(rows, pager.page, pager.pageSize).map((row) => {
                    const { key, ...rowProps } = getRowProps({ row });
                    return (
                      <TableRow key={key} {...rowProps}>
                        {row.cells.map((cell) => {
                          const { key: cellKey, ...cellProps } = getCellProps({ cell });
                          return (
                            <TableCell key={cellKey} {...cellProps}>
                              {cell.info.header === 'status' ? (
                                <Tag type={cell.value === 'Active' ? 'green' : cell.value === 'Deleted' ? 'red' : 'gray'}>{cell.value}</Tag>
                              ) : cell.info.header === 'fullName' ? (
                                <Link className="cds--link" to={`/admin/users/${row.id}`}>
                                  {cell.value}
                                </Link>
                              ) : (
                                cell.value
                              )}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <TablePager total={rows.length} pager={pager} />
            </TableContainer>
          )}
        </DataTable>
      )}
    </div>
  );
}

export default UsersPage;
