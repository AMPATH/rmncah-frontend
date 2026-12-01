import { server } from '../../../api/backendApi';
import { ApiError } from '../../../api/apiClient';
import { causeIdFor, factorId } from '../utils/caseMapping';
import { delayOfGap } from '../utils/delayRecommendations';
import type { CaseLookups } from '../utils/caseMapping';
import type { BackendFactor, ReviewState } from '../types/backendCase.types';
import type { IssueType } from '../types/issue.types';

// The Chair's review on the backend. MPDSR's review page saves everything at once; the backend
// takes it step by step: start, cause, each contributing factor, each recommendation, each
// section done, then finalise. This works out the steps from the review as it stands, so a
// review that stopped half way can be saved again and carries on where it stopped.

export interface ReviewChoices {
  caseId: string;
  issueType: IssueType | '';
  // The cause the Chair settled on, as MPDSR shows it ("JA43 · Postpartum haemorrhage").
  finalCause: string;
  // The factors the Chair kept or added, as MPDSR shows them ("1st delay: Poverty").
  contributingFactors: string[];
  // One recommendation per delay; the delay is read from the start of its gap.
  recommendations: { gap: string; text: string }[];
}

type Step = { path: string; body: unknown };

const DELAY_LEVEL: Record<string, BackendFactor['delayLevel']> = { '1st': 'FIRST', '2nd': 'SECOND', '3rd': 'THIRD' };

function problem(message: string): ApiError {
  return new ApiError(400, message);
}

async function reviewState(caseId: string): Promise<ReviewState> {
  try {
    return await server.get<ReviewState>(`/reviews/cases/${caseId}`);
  } catch (error) {
    // No review yet: start one.
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
    await server.post(`/reviews/cases/${caseId}`, {});
    return server.get<ReviewState>(`/reviews/cases/${caseId}`);
  }
}

export function causeSteps(state: ReviewState, choices: ReviewChoices, lookups: CaseLookups): Step[] {
  if (choices.issueType === 'near-miss') return [];
  const causeId = causeIdFor(choices.finalCause, lookups.causes);
  if (!causeId) throw problem(`The backend doesn't know the cause "${choices.finalCause}".`);
  const detail = state.case.maternalDetails ?? state.case.perinatalDetails;
  const steps: Step[] = [];
  if (detail?.finalCauseId !== causeId) steps.push({ path: 'review-cause', body: { causeId } });
  if (steps.length > 0 || !state.review.causeReviewed) steps.push({ path: 'complete-section', body: { section: 'CAUSE' } });
  return steps;
}

export function factorSteps(state: ReviewState, choices: ReviewChoices, lookups: CaseLookups): Step[] {
  const wanted = new Set<string>();
  for (const label of choices.contributingFactors) {
    const id = factorId(label, lookups.factors);
    if (!id) throw problem(`The backend doesn't know the contributing factor "${label}".`);
    wanted.add(id);
  }
  const steps: Step[] = [];
  for (const row of state.contributingFactors) {
    const keep = wanted.has(row.contributingFactorId);
    if (keep && row.reviewStatus === 'PENDING') {
      steps.push({ path: 'review-contributing-factor', body: { action: 'CONFIRM', caseContributingFactorId: row.id } });
    } else if (keep && row.reviewStatus === 'REMOVED') {
      steps.push({ path: 'review-contributing-factor', body: { action: 'ADD', contributingFactorId: row.contributingFactorId } });
    } else if (!keep && row.reviewStatus !== 'REMOVED') {
      steps.push({ path: 'review-contributing-factor', body: { action: 'REMOVE', caseContributingFactorId: row.id } });
    }
  }
  const onCase = new Set(state.contributingFactors.map((row) => row.contributingFactorId));
  for (const id of wanted) {
    if (!onCase.has(id)) steps.push({ path: 'review-contributing-factor', body: { action: 'ADD', contributingFactorId: id } });
  }
  if (steps.length > 0 || !state.review.contributingFactorsReviewed) {
    steps.push({ path: 'complete-section', body: { section: 'CONTRIBUTING_FACTORS' } });
  }
  return steps;
}

// Run after the factors are settled: each recommendation hangs on a confirmed factor of its delay.
export function recommendationSteps(state: ReviewState, choices: ReviewChoices): Step[] {
  const steps: Step[] = [];
  const live = state.recommendations.filter((row) => row.reviewStatus !== 'REMOVED');
  const handled = new Set<string>();

  for (const item of choices.recommendations) {
    const delay = delayOfGap(item.gap);
    const level = DELAY_LEVEL[delay];
    const text = item.text.trim();
    if (!level || !text) continue;
    const existing = live.find((row) => row.caseContributingFactor.contributingFactor.delayLevel === level && !handled.has(row.id));
    if (existing) {
      handled.add(existing.id);
      const current = existing.approvedRecommendation ?? existing.recommendation;
      if (current !== text) {
        steps.push({ path: 'review-recommendation', body: { action: 'EDIT', caseRecommendationId: existing.id, recommendation: text } });
      } else if (existing.reviewStatus === 'PENDING') {
        steps.push({ path: 'review-recommendation', body: { action: 'CONFIRM', caseRecommendationId: existing.id } });
      }
      continue;
    }
    const factor = state.contributingFactors.find(
      (row) => row.reviewStatus === 'CONFIRMED' && row.contributingFactor.delayLevel === level,
    );
    if (!factor) throw problem(`The ${delay} delay recommendation needs a ${delay} delay contributing factor.`);
    steps.push({ path: 'review-recommendation', body: { action: 'ADD', caseContributingFactorId: factor.id, recommendation: text } });
  }

  // Anything else still waiting is confirmed as it is, so the section can be completed.
  for (const row of live) {
    if (!handled.has(row.id) && row.reviewStatus === 'PENDING') {
      steps.push({ path: 'review-recommendation', body: { action: 'CONFIRM', caseRecommendationId: row.id } });
    }
  }
  if (steps.length > 0 || !state.review.recommendationsReviewed) {
    steps.push({ path: 'complete-section', body: { section: 'RECOMMENDATIONS' } });
  }
  return steps;
}

async function run(caseId: string, steps: Step[]) {
  for (const step of steps) await server.post(`/reviews/cases/${caseId}/${step.path}`, step.body);
}

export async function completeBackendReview(choices: ReviewChoices, lookups: CaseLookups): Promise<void> {
  const { caseId } = choices;
  let state = await reviewState(caseId);
  await run(caseId, causeSteps(state, choices, lookups));
  await run(caseId, factorSteps(state, choices, lookups));
  // The factors' new IDs are needed to hang recommendations on them.
  state = await server.get<ReviewState>(`/reviews/cases/${caseId}`);
  await run(caseId, recommendationSteps(state, choices));
  await server.post(`/reviews/cases/${caseId}/finalize`, {});
}
