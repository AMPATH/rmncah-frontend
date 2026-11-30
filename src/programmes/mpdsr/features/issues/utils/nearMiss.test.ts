import { describe, expect, it } from 'vitest';
import { nearMissProblems } from './nearMiss';
import { emptyNearMiss } from '../types/nearMiss.types';

const today = '2026-11-30';
const complete = {
  dateOfComplication: '2026-11-20',
  dateOfAdmission: '2026-11-20',
  dateOfDischarge: '2026-11-25',
  periodOfComplication: 'postpartum',
  parity: '2',
  gestationWeeks: '',
  clinicalSummary: 'Severe postpartum haemorrhage; transfused and recovered.',
};

describe('nearMissProblems', () => {
  it('accepts complete details', () => {
    expect(nearMissProblems(complete, today)).toEqual({});
  });

  it('asks for every required field', () => {
    expect(Object.keys(nearMissProblems(emptyNearMiss, today)).sort()).toEqual(
      ['clinicalSummary', 'dateOfAdmission', 'dateOfComplication', 'parity', 'periodOfComplication'],
    );
  });

  it('checks dates and numbers', () => {
    expect(
      nearMissProblems(
        { ...complete, dateOfComplication: '2026-12-01', dateOfDischarge: '2026-11-19', parity: '21', gestationWeeks: '50' },
        today,
      ),
    ).toEqual({
      dateOfComplication: 'The date cannot be in the future',
      dateOfDischarge: 'Discharge cannot be before admission',
      parity: 'Enter a whole number from 0 to 20',
      gestationWeeks: 'Enter whole weeks from 1 to 45',
    });
  });

  it('allows a parity of 0', () => {
    expect(nearMissProblems({ ...complete, parity: '0' }, today)).toEqual({});
  });
});
