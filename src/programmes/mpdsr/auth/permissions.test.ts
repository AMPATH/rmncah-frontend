import { describe, expect, it } from 'vitest';
import { can } from './permissions';
import type { Role } from './permissions';

describe('permissions from the backend', () => {
  it('let any role do only what its permissions allow', () => {
    const nurse = { role: 'FACILITY_REPORTER' as Role, level: 'facility', permissions: ['mpdsr.cases.create'] };
    expect(can(nurse, 'issue.log')).toBe(true);
    expect(can(nurse, 'issue.logNearMiss')).toBe(true);
    expect(can(nurse, 'recommendation.markDone')).toBe(false);
    expect(can({ ...nurse, level: 'community' }, 'issue.logNearMiss')).toBe(false);
  });
});

describe('a built-in role on the backend', () => {
  it('follows its permissions too, not its name', () => {
    const chair = { role: 'FACILITY_CHAIR' as Role, level: 'facility', permissions: ['mpdsr.case_reviews.create'] };
    expect(can(chair, 'issue.review')).toBe(true);
    expect(can(chair, 'recommendation.markDone')).toBe(false);
  });
});
