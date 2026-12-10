import { useEffect, useState } from 'react';
import { Button, DataTableSkeleton, InlineNotification, Table, TableBody, TableCell, TableContainer, TableHead, TableHeader, TableRow } from '@carbon/react';
import { listAllRoles, listAuditPage, listUsers, type AuditLog, type BackendRole, type BackendUser } from '../services/platformApi';
import { describeLog } from '../utils/overview';
import { messageOf, useAsync } from '../hooks/useAsync';
import { useAuth } from '../../auth/hooks/useAuth';
import { hasPlatformPermission } from '../../auth/utils/programmeAccess';
import PageNav from '../../components/PageNav';

// Entries on each page of the log.
const PAGE_SIZE = 20;

async function loadNames(allowed: boolean): Promise<{ users: BackendUser[]; roles: BackendRole[] }> {
  if (!allowed) return { users: [], roles: [] };
  const [users, roles] = await Promise.all([listUsers(), listAllRoles()]);
  return { users, roles };
}

// Everything that changed on the platform and in the programmes, newest first, a page at a time.
function ActivityPage() {
  const { state } = useAuth();
  const allowed = hasPlatformPermission(state.status === 'signedIn' ? state.user : null, 'platform.audit_logs.read');
  const names = useAsync(() => loadNames(allowed), { users: [], roles: [] });
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; logs: AuditLog[]; total: number; error: string }>({
    key: '',
    logs: [],
    total: 0,
    error: '',
  });
  const key = `${page}:${attempt}`;

  useEffect(() => {
    if (!allowed) return;
    let current = true;
    listAuditPage(page, PAGE_SIZE)
      .then(({ items, total }) => {
        if (current) setLoaded({ key, logs: items, total, error: '' });
      })
      .catch((err: unknown) => {
        if (current) setLoaded({ key, logs: [], total: 0, error: messageOf(err) });
      });
    return () => {
      current = false;
    };
  }, [allowed, page, key]);

  const loading = names.loading || loaded.key !== key;
  const error = names.error || loaded.error;
  const lines = loaded.logs.map((log) => describeLog(log, names.data.users, names.data.roles));
  const pageCount = Math.max(1, Math.ceil(loaded.total / PAGE_SIZE));
  const reload = () => {
    names.reload();
    setAttempt((value) => value + 1);
  };

  if (!allowed) {
    return (
      <section>
        <h2>Activity log</h2>
        <InlineNotification
          kind="info"
          lowContrast
          hideCloseButton
          title="Not part of your role"
          subtitle="Your role doesn't include the activity log. A system administrator can add it in Roles."
        />
      </section>
    );
  }
  return (
    <section>
      <div className="platform__title-row">
        <div>
          <h2>Activity log</h2>
          <p className="platform__hint">Every change on the platform and in the programmes, newest first.</p>
        </div>
      </div>
      {error && (
        <div>
          <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load the activity log" subtitle={error} />
          <Button kind="ghost" size="sm" onClick={reload}>
            Try again
          </Button>
        </div>
      )}
      {loading ? (
        <DataTableSkeleton columnCount={4} rowCount={6} showHeader={false} showToolbar={false} />
      ) : (
        <TableContainer>
          <Table aria-label="Activity log">
            <TableHead>
              <TableRow>
                <TableHeader>When</TableHeader>
                <TableHeader>Who</TableHeader>
                <TableHeader>What changed</TableHeader>
                <TableHeader>Programme</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {lines.length === 0 && !error && (
                <TableRow>
                  <TableCell colSpan={4}>No changes yet.</TableCell>
                </TableRow>
              )}
              {lines.map((line) => (
                <TableRow key={line.id}>
                  <TableCell className="platform__nowrap">{line.when}</TableCell>
                  <TableCell>{line.who}</TableCell>
                  <TableCell>{line.text}</TableCell>
                  <TableCell>{line.programme}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {!loading && <PageNav page={page} pageCount={pageCount} onChange={setPage} />}
    </section>
  );
}

export default ActivityPage;
