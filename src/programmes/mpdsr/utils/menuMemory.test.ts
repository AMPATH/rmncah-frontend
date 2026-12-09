// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { saveMenuOpen, savedMenuOpen } from './menuMemory';

afterEach(() => localStorage.clear());

describe('remembering the side menu', () => {
  it('starts open the first time', () => {
    expect(savedMenuOpen()).toBe(true);
  });

  it('stays closed after it was closed, and open after it was opened again', () => {
    saveMenuOpen(false);
    expect(savedMenuOpen()).toBe(false);
    saveMenuOpen(true);
    expect(savedMenuOpen()).toBe(true);
  });
});
