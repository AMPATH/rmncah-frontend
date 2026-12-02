// MPDSR cases as the backend takes and returns them (POST and GET /api/cases).
// Shapes from the backend's CreateCaseDto and CaseResponseDto.

export type BackendCaseType = 'MATERNAL' | 'PERINATAL' | 'NEAR_MISS';
export type BackendSetting = 'FACILITY' | 'COMMUNITY';
export type BackendGender = 'MALE' | 'FEMALE' | 'UNKNOWN';
export type PregnancyPeriod = 'ANTENATAL' | 'INTRAPARTUM' | 'POSTPARTUM';
export type BirthOutcome = 'STILLBIRTH' | 'LIVE_BIRTH' | 'UNKNOWN';
export type BackendCaseStatus =
  // Saved but not yet sent to the Chair.
  | 'DRAFT'
  | 'NOTIFIED'
  | 'UNDER_REVIEW'
  | 'REVIEW_COMPLETED'
  | 'RESPONSE_IN_PROGRESS'
  | 'REOPENED'
  | 'CLOSED'
  | 'VOIDED';

export interface MaternalDetails {
  dateOfDeath: string;
  deathPeriod: PregnancyPeriod;
  provisionalCauseId: string;
  // Antenatal and intrapartum deaths only, 1 to 45.
  gestationAtDeath?: number;
  // Postpartum deaths only, 0 to 42.
  daysPostpartum?: number;
}

export interface PerinatalDetails {
  birthOutcome: BirthOutcome;
  dateOfDeath: string;
  provisionalCauseId: string;
  // Gestational age at birth, in days.
  gestationalAgeDays?: number;
}

export interface NearMissDetails {
  dateOfComplication: string;
  dateOfAdmission: string;
  dateOfDischarge?: string;
  periodOfComplication: PregnancyPeriod;
  parity: number;
  gestationalAgeAtComplication?: number;
  clinicalSummary: string;
}

export interface CreateCaseRequest {
  caseType: BackendCaseType;
  reportingSetting: BackendSetting;
  facilityId?: string;
  communityUnitId?: string;
  dateOfBirth: string;
  // Perinatal cases only; the backend sets it for the others.
  gender?: BackendGender;
  notificationDate: string;
  comments?: string;
  contributingFactorIds?: string[];
  details: MaternalDetails | PerinatalDetails | NearMissDetails;
}

interface DetailResponse {
  id: string;
  caseId: string;
  provisionalCauseId: string;
  finalCauseId: string | null;
}

export interface CaseResponse {
  id: string;
  caseNumber: string;
  caseType: BackendCaseType;
  status: BackendCaseStatus;
  reportingSetting: BackendSetting;
  facilityId: string | null;
  communityUnitId: string | null;
  // Community cases: the facility responsible for the community unit when the case was logged.
  responsibleFacilityId?: string | null;
  reportedBy: string;
  dateOfBirth: string;
  gender: BackendGender;
  notificationDate: string;
  comments: string | null;
  maternalDetails?: (MaternalDetails & DetailResponse) | null;
  perinatalDetails?: (PerinatalDetails & DetailResponse) | null;
  nearMissDetails?: NearMissDetails | null;
  // A single case lists them; the case list leaves them out. Removed ones stay, with isActive false.
  contributingFactors?: CaseFactor[];
  createdAt: string;
  updatedAt: string;
}

// A contributing factor from GET /api/contributing-factors, with its ID.
export interface BackendFactor {
  id: string;
  delayLevel: 'FIRST' | 'SECOND' | 'THIRD';
  name: string;
}

// A facility or community unit with its backend ID.
export interface BackendPlace {
  id: string;
  name: string;
  kind: 'facility' | 'community-unit';
}

// Who put a factor or recommendation on the case: the reporter, or the Chair at the review.
export type ItemSource = 'REPORTER' | 'CHAIR';

// A contributing factor on a case. Removed ones stay, with isActive false.
export interface CaseFactor {
  id: string;
  contributingFactorId: string;
  isActive?: boolean;
  source?: ItemSource;
  contributingFactor?: { delayLevel: BackendFactor['delayLevel'] };
}

// GET /recommendations/cases/:caseId: every recommendation on the case, with its factor.
export interface CaseRecommendation {
  id: string;
  caseContributingFactorId: string;
  recommendation: string;
  source?: ItemSource;
  isActive: boolean;
  createdAt?: string;
  caseContributingFactor?: CaseFactor;
}

// GET /reviews/cases/:caseId: the review so far, with every factor and recommendation on the case.
export interface ReviewState {
  review: { id: string };
  case: CaseResponse;
  contributingFactors: (CaseFactor & { isActive: boolean; source: ItemSource; contributingFactor: { delayLevel: BackendFactor['delayLevel'] } })[];
  recommendations: {
    id: string;
    caseContributingFactorId: string;
    recommendation: string;
    source: ItemSource;
    isActive: boolean;
  }[];
}
