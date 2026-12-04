import { useState } from 'react';
import {
  Accordion,
  AccordionItem,
  Button,
  DatePicker,
  DatePickerInput,
  InlineLoading,
  InlineNotification,
  Modal,
  Select,
  SelectItem,
  SkeletonText,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
} from '@carbon/react';
import { listPermissions, orgAssignmentsOf, type BackendPermission, type BackendRole, type ModuleCode } from '../services/platformApi';
import { grantPermission, listGrants, revokeGrant, type PermissionGrant } from '../services/userPermissionsApi';
import { activePlaces, expiryOf, grantStatus, rolePermissions, sortGrants, type GrantStatus } from '../utils/userPermissions';
import { moduleLabels, placeName } from '../utils/roleRules';
import { messageOf, useAsync } from '../hooks/useAsync';

interface UserPermissionsProps {
  userId: string;
  userName: string;
  // The roles the person holds now; their permissions show read-only.
  roles: BackendRole[];
  // Whether the signed-in admin may give and take away individual permissions.
  canManage: boolean;
  // The person is the signed-in admin: nobody gives permissions to themselves.
  isMe: boolean;
}

const modules: ModuleCode[] = ['MPDSR', 'EMONC', 'PLATFORM'];
const statusKind: Record<GrantStatus, 'green' | 'gray' | 'red'> = { Active: 'green', Expired: 'gray', Revoked: 'red' };

async function load(userId: string) {
  const [grants, orgs, ...catalogues] = await Promise.all([
    listGrants(userId),
    orgAssignmentsOf(userId),
    ...modules.map((module) => listPermissions(module)),
  ]);
  return { grants, orgs, catalogue: catalogues.flat() };
}

function day(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : '—';
}

