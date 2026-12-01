import type { NewIssue, StoredIssue } from '../services/issueService';
import { causeLabel, type CauseOfDeath } from '../services/causeService';
import type { IssueType, Setting } from '../types/issue.types';
import type {
  BackendCaseType,
  BackendFactor,
  BackendGender,
  BackendPlace,
  CaseResponse,
  CreateCaseRequest,
  MaternalDetails,
  NearMissDetails,
  PerinatalDetails,
  PregnancyPeriod,
  BackendCaseStatus,
} from '../types/backendCase.types';

// Turns an MPDSR issue into a backend case and back, so that moving cases off db.json is
// mostly wiring. The backend works with IDs; MPDSR still keeps names, so the lookups
// below translate between them.
export interface CaseLookups {
  causes: CauseOfDeath[];
  factors: BackendFactor[];
  places: BackendPlace[];
}

export type CaseMapping = { ok: true; request: CreateCaseRequest } | { ok: false; missing: string[] };

const CASE_TYPE: Record<IssueType, BackendCaseType> = {
  maternal: 'MATERNAL',
  perinatal: 'PERINATAL',
  'near-miss': 'NEAR_MISS',
};
const ISSUE_TYPE: Record<BackendCaseType, IssueType> = {
  MATERNAL: 'maternal',
  PERINATAL: 'perinatal',
  NEAR_MISS: 'near-miss',
};
const PERIODS: Record<string, PregnancyPeriod> = {
  antenatal: 'ANTENATAL',
  intrapartum: 'INTRAPARTUM',
  postpartum: 'POSTPARTUM',
};
const GENDERS: Record<string, BackendGender> = { male: 'MALE', female: 'FEMALE' };
const DELAY_PREFIX: Record<BackendFactor['delayLevel'], string> = {
  FIRST: '1st delay: ',
  SECOND: '2nd delay: ',
  THIRD: '3rd delay: ',
};

const BIRTH_OUTCOMES: Record<string, PerinatalDetails['birthOutcome']> = {
  stillbirth: 'STILLBIRTH',
  'live-birth': 'LIVE_BIRTH',
  unknown: 'UNKNOWN',
};

function wholeNumber(text: string): number | undefined {
  const value = Number(text);
  return text.trim() !== '' && Number.isInteger(value) ? value : undefined;
}

// "1st delay: Poverty" -> the backend ID of that factor.
export function factorId(selected: string, factors: BackendFactor[]): string | undefined {
  return factors.find((factor) => DELAY_PREFIX[factor.delayLevel] + factor.name === selected)?.id;
}

export function factorLabel(id: string, factors: BackendFactor[]): string | undefined {
  const factor = factors.find((item) => item.id === id);
  return factor ? DELAY_PREFIX[factor.delayLevel] + factor.name : undefined;
}

export function causeIdFor(label: string, causes: CauseOfDeath[]) {
  return causes.find((cause) => causeLabel(cause) === label)?.id;
}

function placeFor(name: string, setting: Setting | '', places: BackendPlace[]) {
  const kind = setting === 'community' ? 'community-unit' : 'facility';
  return places.find((place) => place.kind === kind && place.name === name);
}

