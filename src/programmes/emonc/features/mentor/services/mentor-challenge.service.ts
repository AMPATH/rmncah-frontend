import { backendRequest } from '../../../../../app/auth/services/authApi'
import type {
  MentorActionRecord,
  MentorChallengeInput,
  MentorChallengeRecord,
} from '../types/mentor-challenge.types'

async function requestData<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await backendRequest<T>(path, options)
  return response.data
}

export async function getMentorChallenges(): Promise<MentorChallengeRecord[]> {
  const records = await requestData<MentorChallengeRecord[]>(
    '/emonc/challenges/mine',
  )

  if (!Array.isArray(records)) {
    throw new Error('The challenges service returned an invalid response.')
  }

  return records
}

export function reportChallenge(input: MentorChallengeInput) {
  return requestData<MentorChallengeRecord>('/emonc/challenges', { method: 'POST', body: JSON.stringify(input) })
}

// Only works while nobody has started to review it.
export function updateChallenge(id: string, input: MentorChallengeInput) {
  return requestData<MentorChallengeRecord>(`/emonc/challenges/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function getMyActions() {
  return requestData<MentorActionRecord[]>('/emonc/challenges/actions/assigned-to-me')
}

// Hands in an action, so the County Mentor can check it.
export function handInAction(id: string, completionNotes: string) {
  return requestData<MentorActionRecord>(`/emonc/challenges/actions/${encodeURIComponent(id)}/submit`, {
    method: 'POST',
    body: JSON.stringify({ completionNotes }),
  })
}
