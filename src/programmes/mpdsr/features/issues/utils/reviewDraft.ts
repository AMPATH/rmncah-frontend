// A case review in progress, kept in this browser so a refresh carries on where the chair was.
// One draft per person and case; it is cleared when the review is completed.

export interface ReviewDraftItem {
  key: string;
  code: string;
  delay: string;
  startGap: string;
  startText: string;
  text: string;
  gap: string;
  classification: string;
  dueDate: string;
  responsiblePersonId: string;
  level: string;
}

export interface ReviewDraft {
  savedAt: string;
  step: number;
  furthestStep: number;
  reviewDate: string;
  changeCause: '' | 'no' | 'yes';
  finalCause: string;
  factors: string[];
  items: ReviewDraftItem[];
}

export function reviewDraftKey(userId: string, caseCode: string): string {
  return `mpdsr.reviewDraft.${userId}.${caseCode}`;
}

export function loadReviewDraft(key: string): ReviewDraft | null {
  try {
    const text = localStorage.getItem(key);
    return text ? (JSON.parse(text) as ReviewDraft) : null;
  } catch {
    return null;
  }
}

export function saveReviewDraft(key: string, draft: ReviewDraft) {
  try {
    localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Storage full or blocked: the draft just isn't kept.
  }
}

export function clearReviewDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage blocked: nothing to clear.
  }
}

// The recommendations to show: the ones the review starts with, each replaced by its saved version
// if there is one. A saved one the review no longer has (it can't be changed any more) is dropped.
export function mergeDraftItems<T extends { key: string }>(start: T[], saved: ReviewDraftItem[]): T[] {
  return start.map((item) => (saved.find((entry) => entry.key === item.key) as T | undefined) ?? item);
}