// An MPDSR issue as the body of POST /api/cases, or the list of what is missing.
export function issueToCaseRequest(issue: NewIssue, lookups: CaseLookups): CaseMapping {
  const missing: string[] = [];
  if (!issue.issueType) missing.push('Case type');
  if (!issue.setting) missing.push('Reporting setting');
  if (!issue.dateOfBirth) missing.push('Date of birth');
  if (!issue.dateOfNotification) missing.push('Date of notification');

  const place = placeFor(issue.loggedAt, issue.setting, lookups.places);
  if (!place) missing.push(`Backend ID for "${issue.loggedAt || 'the place'}"`);

  const factorIds: string[] = [];
  for (const selected of issue.contributingFactors) {
    const id = factorId(selected, lookups.factors);
    if (id) factorIds.push(id);
    else missing.push(`Backend ID for contributing factor "${selected}"`);
  }

  if (issue.issueType === 'near-miss' && issue.setting === 'community') {
    missing.push('Near-miss cases can only be reported from a facility');
  }

  let details: CreateCaseRequest['details'] | null = null;
  if (issue.issueType === 'maternal' || issue.issueType === 'perinatal') {
    const causeId = causeIdFor(issue.causeOfDeath, lookups.causes);
    if (!causeId) missing.push('Cause of death');
    if (!issue.dateOfDeath) missing.push('Date of death');

    if (issue.issueType === 'maternal') {
      const deathPeriod = PERIODS[issue.periodOfDeath];
      if (!deathPeriod) missing.push('Period of death');
      const maternal: MaternalDetails = {
        dateOfDeath: issue.dateOfDeath,
        deathPeriod,
        provisionalCauseId: causeId ?? '',
      };
      if (deathPeriod === 'POSTPARTUM') {
        maternal.daysPostpartum = wholeNumber(issue.daysPostpartum);
        if (maternal.daysPostpartum === undefined) missing.push('Days postpartum');
      } else if (deathPeriod) {
        maternal.gestationAtDeath = wholeNumber(issue.gestationWeeks);
        if (maternal.gestationAtDeath === undefined) missing.push('Gestation at death');
      }
      details = maternal;
    } else {
      const birthOutcome = BIRTH_OUTCOMES[issue.birthOutcome ?? ''];
      if (!birthOutcome) missing.push('Birth outcome');
      if (!GENDERS[issue.gender]) missing.push('Gender');
      const perinatal: PerinatalDetails = {
        birthOutcome: birthOutcome ?? 'UNKNOWN',
        dateOfDeath: issue.dateOfDeath,
        provisionalCauseId: causeId ?? '',
      };
      const weeks = wholeNumber(issue.gestationWeeks);
      if (weeks !== undefined) perinatal.gestationalAgeDays = weeks * 7;
      details = perinatal;
    }
  } else if (issue.issueType === 'near-miss') {
    const info = issue.nearMiss;
    const period = PERIODS[info?.periodOfComplication ?? ''];
    const parity = wholeNumber(info?.parity ?? '');
    if (!info?.dateOfComplication) missing.push('Date of complication');
    if (!info?.dateOfAdmission) missing.push('Date of admission');
    if (!period) missing.push('Period of complication');
    if (parity === undefined) missing.push('Parity');
    if (!info?.clinicalSummary.trim()) missing.push('Clinical summary');
    if (info) {
      const nearMiss: NearMissDetails = {
        dateOfComplication: info.dateOfComplication,
        dateOfAdmission: info.dateOfAdmission,
        periodOfComplication: period,
        parity: parity ?? 0,
        clinicalSummary: info.clinicalSummary.trim(),
      };
      if (info.dateOfDischarge) nearMiss.dateOfDischarge = info.dateOfDischarge;
      const weeks = wholeNumber(info.gestationWeeks);
      if (weeks !== undefined) nearMiss.gestationalAgeAtComplication = weeks;
      details = nearMiss;
    }
  }

  if (missing.length > 0 || !details || !place) return { ok: false, missing };

  const request: CreateCaseRequest = {
    caseType: CASE_TYPE[issue.issueType as IssueType],
    reportingSetting: issue.setting === 'community' ? 'COMMUNITY' : 'FACILITY',
    dateOfBirth: issue.dateOfBirth,
    notificationDate: issue.dateOfNotification,
    details,
  };
  if (place.kind === 'facility') request.facilityId = place.id;
  else request.communityUnitId = place.id;
  if (issue.issueType === 'perinatal') request.gender = GENDERS[issue.gender];
  if (issue.comments.trim()) request.comments = issue.comments.trim();
  if (factorIds.length > 0) request.contributingFactorIds = factorIds;
  return { ok: true, request };
}

