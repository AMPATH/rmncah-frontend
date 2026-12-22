import { useEffect, useMemo, useState } from 'react'

import type {
  AssessmentFinding,
  AssessmentRecommendation,
  RecommendationPriority,
} from '../../findings/data/findings.types'

import {
  createTrainingNeedsAssessment,
  createTrainingNeedsItem,
  getPublishedTrainingModules,
  getTrainingNeedsByFacilityAssessment,
  isTrainingNeedsNotFound,
  submitTrainingNeedsAssessment,
  updateTrainingNeedsItem,
} from '../data/training-needs.client'

import {
  createTrainingNeedDraft,
  type NeedClassification,
  type TrainingNeedDraft,
  type TrainingNeedsAssessment,
  type TrainingNeedsItem,
  type TrainingNeedsModule,
} from '../data/training-needs.types'

import '../styles/training-needs.scss'

interface FacilityTrainingNeedsPageProps {
  facilityId: string
  facilityName: string
  assessmentId: string
  organizationAssignmentId: string
  recommendations: AssessmentRecommendation[]
  findings: AssessmentFinding[]
}

type DraftsByRecommendation = Record<string, TrainingNeedDraft>
type ItemsByRecommendation = Record<string, TrainingNeedsItem>

function splitValues(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function splitLines(value: string): string[] {
  return value
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean)
}

function mapItemToDraft(
  recommendation: AssessmentRecommendation,
  item?: TrainingNeedsItem,
): TrainingNeedDraft {
  if (!item) return createTrainingNeedDraft(recommendation)

  return {
    classification: item.classification ?? 'UNREVIEWED',
    competencyArea: (item.competencies ?? []).join(', '),
    targetStaff: (item.targetCadres ?? []).join(', '),
    priority: recommendation.priority,
    rationale: item.justification ?? '',
    proposedIntervention: item.interventionDetails ?? '',
    learningObjectives: (item.learningObjectives ?? []).join('\n'),
    trainingModuleIds: (item.trainingModules ?? []).map((module) => module.id),
  }
}

function mapAssessmentItems(
  items: TrainingNeedsItem[],
): ItemsByRecommendation {
  return Object.fromEntries(
    items.map((item) => [item.recommendationId, item]),
  )
}

function isTrainingNeedReady(draft?: TrainingNeedDraft): boolean {
  return Boolean(
    draft &&
      draft.classification === 'TRAINING' &&
      splitValues(draft.competencyArea).length > 0 &&
      splitValues(draft.targetStaff).length > 0 &&
      draft.trainingModuleIds.length > 0,
  )
}

function areTrainingNeedDraftsEqual(
  current: TrainingNeedDraft,
  saved: TrainingNeedDraft,
): boolean {
  return (
    current.classification === saved.classification &&
    current.competencyArea === saved.competencyArea &&
    current.targetStaff === saved.targetStaff &&
    current.priority === saved.priority &&
    current.rationale === saved.rationale &&
    current.proposedIntervention === saved.proposedIntervention &&
    current.learningObjectives === saved.learningObjectives &&
    current.trainingModuleIds.length === saved.trainingModuleIds.length &&
    current.trainingModuleIds.every((id) =>
      saved.trainingModuleIds.includes(id),
    )
  )
}

function isRecommendationReady(draft?: TrainingNeedDraft): boolean {
  if (!draft) return false

  if (draft.classification === 'TRAINING') {
    return isTrainingNeedReady(draft)
  }

  if (draft.classification === 'NON_TRAINING') {
    return Boolean(draft.proposedIntervention.trim())
  }

  return false
}

