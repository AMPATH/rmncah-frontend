import { useState } from 'react';
import {
  Accordion,
  AccordionItem,
  Button,
  Checkbox,
  DatePicker,
  DatePickerInput,
  InlineLoading,
  InlineNotification,
  SkeletonText,
  Tag,
} from '@carbon/react';
import { listPermissions, orgAssignmentsOf, type BackendPermission, type ModuleCode } from '../services/platformApi';
import { grantPermission, listGrants, revokeGrant, type PermissionGrant } from '../services/userPermissionsApi';
import { expiryOf, grantStatus, permissionRows, permissionScopes, type PermissionRow, type PermissionScope } from '../utils/userPermissions';
import { moduleLabels, type HeldRole } from '../utils/roleRules';
import { messageOf, useAsync } from '../hooks/useAsync';

interface UserPermissionsProps {
  userId: string;
  userName: string;
  // The roles the person holds now, with the place each one is held at.
  held: HeldRole[];
  // Whether the signed-in admin may change this person's permissions.
  canManage: boolean;
  // The person is the signed-in admin: nobody changes their own permissions.
  isMe: boolean;
}

const modules: ModuleCode[] = ['MPDSR', 'EMONC', 'PLATFORM'];

async function load(userId: string) {
  const [grants, orgs, ...catalogues] = await Promise.all([
    listGrants(userId),
    orgAssignmentsOf(userId),
    ...modules.map((module) => listPermissions(module)),
  ]);
  return { grants, orgs, catalogue: catalogues.flat() };
}

function day(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { dateStyle: 'medium' });
}

function helperOf(row: PermissionRow): string {
  const roles = row.fromRoles.join(', ');
  if (row.state === 'role') return `From ${roles}`;
  if (row.state === 'removed') return `Taken away from this person (${roles} gives it)`;
  if (row.state === 'added') {
    const ends = row.record?.expiresAt ? ` · ends ${day(row.record.expiresAt)}` : '';
    return `Given to this person${ends}`;
  }
  return '';
}

// The backend before the "take away for one person" change rejects the extra field.
function friendly(error: unknown): string {
  const message = messageOf(error);
  return /effect/i.test(message)
    ? "The backend can't take a role's permission away from one person yet. It needs the backend team's update."
    : message;
}

