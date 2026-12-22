import {
  AuthError,
  backendRequest,
} from '../../../../../../../app/auth/services/authApi'

import type {
  CreateTrainingNeedsAssessmentPayload,
  CreateTrainingNeedsItemPayload,
  TrainingNeedsAssessment,
  TrainingNeedsItem,
  TrainingNeedsModule,
  UpdateTrainingNeedsItemPayload,
} from './training-needs.types'

const ENDPOINT = '/emonc/site-assessments/training-needs'
const PUBLISHED_MODULES_ENDPOINT =
  '/emonc/cohort-module-assignments/published-modules'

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
  headers.set('x-organization-assignment-id', assignmentId)

  return { ...init, headers }
}

function jsonRequest(
  method: 'POST' | 'PATCH',
  body?: unknown,
): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body) }),
  }
}

export function isTrainingNeedsNotFound(
  error: unknown,
): boolean {
  return error instanceof AuthError && error.status === 404
}

export async function getTrainingNeedsByFacilityAssessment(
  facilityAssessmentId: string,
  assignmentId: string,
): Promise<TrainingNeedsAssessment> {
  const result = await backendRequest<TrainingNeedsAssessment>(
    `${ENDPOINT}/facility-assessment/${encodeURIComponent(facilityAssessmentId)}`,
    assignmentRequest(assignmentId),
  )

  return result.data
}

export async function getTrainingNeedsById(
  id: string,
  assignmentId: string,
): Promise<TrainingNeedsAssessment> {
  const result = await backendRequest<TrainingNeedsAssessment>(
    `${ENDPOINT}/${encodeURIComponent(id)}`,
    assignmentRequest(assignmentId),
  )

  return result.data
}

export async function createTrainingNeedsAssessment(
  payload: CreateTrainingNeedsAssessmentPayload,
  assignmentId: string,
): Promise<TrainingNeedsAssessment> {
  const result = await backendRequest<TrainingNeedsAssessment>(
    ENDPOINT,
    assignmentRequest(
      assignmentId,
      jsonRequest('POST', payload),
    ),
  )

  return result.data
}

export async function createTrainingNeedsItem(
  assessmentId: string,
  payload: CreateTrainingNeedsItemPayload,
  assignmentId: string,
): Promise<TrainingNeedsItem> {
  const result = await backendRequest<TrainingNeedsItem>(
    `${ENDPOINT}/${encodeURIComponent(assessmentId)}/items`,
    assignmentRequest(
      assignmentId,
      jsonRequest('POST', payload),
    ),
  )

  return result.data
}

export async function updateTrainingNeedsItem(
  assessmentId: string,
  itemId: string,
  payload: UpdateTrainingNeedsItemPayload,
  assignmentId: string,
): Promise<TrainingNeedsItem> {
  const result = await backendRequest<TrainingNeedsItem>(
    `${ENDPOINT}/${encodeURIComponent(assessmentId)}/items/${encodeURIComponent(itemId)}`,
    assignmentRequest(
      assignmentId,
      jsonRequest('PATCH', payload),
    ),
  )

  return result.data
}

export async function submitTrainingNeedsAssessment(
  assessmentId: string,
  assignmentId: string,
): Promise<TrainingNeedsAssessment> {
  const result = await backendRequest<TrainingNeedsAssessment>(
    `${ENDPOINT}/${encodeURIComponent(assessmentId)}/submit`,
    assignmentRequest(
      assignmentId,
      { method: 'POST' },
    ),
  )

  return result.data
}

export async function getPublishedTrainingModules(
  assignmentId: string,
): Promise<TrainingNeedsModule[]> {
  const result = await backendRequest<TrainingNeedsModule[]>(
    PUBLISHED_MODULES_ENDPOINT,
    assignmentRequest(assignmentId),
  )

  return result.data
}