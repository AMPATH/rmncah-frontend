import { Navigate, type RouteObject } from 'react-router';
import PlatformLayout from './components/PlatformLayout';
import PlatformUsersPage from './pages/PlatformUsersPage';
import NewPlatformUserPage from './pages/NewPlatformUserPage';
import PlatformUserPage from './pages/PlatformUserPage';
import RolesPage from './pages/RolesPage';
import RoleEditPage from './pages/RoleEditPage';
import OverviewPage from './pages/OverviewPage';
import ActivityPage from './pages/ActivityPage';
import EscalationMatrixPage from './pages/EscalationMatrixPage';

// Platform administration: accounts and roles for MPDSR and EmONC together.
export const platformRoutes: RouteObject[] = [
  {
    path: '/platform',
    element: <PlatformLayout />,
    children: [
      { index: true, element: <Navigate to="overview" replace /> },
      { path: 'overview', element: <OverviewPage /> },
      { path: 'mpdsr/users', element: <PlatformUsersPage key="MPDSR" module="MPDSR" /> },
      { path: 'emonc/users', element: <PlatformUsersPage key="EMONC" module="EMONC" /> },
      { path: 'admins', element: <PlatformUsersPage key="PLATFORM" module="PLATFORM" /> },
      { path: 'mpdsr/roles', element: <RolesPage key="MPDSR" module="MPDSR" /> },
      { path: 'emonc/roles', element: <RolesPage key="EMONC" module="EMONC" /> },
      { path: 'mpdsr/escalation', element: <EscalationMatrixPage /> },
      { path: 'activity', element: <ActivityPage /> },
      { path: 'users', element: <PlatformUsersPage key="ALL" /> },
      { path: 'users/new', element: <NewPlatformUserPage /> },
      { path: 'users/:id', element: <PlatformUserPage /> },
      { path: 'roles', element: <RolesPage key="ALL" /> },
      { path: 'roles/new', element: <RoleEditPage /> },
      { path: 'roles/:id', element: <RoleEditPage /> },
    ],
  },
];
