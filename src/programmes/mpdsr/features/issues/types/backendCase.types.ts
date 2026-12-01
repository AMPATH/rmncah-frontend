// MPDSR cases as the backend takes and returns them (POST and GET /api/cases).
// Shapes from the backend's CreateCaseDto and CaseResponseDto.

export type BackendCaseType = 'MATERNAL' | 'PERINATAL' | 'NEAR_MISS';
export type BackendSetting = 'FACILITY' | 'COMMUNITY';
export type BackendGender = 'MALE' | 'FEMALE' | 'UNKNOWN';
export type PregnancyPeriod = 'ANTENATAL' | 'INTRAPARTUM' | 'POSTPARTUM';
export type BirthOutcome = 'STILLBIRTH' | 'LIVE_BIRTH' | 'UNKNOWN';
export type BackendCaseStatus =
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
  reportedBy: string;
  dateOfBirth: string;
  gender: BackendGender;
  notificationDate: string;
  comments: string | null;
  maternalDetails?: (MaternalDetails & DetailResponse) | null;
  perinatalDetails?: (PerinatalDetails & DetailResponse) | null;
  nearMissDetails?: NearMissDetails | null;
  // A single case lists them; the case list leaves them out. Removed ones stay, marked REMOVED.
  contributingFactors?: { contributingFactorId: string; reviewStatus?: FactorReviewStatus }[];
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

export type FactorReviewStatus = 'PENDING' | 'CONFIRMED' | 'REMOVED';
export type RecommendationReviewStatus = 'PENDING' | 'CONFIRMED' | 'EDITED' | 'REMOVED';

// GET /reviews/cases/:caseId: the review so far, with every factor and recommendation on the case.
export interface ReviewState {
  review: { id: string; causeReviewed: boolean; contributingFactorsReviewed: boolean; recommendationsReviewed: boolean };
  case: CaseResponse;
  contributingFactors: {
    id: string;
    contributingFactorId: string;
    reviewStatus: FactorReviewStatus;
    contributingFactor: { delayLevel: BackendFactor['delayLevel'] };
  }[];
  recommendations: {
    id: string;
    caseContributingFactorId: string;
    recommendation: string;
    approvedRecommendation: string | null;
    reviewStatus: RecommendationReviewStatus;
    caseContributingFactor: { contributingFactor: { delayLevel: BackendFactor['delayLevel'] } };
  }[];
}
