import { InlineLoading, InlineNotification } from '@carbon/react';
import { listChangesOf, type RecordChange } from '../services/facilityApi';
import { useKeyedAsync } from '../hooks/useKeyedAsync';

function when(iso: string) {
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

function who(change: RecordChange) {
  return change.actor ? `${change.actor.firstName} ${change.actor.lastName}`.trim() : 'The system';
}

// The latest changes to one record, from the backend's audit log: who, when and what.
function ChangeHistory({ entityType, entityId }: { entityType: string; entityId: string }) {
  const { data, loading, firstLoad, error } = useKeyedAsync(`${entityType}:${entityId}`, () => listChangesOf(entityType, entityId), []);

  if (loading && firstLoad) return <InlineLoading description="Loading history..." />;
  if (error) return <InlineNotification kind="error" lowContrast hideCloseButton title="Couldn't load the history" subtitle={error} />;
  if (data.length === 0) return <p className="platform__muted">No changes recorded yet.</p>;

  return (
    <ul className="change-history">
      {data.map((change) => (
        <li key={change.id}>
          <span className="change-history__what">{change.description || change.action}</span>
          <span className="change-history__meta">
            {who(change)} · {when(change.createdAt)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default ChangeHistory;
