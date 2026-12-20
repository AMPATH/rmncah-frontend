
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { useAuth } from '../../../app/auth/hooks/useAuth'

import Sidebar from '../layout/sidebar/Sidebar'
import EmONCTopbar from '../layout/topbar/EmONCTopbar'

import type { UserRole } from '../config/roles'
import { getEmoncRoles } from '../config/roleAccess'
import { navigationByRole } from '../config/navigation'

// County Mentor pages
import CountyMentorOverviewPage from '../features/county-mentor/pages/OverviewPage'
import CountyMentorsPage from '../features/county-mentor/pages/MentorsPage'
import CountyCohortsPage from '../features/county-mentor/pages/CohortsPage'
import CountyMenteesPage from '../features/county-mentor/pages/MenteesPage'
import CountyFacilitiesPage from '../features/county-mentor/pages/FacilitiesPage'
import CountyFeedbackPage from '../features/county-mentor/pages/FeedbackPage'
import CountyReportsPage from '../features/county-mentor/pages/ReportsPage'

// Facility Assessments
import FacilityAssessmentsPage from '../features/facility-assessments/pages/FacilityAssessmentsPage'

// Program Lead pages
import ProgramLeadOverviewPage from '../features/program-lead/pages/OverviewPage'
import TrainingModulesPage from '../features/program-lead/pages/TrainingModulesPage'
import ModuleSectionsPage from '../features/program-lead/pages/ModuleSectionsPage'
import LearningMaterialsPage from '../features/program-lead/pages/LearningMaterialsPage'
import AssessmentQuestionsPage from '../features/program-lead/pages/AssessmentQuestionsPage'
import ProgramLeadReportsPage from '../features/program-lead/pages/ReportsPage'
import ModuleLibraryPage from '../features/program-lead/pages/ModuleLibraryPage'
import ProgramLeadMentorsPage from '../features/program-lead/pages/MentorsPage'
import ProgramLeadMenteesPage from '../features/program-lead/pages/MenteesPage'
import ProgramLeadCohortsPage from '../features/program-lead/pages/CohortsPage'

// Mentor pages
import MentorOverviewPage from '../features/mentor/pages/OverviewPage'
import MyCohortsPage from '../features/mentor/pages/MyCohortsPage'
import MenteesPage from '../features/mentor/pages/MenteesPage'
import LearningPlanPage from '../features/mentor/pages/LearningPlanPage'
import AssessmentsPage from '../features/mentor/pages/AssessmentsPage'
import ResourcesPage from '../features/mentor/pages/ResourcesPage'
import CohortSubmissionsPage from '../features/mentor/pages/CohortSubmissionsPage'
import FeedbackPage from '../features/mentor/pages/FeedbackPage'

// Mentee pages
import MenteeOverviewPage from '../features/mentee/pages/OverviewPage'
import MyLearningPage from '../features/mentee/pages/MyLearningPage'
import SchedulePage from '../features/mentee/pages/SchedulePage'
import MenteeAssessmentsPage from '../features/mentee/pages/AssessmentsPage'
import MenteeResourcesPage from '../features/mentee/pages/ResourcesPage'
import MenteeFeedbackPage from '../features/mentee/pages/FeedbackPage'
import MenteeChallengesPage from '../features/mentee/pages/ChallengesPage'
import MenteeReportPage from '../features/mentee/pages/ReportPage'
import NotificationsBell from '../features/mentee/components/notifications/NotificationsBell'

// System Administrator pages
import AdminOverviewPage from '../features/system-admin/pages/OverviewPage'
import AdminUserManagementPage from '../features/system-admin/pages/UserManagementPage'
import AdminRolePermissionsPage from '../features/system-admin/pages/RolePermissionsPage'
import AdminSystemConfigurationPage from '../features/system-admin/pages/SystemConfigurationPage'
import AdminModuleManagementPage from '../features/system-admin/pages/ModuleManagementPage'
import AdminAuditLogsPage from '../features/system-admin/pages/AuditLogsPage'
import AdminReportsPage from '../features/system-admin/pages/ReportsPage'

