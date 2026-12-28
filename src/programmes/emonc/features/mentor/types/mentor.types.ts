
/**
 * Mentor My Cohorts
 */
export interface MentorCohort {
  id: string
  name: string
  facility: string | null
  menteesCount: number | null
  completedCount: number | null
  inProgressCount: number | null
  needsSupportCount: number | null
  progress: number | null
  status: string
  startDate: string | null
  endDate: string | null
  trainingModules: string[] | null
  nextSession: string | null
  description: string | null
}

/**
 * Mentor Mentees
 */
export type MenteeCompetencyStatus =
  | 'Competent'
  | 'In Progress'
  | 'Needs Support'

export interface MentorMentee {
  id: string
  name: string
  email: string
  facility: string
  cohort: string
  role: string
  modulesAssigned: number
  modulesCompleted: number
  competencyStatus: MenteeCompetencyStatus
  lastActivity: string
  progress: number
  supportNotes: string
}

export interface MenteeSummaryItem {
  label: string
  value: number
  description: string
}

/**
 * Mentor Learning Plans — backend API contract.
 *
 * Represents actual cohort assignments, curriculum modules and sections,
 * training sessions, and progress returned by the backend.
 *
 * The current mentor progress API does not supply completed curriculum
 * sections or competency results. Those values are therefore not included
 * as required fields and must not be fabricated by the frontend.
 */
export type MentorApiLearningPlanStatus =
  | 'Draft'
  | 'Active'
  | 'Paused'
  | 'Completed'
  | 'Cancelled'

export type MentorApiLearningModuleStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Completed'
  | 'Needs Support'

export type MentorApiLearningSessionType =
  | 'Theory'
  | 'Practical'
  | 'Combined'

export type MentorApiLearningSessionStatus =
  | 'Planned'
  | 'In Progress'
  | 'Completed'
  | 'Postponed'
  | 'Cancelled'

export interface MentorApiLearningPlanModule {
  id: string
  title: string
  description: string | null
  sectionsCount: number | null
  // Progress of the cohort's active mentees; null means unavailable.
  progress: MentorPlanModuleProgress | null
}

export interface MentorPlanModuleProgress {
  averageProgress: number | null
  completedMentees: number
  trackedMentees: number
}

export interface MentorPlanMentee {
  id: string
  name: string
  averageProgress: number | null
  completedModules: number
  totalModules: number
  status: MentorProgressStatus | null
}

export interface MentorApiLearningPlanSession {
  id: string
  title: string
  moduleTitle: string
  sessionType: MentorApiLearningSessionType
  cohortId: string
  cohortName: string
  scheduledDate: string
  startTime: string
  endDate: string
  endTime: string
  location: string | null
  status: MentorApiLearningSessionStatus
}

export interface MentorApiLearningPlan {
  id: string
  title: string
  cohortId: string
  cohortName: string
  facility: string | null
  startDate: string | null
  endDate: string | null
  status: MentorApiLearningPlanStatus | null
  modules: MentorApiLearningPlanModule[]
  sessions: MentorApiLearningPlanSession[]
  description: string | null

  // Active mentees with progress records; null when progress is unavailable.
  mentees: MentorPlanMentee[] | null

  /**
   * Calculated from active mentees' actual progress records.
   * Null or undefined means progress is unavailable, not zero.
   */
  averageMenteeProgress?: number | null

  /**
   * Number of mentees associated with the cohort, when available.
   */
  menteesCount?: number | null

  /**
   * Number of progress records used in the progress calculation.
   */
  progressRecordsCount?: number | null

  /**
   * Whether the corresponding backend data was retrieved successfully.
   */
  modulesAvailable?: boolean
  sessionsAvailable?: boolean
}

/**
 * Mentor Assessments
 */
export type MentorAssessmentType =
  | 'Theory'
  | 'Practical'

export type MentorAssessmentStatus =
  | 'Scheduled'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled'

export type MentorAssessmentOutcome =
  | 'Competent'
  | 'Needs Support'
  | 'Pending'

export interface MentorAssessment {
  id: string
  menteeId: string
  menteeName: string
  cohortId: string
  cohortName: string
  facility: string
  moduleTitle: string
  assessmentType: MentorAssessmentType
  scheduledDate: string
  assessor: string
  status: MentorAssessmentStatus
  outcome: MentorAssessmentOutcome
  notes: string
  followUpRequired: boolean
}

export interface MentorAssessmentSummary {
  totalAssessments: number
  scheduledAssessments: number
  completedAssessments: number
  menteesNeedingSupport: number
}

export interface MentorAssessmentFormValues {
  status: MentorAssessmentStatus
  outcome: MentorAssessmentOutcome
  notes: string
  followUpRequired: boolean
}

/**
 * Mentor Cohort Submissions
 */
export type CohortSubmissionStatus =
  | 'Not Ready'
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'Returned'
  | 'Approved'

export interface MentorCohortSubmission {
  id: string
  cohortId: string
  cohortName: string
  facility: string
  mentorName: string
  menteesCount: number
  competentMentees: number
  completedModules: number
  totalModules: number
  completionPercentage: number
  status: CohortSubmissionStatus
  mentorNotes: string
  submittedAt: string | null
  reviewedAt: string | null
  reviewer: string | null
  reviewFeedback: string
}

/**
 * Mentee identity and cohort associations returned by the backend.
 *
 * Learning and competency metrics are intentionally excluded.
 */
export interface MentorAssignedMentee {
  id: string
  name: string
  email: string
  cohortNames: string[]
  facilityNames: string[]
  // False when a cohort's progress could not be loaded.
  progressAvailable: boolean
  averageProgress: number | null
  completedModules: number
  // Null when no modules are assigned or progress is unavailable.
  status: MentorProgressStatus | null
  modules: MentorMenteeModule[]
}

export type MentorProgressStatus = 'Not started' | 'In progress' | 'Completed'

export interface MentorMenteeModule {
  id: string
  title: string
  cohortName: string
  progressPercentage: number | null
  status: MentorProgressStatus | null
  startedAt: string | null
  completedAt: string | null
  attempts: MentorMenteeAttempt[]
}

export interface MentorMenteeAttempt {
  id: string
  assessmentId: string
  title: string
  type: string | null
  attemptNumber: number
  score: number | null
  passMark: number | null
  status: string
  submittedAt: string | null
}

/**
 * Mentor Learning Resources — backend-integrated contract.
 *
 * Resources are obtained from active learning materials belonging to
 * modules assigned to the signed-in mentor's cohorts.
 *
 * Uploaded E-books and Slides are retrieved through the authenticated
 * backend download endpoint. Their private file URLs are never exposed.
 *
 * Module sections are the PDFs the mentees read in a module.
 *
 * Videos use their external URL.
 */
export type MentorLearningResourceType =
  | 'Module section'
  | 'E-book'
  | 'Slides'
  | 'Video'

export interface MentorLearningResource {
  id: string
  title: string
  description: string
  type: MentorLearningResourceType
  moduleTitle: string
  fileName: string
  fileSize: string
  externalUrl: string
  // The backend path of the file; null when there is nothing to download.
  downloadPath: string | null
  // The backend gives out section PDFs only while a cohort with the module is active.
  needsActiveCohort: boolean
}