// A person's permissions at each of their places: those their roles give come ticked. An admin
// unticks one to take it away from this person alone, or ticks another to give it to them alone.
// Their roles themselves don't change.
function UserPermissions({ userId, userName, held, canManage, isMe }: UserPermissionsProps) {
  const { data, loading, error, reload } = useAsync(() => load(userId), { grants: [] as PermissionGrant[], orgs: [], catalogue: [] as BackendPermission[] });
  const [expires, setExpires] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const canChange = canManage && !isMe;
  // Revoked and expired records stay in the backend's history but no longer count.
  const records = data.grants.filter((grant) => grantStatus(grant) === 'Active');
  const scopes = permissionScopes(held, records, data.orgs, data.catalogue, canChange);
  const today = new Date().toISOString().slice(0, 10);

  async function toggle(scope: PermissionScope, row: PermissionRow) {
    const name = row.permission.name;
    const at = scope.placeId ? { organizationAssignmentId: scope.placeId } : {};
    const busyKey = `${scope.key}:${row.permission.id}`;
    setBusy(busyKey);
    setActionError('');
    setNotice('');
    try {
      if (row.state === 'role') {
        await grantPermission({ userId, permissionId: row.permission.id, ...at, effect: 'REMOVE' });
        setNotice(`${name} taken away from ${userName}.`);
      } else if (row.state === 'removed' || row.state === 'added') {
        await revokeGrant((row.record as PermissionGrant).id);
        setNotice(row.state === 'removed' ? `${name} given back to ${userName}.` : `${name} taken away from ${userName}.`);
      } else {
        // A removal left over from a role they no longer hold: clear it first.
        if (row.record) await revokeGrant(row.record.id);
        await grantPermission({ userId, permissionId: row.permission.id, ...at, ...(expires ? { expiresAt: expiryOf(expires) } : {}) });
        setNotice(`${name} given to ${userName}.`);
      }
      reload();
    } catch (err) {
      setActionError(friendly(err));
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="platform-card">
      <h3>Permissions</h3>
      <p className="platform__hint">
        {canChange
          ? 'Their roles give the ticked permissions. Untick one to take it away from this person only, or tick another to give it to them only. Their roles stay the same.'
          : 'The ticked permissions are what this person can do at each place.'}
      </p>

      {notice && <InlineNotification kind="success" lowContrast title={notice} onClose={() => setNotice('')} />}
      {actionError && <InlineNotification kind="error" lowContrast title="That didn't work" subtitle={actionError} onClose={() => setActionError('')} />}
      {canManage && isMe && <p className="platform__hint">This is your own account, so you can't change your own permissions here.</p>}

      {loading && data.catalogue.length === 0 && !error ? (
        <SkeletonText paragraph lineCount={4} />
      ) : error ? (
        <div>
          <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load their permissions" subtitle={error} />
          <Button kind="ghost" size="sm" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : scopes.length === 0 ? (
        <p className="platform__muted">No roles yet. Give them a role and its permissions show here.</p>
      ) : (
        <>
          {canChange && (
            <div className="platform-permission-ends">
              <DatePicker
                datePickerType="single"
                dateFormat="Y-m-d"
                minDate={today}
                value={expires}
                onChange={(dates) => setExpires(dates[0] ? new Date(dates[0].getTime() - dates[0].getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '')}
              >
                <DatePickerInput id="grant-expires" labelText="Permissions you give end on (optional)" placeholder="yyyy-mm-dd" pattern="\d{4}-\d{2}-\d{2}" />
              </DatePicker>
            </div>
          )}
          <Accordion>
            {scopes.map((scope) => {
              const rows = permissionRows(scope, data.catalogue, records);
              const onCount = rows.filter((row) => row.on).length;
              const changed = rows.filter((row) => row.state === 'removed' || row.state === 'added').length;
              return (
                <AccordionItem
                  key={scope.key}
                  open={scopes.length === 1}
                  title={
                    <span className="platform-permission-scope">
                      <strong>
                        {moduleLabels[scope.module]} · {scope.label}
                      </strong>
                      <span className="platform__muted">
                        {onCount} of {rows.length} on
                      </span>
                      {changed > 0 && (
                        <Tag size="sm" type="purple">
                          {changed} changed for this person
                        </Tag>
                      )}
                    </span>
                  }
                >
                  {scope.roles.length > 0 && <p className="platform__hint">Roles here: {scope.roles.map((role) => role.name).join(', ')}</p>}
                  {!scope.editable && <p className="platform__hint">A role held with no place can't be changed for one person.</p>}
                  <fieldset className="platform-permission-checks" aria-label={`${moduleLabels[scope.module]} permissions at ${scope.label}`}>
                    {rows.map((row) => {
                      const busyKey = `${scope.key}:${row.permission.id}`;
                      return (
                        <div key={row.permission.id} className={`platform-permission-check platform-permission-check--${row.state}`}>
                          <Checkbox
                            id={`perm-${scope.key}-${row.permission.id}`}
                            labelText={row.permission.name}
                            helperText={helperOf(row)}
                            checked={row.on}
                            disabled={!canChange || !scope.editable || busy !== ''}
                            onChange={() => void toggle(scope, row)}
                          />
                          {busy === busyKey && <InlineLoading description="Saving..." />}
                        </div>
                      );
                    })}
                  </fieldset>
                </AccordionItem>
              );
            })}
          </Accordion>
        </>
      )}
    </div>
  );
}

export default UserPermissions;
