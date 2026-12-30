// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../services/mentee.service.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/mentee.service.ts')>()),
  getMenteeOverview: vi.fn(),
  getMenteeModules: vi.fn(),
  getMenteeTraining: vi.fn(),
  getMenteeSessions: vi.fn(),
  getCohortHistory: vi.fn(),
  getMenteeAssessments: vi.fn(),
  getMenteeResources: vi.fn(),
  getMenteeFeedback: vi.fn(),
  markMaterialDone: vi.fn(),
  sendFeedback: vi.fn(),
  updateFeedback: vi.fn(),
  startQuiz: vi.fn(),
  submitQuiz: vi.fn(),
  downloadMaterialFile: vi.fn(),
  // Sections have no PDF of their own unless a test gives one.
  downloadSectionPdf: vi.fn(async () => null),
  completeSectionContent: vi.fn(),
  downloadMyReport: vi.fn(),
  saveFile: vi.fn(),
}))

vi.mock('../services/support.service.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/support.service.ts')>()),
  getSupportRequests: vi.fn(),
  sendSupportRequest: vi.fn(),
  updateSupportRequest: vi.fn(),
  getSupportTasks: vi.fn(),
  submitSupportTask: vi.fn(),
}))

// Slides are drawn with pdf.js, which needs a real browser; draw nothing here.
vi.mock('../services/pdfPages.ts', () => ({
  openPdf: vi.fn(async () => ({ pageCount: 3, renderPage: vi.fn(async () => {}), close: vi.fn() })),
}))

vi.mock('../services/report.service.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/report.service.ts')>()),
  getMyReport: vi.fn(),
}))

vi.mock('../services/transfer.service.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/transfer.service.ts')>()),
  getMentorTransfers: vi.fn(),
  requestMentorTransfer: vi.fn(),
}))

vi.mock('../../notifications/services/notifications.service.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../notifications/services/notifications.service.ts')>()),
  getNotifications: vi.fn(),
  getUnreadCount: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  deleteNotification: vi.fn(),
}))

// A test mentee at one facility.
vi.mock('../../../../../app/auth/hooks/useAuth', () => ({
  useAuth: () => ({
    state: {
      status: 'signedIn',
      user: {
        places: [
          {
            organizationAssignmentId: 'assignment-place-1',
            level: 'FACILITY',
            place: { id: 'facility-1', name: 'Test Facility One' },
            roles: [{ code: 'MENTEE', module: 'EMONC' }],
            permissions: [],
          },
        ],
      },
    },
  }),
}))

import * as service from '../services/mentee.service.ts'
import * as support from '../services/support.service.ts'
import * as notes from '../../notifications/services/notifications.service.ts'
import * as transfers from '../services/transfer.service.ts'
import * as reports from '../services/report.service.ts'
import type {
  MenteeAssessment,
  MenteeFeedback,
  MenteeModule,
  MenteeOverview,
  MenteeResource,
} from '../services/mentee.service.ts'
import type { SupportRequest } from '../services/support.service.ts'
import OverviewPage from './OverviewPage'
import MyLearningPage from './MyLearningPage'
import SchedulePage from './SchedulePage'
import AssessmentsPage from './AssessmentsPage'
import FeedbackPage from './FeedbackPage'
import ResourcesPage from './ResourcesPage'
import ChallengesPage from './ChallengesPage'
import ReportPage from './ReportPage'
import NotificationsBell from '../../notifications/components/NotificationsBell'

const mocked = vi.mocked(service)
const supportMock = vi.mocked(support)
const notesMock = vi.mocked(notes)
const transferMock = vi.mocked(transfers)
const reportMock = vi.mocked(reports)

// Carbon's text area measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

afterEach(() => {
  window.localStorage.clear()
  cleanup()
  vi.clearAllMocks()
})

// One test mentee's training, as the pages receive it.

const learningModule: MenteeModule = {
  assignmentId: 'assignment-1',
  progressId: 'progress-1',
  id: 'module-1',
  title: 'Postpartum haemorrhage',
  description: 'Recognise and manage PPH.',
  objectives: 'Recognise PPH early.',
  durationMinutes: 90,
  cohortId: 'cohort-1',
  cohortName: 'Test Cohort A',
  status: 'In progress',
  progress: 50,
  sections: [
    { id: 'section-1', title: 'Recognition', completed: true, locked: false },
    { id: 'section-2', title: 'Management', completed: false, locked: false },
    { id: 'section-3', title: 'Referral', completed: false, locked: true },
  ],
  completedSections: 1,
  materialsLocked: false,
  materialsUnavailable: false,
  materials: [
    {
      id: 'material-1',
      title: 'PPH video',
      description: '',
      type: 'Video',
      hasFile: true,
      fileName: 'pph.mp4',
      externalUrl: null,
      duration: '10 min',
      isRequired: true,
      completed: false,
      watched: 40,
      durationSeconds: 600,
    },
  ],
}

const quiz: MenteeAssessment = {
  id: 'quiz-1',
  title: 'Recognition quiz',
  kind: 'Section quiz',
  passMark: 80,
  assignmentId: 'assignment-1',
  moduleTitle: 'Postpartum haemorrhage',
  sectionTitle: 'Recognition',
  status: 'Not passed',
  locked: false,
  lockedReason: null,
  attemptCount: 1,
  score: 60,
  lastSubmittedAt: '2026-12-10T08:00:00Z',
}

const session = {
  id: 'session-1',
  title: 'PPH skills drill',
  description: 'Hands-on drill.',
  moduleTitle: 'Postpartum haemorrhage',
  type: 'Practical' as const,
  startDate: '2026-12-21',
  startTime: '09:00',
  endDate: '2026-12-21',
  endTime: '13:00',
  venue: 'Skills lab',
  notes: null,
  happeningNow: false,
}

