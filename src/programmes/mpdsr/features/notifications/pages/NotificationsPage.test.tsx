// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

// Carbon's tabs measure themselves; jsdom has neither of these.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
window.matchMedia ??= ((query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }) as unknown as MediaQueryList) as typeof window.matchMedia;

const item = (id: string, category: string, at: string, read: boolean) => ({
  id,
  recipientId: 'u1',
  date: at.slice(0, 10),
  at,
  message: `Message ${id}`,
  recommendationId: `R-00${id}`,
  from: 'Test Chair',
  category,
  read,
});

vi.mock('../services/notificationService', () => ({
  getNotifications: () =>
    Promise.resolve([
      item('31', 'assigned', '2026-12-11T10:42:00', false),
      item('24', 'reminder', '2026-12-10T16:00:00', true),
      item('17', 'approved', '2026-12-08T08:05:00', true),
    ]),
  markAllAsRead: vi.fn(),
  markAsRead: vi.fn(() => Promise.resolve()),
}));

vi.mock('../../../context/currentUserContext', () => ({
  useCurrentUser: () => ({ currentUser: { id: 'u1' }, placeChoice: { chosen: null } }),
}));

vi.mock('../../../utils/dates', async (original) => ({
  ...(await original<typeof import('../../../utils/dates')>()),
  getToday: () => '2026-12-11',
}));

import NotificationsPage from './NotificationsPage';

afterEach(cleanup);

describe('Notifications', () => {
  it('lists them newest first under day headings, with counts on the tabs', async () => {
    render(
      <MemoryRouter>
        <NotificationsPage />
      </MemoryRouter>,
    );
    const list = within(await screen.findByRole('list', { name: 'Notifications' }));
    const lines = list.getAllByRole('listitem').map((line) => line.textContent ?? '');
    expect(lines[0]).toBe('Today');
    expect(lines[1]).toContain('Unread: Message 31');
    expect(lines[1]).toContain('Action needed · R-0031 · Test Chair · 10:42');
    expect(lines[2]).toBe('Yesterday');
    expect(lines[4]).toBe('8 Dec');
    expect(screen.getByRole('tab', { name: /^All\s*3$/ })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /^Unread\s*1$/ })).toBeTruthy();
  });
});
