import { describe, expect, it } from 'vitest';
import { caseToIssue, factorId, issueToCaseRequest, type CaseLookups } from './caseMapping';
import type { NewIssue } from '../services/issueService';
import type { CaseResponse } from '../types/backendCase.types';

const lookups: CaseLookups = {
  causes: [
    { id: 'c-pph', code: 'JA43', name: 'Postpartum haemorrhage', appliesTo: 'maternal', active: true },
    { id: 'c-asph', code: 'KB2A', name: 'Birth asphyxia', appliesTo: 'perinatal', active: true },
  ],
  factors: [
    { id: 'f-poverty', delayLevel: 'FIRST', name: 'Poverty' },
    { id: 'f-staff', delayLevel: 'THIRD', name: 'Lack of staff' },
  ],
  places: [
    { id: 'fac-1', name: 'Huruma SCH', kind: 'facility' },
    { id: 'cu-1', name: 'Kapsoya CU', kind: 'community-unit' },
  ],
};

const maternal: NewIssue = {
  setting: 'facility',
  loggedAt: 'Huruma SCH',
  issueType: 'maternal',
  dateOfBirth: '1995-03-01',
  gender: 'female',
  causeOfDeath: 'JA43 · Postpartum haemorrhage',
  periodOfDeath: 'postpartum',
  gestationWeeks: '',
  daysPostpartum: '3',
  dateOfDeath: '2026-11-20',
  dateOfNotification: '2026-11-21',
  dateOfAudit: '2026-11-27',
  contributingFactors: ['1st delay: Poverty', '3rd delay: Lack of staff'],
  comments: '  Bled after delivery.  ',
};

describe('issueToCaseRequest', () => {
  it('turns a maternal issue into a backend case', () => {
    expect(issueToCaseRequest(maternal, lookups)).toEqual({
      ok: true,
      request: {
        caseType: 'MATERNAL',
        reportingSetting: 'FACILITY',
        facilityId: 'fac-1',
        dateOfBirth: '1995-03-01',
        notificationDate: '2026-11-21',
        comments: 'Bled after delivery.',
        contributingFactorIds: ['f-poverty', 'f-staff'],
        details: { dateOfDeath: '2026-11-20', deathPeriod: 'POSTPARTUM', provisionalCauseId: 'c-pph', daysPostpartum: 3 },
      },
    });
  });

  it('sends gestation for an antenatal death', () => {
    const result = issueToCaseRequest({ ...maternal, periodOfDeath: 'antenatal', gestationWeeks: '32', daysPostpartum: '' }, lookups);
    expect(result.ok && result.request.details).toEqual({
      dateOfDeath: '2026-11-20',
      deathPeriod: 'ANTENATAL',
      provisionalCauseId: 'c-pph',
      gestationAtDeath: 32,
    });
  });

  it('turns a community perinatal issue into a case, with its birth outcome', () => {
    const perinatal: NewIssue = {
      ...maternal,
      setting: 'community',
      loggedAt: 'Kapsoya CU',
      issueType: 'perinatal',
      gender: 'male',
      causeOfDeath: 'KB2A · Birth asphyxia',
      gestationWeeks: '38',
      contributingFactors: [],
      comments: '',
    };
    expect(issueToCaseRequest(perinatal, lookups)).toEqual({ ok: false, missing: ['Birth outcome'] });
    expect(issueToCaseRequest({ ...perinatal, birthOutcome: 'stillbirth' }, lookups)).toEqual({
      ok: true,
      request: {
        caseType: 'PERINATAL',
        reportingSetting: 'COMMUNITY',
        communityUnitId: 'cu-1',
        gender: 'MALE',
        dateOfBirth: '1995-03-01',
        notificationDate: '2026-11-21',
        details: { birthOutcome: 'STILLBIRTH', dateOfDeath: '2026-11-20', provisionalCauseId: 'c-asph', gestationalAgeDays: 266 },
      },
    });
  });

  it('lists what is missing instead of sending a bad case', () => {
    const result = issueToCaseRequest(
      { ...maternal, loggedAt: 'Unknown Hospital', causeOfDeath: '', daysPostpartum: '', contributingFactors: ['2nd delay: Roads'] },
      lookups,
    );
    expect(result).toEqual({
      ok: false,
      missing: [
        'Backend ID for "Unknown Hospital"',
        'Backend ID for contributing factor "2nd delay: Roads"',
        'Cause of death',
        'Days postpartum',
      ],
    });
  });

  it('turns a near miss into a case', () => {
    const nearMiss: NewIssue = {
      ...maternal,
      issueType: 'near-miss',
      causeOfDeath: '',
      periodOfDeath: '',
      daysPostpartum: '',
      dateOfDeath: '',
      contributingFactors: [],
      comments: '',
      nearMiss: {
        dateOfComplication: '2026-11-20',
        dateOfAdmission: '2026-11-19',
        dateOfDischarge: '',
        periodOfComplication: 'intrapartum',
        parity: '0',
        gestationWeeks: '39',
        clinicalSummary: ' Eclampsia; magnesium given, recovered. ',
      },
    };
    expect(issueToCaseRequest(nearMiss, lookups)).toEqual({
      ok: true,
      request: {
        caseType: 'NEAR_MISS',
        reportingSetting: 'FACILITY',
        facilityId: 'fac-1',
        dateOfBirth: '1995-03-01',
        notificationDate: '2026-11-21',
        details: {
          dateOfComplication: '2026-11-20',
          dateOfAdmission: '2026-11-19',
          periodOfComplication: 'INTRAPARTUM',
          parity: 0,
          gestationalAgeAtComplication: 39,
          clinicalSummary: 'Eclampsia; magnesium given, recovered.',
        },
      },
    });
  });

  it('lists the near-miss details that are missing', () => {
    const result = issueToCaseRequest({ ...maternal, issueType: 'near-miss', causeOfDeath: '', dateOfDeath: '' }, lookups);
    expect(result).toEqual({
      ok: false,
      missing: ['Date of complication', 'Date of admission', 'Period of complication', 'Parity', 'Clinical summary'],
    });
  });
});

