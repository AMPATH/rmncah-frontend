import type { BackendFacilityAssessment } from './assessment-backend.types'

// The backend sends the score as text, e.g. "56.03".
export function scoreOf(assessment: BackendFacilityAssessment): number | null {
  if (assessment.overallScore === null) return null
  const score = Number(assessment.overallScore)
  return Number.isFinite(score) ? score : null
}

// The latest score, and how many points it changed since the visit before at the same facility.
// Assessments are newest first. Without a chosen facility, the facility of the latest one is used.
export function latestScores(assessments: BackendFacilityAssessment[], facilityId: string) {
  const scored = assessments.filter(
    (assessment) => scoreOf(assessment) !== null && (!facilityId || assessment.facilityId === facilityId),
  )
  const latest = scored[0] ?? null
  const before = scored.slice(1).find((assessment) => assessment.facilityId === latest.facilityId)
  const change = latest && before ? Math.round((scoreOf(latest)! - scoreOf(before)!) * 100) / 100 : null
  return { latest, change }
}
