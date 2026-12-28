
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBlocker } from "react-router";
import { Button, InlineNotification, Modal, Tag, Tile } from "@carbon/react";
import { ArrowRight } from "@carbon/icons-react";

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

import {
  describeBackendIssue,
  findIncompleteAnswers,
  hasValue,
} from "../data/assessment-gaps";
import type {
  AnswersBySection,
  IncompleteAnswer,
  IncompleteSection,
} from "../data/assessment-gaps";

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

type AssessmentWorkspaceView = "assessment" | "findings";

type AutosaveStatus = "idle" | "pending" | "saving" | "saved" | "error";

interface MentorAssignmentPlace {
  organizationAssignmentId: string;
  level: string;
  place: {
    id: string;
    name: string;
  } | null;
  roles: {
    code: string;
    module: string;
  }[];
}

interface MentorUser {
  places?: MentorAssignmentPlace[];
}

/**
 * Returns the current date in the Africa/Nairobi timezone.
 */
function getKenyaDateInputValue(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Unable to determine the current Kenya date.");
  }

  return `${year}-${month}-${day}`;
}

/**
 * Converts a date or backend timestamp into HH:mm using Kenya time.
 */
function getKenyaTimeInputValue(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const hour = parts.find((part) => part.type === "hour")?.value;
  const minute = parts.find((part) => part.type === "minute")?.value;

  if (!hour || !minute) return "";

  return `${hour}:${minute}`;
}

/**
 * Waits longer after each failed save: 5 seconds, then 10, 20, up to a minute.
 */
function getAutosaveDelay(failures: number): number {
  return failures === 0 ? 900 : Math.min(60_000, 5_000 * 2 ** (failures - 1));
}

/**
 * Reads the problems the backend found when it refused a submission.
 */
function getSubmissionIssues(
  error: unknown,
  sections: BackendAssessmentSection[],
): IncompleteSection[] {
  const body = (error as { responseBody?: unknown } | null)?.responseBody;
  const incomplete = (body as { incompleteSections?: unknown } | null)
    ?.incompleteSections;

  if (!Array.isArray(incomplete)) return [];

  return incomplete.map((section: Record<string, unknown>) => ({
    sectionId: String(section.sectionId ?? ""),
    sectionTitle: String(section.sectionTitle ?? "Assessment section"),
    items: [section.unansweredRequiredQuestions, section.validationErrors]
      .flatMap((list) => (Array.isArray(list) ? list : []))
      .map((issue) => describeBackendIssue(String(issue), sections)),
  }));
}

