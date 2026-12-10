// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import TablePager from './TablePager';
import { pageOf } from './tablePagerUtils';

// Page numbers (PaginationNav) watch the screen width, which jsdom can't report.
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

describe('pageOf', () => {
  const rows = Array.from({ length: 33 }, (_, index) => index + 1);

  it('returns the rows of the chosen page', () => {
    expect(pageOf(rows, 2, 20)).toEqual(rows.slice(20, 33));
  });

  it('shows the last page when the list got shorter than the chosen page', () => {
    expect(pageOf(rows.slice(0, 5), 3, 20)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('TablePager', () => {
  afterEach(cleanup);
  const pager = { page: 1, pageSize: 20, setPage: () => {}, setPageSize: () => {} };

  it('is hidden for short lists', () => {
    const { container } = render(<TablePager total={8} pager={pager} />);
    expect(container.innerHTML).toBe('');
  });

  it('shows page numbers for long lists and moves between pages', () => {
    let chosen = 1;
    render(<TablePager total={45} pager={{ ...pager, setPage: (page) => (chosen = page) }} />);
    expect(screen.getByRole('button', { name: /^Page ?3$/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Page ?2$/ }));
    expect(chosen).toBe(2);
    expect(screen.queryByText(/Rows per page/)).toBeNull();
  });
});
