import type { MentorAssignedMentee, MentorMenteeAttempt } from '../types/mentor.types'

export interface AssessmentResult {
  id: string
  menteeId: string
  menteeName: string
  title: string
  type: string | null
  moduleTitle: string
  cohortName: string
  // PASSED, FAILED or IN_PROGRESS. Once passed, it cannot be taken again.
  status: string
  // The newest first.
  attempts: MentorMenteeAttempt[]
}

const ORDER = ['FAILED', 'IN_PROGRESS', 'PASSED']

// One result for each quiz or exam a mentee has taken. Those not passed yet come first.
export function toAssessmentResults(mentees: MentorAssignedMentee[]): AssessmentResult[] {
  const results = new Map<string, AssessmentResult>()

  for (const mentee of mentees) {
    for (const module of mentee.modules) {
      for (const attempt of module.attempts) {
        const id = `${module.id}:${attempt.assessmentId}`
        const result = results.get(id) ?? {
          id,
          menteeId: mentee.id,
          menteeName: mentee.name,
          title: attempt.title,
          type: attempt.type,
          moduleTitle: module.title,
          cohortName: module.cohortName,
          status: '',
          attempts: [],
        }
        result.attempts.push(attempt)
        results.set(id, result)
      }
    }
  }

  return [...results.values()]
    .map((result) => {
      const attempts = result.attempts.sort((a, b) => b.attemptNumber - a.attemptNumber)
      return { ...result, attempts, status: attempts[0].status }
    })
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.menteeName.localeCompare(b.menteeName))
}

// An unfinished attempt is stored with a score of 0, which is not a result.
export function scoreOf(attempt: { status: string; score: number | string | null }): number | null {
  return ['PASSED', 'FAILED'].includes(attempt.status) && attempt.score !== null ? Number(attempt.score) : null
}
