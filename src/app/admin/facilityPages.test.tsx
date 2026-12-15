// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AuthContext, type AuthContextValue } from '../auth/context/AuthContext';
import { AuthError } from '../auth/services/authApi';
import type { CommunityUnit, Facility } from './services/facilityApi';

vi.mock('./services/facilityApi', async (original) => ({
  ...(await original<typeof import('./services/facilityApi')>()),
  listFacilityPage: vi.fn(),
  getFacility: vi.fn(),
  createFacility: vi.fn(),
  updateFacility: vi.fn(),
  getDeactivationImpact: vi.fn(),
  deactivateFacility: vi.fn(),
  activateFacility: vi.fn(),
  listUnitsOf: vi.fn(),
  listChangesOf: vi.fn(),
  listUnitPage: vi.fn(),
  getUnit: vi.fn(),
  listActiveFacilitiesIn: vi.fn(),
  createUnit: vi.fn(),
  updateUnit: vi.fn(),
  setUnitActive: vi.fn(),
  removeUnit: vi.fn(),
}));

vi.mock('./services/platformApi', async (original) => ({
  ...(await original<typeof import('./services/platformApi')>()),
  listCounties: vi.fn(() => Promise.resolve([{ id: 'c26', name: 'Trans Nzoia' }])),
  listSubCounties: vi.fn(() => Promise.resolve([{ id: 's3', name: 'KIMININI' }])),
}));

import * as api from './services/facilityApi';
import { platformRoutes } from './routes';
import { fieldOfError } from './utils/facilityErrors';

window.matchMedia ??= ((query: string) => ({
  matches: false,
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

const mocked = vi.mocked(api);

const facility = (id: string, name: string, extra: Partial<Facility> = {}): Facility => ({
  id,
  name,
  mflCode: `9${id}`,
  level: 'Level 3',
  type: 'Health Centre',
  ownership: 'Public',
  isActive: true,
  subCountyId: 's3',
  subCounty: { id: 's3', name: 'KIMININI', countyId: 'c26', county: { id: 'c26', name: 'Trans Nzoia' } },
  ...extra,
});

const unit = (id: string, name: string, extra: Partial<CommunityUnit> = {}): CommunityUnit => ({
  id,
  name,
  code: `CU-${id}`,
  isActive: true,
  facilityId: '1',
  facility: facility('1', 'Test Health Centre 1'),
  ...extra,
});

const allFacilityPermissions = [
  'platform.community_units.read',
  'platform.community_units.create',
  'platform.community_units.update',
  'platform.community_units.delete',
  'platform.users.read',
  'platform.facilities.read',
  'platform.facilities.create',
  'platform.facilities.update',
  'platform.facilities.activate',
  'platform.facilities.deactivate',
];

function authWith(platformPermissions: string[]): AuthContextValue {
  return {
    state: {
      status: 'signedIn',
      user: {
        id: 'me',
        firstName: 'Test',
        lastName: 'Admin',
        email: 'test.admin@mpdsr.test',
        status: 'ACTIVE',
        mustChangePassword: false,
        sessionId: 's1',
        platformPermissions,
      } as never,
    },
    signIn: vi.fn(),
    signOut: vi.fn(),
    endSession: vi.fn(),
    retry: vi.fn(),
  };
}

function renderAt(path: string, permissions = allFacilityPermissions) {
  const router = createMemoryRouter(platformRoutes, { initialEntries: [path] });
  render(
    <AuthContext.Provider value={authWith(permissions)}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );
  return router;
}

beforeEach(() => {
  mocked.listFacilityPage.mockResolvedValue({ items: [facility('1', 'Test Health Centre 1'), facility('2', 'Test Dispensary 2', { isActive: false })], total: 2 });
  mocked.getFacility.mockResolvedValue(facility('1', 'Test Health Centre 1'));
  mocked.listUnitsOf.mockResolvedValue({ items: [{ id: 'u1', name: 'Test CU 1', code: 'CU-1', isActive: true, facilityId: '1' }], total: 1 });
  mocked.listChangesOf.mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('facility list', () => {
  it('lists facilities and asks the server again for another status', async () => {
    renderAt('/platform/facilities');
    // The first test also loads the page's code, which can take longer.
    expect(await screen.findByRole('link', { name: 'Test Health Centre 1' }, { timeout: 5000 })).toBeTruthy();
    expect(mocked.listFacilityPage).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'active' }), 1, 20);
    fireEvent.click(screen.getByRole('button', { name: 'Inactive' }));
    await waitFor(() => expect(mocked.listFacilityPage).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'inactive' }), 1, 20));
    expect(screen.getByRole('button', { name: /Add facility/ })).toBeTruthy();
  });

  it('hides the buttons a person has no permission for', async () => {
    renderAt('/platform/facilities', ['platform.users.read', 'platform.facilities.read']);
    await screen.findByRole('link', { name: 'Test Health Centre 1' });
    expect(screen.queryByRole('button', { name: /Add facility/ })).toBeNull();
  });
});

