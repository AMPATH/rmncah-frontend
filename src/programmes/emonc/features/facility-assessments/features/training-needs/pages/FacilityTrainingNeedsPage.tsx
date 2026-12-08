import { useMemo } from 'react'

import type {
  AssessmentFinding,
  AssessmentRecommendation,
  RecommendationPriority,
} from '../../findings/data/findings.types'

import '../styles/training-needs.scss'

export type NeedClassification = 'UNREVIEWED' | 'TRAINING' | 'NON_TRAINING'

export interface TrainingNeedDraft {
  classification: NeedClassification
  competencyArea: string
  targetStaff: string
  priority: RecommendationPriority
  rationale: string
  proposedIntervention: string
}

interface FacilityTrainingNeedsPageProps {
  facilityId: string
  facilityName: string
  assessmentId: string
  recommendations: AssessmentRecommendation[]
  findings: AssessmentFinding[]
  drafts: Record<string, TrainingNeedDraft>
  onDraftChange: (recommendationId: string, draft: TrainingNeedDraft) => void
}

export const createTrainingNeedDraft = (
  recommendation: AssessmentRecommendation,
): TrainingNeedDraft => ({
  classification: 'UNREVIEWED',
  competencyArea: '',
  targetStaff: '',
  priority: recommendation.priority,
  rationale: '',
  proposedIntervention: '',
})

function isTrainingNeedReady(
  draft?: TrainingNeedDraft,
): boolean {
  return Boolean(
    draft &&
      draft.classification === 'TRAINING' &&
      draft.competencyArea.trim() &&
      draft.targetStaff.trim() &&
      draft.rationale.trim() &&
      draft.proposedIntervention.trim(),
  )
}

