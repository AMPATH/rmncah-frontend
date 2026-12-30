import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import {
  Button,
  InlineNotification,
  Modal,
  Select,
  SelectItem,
  SkeletonText,
  Stack,
  TextInput } from '@carbon/react';
import {
  assignRole,
  deactivateUser,
  deleteUserPermanently,
  getUser,
  listRoles,
  listUsers,
  orgAssignmentsOf,
  resendInvitation,
  restoreUser,
  revokeRole,
  roleAssignmentsOf,
  updateUser,
  type BackendRole,
  type BackendUser,
  type ModuleCode,
  type PlaceChoice,
} from '../services/platformApi';
import { describeHeld, fullName, heldRoles, levelLabels, levelOfRole, moduleLabels, type HeldRole } from '../utils/roleRules';
import { messageOf, useAsync } from '../hooks/useAsync';
import { useAuth } from '../../auth/hooks/useAuth';
import { AuthError } from '../../auth/services/authApi';
import PlacePicker from '../components/PlacePicker';
import StatusTag from '../components/StatusTag';
import AdminBackButton from '../components/AdminBackButton';
import UserPermissions from '../components/UserPermissions';
import { hasPlatformPermission } from '../../auth/utils/programmeAccess';
import BusyButton from '../../components/BusyButton';

interface Loaded {
  user: BackendUser | null;
  roles: BackendRole[];
  held: HeldRole[];
}

async function load(id: string): Promise<Loaded> {
  try {
    const [user, roles, roleAssignments, orgs] = await Promise.all([getUser(id), listRoles(), roleAssignmentsOf(id), orgAssignmentsOf(id)]);
    return { user, roles, held: heldRoles(roleAssignments, roles, orgs) };
  } catch (error) {
    // The backend answers 404 for a deactivated account, but still has it in the full list.
    if (!(error instanceof AuthError) || error.status !== 404) throw error;
    const user = (await listUsers()).find((item) => item.id === id && item.status === 'DEACTIVATED');
    if (!user) throw error;
    return { user, roles: [], held: [] };
  }
}

function when(iso: string | null) {
  return iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'Never';
}

