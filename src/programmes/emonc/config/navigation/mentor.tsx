import {
  Dashboard,
  Events,
  UserMultiple,
  DocumentTasks,
  Chat,
  Certificate,
  ChartLine,
  FolderOpen,
} from '@carbon/icons-react'

import type { RoleNavigation } from './navigation.types.ts'

export const mentorNavigation: RoleNavigation = {
  role: 'mentor',
  title: 'Mentor',

  groups: [
    {
      items: [
        {
          label: 'Overview',
          path: '/mentor/overview',
          icon: <Dashboard size={20} />,
        },
      ],
    },
    {
      label: 'COHORT MANAGEMENT',
      items: [
        {
          label: 'My Cohorts',
          path: '/mentor/cohorts',
          icon: <Events size={20} />,
        },
        {
          label: 'Mentees',
          path: '/mentor/mentees',
          icon: <UserMultiple size={20} />,
        },
        {
          label: 'Cohort Learning Plans',
          path: '/mentor/learning-plan',
          icon: <DocumentTasks size={20} />,
        },
      ],
    },
    {
      label: 'ASSESSMENT & QUALITY',
      items: [
        {
          label: 'Mentee Assessments',
          path: '/mentor/assessments',
          icon: <Certificate size={20} />,
        },
        {
          label: 'Facility Assessments',
          path: '/mentor/facility-assessments',
          icon: <DocumentTasks size={20} />,
        },
      ],
    },
    {
      label: 'REPORTING & SUPPORT',
      items: [
        {
          label: 'Cohort Reports & Submissions',
          path: '/mentor/cohort-submissions',
          icon: <ChartLine size={20} />,
        },
        {
          label: 'Learning Resources',
          path: '/mentor/resources',
          icon: <FolderOpen size={20} />,
        },
        {
          label: 'Feedback & Support',
          path: '/mentor/feedback',
          icon: <Chat size={20} />,
        },
      ],
    },
  ],
}
