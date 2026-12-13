import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

import type {
  MentorFeedbackRecord,
} from '../types/mentor-feedback.types.ts'

async function requestData<T>(path: string): Promise<T> {
  const response = await backendRequest<T>(path)
  return response.data
}

export async function getMentorFeedback(): Promise<MentorFeedbackRecord[]> {
  const feedback = await requestData<MentorFeedbackRecord[]>(
    '/emonc/feedback/mine',
  )

  if (!Array.isArray(feedback)) {
    throw new Error(
      'The feedback service returned an invalid response.',
    )
  }

  return feedback
}