describe('factorId', () => {
  it('matches the delay level as well as the name', () => {
    expect(factorId('1st delay: Poverty', lookups.factors)).toBe('f-poverty');
    expect(factorId('2nd delay: Poverty', lookups.factors)).toBeUndefined();
  });
});

describe('caseToIssue', () => {
  it('turns a backend case back into an MPDSR issue', () => {
    const backendCase: CaseResponse = {
      id: 'case-1',
      caseNumber: 'MPDSR-MFL001-2026-000001',
      caseType: 'MATERNAL',
      status: 'NOTIFIED',
      reportingSetting: 'FACILITY',
      facilityId: 'fac-1',
      communityUnitId: null,
      reportedBy: 'user-1',
      dateOfBirth: '1995-03-01',
      gender: 'FEMALE',
      notificationDate: '2026-11-21',
      comments: null,
      maternalDetails: {
        id: 'd-1',
        caseId: 'case-1',
        dateOfDeath: '2026-11-20',
        deathPeriod: 'POSTPARTUM',
        provisionalCauseId: 'c-pph',
        finalCauseId: null,
        daysPostpartum: 3,
      },
      contributingFactors: [{ id: 'cf-1', contributingFactorId: 'f-staff' }],
      createdAt: '2026-11-21T08:00:00.000Z',
      updatedAt: '2026-11-21T08:00:00.000Z',
    };
    expect(caseToIssue(backendCase, lookups)).toMatchObject({
      id: 'case-1',
      code: 'MPDSR-MFL001-2026-000001',
      setting: 'facility',
      loggedAt: 'Huruma SCH',
      issueType: 'maternal',
      gender: 'female',
      causeOfDeath: 'JA43 · Postpartum haemorrhage',
      periodOfDeath: 'postpartum',
      daysPostpartum: '3',
      dateOfDeath: '2026-11-20',
      contributingFactors: ['3rd delay: Lack of staff'],
      dateLogged: '2026-11-21',
    });
    expect(caseToIssue({ ...backendCase, status: 'VOIDED' }, lookups).cancelled).toBe(true);
    expect(caseToIssue(backendCase, lookups).review).toBeUndefined();

    // After the Chair's review: the final cause shows, removed factors drop out, and it counts as reviewed.
    const reviewed = caseToIssue(
      {
        ...backendCase,
        status: 'REVIEW_COMPLETED',
        updatedAt: '2026-11-28T10:00:00.000Z',
        maternalDetails: { ...backendCase.maternalDetails!, finalCauseId: 'c-pph' },
        contributingFactors: [
          { id: 'cf-1', contributingFactorId: 'f-staff', isActive: false },
          { id: 'cf-2', contributingFactorId: 'f-poverty', isActive: true },
        ],
      },
      lookups,
    );
    expect(reviewed.contributingFactors).toEqual(['1st delay: Poverty']);
    expect(reviewed.review).toMatchObject({ reviewDate: '2026-11-28', finalCause: 'JA43 · Postpartum haemorrhage' });
  });
});
