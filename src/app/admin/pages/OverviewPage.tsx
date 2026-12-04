import { Link } from 'react-router';
import { Button, InlineNotification, SkeletonText } from '@carbon/react';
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
import { buildOverview, describeLog, type Overview } from '../utils/overview';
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

// Everything on the platform at a glance: people, programmes, what needs attention, recent changes.
function OverviewPage() {
  const { state } = useAuth();
  // Recent activity shows only to someone allowed to read the activity log.
  const canSeeLogs = hasPlatformPermission(state.status === 'signedIn' ? state.user : null, 'platform.audit_logs.read');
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

  return (
    <section className="admin-overview">
      <div className="platform__title-row">
        <div>
          <h2>Overview</h2>
          <p className="platform__hint">Everything on the platform, across MPDSR and EmONC.</p>
        </div>
      </div>

      <div className="admin-figures">
        {overview.figures.map((figure) => (
          <div key={figure.label} className="admin-figure">
            <span className="admin-figure__label">{figure.label}</span>
            <strong className="admin-figure__value">{figure.value}</strong>
            <span className="admin-figure__note">{figure.note}</span>
          </div>
        ))}
      </div>

      <div className="admin-cards">
        {overview.programmes.map((programme) => (
          <section key={programme.module} className="admin-card" aria-label={programme.name}>
            <div className="admin-card__head">
              <h3>{programme.name}</h3>
              <Link className="admin-card__link" to={usersPath(programme.module)}>
                Manage users
              </Link>
            </div>
            <div className="admin-card__stats">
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
            <p className="platform__muted">People per role</p>
            <ul className="admin-bars">
              {programme.bars.map((bar) => (
                <li key={bar.roleId}>
                  <Link to={`/platform/roles/${bar.roleId}`}>{bar.name}</Link>
                  <span className="admin-bars__track" aria-hidden="true">
                    <span className="admin-bars__fill" style={{ width: `${bar.share}%` }} />
                  </span>
                  <span className="admin-bars__count">{bar.count}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="admin-cards">
        <section className="admin-card" aria-label="Needs attention">
          <h3>Needs attention</h3>
          {overview.attention.length === 0 ? (
            <p className="platform__muted">Nothing needs attention.</p>
          ) : (
            <ul className="admin-list">
              {overview.attention.map((item) => (
                <li key={item.key}>
                  <span className={`admin-dot admin-dot--${item.level}`} aria-hidden="true" />
                  <div>
                    <Link to={item.link}>{item.text}</Link>
                    <span className="admin-list__detail">{item.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        {canSeeLogs && (
          <section className="admin-card" aria-label="Recent admin activity">
            <div className="admin-card__head">
              <h3>Recent admin activity</h3>
              {data.logs !== null && (
                <Link className="admin-card__link" to="/platform/activity">
                  See all
                </Link>
              )}
            </div>
            {data.logs === null && <p className="platform__muted">The activity log isn't available on this server yet.</p>}
            {data.logs?.length === 0 && <p className="platform__muted">No changes to roles yet.</p>}
            {data.logs && data.logs.length > 0 && (
              <ul className="admin-list">
                {data.logs.map((log) => {
                  const line = describeLog(log, data.users, data.roles);
                  return (
                    <li key={line.id}>
                      <div>
                        {line.text}
                        <span className="admin-list__detail">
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
