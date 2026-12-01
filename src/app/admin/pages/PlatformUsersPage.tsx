import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Button,
  DataTableSkeleton,
  InlineNotification,
  Pagination,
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
import { listOrgAssignments, listRoleAssignments, listRoles, listUsers, type BackendUser, type ModuleCode } from '../services/platformApi';
import { describeHeld, fullName, heldRoles, moduleLabels, statusLabels } from '../utils/roleRules';
import { filterRows, noFilters, sortByName, type PlatformUserFilters, type UserRow } from '../utils/userFilters';
import { useAsync } from '../hooks/useAsync';
import StatusTag from '../components/StatusTag';

async function loadRows(): Promise<UserRow[]> {
  const [users, roles, roleAssignments, orgs] = await Promise.all([listUsers(), listRoles(), listRoleAssignments(), listOrgAssignments()]);
  return sortByName(
    users.map((user) => ({
      user,
      roles: heldRoles(
        roleAssignments.filter((assignment) => assignment.userId === user.id),
        roles,
        orgs,
      ),
    })),
  );
}

const PAGE_SIZES = [10, 20, 50];

function lastSignIn(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : 'Never';
}

const titles: Record<ModuleCode, { title: string; hint: string }> = {
  MPDSR: { title: 'MPDSR users', hint: 'People who hold a role in MPDSR. Each person holds one MPDSR role.' },
  EMONC: { title: 'EmONC users', hint: 'People who hold a role in EmONC. Each person holds one EmONC role.' },
  PLATFORM: { title: 'Administrators', hint: 'People who manage the platform.' },
};

// Every account on the platform with its roles; with a programme, only the people who hold a role in it.
function PlatformUsersPage({ module }: { module?: ModuleCode }) {
  const navigate = useNavigate();
  const { data: rows, loading, error, reload } = useAsync(loadRows, []);
  const startFilters: PlatformUserFilters = { ...noFilters, module: module ?? '' };
  const [filters, setFilters] = useState<PlatformUserFilters>(startFilters);
  const shown = useMemo(() => filterRows(rows, filters), [rows, filters]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[1]);
  const lastPage = Math.max(1, Math.ceil(shown.length / pageSize));
  const currentPage = Math.min(page, lastPage);
  const pageRows = shown.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  // A new filter starts again from the first page.
  const set = (changes: Partial<PlatformUserFilters>) => {
    setFilters((current) => ({ ...current, ...changes }));
    setPage(1);
  };

  return (
    <section className="platform-users">
      <div className="platform__title-row">
        <div>
          <h2>{module ? titles[module].title : 'All users'}</h2>
          <p className="platform__hint">
            {module ? titles[module].hint : 'Everyone with an account.'} Adding a user emails them an invitation to set their password.
          </p>
        </div>
        <Button renderIcon={Add} onClick={() => navigate('/platform/users/new')}>
          Add user
        </Button>
      </div>

      {error && (
        <div>
          <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load users" subtitle={error} />
          <Button kind="ghost" size="sm" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      <div className="platform-filters">
        <Search
          size="md"
          labelText="Search"
          placeholder="Name, email or phone"
          value={filters.search}
          onChange={(event) => set({ search: event.target.value })}
        />
        {!module && (
          <Select id="filter-module" labelText="Programme" value={filters.module} onChange={(event) => set({ module: event.target.value as ModuleCode | '' })}>
            <SelectItem value="" text="All programmes" />
            {(Object.keys(moduleLabels) as ModuleCode[]).map((code) => (
              <SelectItem key={code} value={code} text={moduleLabels[code]} />
            ))}
          </Select>
        )}
        <Select
          id="filter-status"
          labelText="Status"
          value={filters.status}
          onChange={(event) => set({ status: event.target.value as BackendUser['status'] | '' })}
        >
          <SelectItem value="" text="All statuses" />
          {(Object.keys(statusLabels) as BackendUser['status'][]).map((status) => (
            <SelectItem key={status} value={status} text={statusLabels[status]} />
          ))}
        </Select>
        <Button
          kind="ghost"
          onClick={() => {
            setFilters(startFilters);
            setPage(1);
          }}
        >
          Clear filters
        </Button>
      </div>

      {loading ? (
        <DataTableSkeleton columnCount={5} rowCount={6} showHeader={false} showToolbar={false} />
      ) : (
        <>
          <p className="platform__count">
            Showing {shown.length} of {rows.length} users
          </p>
          <TableContainer>
            <Table aria-label="Users">
              <TableHead>
                <TableRow>
                  <TableHeader>Name</TableHeader>
                  <TableHeader>Email</TableHeader>
                  <TableHeader>Roles</TableHeader>
                  <TableHeader>Status</TableHeader>
                  <TableHeader>Last sign-in</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {shown.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5}>No users match these filters.</TableCell>
                  </TableRow>
                )}
                {pageRows.map(({ user, roles: all }) => {
                  // On a programme's page, only that programme's roles.
                  const roles = module ? all.filter((held) => held.role.module === module) : all;
                  return (
                  <TableRow key={user.id}>
                    <TableCell>
                      <Link to={`/platform/users/${user.id}`}>{fullName(user)}</Link>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      {roles.length === 0 ? (
                        <span className="platform__muted">No roles</span>
                      ) : (
                        roles.map((held) => (
                          <Tag key={held.assignmentId} size="sm" type="cool-gray" title={describeHeld(held)}>
                            {module ? describeHeld(held) : `${moduleLabels[held.role.module]}: ${held.role.name}`}
                          </Tag>
                        ))
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusTag status={user.status} />
                    </TableCell>
                    <TableCell>{lastSignIn(user.lastLoginAt)}</TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          {shown.length > PAGE_SIZES[0] && (
            <Pagination
              page={currentPage}
              pageSize={pageSize}
              pageSizes={PAGE_SIZES}
              totalItems={shown.length}
              backwardText="Previous page"
              forwardText="Next page"
              itemsPerPageText="Rows per page:"
              onChange={({ page: nextPage, pageSize: nextSize }) => {
                setPage(nextPage);
                setPageSize(nextSize);
              }}
            />
          )}
        </>
      )}
    </section>
  );
}

export default PlatformUsersPage;
