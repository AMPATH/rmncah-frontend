import { describe, expect, it } from 'vitest';
import { backPath } from './backPath';

describe('backPath', () => {
  it('goes back to the page that opened it', () => {
    expect(backPath({ from: '/issues' })).toBe('/issues');
  });

  it('goes to the welcome page otherwise, or for anything outside the app', () => {
    expect(backPath(null)).toBe('/');
    expect(backPath({ from: 'https://example.com' })).toBe('/');
    expect(backPath({ from: '//example.com' })).toBe('/');
  });
});