export default function FacilityTrainingNeedsPage({
  facilityId,
  facilityName,
  assessmentId,
  organizationAssignmentId,
  recommendations,
  findings,
}: FacilityTrainingNeedsPageProps) {
  const [assessment, setAssessment] =
    useState<TrainingNeedsAssessment | null>(null)
  const [items, setItems] = useState<ItemsByRecommendation>({})
  const [drafts, setDrafts] = useState<DraftsByRecommendation>({})
  const [modules, setModules] = useState<TrainingNeedsModule[]>([])
  const [moduleLoadError, setModuleLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [assessmentNotFound, setAssessmentNotFound] = useState(false)
  const [creatingAssessment, setCreatingAssessment] = useState(false)
  const [savingRecommendationId, setSavingRecommendationId] =
    useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let cancelled = false

    async function loadTrainingNeeds() {
      setLoading(true)
      setError('')
      setNotice('')
      setAssessment(null)
      setAssessmentNotFound(false)
      setItems({})
      setDrafts({})
      setModules([])
      setModuleLoadError('')

      try {
        if (!organizationAssignmentId.trim()) {
          throw new Error(
            'An active EmONC Mentor facility assignment is required.',
          )
        }

        const [assessmentResult, moduleResult] = await Promise.allSettled([
          getTrainingNeedsByFacilityAssessment(
            assessmentId,
            organizationAssignmentId,
          ),
          getPublishedTrainingModules(organizationAssignmentId),
        ])

        if (cancelled) return

        if (moduleResult.status === 'fulfilled') {
          setModules(moduleResult.value)
        } else {
          setModuleLoadError(
            moduleResult.reason instanceof Error
              ? moduleResult.reason.message
              : 'Unable to load published training modules.',
          )
        }

        if (assessmentResult.status === 'rejected') {
          if (isTrainingNeedsNotFound(assessmentResult.reason)) {
            setAssessmentNotFound(true)
            return
          }

          throw assessmentResult.reason
        }

        const loadedAssessment = assessmentResult.value
        const loadedItems = mapAssessmentItems(
          loadedAssessment.items ?? [],
        )

        setAssessment(loadedAssessment)
        setItems(loadedItems)
        setDrafts(
          Object.fromEntries(
            recommendations.map((recommendation) => [
              recommendation.id,
              mapItemToDraft(
                recommendation,
                loadedItems[recommendation.id],
              ),
            ]),
          ),
        )
      } catch (loadError) {
        if (cancelled) return

        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load the facility Training Needs assessment.',
        )
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadTrainingNeeds()

    return () => {
      cancelled = true
    }
  }, [assessmentId, organizationAssignmentId, recommendations])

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

  const readyRecommendationCount = recommendations.filter(
    (recommendation) => {
      const currentDraft = drafts[recommendation.id]
      const savedItem = items[recommendation.id]

      if (!currentDraft || !savedItem) return false

      return (
        isRecommendationReady(currentDraft) &&
        areTrainingNeedDraftsEqual(
          currentDraft,
          mapItemToDraft(recommendation, savedItem),
        )
      )
    },
  ).length

  const isSubmitted = assessment?.status === 'SUBMITTED'
  const canSubmit =
    Boolean(assessment) &&
    !isSubmitted &&
    recommendations.length > 0 &&
    readyRecommendationCount === recommendations.length

  function updateDraft(
    recommendationId: string,
    updates: Partial<TrainingNeedDraft>,
  ) {
    const recommendation = recommendations.find(
      (item) => item.id === recommendationId,
    )

    if (!recommendation || isSubmitted) return

    setDrafts((current) => ({
      ...current,
      [recommendationId]: {
        ...(current[recommendationId] ??
          createTrainingNeedDraft(recommendation)),
        ...updates,
      },
    }))
    setNotice('')
  }

  async function createAssessment() {
    if (creatingAssessment || assessment) return

    setCreatingAssessment(true)
    setError('')
    setNotice('')

    try {
      const createdAssessment = await createTrainingNeedsAssessment(
        { facilityAssessmentId: assessmentId },
        organizationAssignmentId,
      )

      setAssessment({
        ...createdAssessment,
        items: createdAssessment.items ?? [],
      })
      setItems({})
      setDrafts(
        Object.fromEntries(
          recommendations.map((recommendation) => [
            recommendation.id,
            createTrainingNeedDraft(recommendation),
          ]),
        ),
      )
      setAssessmentNotFound(false)
      setNotice('The facility Training Needs assessment has been created.')
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : 'Unable to create the Training Needs assessment.',
      )
    } finally {
      setCreatingAssessment(false)
    }
  }

  async function saveRecommendation(
    recommendation: AssessmentRecommendation,
  ) {
    if (!assessment || isSubmitted) return

    const draft = drafts[recommendation.id]

    if (!draft || !isRecommendationReady(draft)) {
      setError(
        'Complete the required fields before saving this recommendation.',
      )
      return
    }

    if (
      draft.classification !== 'TRAINING' &&
      draft.classification !== 'NON_TRAINING'
    ) {
      setError('Select a valid classification before saving.')
      return
    }

    setSavingRecommendationId(recommendation.id)
    setError('')
    setNotice('')

    const payload = {
      recommendationId: recommendation.id,
      classification: draft.classification,
      justification: draft.rationale.trim() || undefined,
      targetCadres:
        draft.classification === 'TRAINING'
          ? splitValues(draft.targetStaff)
          : undefined,
      competencies:
        draft.classification === 'TRAINING'
          ? splitValues(draft.competencyArea)
          : undefined,
      learningObjectives:
        draft.classification === 'TRAINING'
          ? splitLines(draft.learningObjectives)
          : undefined,
      interventionDetails:
        draft.proposedIntervention.trim() || undefined,
      trainingModuleIds:
        draft.classification === 'TRAINING'
          ? draft.trainingModuleIds
          : [],
    }

    try {
      const existingItem = items[recommendation.id]

      const savedItem = existingItem
        ? await updateTrainingNeedsItem(
            assessment.id,
            existingItem.id,
            payload,
            organizationAssignmentId,
          )
        : await createTrainingNeedsItem(
            assessment.id,
            payload,
            organizationAssignmentId,
          )

      setItems((current) => ({
        ...current,
        [recommendation.id]: savedItem,
      }))

      setDrafts((current) => ({
        ...current,
        [recommendation.id]: mapItemToDraft(
          recommendation,
          savedItem,
        ),
      }))

      setNotice(`Saved: ${recommendation.title}`)
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Unable to save this training needs item.',
      )
    } finally {
      setSavingRecommendationId(null)
    }
  }

  async function submitAssessment() {
    if (!assessment || !canSubmit || submitting) return

    setSubmitting(true)
    setError('')
    setNotice('')

    try {
      const submittedAssessment = await submitTrainingNeedsAssessment(
        assessment.id,
        organizationAssignmentId,
      )

      setAssessment(submittedAssessment)
      setNotice('The facility Training Needs assessment was submitted.')
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Unable to submit the Training Needs assessment.',
      )
    } finally {
      setSubmitting(false)
    }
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
          {loading
            ? 'Loading'
            : isSubmitted
              ? 'Submitted'
              : assessment
                ? 'Draft · Saved to database'
                : 'Not available'}
        </span>
      </header>

      {error && (
        <div className="emonc-training-needs__notice" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="emonc-training-needs__notice" role="status">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="emonc-training-needs__empty" role="status">
          Loading facility Training Needs assessment…
        </div>
      ) : assessmentNotFound ? (
        <div className="emonc-training-needs__empty">
          <strong>Training Needs assessment not yet created.</strong>
          <p>
            Create the assessment to record and save the training needs linked
            to this facility assessment.
          </p>
          <button
            type="button"
            className="emonc-training-needs__create"
            disabled={creatingAssessment}
            onClick={() => void createAssessment()}
          >
            {creatingAssessment
              ? 'Creating…'
              : 'Create Training Needs assessment'}
          </button>
        </div>
      ) : error && !assessment ? (
        <div className="emonc-training-needs__empty">
          <strong>Training Needs assessment unavailable.</strong>
          <p>
            The assessment could not be loaded. Correct the issue and reopen
            this tab to try again.
          </p>
        </div>
      ) : (
        <>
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
              <span>Ready for submission</span>
              <strong>{readyRecommendationCount}</strong>
            </article>
          </div>

          <div className="emonc-training-needs__notice" role="note">
            Changes are saved to the backend when you select Save for each
            recommendation. All recommendations must be classified and meet
            their required fields before submission.
          </div>

          {recommendations.length === 0 ? (
            <div className="emonc-training-needs__empty">
              <strong>
                No recommendations are available for this assessment.
              </strong>
              <p>
                Review the assessment findings and record recommendations
                before preparing the facility Training Needs assessment.
              </p>
            </div>
          ) : (
            <div className="emonc-training-needs__list">
              {recommendations.map((recommendation) => {
                const draft =
                  drafts[recommendation.id] ??
                  createTrainingNeedDraft(recommendation)

                const finding = findings.find(
                  (item) => item.id === recommendation.findingId,
                )

                const savedItem = items[recommendation.id]
                const ready = isRecommendationReady(draft)
                const saving =
                  savingRecommendationId === recommendation.id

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

                    <p
                      className={`emonc-training-needs__readiness ${
                        ready && savedItem
                          ? 'is-ready'
                          : 'is-incomplete'
                      }`}
                      role="status"
                    >
                      {savedItem
                        ? ready
                          ? 'Saved and ready for submission'
                          : 'Saved, but required information needs to be completed and saved again'
                        : 'Not yet saved'}
                    </p>

                    <label className="emonc-training-needs__classification">
                      Classification
                      <select
                        value={draft.classification}
                        disabled={isSubmitted || saving}
                        onChange={(event) =>
                          updateDraft(recommendation.id, {
                            classification: event.target.value as NeedClassification,
                          })
                        }
                      >
                        <option value="UNREVIEWED">
                          Select classification
                        </option>
                        <option value="TRAINING">Training need</option>
                        <option value="NON_TRAINING">
                          Non-training intervention
                        </option>
                      </select>
                    </label>

                    {draft.classification === 'TRAINING' && (
                      <div className="emonc-training-needs__fields">
                        <label>
                          Clinical area / competencies
                          <input
                            value={draft.competencyArea}
                            disabled={isSubmitted || saving}
                            onChange={(event) =>
                              updateDraft(recommendation.id, {
                                competencyArea: event.target.value,
                              })
                            }
                            placeholder="Enter competencies separated by commas"
                          />
                        </label>

                        <label>
                          Target staff / cadres
                          <input
                            value={draft.targetStaff}
                            disabled={isSubmitted || saving}
                            onChange={(event) =>
                              updateDraft(recommendation.id, {
                                targetStaff: event.target.value,
                              })
                            }
                            placeholder="e.g. Midwives, nurses, clinical officers"
                          />
                        </label>

                        <label>
                          Recommendation priority
                          <select
                            value={draft.priority}
                            disabled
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
                          Published training modules
                          {moduleLoadError ? (
                            <span role="alert">
                              Published training modules could not be loaded:
                              {' '}{moduleLoadError}
                            </span>
                          ) : modules.length === 0 ? (
                            <span>
                              No published training modules are available.
                            </span>
                          ) : (
                            <select
                              multiple
                              value={draft.trainingModuleIds}
                              disabled={isSubmitted || saving}
                              onChange={(event) =>
                                updateDraft(recommendation.id, {
                                  trainingModuleIds: Array.from(
                                    event.target.selectedOptions,
                                    (option) => option.value,
                                  ),
                                })
                              }
                              size={Math.min(Math.max(modules.length, 3), 7)}
                            >
                              {modules.map((module) => (
                                <option key={module.id} value={module.id}>
                                  {module.title}
                                </option>
                              ))}
                            </select>
                          )}
                          <small>
                            Select at least one published module. Use Ctrl or
                            Cmd to select multiple modules.
                          </small>
                        </label>

                        <label className="emonc-training-needs__wide">
                          Reason for prioritisation
                          <textarea
                            rows={3}
                            value={draft.rationale}
                            disabled={isSubmitted || saving}
                            onChange={(event) =>
                              updateDraft(recommendation.id, {
                                rationale: event.target.value,
                              })
                            }
                            placeholder="Explain the facility gap and why this competency is a priority."
                          />
                        </label>

                        <label className="emonc-training-needs__wide">
                          Learning objectives
                          <textarea
                            rows={3}
                            value={draft.learningObjectives}
                            disabled={isSubmitted || saving}
                            onChange={(event) =>
                              updateDraft(recommendation.id, {
                                learningObjectives: event.target.value,
                              })
                            }
                            placeholder="Enter one learning objective per line."
                          />
                        </label>

                        <label className="emonc-training-needs__wide">
                          Proposed training intervention
                          <textarea
                            rows={3}
                            value={draft.proposedIntervention}
                            disabled={isSubmitted || saving}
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
                      <div className="emonc-training-needs__fields">
                        <p className="emonc-training-needs__non-training emonc-training-needs__wide">
                          This recommendation is excluded from the training
                          module register. Record the non-training intervention
                          required to address it.
                        </p>
                        <label className="emonc-training-needs__wide">
                          Non-training intervention details
                          <textarea
                            rows={4}
                            value={draft.proposedIntervention}
                            disabled={isSubmitted || saving}
                            onChange={(event) =>
                              updateDraft(recommendation.id, {
                                proposedIntervention: event.target.value,
                              })
                            }
                            placeholder="Describe the equipment, staffing, infrastructure, supplies or other intervention required."
                          />
                        </label>
                        <label className="emonc-training-needs__wide">
                          Justification
                          <textarea
                            rows={3}
                            value={draft.rationale}
                            disabled={isSubmitted || saving}
                            onChange={(event) =>
                              updateDraft(recommendation.id, {
                                rationale: event.target.value,
                              })
                            }
                            placeholder="Explain why this is not a training need."
                          />
                        </label>
                      </div>
                    )}

                    {!isSubmitted && (
                      <button
                        type="button"
                        className="emonc-training-needs__save"
                        disabled={
                          saving ||
                          !ready ||
                          savingRecommendationId !== null
                        }
                        onClick={() =>
                          void saveRecommendation(recommendation)
                        }
                      >
                        {saving
                          ? 'Saving…'
                          : savedItem
                            ? 'Save changes'
                            : 'Save recommendation'}
                      </button>
                    )}

                    {savedItem && (
                      <small>
                        Last saved item: {savedItem.id}
                      </small>
                    )}
                  </article>
                )
              })}
            </div>
          )}

          <footer className="emonc-training-needs__footer">
            <div>
              <strong>
                {readyRecommendationCount} of {recommendations.length}{' '}
                recommendations saved and ready
              </strong>
              <p>
                {incompleteTrainingCount} training needs still require
                information. Facility reference: {facilityId}.
              </p>
            </div>

            {isSubmitted ? (
              <strong>Assessment submitted</strong>
            ) : (
              <button
                type="button"
                className="emonc-training-needs__submit"
                disabled={!canSubmit || submitting}
                onClick={() => void submitAssessment()}
              >
                {submitting
                  ? 'Submitting…'
                  : 'Submit Training Needs assessment'}
              </button>
            )}
          </footer>
        </>
      )}
    </section>
  )
}
