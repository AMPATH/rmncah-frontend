// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const place = { current: 'oa-1' };

vi.mock('../../../context/currentUserContext', () => ({
  useCurrentUser: () => ({
    currentUser: {
      id: 'u1',
      fullName: 'Test Coordinator',
      role: 'PCN_COORDINATOR',
      level: 'pcn',
      assignedLocations: [],
      permissions: ['mpdsr.recommendations.reassign', 'mpdsr.recommendations.create', 'mpdsr.recommendations.accept', 'mpdsr.reports.read'],
    },
    placeChoice: { places: [], chosen: { organizationAssignmentId: place.current }, choose: () => {} },
  }),
}));
vi.mock('../../../../../app/auth/hooks/useAuth', () => ({
  useAuth: () => ({ state: { status: 'signedIn', user: { firstName: 'Test', lastName: 'Coordinator', email: 't@x.test' } }, signOut: vi.fn() }),
}));
vi.mock('../../../../../app/programme-selection/useDestinations', () => ({ useCanSwitchProgramme: () => false }));
vi.mock('../../../hooks/useApiData', () => ({ useApiData: () => ({ data: 0, reload: () => {}, loading: false }) }));
vi.mock('../../../features/notifications/services/notificationService', () => ({
  NOTIFICATIONS_CHANGED_EVENT: 'x',
  getUnreadCount: async () => 0,
}));

window.matchMedia ??= ((query: string) => ({
  matches: true,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

import MPDSRTopbar from './MPDSRTopbar';
import { WITHOUT_PLACE_ID } from '../../../auth/backendIdentity';

function menu() {
  render(
    <MemoryRouter>
      <MPDSRTopbar wideMenuOpen onToggleWideMenu={() => {}} />
    </MemoryRouter>,
  );
  return within(screen.getByRole('navigation', { name: 'MPDSR navigation' }));
}

afterEach(cleanup);

describe('the MPDSR side menu', () => {
  it('leaves out Overview and Recommendations when working without a place', () => {
    place.current = WITHOUT_PLACE_ID;
    const nav = menu();
    expect(nav.queryByRole('link', { name: /Overview/ })).toBeNull();
    expect(nav.queryByRole('link', { name: /Recommendations/ })).toBeNull();
    expect(nav.getByRole('link', { name: /Overdue and reassign/ })).toBeTruthy();
  });

  it('shows them when working at a place', () => {
    place.current = 'oa-1';
    const nav = menu();
    expect(nav.getByRole('link', { name: /Overview/ })).toBeTruthy();
    expect(nav.getByRole('link', { name: /Recommendations/ })).toBeTruthy();
  });
});
