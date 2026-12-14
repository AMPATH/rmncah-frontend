// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { IDLE_KEY, idleTooLong, markActive, useIdleLogout } from './useIdleLogout';

const MINUTE = 60_000;

function Probe({ enabled, onIdle }: { enabled: boolean; onIdle: () => void }) {
  const { secondsLeft, stay } = useIdleLogout(enabled, onIdle, 15 * MINUTE);
  return secondsLeft === null ? null : (
    <button type="button" onClick={stay}>
      Stay ({secondsLeft})
    </button>
  );
}

describe('idle sign-out', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-11T09:00:00Z'));
    sessionStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('signs out after 15 minutes with no activity', () => {
    const onIdle = vi.fn();
    render(<Probe enabled onIdle={onIdle} />);
    act(() => vi.advanceTimersByTime(14 * MINUTE));
    expect(onIdle).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(MINUTE));
    expect(onIdle).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(IDLE_KEY)).toBeNull();
  });

  it('starts the 15 minutes again on activity', () => {
    const onIdle = vi.fn();
    render(<Probe enabled onIdle={onIdle} />);
    act(() => vi.advanceTimersByTime(10 * MINUTE));
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown'));
    });
    act(() => vi.advanceTimersByTime(10 * MINUTE));
    expect(onIdle).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(5 * MINUTE));
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it('warns for the last minute, and Stay signed in starts again', () => {
    const onIdle = vi.fn();
    render(<Probe enabled onIdle={onIdle} />);
    act(() => vi.advanceTimersByTime(14 * MINUTE));
    expect(screen.getByRole('button', { name: 'Stay (60)' })).toBeTruthy();
    // A passing mouse doesn't end the warning.
    act(() => {
      window.dispatchEvent(new MouseEvent('mousemove'));
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByRole('button', { name: 'Stay (30)' })).toBeTruthy();
    act(() => screen.getByRole('button', { name: 'Stay (30)' }).click());
    expect(screen.queryByRole('button')).toBeNull();
    act(() => vi.advanceTimersByTime(10 * MINUTE));
    expect(onIdle).not.toHaveBeenCalled();
  });

  it('signs out straight away when the last activity was over 15 minutes ago', () => {
    markActive(Date.now() - 20 * MINUTE);
    expect(idleTooLong(15 * MINUTE)).toBe(true);
    const onIdle = vi.fn();
    render(<Probe enabled onIdle={onIdle} />);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it('does nothing while signed out', () => {
    const onIdle = vi.fn();
    render(<Probe enabled={false} onIdle={onIdle} />);
    act(() => vi.advanceTimersByTime(60 * MINUTE));
    expect(onIdle).not.toHaveBeenCalled();
  });
});
