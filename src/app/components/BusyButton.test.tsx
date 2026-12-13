// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import BusyButton from './BusyButton';

afterEach(cleanup);

describe('BusyButton', () => {
  it('is a normal button when idle', () => {
    const onClick = vi.fn();
    render(<BusyButton busy={false} busyText="Saving…" onClick={onClick}>Save changes</BusyButton>);
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('gives way to a spinner with its text while busy, so it cannot be pressed again', () => {
    render(<BusyButton busy busyText="Saving…">Save changes</BusyButton>);
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(screen.getByText('Saving…')).toBeTruthy();
  });
});
