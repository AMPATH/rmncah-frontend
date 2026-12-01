import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  Button,
  Checkbox,
  DataTableSkeleton,
  InlineNotification,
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
import { listAllRoles, type ModuleCode } from '../services/platformApi';
import { newRolePath } from '../utils/adminPaths';
import { moduleLabels } from '../utils/roleRules';
import { permissionIdsOf, whereLabel } from '../utils/roleAdmin';
import { useAsync } from '../hooks/useAsync';

// Roles with where they apply, their permissions and who holds them: one programme's, or all of them.
function RolesPage({ module: fixed }: { module?: ModuleCode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice ?? '';
  const { data: roles, loading, error, reload } = useAsync(listAllRoles, []);
  const [search, setSearch] = useState('');
  const [chosen, setModule] = useState<ModuleCode | ''>('');
  const module = fixed ?? chosen;
  const [showInactive, setShowInactive] = useState(false);

  const shown = useMemo(() => {
    const text = search.trim().toLowerCase();
    return roles
      .filter((role) => showInactive || role.isActive !== false)
      .filter((role) => !module || role.module === module)
      .filter((role) => !text || role.name.toLowerCase().includes(text) || role.code.toLowerCase().includes(text))
      .sort((a, b) => a.module.localeCompare(b.module) || a.name.localeCompare(b.name));
  }, [roles, search, module, showInactive]);

  return (
    <section className="platform-roles-page">
      <div className="platform__title-row">
        <div>
          <h2>{fixed ? `${moduleLabels[fixed]} roles` : 'All roles'}</h2>
          <p className="platform__hint">A role is a set of permissions. Give it to people on their user page.</p>
        </div>
        <Button renderIcon={Add} onClick={() => navigate(newRolePath(fixed))}>
          New role
        </Button>
      </div>

      {notice && <InlineNotification kind="success" lowContrast title={notice} />}
      {error && (
        <div>
          <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load roles" subtitle={error} />
          <Button kind="ghost" size="sm" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      <div className="platform-filters">
        <Search size="md" labelText="Search" placeholder="Role name or code" value={search} onChange={(event) => setSearch(event.target.value)} />
        {!fixed && (
          <Select id="roles-module" labelText="Programme" value={chosen} onChange={(event) => setModule(event.target.value as ModuleCode | '')}>
            <SelectItem value="" text="All programmes" />
            {(Object.keys(moduleLabels) as ModuleCode[]).map((code) => (
              <SelectItem key={code} value={code} text={moduleLabels[code]} />
            ))}
          </Select>
        )}
        <Checkbox
          id="roles-inactive"
          labelText="Show inactive roles"
          checked={showInactive}
          onChange={(_, { checked }) => setShowInactive(checked)}
        />
      </div>

      {loading ? (
        <DataTableSkeleton columnCount={6} rowCount={6} showHeader={false} showToolbar={false} />
      ) : (
        <TableContainer>
          <Table aria-label="Roles">
            <TableHead>
              <TableRow>
                <TableHeader>Role</TableHeader>
                {!fixed && <TableHeader>Programme</TableHeader>}
                <TableHeader>Where it applies</TableHeader>
                <TableHeader>Permissions</TableHeader>
                <TableHeader>People</TableHeader>
                <TableHeader>Status</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.length === 0 && (
                <TableRow>
                  <TableCell colSpan={fixed ? 5 : 6}>No roles match these filters.</TableCell>
                </TableRow>
              )}
              {shown.map((role) => (
                <TableRow key={role.id}>
                  <TableCell>
                    <Link to={`/platform/roles/${role.id}`}>{role.name}</Link>
                    <div className="platform__muted platform__code">{role.code}</div>
                  </TableCell>
                  {!fixed && <TableCell>{moduleLabels[role.module]}</TableCell>}
                  <TableCell>{whereLabel(role)}</TableCell>
                  <TableCell>{permissionIdsOf(role).length}</TableCell>
                  <TableCell>{role.activeUserCount ?? 0}</TableCell>
                  <TableCell>
                    {role.isActive === false ? (
                      <Tag size="sm" type="gray">
                        Inactive
                      </Tag>
                    ) : (
                      <Tag size="sm" type="green">
                        Active
                      </Tag>
                    )}
                    {role.isSystem && (
                      <Tag size="sm" type="cool-gray">
                        Built-in
                      </Tag>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </section>
  );
}

export default RolesPage;
