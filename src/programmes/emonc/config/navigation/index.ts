
import type { UserRole } from '../roles'
import type { RoleNavigation } from './navigation.types.ts'

import { programLeadNavigation } from './programLead'
import { countyMentorNavigation } from './countyMentor'
import { mentorNavigation } from './mentor'
import { menteeNavigation } from './mentee'

export const navigationByRole: Record<UserRole, RoleNavigation> = {
  'program-lead': programLeadNavigation,
  'county-mentor': countyMentorNavigation,
  mentor: mentorNavigation,
  mentee: menteeNavigation,
}