function formatDate(value?: string | null): string {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-KE", {
    timeZone: "Africa/Nairobi",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getAnswerableQuestions(section: BackendAssessmentSection) {
  return [...section.questions]
    .filter((question) => question.isAnswerable)
    .sort((a, b) => a.order - b.order);
}

function getAssessmentSections(
  assessmentTemplate?: BackendAssessmentTemplate | null,
): BackendAssessmentSection[] {
  if (!assessmentTemplate) return [];

  return assessmentTemplate.sections
    .map((section) => ({
      ...section,
      questions: [...section.questions].sort(
        (a, b) => a.order - b.order,
      ),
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
      const progress = getSectionProgress(
        section,
        answers[section.id] ?? {},
      );

      return {
        answered: total.answered + progress.answered,
        total: total.total + progress.total,
      };
    },
    { answered: 0, total: 0 },
  );
}

/**
 * The end date and time are filled in on submission, so they are never
 * reported missing.
 */
function getIncompleteSections(
  sections: BackendAssessmentSection[],
  answers: AnswersBySection,
): IncompleteSection[] {
  return findIncompleteAnswers(
    sections.map((section) => ({
      ...section,
      questions: section.questions.filter(
        (question) =>
          !["PROF.END_DATE", "PROF.END_TIME"].includes(question.code),
      ),
    })),
    answers,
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
  return responses.reduce<Record<string, unknown>>(
    (answers, response) => {
      answers[response.questionId] = response.answer;
      return answers;
    },
    {},
  );
}

function getMentorAssignmentForFacility(
  user: MentorUser | null,
  assessmentFacilityId: string,
): string | null {
  const assignment = user?.places?.find(
    (place) =>
      place.level === "FACILITY" &&
      place.place?.id === assessmentFacilityId &&
      place.roles.some(
        (role) =>
          role.code === "MENTOR" && role.module === "EMONC",
      ),
  );

  return assignment?.organizationAssignmentId ?? null;
}

function getMentorAssignedFacilities(
  user: MentorUser | null,
): MentorAssignedFacility[] {
  if (!user?.places) return [];

  return user.places
    .filter(
      (assignment) =>
        assignment.level === "FACILITY" &&
        assignment.place !== null &&
        assignment.organizationAssignmentId.trim().length > 0 &&
        assignment.roles.some(
          (role) =>
            role.code === "MENTOR" && role.module === "EMONC",
        ),
    )
    .map((assignment) => ({
      id: assignment.place!.id,
      name: assignment.place!.name,
      organizationAssignmentId: assignment.organizationAssignmentId,
    }))
    // Two assignments to one facility still count as one facility.
    .filter(
      (facility, index, all) =>
        all.findIndex((other) => other.id === facility.id) === index,
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

function getProfileSection(
  sections: BackendAssessmentSection[],
): BackendAssessmentSection | undefined {
  return sections.find(
    (section) =>
      section.code?.trim().toUpperCase() === "PROFILE" ||
      section.title.trim().toLowerCase() === "facility profile",
  );
}

/**
 * Fills in the given question codes where there is no answer yet.
 * Returns whether anything was filled in.
 */
function fillEmptyAnswers(
  section: BackendAssessmentSection,
  answers: Record<string, unknown>,
  defaults: Record<string, string>,
): boolean {
  let filled = false;

  for (const question of section.questions) {
    const value = defaults[question.code.trim().toUpperCase()];

    if (value && !hasValue(answers[question.id])) {
      answers[question.id] = value;
      filled = true;
    }
  }

  return filled;
}

/**
 * Persists the supplied assessment sections and answer snapshot.
 */
async function persistSections(
  assessment: BackendFacilityAssessment,
  assignmentId: string,
  sectionList: BackendAssessmentSection[],
  answersSnapshot: AnswersBySection,
): Promise<void> {
  await Promise.all(
    sectionList.map((section) => {
      const answers = answersSnapshot[section.id] ?? {};

      const responses = Object.entries(answers)
        .filter(([, answer]) => hasValue(answer))
        .map(([questionId, answer]) => ({
          questionId,
          answer,
        }));

      return saveBackendSectionResponses(
        assessment.id,
        {
          sectionId: section.id,
          responses,
        },
        assignmentId,
      );
    }),
  );
}

export default function FacilityAssessmentsPage({
  title,
}: FacilityAssessmentsPageProps) {
  const { state } = useAuth();

  const user =
    state.status === "signedIn"
      ? (state.user as MentorUser)
      : null;

  const activeFacilities = useMemo(
    () => getMentorAssignedFacilities(user),
    [user],
  );

  const [template, setTemplate] =
    useState<BackendAssessmentTemplate | null>(null);

  const [assessments, setAssessments] =
    useState<BackendFacilityAssessment[]>([]);

  const [selectedAssessment, setSelectedAssessment] =
    useState<BackendFacilityAssessment | null>(null);

  const [answersBySection, setAnswersBySection] =
    useState<AnswersBySection>({});

  const [dirtySectionIds, setDirtySectionIds] = useState<Set<string>>(
    new Set(),
  );

  const [selectedSectionIndex, setSelectedSectionIndex] = useState(0);

  const [workspaceView, setWorkspaceView] =
    useState<AssessmentWorkspaceView>("assessment");

  // Set when this visit submitted the assessment, to confirm it on the
  // findings page.
  const [justSubmitted, setJustSubmitted] = useState(false);

  const [chosenFacilityId, setChosenFacilityId] = useState("");

  // The dropdown starts on the mentor's facility when there is only one.
  const onlyFacility =
    activeFacilities.length === 1 ? activeFacilities[0] : null;
  const facilityId = onlyFacility?.id ?? chosenFacilityId;

  const [loading, setLoading] = useState(true);
  const [loadingAssessment, setLoadingAssessment] = useState(false);
  const [saving, setSaving] = useState(false);

  const [autosaveStatus, setAutosaveStatus] =
    useState<AutosaveStatus>("idle");

  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");

  // Failed saves in a row, and why the last one failed.
  const [saveFailures, setSaveFailures] = useState(0);
  const [saveProblem, setSaveProblem] = useState("");
  const [confirmingLeave, setConfirmingLeave] = useState(false);

  // Problems the backend found, and whether to show the page's own check.
  const [backendIssues, setBackendIssues] =
    useState<IncompleteSection[]>([]);
  const [showIncomplete, setShowIncomplete] = useState(false);

  const [assessmentToDelete, setAssessmentToDelete] =
    useState<BackendFacilityAssessment | null>(null);

  const [deletingAssessment, setDeletingAssessment] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const editVersionsRef = useRef<Record<string, number>>({});
  const saveInProgressRef = useRef(false);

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
    ? answersBySection[currentSection.id] ?? {}
    : {};

  // Kept current while the mentor answers, so completed items drop off.
  const incompleteSections = useMemo(
    () => getIncompleteSections(sections, answersBySection),
    [sections, answersBySection],
  );

  const submissionIssues =
    showIncomplete && incompleteSections.length > 0
      ? incompleteSections
      : backendIssues;

  const hasUnsavedAnswers = dirtySectionIds.size > 0;

  // A save is running or about to run. After a failed save the mentor may
  // leave, once they confirm.
  const waitingForSave =
    saving || (hasUnsavedAnswers && saveFailures === 0);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsavedAnswers &&
      currentLocation.pathname !== nextLocation.pathname,
  );

  // Continue to the other page once the answers are saved.
  useEffect(() => {
    if (blocker.state === "blocked" && !hasUnsavedAnswers) {
      blocker.proceed();
    }
  }, [blocker, hasUnsavedAnswers]);

  // Warn before the tab is closed or refreshed.
  useEffect(() => {
    if (!hasUnsavedAnswers) return;

    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
    }

    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedAnswers]);

  const overallProgress = getAssessmentProgress(
    sections,
    answersBySection,
  );

  const currentSectionProgress = currentSection
    ? getSectionProgress(currentSection, currentAnswers)
    : { answered: 0, total: 0, unanswered: 0 };

  const readOnly =
    selectedAssessment !== null &&
    selectedAssessment.status !== "DRAFT";

  const findingsAssignmentId = useMemo(() => {
    if (!selectedAssessment) return null;

    return getMentorAssignmentForFacility(
      user,
      selectedAssessment.facilityId,
    );
  }, [user, selectedAssessment]);

  const clearIssues = useCallback(() => {
    setBackendIssues([]);
    setShowIncomplete(false);
  }, []);

  const loadHistory = useCallback(
    async (
      facilityList: MentorAssignedFacility[],
    ): Promise<BackendFacilityAssessment[]> => {
      setHistoryError("");

      if (facilityList.length === 0) return [];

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
          new Date(b.startedAt).getTime() -
          new Date(a.startedAt).getTime(),
      );
    },
    [],
  );

  const refreshHistory = useCallback(async () => {
    const records = await loadHistory(activeFacilities);

    setAssessments(records);
  }, [activeFacilities, loadHistory]);

  const canDeleteAssessment = useCallback(
    (assessment: BackendFacilityAssessment): boolean =>
      assessment.status === "DRAFT" &&
      Boolean(
        getMentorAssignmentForFacility(user, assessment.facilityId),
      ),
    [user],
  );

  function requestDeleteAssessment(
    assessment: BackendFacilityAssessment,
  ) {
    if (assessment.status !== "DRAFT") return;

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
    if (!assessmentToDelete || deletingAssessment) return;

    if (assessmentToDelete.status !== "DRAFT") {
      setDeleteError(
        "Only unfinished draft assessments can be deleted.",
      );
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
      await Promise.resolve();

      if (!active) return;

      setLoading(true);
      setError("");
      setHistoryError("");
      clearIssues();

      if (!user) {
        setTemplate(null);
        setAssessments([]);
        setLoading(false);

        setError(
          "Sign in with an EmONC Mentor account to access Facility Assessments.",
        );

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
  }, [user, activeFacilities, loadHistory, clearIssues]);

  async function openAssessment(
    assessment: BackendFacilityAssessment,
  ) {
    setLoadingAssessment(true);
    setError("");
    clearIssues();
    setDirtySectionIds(new Set());
    setAutosaveStatus("idle");

    editVersionsRef.current = {};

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

      const assessmentSections = getAssessmentSections(
        assessmentTemplate,
      );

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

          return [
            section.id,
            getResponseAnswers(responses),
          ] as const;
        }),
      );

      const loadedAnswers: AnswersBySection = Object.fromEntries(
        responseEntries,
      );

      const profileSection = getProfileSection(assessmentSections);
      const defaultedSections = new Set<string>();

      if (
        detailedAssessment.status === "DRAFT" &&
        profileSection
      ) {
        const profileAnswers = {
          ...(loadedAnswers[profileSection.id] ?? {}),
        };

        // The mentor can still change these.
        const startedAt = new Date(detailedAssessment.startedAt);
        const defaults: Record<string, string> = {
          "PROF.DATE": getKenyaDateInputValue(),
          "PROF.START_DATE": Number.isNaN(startedAt.getTime())
            ? ""
            : getKenyaDateInputValue(startedAt),
          "PROF.START_TIME": getKenyaTimeInputValue(startedAt),
        };

        if (fillEmptyAnswers(profileSection, profileAnswers, defaults)) {
          defaultedSections.add(profileSection.id);
        }

        loadedAnswers[profileSection.id] = profileAnswers;
      }

      setAnswersBySection(loadedAnswers);
      setDirtySectionIds(defaultedSections);
      setSelectedAssessment(detailedAssessment);
      setSelectedSectionIndex(0);
      setWorkspaceView("assessment");

      defaultedSections.forEach((sectionId) => {
        editVersionsRef.current[sectionId] = 1;
      });

      setAutosaveStatus(
        defaultedSections.size > 0 ? "pending" : "idle",
      );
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

  async function startAssessment() {
    if (!facilityId) {
      setError("Select a facility before starting an assessment.");
      return;
    }

    const assignmentId = getMentorAssignmentForFacility(
      user,
      facilityId,
    );

    if (!assignmentId) {
      setError(
        "You do not have an active EmONC Mentor assignment for the selected facility.",
      );
      return;
    }

    setSaving(true);
    setError("");
    clearIssues();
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

  function updateAnswer(
    questionId: string,
    answer: unknown,
  ) {
    if (
      !selectedAssessment ||
      selectedAssessment.status !== "DRAFT"
    ) {
      return;
    }

    if (!currentSection) return;

    const sectionId = currentSection.id;

    editVersionsRef.current[sectionId] =
      (editVersionsRef.current[sectionId] ?? 0) + 1;

    setAnswersBySection((current) => ({
      ...current,
      [sectionId]: {
        ...(current[sectionId] ?? {}),
        [questionId]: answer,
      },
    }));

    setDirtySectionIds((current) => {
      const next = new Set(current);

      next.add(sectionId);

      return next;
    });

    setAutosaveStatus("pending");
    setError("");
    setBackendIssues([]);
  }

  const saveDraft = useCallback(
    async (isAutosave = false) => {
      if (
        !selectedAssessment ||
        selectedAssessment.status !== "DRAFT" ||
        saveInProgressRef.current
      ) {
        return;
      }

      const assignmentId = getMentorAssignmentForFacility(
        user,
        selectedAssessment.facilityId,
      );

      if (!assignmentId) {
        setSaveProblem(
          "Your active EmONC Mentor assignment for this facility could not be found.",
        );
        setSaveFailures((count) => count + 1);

        setAutosaveStatus("error");

        return;
      }

      const sectionIdsToSave = new Set(dirtySectionIds);

      if (sectionIdsToSave.size === 0) return;

      const sectionsToSave = sections.filter((section) =>
        sectionIdsToSave.has(section.id),
      );

      const answersSnapshot = answersBySection;
      const versionsAtStart = {
        ...editVersionsRef.current,
      };

      saveInProgressRef.current = true;
      setSaving(true);

      if (isAutosave) {
        setAutosaveStatus("saving");
      } else {
        setError("");
      }

      try {
        await persistSections(
          selectedAssessment,
          assignmentId,
          sectionsToSave,
          answersSnapshot,
        );

        setDirtySectionIds((current) => {
          const next = new Set(current);

          sectionsToSave.forEach((section) => {
            const versionAtStart =
              versionsAtStart[section.id] ?? 0;

            const currentVersion =
              editVersionsRef.current[section.id] ?? 0;

            if (currentVersion === versionAtStart) {
              next.delete(section.id);
            }
          });

          return next;
        });

        setAutosaveStatus("saved");
        setSaveFailures(0);

        if (!isAutosave) {
          const updated = await getBackendAssessment(
            selectedAssessment.id,
            assignmentId,
          );

          setSelectedAssessment(updated);

          await refreshHistory();
        }
      } catch (saveError) {
        setAutosaveStatus("error");

        setSaveFailures((count) => count + 1);
        setSaveProblem(
          saveError instanceof Error
            ? saveError.message
            : "Unable to save the assessment.",
        );
      } finally {
        saveInProgressRef.current = false;
        setSaving(false);
      }
    },
    [
      answersBySection,
      dirtySectionIds,
      refreshHistory,
      sections,
      selectedAssessment,
      user,
    ],
  );

  /**
   * Automatically saves changed sections after the user stops editing.
   * Autosave only persists responses; it never submits the assessment.
   */
  useEffect(() => {
    if (
      !selectedAssessment ||
      selectedAssessment.status !== "DRAFT" ||
      readOnly ||
      dirtySectionIds.size === 0 ||
      saving
    ) {
      return;
    }

    const timeout = window.setTimeout(() => {
      void saveDraft(true);
    }, getAutosaveDelay(saveFailures));

    return () => {
      window.clearTimeout(timeout);
    };
  }, [
    dirtySectionIds,
    readOnly,
    saveDraft,
    saveFailures,
    saving,
    selectedAssessment,
  ]);

  async function completeAssessment() {
    if (
      !selectedAssessment ||
      selectedAssessment.status !== "DRAFT"
    ) {
      return;
    }

    // The backend accepts half-answered questions and scores the blanks as No.
    if (incompleteSections.length > 0) {
      setError("");
      setShowIncomplete(true);
      return;
    }

    if (saveInProgressRef.current) {
      setError(
        "Please wait for the current save to finish before submitting.",
      );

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

    setSaving(true);
    setError("");
    clearIssues();

    saveInProgressRef.current = true;

    try {
      const answersForSubmission: AnswersBySection = {
        ...answersBySection,
      };

      const profileSection = getProfileSection(sections);

      if (profileSection) {
        const profileAnswers = {
          ...(answersForSubmission[profileSection.id] ?? {}),
        };
        const now = new Date();

        if (
          fillEmptyAnswers(profileSection, profileAnswers, {
            "PROF.END_DATE": getKenyaDateInputValue(now),
            "PROF.END_TIME": getKenyaTimeInputValue(now),
          })
        ) {
          answersForSubmission[profileSection.id] = profileAnswers;

          setAnswersBySection((current) => ({
            ...current,
            [profileSection.id]: profileAnswers,
          }));

          editVersionsRef.current[profileSection.id] =
            (editVersionsRef.current[profileSection.id] ?? 0) + 1;

          setDirtySectionIds((current) =>
            new Set(current).add(profileSection.id),
          );
        }
      }

      const sectionsToSave = sections.filter(
        (section) =>
          dirtySectionIds.has(section.id) ||
          (profileSection && section.id === profileSection.id),
      );

      await persistSections(
        selectedAssessment,
        assignmentId,
        sectionsToSave,
        answersForSubmission,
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
      setAutosaveStatus("saved");
      setJustSubmitted(true);
      setWorkspaceView("findings");

      await refreshHistory();
    } catch (submitError) {
      setBackendIssues(getSubmissionIssues(submitError, sections));

      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to submit the assessment. Please review the required responses.",
      );
    } finally {
      saveInProgressRef.current = false;
      setSaving(false);
    }
  }

  function closeAssessment() {
    if (waitingForSave) return;

    if (hasUnsavedAnswers) {
      setConfirmingLeave(true);
      return;
    }

    resetAssessment();
  }

  function resetAssessment() {
    setConfirmingLeave(false);
    setWorkspaceView("assessment");
    setSelectedAssessment(null);
    setAnswersBySection({});
    setDirtySectionIds(new Set());
    setSelectedSectionIndex(0);
    setAutosaveStatus("idle");
    setSaveFailures(0);

    editVersionsRef.current = {};

    setError("");
    clearIssues();
  }

  // Opens the question's section, then brings the question into view.
  function goToQuestion(sectionId: string, questionId: string) {
    const index = sections.findIndex((section) => section.id === sectionId);
    if (index < 0) return;

    setSelectedSectionIndex(index);
    window.setTimeout(() => {
      const card = document.getElementById(`question-${questionId}`);
      card?.scrollIntoView?.({ block: "center" });
      card?.focus({ preventScroll: true });
    });
  }

  function renderIssue(sectionId: string, item: IncompleteAnswer) {
    const { questionId, text } = item;
    if (!questionId) return text;

    return (
      <Button
        kind="ghost"
        size="sm"
        onClick={() => goToQuestion(sectionId, questionId)}
      >
        {text}
      </Button>
    );
  }

  function changeSection(index: number) {
    if (saving) return;

    setSelectedSectionIndex(
      Math.max(0, Math.min(index, sections.length - 1)),
    );
  }

  function getAutosaveLabel(): string {
    switch (autosaveStatus) {
      case "pending":
        return "Changes pending";
      case "saving":
        return "Saving changes...";
      case "saved":
        return "All changes saved";
      default:
        return "";
    }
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

  if (
    selectedAssessment &&
    workspaceView === "findings"
  ) {
    if (!findingsAssignmentId) {
      return (
        <main className="facility-assessments">
          <p role="alert">
            Your active EmONC Mentor facility assignment could not be
            found. You cannot access findings for this assessment.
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
        justSubmitted={justSubmitted}
        onBack={() => {
          setJustSubmitted(false);
          setWorkspaceView("assessment");
        }}
      />
    );
  }

  if (selectedAssessment && currentSection) {
    return (
      <main className="facility-assessments">
        <div className="facility-assessments__topbar">
          <Button
            kind="ghost"
            disabled={waitingForSave}
            onClick={closeAssessment}
          >
            Back to assessments
          </Button>

          <Tag type={readOnly ? "green" : "gray"}>
            {getAssessmentStatusLabel(selectedAssessment.status)}
          </Tag>
        </div>

        <header className="facility-assessments__header">
          <div>
            <p className="facility-assessments__eyebrow">
              MENTOR WORKSPACE
            </p>

            <h1>
              {selectedFacility?.name ?? "Facility assessment"}
            </h1>

            <p>
              Started {formatDate(selectedAssessment.startedAt)}
            </p>
          </div>
        </header>

        {readOnly && (
          <Tile className="facility-assessments__submitted">
            <div>
              <h2>This assessment has been submitted</h2>
              <p>
                Submitted {formatDate(selectedAssessment.submittedAt)}
                {selectedAssessment.overallScore !== null &&
                  ` · Score ${selectedAssessment.overallScore}%`}
                . The answers below can no longer be changed.
              </p>
            </div>

            <Button
              renderIcon={ArrowRight}
              onClick={() => setWorkspaceView("findings")}
            >
              Review findings
            </Button>
          </Tile>
        )}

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
                  className={
                    index === selectedSectionIndex
                      ? "is-active"
                      : ""
                  }
                  onClick={() => changeSection(index)}
                  disabled={saving}
                >
                  <span>
                    {section.title}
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

            {!readOnly && hasUnsavedAnswers && saveFailures > 0 && (
              <div className="facility-assessments__save-problem">
                <InlineNotification
                  kind="error"
                  lowContrast
                  hideCloseButton
                  title="Your latest answers are not saved."
                  subtitle={`${saveProblem} Keep this page open; saving is tried again automatically.`}
                />
                <Button
                  kind="tertiary"
                  size="sm"
                  disabled={saving}
                  onClick={() => void saveDraft(true)}
                >
                  {saving ? "Saving..." : "Try again now"}
                </Button>
              </div>
            )}

            {!readOnly && getAutosaveLabel() && saveFailures === 0 && (
              <p
                className="facility-assessments__autosave-status"
                role="status"
                aria-live="polite"
              >
                {getAutosaveLabel()}
              </p>
            )}

            <AssessmentSectionDispatcher
              section={currentSection}
              answers={currentAnswers}
              onAnswerChange={updateAnswer}
              facility={
                selectedFacility && {
                  ...selectedFacility,
                  mflCode: selectedAssessment.facility?.mflCode,
                }
              }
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
                Complete the answers below. Select one to go to it. Your
                other answers are kept.
              </p>
            </div>

            {submissionIssues.map((issue, index) => {
              const sectionIsDisplayed = sections.some(
                (section) => section.id === issue.sectionId,
              );

              return (
                <div
                  className="facility-assessments__submission-issue"
                  key={
                    issue.sectionId ||
                    `${issue.sectionTitle}-${index}`
                  }
                >
                  <h3>{issue.sectionTitle}</h3>

                  {!sectionIsDisplayed && (
                    <p className="facility-assessments__submission-warning">
                      This section is not included in the questionnaire
                      currently displayed. Please check the assessment
                      template configuration.
                    </p>
                  )}

                  <ul>
                    {issue.items.map((item) => (
                      <li key={item.text}>
                        {renderIssue(issue.sectionId, item)}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </section>
        ) : (
          error && (
            <p
              className="facility-assessments__error"
              role="alert"
            >
              {error}
            </p>
          )
        )}

        <footer className="facility-assessments__footer">
          <Button
            kind="secondary"
            disabled={selectedSectionIndex === 0 || saving}
            onClick={() =>
              changeSection(selectedSectionIndex - 1)
            }
          >
            Previous section
          </Button>

          <div>
            {!readOnly && (
              <>
                <Button
                  kind="secondary"
                  disabled={saving || dirtySectionIds.size === 0}
                  onClick={() => void saveDraft(false)}
                >
                  {saving ? "Saving..." : "Save draft"}
                </Button>

                <Button
                  disabled={saving || dirtySectionIds.size > 0}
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
                  changeSection(selectedSectionIndex + 1)
                }
              >
                Next section
              </Button>
            )}
          </div>
        </footer>

        <Modal
          open={
            hasUnsavedAnswers &&
            (confirmingLeave || blocker.state === "blocked")
          }
          danger
          modalHeading="Leave without saving?"
          primaryButtonText="Leave without saving"
          secondaryButtonText="Stay on this page"
          onRequestSubmit={() => {
            if (blocker.state === "blocked") blocker.proceed();
            else resetAssessment();
          }}
          onRequestClose={() => {
            setConfirmingLeave(false);
            if (blocker.state === "blocked") blocker.reset();
          }}
        >
          <p>
            Your latest answers have not been saved yet. If you leave now, they
            will be lost. Answers saved earlier are kept.
          </p>
        </Modal>
      </main>
    );
  }

  if (selectedAssessment && !currentSection) {
    return (
      <main className="facility-assessments">
        <Button
          kind="ghost"
          onClick={closeAssessment}
        >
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
          <p className="facility-assessments__eyebrow">
            MENTOR WORKSPACE
          </p>

          <h1>{title}</h1>

          <p>
            Conduct and review facility assessments using the active
            EmONC Mentorship Assessment Tool.
          </p>
        </div>
      </header>

      <section className="facility-assessments__start">
        <div>
          <h2>Start a facility assessment</h2>

          <p>
            Select a facility assigned to your EmONC Mentor account.
          </p>
        </div>

        <div className="facility-assessments__start-fields">
          <label>
            Facility

            <select
              value={facilityId}
              onChange={(event) =>
                setChosenFacilityId(event.target.value)
              }
            >
              {!onlyFacility && (
                <option value="">Select a facility</option>
              )}

              {activeFacilities.map((facility) => (
                <option
                  value={facility.id}
                  key={facility.id}
                >
                  {facility.name}
                  {onlyFacility ? " (your facility)" : ""}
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
        <p
          className="facility-assessments__notice"
          role="status"
        >
          No EmONC Mentor facility assignments are available on your
          account.
        </p>
      )}

      {error && (
        <p
          className="facility-assessments__error"
          role="alert"
        >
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