const overview: MenteeOverview = {
  name: 'Test Mentee',
  email: 'test.mentee@example.org',
  phone: '+254 700 000 000',
  facilityId: 'facility-1',
  facilityName: 'Test Facility One',
  joinedAt: '2026-10-01T08:00:00Z',
  cohort: { id: 'cohort-1', name: 'Test Cohort A', startDate: '2026-11-01', endDate: '2027-01-31', facilityName: 'Test Facility One' },
  mentor: { name: 'Test Mentor', email: 'test.mentor@example.org', phone: null },
  learning: {
    totalModules: 1,
    completedModules: 0,
    inProgressModules: 1,
    totalSections: 3,
    completedSections: 1,
    progress: 50,
    modules: [
      { id: 'module-1', title: 'Postpartum haemorrhage', sectionsCount: 3, completedSections: 1, status: 'In progress', progress: 50 },
    ],
  },
  assessments: [
    quiz,
    {
      ...quiz,
      id: 'quiz-final',
      title: 'PPH final exam',
      kind: 'Final exam',
      sectionTitle: null,
      status: 'Not started',
      locked: true,
      lockedReason: 'Opens when every section of the module is done.',
      attemptCount: 0,
      score: null,
      lastSubmittedAt: null,
    },
  ],
  competency: 'Final exam to pass',
  sessions: [session],
}


const waitingRequest: SupportRequest = {
  id: 'request-1',
  title: 'Cannot open the slides',
  description: 'They do not open on the ward tablet.',
  category: 'LEARNING_MATERIALS',
  categoryLabel: 'Learning materials',
  priority: 'MEDIUM',
  status: 'Waiting',
  stage: 'waiting',
  editable: true,
  facilityId: 'facility-1',
  facilityName: 'Test Facility One',
  cohortId: 'cohort-1',
  cohortName: 'Test Cohort A',
  moduleId: 'module-1',
  moduleTitle: 'Postpartum haemorrhage',
  reportedAt: '2026-12-16T08:00:00Z',
  reviewedAt: null,
  reviewNotes: null,
  resolvedAt: null,
  resolution: null,
}

const sentFeedback: MenteeFeedback = {
  id: 'feedback-1',
  category: 'TRAINING',
  categoryLabel: 'Training',
  subject: 'More skills lab time',
  description: 'Could we practise more?',
  status: 'Sent',
  cohortId: 'cohort-1',
  cohortName: 'Test Cohort A',
  moduleId: 'module-1',
  moduleTitle: 'Postpartum haemorrhage',
  sentAt: '2026-12-16T08:00:00Z',
  reply: null,
  repliedBy: null,
  repliedAt: null,
}

describe('Overview', () => {
  function withEverything() {
    mocked.getMenteeOverview.mockResolvedValue(overview)
    mocked.getCohortHistory.mockResolvedValue([
      { id: 'cohort-1', name: 'Test Cohort A', status: 'Active' },
      { id: 'cohort-0', name: 'Test Cohort Pilot', status: 'Completed' },
    ])
    supportMock.getSupportRequests.mockResolvedValue([waitingRequest])
    notesMock.getNotifications.mockResolvedValue([
      { id: 'n-1', kind: 'module', title: 'New module for your cohort', message: 'Pre-eclampsia was given.', read: false, createdAt: '2026-12-16T08:00:00Z' },
    ])
  }

  it('shows progress, sessions, quizzes, mentor, details, support and cohorts', async () => {
    withEverything()
    const onNavigate = vi.fn()
    render(<OverviewPage title="Overview" onNavigate={onNavigate} />)

    expect(await screen.findByRole('heading', { name: 'Welcome back, Test' })).toBeTruthy()
    const modules = screen.getByRole('region', { name: /My modules/ })
    expect(within(modules).getByText('Postpartum haemorrhage')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: /Upcoming sessions/ })).getByText('PPH skills drill')).toBeTruthy()

    const quizzes = screen.getByRole('region', { name: /Quizzes to take/ })
    expect(within(quizzes).getByText('Recognition quiz')).toBeTruthy()
    expect(within(quizzes).queryByText('PPH final exam')).toBeNull()

    expect(screen.getByText('Pass the final exam to be assessed')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Latest challenge' })).getByText('Cannot open the slides')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: /Latest notifications/ })).getByText('New module for your cohort')).toBeTruthy()

    const details = screen.getByRole('region', { name: 'My details' })
    expect(within(details).getByText('test.mentee@example.org')).toBeTruthy()
    expect(within(details).getByText('Test Facility One')).toBeTruthy()
    const mentor = screen.getByRole('region', { name: 'My mentor' })
    expect(within(mentor).getByText('Test Mentor')).toBeTruthy()
    expect(within(mentor).getByText('test.mentor@example.org')).toBeTruthy()

    const cohorts = screen.getByRole('region', { name: /My cohorts/ })
    expect(within(cohorts).getByText('Test Cohort Pilot')).toBeTruthy()
    expect(within(cohorts).getByText(/1 Nov 2026/)).toBeTruthy()
    expect(mocked.getCohortHistory).toHaveBeenCalledWith('assignment-place-1')

    fireEvent.click(within(modules).getByRole('button', { name: 'View all' }))
    expect(onNavigate).toHaveBeenCalledWith('/mentee/cohort')
  })

  it('still shows the dashboard when the extra parts fail', async () => {
    mocked.getMenteeOverview.mockResolvedValue(overview)
    mocked.getCohortHistory.mockRejectedValue(new Error('Forbidden'))
    supportMock.getSupportRequests.mockRejectedValue(new Error('Forbidden'))
    notesMock.getNotifications.mockRejectedValue(new Error('Forbidden'))
    render(<OverviewPage title="Overview" />)

    expect(await screen.findByRole('heading', { name: 'Welcome back, Test' })).toBeTruthy()
    expect(screen.getByText('Your challenges could not be loaded.')).toBeTruthy()
    expect(screen.getByText('Your notifications could not be loaded.')).toBeTruthy()
    // Without the report, the current cohort still shows.
    expect(within(screen.getByRole('region', { name: /My cohorts/ })).getByText('Test Cohort A')).toBeTruthy()
  })

  it('links to the report page', async () => {
    withEverything()
    const onNavigate = vi.fn()
    render(<OverviewPage title="Overview" onNavigate={onNavigate} />)
    fireEvent.click(await screen.findByRole('button', { name: 'View my report' }))
    expect(onNavigate).toHaveBeenCalledWith('/mentee/report')
  })

  it('says when it could not load, and tries again', async () => {
    withEverything()
    mocked.getMenteeOverview.mockRejectedValueOnce(new Error('Server unavailable'))
    render(<OverviewPage title="Overview" />)

    expect(await screen.findByText('Server unavailable')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Welcome back, Test' })).toBeTruthy()
    expect(mocked.getMenteeOverview).toHaveBeenCalledTimes(2)
  })

})

