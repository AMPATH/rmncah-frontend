import type { AuditLog, BackendRole, BackendUser, ModuleCode, OrgAssignment, RoleAssignment } from '../services/platformApi';
import { fullName, heldRoles, moduleLabels, type HeldRole } from './roleRules';
import { permissionIdsOf } from './roleAdmin';

const DAY = 24 * 60 * 60 * 1000;

export interface Figure {
  label: string;
  value: number;
  note: string;
}

export interface RoleBar {
  roleId: string;
  name: string;
  count: number;
  share: number; // 0-100, against the most held role of the programme
}

export interface ProgrammeSummary {
  module: ModuleCode;
  name: string;
  people: number;
  roles: number;
  places: number;
  bars: RoleBar[];
}

export interface Attention {
  key: string;
  text: string;
  detail: string;
  link: string;
  level: 'high' | 'medium' | 'low';
}

export interface Overview {
  figures: Figure[];
  programmes: ProgrammeSummary[];
  attention: Attention[];
}

interface Input {
  users: BackendUser[];
  roles: BackendRole[];
  roleAssignments: RoleAssignment[];
  orgs: OrgAssignment[];
  today?: Date;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

// Everything the Overview page shows, worked out from users, roles and who holds them.
export function buildOverview({ users, roles, roleAssignments, orgs, today = new Date() }: Input): Overview {
  const live = users.filter((user) => user.status !== 'DEACTIVATED');
  const heldBy = new Map<string, HeldRole[]>(
    users.map((user) => [
      user.id,
      heldRoles(
        roleAssignments.filter((assignment) => assignment.userId === user.id),
        roles,
        orgs,
        today,
      ),
    ]),
  );
  const held = (user: BackendUser) => heldBy.get(user.id) ?? [];
  const holds = (user: BackendUser, module: ModuleCode) => held(user).some((item) => item.role.module === module);

  const pending = users.filter((user) => user.status === 'PENDING');
  const stale = pending.filter((user) => today.getTime() - new Date(user.createdAt).getTime() > DAY);
  const activeRoles = roles.filter((role) => role.isActive !== false);
  const custom = activeRoles.filter((role) => role.isSystem === false);
  const both = live.filter((user) => holds(user, 'MPDSR') && holds(user, 'EMONC'));

  const figures: Figure[] = [
    { label: 'People on the platform', value: live.length, note: `${users.filter((user) => user.status === 'ACTIVE').length} active` },
    {
      label: 'Invitations waiting',
      value: pending.length,
      note: stale.length ? `${stale.length} older than a day` : 'None older than a day',
    },
    { label: 'Active roles', value: activeRoles.length, note: custom.length ? `${custom.length} made by an admin` : 'All built-in' },
    { label: 'In both programmes', value: both.length, note: 'A role in MPDSR and EmONC' },
  ];

  const programmes = (['MPDSR', 'EMONC'] as const).map((module): ProgrammeSummary => {
    const people = live.filter((user) => holds(user, module));
    const places = new Set(
      people.flatMap((user) => held(user).filter((item) => item.role.module === module && item.place).map((item) => item.place)),
    );
    const counts = activeRoles
      .filter((role) => role.module === module)
      .map((role) => ({
        roleId: role.id,
        name: role.name,
        count: live.filter((user) => held(user).some((item) => item.role.id === role.id)).length,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    const most = Math.max(1, ...counts.map((item) => item.count));
    return {
      module,
      name: moduleLabels[module],
      people: people.length,
      roles: counts.length,
      places: places.size,
      bars: counts.map((item) => ({ ...item, share: Math.round((item.count / most) * 100) })),
    };
  });

  const attention: Attention[] = [];
  if (stale.length) {
    attention.push({
      key: 'stale-invitations',
      level: 'high',
      text: `${plural(stale.length, 'invitation has', 'invitations have')} waited more than a day`,
      detail: `${stale.slice(0, 2).map(fullName).join(', ')}${stale.length > 2 ? ` and ${stale.length - 2} more` : ''}. Resend from their page.`,
      link: '/platform/users',
    });
  }
  const roleless = live.filter((user) => held(user).length === 0);
  if (roleless.length) {
    attention.push({
      key: 'no-role',
      level: 'low',
      text: `${plural(roleless.length, 'person has', 'people have')} no role yet`,
      detail: 'They can sign in but open no programme.',
      link: '/platform/users',
    });
  }
  for (const role of activeRoles) {
    if (role.permissions && permissionIdsOf(role).length === 0) {
      attention.push({
        key: `empty-${role.id}`,
        level: 'medium',
        text: `${role.name} has no permissions`,
        detail: `${moduleLabels[role.module]} · people given it can't do anything.`,
        link: `/platform/roles/${role.id}`,
      });
    }
  }
  for (const role of roles) {
    if (role.isActive === false && (role.activeUserCount ?? 0) > 0) {
      attention.push({
        key: `inactive-${role.id}`,
        level: 'medium',
        text: `${plural(role.activeUserCount ?? 0, 'person still holds', 'people still hold')} the inactive role ${role.name}`,
        detail: `${moduleLabels[role.module]} · it gives them nothing until it's activated or removed.`,
        link: `/platform/roles/${role.id}`,
      });
    }
  }
  for (const role of custom) {
    if ((role.activeUserCount ?? 0) === 0) {
      attention.push({
        key: `unused-${role.id}`,
        level: 'low',
        text: `${role.name} isn't given to anyone yet`,
        detail: `${moduleLabels[role.module]} · give it to people on their user page.`,
        link: `/platform/roles/${role.id}`,
      });
    }
  }
  const order = { high: 0, medium: 1, low: 2 };
  attention.sort((a, b) => order[a.level] - order[b.level]);

  return { figures, programmes, attention: attention.slice(0, 6) };
}

export interface ActivityLine {
  id: string;
  when: string;
  who: string;
  text: string;
  programme: string;
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const count = (value: unknown) => (Array.isArray(value) ? value.length : 0);

export function whenLabel(iso: string) {
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

// One audit entry in words: "Gave Test Reporter 01 the role Facility Reporter".
export function describeLog(log: AuditLog, users: BackendUser[], roles: BackendRole[]): ActivityLine {
  const details = log.details ?? {};
  const roleId = log.entityType === 'ROLE' ? log.entityId : text(details.roleId);
  const role = roles.find((item) => item.id === roleId);
  const roleName = role?.name ?? (text(details.name) || text(details.roleCode) || 'a role');
  const person = users.find((user) => user.id === text(details.userId));
  const personName = person ? fullName(person) : 'someone';
  const added = count(details.granted);
  const removed = count(details.revoked);

  const sentences: Record<string, string> = {
    ROLE_CREATED: `Created the role ${roleName} with ${plural(count(details.permissionIds), 'permission', 'permissions')}`,
    ROLE_UPDATED: `Changed the details of ${roleName}`,
    ROLE_ACTIVATED: `Activated the role ${roleName}`,
    ROLE_DEACTIVATED: `Deactivated the role ${roleName}`,
    PERMISSIONS_REPLACED: `Changed the permissions of ${roleName} (${added} added, ${removed} removed)`,
    PERMISSIONS_GRANTED: `Added ${plural(count(details.permissionIds), 'permission', 'permissions')} to ${roleName}`,
    PERMISSIONS_REVOKED: `Removed a permission from ${roleName}`,
    ROLE_ASSIGNED: `Gave ${personName} the role ${roleName}`,
    ROLE_REVOKED: `Removed the role ${roleName} from ${personName}`,
    USER_PERMISSION_GRANTED: `Gave ${personName} an individual permission`,
    USER_PERMISSION_REVOKED: `Revoked an individual permission from ${personName}`,
  };
  const module = role?.module ?? (text(details.module) as ModuleCode | '');
  return {
    id: log.id,
    when: whenLabel(log.createdAt),
    who: log.actor ? `${log.actor.firstName} ${log.actor.lastName}`.trim() : 'System',
    text: sentences[log.action] ?? log.action.toLowerCase().replace(/_/g, ' '),
    programme: moduleLabels[module || programmeOfLog(log, details)],
  };
}

// The programme of an entry that names no role: from the part of the system that wrote it, or
// the permission it is about. Sign-ins, users, invitations and roles in general are the platform.
function programmeOfLog(log: AuditLog, details: Record<string, unknown>): ModuleCode {
  const written = (log.module ?? '').toUpperCase();
  if (written === 'MPDSR' || written === 'EMONC') return written;
  const code = text(details.permissionCode);
  if (code.startsWith('mpdsr.')) return 'MPDSR';
  if (code.startsWith('emonc.')) return 'EMONC';
  return 'PLATFORM';
}

// "Good morning" until noon, "Good afternoon" until 5 pm, then "Good evening".
export function greetingFor(now: Date) {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

// Up to two letters for a name's circle: "Test Admin" → "TA".
export function initialsOf(name: string) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() ?? '');
  return (letters.length > 1 ? letters[0] + letters[letters.length - 1] : letters[0] ?? '?').slice(0, 2);
}

// The button on each "Needs your attention" card.
export function attentionAction(item: Attention) {
  if (item.key === 'stale-invitations') return 'Resend';
  if (item.key === 'no-role') return 'Give roles';
  if (item.key.startsWith('empty-')) return 'Add permissions';
  if (item.key.startsWith('unused-')) return 'Give it';
  return 'Open';
}

export interface ChartPoint {
  group: string;
  key?: string;
  value: number;
}

const statusNames: [BackendUser['status'], string][] = [
  ['ACTIVE', 'Active'],
  ['PENDING', 'Invitation waiting'],
  ['INACTIVE', 'Inactive'],
  ['DEACTIVATED', 'Deactivated'],
];

export const statusColours: Record<string, string> = {
  Active: '#198038',
  'Invitation waiting': '#b35900',
  Inactive: '#a8a8a8',
  Deactivated: '#6f6f6f',
};

// How many accounts are at each status, for the pie. Statuses with nobody are left out.
export function accountsByStatus(users: BackendUser[]): ChartPoint[] {
  return statusNames
    .map(([status, group]) => ({ group, value: users.filter((user) => user.status === status).length }))
    .filter((point) => point.value > 0);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// How many people were added in each of the last few months, oldest first.
export function addedPerMonth(users: BackendUser[], today = new Date(), months = 6): ChartPoint[] {
  return Array.from({ length: months }, (_, index) => {
    const month = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (months - 1 - index), 1));
    const key = month.toISOString().slice(0, 7);
    return {
      group: 'People added',
      key: MONTHS[month.getUTCMonth()],
      value: users.filter((user) => (user.createdAt ?? '').startsWith(key)).length,
    };
  });
}
