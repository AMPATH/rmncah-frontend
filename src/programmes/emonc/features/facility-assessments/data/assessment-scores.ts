import type { BackendFacilityAssessment } from './assessment-backend.types'

export function scoreOf(assessment: BackendFacilityAssessment): number | null {
  if (assessment.overallScore === null) return null
  const score = Number(assessment.overallScore)
  return Number.isFinite(score) ? score : null
}

export function latestScores(assessments: BackendFacilityAssessment[], facilityId: string) {
  const scored = assessments.filter(
    (assessment) => scoreOf(assessment) !== null && (!facilityId || assessment.facilityId === facilityId),
  )
  const latest = scored[0] ?? null
  const before = scored.slice(1).find((assessment) => assessment.facilityId === latest.facilityId)
  const change = latest && before ? Math.round((scoreOf(latest)! - scoreOf(before)!) * 100) / 100 : null
  return { latest, change }
}
