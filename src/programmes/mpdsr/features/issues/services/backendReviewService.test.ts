import { describe, expect, it } from 'vitest';
import { causeSteps, factorSteps, recommendationSteps, type ReviewChoices } from './backendReviewService';
import type { CaseLookups } from '../utils/caseMapping';
import type { CaseResponse, ItemSource, ReviewState } from '../types/backendCase.types';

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

type Level = 'FIRST' | 'SECOND' | 'THIRD';
const factor = (id: string, factorId: string, level: Level, isActive = true, source: ItemSource = 'REPORTER') => ({
  id,
  contributingFactorId: factorId,
  isActive,
  source,
  contributingFactor: { delayLevel: level },
});
const recommendation = (id: string, caseFactorId: string, text: string, isActive = true) => ({
  id,
  caseContributingFactorId: caseFactorId,
  recommendation: text,
  source: 'REPORTER' as const,
  isActive,
});

function state(overrides: Partial<ReviewState> = {}): ReviewState {
  return {
    review: { id: 'r1' },
    case: caseRecord,
    contributingFactors: [factor('cf-1', 'f-poverty', 'FIRST'), factor('cf-2', 'f-roads', 'SECOND')],
    recommendations: [recommendation('rec-1', 'cf-1', 'Savings groups'), recommendation('rec-2', 'cf-2', 'Fix the road')],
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
  it('records a changed cause, and skips it when it is already recorded', () => {
    expect(causeSteps(state(), choices, lookups)).toEqual([{ path: 'review-cause', body: { causeId: 'c-sep' } }]);
    const done = state({
      case: { ...caseRecord, maternalDetails: { provisionalCauseId: 'c-pph', finalCauseId: 'c-sep' } } as unknown as CaseResponse,
    });
    expect(causeSteps(done, choices, lookups)).toEqual([]);
  });

  it('skips the cause for a near miss', () => {
    expect(causeSteps(state(), { ...choices, issueType: 'near-miss' }, lookups)).toEqual([]);
  });

  it('sends the whole list of factors in one step, only when it changed', () => {
    expect(factorSteps(state(), choices, lookups)).toEqual([
      { path: 'review-contributing-factors', body: { contributingFactorIds: ['f-poverty', 'f-staff'] } },
    ]);
    const same = { ...choices, contributingFactors: ['2nd delay: Poor roads', '1st delay: Poverty'] };
    expect(factorSteps(state(), same, lookups)).toEqual([]);
  });

  it("won't take off a factor the Chair added", () => {
    const withChairs = state({
      contributingFactors: [factor('cf-1', 'f-poverty', 'FIRST'), factor('cf-3', 'f-staff', 'THIRD', true, 'CHAIR')],
    });
    expect(() => factorSteps(withChairs, { ...choices, contributingFactors: ['1st delay: Poverty'] }, lookups)).toThrow(
      "can't be taken off again: 3rd delay: Staff shortage",
    );
  });

  it('gives every active factor its delay wording: edits, adds, and takes off the rest', () => {
    const settled = state({
      contributingFactors: [
        factor('cf-1', 'f-poverty', 'FIRST'),
        factor('cf-2', 'f-roads', 'SECOND', false),
        factor('cf-3', 'f-staff', 'THIRD', true, 'CHAIR'),
      ],
    });
    expect(recommendationSteps(settled, choices)).toEqual([
      { path: 'review-recommendation', body: { action: 'REMOVE', caseRecommendationId: 'rec-2' } },
      { path: 'review-recommendation', body: { action: 'EDIT', caseRecommendationId: 'rec-1', recommendation: 'Community savings for transport' } },
      { path: 'review-recommendation', body: { action: 'ADD', caseContributingFactorId: 'cf-3', recommendation: 'Hire two midwives' } },
    ]);
  });

  it('carries on after a stop: nothing to do when it is already saved', () => {
    const saved = state({
      contributingFactors: [factor('cf-1', 'f-poverty', 'FIRST'), factor('cf-3', 'f-staff', 'THIRD', true, 'CHAIR')],
      recommendations: [
        recommendation('rec-1', 'cf-1', 'Community savings for transport'),
        recommendation('rec-3', 'cf-3', 'Hire two midwives'),
      ],
    });
    expect(recommendationSteps(saved, choices)).toEqual([]);
  });

  it('says which delay is missing a recommendation', () => {
    const settled = state({ contributingFactors: [factor('cf-1', 'f-poverty', 'FIRST'), factor('cf-2', 'f-roads', 'SECOND')] });
    expect(() => recommendationSteps(settled, choices)).toThrow('Add a recommendation for the 2nd delay.');
  });
});
