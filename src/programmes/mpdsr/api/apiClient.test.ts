// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadBackendFile, requestBackend } from './apiClient';
import { SESSION_ENDED_EVENT } from '../../../app/auth/services/authApi';
import { setWorkingPlaceId } from './workingPlace';

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const unauthorized = () => new Response('{}', { status: 401 });

describe('apiClient sign-in handling', () => {
  beforeEach(() => {
    sessionStorage.clear();
    sessionStorage.setItem('rmncah.accessToken', 'a1');
    sessionStorage.setItem('rmncah.refreshToken', 'r1');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends the sign-in token', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(ok([]));
    vi.stubGlobal('fetch', fetchMock);
    await requestBackend('/issues');
    expect((fetchMock.mock.calls[0][1] as { headers: Headers }).headers.get('Authorization')).toBe('Bearer a1');
  });

  it('sends the place the person is working at, when there is one', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(ok([])).mockResolvedValueOnce(ok([]));
    vi.stubGlobal('fetch', fetchMock);
    const placeHeader = (call: number) =>
      (fetchMock.mock.calls[call][1] as { headers: Headers }).headers.get('x-organization-assignment-id');

    await requestBackend('/issues');
    expect(placeHeader(0)).toBeNull();

    setWorkingPlaceId('oa-1');
    await requestBackend('/cases');
    expect(placeHeader(1)).toBe('oa-1');
    setWorkingPlaceId('');
  });

  it('says the server cannot be reached on a gateway error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('Bad gateway', { status: 502 })));
    await expect(requestBackend('/issues')).rejects.toMatchObject({ status: 0, message: expect.stringContaining("Can't reach the server") });
  });

  it('renews the token on a 401 and repeats the request', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(ok({ success: true, data: { accessToken: 'a2', refreshToken: 'r2', expiresIn: 900 } }))
      .mockResolvedValueOnce(ok([{ id: 'x' }]));
    vi.stubGlobal('fetch', fetchMock);
    expect(await requestBackend('/issues')).toEqual([{ id: 'x' }]);
    expect((fetchMock.mock.calls[2][1] as { headers: Headers }).headers.get('Authorization')).toBe('Bearer a2');
  });

  it('makes one refresh call when several requests find the token expired at once', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (String(url).endsWith('/auth/refresh')) {
        return Promise.resolve(ok({ success: true, data: { accessToken: 'a2', refreshToken: 'r2', expiresIn: 900 } }));
      }
      return Promise.resolve(fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/auth/refresh')).length ? ok([]) : unauthorized());
    });
    vi.stubGlobal('fetch', fetchMock);
    await Promise.all([requestBackend('/issues'), requestBackend('/cases'), requestBackend('/recommendations')]);
    const refreshCalls = fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/auth/refresh'));
    expect(refreshCalls).toHaveLength(1);
  });

  it('ends the session when the token cannot be renewed', async () => {
    const ended = vi.fn();
    window.addEventListener(SESSION_ENDED_EVENT, ended);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(new Response('{}', { status: 401 })),
    );
    await expect(requestBackend('/issues')).rejects.toMatchObject({ status: 401 });
    expect(ended).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem('rmncah.refreshToken')).toBeNull();
    window.removeEventListener(SESSION_ENDED_EVENT, ended);
  });
});

describe('downloadBackendFile', () => {
  beforeEach(() => sessionStorage.setItem('rmncah.accessToken', 'a1'));
  afterEach(() => vi.unstubAllGlobals());

  it('returns the file with the filters in the address', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response('PDF', { status: 200, headers: { 'Content-Type': 'application/pdf' } }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const file = await downloadBackendFile('/reports/export/pdf', { caseType: 'MATERNAL', facilityId: undefined });
    expect(await file.text()).toBe('PDF');
    expect(fetchMock.mock.calls[0][0]).toBe('/backend/reports/export/pdf?caseType=MATERNAL');
  });

  it('refuses a JSON reply where a file was expected', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response('{"success":true}', { status: 200, headers: { 'Content-Type': 'application/json' } }),
      ),
    );
    await expect(downloadBackendFile('/reports/export/xlsx')).rejects.toThrow('instead of the file');
  });
});
