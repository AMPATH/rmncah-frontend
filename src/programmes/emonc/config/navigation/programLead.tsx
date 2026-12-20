import {
  Dashboard,
  DocumentTasks,
  Document,
  CloudUpload,
} from '@carbon/icons-react'

import type { RoleNavigation } from './navigation.types.ts'

export const programLeadNavigation: RoleNavigation = {
  role: 'program-lead',
  title: 'Program Lead',

  groups: [
    {
      label: 'Programme Oversight',
      items: [
        {
          label: 'Overview',
          path: '/program-lead/overview',
          icon: <Dashboard size={20} />,
        },
        {
          label: 'Reports & Analytics',
          path: '/program-lead/reports',
          icon: <Document size={20} />,
        },
      ],
    },
    {
      label: 'Curriculum Management',
      items: [
        {
          label: 'Module Library',
          path: '/program-lead/module-library',
          icon: <Document size={20} />,
        },
        {
          label: 'Training Modules',
          path: '/program-lead/training-modules',
          icon: <DocumentTasks size={20} />,
        },
        {
          label: 'Module Sections',
          path: '/program-lead/module-sections',
          icon: <Document size={20} />,
        },
        {
          label: 'Learning Materials',
          path: '/program-lead/learning-materials',
          icon: <CloudUpload size={20} />,
        },
        {
          label: 'Assessment Questions',
          path: '/program-lead/assessment-questions',
          icon: <DocumentTasks size={20} />,
        },
      ],
    },
  ],
}