import './App.scss'

const DEFAULT_PATH = '/program-lead/overview'
const EMONC_PREFIX = '/emonc'

// Old mentee addresses, kept so saved links still open the right page.
const RENAMED_PATHS: Record<string, string> = {
  '/mentee/learning': '/mentee/cohort',
  '/mentee/resources': '/mentee/modules',
}

function getRoleDefaultPath(role: UserRole): string {
  const items = navigationByRole[role].groups.flatMap(
    (group) => group.items,
  )

  return (
    items.find((item) => item.path.endsWith('/overview'))?.path ??
    items[0]?.path ??
    DEFAULT_PATH
  )
}

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const { state } = useAuth()

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  // Derive EmONC access exclusively from the authenticated user.
  const user = state.status === 'signedIn' ? state.user : null
  const availableRoles = getEmoncRoles(user)

  // Identify the requested internal EmONC route.
  const rawPath = location.pathname.startsWith(EMONC_PREFIX)
    ? location.pathname.slice(EMONC_PREFIX.length) || DEFAULT_PATH
    : DEFAULT_PATH
  const requestedPath = RENAMED_PATHS[rawPath] ?? rawPath

  // Determine which role owns the requested route.
  const matchedRole = (
    Object.keys(navigationByRole) as UserRole[]
  ).find((role) =>
    navigationByRole[role].groups
      .flatMap((group) => group.items)
      .some((item) => item.path === requestedPath),
  )

  // Keep the requested role when it is assigned to this user.
  // Otherwise, use the user's first assigned EmONC role.
  const activeRole =
    matchedRole && availableRoles.includes(matchedRole)
      ? matchedRole
      : availableRoles[0]

  // Used only for safe navigation calculations.
  const navigationRole: UserRole = activeRole ?? 'program-lead'

  const defaultPath = activeRole
    ? getRoleDefaultPath(activeRole)
    : DEFAULT_PATH

  // Resolve the active page using the authenticated role.
  const activePath = activeRole
    ? matchedRole && availableRoles.includes(matchedRole)
      ? requestedPath
      : defaultPath
    : DEFAULT_PATH

  const currentNavigation = navigationByRole[navigationRole]

  const activeItem = currentNavigation.groups
    .flatMap((group) => group.items)
    .find((item) => item.path === activePath)

  const pageTitle = activeItem?.label ?? 'Overview'

  // Redirect users to their assigned role's default page.
  // Users without a recognized EmONC role return to programme selection.
  useEffect(() => {
    if (!activeRole) {
      navigate('/', { replace: true })
      return
    }

    const expectedUrl = `${EMONC_PREFIX}${activePath}`

    if (location.pathname !== expectedUrl) {
      navigate(expectedUrl, { replace: true })
    }
  }, [
    activeRole,
    activePath,
    location.pathname,
    navigate,
  ])

  if (!activeRole) {
    return null
  }

  // Navigate only to pages belonging to roles assigned to this user.
  function handleNavigate(path: string) {
    const targetRole = (
      Object.keys(navigationByRole) as UserRole[]
    ).find((role) =>
      navigationByRole[role].groups
        .flatMap((group) => group.items)
        .some((item) => item.path === path),
    )

    if (!targetRole || !availableRoles.includes(targetRole)) {
      return
    }

    navigate(`${EMONC_PREFIX}${path}`)
    setIsMobileMenuOpen(false)
  }

  function handleMobileMenuToggle() {
    setIsMobileMenuOpen((previous) => !previous)
  }

  function handleMobileMenuClose() {
    setIsMobileMenuOpen(false)
  }

  function renderPage() {
    // County Mentor
    if (
      activeRole === 'county-mentor' &&
      activePath === '/county-mentor/overview'
    ) {
      return (
        <CountyMentorOverviewPage
          title={pageTitle}
          onNavigate={handleNavigate}
        />
      )
    }

    if (
      activeRole === 'county-mentor' &&
      activePath === '/county-mentor/mentors'
    ) {
      return <CountyMentorsPage title={pageTitle} />
    }

    if (
      activeRole === 'county-mentor' &&
      activePath === '/county-mentor/cohorts'
    ) {
      return <CountyCohortsPage title={pageTitle} />
    }

    if (
      activeRole === 'county-mentor' &&
      activePath === '/county-mentor/mentees'
    ) {
      return <CountyMenteesPage title={pageTitle} />
    }

    if (
      activeRole === 'county-mentor' &&
      activePath === '/county-mentor/facilities'
    ) {
      return <CountyFacilitiesPage title={pageTitle} />
    }

    if (
      activeRole === 'county-mentor' &&
      activePath === '/county-mentor/feedback'
    ) {
      return <CountyFeedbackPage title={pageTitle} />
    }

    if (
      activeRole === 'county-mentor' &&
      activePath === '/county-mentor/reports'
    ) {
      return <CountyReportsPage title={pageTitle} />
    }

    // Program Lead
    if (
      activeRole === 'program-lead' &&
      activePath === '/program-lead/overview'
    ) {
      return (
        <ProgramLeadOverviewPage
          title={pageTitle}
          onNavigate={handleNavigate}
        />
      )
    }

    if (
      activeRole === 'program-lead' &&
      activePath === '/program-lead/mentors'
    ) {
      return <ProgramLeadMentorsPage title={pageTitle} />
    }

    if (
      activeRole === 'program-lead' &&
      activePath === '/program-lead/mentees'
    ) {
      return <ProgramLeadMenteesPage title={pageTitle} />
    }

    if (
      activeRole === 'program-lead' &&
      activePath === '/program-lead/cohorts'
    ) {
      return <ProgramLeadCohortsPage title={pageTitle} />
    }

    if (
      activeRole === 'program-lead' &&
      activePath === '/program-lead/training-modules'
    ) {
      return (
        <TrainingModulesPage
          title={pageTitle}
          onNavigate={handleNavigate}
        />
      )
    }

    if (
      activeRole === 'program-lead' &&
      activePath === '/program-lead/module-sections'
    ) {
      return <ModuleSectionsPage title={pageTitle} />
    }

    if (
      activeRole === 'program-lead' &&
      activePath === '/program-lead/learning-materials'
    ) {
      return <LearningMaterialsPage title={pageTitle} />
    }

    if (
      activeRole === 'program-lead' &&
      activePath === '/program-lead/assessment-questions'
    ) {
      return <AssessmentQuestionsPage title={pageTitle} />
    }

    if (
      activeRole === 'program-lead' &&
      activePath === '/program-lead/reports'
    ) {
      return <ProgramLeadReportsPage title={pageTitle} user={user} />
    }

    if (
      activeRole === 'program-lead' &&
      activePath === '/program-lead/module-library'
    ) {
      return (
        <ModuleLibraryPage
          title={pageTitle}
          onNavigate={handleNavigate}
        />
      )
    }

    // Mentor
    if (
      activeRole === 'mentor' &&
      activePath === '/mentor/facility-assessments'
    ) {
      return <FacilityAssessmentsPage title={pageTitle} />
    }

    if (
      activeRole === 'mentor' &&
      activePath === '/mentor/overview'
    ) {
      return <MentorOverviewPage title={pageTitle} />
    }

    if (
      activeRole === 'mentor' &&
      activePath === '/mentor/cohorts'
    ) {
      return <MyCohortsPage title={pageTitle} />
    }

    if (
      activeRole === 'mentor' &&
      activePath === '/mentor/mentees'
    ) {
      return <MenteesPage title={pageTitle} />
    }

    if (
      activeRole === 'mentor' &&
      activePath === '/mentor/learning-plan'
    ) {
      return <LearningPlanPage title={pageTitle} />
    }

    if (
      activeRole === 'mentor' &&
      activePath === '/mentor/assessments'
    ) {
      return <AssessmentsPage title={pageTitle} />
    }

    if (
      activeRole === 'mentor' &&
      activePath === '/mentor/resources'
    ) {
      return <ResourcesPage title={pageTitle} />
    }

    if (
      activeRole === 'mentor' &&
      activePath === '/mentor/cohort-submissions'
    ) {
      return <CohortSubmissionsPage title={pageTitle} />
    }

    if (
      activeRole === 'mentor' &&
      activePath === '/mentor/feedback'
    ) {
      return <FeedbackPage title={pageTitle} />
    }

    // Mentee
    if (
      activeRole === 'mentee' &&
      activePath === '/mentee/overview'
    ) {
      return (
        <MenteeOverviewPage
          title={pageTitle}
          onNavigate={handleNavigate}
        />
      )
    }

    if (
      activeRole === 'mentee' &&
      activePath === '/mentee/cohort'
    ) {
      return <MyLearningPage title={pageTitle} />
    }

    if (
      activeRole === 'mentee' &&
      activePath === '/mentee/schedule'
    ) {
      return <SchedulePage title={pageTitle} />
    }

    if (
      activeRole === 'mentee' &&
      activePath === '/mentee/assessments'
    ) {
      return <MenteeAssessmentsPage title={pageTitle} />
    }

    if (
      activeRole === 'mentee' &&
      activePath === '/mentee/modules'
    ) {
      return <MenteeResourcesPage title={pageTitle} />
    }

    if (
      activeRole === 'mentee' &&
      activePath === '/mentee/feedback'
    ) {
      return <MenteeFeedbackPage title={pageTitle} />
    }

    if (
      activeRole === 'mentee' &&
      activePath === '/mentee/challenges'
    ) {
      return <MenteeChallengesPage title={pageTitle} />
    }

    if (
      activeRole === 'mentee' &&
      activePath === '/mentee/report'
    ) {
      return <MenteeReportPage title={pageTitle} />
    }

    // System Administrator pages remain in the renderer.
    // SYSTEM_ADMIN is intentionally not mapped to an EmONC role.
    if (
      activeRole === 'admin' &&
      activePath === '/admin/overview'
    ) {
      return <AdminOverviewPage title={pageTitle} />
    }

    if (
      activeRole === 'admin' &&
      activePath === '/admin/users'
    ) {
      return <AdminUserManagementPage title={pageTitle} />
    }

    if (
      activeRole === 'admin' &&
      activePath === '/admin/roles'
    ) {
      return <AdminRolePermissionsPage title={pageTitle} />
    }

    if (
      activeRole === 'admin' &&
      activePath === '/admin/configuration'
    ) {
      return <AdminSystemConfigurationPage title={pageTitle} />
    }

    if (
      activeRole === 'admin' &&
      activePath === '/admin/modules'
    ) {
      return <AdminModuleManagementPage title={pageTitle} />
    }

    if (
      activeRole === 'admin' &&
      activePath === '/admin/audit-logs'
    ) {
      return <AdminAuditLogsPage title={pageTitle} />
    }

    if (
      activeRole === 'admin' &&
      activePath === '/admin/reports'
    ) {
      return <AdminReportsPage title={pageTitle} />
    }

    return (
      <section className="section-placeholder">
        <p>{currentNavigation.title.toUpperCase()}</p>

        <h1>{pageTitle}</h1>

        <span>
          This section will be implemented in its own feature module.
        </span>
      </section>
    )
  }

  return (
    <div className="emonc-app">
      <div className="app-layout">
        <Sidebar
          navigation={currentNavigation}
          activePath={activePath}
          onNavigate={handleNavigate}
          mobileOpen={isMobileMenuOpen}
          onClose={handleMobileMenuClose}
        />

        {isMobileMenuOpen && (
          <button
            type="button"
            className="sidebar-backdrop"
            aria-label="Close navigation menu"
            onClick={handleMobileMenuClose}
          />
        )}

        <main className="app-main">
          <EmONCTopbar
            pageTitle={pageTitle}
            onMenuClick={handleMobileMenuToggle}
            mobileMenuOpen={isMobileMenuOpen}
            notifications={
              activeRole === 'mentee' ? (
                <NotificationsBell />
              ) : undefined
            }
          />

          <div className="emonc-app-content">
            {renderPage()}
          </div>
        </main>
      </div>
    </div>
  )
}

export default App