// One account: details, invitation and status, and the roles it holds.
function PlatformUserPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { state: auth } = useAuth();
  const me = auth.status === 'signedIn' ? auth.user : null;
  const myId = me?.id ?? '';
  // Individual permissions show to admins who may read them; giving and revoking needs manage.
  const canReadPermissions = hasPlatformPermission(me, 'platform.permissions.read') || hasPlatformPermission(me, 'platform.permissions.manage');
  const canManagePermissions = hasPlatformPermission(me, 'platform.permissions.manage');
  const canDeletePermanently = hasPlatformPermission(me, 'platform.users.delete_permanently');
  const { data, loading, error, reload } = useAsync(() => load(id), { user: null, roles: [], held: [] });

  const [notice, setNotice] = useState<string>((location.state as { notice?: string } | null)?.notice ?? '');
  const [warning, setWarning] = useState<string>((location.state as { warning?: string } | null)?.warning ?? '');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [removing, setRemoving] = useState<HeldRole | null>(null);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ firstName: '', lastName: '', phoneNumber: '' });

  const [module, setModule] = useState<ModuleCode>('MPDSR');
  const [roleId, setRoleId] = useState('');
  const [place, setPlace] = useState<PlaceChoice | null>(null);

  const user = data.user;
  const role = data.roles.find((item) => item.id === roleId);
  const roleLevel = role ? levelOfRole(role) : null;
  const canGive = Boolean(role) && (roleLevel === null || place !== null);

  async function act(name: string, run: () => Promise<void>, done: string) {
    setBusy(name);
    setActionError('');
    setNotice('');
    try {
      await run();
      setWarning('');
      setNotice(done);
      reload();
    } catch (err) {
      setActionError(messageOf(err));
    } finally {
      setBusy('');
    }
  }

  if (loading && !user) return <SkeletonText paragraph lineCount={6} />;
  if (error && !user) {
    return (
      <div>
        <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load this user" subtitle={error} />
        <Button kind="ghost" size="sm" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (!user) return null;

  const isMe = user.id === myId;
  // The backend refuses changes to a deactivated account until it is restored.
  const isDeactivated = user.status === 'DEACTIVATED';
  // The backend deletes only deactivated or pending accounts, never your own.
  const canDelete = canDeletePermanently && !isMe && (user.status === 'DEACTIVATED' || user.status === 'PENDING');

  async function deletePermanently(target: BackendUser) {
    setBusy('delete');
    setActionError('');
    setNotice('');
    try {
      await deleteUserPermanently(target.id);
      navigate('/platform/users', { replace: true, state: { notice: `${fullName(target)} was deleted permanently.` } });
    } catch (err) {
      setActionError(messageOf(err));
      setBusy('');
    }
  }

  return (
    <section className="platform-user">
      <AdminBackButton fallback="/platform/users" />
      <div className="platform__title-row">
        <h1>{fullName(user)}</h1>
        <StatusTag status={user.status} />
      </div>

      {notice && <InlineNotification kind="success" lowContrast title={notice} onClose={() => setNotice('')} />}
      {warning && <InlineNotification kind="warning" lowContrast title={warning} onClose={() => setWarning('')} />}
      {actionError && <InlineNotification kind="error" lowContrast title="That didn't work" subtitle={actionError} onClose={() => setActionError('')} />}

      <div className="platform-card">
        <h2>Details</h2>
        {editing && !isDeactivated ? (
          <Stack gap={5}>
            <TextInput id="edit-first" labelText="First name" value={draft.firstName} onChange={(event) => setDraft({ ...draft, firstName: event.target.value })} />
            <TextInput id="edit-last" labelText="Last name" value={draft.lastName} onChange={(event) => setDraft({ ...draft, lastName: event.target.value })} />
            <TextInput
              id="edit-phone"
              labelText="Phone number (optional)"
              value={draft.phoneNumber}
              onChange={(event) => setDraft({ ...draft, phoneNumber: event.target.value })}
            />
            <div className="platform-form__actions">
              <Button kind="secondary" size="md" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button
                size="md"
                disabled={!draft.firstName.trim() || !draft.lastName.trim() || busy === 'edit'}
                onClick={() =>
                  void act(
                    'edit',
                    async () => {
                      await updateUser(user.id, {
                        firstName: draft.firstName.trim(),
                        lastName: draft.lastName.trim(),
                        phoneNumber: draft.phoneNumber.trim(),
                      });
                      setEditing(false);
                    },
                    'Details saved.',
                  )
                }
              >
                Save
              </Button>
            </div>
          </Stack>
        ) : (
          <>
            <dl className="platform-details">
              <dt>Email</dt>
              <dd>{user.email}</dd>
              <dt>Phone</dt>
              <dd>{user.phoneNumber || 'Not given'}</dd>
              <dt>Last sign-in</dt>
              <dd>{when(user.lastLoginAt)}</dd>
              <dt>Added</dt>
              <dd>{when(user.createdAt)}</dd>
            </dl>
            {!isDeactivated && (
              <Button
                kind="tertiary"
                size="sm"
                onClick={() => {
                  setDraft({ firstName: user.firstName, lastName: user.lastName, phoneNumber: user.phoneNumber ?? '' });
                  setEditing(true);
                }}
              >
                Edit details
              </Button>
            )}
          </>
        )}
      </div>

      <div className="platform-card">
        <h2>Account</h2>
        {user.status === 'PENDING' && (
          <p className="platform__hint">They haven't set a password yet. A new invitation replaces the old link.</p>
        )}
        {isDeactivated && (
          <p className="platform__hint">This account can't sign in. Restore it to let them sign in again, or to see and change their details and roles.</p>
        )}
        {isMe && <p className="platform__hint">This is your own account, so you can't deactivate it here.</p>}
        {canDeletePermanently && !isMe && user.status === 'ACTIVE' && (
          <p className="platform__hint">To delete this account permanently, deactivate it first.</p>
        )}
        <div className="platform-form__actions platform-form__actions--start">
          {user.status === 'PENDING' && (
            <Button
              kind="secondary"
              size="md"
              disabled={busy === 'resend'}
              onClick={() => void act('resend', () => resendInvitation(user.id), `A new invitation was sent to ${user.email}.`)}
            >
              Resend invitation
            </Button>
          )}
          {user.status === 'DEACTIVATED' ? (
            <Button kind="secondary" size="md" disabled={busy === 'restore'} onClick={() => void act('restore', () => restoreUser(user.id), 'Account restored.')}>
              Restore account
            </Button>
          ) : (
            !isMe && (
              <Button kind="danger--tertiary" size="md" onClick={() => setConfirmDeactivate(true)}>
                Deactivate account
              </Button>
            )
          )}
          {canDelete && (
            <Button kind="danger" size="md" disabled={busy === 'delete'} onClick={() => setConfirmDelete(true)}>
              Delete account
            </Button>
          )}
        </div>
      </div>

      {!isDeactivated && (
        <div className="platform-card">
          <h2>Roles</h2>
          {data.held.length === 0 && <p className="platform__muted">No roles yet. They can sign in but can't open any programme.</p>}
          <ul className="platform-roles">
            {data.held.map((held) => (
              <li key={held.assignmentId}>
                <span>
                  <strong>{moduleLabels[held.role.module]}</strong> · {describeHeld(held)}
                </span>
                <Button
                  kind="ghost"
                  size="sm"
                  aria-label={`Remove ${describeHeld(held)}`}
                  disabled={busy === held.assignmentId}
                  onClick={() => setRemoving(held)}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>

          <h3>Give a role</h3>
          <Stack gap={5}>
            <div className="platform-role-form">
              <Select
                id="give-module"
                labelText="Programme"
                value={module}
                onChange={(event) => {
                  setModule(event.target.value as ModuleCode);
                  setRoleId('');
                  setPlace(null);
                }}
              >
                {(Object.keys(moduleLabels) as ModuleCode[]).map((code) => (
                  <SelectItem key={code} value={code} text={moduleLabels[code]} />
                ))}
              </Select>
              <Select
                id="give-role"
                labelText="Role"
                value={roleId}
                onChange={(event) => {
                  setRoleId(event.target.value);
                  setPlace(null);
                }}
              >
                <SelectItem value="" text="Choose a role" />
                {data.roles
                  .filter((item) => item.module === module)
                  .map((item) => (
                    <SelectItem key={item.id} value={item.id} text={item.name} />
                  ))}
              </Select>
            </div>
            {role && roleLevel && (
              <>
                <p className="platform__hint">This role covers one {levelLabels[roleLevel].toLowerCase()}.</p>
                <PlacePicker key={role.id} level={roleLevel} onChange={setPlace} />
              </>
            )}
            {role && !roleLevel && (
              <p className="platform__hint">
                {role.scopeType === 'ROLE_ONLY' ? "This role isn't given at a place." : 'This role covers the whole programme.'}
              </p>
            )}
            <div>
              <BusyButton busy={busy === 'give'} busyText="Giving role..."
                size="md"
                disabled={!canGive || busy === 'give'}
                onClick={() =>
                  void act(
                    'give',
                    async () => {
                      await assignRole(user.id, roleId, roleLevel ? place : null);
                      setRoleId('');
                      setPlace(null);
                    },
                    `${role?.name ?? 'Role'} given.`,
                  )
                }
              >
                Give role
              </BusyButton>
            </div>
          </Stack>
        </div>
      )}

      {canReadPermissions && !isDeactivated && (
        <UserPermissions
          key={user.id}
          userId={user.id}
          userName={fullName(user)}
          held={data.held}
          canManage={canManagePermissions}
          isMe={isMe}
        />
      )}

      <Modal
        open={removing !== null}
        danger
        modalHeading={removing ? `Remove ${removing.role.name}?` : 'Remove role?'}
        primaryButtonText="Remove"
        secondaryButtonText="Cancel"
        onRequestClose={() => setRemoving(null)}
        onRequestSubmit={() => {
          const held = removing;
          setRemoving(null);
          if (held) void act(held.assignmentId, () => revokeRole(held.assignmentId), `${held.role.name} removed.`);
        }}
      >
        <p>
          {removing ? `${fullName(user)} will no longer be ${describeHeld(removing)}. ` : ''}
          You can give the role again later.
        </p>
      </Modal>

      <Modal
        open={confirmDeactivate}
        danger
        modalHeading={`Deactivate ${fullName(user)}?`}
        primaryButtonText="Deactivate"
        secondaryButtonText="Cancel"
        onRequestClose={() => setConfirmDeactivate(false)}
        onRequestSubmit={() => {
          setConfirmDeactivate(false);
          void act('deactivate', () => deactivateUser(user.id), 'Account deactivated.');
        }}
      >
        <p>They will be signed out everywhere and can't sign in until the account is restored. Their records stay.</p>
      </Modal>

      <Modal
        open={confirmDelete}
        danger
        modalHeading={`Delete ${fullName(user)} permanently?`}
        primaryButtonText="Delete permanently"
        secondaryButtonText="Cancel"
        onRequestClose={() => setConfirmDelete(false)}
        onRequestSubmit={() => {
          setConfirmDelete(false);
          void deletePermanently(user);
        }}
      >
        <p>
          The account is removed for good and can't be restored. This only works when no records still depend on {fullName(user)}; if
          some do, keep the account deactivated instead.
        </p>
      </Modal>
    </section>
  );
}

export default PlatformUserPage;