const lower = (value: string | undefined) => (value ?? '').toLowerCase();
const REVIEWED: BackendCaseStatus[] = ['REVIEW_COMPLETED', 'RESPONSE_IN_PROGRESS', 'CLOSED'];
const OUTCOME_OF: Record<PerinatalDetails['birthOutcome'], 'stillbirth' | 'live-birth' | 'unknown'> = {
  STILLBIRTH: 'stillbirth',
  LIVE_BIRTH: 'live-birth',
  UNKNOWN: 'unknown',
};

// A backend case as an MPDSR issue, for the existing screens. Names come from the lookups;
// anything not found is left empty.
export function caseToIssue(item: CaseResponse, lookups: CaseLookups): StoredIssue {
  const detail = item.maternalDetails ?? item.perinatalDetails ?? null;
  // After the review the final cause replaces the one the reporter gave.
  const causeId = detail?.finalCauseId ?? detail?.provisionalCauseId;
  const cause = lookups.causes.find((entry) => entry.id === causeId);
  const causeText = cause ? causeLabel(cause) : '';
  const placeId = item.facilityId ?? item.communityUnitId;
  const maternal = item.maternalDetails ?? null;
  const gestationDays = item.perinatalDetails?.gestationalAgeDays;
  const gestationWeeks = maternal?.gestationAtDeath ?? (gestationDays ? Math.round(gestationDays / 7) : undefined);

  return {
    id: item.id,
    code: item.caseNumber,
    setting: item.reportingSetting === 'COMMUNITY' ? 'community' : 'facility',
    loggedAt: lookups.places.find((place) => place.id === placeId)?.name ?? '',
    issueType: ISSUE_TYPE[item.caseType],
    dateOfBirth: item.dateOfBirth,
    gender: item.gender === 'UNKNOWN' ? '' : lower(item.gender),
    causeOfDeath: causeText,
    periodOfDeath: lower(maternal?.deathPeriod),
    gestationWeeks: gestationWeeks === undefined || gestationWeeks === null ? '' : String(gestationWeeks),
    daysPostpartum: maternal?.daysPostpartum === undefined || maternal.daysPostpartum === null ? '' : String(maternal.daysPostpartum),
    dateOfDeath: detail?.dateOfDeath ?? '',
    dateOfNotification: item.notificationDate,
    dateOfAudit: '',
    contributingFactors: (item.contributingFactors ?? [])
      .filter((entry) => entry.reviewStatus !== 'REMOVED')
      .map((entry) => factorLabel(entry.contributingFactorId, lookups.factors))
      .filter((label): label is string => label !== undefined),
    comments: item.comments ?? '',
    loggedById: item.reportedBy,
    dateLogged: item.createdAt.slice(0, 10),
    cancelled: item.status === 'VOIDED' ? true : undefined,
    ...(REVIEWED.includes(item.status)
      ? {
          // The backend's case doesn't say who reviewed it or on which day; its last change is close.
          review: { reviewDate: item.updatedAt.slice(0, 10), finalCause: causeText, completedAt: item.updatedAt, completedById: '' },
        }
      : {}),
    ...(item.perinatalDetails ? { birthOutcome: OUTCOME_OF[item.perinatalDetails.birthOutcome] } : {}),
    ...(item.nearMissDetails
      ? {
          nearMiss: {
            dateOfComplication: item.nearMissDetails.dateOfComplication,
            dateOfAdmission: item.nearMissDetails.dateOfAdmission,
            dateOfDischarge: item.nearMissDetails.dateOfDischarge ?? '',
            periodOfComplication: lower(item.nearMissDetails.periodOfComplication),
            parity: String(item.nearMissDetails.parity),
            gestationWeeks:
              item.nearMissDetails.gestationalAgeAtComplication === undefined ? '' : String(item.nearMissDetails.gestationalAgeAtComplication),
            clinicalSummary: item.nearMissDetails.clinicalSummary,
          },
        }
      : {}),
  };
}
