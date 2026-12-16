import { Link } from 'react-router';
import { Button, InlineNotification, SkeletonText } from '@carbon/react';
import { Add, ArrowRight, Email, UserFollow, WarningAlt } from '@carbon/icons-react';
import {
  listAllRoles,
  listAuditLogs,
  listOrgAssignments,
  listRoleAssignments,
  listUsers,
  type AuditLog,
  type BackendRole,
  type BackendUser,
} from '../services/platformApi';
import {
  accountsByStatus,
  addedPerMonth,
  attentionAction,
  buildOverview,
  describeLog,
  greetingFor,
  initialsOf,
  type Attention,
  type Overview,
} from '../utils/overview';
import { AddedChart, StatusChart } from '../components/OverviewCharts';
import { usersPath } from '../utils/adminPaths';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../../auth/hooks/useAuth';
import { hasPlatformPermission } from '../../auth/utils/programmeAccess';

interface Loaded {
  overview: Overview | null;
  users: BackendUser[];
  roles: BackendRole[];
  // Null when the activity log can't be read; the rest of the page still shows.
  logs: AuditLog[] | null;
}

async function load(canSeeLogs: boolean): Promise<Loaded> {
  const [users, roles, roleAssignments, orgs, logs] = await Promise.all([
    listUsers(),
    listAllRoles(),
    listRoleAssignments(),
    listOrgAssignments(),
    canSeeLogs ? listAuditLogs(5).catch(() => null) : Promise.resolve(null),
  ]);
  return { overview: buildOverview({ users, roles, roleAssignments, orgs }), users, roles, logs };
}

// The short badge shown beside each programme's name.
const programmeBadge: Record<string, string> = { MPDSR: 'MP', EMONC: 'EM' };

function attentionIcon(item: Attention) {
  if (item.key === 'stale-invitations') return Email;
  if (item.key === 'no-role') return UserFollow;
  return WarningAlt;
}

// Everything on the platform at a glance: the figures, two charts, who holds which role,
// what needs attention and the recent changes.
function OverviewPage() {
  const { state } = useAuth();
  const me = state.status === 'signedIn' ? state.user : null;
  // Recent activity shows only to someone allowed to read the activity log.
  const canSeeLogs = hasPlatformPermission(me, 'platform.audit_logs.read');
  const { data, loading, error, reload } = useAsync(() => load(canSeeLogs), { overview: null, users: [], roles: [], logs: null });
  const overview = data.overview;

  if (loading && !overview) return <SkeletonText paragraph lineCount={8} />;
  if (error && !overview) {
    return (
      <div>
        <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load the overview" subtitle={error} />
        <Button kind="ghost" size="sm" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (!overview) return null;

  const needs = overview.attention.length;

  return (
    <section className="admin-overview">
      <header className="overview-hero" aria-labelledby="overview-title">
        <div className="overview-hero__top">
          <div>
            <h1 id="overview-title" className="overview-hero__title">
              {greetingFor(new Date())}
              {me?.firstName ? `, ${me.firstName} ${me.lastName}`.trimEnd() : ''}
            </h1>
            <p className="overview-hero__lead">
              {needs === 0
                ? 'Nothing needs you today. Everyone is set up and working.'
                : `${needs} ${needs === 1 ? 'thing needs' : 'things need'} you today. Everyone else is set up and working.`}
            </p>
          </div>
          <Link to="/platform/users/new" className="overview-hero__add">
            <Add size={20} aria-hidden="true" /> Add a person
          </Link>
        </div>
        <div className="overview-hero__figures">
          {overview.figures.map((figure) => (
            <div key={figure.label} className="overview-figure">
              <span className="overview-figure__label">{figure.label}</span>
              <strong className="overview-figure__value">{figure.value}</strong>
              <span className="overview-figure__note">{figure.note}</span>
            </div>
          ))}
        </div>
      </header>

      <div className="overview-grid overview-grid--halves">
        <StatusChart points={accountsByStatus(data.users)} />
        <AddedChart points={addedPerMonth(data.users)} />
      </div>

      <div className="overview-grid overview-grid--wide-left">
        <section className="overview-panel" aria-labelledby="roles-title">
          <h2 id="roles-title">Who holds which role</h2>
          {overview.programmes.map((programme) => {
            const held = programme.bars.filter((bar) => bar.count > 0);
            const empty = programme.bars.filter((bar) => bar.count === 0).map((bar) => bar.name);
            return (
              <section
                key={programme.module}
                className={`overview-programme overview-programme--${programme.module.toLowerCase()}`}
                aria-label={programme.name}
              >
                <div className="overview-programme__head">
                  <span className="overview-programme__badge" aria-hidden="true">
                    {programmeBadge[programme.module] ?? programme.name.slice(0, 2)}
                  </span>
                  <div className="overview-programme__name">
                    <h3>{programme.name}</h3>
                    <span>
                      {programme.people} people · {programme.roles} roles · {programme.places} places
                    </span>
                  </div>
                  <Link to={usersPath(programme.module)} className="overview-programme__manage">
                    Manage users <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
                {held.length > 0 && (
                  <ul className="overview-bars">
                    {held.map((bar) => (
                      <li key={bar.roleId}>
                        <Link to={`/platform/roles/${bar.roleId}`}>{bar.name}</Link>
                        <span className="overview-bars__track" aria-hidden="true">
                          <span className="overview-bars__fill" style={{ width: `${bar.share}%` }} />
                        </span>
                        <span className="overview-bars__count">{bar.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {empty.length > 0 && (
                  <p className="overview-programme__empty">
                    {held.length === 0
                      ? `No one has an ${programme.name} role yet. Roles ready to give: ${empty.join(', ')}.`
                      : `${empty.length} more ${empty.length === 1 ? 'role has' : 'roles have'} nobody yet: ${empty.join(', ')}.`}
                  </p>
                )}
              </section>
            );
          })}
        </section>

        <section className="overview-panel" aria-labelledby="attention-title">
          <h2 id="attention-title">Needs your attention</h2>
          {needs === 0 ? (
            <p className="platform__muted">Nothing needs attention.</p>
          ) : (
            <ul className="overview-attention">
              {overview.attention.map((item) => {
                const Icon = attentionIcon(item);
                return (
                  <li key={item.key} className={`overview-attention__item overview-attention__item--${item.level}`}>
                    <span className="overview-attention__icon" aria-hidden="true">
                      <Icon size={20} />
                    </span>
                    <div className="overview-attention__text">
                      <strong>{item.text}</strong>
                      <span>{item.detail}</span>
                    </div>
                    <Link to={item.link} className="overview-attention__action">
                      {attentionAction(item)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {canSeeLogs && (
        <section className="overview-panel" aria-labelledby="activity-title">
          <div className="overview-panel__head">
            <h2 id="activity-title">Recent activity</h2>
            {data.logs !== null && (
              <Link to="/platform/activity" className="overview-programme__manage">
                See all <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
          </div>
          {data.logs === null && <p className="platform__muted">The activity log isn't available on this server yet.</p>}
          {data.logs?.length === 0 && <p className="platform__muted">No changes to roles yet.</p>}
          {data.logs && data.logs.length > 0 && (
            <ul className="overview-activity">
              {data.logs.map((log) => {
                const line = describeLog(log, data.users, data.roles);
                return (
                  <li key={line.id}>
                    <span className="overview-activity__who" aria-hidden="true">
                      {initialsOf(line.who)}
                    </span>
                    <div>
                      <span className="overview-activity__text">{line.text}</span>
                      <span className="overview-activity__meta">
                        {line.who} · {line.when}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </section>
  );
}

export default OverviewPage;
