// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { clearReviewDraft, loadReviewDraft, mergeDraftItems, reviewDraftKey, saveReviewDraft, type ReviewDraft } from './reviewDraft';

const key = reviewDraftKey('u1', 'MPDSR-TEST-1');
const item = (code: string) => ({
  key: code || 'new-2nd',
  code,
  delay: '2nd',
  startGap: '',
  startText: '',
  text: 'Fix the road',
  gap: '2nd delay: Poor roads',
  classification: '',
  dueDate: '',
  responsiblePersonId: '',
  level: '',
});
const draft: ReviewDraft = {
  savedAt: '2026-12-09T10:00:00.000Z',
  step: 3,
  furthestStep: 3,
  reviewDate: '2026-12-09',
  changeCause: 'no',
  finalCause: '',
  factors: ['1st delay: Poverty', '2nd delay: Poor roads'],
  items: [item('MPDSR-TEST-1-R1'), item('')],
};

afterEach(() => localStorage.clear());

describe('review kept across a refresh', () => {
  it('keeps one draft per person and case, until it is cleared', () => {
    expect(key).toBe('mpdsr.reviewDraft.u1.MPDSR-TEST-1');
    saveReviewDraft(key, draft);
    expect(loadReviewDraft(key)).toEqual(draft);
    expect(loadReviewDraft(reviewDraftKey('u2', 'MPDSR-TEST-1'))).toBeNull();
    clearReviewDraft(key);
    expect(loadReviewDraft(key)).toBeNull();
  });

  it('puts saved work over the recommendations the review has now', () => {
    const start = [{ ...item('MPDSR-TEST-1-R1'), text: 'Old' }, { ...item('MPDSR-TEST-1-R3'), key: 'MPDSR-TEST-1-R3', text: 'Added since' }];
    const merged = mergeDraftItems(start, draft.items);
    expect(merged.map((entry) => [entry.key, entry.text])).toEqual([
      ['MPDSR-TEST-1-R1', 'Fix the road'],
      ['MPDSR-TEST-1-R3', 'Added since'],
    ]);
  });

  it('ignores a damaged draft', () => {
    localStorage.setItem(key, '{not json');
    expect(loadReviewDraft(key)).toBeNull();
  });
});
