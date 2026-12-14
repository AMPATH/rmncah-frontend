
/**
 * Mentor My Cohorts
 */
export interface MentorCohort {
  id: string
  name: string
  facility: string
  menteesCount: number
  completedCount: number
  inProgressCount: number
  needsSupportCount: number
  progress: number
  status: 'Active' | 'Completed' | 'Paused'
  startDate: string
  endDate: string
  trainingModules: string[]
  nextSession: string | null
  description: string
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
 * Mentor Learning Plans — legacy/demo data contract.
 *
 * Retained for compatibility with existing EmONC seed data.
 * Do not use these types for backend API response mapping.
 */
export type LearningPlanStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Completed'
  | 'Needs Attention'
  | 'Paused'

export type LearningModuleStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Completed'
  | 'Needs Support'

export type LearningSessionType =
  | 'Theory'
  | 'Practical'
  | 'Assessment'
  | 'Coaching'

export interface LearningPlanModule {
  id: string
  title: string
  description: string
  sectionsCount: number
  completedSections: number
  status: LearningModuleStatus
  competencyRequired: boolean
  competencyAchieved: boolean
}

export interface LearningPlanSession {
  id: string
  title: string
  moduleTitle: string
  sessionType: LearningSessionType
  scheduledDate: string
  startTime: string
  endTime: string
  location: string
  status: 'Scheduled' | 'Completed' | 'Rescheduled' | 'Cancelled'
}

export interface MentorLearningPlan {
  id: string
  title: string
  cohortId: string
  cohortName: string
  facility: string
  startDate: string
  endDate: string
  status: LearningPlanStatus
  modules: LearningPlanModule[]
  sessions: LearningPlanSession[]
  description: string
}

export interface LearningPlanSummary {
  totalPlans: number
  activePlans: number
  completedPlans: number
  modulesRequiringSupport: number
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
  | 'Not Started'
  | 'In Progress'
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
  | 'Scheduled'
  | 'In Progress'
  | 'Completed'
  | 'Postponed'
  | 'Cancelled'

export interface MentorApiLearningPlanModule {
  id: string
  title: string
  description: string
  sectionsCount: number
}

export interface MentorApiLearningPlanSession {
  id: string
  title: string
  moduleTitle: string
  sessionType: MentorApiLearningSessionType
  scheduledDate: string
  startTime: string
  endTime: string
  location: string | null
  status: MentorApiLearningSessionStatus
}

export interface MentorApiLearningPlan {
  id: string
  title: string
  cohortId: string
  cohortName: string
  facility: string
  startDate: string
  endDate: string
  status: MentorApiLearningPlanStatus
  modules: MentorApiLearningPlanModule[]
  sessions: MentorApiLearningPlanSession[]
  description: string

  /**
   * Calculated from actual mentee progress records.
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
  progressRecordsCount?: number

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
 * Videos use their external URL.
 */
export type MentorLearningResourceType =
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
  canDownload: boolean
}
