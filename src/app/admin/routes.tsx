import { Navigate, type RouteObject } from 'react-router';
import PlatformLayout from './components/PlatformLayout';
import PlatformUsersPage from './pages/PlatformUsersPage';
import NewPlatformUserPage from './pages/NewPlatformUserPage';
import PlatformUserPage from './pages/PlatformUserPage';

// Platform administration: accounts and roles for MPDSR and EmONC together.
export const platformRoutes: RouteObject[] = [
  {
    path: '/platform',
    element: <PlatformLayout />,
    children: [
      { index: true, element: <Navigate to="users" replace /> },
      { path: 'users', element: <PlatformUsersPage /> },
      { path: 'users/new', element: <NewPlatformUserPage /> },
      { path: 'users/:id', element: <PlatformUserPage /> },
    ],
  },
];
