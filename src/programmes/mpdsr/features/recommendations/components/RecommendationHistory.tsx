import '../recommendations.scss';
import { useCurrentUser } from '../../../context/currentUserContext';
import type { StoredRecommendation } from '../../issues/services/issueService';
import { formatDateTime } from '../../../utils/dates';
import { SYSTEM_USER_ID } from '../services/recommendationService';
import type { RecommendationEvent, RecommendationEventAction } from '../services/recommendationService';

const actionLabels: Record<RecommendationEventAction, string> = {
  accepted: 'Accepted',
  escalated: 'Escalated',
  'de-escalated': 'De-escalated',
  'marked-done': 'Marked as done',
  approved: 'Approved and closed',
  rejected: 'Rejected and reopened',
  'marked-overdue': 'Marked overdue',
  reassigned: 'Reassigned',
  'auto-escalated': 'Auto-escalated to the PCN coordinator',
  edited: 'Edited',
  cancelled: 'Cancelled',
  released: 'Sent out after the case review',
  declined: 'Declined',
};

interface RecommendationHistoryProps {
  recommendation: StoredRecommendation;
  events: RecommendationEvent[];
  showLogged?: boolean;
  emptyText?: string;
}

function RecommendationHistory({ recommendation, events, showLogged = true, emptyText }: RecommendationHistoryProps) {
  const { users } = useCurrentUser();
  const nameOf = (id: string) =>
    id === SYSTEM_USER_ID ? 'System' : users.find((user) => user.id === id)?.fullName ?? 'Unknown user';

  if (!showLogged && events.length === 0) {
    return <p className="empty-note">{emptyText}</p>;
  }

  return (
    <ul className="recommendation-history">
      {showLogged && (
        <li>
          <span className="recommendation-history__date">{recommendation.dateLogged}</span>
          Logged with issue {recommendation.issueCode}.
        </li>
      )}
      {events.map((event) => (
        <li key={event.id}>
          <span className="recommendation-history__date">
            {formatDateTime(event.at)} · {event.byName || nameOf(event.byUserId)}
          </span>
          {actionLabels[event.action]} ({event.fromStatus} → {event.toStatus})
          {event.note && <span className="recommendation-history__note">{event.note}</span>}
        </li>
      ))}
    </ul>
  );
}

export default RecommendationHistory;
