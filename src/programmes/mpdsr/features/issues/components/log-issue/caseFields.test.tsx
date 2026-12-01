// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import BirthOutcomeField from './BirthOutcomeField';
import NearMissFields from './NearMissFields';
import { emptyNearMiss } from '../../types/nearMiss.types';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

afterEach(cleanup);

describe('birth outcome', () => {
  it('asks for it when missing, and reports the choice', () => {
    const onChange = vi.fn();
    render(<BirthOutcomeField birthOutcome="" showErrors onChange={onChange} />);
    expect(screen.getByText('Select the birth outcome')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Birth outcome'), { target: { value: 'stillbirth' } });
    expect(onChange).toHaveBeenCalledWith('stillbirth');
  });
});

describe('near-miss fields', () => {
  it('shows what is missing once the person tries to continue', () => {
    render(<NearMissFields info={emptyNearMiss} today="2026-11-30" showErrors onChange={() => {}} />);
    expect(screen.getByText('Enter the date of the complication')).toBeTruthy();
    expect(screen.getByText('Enter a whole number from 0 to 20')).toBeTruthy();
    expect(screen.getByText('Describe what happened')).toBeTruthy();
  });

  it('stays quiet before then, and passes each change up', () => {
    const onChange = vi.fn();
    render(<NearMissFields info={emptyNearMiss} today="2026-11-30" showErrors={false} onChange={onChange} />);
    expect(screen.queryByText('Describe what happened')).toBeNull();
    fireEvent.change(screen.getByLabelText('Parity'), { target: { value: '3' } });
    expect(onChange).toHaveBeenCalledWith({ parity: '3' });
  });
});
