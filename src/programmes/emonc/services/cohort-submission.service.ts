import { AuthError, backendRequest } from '../../../app/auth/services/authApi.ts'

// A Mentor submits a completed cohort, the County Mentor approves or returns it,
// and then records the result of certifying the Mentor with the Ministry of Health (MOH).

export type CertificationStatus = 'REQUESTED' | 'CERTIFIED' | 'NOT_CERTIFIED'

export interface Certification {
  status: CertificationStatus
  certificateNumber: string
  issuedAt: string
  notes: string
}

export interface CohortSubmission {
  id: string
  cohortId: string
  cohort: string
  facility: string
  mentor: string
  status: 'SUBMITTED' | 'APPROVED' | 'RETURNED'
  notes: string
  submittedAt: string
  reviewedAt: string
  // The County Mentor who approved or returned it.
  reviewedBy: string
  reviewComments: string
  certification: Certification | null
}

interface ApiPerson {
  firstName?: string
  lastName?: string
}

interface ApiSubmission {
  id: string
  cohortId: string
  status: CohortSubmission['status']
  notes?: string | null
  submittedAt?: string | null
  reviewedAt?: string | null
  reviewedBy?: ApiPerson | null
  reviewComments?: string | null
  cohort?: {
    name?: string
    facility?: { name?: string } | null
    mentor?: ApiPerson | null
  } | null
  certification?: {
    status: CertificationStatus
    certificateNumber?: string | null
    issuedAt?: string | null
    notes?: string | null
  } | null
}

const personName = (person?: ApiPerson | null) => `${person?.firstName ?? ''} ${person?.lastName ?? ''}`.trim()

function toSubmission(item: ApiSubmission): CohortSubmission {
  const { cohort, certification } = item
  return {
    id: item.id,
    cohortId: item.cohortId,
    cohort: cohort?.name || 'Unnamed cohort',
    facility: cohort?.facility?.name ?? '',
    mentor: personName(cohort?.mentor),
    status: item.status,
    notes: item.notes ?? '',
    submittedAt: item.submittedAt ?? '',
    reviewedAt: item.reviewedAt ?? '',
    reviewedBy: personName(item.reviewedBy),
    reviewComments: item.reviewComments ?? '',
    certification: certification
      ? {
          status: certification.status,
          certificateNumber: certification.certificateNumber ?? '',
          issuedAt: certification.issuedAt?.slice(0, 10) ?? '',
          notes: certification.notes ?? '',
        }
      : null,
  }
}

const headers = (assignmentId: string) => ({ 'x-organization-assignment-id': assignmentId })

// "mine" is for the Mentor and "county" for the County Mentor. The newest comes first.
// Gives null when the backend does not have submissions yet, so the screens stay hidden.
export async function getCohortSubmissions(list: 'mine' | 'county', assignmentId: string): Promise<CohortSubmission[] | null> {
  try {
    const { data } = await backendRequest<ApiSubmission[]>(`/emonc/cohorts/submissions/${list}`, { headers: headers(assignmentId) })
    return data.map(toSubmission).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
  } catch (error) {
    if (error instanceof AuthError && error.status === 404) return null
    throw error
  }
}

function send(path: string, method: 'POST' | 'PATCH', body: object, assignmentId: string) {
  return backendRequest<unknown>(path, { method, headers: headers(assignmentId), body: JSON.stringify(body) })
}

export function submitCohort(cohortId: string, notes: string, assignmentId: string) {
  return send(`/emonc/cohorts/${encodeURIComponent(cohortId)}/submissions`, 'POST', { notes: notes.trim() || undefined }, assignmentId)
}

export function reviewCohortSubmission(id: string, status: 'APPROVED' | 'RETURNED', comments: string, assignmentId: string) {
  return send(
    `/emonc/cohorts/submissions/${encodeURIComponent(id)}/review`,
    'PATCH',
    { status, reviewComments: comments.trim() || undefined },
    assignmentId,
  )
}

export function recordCertification(id: string, values: Certification, assignmentId: string) {
  const isCertified = values.status === 'CERTIFIED'
  return send(
    `/emonc/cohorts/submissions/${encodeURIComponent(id)}/certification`,
    'PATCH',
    {
      status: values.status,
      // Only a certified mentor has a certificate.
      certificateNumber: isCertified ? values.certificateNumber.trim() : undefined,
      issuedAt: isCertified ? values.issuedAt : undefined,
      notes: values.notes.trim() || undefined,
    },
    assignmentId,
  )
}
