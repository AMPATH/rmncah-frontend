export interface CountyMentorProgressSummary {
  mentorId: string
  mentorName: string
  totalCohorts: number
  totalMentees: number
  averageProgress: number
}

export interface CountyMenteeProgress {
  progressId: string
  menteeId: string
  menteeName: string
  mentorId: string
  mentorName: string
  cohortId: string
  assignmentId: string
  progressPercentage: number
  status: string
  startedAt: string | null
  completedAt: string | null
}

export interface CountyProgressResponse {
  totalMentors: number
  totalMentees: number
  mentorSummaries: CountyMentorProgressSummary[]
  menteeProgress: CountyMenteeProgress[]
}