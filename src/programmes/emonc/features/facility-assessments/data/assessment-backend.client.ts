
import { backendRequest } from "../../../../../app/auth/services/authApi";

import type {
  BackendAssessmentResponse,
  BackendAssessmentSubmission,
  BackendAssessmentTemplate,
  BackendFacilityAssessment,
  BackendSectionScore,
  SaveBackendSectionResponses,
} from "./assessment-backend.types";

const ASSESSMENTS_ENDPOINT =
  "/emonc/site-assessments/facility-assessments";

const TEMPLATE_ENDPOINT =
  "/emonc/site-assessments/templates/active";

function jsonRequest(
  method: "POST" | "PATCH",
  body: unknown,
): RequestInit {
  return {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  };
}

function assignmentRequest(
  organizationAssignmentId: string,
  init: RequestInit = {},
): RequestInit {
  if (!organizationAssignmentId) {
    throw new Error(
      "An active EmONC Mentor facility assignment is required.",
    );
  }

  return {
    ...init,
    headers: {
      ...init.headers,
      "x-organization-assignment-id": organizationAssignmentId,
    },
  };
}

export async function getBackendAssessmentTemplate(): Promise<BackendAssessmentTemplate> {
  const result =
    await backendRequest<BackendAssessmentTemplate>(TEMPLATE_ENDPOINT);

  return result.data;
}

export async function createBackendAssessment(
  facilityId: string,
  organizationAssignmentId: string,
): Promise<BackendFacilityAssessment> {
  const result = await backendRequest<BackendFacilityAssessment>(
    ASSESSMENTS_ENDPOINT,
    assignmentRequest(
      organizationAssignmentId,
      jsonRequest("POST", { facilityId }),
    ),
  );

  return result.data;
}

export async function getBackendAssessment(
  assessmentId: string,
  organizationAssignmentId: string,
): Promise<BackendFacilityAssessment> {
  const result = await backendRequest<BackendFacilityAssessment>(
    `${ASSESSMENTS_ENDPOINT}/${encodeURIComponent(assessmentId)}`,
    assignmentRequest(organizationAssignmentId),
  );

  return result.data;
}

export async function getBackendFacilityAssessmentHistory(
  facilityId: string,
  organizationAssignmentId: string,
): Promise<BackendFacilityAssessment[]> {
  const result = await backendRequest<BackendFacilityAssessment[]>(
    `${ASSESSMENTS_ENDPOINT}/facility/${encodeURIComponent(facilityId)}`,
    assignmentRequest(organizationAssignmentId),
  );

  return result.data;
}

export async function deleteBackendDraftAssessment(
  assessmentId: string,
  organizationAssignmentId: string,
): Promise<void> {
  if (!organizationAssignmentId) {
    throw new Error(
      "An active Mentor facility assignment is required to delete this draft.",
    );
  }

  await backendRequest(
    `${ASSESSMENTS_ENDPOINT}/${encodeURIComponent(assessmentId)}`,
    assignmentRequest(organizationAssignmentId, {
      method: "DELETE",
    }),
  );
}

export async function getBackendSectionResponses(
  assessmentId: string,
  sectionId: string,
  organizationAssignmentId: string,
): Promise<BackendAssessmentResponse[]> {
  const result = await backendRequest<BackendAssessmentResponse[]>(
    `${ASSESSMENTS_ENDPOINT}/${encodeURIComponent(assessmentId)}/sections/${encodeURIComponent(sectionId)}/responses`,
    assignmentRequest(organizationAssignmentId),
  );

  return result.data;
}

export async function saveBackendSectionResponses(
  assessmentId: string,
  payload: SaveBackendSectionResponses,
  organizationAssignmentId: string,
): Promise<unknown> {
  const result = await backendRequest<unknown>(
    `${ASSESSMENTS_ENDPOINT}/${encodeURIComponent(assessmentId)}/sections/responses`,
    assignmentRequest(
      organizationAssignmentId,
      jsonRequest("POST", payload),
    ),
  );

  return result.data;
}

export async function getBackendAssessmentScore(
  assessmentId: string,
  organizationAssignmentId: string,
): Promise<BackendSectionScore | unknown> {
  const result = await backendRequest<BackendSectionScore | unknown>(
    `${ASSESSMENTS_ENDPOINT}/${encodeURIComponent(assessmentId)}/score`,
    assignmentRequest(organizationAssignmentId),
  );

  return result.data;
}

export async function submitBackendAssessment(
  assessmentId: string,
  organizationAssignmentId: string,
): Promise<BackendAssessmentSubmission> {
  const result = await backendRequest<BackendAssessmentSubmission>(
    `${ASSESSMENTS_ENDPOINT}/${encodeURIComponent(assessmentId)}/submit`,
    assignmentRequest(organizationAssignmentId, {
      method: "POST",
    }),
  );

  return result.data;
}
