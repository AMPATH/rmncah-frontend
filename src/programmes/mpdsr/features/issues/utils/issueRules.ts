import type { User } from '../types/issue.types';
import type { StoredIssue } from '../services/issueService';
import { isReviewed } from './caseReview';

// Only the person who logged a case can edit it, and only until the facility MPDSR chair has
// reviewed it. Cases cannot be cancelled from here.
export function whyIssueBlocked(action: 'edit' | 'cancel', issue: StoredIssue, user: User | null): string {
  if (issue.cancelled) {
    return 'This issue is cancelled.';
  }
  if (action === 'cancel') {
    return 'Issues cannot be cancelled.';
  }
  if (isReviewed(issue)) {
    return 'The case review is complete, so this record is locked.';
  }
  return user !== null && issue.loggedById === user.id
    ? ''
    : 'Only the person who logged it can edit it, until the facility MPDSR chair reviews the case.';
}