describe('My learning', () => {
  it('shows the details of the cohort above its modules', async () => {
    mocked.getMenteeModules.mockResolvedValue([learningModule])
    mocked.getMenteeOverview.mockResolvedValue({ ...overview, mentor: { ...overview.mentor!, phone: '+254 711 000 000' } })
    render(<MyLearningPage title="My cohort" />)

    const details = await screen.findByRole('region', { name: 'Cohort details' })
    expect(within(details).getByText('Test Cohort A')).toBeTruthy()
    expect(within(details).getByText('Test Facility One')).toBeTruthy()
    expect(within(details).getByText('1 November 2026')).toBeTruthy()
    expect(within(details).getByText(/^31 January 2027/)).toBeTruthy()
    expect(within(details).getByText('Test Mentor')).toBeTruthy()
    expect(within(details).getByRole('link', { name: 'test.mentor@example.org' }).getAttribute('href')).toBe('mailto:test.mentor@example.org')
    expect(within(details).getByRole('link', { name: '+254 711 000 000' }).getAttribute('href')).toBe('tel:+254711000000')
    expect(within(details).getByText(/^PPH skills drill · .*Skills lab$/)).toBeTruthy()
  })

  it('says when there is no active cohort', async () => {
    mocked.getMenteeModules.mockResolvedValue([])
    mocked.getMenteeOverview.mockResolvedValue({ ...overview, cohort: null, mentor: null, sessions: [] })
    render(<MyLearningPage title="My cohort" />)
    expect(await screen.findByText('No active cohort')).toBeTruthy()
  })

  it('still shows the modules when the cohort details cannot be loaded', async () => {
    mocked.getMenteeModules.mockResolvedValue([learningModule])
    mocked.getMenteeOverview.mockRejectedValue(new Error('Offline'))
    render(<MyLearningPage title="My cohort" />)
    expect(await screen.findByText('The cohort details could not be loaded.')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Postpartum haemorrhage' })).toBeTruthy()
  })

  it('marks a material done and shows the updated module', async () => {
    mocked.getMenteeModules
      .mockResolvedValueOnce([learningModule])
      .mockResolvedValueOnce([{ ...learningModule, materials: [{ ...learningModule.materials[0], completed: true }] }])
    mocked.markMaterialDone.mockResolvedValue()
    render(<MyLearningPage title="My learning" />)

    const module = await screen.findByRole('region', { name: 'Postpartum haemorrhage' })
    expect(within(module).getByText('Recognition')).toBeTruthy()
    expect(within(module).getByText('(completed)')).toBeTruthy()
    expect(within(module).getByText('(locked)')).toBeTruthy()
    expect(within(module).getByText('Recognise PPH early.')).toBeTruthy()
    expect(within(module).getByText(/40% watched/)).toBeTruthy()

    fireEvent.click(within(module).getByRole('button', { name: 'Mark as done' }))

    expect(await within(module).findByText('Done')).toBeTruthy()
    expect(mocked.markMaterialDone).toHaveBeenCalledWith('progress-1', 'material-1', 600)
    expect(mocked.getMenteeModules).toHaveBeenCalledTimes(2)
  })

  it('locks the materials of a locked section', async () => {
    const slides = (id: string, title: string) => ({
      ...learningModule.materials[0],
      id,
      title,
      type: 'Slides' as const,
      fileName: `${id}.pdf`,
      watched: 0,
      durationSeconds: null,
    })
    mocked.getMenteeModules.mockResolvedValue([
      {
        ...learningModule,
        materials: [slides('material-2', 'Section 2: Management - slides'), slides('material-3', 'Section 3: Referral - slides')],
      },
    ])
    render(<MyLearningPage title="My cohort" />)

    const module = await screen.findByRole('region', { name: 'Postpartum haemorrhage' })
    expect(await within(module).findByRole('button', { name: 'Open Section 2: Management - slides' })).toBeTruthy()
    expect(within(module).queryByRole('button', { name: 'Open Section 3: Referral - slides' })).toBeNull()
    // PDF slides show how much has been viewed instead of a Mark as done button.
    expect(within(module).queryByRole('button', { name: 'Mark as done' })).toBeNull()
    expect(within(module).getAllByText('0% viewed').length).toBeGreaterThan(0)
    expect(within(module).getByText('Locked: finish the previous section first')).toBeTruthy()
  })

  it('counts the slides opened and marks the section done when every slide is seen', async () => {
    const slides = (id: string, title: string) => ({
      ...learningModule.materials[0],
      id,
      title,
      type: 'Slides' as const,
      fileName: `${id}.pdf`,
      duration: null,
      watched: 0,
    })
    mocked.getMenteeModules.mockResolvedValue([
      { ...learningModule, materials: [slides('slides-1', 'Section 1: Recognition - slides')] },
    ])
    mocked.downloadMaterialFile.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }))
    mocked.markMaterialDone.mockResolvedValue()
    render(<MyLearningPage title="My cohort" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Open section Recognition' }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText(/Viewed 1 of 3 slides \(33%\)/)).toBeTruthy()
    expect(within(dialog).queryByRole('button', { name: 'Mark as done' })).toBeNull()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }))
    expect(await within(dialog).findByText(/Viewed 2 of 3 slides/)).toBeTruthy()
    expect(mocked.markMaterialDone).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(mocked.markMaterialDone).toHaveBeenCalledWith('progress-1', 'slides-1', null))
    expect(mocked.markMaterialDone).toHaveBeenCalledTimes(1)
  })

  it('plays a YouTube video inside the page and marks it done from there', async () => {
    const video = {
      ...learningModule.materials[0],
      hasFile: false,
      fileName: '',
      externalUrl: 'https://www.youtube.com/watch?v=tSGC7VHoN_E',
    }
    mocked.getMenteeModules
      .mockResolvedValueOnce([{ ...learningModule, materials: [video] }])
      .mockResolvedValueOnce([{ ...learningModule, materials: [{ ...video, completed: true }] }])
    mocked.markMaterialDone.mockResolvedValue()
    const open = vi.spyOn(window, 'open')
    render(<MyLearningPage title="My cohort" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Open PPH video' }))
    const frame = await screen.findByTitle('PPH video')
    expect(frame.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/tSGC7VHoN_E')
    expect(open).not.toHaveBeenCalled()

    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark as done' }))
    await waitFor(() => expect(mocked.markMaterialDone).toHaveBeenCalledWith('progress-1', 'material-1', 600))
    await waitFor(() => expect(screen.queryByTitle('PPH video')).toBeNull())
    open.mockRestore()
  })

  it('opens a section\'s own slides when the section is clicked', async () => {
    const sectionSlides = (id: string, title: string) => ({
      ...learningModule.materials[0],
      id,
      title,
      type: 'Slides' as const,
      fileName: `${id}.pdf`,
      duration: null,
      watched: 0,
    })
    mocked.getMenteeModules.mockResolvedValue([
      {
        ...learningModule,
        materials: [sectionSlides('slides-1', 'Section 1: Recognition - slides'), sectionSlides('slides-2', 'Section 2: Management - slides')],
      },
    ])
    mocked.downloadMaterialFile.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }))
    render(<MyLearningPage title="My cohort" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Open section Management' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Section 2: Management - slides')).toBeTruthy()
    expect(await within(dialog).findByText('Slide 1 of 3')).toBeTruthy()
    expect(mocked.downloadMaterialFile).toHaveBeenCalledWith('slides-2')
    expect(screen.queryByRole('button', { name: 'Open section Referral' })).toBeNull()
  })

  it("opens a section's own PDF and marks the section read once every slide is seen", async () => {
    mocked.getMenteeModules.mockResolvedValue([{ ...learningModule, materials: [] }])
    mocked.downloadSectionPdf.mockResolvedValueOnce(new Blob(['pdf'], { type: 'application/pdf' }))
    mocked.completeSectionContent.mockResolvedValue()
    render(<MyLearningPage title="My cohort" />)

    expect(await screen.findByText('No other materials')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Open section Management' }))
    const dialog = await screen.findByRole('dialog')
    expect(mocked.downloadSectionPdf).toHaveBeenCalledWith('section-2', 'progress-1')
    expect(within(dialog).getByText('Management')).toBeTruthy()
    expect(await within(dialog).findByText(/Viewed 1 of 3 slides \(33%\)/)).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }))
    expect(await within(dialog).findByText(/Viewed 2 of 3 slides/)).toBeTruthy()
    expect(mocked.completeSectionContent).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(mocked.completeSectionContent).toHaveBeenCalledWith('progress-1', 'section-2'))
    expect(mocked.completeSectionContent).toHaveBeenCalledTimes(1)
    expect(mocked.markMaterialDone).not.toHaveBeenCalled()
    expect(mocked.downloadMaterialFile).not.toHaveBeenCalled()
  })

  it("shows how much of a section's PDF was viewed", async () => {
    window.localStorage.setItem('emonc-slides-seen:progress-1:section:section-2', JSON.stringify({ pages: [1], total: 3 }))
    mocked.getMenteeModules.mockResolvedValue([{ ...learningModule, materials: [] }])
    render(<MyLearningPage title="My cohort" />)
    expect(await screen.findByText('33% viewed')).toBeTruthy()
  })

  it('says when materials are still locked', async () => {
    mocked.getMenteeModules.mockResolvedValue([{ ...learningModule, materials: [], materialsLocked: true }])
    render(<MyLearningPage title="My learning" />)
    expect(await screen.findByText('Materials locked')).toBeTruthy()
  })

  it('says when no module has been given yet', async () => {
    mocked.getMenteeModules.mockResolvedValue([])
    render(<MyLearningPage title="My learning" />)
    expect(await screen.findByText('No modules yet')).toBeTruthy()
  })
})

