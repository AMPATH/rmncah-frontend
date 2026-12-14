import { describe, expect, it } from 'vitest';
import { opensInBrowser } from './evidenceService';

describe('opening evidence', () => {
  it('opens PDFs and pictures in the browser and downloads everything else', () => {
    expect(opensInBrowser('application/pdf')).toBe(true);
    expect(opensInBrowser('image/JPEG')).toBe(true);
    expect(opensInBrowser('application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe(false);
    expect(opensInBrowser('image/svg+xml')).toBe(false);
  });
});
