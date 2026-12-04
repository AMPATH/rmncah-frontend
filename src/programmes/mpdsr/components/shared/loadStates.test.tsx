// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ApiErrorNotice from './ApiErrorNotice';
import { ApiError } from '../../api/apiClient';
import CauseFields from '../../features/issues/components/log-issue/CauseFields';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

afterEach(cleanup);

describe('load states', () => {
  it('offers to try again when the server cannot be reached', () => {
    const retry = vi.fn();
    render(<ApiErrorNotice onRetry={retry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('has no retry button unless one is wanted', () => {
    render(<ApiErrorNotice />);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('says it is a permission problem, not the connection, when the backend refuses', () => {
    render(<ApiErrorNotice error={new ApiError(403, "You don't have permission to do this.")} />);
    expect(screen.getByText('Not allowed')).toBeTruthy();
    expect(screen.queryByText("Can't reach the server")).toBeNull();
  });

  it('says when the causes of death could not be loaded', () => {
    render(<CauseFields isDeath causeOfDeath="" causeOptions={[]} onCauseOfDeathChange={() => {}} loadFailed />);
    expect(screen.getByText("Couldn't load the causes of death")).toBeTruthy();
    expect(screen.getByText('Searchable once the ICD-11 list has loaded.')).toBeTruthy();
  });
});