describe('Schedule', () => {
  it('shows the next session and every upcoming one', async () => {
    mocked.getMenteeSessions.mockResolvedValue([session, { ...session, id: 'session-2', title: 'Screening theory', type: 'Theory', venue: null }])
    render(<SchedulePage title="Schedule" />)

    const next = await screen.findByRole('region', { name: 'PPH skills drill' })
    expect(within(next).getByText('Next session')).toBeTruthy()
    expect(within(next).getByText(/09:00 – 13:00/)).toBeTruthy()
    const table = screen.getByRole('region', { name: /All upcoming sessions/ })
    expect(within(table).getByText('Screening theory')).toBeTruthy()
    expect(within(table).getByText('Not set')).toBeTruthy()
  })

  it('says when nothing is planned', async () => {
    mocked.getMenteeSessions.mockResolvedValue([])
    render(<SchedulePage title="Schedule" />)
    expect(await screen.findByText('Nothing planned yet')).toBeTruthy()
  })
})

describe('Assessments', () => {
  it('retakes a quiz: every question answered, then the result', async () => {
    mocked.getMenteeAssessments
      .mockResolvedValueOnce([quiz])
      .mockResolvedValueOnce([{ ...quiz, status: 'Passed', attemptCount: 2, score: 100 }])
    mocked.startQuiz.mockResolvedValue({
      attemptId: 'attempt-1',
      attemptNumber: 1,
      title: 'Recognition quiz',
      passMark: 80,
      questions: [
        { id: 'q-1', text: 'PPH is blood loss over 500 ml', type: 'TRUE_FALSE', options: ['TRUE', 'FALSE'], points: 1 },
        { id: 'q-2', text: 'First drug to give?', type: 'MULTIPLE_CHOICE', options: ['Oxytocin', 'Paracetamol'], points: 1 },
      ],
    })
    mocked.submitQuiz.mockResolvedValue({ score: 100, passMark: 80, passed: true, message: 'Congratulations.' })
    render(<AssessmentsPage title="Assessments" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Try again: Recognition quiz' }))
    await screen.findByRole('heading', { name: 'Recognition quiz' })
    const submit = screen.getByRole('button', { name: 'Submit answers' }) as HTMLButtonElement
    expect(submit.disabled).toBe(true)

    fireEvent.click(screen.getByLabelText('True'))
    fireEvent.click(screen.getByLabelText('Oxytocin'))
    expect(submit.disabled).toBe(false)
    fireEvent.click(submit)

    expect(await screen.findByRole('heading', { name: 'Passed' })).toBeTruthy()
    expect(mocked.submitQuiz).toHaveBeenCalledWith('attempt-1', { 'q-1': 'TRUE', 'q-2': 'Oxytocin' })

    fireEvent.click(screen.getByRole('button', { name: 'Back to quizzes' }))
    const table = await screen.findByRole('region', { name: /My quizzes/ })
    expect(await within(table).findByText('100%')).toBeTruthy()
    expect(mocked.startQuiz).toHaveBeenCalledWith(quiz)
    expect(mocked.getMenteeAssessments).toHaveBeenCalledTimes(2)
  })

  it('starts quizzes not taken yet, and says why locked ones are closed', async () => {
    mocked.getMenteeAssessments.mockResolvedValue([
      { ...quiz, id: 'quiz-new', title: 'Management quiz', status: 'Not started', attemptCount: 0, score: null },
      overview.assessments[1],
      { ...quiz, id: 'quiz-open', title: 'Open quiz', status: 'In progress' },
    ])
    mocked.startQuiz.mockResolvedValue({ attemptId: 'attempt-9', attemptNumber: 1, title: 'Management quiz', passMark: 80, questions: [] })
    render(<AssessmentsPage title="Assessments" />)

    expect(await screen.findByText('Opens when every section of the module is done.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /PPH final exam/ })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Start: Management quiz' }))
    expect(await screen.findByRole('heading', { name: 'Management quiz' })).toBeTruthy()
    expect(mocked.startQuiz).toHaveBeenCalledWith(expect.objectContaining({ id: 'quiz-new' }))
  })

  it('continues a quiz the mentee left unfinished', async () => {
    mocked.getMenteeAssessments.mockResolvedValue([{ ...quiz, id: 'quiz-open', title: 'Open quiz', status: 'In progress' }])
    mocked.startQuiz.mockResolvedValue({ attemptId: 'attempt-1', attemptNumber: 1, title: 'Open quiz', passMark: 80, questions: [] })
    render(<AssessmentsPage title="Assessments" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Continue: Open quiz' }))
    expect(await screen.findByRole('heading', { name: 'Open quiz' })).toBeTruthy()
    expect(mocked.startQuiz).toHaveBeenCalledWith(expect.objectContaining({ id: 'quiz-open' }))
  })
})

describe('Feedback', () => {
  it('sends feedback about a module and shows it was sent', async () => {
    mocked.getMenteeFeedback.mockResolvedValue([])
    mocked.getMenteeTraining.mockResolvedValue({ cohorts: [], modules: [learningModule] })
    mocked.sendFeedback.mockResolvedValue(sentFeedback)
    render(<FeedbackPage title="Feedback" />)

    const send = await screen.findByRole('button', { name: 'Send feedback' })
    fireEvent.click(send)
    expect(await screen.findByText('Enter a subject.')).toBeTruthy()
    expect(mocked.sendFeedback).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Great drill' } })
    fireEvent.change(screen.getByLabelText('Your feedback'), { target: { value: 'More practice please.' } })
    fireEvent.click(send)

    expect(await screen.findByText(/Feedback sent\./)).toBeTruthy()
    expect(mocked.sendFeedback).toHaveBeenCalledWith({
      category: 'TRAINING',
      subject: 'Great drill',
      description: 'More practice please.',
      cohortId: 'cohort-1',
      trainingModuleId: 'module-1',
    })
  })

  it('shows a reply when there is one', async () => {
    mocked.getMenteeTraining.mockResolvedValue({ cohorts: [], modules: [learningModule] })
    mocked.getMenteeFeedback.mockResolvedValue([
      {
        ...sentFeedback,
        status: 'Replied',
        reply: 'We will split it.',
        repliedBy: 'Test Mentor',
        repliedAt: '2026-12-16T10:00:00Z',
      },
    ])
    render(<FeedbackPage title="Feedback" />)

    fireEvent.click(await screen.findByRole('button', { name: 'More skills lab time' }))
    expect(screen.getByText('Reply from Test Mentor')).toBeTruthy()
    expect(screen.getByText('We will split it.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
  })

  it('changes feedback nobody has reviewed yet', async () => {
    mocked.getMenteeTraining.mockResolvedValue({ cohorts: [], modules: [learningModule] })
    mocked.getMenteeFeedback.mockResolvedValue([sentFeedback])
    mocked.updateFeedback.mockResolvedValue(sentFeedback)
    render(<FeedbackPage title="Feedback" />)

    fireEvent.click(await screen.findByRole('button', { name: 'More skills lab time' }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))

    const form = screen.getByRole('region', { name: 'Change your feedback' })
    const subject = within(form).getByLabelText('Subject') as HTMLInputElement
    expect(subject.value).toBe('More skills lab time')
    fireEvent.change(subject, { target: { value: 'More skills lab time, please' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Your changes were saved.')).toBeTruthy()
    expect(mocked.updateFeedback).toHaveBeenCalledWith('feedback-1', {
      category: 'TRAINING',
      subject: 'More skills lab time, please',
      description: 'Could we practise more?',
      cohortId: 'cohort-1',
      trainingModuleId: 'module-1',
    })
  })
})

describe('Resources', () => {
  const resource = (id: string, moduleTitle: string): MenteeResource => ({
    id,
    title: `Resource ${id}`,
    description: '',
    type: 'E-book',
    moduleTitle,
    hasFile: true,
    fileName: `${id}.pdf`,
    externalUrl: null,
    duration: null,
  })

  it('lists the materials of each module, filters them and downloads one', async () => {
    const blob = new Blob(['pdf'])
    mocked.getMenteeResources.mockResolvedValue([
      resource('material-1', 'Postpartum haemorrhage'),
      resource('material-2', 'Pre-eclampsia'),
    ])
    mocked.downloadMaterialFile.mockResolvedValue(blob)
    render(<ResourcesPage title="Resources" />)

    expect(await screen.findByText('Resource material-1')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Module'), { target: { value: 'Pre-eclampsia' } })
    expect(screen.queryByText('Resource material-1')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Download Resource material-2' }))
    await waitFor(() => expect(mocked.saveFile).toHaveBeenCalledWith(blob, 'material-2.pdf'))
    expect(mocked.downloadMaterialFile).toHaveBeenCalledWith('material-2')
  })

  it('lists section PDFs too, locks the later ones and saves a section once it is read', async () => {
    const sectionPdf = (id: string, title: string, locked: boolean): MenteeResource => ({
      ...resource(`section:${id}`, 'Postpartum haemorrhage'),
      title,
      type: 'Slides',
      fileName: `${title}.pdf`,
      section: { id, progressId: 'progress-1', locked, completed: false },
    })
    mocked.getMenteeResources.mockResolvedValue([
      sectionPdf('section-1', 'Recognition', false),
      sectionPdf('section-2', 'Management', true),
    ])
    mocked.downloadSectionPdf.mockResolvedValueOnce(new Blob(['pdf'], { type: 'application/pdf' }))
    mocked.completeSectionContent.mockResolvedValue()
    render(<ResourcesPage title="Modules" />)

    expect(await screen.findByText('Management')).toBeTruthy()
    expect(screen.getByText('Locked: finish the previous section first')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Open Management' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Download Management' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Open Recognition' }))
    const dialog = await screen.findByRole('dialog')
    expect(mocked.downloadSectionPdf).toHaveBeenCalledWith('section-1', 'progress-1')
    expect(await within(dialog).findByText(/Viewed 1 of 3 slides/)).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }))
    expect(await within(dialog).findByText(/Viewed 2 of 3 slides/)).toBeTruthy()
    expect(mocked.completeSectionContent).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(mocked.completeSectionContent).toHaveBeenCalledWith('progress-1', 'section-1'))
    expect(mocked.downloadMaterialFile).not.toHaveBeenCalled()
  })

  it('downloads a section PDF without marking the section read', async () => {
    const blob = new Blob(['pdf'], { type: 'application/pdf' })
    mocked.getMenteeResources.mockResolvedValue([
      {
        ...resource('section:section-1', 'Postpartum haemorrhage'),
        title: 'Recognition',
        fileName: 'Recognition.pdf',
        section: { id: 'section-1', progressId: 'progress-1', locked: false, completed: false },
      },
    ])
    mocked.downloadSectionPdf.mockResolvedValueOnce(blob)
    render(<ResourcesPage title="Modules" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Download Recognition' }))
    await waitFor(() => expect(mocked.saveFile).toHaveBeenCalledWith(blob, 'Recognition.pdf'))
    expect(mocked.downloadSectionPdf).toHaveBeenCalledWith('section-1', 'progress-1')
    expect(mocked.completeSectionContent).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens a PowerPoint in the page window with a download, since browsers cannot show it', async () => {
    const blob = new Blob(['pptx'])
    mocked.getMenteeResources.mockResolvedValue([{ ...resource('material-3', 'Cord prolapse'), type: 'Slides', fileName: 'Module 4.pptx' }])
    mocked.downloadMaterialFile.mockResolvedValue(blob)
    render(<ResourcesPage title="Modules" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Open Resource material-3' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('PowerPoint files cannot be shown in the browser.')).toBeTruthy()
    expect(mocked.downloadMaterialFile).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Download' }))
    await waitFor(() => expect(mocked.saveFile).toHaveBeenCalledWith(blob, 'Module 4.pptx'))
  })

  it('shows PDF slides one at a time inside the page, with no download', async () => {
    mocked.getMenteeResources.mockResolvedValue([resource('material-1', 'Postpartum haemorrhage')])
    mocked.downloadMaterialFile.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }))
    render(<ResourcesPage title="Modules" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Open Resource material-1' }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Slide 1 of 3')).toBeTruthy()
    expect(mocked.downloadMaterialFile).toHaveBeenCalledWith('material-1')

    expect((within(dialog).getByRole('button', { name: 'Previous' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }))
    expect(await within(dialog).findByText('Slide 2 of 3')).toBeTruthy()
    fireEvent.keyDown(within(dialog).getByRole('region', { name: 'Resource material-1 slides' }), { key: 'ArrowRight' })
    expect(await within(dialog).findByText('Slide 3 of 3')).toBeTruthy()

    expect(within(dialog).queryByRole('button', { name: 'Download' })).toBeNull()
    expect(within(dialog).queryByRole('link')).toBeNull()
  })
})

describe('Support', () => {
  function withTraining() {
    supportMock.getSupportTasks.mockResolvedValue([])
    mocked.getMenteeTraining.mockResolvedValue({
      cohorts: [{ id: 'cohort-1', name: 'Test Cohort A', status: 'Active' }],
      modules: [learningModule],
    })
    mocked.getMenteeOverview.mockResolvedValue(overview)
    transferMock.getMentorTransfers.mockResolvedValue([])
  }

  it('reports a problem for the mentee’s facility and cohort', async () => {
    withTraining()
    supportMock.getSupportRequests.mockResolvedValueOnce([]).mockResolvedValueOnce([waitingRequest])
    supportMock.sendSupportRequest.mockResolvedValue(waitingRequest)
    render(<ChallengesPage title="Challenges" />)

    const form = await screen.findByRole('region', { name: 'Report a challenge' })
    fireEvent.click(within(form).getByRole('button', { name: 'Send challenge' }))
    expect(await within(form).findByText('Say what the challenge is.')).toBeTruthy()

    fireEvent.change(within(form).getByLabelText('Module (optional)'), { target: { value: 'module-1' } })
    fireEvent.change(within(form).getByLabelText('What is the challenge?'), { target: { value: 'Cannot open the slides' } })
    fireEvent.change(within(form).getByLabelText('Details'), { target: { value: 'They do not open on the ward tablet.' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Send challenge' }))

    expect(await screen.findByText(/Your challenge was sent/)).toBeTruthy()
    expect(supportMock.sendSupportRequest).toHaveBeenCalledWith({
      facilityId: 'facility-1',
      cohortId: 'cohort-1',
      trainingModuleId: 'module-1',
      category: 'TRAINING',
      priority: 'MEDIUM',
      title: 'Cannot open the slides',
      description: 'They do not open on the ward tablet.',
    })
    expect(await screen.findByText('Nobody has picked this up yet. You can still change it.')).toBeTruthy()
  })

  it('shows what was done, and only lets waiting requests be changed', async () => {
    withTraining()
    const worked: SupportRequest = {
      ...waitingRequest,
      id: 'request-2',
      title: 'No oxytocin',
      status: 'In progress',
      stage: 'open',
      editable: false,
      reviewedAt: '2026-12-14T08:00:00Z',
      reviewNotes: 'Stock ordered from the county store.',
    }
    supportMock.getSupportRequests.mockResolvedValue([worked, waitingRequest])
    supportMock.updateSupportRequest.mockResolvedValue(waitingRequest)
    render(<ChallengesPage title="Challenges" />)

    fireEvent.click(await screen.findByRole('button', { name: 'No oxytocin' }))
    expect(screen.getByText('Stock ordered from the county store.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Cannot open the slides' }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    const form = screen.getByRole('region', { name: 'Change your challenge' })
    fireEvent.change(within(form).getByLabelText('How urgent'), { target: { value: 'HIGH' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Your changes were saved.')).toBeTruthy()
    expect(supportMock.updateSupportRequest).toHaveBeenCalledWith(
      'request-1',
      expect.objectContaining({ facilityId: 'facility-1', priority: 'HIGH', title: 'Cannot open the slides' }),
    )
  })
})

describe('Support tasks', () => {
  const task = {
    id: 'task-1',
    requestId: 'request-1',
    requestTitle: 'Cannot open the slides',
    title: 'Try the slides on the ward computer',
    description: 'Open them on the desktop in the nurses station.',
    expectedOutcome: 'Say whether they open.',
    dueDate: '2026-12-10',
    status: 'To do' as const,
    canSubmit: true,
    overdue: true,
    givenBy: 'Test County Mentor',
    completionNotes: null,
    reviewNotes: null,
  }

  it('lists tasks and sends one for review with what was done', async () => {
    mocked.getMenteeTraining.mockResolvedValue({ cohorts: [], modules: [] })
    mocked.getMenteeOverview.mockResolvedValue(overview)
    transferMock.getMentorTransfers.mockResolvedValue([])
    supportMock.getSupportRequests.mockResolvedValue([waitingRequest])
    supportMock.getSupportTasks
      .mockResolvedValueOnce([task])
      .mockResolvedValueOnce([{ ...task, status: 'Sent for review', canSubmit: false, overdue: false, completionNotes: 'They open.' }])
    supportMock.submitSupportTask.mockResolvedValue({ ...task, status: 'Sent for review', canSubmit: false })
    render(<ChallengesPage title="Challenges" />)

    const panel = await screen.findByRole('region', { name: /Tasks given to you/ })
    expect(within(panel).getByText('Overdue')).toBeTruthy()
    fireEvent.click(within(panel).getByRole('button', { name: 'Try the slides on the ward computer' }))
    expect(within(panel).getByText('Say whether they open.')).toBeTruthy()

    fireEvent.click(within(panel).getByRole('button', { name: 'Send for review' }))
    expect(await within(panel).findByText('Say what you did before sending.')).toBeTruthy()
    expect(supportMock.submitSupportTask).not.toHaveBeenCalled()

    fireEvent.change(within(panel).getByLabelText('What did you do?'), { target: { value: 'They open.' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Send for review' }))

    expect(await screen.findByText('Your task was sent to your mentor for review.')).toBeTruthy()
    expect(supportMock.submitSupportTask).toHaveBeenCalledWith('task-1', 'They open.')
    expect(await within(panel).findByText('Sent for review')).toBeTruthy()
  })

  it('still shows requests when tasks cannot be loaded', async () => {
    mocked.getMenteeTraining.mockResolvedValue({ cohorts: [], modules: [] })
    mocked.getMenteeOverview.mockResolvedValue(overview)
    transferMock.getMentorTransfers.mockResolvedValue([])
    supportMock.getSupportRequests.mockResolvedValue([waitingRequest])
    supportMock.getSupportTasks.mockRejectedValue(new Error('Forbidden'))
    render(<ChallengesPage title="Challenges" />)

    expect(await screen.findByRole('button', { name: 'Cannot open the slides' })).toBeTruthy()
    expect(screen.getByText('Your tasks could not be loaded.')).toBeTruthy()
  })
})

describe('Change mentor', () => {
  it('asks to change mentor with a reason, and shows past answers', async () => {
    supportMock.getSupportRequests.mockResolvedValue([])
    supportMock.getSupportTasks.mockResolvedValue([])
    mocked.getMenteeTraining.mockResolvedValue({ cohorts: [], modules: [] })
    mocked.getMenteeOverview.mockResolvedValue(overview)
    const refused = {
      id: 'transfer-1',
      reason: 'RELOCATION' as const,
      reasonLabel: 'I am moving',
      description: 'Moving wards.',
      status: 'Not approved' as const,
      fromCohort: 'Test Cohort A',
      toCohort: null,
      newMentor: null,
      requestedAt: '2026-11-20T08:00:00Z',
      reviewedAt: '2026-11-22T08:00:00Z',
      reviewComments: 'No other mentor is free this term.',
    }
    transferMock.getMentorTransfers
      .mockResolvedValueOnce([refused])
      .mockResolvedValueOnce([{ ...refused, id: 'transfer-2', reason: 'HEALTH', reasonLabel: 'Health', status: 'Waiting', reviewComments: null }, refused])
    transferMock.requestMentorTransfer.mockResolvedValue(refused)
    render(<ChallengesPage title="Challenges" />)

    const panel = await screen.findByRole('region', { name: 'Change mentor' })
    expect(within(panel).getByText('Test Mentor')).toBeTruthy()
    expect(within(panel).getByText('No other mentor is free this term.')).toBeTruthy()

    fireEvent.click(within(panel).getByRole('button', { name: 'Ask to change mentor' }))
    expect(await within(panel).findByText('Choose a reason.')).toBeTruthy()

    fireEvent.change(within(panel).getByLabelText('Reason'), { target: { value: 'HEALTH' } })
    fireEvent.change(within(panel).getByLabelText('Tell your county mentor more'), { target: { value: 'I need a mentor on day shift.' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Ask to change mentor' }))

    expect(await screen.findByText('Your request to change mentor was sent to your county mentor.')).toBeTruthy()
    expect(transferMock.requestMentorTransfer).toHaveBeenCalledWith('HEALTH', 'I need a mentor on day shift.')
    expect(await within(panel).findByText(/waiting for your county mentor/)).toBeTruthy()
    expect(within(panel).queryByRole('button', { name: 'Ask to change mentor' })).toBeNull()
  })
})

describe('My report', () => {
  const report = {
    name: 'Test Mentee',
    generatedAt: '2026-12-17T08:00:00Z',
    summary: { progress: 23, totalModules: 2, completedModules: 0, inProgressModules: 1, attempts: 2, passedAttempts: 1, failedAttempts: 1 },
    modules: [
      {
        id: 'module-1',
        title: 'Postpartum haemorrhage',
        cohortName: 'Test Cohort A',
        progress: 45,
        status: 'In progress' as const,
        sectionsDone: 1,
        sectionsTotal: 3,
        materialsDone: 1,
        materialsTotal: 2,
        completedAt: null,
      },
    ],
    attempts: [
      {
        id: 'attempt-1',
        quiz: 'Recognition quiz',
        kind: 'Section quiz' as const,
        moduleTitle: 'Postpartum haemorrhage',
        attemptNumber: 1,
        score: 60,
        passMark: 80,
        result: 'Not passed' as const,
        date: '2026-12-10T08:00:00Z',
      },
    ],
    cohorts: [
      { id: 'cohort-0', name: 'Test Cohort Pilot', status: 'Completed' as const, joinedAt: '2026-05-01T08:00:00Z', finishedAt: '2026-08-01T08:00:00Z' },
    ],
  }

  it('shows modules, every quiz attempt and the cohort history, and downloads the PDF', async () => {
    reportMock.getMyReport.mockResolvedValue(report)
    const pdf = new Blob(['pdf'])
    mocked.downloadMyReport.mockResolvedValue(pdf)
    render(<ReportPage title="My report" />)

    const modules = await screen.findByRole('region', { name: /Modules/ })
    expect(within(modules).getByText('1 of 3')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: /Quiz attempts/ })).getByText('Not passed')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: /Cohort history/ })).getByText('Test Cohort Pilot')).toBeTruthy()
    expect(reportMock.getMyReport).toHaveBeenCalledWith('assignment-place-1')

    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }))
    await waitFor(() => expect(mocked.saveFile).toHaveBeenCalledWith(pdf, 'emonc-mentee-report.pdf'))
    expect(mocked.downloadMyReport).toHaveBeenCalledWith('assignment-place-1')
  })

  it('still offers the PDF when the report cannot be read', async () => {
    reportMock.getMyReport.mockRejectedValue(new Error('You do not have the required permissions to perform this action.'))
    render(<ReportPage title="My report" />)
    expect(await screen.findByText('You do not have the required permissions to perform this action.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Download PDF' })).toBeTruthy()
  })
})

describe('Notifications bell', () => {
  const list = [
    { id: 'n-1', kind: 'module' as const, title: 'New module', message: 'Pre-eclampsia was given.', read: false, createdAt: '2026-12-16T08:00:00Z' },
    { id: 'n-2', kind: 'feedback' as const, title: 'Feedback reviewed', message: 'It has a reply.', read: false, createdAt: '2026-12-15T08:00:00Z' },
  ]

  it('shows the unread count, marks read and deletes', async () => {
    notesMock.getUnreadCount.mockResolvedValue(2)
    notesMock.getNotifications.mockResolvedValue(list)
    // The bell asks the backend for the count again after each change.
    notesMock.markNotificationRead.mockImplementation(async () => {
      notesMock.getUnreadCount.mockResolvedValue(1)
    })
    notesMock.deleteNotification.mockImplementation(async () => {
      notesMock.getUnreadCount.mockResolvedValue(0)
    })
    render(<NotificationsBell onNavigate={() => {}} />)

    const bell = await screen.findByRole('button', { name: 'Notifications, 2 unread' })
    fireEvent.click(bell)
    const panel = await screen.findByRole('region', { name: 'Notifications' })
    expect(await within(panel).findByText('New module')).toBeTruthy()

    fireEvent.click(within(panel).getByRole('button', { name: /^New module/ }))
    await waitFor(() => expect(notesMock.markNotificationRead).toHaveBeenCalledWith('n-1'))
    expect(await screen.findByRole('button', { name: 'Notifications, 1 unread' })).toBeTruthy()

    fireEvent.click(within(panel).getByRole('button', { name: 'Delete notification: Feedback reviewed' }))
    await waitFor(() => expect(within(panel).queryByText('Feedback reviewed')).toBeNull())
    expect(notesMock.deleteNotification).toHaveBeenCalledWith('n-2')
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeTruthy()
  })

  it('checks for new notifications every minute', async () => {
    vi.useFakeTimers()
    try {
      notesMock.getUnreadCount.mockResolvedValueOnce(0).mockResolvedValue(4)
      render(<NotificationsBell />)
      expect(notesMock.getUnreadCount).toHaveBeenCalledTimes(1)
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000)
      })
      expect(notesMock.getUnreadCount).toHaveBeenCalledTimes(2)
      expect(screen.getByRole('button', { name: 'Notifications, 4 unread' })).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })

  it('marks everything read at once', async () => {
    notesMock.getUnreadCount.mockResolvedValue(2)
    notesMock.getNotifications.mockResolvedValue(list)
    notesMock.markAllNotificationsRead.mockResolvedValue()
    render(<NotificationsBell />)

    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 2 unread' }))
    const panel = await screen.findByRole('region', { name: 'Notifications' })
    await within(panel).findByText('New module')
    fireEvent.click(within(panel).getByRole('button', { name: 'Mark all read' }))

    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeTruthy()
    expect(notesMock.markAllNotificationsRead).toHaveBeenCalled()
  })
})
