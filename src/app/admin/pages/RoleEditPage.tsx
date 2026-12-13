import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import {
  Button,
  InlineLoading,
  InlineNotification,
  Modal,
  Select,
  SelectItem,
  SkeletonText,
  Stack,
  Tag,
  TextArea,
  TextInput,
} from '@carbon/react';
import {
  createRole,
  listAllRoles,
  listPermissions,
  setRoleActive,
  updateRole,
  type BackendPermission,
  type BackendRole,
  type ModuleCode,
  type RoleDraft,
} from '../services/platformApi';
import { moduleLabels } from '../utils/roleRules';
import { rolesPath } from '../utils/adminPaths';
import { codeFromName, draftOf, draftProblems, emptyDraft, scopeChoices, scopeValue, whereLabel } from '../utils/roleAdmin';
import { messageOf, useAsync } from '../hooks/useAsync';
import PermissionChecklist from '../components/PermissionChecklist';
import AdminBackButton from '../components/AdminBackButton';
import BusyButton from '../../components/BusyButton';

// The permissions of one programme; null while they load.
function usePermissions(module: ModuleCode) {
  const [loaded, setLoaded] = useState<{ module: ModuleCode; list: BackendPermission[]; error: string } | null>(null);
  useEffect(() => {
    let cancelled = false;
    listPermissions(module)
      .then((list) => {
        if (!cancelled) setLoaded({ module, list, error: '' });
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoaded({ module, list: [], error: messageOf(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [module]);
  return loaded?.module === module ? loaded : null;
}

interface FormProps {
  role: BackendRole | null;
  // The programme a new role starts in.
  startModule: ModuleCode;
  roles: BackendRole[];
  onSaved: () => void;
}

function RoleForm({ role, startModule, roles, onSaved }: FormProps) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<RoleDraft>(() => (role ? draftOf(role) : emptyDraft(startModule)));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [confirmActive, setConfirmActive] = useState(false);
  const permissions = usePermissions(draft.module);

  const isNew = role === null;
  const holders = role?.activeUserCount ?? 0;
  const scopeLocked = !isNew && (role.isSystem === true || holders > 0);
  const others = roles.filter((item) => item.id !== role?.id);
  const problems = draftProblems(draft, others);
  const set = (changes: Partial<RoleDraft>) => setDraft((current) => ({ ...current, ...changes }));

  async function run(name: string, work: () => Promise<void>, notice: string) {
    setBusy(name);
    setError('');
    try {
      await work();
      onSaved();
      navigate(rolesPath(draft.module), { state: { notice } });
    } catch (err) {
      setError(messageOf(err));
      setBusy('');
    }
  }

  function save() {
    setTouched(true);
    if (problems.length > 0) return;
    void run(
      'save',
      async () => {
        if (role) await updateRole(role, draft);
        else await createRole(draft);
      },
      isNew ? `${draft.name.trim()} created.` : `${draft.name.trim()} saved.`,
    );
  }

  return (
    <section className="platform-user">
      <AdminBackButton fallback={rolesPath(draft.module)} />
      <div className="platform__title-row">
        <h2>{isNew ? 'New role' : role.name}</h2>
        {role && (
          <div>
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
          </div>
        )}
      </div>

      {error && <InlineNotification kind="error" lowContrast title="That didn't work" subtitle={error} onClose={() => setError('')} />}

      <div className="platform-card">
        <h3>Details</h3>
        <Stack gap={5}>
          <TextInput
            id="role-name"
            labelText="Name"
            placeholder="For example, Facility Head Nurse"
            value={draft.name}
            onChange={(event) => set({ name: event.target.value })}
            helperText={isNew && codeFromName(draft.name) ? `Code: ${codeFromName(draft.name)}` : role ? `Code: ${role.code}` : undefined}
          />
          <TextArea
            id="role-description"
            labelText="Description (optional)"
            rows={2}
            value={draft.description}
            onChange={(event) => set({ description: event.target.value })}
          />
          <div className="platform-role-form">
            <Select
              id="role-module"
              labelText="Programme"
              value={draft.module}
              disabled={!isNew}
              helperText={isNew ? undefined : "A role's programme can't change."}
              onChange={(event) => {
                const module = event.target.value as ModuleCode;
                setDraft((current) => ({ ...emptyDraft(module), name: current.name, description: current.description }));
              }}
            >
              {(Object.keys(moduleLabels) as ModuleCode[]).map((code) => (
                <SelectItem key={code} value={code} text={moduleLabels[code]} />
              ))}
            </Select>
            <Select
              id="role-scope"
              labelText="Where it applies"
              value={scopeValue(draft)}
              disabled={scopeLocked}
              helperText={
                role?.isSystem
                  ? "A built-in role's place can't change."
                  : holders > 0
                    ? `${holders} ${holders === 1 ? 'person holds' : 'people hold'} this role. Remove it from them to change this.`
                    : draft.scopeType === 'ROLE_ONLY'
                      ? 'Held without a place; only a few escalation permissions work this way.'
                      : undefined
              }
              onChange={(event) => {
                const choice = scopeChoices(draft.module).find((item) => item.value === event.target.value);
                if (choice) set({ scopeType: choice.scopeType, organizationLevel: choice.organizationLevel });
              }}
            >
              {scopeChoices(draft.module).map((choice) => (
                <SelectItem key={choice.value} value={choice.value} text={choice.label} />
              ))}
            </Select>
          </div>
        </Stack>
      </div>

      <div className="platform-card">
        <h3>Permissions</h3>
        {permissions === null && <InlineLoading description="Loading permissions..." />}
        {permissions?.error && <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load permissions" subtitle={permissions.error} />}
        {permissions && !permissions.error && (
          <PermissionChecklist permissions={permissions.list} chosen={draft.permissionIds} onChange={(permissionIds) => set({ permissionIds })} />
        )}
      </div>

      {touched && problems.length > 0 && (
        <InlineNotification kind="warning" lowContrast hideCloseButton title="Before saving" subtitle={problems.join(' ')} />
      )}

      <div className="platform-form__actions platform-form__actions--split">
        <div>
          {role && !role.isSystem && (
            <Button kind={role.isActive === false ? 'secondary' : 'danger--tertiary'} size="md" disabled={busy !== ''} onClick={() => setConfirmActive(true)}>
              {role.isActive === false ? 'Activate role' : 'Deactivate role'}
            </Button>
          )}
        </div>
        <div className="platform-form__actions">
          <Button kind="secondary" size="md" onClick={() => navigate(rolesPath(draft.module))}>
            Cancel
          </Button>
          <BusyButton busy={busy === 'save'} busyText="Saving..." size="md" disabled={busy !== '' || permissions === null} onClick={save}>
            {isNew ? 'Create role' : 'Save changes'}
          </BusyButton>
        </div>
      </div>

      {role && (
        <Modal
          open={confirmActive}
          danger={role.isActive !== false}
          modalHeading={role.isActive === false ? `Activate ${role.name}?` : `Deactivate ${role.name}?`}
          primaryButtonText={role.isActive === false ? 'Activate' : 'Deactivate'}
          secondaryButtonText="Cancel"
          onRequestClose={() => setConfirmActive(false)}
          onRequestSubmit={() => {
            setConfirmActive(false);
            const active = role.isActive === false;
            void run('active', () => setRoleActive(role, active), `${role.name} ${active ? 'activated' : 'deactivated'}.`);
          }}
        >
          <p>
            {role.isActive === false
              ? `It can be given to people again, and anyone who still holds it gets its permissions back.`
              : `It can't be given to anyone new. ${
                  holders > 0 ? `${holders} ${holders === 1 ? 'person holds' : 'people hold'} it and will lose its permissions until it is activated again.` : 'Nobody holds it now.'
                }`}
          </p>
          <p className="platform__muted">Applies {whereLabel(role).toLowerCase()}.</p>
        </Modal>
      )}
    </section>
  );
}

// Creates a role (/platform/roles/new) or edits one (/platform/roles/:id).
function RoleEditPage() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const asked = search.get('module');
  const startModule: ModuleCode = asked === 'PLATFORM' || asked === 'EMONC' ? asked : 'MPDSR';
  const { data: roles, loading, error, reload } = useAsync(listAllRoles, []);
  if (loading && roles.length === 0) return <SkeletonText paragraph lineCount={6} />;
  if (error && roles.length === 0) {
    return (
      <div>
        <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load roles" subtitle={error} />
        <Button kind="ghost" size="sm" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  const role = id ? (roles.find((item) => item.id === id) ?? null) : null;
  if (id && !role) {
    return (
      <div>
        <InlineNotification kind="warning" lowContrast hideCloseButton title="Role not found" subtitle="It may have been removed." />
        <AdminBackButton fallback="/platform/roles" />
      </div>
    );
  }
  return <RoleForm key={id ?? `new-${startModule}`} role={role} startModule={startModule} roles={roles} onSaved={reload} />;
}

export default RoleEditPage;