describe('facility page', () => {
  it('shows the details and units, and deactivates after showing the impact', async () => {
    mocked.getDeactivationImpact.mockResolvedValue({
      activeCommunityUnits: 2,
      inactiveCommunityUnits: 0,
      totalCommunityUnits: 2,
      requiresConfirmation: true,
      communityUnitsWillRemainUnchanged: true,
    });
    mocked.deactivateFacility.mockResolvedValue();
    renderAt('/platform/facilities/1');
    expect(await screen.findByRole('heading', { name: /Test Health Centre 1/ })).toBeTruthy();
    expect(await screen.findByText('Test CU 1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/2 active Community Units/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => expect(mocked.deactivateFacility).toHaveBeenCalledWith('1', true));
    expect(await screen.findByText('Test Health Centre 1 is now inactive.')).toBeTruthy();
  });
});

describe('facility form', () => {
  it('checks the required fields, then shows a taken MFL code beside its field', async () => {
    mocked.createFacility.mockRejectedValue(new AuthError(409, 'A facility with MFL code 14843 already exists.'));
    renderAt('/platform/facilities/new');
    fireEvent.click(await screen.findByRole('button', { name: 'Add facility' }));
    expect(screen.getByText('Enter the facility name.')).toBeTruthy();
    expect(screen.getByText('Choose the level.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Facility name'), { target: { value: 'Test Health Centre 9' } });
    fireEvent.change(screen.getByLabelText('MFL code'), { target: { value: '14843' } });
    await screen.findByRole('option', { name: 'Trans Nzoia' });
    fireEvent.change(screen.getByLabelText('County'), { target: { value: 'c26' } });
    await screen.findByRole('option', { name: 'KIMININI' });
    fireEvent.change(screen.getByLabelText('Sub-county'), { target: { value: 's3' } });
    fireEvent.change(screen.getByLabelText('Level'), { target: { value: 'Level 3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add facility' }));
    expect(await screen.findByText('A facility with MFL code 14843 already exists.')).toBeTruthy();
    expect(mocked.createFacility).toHaveBeenCalledWith(expect.objectContaining({ mflCode: '14843', subCountyId: 's3', level: 'Level 3' }));
  });

  it('knows which field a backend error is about', () => {
    expect(fieldOfError(new AuthError(409, 'Duplicate'))).toBe('mflCode');
    expect(fieldOfError(new AuthError(400, 'name should not be empty'))).toBe('name');
    expect(fieldOfError(new AuthError(400, 'Sub-county with ID x not found'))).toBe('subCountyId');
    expect(fieldOfError(new AuthError(500, 'Server'))).toBeNull();
  });
});

describe('Community Units', () => {
  beforeEach(() => {
    mocked.listUnitPage.mockResolvedValue({ items: [unit('u1', 'Test CU 1'), unit('u2', 'Test CU 2', { isActive: false, code: null })], total: 2 });
    mocked.getUnit.mockResolvedValue(unit('u1', 'Test CU 1'));
    mocked.listActiveFacilitiesIn.mockResolvedValue([facility('1', 'Test Health Centre 1')]);
  });

  it('lists units with their facility and MFL code', async () => {
    renderAt('/platform/community-units');
    expect(await screen.findByRole('link', { name: 'Test CU 1' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getAllByText('MFL 91')).toHaveLength(2);
    const tabs = within(screen.getByRole('navigation', { name: 'Facility management' }));
    expect(tabs.getByRole('link', { name: 'Community Units' }).getAttribute('aria-current')).toBe('page');
  });

  it('removes a unit after asking, then goes back to the list', async () => {
    mocked.removeUnit.mockResolvedValue();
    const router = renderAt('/platform/community-units/u1');
    expect(await screen.findByRole('heading', { name: /Test CU 1/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(mocked.removeUnit).toHaveBeenCalledWith('u1'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/platform/community-units'));
  });

  it('adds a unit from a facility page with that facility chosen, and shows a taken name beside its field', async () => {
    mocked.createUnit.mockRejectedValue(new AuthError(409, 'Community Unit "Test CU 1" already exists under this facility'));
    renderAt('/platform/community-units/new?facilityId=1');
    fireEvent.change(await screen.findByLabelText('Community Unit name'), { target: { value: 'Test CU 1' } });
    await screen.findByRole('option', { name: 'Test Health Centre 1 (MFL 91)' });
    expect((screen.getByLabelText('Facility') as HTMLSelectElement).value).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Add Community Unit' }));
    expect(await screen.findByText('Community Unit "Test CU 1" already exists under this facility')).toBeTruthy();
    expect(mocked.createUnit).toHaveBeenCalledWith(expect.objectContaining({ name: 'Test CU 1', facilityId: '1' }));
  });
});
