import type { User } from '../../issues/types/issue.types';
import type { StoredRecommendation } from '../../issues/services/issueService';
import { can } from '../../../auth/permissions';

export type RecommendationAction = 'accept' | 'move' | 'markDone' | 'approve' | 'reassign' | 'edit' | 'cancel';

export function whyBlocked(
  action: RecommendationAction,
  recommendation: StoredRecommendation,
  user: User | null
): string {
  const { status } = recommendation;
  const isHolder = user !== null && recommendation.responsiblePersonId === user.id;

  switch (action) {
    case 'accept':
      if (status !== 'Pending acceptance') return 'Only a recommendation waiting for acceptance can be accepted or moved.';
      if (!isHolder || !can(user, 'recommendation.accept')) return 'Only the person it is assigned to can accept or move it.';
      return '';
    case 'move': {
      // The holder can move work that is waiting for acceptance or in progress.
      const assignment = recommendation.backend?.assignmentStatus;
      if (assignment !== 'PENDING_ACCEPTANCE' && assignment !== 'ACTIVE') {
        return 'Only work waiting for acceptance or in progress can be escalated or de-escalated.';
      }
      if (recommendation.backend?.pendingSubmissionId) return 'It is marked done and waiting for the chair, so it cannot be moved now.';
      if (!isHolder) return 'Only the person it is assigned to can escalate or de-escalate it.';
      return '';
    }
    case 'markDone':
      if (status !== 'Open' && status !== 'In progress' && status !== 'Overdue') return 'Only open or in-progress work can be marked as done.';
      // Only accepted work (not declined or with the PCN coordinator) can be done.
      if (recommendation.backend?.assignmentStatus !== 'ACTIVE') return 'Only accepted work in progress can be marked as done.';
      if (!isHolder || !can(user, 'recommendation.markDone')) return 'Only the person it is assigned to can mark it as done.';
      return '';
    case 'approve':
      if (status !== 'Pending approval') return 'Only work marked as done can be approved or rejected.';
      if (!can(user, 'recommendation.approve')) return 'Only the facility MPDSR chair can approve or reject.';
      return '';
    case 'reassign':
      if (status !== 'Overdue') return 'Only an overdue recommendation can be reassigned.';
      if (!can(user, 'recommendation.reassign')) return 'Only the PCN coordinator can reassign.';
      return '';
    case 'edit':
      return 'Editing a recommendation is not available yet.';
    case 'cancel':
      return 'Recommendations cannot be cancelled.';
  }
}
