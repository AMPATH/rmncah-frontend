import { server } from '../../../api/backendApi';
import { ApiError } from '../../../api/apiClient';
import { causeIdFor, factorId, factorLabel } from '../utils/caseMapping';
import { delaysWithoutText, textsByLevel } from '../utils/recommendationTexts';
import type { CaseLookups } from '../utils/caseMapping';
import type { ReviewState } from '../types/backendCase.types';
import type { IssueType } from '../types/issue.types';

// The Chair's review on the backend. MPDSR's review page saves everything at once; the backend
// takes it in steps: start, cause, the contributing factors (all together), each recommendation,
// then finalise. This works out the steps from the review as it stands, so a review that stopped
// half way can be saved again and carries on where it stopped.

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
  return detail?.finalCauseId === causeId ? [] : [{ path: 'review-cause', body: { causeId } }];
}

// The backend takes the whole list of factors the case should have, in one step.
export function factorSteps(state: ReviewState, choices: ReviewChoices, lookups: CaseLookups): Step[] {
  const wanted: string[] = [];
  for (const label of choices.contributingFactors) {
    const id = factorId(label, lookups.factors);
    if (!id) throw problem(`The backend doesn't know the contributing factor "${label}".`);
    if (!wanted.includes(id)) wanted.push(id);
  }
  if (wanted.length === 0) throw problem('Keep at least one contributing factor.');

  const active = state.contributingFactors.filter((row) => row.isActive);
  const fromChair = active.filter((row) => row.source === 'CHAIR' && !wanted.includes(row.contributingFactorId));
  if (fromChair.length > 0) {
    const names = fromChair.map((row) => factorLabel(row.contributingFactorId, lookups.factors) ?? row.contributingFactorId);
    throw problem(`A contributing factor added at the review can't be taken off again: ${names.join(', ')}.`);
  }
  const same = active.length === wanted.length && active.every((row) => wanted.includes(row.contributingFactorId));
  return same ? [] : [{ path: 'review-contributing-factors', body: { contributingFactorIds: wanted } }];
}

// Run after the factors are settled. Every active factor ends with one recommendation in its
// delay's wording; recommendations on removed factors are taken off, so the review can finish.
export function recommendationSteps(state: ReviewState, choices: ReviewChoices): Step[] {
  const texts = textsByLevel(choices.recommendations);
  const factors = state.contributingFactors.filter((row) => row.isActive);
  const missing = delaysWithoutText(factors.map((row) => row.contributingFactor.delayLevel), texts);
  if (missing.length > 0) throw problem(`Add a recommendation for the ${missing.join(', ')} delay.`);

  const steps: Step[] = [];
  const live = state.recommendations.filter((row) => row.isActive);
  for (const row of live) {
    if (!factors.some((factor) => factor.id === row.caseContributingFactorId)) {
      steps.push({ path: 'review-recommendation', body: { action: 'REMOVE', caseRecommendationId: row.id } });
    }
  }
  for (const factor of factors) {
    const text = texts.get(factor.contributingFactor.delayLevel) ?? '';
    const [first, ...extra] = live.filter((row) => row.caseContributingFactorId === factor.id);
    if (!first) {
      steps.push({ path: 'review-recommendation', body: { action: 'ADD', caseContributingFactorId: factor.id, recommendation: text } });
      continue;
    }
    if (first.recommendation !== text) {
      steps.push({ path: 'review-recommendation', body: { action: 'EDIT', caseRecommendationId: first.id, recommendation: text } });
    }
    for (const row of extra) {
      steps.push({ path: 'review-recommendation', body: { action: 'REMOVE', caseRecommendationId: row.id } });
    }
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
