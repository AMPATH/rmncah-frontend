
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@carbon/react";

import { useAuth } from "../../../../../app/auth/hooks/useAuth";

import AssessmentSectionDispatcher from "../components/AssessmentSectionDispatcher";
import AssessmentHistory from "../components/AssessmentHistory";
import DeleteDraftAssessmentModal from "../components/DeleteDraftAssessmentModal";
import AssessmentFindingsPage from "../features/findings/pages/AssessmentFindingsPage";

import {
  createBackendAssessment,
  deleteBackendDraftAssessment,
  getBackendAssessment,
  getBackendAssessmentTemplate,
  getBackendFacilityAssessmentHistory,
  getBackendSectionResponses,
  saveBackendSectionResponses,
  submitBackendAssessment,
} from "../data/assessment-backend.client";

import type {
  BackendAssessmentResponse,
  BackendAssessmentSection,
  BackendAssessmentTemplate,
  BackendFacilityAssessment,
  MentorAssignedFacility,
} from "../data/assessment-backend.types";

import "../styles/facility-assessments.scss";

interface FacilityAssessmentsPageProps {
  title: string;
}

type AnswersBySection = Record<string, Record<string, unknown>>;
type AssessmentWorkspaceView = "assessment" | "findings";

interface SubmissionIssue {
  sectionId: string;
  sectionTitle: string;
  unansweredRequiredQuestions: string[];
  validationErrors: string[];
}

function getSubmissionIssues(error: unknown): SubmissionIssue[] {
  if (!error || typeof error !== "object") {
    return [];
  }

  const responseBody = (error as { responseBody?: unknown }).responseBody;

  if (!responseBody || typeof responseBody !== "object") {
    return [];
  }

  const incompleteSections = (responseBody as {
    incompleteSections?: unknown;
  }).incompleteSections;

  if (!Array.isArray(incompleteSections)) {
    return [];
  }

  return incompleteSections
    .filter(
      (section): section is Record<string, unknown> =>
        Boolean(section) && typeof section === "object",
    )
    .map((section) => ({
      sectionId: String(section.sectionId ?? ""),
      sectionTitle: String(section.sectionTitle ?? "Assessment section"),
      unansweredRequiredQuestions: Array.isArray(
        section.unansweredRequiredQuestions,
      )
        ? section.unansweredRequiredQuestions.map(String)
        : [],
      validationErrors: Array.isArray(section.validationErrors)
        ? section.validationErrors.map((item) =>
            typeof item === "string"
              ? item
              : String(item ?? "An answer is invalid."),
          )
        : [],
    }));
}

