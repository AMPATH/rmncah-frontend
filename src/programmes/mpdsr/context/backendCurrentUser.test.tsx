// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../auth/backendLocations', () => ({ getBackendPlaceTree: vi.fn(), setOwnPlaces: vi.fn() }));

import { CurrentUserProvider } from './CurrentUserProvider';
import { useCurrentUser } from './currentUserContext';
import { getBackendPlaceTree, setOwnPlaces } from '../auth/backendLocations';
import { getWorkingPlaceId, setWorkingPlaceId } from '../api/workingPlace';
import { AuthContext, type AuthContextValue } from '../../../app/auth/context/AuthContext';
import type { AuthUser } from '../../../app/auth/services/authApi';

const account: AuthUser = {
  id: 'u1',
  firstName: 'Test',
  lastName: 'Chair 01',
  email: 'test.chair01@mpdsr.test',
  status: 'ACTIVE',
  mustChangePassword: false,
  places: [
    {
      organizationAssignmentId: 'oa-1',
      level: 'FACILITY',
      place: { id: 'f1', name: 'TEST Uasin Gishu Facility 01' },
      roles: [{ code: 'FACILITY_CHAIR', module: 'MPDSR' }],
      permissions: [],
    },
    {
      organizationAssignmentId: 'oa-2',
      level: 'SUB_COUNTY',
      place: { id: 's1', name: 'AINABKOI' },
      roles: [{ code: 'SUBCOUNTY_COORDINATOR', module: 'MPDSR' }],
      permissions: [],
    },
  ],
};

function Show() {
  const { currentUser, scope, placeChoice, placesProblem } = useCurrentUser();
  return (
    <div>
      {placesProblem !== undefined && <p>places problem</p>}
      <p>{currentUser ? `${currentUser.fullName}, ${currentUser.role}` : 'nobody'}</p>
      <p>{`scope ${[...scope].sort().join(' | ')}`}</p>
      <button onClick={() => placeChoice?.choose('oa-2')}>Switch</button>
    </div>
  );
}

function renderAs(user: AuthUser) {
  const value: AuthContextValue = {
    state: { status: 'signedIn', user },
    signIn: async () => {},
    signOut: async () => {},
    endSession: () => {},
    retry: () => {},
  };
  render(
    <AuthContext.Provider value={value}>
      <CurrentUserProvider>
        <Show />
      </CurrentUserProvider>
    </AuthContext.Provider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setWorkingPlaceId('');
  vi.mocked(getBackendPlaceTree).mockResolvedValue({
    locations: [
      { id: 'c1', name: 'Uasin Gishu', type: 'county', parent: '' },
      { id: 's1', name: 'AINABKOI', type: 'sub-county', parent: 'Uasin Gishu' },
      { id: 'f1', name: 'TEST Uasin Gishu Facility 01', type: 'facility', parent: 'AINABKOI' },
      { id: 'f2', name: 'TEST Uasin Gishu Facility 02', type: 'facility', parent: 'AINABKOI' },
    ],
    orphans: [],
    duplicateNames: [],
  });
});
afterEach(cleanup);

describe('MPDSR on the backend', () => {
  it('works at the first place, and sends it with every request', async () => {
    renderAs(account);
    expect(screen.getByText('Test Chair 01, FACILITY_CHAIR')).toBeTruthy();
    expect(await screen.findByText('scope TEST Uasin Gishu Facility 01')).toBeTruthy();
    expect(getWorkingPlaceId()).toBe('oa-1');
  });

  it('switches place, remembers it, and widens the scope for a sub-county role', async () => {
    renderAs(account);
    fireEvent.click(screen.getByText('Switch'));
    expect(screen.getByText('Test Chair 01, SUBCOUNTY_COORDINATOR')).toBeTruthy();
    expect(
      await screen.findByText('scope AINABKOI | TEST Uasin Gishu Facility 01 | TEST Uasin Gishu Facility 02'),
    ).toBeTruthy();
    expect(getWorkingPlaceId()).toBe('oa-2');
    expect(sessionStorage.getItem('mpdsr.workingPlaceId')).toBe('oa-2');
  });

  it('loads the place lists again for the new place after a switch', async () => {
    renderAs(account);
    await screen.findByText(/scope TEST Uasin Gishu Facility 01/);
    const before = vi.mocked(getBackendPlaceTree).mock.calls.length;
    fireEvent.click(screen.getByText('Switch'));
    await waitFor(() => expect(vi.mocked(getBackendPlaceTree).mock.calls.length).toBe(before + 1));
  });

  it('has no MPDSR user for someone without an MPDSR role', () => {
    renderAs({ ...account, places: [] });
    expect(screen.getByText('nobody')).toBeTruthy();
    expect(getWorkingPlaceId()).toBe('');
  });

  it('hands its own places to the place lists, and passes on why some lists failed', async () => {
    vi.mocked(getBackendPlaceTree).mockResolvedValueOnce({
      locations: [{ id: 'f1', name: 'TEST Uasin Gishu Facility 01', type: 'facility', parent: '' }],
      orphans: [],
      duplicateNames: [],
      problem: new Error('Forbidden resource'),
    });
    renderAs(account);
    expect(await screen.findByText('places problem')).toBeTruthy();
    expect(vi.mocked(setOwnPlaces)).toHaveBeenCalledWith([
      { id: 'f1', name: 'TEST Uasin Gishu Facility 01', type: 'facility', parent: '' },
      { id: 's1', name: 'AINABKOI', type: 'sub-county', parent: '' },
    ]);
  });
});
