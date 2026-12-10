import type { RouteObject } from 'react-router';
import { lazyPage } from '../../../../app/router/lazyPage';

export const recommendationRoutes: RouteObject[] = [
  { path: '/recommendations', lazy: lazyPage(() => import('./pages/RecommendationsListPage')) },
  { path: '/recommendations/:code', lazy: lazyPage(() => import('./pages/RecommendationDetailPage')) },
];