function formatDate(value?: string | null): string {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function hasValue(value: unknown): boolean {
  if (typeof value === "string") {
    return value.trim().length > 0;
  }

  if (typeof value === "number") {
    return Number.isFinite(value);
  }

  if (typeof value === "boolean") {
    return true;
  }

  if (Array.isArray(value)) {
    return value.length > 0;
  }

  if (value && typeof value === "object") {
    return Object.values(value as Record<string, unknown>).some(hasValue);
  }

  return value !== null && value !== undefined;
}

function getAnswerableQuestions(section: BackendAssessmentSection) {
  return [...section.questions]
    .filter((question) => question.isAnswerable)
    .sort((a, b) => a.order - b.order);
}

/**
 * Return every section supplied by the active database template.
 * Section order and question order follow the database.
 */
function getAssessmentSections(
  assessmentTemplate?: BackendAssessmentTemplate | null,
): BackendAssessmentSection[] {
  if (!assessmentTemplate) return [];

  return assessmentTemplate.sections
    .map((section) => ({
      ...section,
      questions: [...section.questions].sort((a, b) => a.order - b.order),
    }))
    .sort((a, b) => a.order - b.order);
}

function getSectionProgress(
  section: BackendAssessmentSection,
  answers: Record<string, unknown>,
) {
  const questions = getAnswerableQuestions(section);

  const answered = questions.filter((question) =>
    hasValue(answers[question.id]),
  ).length;

  return {
    answered,
    total: questions.length,
    unanswered: questions.length - answered,
  };
}

function getAssessmentProgress(
  sections: BackendAssessmentSection[],
  answers: AnswersBySection,
) {
  return sections.reduce(
    (total, section) => {
      const progress = getSectionProgress(section, answers[section.id] ?? {});

      return {
        answered: total.answered + progress.answered,
        total: total.total + progress.total,
      };
    },
    { answered: 0, total: 0 },
  );
}

function getAssessmentStatusLabel(status: string): string {
  switch (status) {
    case "DRAFT":
      return "Draft";
    case "SUBMITTED":
      return "Submitted";
    case "COMPLETED":
      return "Completed";
    default:
      return status;
  }
}

function getResponseAnswers(
  responses: BackendAssessmentResponse[],
): Record<string, unknown> {
  return responses.reduce<Record<string, unknown>>((answers, response) => {
    answers[response.questionId] = response.answer;
    return answers;
  }, {});
}

/**
 * Resolve the signed-in user's EmONC Mentor assignment
 * for one specific facility.
 *
 * The assignment must match:
 * - Facility level
 * - Facility ID
 * - MENTOR role
 * - EMONC module
 */
function getMentorAssignmentForFacility(
  user: {
    places?: {
      organizationAssignmentId: string;
      level: string;
      place: { id: string; name: string } | null;
      roles: { code: string; module: string }[];
    }[];
  } | null,
  assessmentFacilityId: string,
): string | null {
  const assignment = user?.places?.find(
    (place) =>
      place.level === "FACILITY" &&
      place.place?.id === assessmentFacilityId &&
      place.roles.some(
        (role) => role.code === "MENTOR" && role.module === "EMONC",
      ),
  );

  return assignment?.organizationAssignmentId ?? null;
}

/**
 * Build the facility selector from authenticated EmONC Mentor assignments.
 *
 * No generic facilities endpoint is called.
 * Facility names and IDs come directly from the signed-in user's places.
 */
function getMentorAssignedFacilities(
  user: {
    places?: {
      organizationAssignmentId: string;
      level: string;
      place: { id: string; name: string } | null;
      roles: { code: string; module: string }[];
    }[];
  } | null,
): MentorAssignedFacility[] {
  if (!user?.places) return [];

  return user.places
    .filter(
      (assignment) =>
        assignment.level === "FACILITY" &&
        assignment.place !== null &&
        assignment.organizationAssignmentId.trim().length > 0 &&
        assignment.roles.some(
          (role) => role.code === "MENTOR" && role.module === "EMONC",
        ),
    )
    .map((assignment) => ({
      id: assignment.place!.id,
      name: assignment.place!.name,
      organizationAssignmentId: assignment.organizationAssignmentId,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export default function FacilityAssessmentsPage({
  title,
}: FacilityAssessmentsPageProps) {
  const { state } = useAuth();
  const user = state.status === "signedIn" ? state.user : null;

  const activeFacilities = useMemo(
    () => getMentorAssignedFacilities(user),
    [user],
  );

  const [template, setTemplate] = useState<BackendAssessmentTemplate | null>(
    null,
  );

  const [assessments, setAssessments] = useState<BackendFacilityAssessment[]>(
    [],
  );

  const [selectedAssessment, setSelectedAssessment] =
    useState<BackendFacilityAssessment | null>(null);

  const [answersBySection, setAnswersBySection] = useState<AnswersBySection>(
    {},
  );

  // Tracks edited sections independently of whether they contain answers.
  // This allows an explicitly empty response array to clear saved answers.
  const [dirtySectionIds, setDirtySectionIds] = useState<Set<string>>(
    new Set(),
  );

  const [selectedSectionIndex, setSelectedSectionIndex] = useState(0);

  const [workspaceView, setWorkspaceView] =
    useState<AssessmentWorkspaceView>("assessment");

  const [facilityId, setFacilityId] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadingAssessment, setLoadingAssessment] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [submissionIssues, setSubmissionIssues] = useState<SubmissionIssue[]>(
    [],
  );

  // Draft deletion state
  const [assessmentToDelete, setAssessmentToDelete] =
    useState<BackendFacilityAssessment | null>(null);

  const [deletingAssessment, setDeletingAssessment] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const sections = useMemo(() => {
    const assessmentTemplate = selectedAssessment?.template ?? template;

    return getAssessmentSections(assessmentTemplate);
  }, [selectedAssessment?.template, template]);

  const selectedFacility = useMemo(
    () =>
      activeFacilities.find(
        (facility) => facility.id === selectedAssessment?.facilityId,
      ),
    [activeFacilities, selectedAssessment],
  );

  const facilityForDeletion = useMemo(
    () =>
      activeFacilities.find(
        (facility) => facility.id === assessmentToDelete?.facilityId,
      ),
    [activeFacilities, assessmentToDelete],
  );

  const currentSection = sections[selectedSectionIndex];

  const currentAnswers = currentSection
    ? (answersBySection[currentSection.id] ?? {})
    : {};

  const overallProgress = getAssessmentProgress(sections, answersBySection);

  const currentSectionProgress = currentSection
    ? getSectionProgress(currentSection, currentAnswers)
    : { answered: 0, total: 0, unanswered: 0 };

  const readOnly =
    selectedAssessment !== null && selectedAssessment.status !== "DRAFT";

  // Resolve the exact assignment for the selected assessment.
  // This assignment is used for findings and assessment requests.
  const findingsAssignmentId = useMemo(() => {
    if (!selectedAssessment) return null;

    return getMentorAssignmentForFacility(
      user,
      selectedAssessment.facilityId,
    );
  }, [user, selectedAssessment]);

  const loadHistory = useCallback(
    async (
      facilityList: MentorAssignedFacility[],
    ): Promise<BackendFacilityAssessment[]> => {
      setHistoryError("");

      if (facilityList.length === 0) {
        return [];
      }

      const results = await Promise.allSettled(
        facilityList.map((facility) =>
          getBackendFacilityAssessmentHistory(
            facility.id,
            facility.organizationAssignmentId,
          ),
        ),
      );

      const failedFacilities: string[] = [];

      const records = results.flatMap((result, index) => {
        if (result.status === "fulfilled") {
          return result.value;
        }

        failedFacilities.push(facilityList[index].name);
        return [];
      });

      if (failedFacilities.length > 0) {
        setHistoryError(
          `Unable to load assessment history for: ${failedFacilities.join(
            ", ",
          )}. Other facilities' records are shown where available.`,
        );
      }

      return records.sort(
        (a, b) =>
          new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
      );
    },
    [],
  );

  const refreshHistory = useCallback(async () => {
    const records = await loadHistory(activeFacilities);
    setAssessments(records);
  }, [activeFacilities, loadHistory]);

  function canDeleteAssessment(
    assessment: BackendFacilityAssessment,
  ): boolean {
    return (
      assessment.status === "DRAFT" &&
      Boolean(
        getMentorAssignmentForFacility(user, assessment.facilityId),
      )
    );
  }

  function requestDeleteAssessment(assessment: BackendFacilityAssessment) {
    if (assessment.status !== "DRAFT") {
      return;
    }

    if (!canDeleteAssessment(assessment)) {
      setError(
        "Only the EmONC Mentor assigned to this facility can delete its unfinished assessments.",
      );
      return;
    }

    setError("");
    setDeleteError("");
    setAssessmentToDelete(assessment);
  }

  function closeDeleteModal() {
    if (deletingAssessment) return;

    setAssessmentToDelete(null);
    setDeleteError("");
  }

  async function confirmDeleteAssessment() {
    if (!assessmentToDelete || deletingAssessment) {
      return;
    }

    if (assessmentToDelete.status !== "DRAFT") {
      setDeleteError("Only unfinished draft assessments can be deleted.");
      return;
    }

    const assignmentId = getMentorAssignmentForFacility(
      user,
      assessmentToDelete.facilityId,
    );

    if (!assignmentId) {
      setDeleteError(
        "Your EmONC Mentor assignment for this facility could not be found. The assessment has not been deleted.",
      );
      return;
    }

    setDeletingAssessment(true);
    setDeleteError("");

    try {
      await deleteBackendDraftAssessment(
        assessmentToDelete.id,
        assignmentId,
      );

      setAssessmentToDelete(null);
      setDeleteError("");

      await refreshHistory();
    } catch (deleteFailure) {
      setDeleteError(
        deleteFailure instanceof Error
          ? deleteFailure.message
          : "Unable to delete this draft assessment. Please try again.",
      );
    } finally {
      setDeletingAssessment(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function load() {
      // Defer state updates until after the effect has completed.
      await Promise.resolve();

      if (!active) return;

      setLoading(true);
      setError("");
      setHistoryError("");
      setSubmissionIssues([]);

      if (!user) {
        setTemplate(null);
        setAssessments([]);
        setLoading(false);
        setError("Sign in with an EmONC Mentor account to access Facility Assessments.");
        return;
      }

      try {
        const activeTemplate = await getBackendAssessmentTemplate();

        if (!active) return;

        setTemplate(activeTemplate);

        const histories = await loadHistory(activeFacilities);

        if (!active) return;

        setAssessments(histories);
      } catch (loadError) {
        if (!active) return;

        setTemplate(null);
        setAssessments([]);
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load Facility Assessment data.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [user, activeFacilities, loadHistory]);

  async function startAssessment() {
    if (!facilityId) {
      setError("Select a facility before starting an assessment.");
      return;
    }

    const assignmentId = getMentorAssignmentForFacility(user, facilityId);

    if (!assignmentId) {
      setError(
        "You do not have an active EmONC Mentor assignment for the selected facility.",
      );
      return;
    }

    setSaving(true);
    setError("");
    setSubmissionIssues([]);
    setDirtySectionIds(new Set());

    try {
      const created = await createBackendAssessment(
        facilityId,
        assignmentId,
      );

      await openAssessment(created);
      await refreshHistory();
    } catch (startError) {
      setError(
        startError instanceof Error
          ? startError.message
          : "Unable to start the assessment.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function openAssessment(assessment: BackendFacilityAssessment) {
    setLoadingAssessment(true);
    setError("");
    setSubmissionIssues([]);
    setDirtySectionIds(new Set());

    try {
      const assignmentId = getMentorAssignmentForFacility(
        user,
        assessment.facilityId,
      );

      if (!assignmentId) {
        throw new Error(
          "You do not have an active EmONC Mentor assignment for this assessment's facility.",
        );
      }

      const detailedAssessment = await getBackendAssessment(
        assessment.id,
        assignmentId,
      );

      const assessmentTemplate = detailedAssessment.template;

      if (!assessmentTemplate) {
        throw new Error(
          "The assessment template could not be loaded. Please check that the backend returns the assessment template with its sections.",
        );
      }

      if (assessmentTemplate.id !== detailedAssessment.templateId) {
        throw new Error(
          "The loaded template does not match this assessment. Please refresh and try again.",
        );
      }

      const assessmentSections = getAssessmentSections(assessmentTemplate);

      if (assessmentSections.length === 0) {
        throw new Error(
          "No assessment sections were found for this assessment template.",
        );
      }

      const responseEntries = await Promise.all(
        assessmentSections.map(async (section) => {
          const responses = await getBackendSectionResponses(
            detailedAssessment.id,
            section.id,
            assignmentId,
          );

          return [section.id, getResponseAnswers(responses)] as const;
        }),
      );

      setAnswersBySection(Object.fromEntries(responseEntries));

      // Responses loaded from the backend are already persisted.
      setDirtySectionIds(new Set());

      setSelectedAssessment(detailedAssessment);
      setSelectedSectionIndex(0);
      setWorkspaceView("assessment");
    } catch (openError) {
      setError(
        openError instanceof Error
          ? openError.message
          : "Unable to open the assessment.",
      );
    } finally {
      setLoadingAssessment(false);
    }
  }

  function updateAnswer(questionId: string, answer: unknown) {
    if (!selectedAssessment || selectedAssessment.status !== "DRAFT") {
      return;
    }

    if (!currentSection) return;

    const sectionId = currentSection.id;

    setAnswersBySection((current) => ({
      ...current,
      [sectionId]: {
        ...(current[sectionId] ?? {}),
        [questionId]: answer,
      },
    }));

    // Mark the section dirty even when the answer is cleared.
    setDirtySectionIds((current) => {
      const next = new Set(current);
      next.add(sectionId);
      return next;
    });
  }

  async function saveDraft() {
    if (!selectedAssessment || selectedAssessment.status !== "DRAFT") {
      return;
    }

    const assignmentId = getMentorAssignmentForFacility(
      user,
      selectedAssessment.facilityId,
    );

    if (!assignmentId) {
      setError(
        "Your active EmONC Mentor assignment for this facility could not be found. Changes have not been saved.",
      );
      return;
    }

    const sectionsToSave = sections.filter((section) =>
      dirtySectionIds.has(section.id),
    );

    setSaving(true);
    setError("");
    setSubmissionIssues([]);

    try {
      await Promise.all(
        sectionsToSave.map((section) => {
          const answers = answersBySection[section.id] ?? {};

          const responses = Object.entries(answers)
            .filter(([, answer]) => hasValue(answer))
            .map(([questionId, answer]) => ({
              questionId,
              answer,
            }));

          return saveBackendSectionResponses(
            selectedAssessment.id,
            {
              sectionId: section.id,
              responses,
            },
            assignmentId,
          );
        }),
      );

      const updated = await getBackendAssessment(
        selectedAssessment.id,
        assignmentId,
      );

      setSelectedAssessment(updated);

      setDirtySectionIds((current) => {
        const next = new Set(current);
        sectionsToSave.forEach((section) => next.delete(section.id));
        return next;
      });

      await refreshHistory();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save the assessment.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function completeAssessment() {
    if (!selectedAssessment || selectedAssessment.status !== "DRAFT") {
      return;
    }

    const assignmentId = getMentorAssignmentForFacility(
      user,
      selectedAssessment.facilityId,
    );

    if (!assignmentId) {
      setError(
        "Your active EmONC Mentor assignment for this facility could not be found. The assessment has not been submitted.",
      );
      return;
    }

    const sectionsToSave = sections.filter((section) =>
      dirtySectionIds.has(section.id),
    );

    setSaving(true);
    setError("");
    setSubmissionIssues([]);

    try {
      // Persist all edited sections before attempting submission.
      // An empty responses array intentionally clears the section.
      await Promise.all(
        sectionsToSave.map((section) => {
          const answers = answersBySection[section.id] ?? {};

          const responses = Object.entries(answers)
            .filter(([, answer]) => hasValue(answer))
            .map(([questionId, answer]) => ({
              questionId,
              answer,
            }));

          return saveBackendSectionResponses(
            selectedAssessment.id,
            {
              sectionId: section.id,
              responses,
            },
            assignmentId,
          );
        }),
      );

      const submission = await submitBackendAssessment(
        selectedAssessment.id,
        assignmentId,
      );

      const updated = await getBackendAssessment(
        submission.assessment.id,
        assignmentId,
      );

      setSelectedAssessment(updated);
      setDirtySectionIds(new Set());

      await refreshHistory();
    } catch (submitError) {
      const issues = getSubmissionIssues(submitError);

      setSubmissionIssues(issues);

      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to submit the assessment. Please review the required responses.",
      );
    } finally {
      setSaving(false);
    }
  }

  function closeAssessment() {
    setWorkspaceView("assessment");
    setSelectedAssessment(null);
    setAnswersBySection({});
    setDirtySectionIds(new Set());
    setSelectedSectionIndex(0);
    setError("");
    setSubmissionIssues([]);
  }

  if (loading) {
    return (
      <main className="facility-assessments">
        <p>Loading Facility Assessments...</p>
      </main>
    );
  }

  if (!template) {
    return (
      <main className="facility-assessments">
        <h1>{title}</h1>
        <p role="alert">
          {error || "The active assessment template is unavailable."}
        </p>
      </main>
    );
  }

  if (loadingAssessment) {
    return (
      <main className="facility-assessments">
        <p>Loading assessment responses...</p>
      </main>
    );
  }

  // Findings use the exact facility assignment associated with this assessment.
  if (selectedAssessment && workspaceView === "findings") {
    if (!findingsAssignmentId) {
      return (
        <main className="facility-assessments">
          <p role="alert">
            Your active EmONC Mentor facility assignment could not be found.
            You cannot access findings for this assessment.
          </p>

          <Button
            kind="secondary"
            onClick={() => setWorkspaceView("assessment")}
          >
            Back to assessment
          </Button>
        </main>
      );
    }

    return (
      <AssessmentFindingsPage
        assessment={selectedAssessment}
        facility={selectedFacility}
        sections={sections}
        answersBySection={answersBySection}
        organizationAssignmentId={findingsAssignmentId}
        onBack={() => setWorkspaceView("assessment")}
      />
    );
  }

  if (selectedAssessment && currentSection) {
    return (
      <main className="facility-assessments">
        <div className="facility-assessments__topbar">
          <Button kind="ghost" onClick={closeAssessment}>
            Back to assessments
          </Button>

          <div className="facility-assessments__topbar-actions">
            <span>{getAssessmentStatusLabel(selectedAssessment.status)}</span>

            <Button
              kind="secondary"
              onClick={() => setWorkspaceView("findings")}
            >
              Findings
            </Button>
          </div>
        </div>

        <header className="facility-assessments__header">
          <div>
            <p className="facility-assessments__eyebrow">MENTOR WORKSPACE</p>

            <h1>{selectedFacility?.name ?? "Facility assessment"}</h1>

            <p>
              Started {formatDate(selectedAssessment.startedAt)}
            </p>
          </div>
        </header>

        <section className="facility-assessments__progress">
          <div>
            <strong>
              {overallProgress.answered} of {overallProgress.total}
            </strong>

            <span>answerable items completed</span>
          </div>

          <progress
            value={overallProgress.answered}
            max={Math.max(overallProgress.total, 1)}
          />
        </section>

        <div className="facility-assessments__workspace">
          <nav
            className="facility-assessments__section-nav"
            aria-label="Assessment sections"
          >
            {sections.map((section, index) => {
              const progress = getSectionProgress(
                section,
                answersBySection[section.id] ?? {},
              );

              return (
                <button
                  type="button"
                  key={section.id}
                  className={index === selectedSectionIndex ? "is-active" : ""}
                  onClick={() => setSelectedSectionIndex(index)}
                >
                  <span>
                    {index + 1}. {section.title}
                  </span>

                  <small>
                    {progress.answered}/{progress.total}
                  </small>
                </button>
              );
            })}
          </nav>

          <section className="facility-assessments__section-content">
            <div className="facility-assessments__section-summary">
              <p>
                {currentSectionProgress.answered} answered ·{" "}
                {currentSectionProgress.unanswered} remaining
              </p>

              <span>
                Section {selectedSectionIndex + 1} of {sections.length}
              </span>
            </div>

            <AssessmentSectionDispatcher
              section={currentSection}
              answers={currentAnswers}
              onAnswerChange={updateAnswer}
              facility={selectedFacility}
              readOnly={readOnly}
            />
          </section>
        </div>

        {submissionIssues.length > 0 ? (
          <section
            className="facility-assessments__submission-errors"
            role="alert"
            aria-labelledby="submission-errors-title"
          >
            <div>
              <h2 id="submission-errors-title">
                Assessment cannot be submitted yet
              </h2>

              <p>
                Please review the issues below. Your saved responses have not
                been discarded.
              </p>
            </div>

            {submissionIssues.map((issue, index) => {
              const sectionIsDisplayed = sections.some(
                (section) => section.id === issue.sectionId,
              );

              return (
                <div
                  className="facility-assessments__submission-issue"
                  key={issue.sectionId || `${issue.sectionTitle}-${index}`}
                >
                  <h3>{issue.sectionTitle}</h3>

                  {!sectionIsDisplayed && (
                    <p className="facility-assessments__submission-warning">
                      This section is not included in the questionnaire
                      currently displayed. Please check the assessment
                      template configuration.
                    </p>
                  )}

                  {issue.unansweredRequiredQuestions.length > 0 && (
                    <div>
                      <strong>Unanswered required questions</strong>

                      <ul>
                        {issue.unansweredRequiredQuestions.map(
                          (question, questionIndex) => (
                            <li key={`${question}-${questionIndex}`}>
                              {question}
                            </li>
                          ),
                        )}
                      </ul>
                    </div>
                  )}

                  {issue.validationErrors.length > 0 && (
                    <div>
                      <strong>Answer validation issues</strong>

                      <ul>
                        {issue.validationErrors.map(
                          (validation, validationIndex) => (
                            <li
                              key={`${issue.sectionId}-error-${validationIndex}`}
                            >
                              {validation}
                            </li>
                          ),
                        )}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        ) : (
          error && (
            <p className="facility-assessments__error" role="alert">
              {error}
            </p>
          )
        )}

        <footer className="facility-assessments__footer">
          <Button
            kind="secondary"
            disabled={selectedSectionIndex === 0 || saving}
            onClick={() =>
              setSelectedSectionIndex((index) => Math.max(index - 1, 0))
            }
          >
            Previous section
          </Button>

          <div>
            {!readOnly && (
              <>
                <Button
                  kind="secondary"
                  disabled={saving}
                  onClick={() => void saveDraft()}
                >
                  {saving ? "Saving..." : "Save draft"}
                </Button>

                <Button
                  disabled={saving}
                  onClick={() => void completeAssessment()}
                >
                  {saving ? "Submitting..." : "Submit assessment"}
                </Button>
              </>
            )}

            {selectedSectionIndex < sections.length - 1 && (
              <Button
                kind="tertiary"
                disabled={saving}
                onClick={() =>
                  setSelectedSectionIndex((index) =>
                    Math.min(index + 1, sections.length - 1),
                  )
                }
              >
                Next section
              </Button>
            )}
          </div>
        </footer>
      </main>
    );
  }

  if (selectedAssessment && !currentSection) {
    return (
      <main className="facility-assessments">
        <Button kind="ghost" onClick={closeAssessment}>
          Back to assessments
        </Button>

        <p role="alert">
          No assessment sections are available for this template.
        </p>
      </main>
    );
  }

  return (
    <main className="facility-assessments">
      <header className="facility-assessments__header">
        <div>
          <p className="facility-assessments__eyebrow">MENTOR WORKSPACE</p>

          <h1>{title}</h1>

          <p>
            Conduct and review facility assessments using the active EmONC
            Mentorship Assessment Tool.
          </p>
        </div>
      </header>

      <section className="facility-assessments__start">
        <div>
          <h2>Start a facility assessment</h2>

          <p>Select a facility assigned to your EmONC Mentor account.</p>
        </div>

        <div className="facility-assessments__start-fields">
          <label>
            Facility
            <select
              value={facilityId}
              onChange={(event) => setFacilityId(event.target.value)}
            >
              <option value="">Select a facility</option>

              {activeFacilities.map((facility) => (
                <option value={facility.id} key={facility.id}>
                  {facility.name}
                </option>
              ))}
            </select>
          </label>

          <Button
            disabled={saving || !facilityId}
            onClick={() => void startAssessment()}
          >
            {saving ? "Starting..." : "Start assessment"}
          </Button>
        </div>
      </section>

      {activeFacilities.length === 0 && (
        <p className="facility-assessments__notice" role="status">
          No EmONC Mentor facility assignments are available on your account.
        </p>
      )}

      {error && (
        <p className="facility-assessments__error" role="alert">
          {error}
        </p>
      )}

      <AssessmentHistory
        assessments={assessments}
        facilities={activeFacilities}
        loadingAssessment={loadingAssessment}
        historyError={historyError}
        canDeleteAssessment={canDeleteAssessment}
        onOpen={(assessment) => void openAssessment(assessment)}
        onDelete={requestDeleteAssessment}
      />

      <DeleteDraftAssessmentModal
        assessment={assessmentToDelete}
        facility={facilityForDeletion}
        deleting={deletingAssessment}
        error={deleteError}
        onClose={closeDeleteModal}
        onConfirm={() => void confirmDeleteAssessment()}
      />
    </main>
  );
}
