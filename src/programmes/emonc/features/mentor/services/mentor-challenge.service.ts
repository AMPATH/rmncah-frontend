import { backendRequest } from '../../../../../app/auth/services/authApi'
import type {
  CreateMentorChallengePayload,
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

export function createMentorChallenge(
  payload: CreateMentorChallengePayload,
): Promise<MentorChallengeRecord> {
  return requestData<MentorChallengeRecord>('/emonc/challenges', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