// A person's permissions: those from their roles (read-only), and the ones given to them alone,
// which an admin can give, limit to a place and a date, and take away.
function UserPermissions({ userId, userName, roles, canManage, isMe }: UserPermissionsProps) {
  const { data, loading, error, reload } = useAsync(() => load(userId), { grants: [] as PermissionGrant[], orgs: [], catalogue: [] as BackendPermission[] });
  const [module, setModule] = useState<ModuleCode>('MPDSR');
  const [permissionId, setPermissionId] = useState('');
  const [placeId, setPlaceId] = useState('');
  const [expires, setExpires] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [revoking, setRevoking] = useState<PermissionGrant | null>(null);

  const fromRoles = rolePermissions(roles);
  const grants = sortGrants(data.grants);
  const places = activePlaces(data.orgs);
  const needsPlace = module !== 'PLATFORM';
  const nameOf = (grant: PermissionGrant) => grant.permission ?? data.catalogue.find((item) => item.id === grant.permissionId);
  const placeOf = (grant: PermissionGrant) =>
    placeName(grant.organizationAssignment ?? data.orgs.find((org) => org.id === grant.organizationAssignmentId)) || '—';

  // Already given to them alone at this place: no point giving it twice.
  const alreadyGiven = new Set(
    data.grants
      .filter((grant) => grantStatus(grant) === 'Active' && (grant.organizationAssignmentId ?? '') === (needsPlace ? placeId : ''))
      .map((grant) => grant.permissionId),
  );
  const choices = data.catalogue.filter((item) => item.module === module && !alreadyGiven.has(item.id));
  const chosen = data.catalogue.find((item) => item.id === permissionId);
  const fromRole = chosen ? fromRoles.find((entry) => entry.permission.code === chosen.code) : undefined;
  const today = new Date().toISOString().slice(0, 10);
  const canGive = Boolean(chosen) && (!needsPlace || placeId !== '') && (expires === '' || expires >= today);

  async function act(name: string, run: () => Promise<void>, done: string) {
    setBusy(name);
    setActionError('');
    setNotice('');
    try {
      await run();
      setNotice(done);
      reload();
    } catch (err) {
      setActionError(messageOf(err));
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="platform-card">
      <h3>Permissions</h3>
      <p className="platform__hint">
        Most permissions come from roles. An individual permission adds one more for this person only, without changing their role.
      </p>

      {notice && <InlineNotification kind="success" lowContrast title={notice} onClose={() => setNotice('')} />}
      {actionError && <InlineNotification kind="error" lowContrast title="That didn't work" subtitle={actionError} onClose={() => setActionError('')} />}

      <Accordion>
        <AccordionItem title={`From their roles (${fromRoles.length})`}>
          {fromRoles.length === 0 ? (
            <p className="platform__muted">Their roles give no permissions.</p>
          ) : (
            <ul className="platform-permission-list">
              {fromRoles.map((entry) => (
                <li key={entry.permission.code}>
                  <span>
                    <strong>{entry.permission.name}</strong> · {moduleLabels[entry.permission.module]}
                  </span>
                  <span className="platform__muted">from {entry.roles.join(', ')}</span>
                </li>
              ))}
            </ul>
          )}
        </AccordionItem>
      </Accordion>

      <h4>Individual permissions</h4>
      {loading && data.grants.length === 0 && !error ? (
        <SkeletonText paragraph lineCount={3} />
      ) : error ? (
        <div>
          <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load their individual permissions" subtitle={error} />
          <Button kind="ghost" size="sm" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : (
        <TableContainer>
          <Table size="sm" aria-label="Individual permissions">
            <TableHead>
              <TableRow>
                <TableHeader>Permission</TableHeader>
                <TableHeader>Programme</TableHeader>
                <TableHeader>Place</TableHeader>
                <TableHeader>Expires</TableHeader>
                <TableHeader>Status</TableHeader>
                {canManage && <TableHeader>Action</TableHeader>}
              </TableRow>
            </TableHead>
            <TableBody>
              {grants.length === 0 && (
                <TableRow>
                  <TableCell colSpan={canManage ? 6 : 5}>None. Everything they can do comes from their roles.</TableCell>
                </TableRow>
              )}
              {grants.map((grant) => {
                const permission = nameOf(grant);
                const status = grantStatus(grant);
                return (
                  <TableRow key={grant.id}>
                    <TableCell>{permission?.name ?? permission?.code ?? grant.permissionId}</TableCell>
                    <TableCell>{permission ? moduleLabels[permission.module] : '—'}</TableCell>
                    <TableCell>{grant.organizationAssignmentId ? placeOf(grant) : 'Whole platform'}</TableCell>
                    <TableCell>{grant.expiresAt ? day(grant.expiresAt) : 'No end date'}</TableCell>
                    <TableCell>
                      <Tag size="sm" type={statusKind[status]}>
                        {status}
                      </Tag>
                    </TableCell>
                    {canManage && (
                      <TableCell>
                        {status === 'Active' && !isMe && (
                          <Button kind="ghost" size="sm" disabled={busy === grant.id} onClick={() => setRevoking(grant)}>
                            Revoke
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {canManage && isMe && <p className="platform__hint">This is your own account, so you can't give yourself permissions here.</p>}

      {canManage && !isMe && (
        <>
          <h4>Give an individual permission</h4>
          <Stack gap={5}>
            <div className="platform-role-form">
              <Select
                id="grant-module"
                labelText="Programme"
                value={module}
                onChange={(event) => {
                  setModule(event.target.value as ModuleCode);
                  setPermissionId('');
                  setPlaceId('');
                }}
              >
                {modules.map((code) => (
                  <SelectItem key={code} value={code} text={moduleLabels[code]} />
                ))}
              </Select>
              {needsPlace && (
                <Select id="grant-place" labelText="Place" value={placeId} onChange={(event) => setPlaceId(event.target.value)}>
                  <SelectItem value="" text={places.length ? 'Choose a place' : 'No place assigned'} />
                  {places.map((org) => (
                    <SelectItem key={org.id} value={org.id} text={placeName(org)} />
                  ))}
                </Select>
              )}
            </div>
            {needsPlace && places.length === 0 && (
              <p className="platform__hint">{userName} has no place yet. Give them a role at a place first; programme permissions apply at one of their places.</p>
            )}
            <div className="platform-role-form">
              <Select id="grant-permission" labelText="Permission" value={permissionId} onChange={(event) => setPermissionId(event.target.value)}>
                <SelectItem value="" text="Choose a permission" />
                {choices.map((item) => (
                  <SelectItem key={item.id} value={item.id} text={item.name} />
                ))}
              </Select>
              <DatePicker
                datePickerType="single"
                dateFormat="Y-m-d"
                minDate={today}
                value={expires}
                onChange={(dates) => setExpires(dates[0] ? new Date(dates[0].getTime() - dates[0].getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '')}
              >
                <DatePickerInput id="grant-expires" labelText="Ends on (optional)" placeholder="yyyy-mm-dd" pattern="\d{4}-\d{2}-\d{2}" />
              </DatePicker>
            </div>
            {chosen?.description && <p className="platform__hint">{chosen.description}</p>}
            {fromRole && <p className="platform__hint">They already have this from {fromRole.roles.join(', ')}.</p>}
            <div>
              <Button
                size="md"
                disabled={!canGive || busy === 'grant'}
                onClick={() =>
                  void act(
                    'grant',
                    async () => {
                      await grantPermission({
                        userId,
                        permissionId,
                        ...(needsPlace ? { organizationAssignmentId: placeId } : {}),
                        ...(expires ? { expiresAt: expiryOf(expires) } : {}),
                      });
                      setPermissionId('');
                      setExpires('');
                    },
                    `${chosen?.name ?? 'Permission'} given to ${userName}.`,
                  )
                }
              >
                {busy === 'grant' ? <InlineLoading description="Giving permission..." /> : 'Give permission'}
              </Button>
            </div>
          </Stack>
        </>
      )}

      <Modal
        open={revoking !== null}
        danger
        modalHeading={revoking ? `Revoke ${nameOf(revoking)?.name ?? 'this permission'}?` : 'Revoke permission?'}
        primaryButtonText="Revoke"
        secondaryButtonText="Cancel"
        onRequestClose={() => setRevoking(null)}
        onRequestSubmit={() => {
          const grant = revoking;
          setRevoking(null);
          if (grant) void act(grant.id, () => revokeGrant(grant.id), `${nameOf(grant)?.name ?? 'Permission'} revoked.`);
        }}
      >
        <p>
          The backend stops allowing it straight away, unless one of their roles also gives it. Their screens update the next time
          they open the app. The record stays in their history.
        </p>
      </Modal>
    </div>
  );
}

export default UserPermissions;