export default function FacilityTrainingNeedsPage({
  facilityId,
  facilityName,
  assessmentId,
  recommendations,
  findings,
  drafts,
  onDraftChange,
}: FacilityTrainingNeedsPageProps) {

  const trainingCount = Object.values(drafts).filter(
    (draft) => draft.classification === 'TRAINING',
  ).length

  const nonTrainingCount = Object.values(drafts).filter(
    (draft) => draft.classification === 'NON_TRAINING',
  ).length

  const unreviewedCount = recommendations.length -
    trainingCount -
    nonTrainingCount

  const trainingNeeds = useMemo(
    () =>
      recommendations.filter(
        (recommendation) =>
          drafts[recommendation.id]?.classification === 'TRAINING',
      ),
    [recommendations, drafts],
  )

  const readyTrainingCount = trainingNeeds.filter(
    (recommendation) => isTrainingNeedReady(drafts[recommendation.id]),
  ).length

  const incompleteTrainingCount = trainingCount - readyTrainingCount

  function updateDraft(
    recommendationId: string,
    updates: Partial<TrainingNeedDraft>,
  ) {
    const recommendation = recommendations.find(
      (item) => item.id === recommendationId,
    )

    if (!recommendation) return

    onDraftChange(recommendationId, {
      ...(drafts[recommendationId] ?? createTrainingNeedDraft(recommendation)),
      ...updates,
    })
  }

  return (
    <section className="emonc-training-needs">
      <header className="emonc-training-needs__header">
        <div>
          <p className="emonc-training-needs__eyebrow">
            FACILITY ASSESSMENT / TRAINING NEEDS
          </p>
          <h2>Facility Training Needs Assessment</h2>
          <p>
            Review each recommendation and determine whether it requires staff
            training or a non-training intervention.
          </p>
          <small>
            {facilityName} · Assessment {assessmentId}
          </small>
        </div>
        <span className="emonc-training-needs__draft-label">
          Draft · Not saved to database
        </span>
      </header>

      <div className="emonc-training-needs__summary">
        <article>
          <span>Recommendations to review</span>
          <strong>{recommendations.length}</strong>
        </article>
        <article>
          <span>Training needs</span>
          <strong>{trainingCount}</strong>
        </article>
        <article>
          <span>Non-training interventions</span>
          <strong>{nonTrainingCount}</strong>
        </article>
        <article>
          <span>Not yet classified</span>
          <strong>{unreviewedCount}</strong>
        </article>
        <article>
          <span>Incomplete training needs</span>
          <strong>{incompleteTrainingCount}</strong>
        </article>
        <article>
          <span>Ready for plan consideration</span>
          <strong>{readyTrainingCount}</strong>
        </article>
      </div>

      <div className="emonc-training-needs__notice" role="note">
        These classifications are temporary working drafts in this page. They
        are not persisted and will be lost when you leave or reload this
        workspace.
      </div>

      {recommendations.length === 0 ? (
        <div className="emonc-training-needs__empty">
          <strong>No recommendations are available for this assessment.</strong>
          <p>
            Review the assessment findings and record recommendations before
            preparing the facility training needs assessment.
          </p>
        </div>
      ) : (
        <div className="emonc-training-needs__list">
          {recommendations.map((recommendation) => {
            const draft =
              drafts[recommendation.id] ?? createTrainingNeedDraft(recommendation)

            const finding = findings.find(
              (item) => item.id === recommendation.findingId,
            )

            return (
              <article
                className="emonc-training-needs__item"
                key={recommendation.id}
              >
                <div className="emonc-training-needs__item-heading">
                  <div>
                    <span>ASSESSMENT RECOMMENDATION</span>
                    <h3>{recommendation.title}</h3>
                    <p>{recommendation.description}</p>
                  </div>
                  <span className="emonc-training-needs__priority">
                    {recommendation.priority} priority
                  </span>
                </div>

                <div className="emonc-training-needs__source">
                  <span>Linked finding</span>
                  <strong>{finding?.title ?? 'Finding unavailable'}</strong>
                </div>

                {draft.classification === 'TRAINING' && (
                  <p
                    className={`emonc-training-needs__readiness ${
                      isTrainingNeedReady(draft) ? 'is-ready' : 'is-incomplete'
                    }`}
                    role="status"
                  >
                    {isTrainingNeedReady(draft)
                      ? 'Ready for facility training plan consideration'
                      : 'Incomplete: enter the competency area, target staff, rationale and proposed intervention.'}
                  </p>
                )}

                <label className="emonc-training-needs__classification">
                  Classification
                  <select
                    value={draft.classification}
                    onChange={(event) =>
                      updateDraft(recommendation.id, {
                        classification: event.target.value as NeedClassification,
                      })
                    }
                  >
                    <option value="UNREVIEWED">Select classification</option>
                    <option value="TRAINING">Training need</option>
                    <option value="NON_TRAINING">
                      Non-training intervention
                    </option>
                  </select>
                </label>

                {draft.classification === 'TRAINING' && (
                  <div className="emonc-training-needs__fields">
                    <label>
                      Clinical area / competency
                      <input
                        value={draft.competencyArea}
                        onChange={(event) =>
                          updateDraft(recommendation.id, {
                            competencyArea: event.target.value,
                          })
                        }
                        placeholder="e.g. Management of postpartum haemorrhage"
                      />
                    </label>

                    <label>
                      Target staff
                      <input
                        value={draft.targetStaff}
                        onChange={(event) =>
                          updateDraft(recommendation.id, {
                            targetStaff: event.target.value,
                          })
                        }
                        placeholder="e.g. Midwives, nurses, clinical officers"
                      />
                    </label>

                    <label>
                      Training priority
                      <select
                        value={draft.priority}
                        onChange={(event) =>
                          updateDraft(recommendation.id, {
                            priority: event.target.value as RecommendationPriority,
                          })
                        }
                      >
                        <option value="HIGH">High</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="LOW">Low</option>
                      </select>
                    </label>

                    <label className="emonc-training-needs__wide">
                      Reason for prioritisation
                      <textarea
                        rows={3}
                        value={draft.rationale}
                        onChange={(event) =>
                          updateDraft(recommendation.id, {
                            rationale: event.target.value,
                          })
                        }
                        placeholder="Explain the facility gap, its implications and why this competency is a priority."
                      />
                    </label>

                    <label className="emonc-training-needs__wide">
                      Proposed training intervention
                      <textarea
                        rows={3}
                        value={draft.proposedIntervention}
                        onChange={(event) =>
                          updateDraft(recommendation.id, {
                            proposedIntervention: event.target.value,
                          })
                        }
                        placeholder="Describe the proposed theory, practical, simulation or mentorship intervention."
                      />
                    </label>
                  </div>
                )}

                {draft.classification === 'NON_TRAINING' && (
                  <p className="emonc-training-needs__non-training">
                    This recommendation is excluded from the training needs
                    register. It remains a facility intervention to be managed
                    separately.
                  </p>
                )}
              </article>
            )
          })}
        </div>
      )}

      <footer className="emonc-training-needs__footer">
        <div>
          <strong>
            {readyTrainingCount} of {trainingNeeds.length} training needs ready
            for facility training plan consideration
          </strong>
          <p>
            {incompleteTrainingCount} training needs still require information.
            Facility reference: {facilityId}. Readiness here is a frontend
            completeness check, not approval or database persistence.
          </p>
        </div>
      </footer>
    </section>
  )
}
