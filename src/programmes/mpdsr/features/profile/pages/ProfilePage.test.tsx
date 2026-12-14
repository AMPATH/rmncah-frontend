// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const choose = vi.fn();

vi.mock('../../../context/currentUserContext', () => ({
  useCurrentUser: () => ({
    ready: true,
    currentUser: {
      id: 'u1',
      fullName: 'Test Chair',
      email: 'test.chair@mpdsr.test',
      cadre: 'Nursing officer',
      level: 'facility',
      role: 'FACILITY_CHAIR',
      roleName: 'Facility MPDSR Chair',
      assignedLocations: ['TEST Facility 10'],
    },
    placeChoice: {
      chosen: { organizationAssignmentId: 'oa-1', roleName: 'Facility MPDSR Chair' },
      choose,
      places: [
        { organizationAssignmentId: 'oa-1', placeName: 'TEST Facility 10', level: 'facility', roleName: 'Facility MPDSR Chair' },
        { organizationAssignmentId: 'oa-2', placeName: 'TEST Sub-county 2', level: 'sub-county', roleName: 'Sub-county Coordinator' },
      ],
    },
  }),
}));

import ProfilePage from './ProfilePage';

afterEach(cleanup);

describe('My profile', () => {
  it('shows who the person is, their places and the account links', () => {
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Test Chair' })).toBeTruthy();
    const places = within(screen.getByRole('region', { name: 'My places and roles' }));
    expect(places.getByText('Working here now')).toBeTruthy();
    expect(places.getByText('Sub-county · Sub-county Coordinator')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Change password/ }).getAttribute('href')).toBe('/change-password');
    expect(screen.getByRole('link', { name: /Signed-in devices/ }).getAttribute('href')).toBe('/sessions');
  });

  it('switches to another place', () => {
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Switch here' }));
    expect(choose).toHaveBeenCalledWith('oa-2');
  });
});
