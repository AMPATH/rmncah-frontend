import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/backendApi', () => ({ server: { get: vi.fn() } }));

import { server } from '../../../api/backendApi';
import { getUnreadCount } from './notificationService';

afterEach(() => vi.resetAllMocks());

describe('the number on the bell', () => {
  it('asks the backend to count, without loading the notifications', async () => {
    vi.mocked(server.get).mockResolvedValue({ unreadCount: 12 });
    expect(await getUnreadCount('u1')).toBe(12);
    expect(server.get).toHaveBeenCalledWith('/notifications/unread-count');
  });

  it('is zero, without asking, when nobody is signed in to MPDSR', async () => {
    expect(await getUnreadCount('')).toBe(0);
    expect(server.get).not.toHaveBeenCalled();
  });
});
