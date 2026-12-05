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
): Promise<AssessmentFinding[]> {
  const result = await backendRequest<AssessmentFinding[]>(
    `${FINDINGS_ENDPOINT}/assessment/${encodeURIComponent(assessmentId)}`,
  )

  return result.data
}

export async function getAssessmentFinding(
  findingId: string,
): Promise<AssessmentFinding> {
  const result = await backendRequest<AssessmentFinding>(
    `${FINDINGS_ENDPOINT}/${encodeURIComponent(findingId)}`,
  )

  return result.data
}

export async function createAssessmentFinding(
  payload: CreateFindingPayload,
): Promise<AssessmentFinding> {
  const result = await backendRequest<AssessmentFinding>(
    FINDINGS_ENDPOINT,
    jsonRequest('POST', payload),
  )

  return result.data
}

export async function updateAssessmentFinding(
  findingId: string,
  payload: UpdateFindingPayload,
): Promise<AssessmentFinding> {
  const result = await backendRequest<AssessmentFinding>(
    `${FINDINGS_ENDPOINT}/${encodeURIComponent(findingId)}`,
    jsonRequest('PATCH', payload),
  )

  return result.data
}

export async function markAssessmentFindingAddressed(
  findingId: string,
): Promise<AssessmentFinding> {
  const result = await backendRequest<AssessmentFinding>(
    `${FINDINGS_ENDPOINT}/${encodeURIComponent(findingId)}/address`,
    { method: 'PATCH' },
  )

  return result.data
}

export async function getAssessmentRecommendations(
  assessmentId: string,
): Promise<AssessmentRecommendation[]> {
  const result = await backendRequest<AssessmentRecommendation[]>(
    `${RECOMMENDATIONS_ENDPOINT}/assessment/${encodeURIComponent(assessmentId)}`,
  )

  return result.data
}

export async function getFindingRecommendations(
  findingId: string,
): Promise<AssessmentRecommendation[]> {
  const result = await backendRequest<AssessmentRecommendation[]>(
    `${RECOMMENDATIONS_ENDPOINT}/finding/${encodeURIComponent(findingId)}`,
  )

  return result.data
}

export async function createAssessmentRecommendation(
  payload: CreateRecommendationPayload,
): Promise<AssessmentRecommendation> {
  const result = await backendRequest<AssessmentRecommendation>(
    RECOMMENDATIONS_ENDPOINT,
    jsonRequest('POST', payload),
  )

  return result.data
}

export async function updateAssessmentRecommendation(
  recommendationId: string,
  payload: UpdateRecommendationPayload,
): Promise<AssessmentRecommendation> {
  const result = await backendRequest<AssessmentRecommendation>(
    `${RECOMMENDATIONS_ENDPOINT}/${encodeURIComponent(recommendationId)}`,
    jsonRequest('PATCH', payload),
  )

  return result.data
}

export async function updateAssessmentRecommendationStatus(
  recommendationId: string,
  status: RecommendationStatus,
): Promise<AssessmentRecommendation> {
  const result = await backendRequest<AssessmentRecommendation>(
    `${RECOMMENDATIONS_ENDPOINT}/${encodeURIComponent(recommendationId)}/status`,
    jsonRequest('PATCH', { status }),
  )

  return result.data
}

export function getFindingStatusLabel(
  status: FindingStatus,
): string {
  return status === 'ADDRESSED' ? 'Addressed' : 'Open'
}
