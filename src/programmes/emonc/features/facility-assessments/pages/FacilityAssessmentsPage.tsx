
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

function getSubmissionIssues(error: unknown): SubmissionIssue[] {
  if (!error || typeof error !== "object") return [];

  const responseBody = (error as { responseBody?: unknown }).responseBody;

  if (!responseBody || typeof responseBody !== "object") return [];

  const incompleteSections = (
    responseBody as {
      incompleteSections?: unknown;
    }
  ).incompleteSections;

  if (!Array.isArray(incompleteSections)) return [];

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
    timeZone: "Africa/Nairobi",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function hasValue(value: unknown): boolean {
  if (typeof value === "string") return value.trim().length > 0;

  if (typeof value === "number") return Number.isFinite(value);

  if (typeof value === "boolean") return true;

  if (Array.isArray(value)) return value.length > 0;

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

function getQuestionIdByCode(
  section: BackendAssessmentSection,
  code: string,
): string | undefined {
  return section.questions.find(
    (question) => question.code.trim().toUpperCase() === code,
  )?.id;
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

  const [facilityId, setFacilityId] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadingAssessment, setLoadingAssessment] = useState(false);
  const [saving, setSaving] = useState(false);

  const [autosaveStatus, setAutosaveStatus] =
    useState<AutosaveStatus>("idle");

  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");

  const [submissionIssues, setSubmissionIssues] =
    useState<SubmissionIssue[]>([]);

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
      setSubmissionIssues([]);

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
  }, [user, activeFacilities, loadHistory]);

  async function openAssessment(
    assessment: BackendFacilityAssessment,
  ) {
    setLoadingAssessment(true);
    setError("");
    setSubmissionIssues([]);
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

        const dateQuestionId = getQuestionIdByCode(
          profileSection,
          "PROF.DATE",
        );

        const startTimeQuestionId = getQuestionIdByCode(
          profileSection,
          "PROF.START_TIME",
        );

        if (
          dateQuestionId &&
          !hasValue(profileAnswers[dateQuestionId])
        ) {
          profileAnswers[dateQuestionId] =
            getKenyaDateInputValue();

          defaultedSections.add(profileSection.id);
        }

        if (
          startTimeQuestionId &&
          !hasValue(profileAnswers[startTimeQuestionId])
        ) {
          const startTime = getKenyaTimeInputValue(
            detailedAssessment.startedAt,
          );

          if (startTime) {
            profileAnswers[startTimeQuestionId] = startTime;

            defaultedSections.add(profileSection.id);
          }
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
        setError(
          "Your active EmONC Mentor assignment for this facility could not be found. Changes have not been saved.",
        );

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

        setError(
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
    }, 900);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [
    dirtySectionIds,
    readOnly,
    saveDraft,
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
    setSubmissionIssues([]);

    saveInProgressRef.current = true;

    try {
      const answersForSubmission: AnswersBySection = {
        ...answersBySection,
      };

      const profileSection = getProfileSection(sections);

      if (profileSection) {
        const endTimeQuestionId = getQuestionIdByCode(
          profileSection,
          "PROF.END_TIME",
        );

        if (endTimeQuestionId) {
          const profileAnswers = {
            ...(answersForSubmission[profileSection.id] ?? {}),
          };

          if (!hasValue(profileAnswers[endTimeQuestionId])) {
            profileAnswers[endTimeQuestionId] =
              getKenyaTimeInputValue(new Date());

            answersForSubmission[profileSection.id] =
              profileAnswers;

            setAnswersBySection((current) => ({
              ...current,
              [profileSection.id]: profileAnswers,
            }));

            editVersionsRef.current[profileSection.id] =
              (editVersionsRef.current[profileSection.id] ?? 0) + 1;

            setDirtySectionIds((current) => {
              const next = new Set(current);

              next.add(profileSection.id);

              return next;
            });
          }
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
      saveInProgressRef.current = false;
      setSaving(false);
    }
  }

  function closeAssessment() {
    if (saving || dirtySectionIds.size > 0) {
      setError(
        "Please wait for the assessment responses to finish saving before leaving.",
      );

      return;
    }

    setWorkspaceView("assessment");
    setSelectedAssessment(null);
    setAnswersBySection({});
    setDirtySectionIds(new Set());
    setSelectedSectionIndex(0);
    setAutosaveStatus("idle");

    editVersionsRef.current = {};

    setError("");
    setSubmissionIssues([]);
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
      case "error":
        return "Autosave failed";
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
        onBack={() => setWorkspaceView("assessment")}
      />
    );
  }

  if (selectedAssessment && currentSection) {
    return (
      <main className="facility-assessments">
        <div className="facility-assessments__topbar">
          <Button
            kind="ghost"
            disabled={saving || dirtySectionIds.size > 0}
            onClick={closeAssessment}
          >
            Back to assessments
          </Button>

          <div className="facility-assessments__topbar-actions">
            <span>
              {getAssessmentStatusLabel(selectedAssessment.status)}
            </span>

            <Button
              kind="secondary"
              disabled={saving || dirtySectionIds.size > 0}
              onClick={() => setWorkspaceView("findings")}
            >
              Findings
            </Button>
          </div>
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

            {!readOnly && autosaveStatus !== "idle" && (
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
                Please review the issues below. Your saved responses
                have not been discarded.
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

                  {issue.unansweredRequiredQuestions.length > 0 && (
                    <div>
                      <strong>
                        Unanswered required questions
                      </strong>

                      <ul>
                        {issue.unansweredRequiredQuestions.map(
                          (question, questionIndex) => (
                            <li
                              key={`${question}-${questionIndex}`}
                            >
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
                setFacilityId(event.target.value)
              }
            >
              <option value="">Select a facility</option>

              {activeFacilities.map((facility) => (
                <option
                  value={facility.id}
                  key={facility.id}
                >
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
