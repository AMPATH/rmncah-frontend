
import { backendRequest } from '../../../../../../../app/auth/services/authApi'

import type {
  AssessmentFinding,
  AssessmentRecommendation,
  CreateFindingPayload,
  CreateRecommendationPayload,
  FindingStatus,
  RecommendationStatus,
  UpdateFindingPayload,
  UpdateRecommendationPayload,
} from './findings.types'


const FINDINGS_ENDPOINT = '/emonc/site-assessments/findings'
const RECOMMENDATIONS_ENDPOINT =
  '/emonc/site-assessments/recommendations'

function assignmentRequest(
  organizationAssignmentId: string,
  init: RequestInit = {},
): RequestInit {
  const assignmentId = organizationAssignmentId?.trim()

  if (!assignmentId) {
    throw new Error(
      'An active EmONC Mentor facility assignment is required.',
    )
  }

  const headers = new Headers(init.headers)

  headers.set(
    'x-organization-assignment-id',
    assignmentId,
  )

  return {
    ...init,
    headers,
  }
}

function jsonRequest(
  method: 'POST' | 'PATCH',
  body?: unknown,
): RequestInit {
  return {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body) }),
  }
}

export async function getAssessmentFindings(
  assessmentId: string,
  organizationAssignmentId: string,
): Promise<AssessmentFinding[]> {
  const result = await backendRequest<AssessmentFinding[]>(
    `${FINDINGS_ENDPOINT}/assessment/${encodeURIComponent(assessmentId)}`,
    assignmentRequest(organizationAssignmentId),
  )

  return result.data
}

export async function getAssessmentFinding(
  findingId: string,
  organizationAssignmentId: string,
): Promise<AssessmentFinding> {
  const result = await backendRequest<AssessmentFinding>(
    `${FINDINGS_ENDPOINT}/${encodeURIComponent(findingId)}`,
    assignmentRequest(organizationAssignmentId),
  )

  return result.data
}

export async function createAssessmentFinding(
  payload: CreateFindingPayload,
  organizationAssignmentId: string,
): Promise<AssessmentFinding> {
  const result = await backendRequest<AssessmentFinding>(
    FINDINGS_ENDPOINT,
    assignmentRequest(
      organizationAssignmentId,
      jsonRequest('POST', payload),
    ),
  )

  return result.data
}

export async function updateAssessmentFinding(
  findingId: string,
  payload: UpdateFindingPayload,
  organizationAssignmentId: string,
): Promise<AssessmentFinding> {
  const result = await backendRequest<AssessmentFinding>(
    `${FINDINGS_ENDPOINT}/${encodeURIComponent(findingId)}`,
    assignmentRequest(
      organizationAssignmentId,
      jsonRequest('PATCH', payload),
    ),
  )

  return result.data
}

export async function markAssessmentFindingAddressed(
  findingId: string,
  organizationAssignmentId: string,
): Promise<AssessmentFinding> {
  const result = await backendRequest<AssessmentFinding>(
    `${FINDINGS_ENDPOINT}/${encodeURIComponent(findingId)}/address`,
    assignmentRequest(organizationAssignmentId, {
      method: 'PATCH',
    }),
  )

  return result.data
}

export async function getAssessmentRecommendations(
  assessmentId: string,
  organizationAssignmentId: string,
): Promise<AssessmentRecommendation[]> {
  const result = await backendRequest<AssessmentRecommendation[]>(
    `${RECOMMENDATIONS_ENDPOINT}/assessment/${encodeURIComponent(assessmentId)}`,
    assignmentRequest(organizationAssignmentId),
  )

  return result.data
}

export async function getFindingRecommendations(
  findingId: string,
  organizationAssignmentId: string,
): Promise<AssessmentRecommendation[]> {
  const result = await backendRequest<AssessmentRecommendation[]>(
    `${RECOMMENDATIONS_ENDPOINT}/finding/${encodeURIComponent(findingId)}`,
    assignmentRequest(organizationAssignmentId),
  )

  return result.data
}

export async function createAssessmentRecommendation(
  payload: CreateRecommendationPayload,
  organizationAssignmentId: string,
): Promise<AssessmentRecommendation> {
  const result = await backendRequest<AssessmentRecommendation>(
    RECOMMENDATIONS_ENDPOINT,
    assignmentRequest(
      organizationAssignmentId,
      jsonRequest('POST', payload),
    ),
  )

  return result.data
}

export async function updateAssessmentRecommendation(
  recommendationId: string,
  payload: UpdateRecommendationPayload,
  organizationAssignmentId: string,
): Promise<AssessmentRecommendation> {
  const result = await backendRequest<AssessmentRecommendation>(
    `${RECOMMENDATIONS_ENDPOINT}/${encodeURIComponent(recommendationId)}`,
    assignmentRequest(
      organizationAssignmentId,
      jsonRequest('PATCH', payload),
    ),
  )

  return result.data
}

export async function updateAssessmentRecommendationStatus(
  recommendationId: string,
  status: RecommendationStatus,
  organizationAssignmentId: string,
): Promise<AssessmentRecommendation> {
  const result = await backendRequest<AssessmentRecommendation>(
    `${RECOMMENDATIONS_ENDPOINT}/${encodeURIComponent(recommendationId)}/status`,
    assignmentRequest(
      organizationAssignmentId,
      jsonRequest('PATCH', { status }),
    ),
  )

  return result.data
}

export function getFindingStatusLabel(
  status: FindingStatus,
): string {
  return status === 'ADDRESSED' ? 'Addressed' : 'Open'
}
