
export interface BackendCounty {
  id: string;
  name: string;
}

export interface BackendSubCounty {
  id: string;
  name: string;
  county?: BackendCounty;
}

export interface BackendFacility {
  id: string;
  subCountyId: string;
  name: string;
  mflCode: string | null;
  level: string;
  type: string;
  ownership: string;
  isActive: boolean;
  subCounty?: BackendSubCounty;
}

/**
 * Facility information available from the authenticated user's
 * EmONC Mentor organization assignments.
 */
export interface MentorAssignedFacility {
  id: string;
  name: string;
  mflCode?: string | null;
  organizationAssignmentId: string;
}

export interface BackendAssessmentQuestion {
  id: string;
  sectionId: string;
  code: string;
  question: string;
  type: string;
  order: number;
  isRequired: boolean;
  isAnswerable: boolean;
  configuration: Record<string, unknown> | null;
}

export interface BackendAssessmentSection {
  id: string;
  templateId: string;
  code: string;
  title: string;
  description: string | null;
  order: number;
  isRequired: boolean;
  isActive: boolean;
  questions: BackendAssessmentQuestion[];
}

export interface BackendAssessmentTemplate {
  id: string;
  code: string;
  name: string;
  version: string;
  description: string | null;
  isActive: boolean;
  sections: BackendAssessmentSection[];
}

export type BackendAssessmentStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "COMPLETED";

export interface BackendAssessmentResponse {
  id: string;
  facilityAssessmentId: string;
  questionId: string;
  answer: unknown;
  createdAt: string;
  updatedAt: string;
  question?: BackendAssessmentQuestion;
}

export interface BackendFacilityAssessment {
  id: string;
  facilityId: string;
  templateId: string;
  status: BackendAssessmentStatus;
  overallScore: number | null;
  startedAt: string;
  submittedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  facility?: BackendFacility;
  template?: BackendAssessmentTemplate;
}

export interface BackendSectionScore {
  pointsObtained: number;
  maximumPoints: number;
  percentage: number | null;
  answered: number;
  unanswered: number;
  [key: string]: unknown;
}

export interface BackendAssessmentSubmission {
  assessment: BackendFacilityAssessment;
  score: unknown;
}

export interface SaveBackendSectionResponses {
  sectionId: string;
  responses: {
    questionId: string;
    answer: unknown;
  }[];
}

export interface BackendPaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
