import { createBrowserRouter, Navigate } from 'react-router';

import { programmeSelectionRoutes } from '../programme-selection/routes';
import { mpdsrRoutes } from '../../programmes/mpdsr/routes';
import { emoncRoutes } from '../../programmes/emonc/routes';
import { publicAuthRoutes, signedInAuthRoutes } from '../auth/routes';
import RequireAuth from '../auth/components/RequireAuth';
import RequireProgramme from '../auth/components/RequireProgramme';
import { platformRoutes } from '../admin/routes';

export const router = createBrowserRouter([
  ...publicAuthRoutes,
  {
    // Pages inside here need a signed-in user.
    element: <RequireAuth />,
    children: [
      ...programmeSelectionRoutes,
      ...signedInAuthRoutes,
      ...platformRoutes,
      // Each programme opens only for people with a role in it.
      { element: <RequireProgramme module="MPDSR" />, children: mpdsrRoutes },
      { element: <RequireProgramme module="EMONC" />, children: emoncRoutes },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
