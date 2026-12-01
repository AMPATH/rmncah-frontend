import { describe, expect, it } from 'vitest';
import { causeSteps, factorSteps, recommendationSteps, type ReviewChoices } from './backendReviewService';
import type { CaseLookups } from '../utils/caseMapping';
import type { CaseResponse, ReviewState } from '../types/backendCase.types';

const lookups: CaseLookups = {
  causes: [
    { id: 'c-pph', code: 'JA43', name: 'Postpartum haemorrhage', appliesTo: 'maternal', active: true },
    { id: 'c-sep', code: 'JA81', name: 'Sepsis', appliesTo: 'maternal', active: true },
  ],
  factors: [
    { id: 'f-poverty', delayLevel: 'FIRST', name: 'Poverty' },
    { id: 'f-roads', delayLevel: 'SECOND', name: 'Poor roads' },
    { id: 'f-staff', delayLevel: 'THIRD', name: 'Staff shortage' },
  ],
  places: [],
};

const caseRecord = {
  id: 'case-1',
  maternalDetails: { provisionalCauseId: 'c-pph', finalCauseId: null },
} as unknown as CaseResponse;

const factor = (id: string, factorId: string, level: 'FIRST' | 'SECOND' | 'THIRD', status: 'PENDING' | 'CONFIRMED' | 'REMOVED') => ({
  id,
  contributingFactorId: factorId,
  reviewStatus: status,
  contributingFactor: { delayLevel: level },
});

function state(overrides: Partial<ReviewState> = {}): ReviewState {
  return {
    review: { id: 'r1', causeReviewed: false, contributingFactorsReviewed: false, recommendationsReviewed: false },
    case: caseRecord,
    contributingFactors: [factor('cf-1', 'f-poverty', 'FIRST', 'PENDING'), factor('cf-2', 'f-roads', 'SECOND', 'PENDING')],
    recommendations: [],
    ...overrides,
  };
}

const choices: ReviewChoices = {
  caseId: 'case-1',
  issueType: 'maternal',
  finalCause: 'JA81 · Sepsis',
  contributingFactors: ['1st delay: Poverty', '3rd delay: Staff shortage'],
  recommendations: [
    { gap: '1st delay: Poverty', text: 'Community savings for transport' },
    { gap: '3rd delay: Staff shortage', text: 'Hire two midwives' },
  ],
};

describe('backend review steps', () => {
  it('records a changed cause, then completes the section', () => {
    expect(causeSteps(state(), choices, lookups)).toEqual([
      { path: 'review-cause', body: { causeId: 'c-sep' } },
      { path: 'complete-section', body: { section: 'CAUSE' } },
    ]);
  });

  it('skips the cause for a near miss, and when it is already done', () => {
    expect(causeSteps(state(), { ...choices, issueType: 'near-miss' }, lookups)).toEqual([]);
    const done = state({
      review: { id: 'r1', causeReviewed: true, contributingFactorsReviewed: false, recommendationsReviewed: false },
      case: { ...caseRecord, maternalDetails: { provisionalCauseId: 'c-pph', finalCauseId: 'c-sep' } } as unknown as CaseResponse,
    });
    expect(causeSteps(done, choices, lookups)).toEqual([]);
  });

  it('confirms kept factors, removes dropped ones and adds new ones', () => {
    expect(factorSteps(state(), choices, lookups)).toEqual([
      { path: 'review-contributing-factor', body: { action: 'CONFIRM', caseContributingFactorId: 'cf-1' } },
      { path: 'review-contributing-factor', body: { action: 'REMOVE', caseContributingFactorId: 'cf-2' } },
      { path: 'review-contributing-factor', body: { action: 'ADD', contributingFactorId: 'f-staff' } },
      { path: 'complete-section', body: { section: 'CONTRIBUTING_FACTORS' } },
    ]);
  });

  it('adds each recommendation to a confirmed factor of its delay', () => {
    const settled = state({
      contributingFactors: [factor('cf-1', 'f-poverty', 'FIRST', 'CONFIRMED'), factor('cf-3', 'f-staff', 'THIRD', 'CONFIRMED')],
    });
    expect(recommendationSteps(settled, choices)).toEqual([
      { path: 'review-recommendation', body: { action: 'ADD', caseContributingFactorId: 'cf-1', recommendation: 'Community savings for transport' } },
      { path: 'review-recommendation', body: { action: 'ADD', caseContributingFactorId: 'cf-3', recommendation: 'Hire two midwives' } },
      { path: 'complete-section', body: { section: 'RECOMMENDATIONS' } },
    ]);
  });

  it('carries on after a stop: confirms or edits what is there instead of adding again', () => {
    const halfway = state({
      contributingFactors: [factor('cf-1', 'f-poverty', 'FIRST', 'CONFIRMED'), factor('cf-3', 'f-staff', 'THIRD', 'CONFIRMED')],
      recommendations: [
        {
          id: 'rec-1',
          caseContributingFactorId: 'cf-1',
          recommendation: 'Community savings for transport',
          approvedRecommendation: null,
          reviewStatus: 'PENDING',
          caseContributingFactor: { contributingFactor: { delayLevel: 'FIRST' } },
        },
        {
          id: 'rec-3',
          caseContributingFactorId: 'cf-3',
          recommendation: 'Hire a midwife',
          approvedRecommendation: null,
          reviewStatus: 'PENDING',
          caseContributingFactor: { contributingFactor: { delayLevel: 'THIRD' } },
        },
      ],
    });
    expect(recommendationSteps(halfway, choices)).toEqual([
      { path: 'review-recommendation', body: { action: 'CONFIRM', caseRecommendationId: 'rec-1' } },
      { path: 'review-recommendation', body: { action: 'EDIT', caseRecommendationId: 'rec-3', recommendation: 'Hire two midwives' } },
      { path: 'complete-section', body: { section: 'RECOMMENDATIONS' } },
    ]);
  });

  it('says which delay is missing a factor', () => {
    const noThird = state({ contributingFactors: [factor('cf-1', 'f-poverty', 'FIRST', 'CONFIRMED')] });
    expect(() => recommendationSteps(noThird, choices)).toThrow('The 3rd delay recommendation needs a 3rd delay contributing factor.');
  });
});
