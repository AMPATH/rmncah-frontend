import { requestData } from './mentee.service.ts'

// Requests to move to another mentor at the same facility.

export type TransferReason = 'MENTOR CHALLENGE' | 'RELOCATION' | 'PERSONAL CIRCUMSTANCES' | 'HEALTH' | 'OTHER'

type ApiTransferStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

interface ApiTransfer {
  id: string
  reason: TransferReason
  description: string
  status: ApiTransferStatus
  reviewedAt: string | null
  reviewComments: string | null
  createdAt: string
  currentCohort?: { id: string; name: string } | null
  approvedCohort?: {
    id: string
    name: string
    mentor?: { firstName: string; lastName: string } | null
  } | null
}

export type TransferStatus = 'Waiting' | 'Approved' | 'Not approved'

export interface MentorTransfer {
  id: string
  reason: TransferReason
  reasonLabel: string
  description: string
  status: TransferStatus
  fromCohort: string
  // Where the mentee was moved, once approved.
  toCohort: string | null
  newMentor: string | null
  requestedAt: string
  reviewedAt: string | null
  reviewComments: string | null
}

export const transferReasons: { value: TransferReason; label: string }[] = [
  { value: 'MENTOR CHALLENGE', label: 'A challenge with my mentor' },
  { value: 'RELOCATION', label: 'I am moving' },
  { value: 'PERSONAL CIRCUMSTANCES', label: 'Personal circumstances' },
  { value: 'HEALTH', label: 'Health' },
  { value: 'OTHER', label: 'Other' },
]

const statuses: Record<ApiTransferStatus, TransferStatus> = {
  PENDING: 'Waiting',
  APPROVED: 'Approved',
  REJECTED: 'Not approved',
}

export function toTransfer(item: ApiTransfer): MentorTransfer {
  const mentor = item.approvedCohort?.mentor
  return {
    id: item.id,
    reason: item.reason,
    reasonLabel: transferReasons.find((option) => option.value === item.reason)?.label ?? 'Other',
    description: item.description,
    status: statuses[item.status] ?? 'Waiting',
    fromCohort: item.currentCohort?.name ?? '',
    toCohort: item.approvedCohort?.name ?? null,
    newMentor: mentor ? `${mentor.firstName} ${mentor.lastName}`.trim() : null,
    requestedAt: item.createdAt,
    reviewedAt: item.reviewedAt,
    reviewComments: item.reviewComments,
  }
}

export async function getMentorTransfers(): Promise<MentorTransfer[]> {
  return (await requestData<ApiTransfer[]>('/emonc/cohorts/transfers/mine')).map(toTransfer)
}

export async function requestMentorTransfer(reason: TransferReason, description: string): Promise<MentorTransfer> {
  return toTransfer(
    await requestData<ApiTransfer>('/emonc/cohorts/transfers', {
      method: 'POST',
      body: JSON.stringify({ reason, description }),
    }),
  )
}
