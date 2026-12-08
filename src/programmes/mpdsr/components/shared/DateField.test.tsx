// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import DateField, { DATE_PATTERN } from './DateField';

afterEach(cleanup);

// Browsers check a pattern as a whole-value match, with the "v" flag.
const matches = (value: string) => new RegExp(`^(?:${DATE_PATTERN})$`, 'v').test(value);

describe('DateField', () => {
  it('accepts yyyy-mm-dd, the format every MPDSR date uses', () => {
    expect(matches('2026-12-02')).toBe(true);
    expect(matches('12/02/2026')).toBe(false);
    expect(matches('2026-12-2')).toBe(false);
  });

  it('shows the date and its problem', () => {
    render(<DateField id="reviewDate" label="Review date" value="2026-12-02" invalid invalidText="Choose the review date" />);
    const input = screen.getByLabelText('Review date') as HTMLInputElement;
    expect(input.value).toBe('2026-12-02');
    expect(input.getAttribute('pattern')).toBe(DATE_PATTERN);
    expect(input.getAttribute('placeholder')).toBe('yyyy-mm-dd');
    expect(screen.getByText('Choose the review date')).toBeTruthy();
  });

  it('is the only place that builds a date input, so the format cannot drift', () => {
    const sources = import.meta.glob('../../**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(sources).length).toBeGreaterThan(20);
    const others = Object.entries(sources).filter(
      ([path, text]) => !path.endsWith('/DateField.tsx') && !path.endsWith('.test.tsx') && text.includes('DatePickerInput'),
    );
    expect(others.map(([path]) => path)).toEqual([]);
  });
});
