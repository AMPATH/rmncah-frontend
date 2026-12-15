import type { ComponentType, ReactNode } from 'react';
import { Navigate, type RouteObject } from 'react-router';
import type { ModuleCode } from './services/platformApi';

// Platform administration: accounts and roles for MPDSR and EmONC together.
// Each page loads when it is first opened, so people who never open administration don't download it.

// A lazily loaded page, shown with the given props.
function page<P extends object>(load: () => Promise<{ default: ComponentType<P> }>, render: (Page: ComponentType<P>) => ReactNode) {
  return async () => {
    const { default: Page } = await load();
    return { element: render(Page) };
  };
}

const usersPage = () => import('./pages/PlatformUsersPage');
const rolesPage = () => import('./pages/RolesPage');
const roleEditPage = () => import('./pages/RoleEditPage');
const facilityFormPage = () => import('./pages/FacilityFormPage');
const unitFormPage = () => import('./pages/CommunityUnitFormPage');

const users = (module?: ModuleCode) => page(usersPage, (Page) => <Page key={module ?? 'ALL'} module={module} />);
const roles = (module?: ModuleCode) => page(rolesPage, (Page) => <Page key={module ?? 'ALL'} module={module} />);

export const platformRoutes: RouteObject[] = [
  {
    path: '/platform',
    lazy: page(() => import('./components/PlatformLayout'), (Layout) => <Layout />),
    children: [
      { index: true, element: <Navigate to="overview" replace /> },
      { path: 'overview', lazy: page(() => import('./pages/OverviewPage'), (Page) => <Page />) },
      { path: 'mpdsr/users', lazy: users('MPDSR') },
      { path: 'emonc/users', lazy: users('EMONC') },
      { path: 'admins', lazy: users('PLATFORM') },
      { path: 'mpdsr/roles', lazy: roles('MPDSR') },
      { path: 'emonc/roles', lazy: roles('EMONC') },
      { path: 'activity', lazy: page(() => import('./pages/ActivityPage'), (Page) => <Page />) },
      { path: 'users', lazy: users() },
      { path: 'users/new', lazy: page(() => import('./pages/NewPlatformUserPage'), (Page) => <Page />) },
      { path: 'users/:id', lazy: page(() => import('./pages/PlatformUserPage'), (Page) => <Page />) },
      { path: 'roles', lazy: roles() },
      { path: 'roles/new', lazy: page(roleEditPage, (Page) => <Page />) },
      { path: 'roles/:id', lazy: page(roleEditPage, (Page) => <Page />) },
      { path: 'facilities', lazy: page(() => import('./pages/FacilitiesPage'), (Page) => <Page />) },
      { path: 'facilities/new', lazy: page(facilityFormPage, (Page) => <Page />) },
      { path: 'facilities/import', lazy: page(() => import('./pages/FacilityImportPage'), (Page) => <Page />) },
      { path: 'facilities/:id', lazy: page(() => import('./pages/FacilityPage'), (Page) => <Page />) },
      { path: 'facilities/:id/edit', lazy: page(facilityFormPage, (Page) => <Page />) },
      { path: 'community-units', lazy: page(() => import('./pages/CommunityUnitsPage'), (Page) => <Page />) },
      { path: 'community-units/new', lazy: page(unitFormPage, (Page) => <Page />) },
      { path: 'community-units/:id', lazy: page(() => import('./pages/CommunityUnitPage'), (Page) => <Page />) },
      { path: 'community-units/:id/edit', lazy: page(unitFormPage, (Page) => <Page />) },
    ],
  },
];
