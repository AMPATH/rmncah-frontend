import type { ProgrammeModule } from '../auth/services/authApi';

// A place someone can go from the welcome page.
export interface Destination {
  path: string;
  name: string;
  fullName: string;
  description: string;
}

export const programmes: (Destination & { module: ProgrammeModule })[] = [
  {
    path: '/mpdsr',
    name: 'MPDSR',
    fullName: 'Maternal and Perinatal Death Surveillance and Response',
    description:
      'Coordinate maternal and perinatal death reviews, track recommendations, and monitor responses.',
    module: 'MPDSR',
  },
  {
    path: '/emonc/',
    name: 'EmONC',
    fullName: 'Emergency Obstetric and Newborn Care',
    description:
      'Access mentorship, training modules, learning resources, and facility-based support.',
    module: 'EMONC',
  },
];

// Shown to System Administrators only.
export const manageUsers: Destination = {
  path: '/platform/users',
  name: 'Manage users',
  fullName: 'Platform administration',
  description: 'Add and invite users, give them roles at a place, and deactivate or restore accounts.',
};
