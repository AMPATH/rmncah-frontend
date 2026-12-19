import {
  Dashboard,
  DocumentTasks,
  Events,
  FolderOpen,
  Certificate,
  Chat,
  Help,
  Report,
} from '@carbon/icons-react'

import type { RoleNavigation } from './navigation.types.ts'

export const menteeNavigation: RoleNavigation = {
  role: 'mentee',
  title: 'Mentee',

  groups: [
    {
      items: [
        {
          label: 'Overview',
          path: '/mentee/overview',
          icon: <Dashboard size={20} />,
        },
        {
          label: 'My learning',
          path: '/mentee/learning',
          icon: <DocumentTasks size={20} />,
        },
        {
          label: 'Schedule',
          path: '/mentee/schedule',
          icon: <Events size={20} />,
        },
        {
          label: 'Assessments',
          path: '/mentee/assessments',
          icon: <Certificate size={20} />,
        },
        {
          label: 'Resources',
          path: '/mentee/resources',
          icon: <FolderOpen size={20} />,
        },
        {
          label: 'Feedback',
          path: '/mentee/feedback',
          icon: <Chat size={20} />,
        },
        {
          label: 'Challenges',
          path: '/mentee/challenges',
          icon: <Help size={20} />,
        },
        {
          label: 'My report',
          path: '/mentee/report',
          icon: <Report size={20} />,
        },
      ],
    },
  ],
}