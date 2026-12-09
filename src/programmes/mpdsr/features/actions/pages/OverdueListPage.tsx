import { DataTableSkeleton } from '@carbon/react';
import { useCurrentUser } from '../../../context/currentUserContext';
import { recommendationsInScope } from '../../../auth/scope';
import { useApiData } from '../../../hooks/useApiData';
import ApiErrorNotice from '../../../components/shared/ApiErrorNotice';
import { getIssues, getStoredRecommendations, toTableRow } from '../../issues/services/issueService';
import type { StoredIssue, StoredRecommendation } from '../../issues/services/issueService';
import RecommendationsTable from '../../overview/components/RecommendationsTable';
import CoordinatorOverdue from '../components/overdue/CoordinatorOverdue';
import { can } from '../../../auth/permissions';
import { WITHOUT_PLACE_ID } from '../../../auth/backendIdentity';

function OverdueListPage() {
  const { currentUser, placeChoice } = useCurrentUser();
  // A PCN Coordinator works from escalations, without a place.
  if (placeChoice.chosen?.organizationAssignmentId === WITHOUT_PLACE_ID) {
    return (
      <div className="page">
        <div className="page-header">
          <h1>Overdue and reassign</h1>
        </div>
        <p className="form-note">
          Work that went overdue, wasn't accepted in time or was declined comes here. Claim it, then reassign it to a new
          person with a new due date.
        </p>
        <CoordinatorOverdue canClaim={can(currentUser, 'escalation.claim')} />
      </div>
    );
  }
  return <PlaceOverdueList />;
}

function PlaceOverdueList() {
  const { currentUser, scope } = useCurrentUser();
  const issuesData = useApiData<StoredIssue[]>(getIssues, []);
  const recommendationsData = useApiData<StoredRecommendation[]>(getStoredRecommendations, []);

  const overdue = recommendationsInScope(recommendationsData.data, issuesData.data, scope, currentUser)
    .filter((recommendation) => recommendation.status === 'Overdue')
    .map(toTableRow);

  return (
    <div className="page">
      <div className="page-header">
        <h1>Overdue and reassign</h1>
      </div>

      {(issuesData.failed || recommendationsData.failed) && (
        <ApiErrorNotice error={issuesData.error ?? recommendationsData.error} />
      )}

      <p className="form-note">
        A recommendation becomes Overdue when its due date passes before it is done. Open one to
        reassign it to a new person with a new due date.
      </p>

      {issuesData.loading || recommendationsData.loading ? (
        <DataTableSkeleton columnCount={5} rowCount={3} showToolbar={false} />
      ) : overdue.length === 0 ? (
        <p className="empty-note">No overdue recommendations in your places.</p>
      ) : (
        <RecommendationsTable recommendations={overdue} description="Overdue recommendations in your places" />
      )}
    </div>
  );
}

export default OverdueListPage;
