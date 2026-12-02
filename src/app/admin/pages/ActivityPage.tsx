import { Button, DataTableSkeleton, InlineNotification, Table, TableBody, TableCell, TableContainer, TableHead, TableHeader, TableRow } from '@carbon/react';
import { listAllRoles, listAuditLogs, listUsers } from '../services/platformApi';
import { describeLog, type ActivityLine } from '../utils/overview';
import { useAsync } from '../hooks/useAsync';

async function load(): Promise<ActivityLine[]> {
  const [logs, users, roles] = await Promise.all([listAuditLogs(200), listUsers(), listAllRoles()]);
  return logs.map((log) => describeLog(log, users, roles));
}

// Every change to roles, their permissions and who holds them, newest first.
function ActivityPage() {
  const { data: lines, loading, error, reload } = useAsync(load, []);
  return (
    <section>
      <div className="platform__title-row">
        <div>
          <h2>Activity log</h2>
          <p className="platform__hint">Every change to roles, their permissions and who holds them. The latest 200.</p>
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
    </section>
  );
}

export default ActivityPage;
