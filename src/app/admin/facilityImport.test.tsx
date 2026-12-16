// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AuthContext, type AuthContextValue } from '../auth/context/AuthContext';

vi.mock('./services/facilityImportApi', async (original) => ({
  ...(await original<typeof import('./services/facilityImportApi')>()),
  downloadTemplate: vi.fn(),
  previewImport: vi.fn(),
  confirmImport: vi.fn(),
  listPastImports: vi.fn(),
  saveFile: vi.fn(),
}));

import * as api from './services/facilityImportApi';
import type { ImportPreview } from './services/facilityImportApi';
import { platformRoutes } from './routes';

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
const importer = ['platform.users.read', 'platform.facilities.read', 'platform.facilities.import', 'platform.audit_logs.read'];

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

function renderAt(path: string, permissions = importer) {
  const router = createMemoryRouter(platformRoutes, { initialEntries: [path] });
  render(
    <AuthContext.Provider value={authWith(permissions)}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );
  return router;
}

const counts = (total: number, create: number, skip: number, conflicts: number) => ({ total, create, skip, conflicts });

const cleanPreview: ImportPreview = {
  fingerprint: 'a'.repeat(64),
  summary: { facilities: counts(2, 1, 1, 0), communityUnits: counts(1, 1, 0, 0), errors: 0 },
  errors: [],
  facilities: [
    { row: 2, countyCode: '026', subCountyCode: '003', name: 'Test Health Centre 9', mflCode: '99001', level: 'Level 3', type: null, ownership: null, isActive: true, status: 'CREATE' },
    { row: 3, countyCode: '026', subCountyCode: '003', name: 'Test Dispensary 8', mflCode: '99002', level: 'Level 2', type: null, ownership: null, isActive: true, status: 'SKIP' },
  ],
  communityUnits: [{ row: 2, facilityMflCode: '99001', name: 'Test CU 9', code: null, isActive: true, status: 'CREATE' }],
  canConfirm: true,
};

const badPreview: ImportPreview = {
  ...cleanPreview,
  summary: { facilities: counts(2, 1, 0, 1), communityUnits: counts(1, 0, 0, 1), errors: 1 },
  errors: [{ sheet: 'Community Units', row: 2, field: 'Facility MFL Code', message: 'Parent facility 99002 conflicts with the Facilities worksheet.' }],
  facilities: [cleanPreview.facilities[0], { ...cleanPreview.facilities[1], status: 'CONFLICT' }],
  communityUnits: [{ ...cleanPreview.communityUnits[0], facilityMflCode: '99002', status: 'CONFLICT' }],
  canConfirm: false,
};

const workbook = () => new File(['x'], 'test-import.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

function upload(file: File) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [file] } });
}

beforeEach(() => {
  mocked.listPastImports.mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('bulk import', () => {
  it('previews a clean workbook, then imports it with the preview fingerprint', async () => {
    mocked.previewImport.mockResolvedValue(cleanPreview);
    mocked.confirmImport.mockResolvedValue({
      message: 'done',
      summary: { facilities: { created: 1, skipped: 1, conflicts: 0 }, communityUnits: { created: 1, skipped: 0, conflicts: 0 } },
    });
    renderAt('/platform/facilities/import');
    expect(await screen.findByText('No imports yet.', {}, { timeout: 5000 })).toBeTruthy();
    expect(within(screen.getByRole('navigation', { name: 'Facility management' })).getByText('Bulk import')).toBeTruthy();

    upload(workbook());
    const button = await screen.findByRole('button', { name: 'Import 1 facility and 1 unit' });
    expect(screen.getByText('Already in the system with the same details.')).toBeTruthy();
    fireEvent.click(button);

    await screen.findByText('Import finished.');
    expect(mocked.confirmImport).toHaveBeenCalledWith(expect.any(File), 'a'.repeat(64));
    expect(screen.getByRole('button', { name: 'View facilities' })).toBeTruthy();
  });

  it('turns import off while there are problems, and offers them as a CSV', async () => {
    mocked.previewImport.mockResolvedValue(badPreview);
    renderAt('/platform/facilities/import');
    await screen.findByText('No imports yet.', {}, { timeout: 5000 });

    upload(workbook());
    expect(await screen.findByText('2 rows need fixing before importing.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Import 1 facility and 0 units' }) as HTMLButtonElement).disabled).toBe(true);
    const problems = within(screen.getByRole('table', { name: 'Problems' }));
    expect(problems.getByText('Parent facility 99002 conflicts with the Facilities worksheet.')).toBeTruthy();
    expect(problems.getByText('MFL 99002 is already in the system with different details.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Download problems (.csv)' }));
    expect(mocked.saveFile).toHaveBeenCalledWith(expect.any(Blob), 'test-import-problems.csv');
    const csv = api.problemsCsv(badPreview).split('\n');
    expect(csv).toEqual([
      'Sheet,Row,Column,Problem',
      'Facilities,3,MFL Code,MFL 99002 is already in the system with different details.',
      'Community Units,2,Facility MFL Code,Parent facility 99002 conflicts with the Facilities worksheet.',
    ]);
  });

  it('refuses a file that is not a workbook without asking the server', async () => {
    renderAt('/platform/facilities/import');
    await screen.findByText('No imports yet.', {}, { timeout: 5000 });
    upload(new File(['x'], 'facilities.csv', { type: 'text/csv' }));
    expect(await screen.findByText('Choose an Excel .xlsx workbook.')).toBeTruthy();
    expect(mocked.previewImport).not.toHaveBeenCalled();
  });

  it('shows past imports and hides the tab without the import permission', async () => {
    mocked.listPastImports.mockResolvedValue([
      { id: 'a1', createdAt: '2026-12-14T09:30:00Z', actor: { firstName: 'Test', lastName: 'Admin' }, afterValues: { facilities: { created: 4, skipped: 2, conflicts: 0 }, communityUnits: { created: 10, skipped: 0, conflicts: 0 } } },
    ]);
    renderAt('/platform/facilities/import');
    const table = await screen.findByRole('table', { name: 'Past imports' }, { timeout: 5000 });
    expect(within(table).getByText('Test Admin')).toBeTruthy();
    expect(within(table).getByText('4 · 2')).toBeTruthy();
    cleanup();

    renderAt('/platform/facilities/import', ['platform.users.read', 'platform.facilities.read']);
    expect(await screen.findByText("You can't import", {}, { timeout: 5000 })).toBeTruthy();
    expect(within(screen.getByRole('navigation', { name: 'Facility management' })).queryByText('Bulk import')).toBeNull();
    await waitFor(() => expect(mocked.listPastImports).toHaveBeenCalledTimes(1));
  });
});
