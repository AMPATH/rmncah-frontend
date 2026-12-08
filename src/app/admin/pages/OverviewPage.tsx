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
import { attentionAction, buildOverview, describeLog, greetingFor, initialsOf, type Attention, type Overview } from '../utils/overview';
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

// Each programme's colour and one line about what it is.
const programmeLook: Record<string, { badge: string; tagline: string }> = {
  MPDSR: { badge: 'MP', tagline: 'Death surveillance and response' },
  EMONC: { badge: 'EM', tagline: 'Mentorship and training' },
};

function attentionIcon(item: Attention) {
  if (item.key === 'stale-invitations') return Email;
  if (item.key === 'no-role') return UserFollow;
  return WarningAlt;
}

// Everything on the platform at a glance: people, programmes, what needs attention, recent changes.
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
      <section className="overview-hero" aria-labelledby="overview-title">
        <div className="overview-hero__top">
          <div>
            <p className="overview-hero__eyebrow">Platform overview</p>
            <h2 id="overview-title" className="overview-hero__title">
              {greetingFor(new Date())}
              {me?.firstName ? `, ${me.firstName} ${me.lastName}`.trimEnd() : ''}
            </h2>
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
      </section>

      <div className="overview-grid">
        {overview.programmes.map((programme) => {
          const look = programmeLook[programme.module] ?? { badge: programme.name.slice(0, 2), tagline: '' };
          const held = programme.bars.filter((bar) => bar.count > 0);
          const empty = programme.bars.filter((bar) => bar.count === 0).map((bar) => bar.name);
          return (
            <section key={programme.module} className={`overview-programme overview-programme--${programme.module.toLowerCase()}`} aria-label={programme.name}>
              <div className="overview-programme__head">
                <span className="overview-programme__badge" aria-hidden="true">
                  {look.badge}
                </span>
                <div className="overview-programme__name">
                  <h3>{programme.name}</h3>
                  {look.tagline && <span>{look.tagline}</span>}
                </div>
                <Link to={usersPath(programme.module)} className="overview-programme__manage">
                  Manage users <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
              <div className="overview-programme__stats">
                <div>
                  <strong>{programme.people}</strong>
                  <span>people</span>
                </div>
                <div>
                  <strong>{programme.roles}</strong>
                  <span>roles</span>
                </div>
                <div>
                  <strong>{programme.places}</strong>
                  <span>places</span>
                </div>
              </div>
              <p className="overview-section-label">Who holds which role</p>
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
      </div>

      <div className="overview-grid">
        <section className="overview-panel" aria-labelledby="attention-title">
          <h3 id="attention-title">Needs your attention</h3>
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

        {canSeeLogs && (
          <section className="overview-panel" aria-labelledby="activity-title">
            <div className="overview-panel__head">
              <h3 id="activity-title">Recent activity</h3>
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
      </div>
    </section>
  );
}

export default OverviewPage;
