import { describe, expect, it } from 'vitest';
import {
  allNotApplicable,
  delayGaps,
  delayOfGap,
  delaysMissing,
  delaysWithFactors,
  notApplicableValue,
  realFactors,
  toggleDelayChoice,
  withNotApplicable,
} from './delayRecommendations';

const factors = ['1st delay: Poverty', '3rd delay: Staff shortage', '1st delay: Long distance', '3rd delay: Low morale'];

describe('delay recommendations', () => {
  it('builds one gap for each level of delay', () => {
    expect(delayGaps(factors).map((item) => item.gap)).toEqual([
      '1st delay: Poverty; Long distance',
      '',
      '3rd delay: Staff shortage; Low morale',
    ]);
  });

  it('lists the delays with no factor', () => {
    expect(delaysMissing(factors)).toEqual(['2nd']);
    expect(delaysMissing([])).toEqual(['1st', '2nd', '3rd']);
  });

  it('reads the delay from a gap', () => {
    expect(delayOfGap('2nd delay: Poor roads')).toBe('2nd');
    expect(delayOfGap('Something else')).toBe('');
  });
});

describe('Not applicable levels of delay', () => {
  const chosen = ['1st delay: Poverty', '2nd delay: Not applicable', '3rd delay: Staff shortage'];

  it('needs no recommendation for a level marked Not applicable', () => {
    expect(delaysMissing(chosen)).toEqual([]);
    expect(delaysWithFactors(chosen).map((item) => item.delay)).toEqual(['1st', '3rd']);
    expect(delayGaps(chosen)[1]).toMatchObject({ delay: '2nd', factors: [], gap: '', notApplicable: true });
  });

  it('never sends Not applicable to the backend', () => {
    expect(realFactors(chosen)).toEqual(['1st delay: Poverty', '3rd delay: Staff shortage']);
  });

  it('marks the levels a saved case has no factors for', () => {
    expect(withNotApplicable(['1st delay: Poverty'])).toEqual(['1st delay: Poverty', '2nd delay: Not applicable', '3rd delay: Not applicable']);
  });

  it('keeps Not applicable and the factors of one level apart', () => {
    const withFactor = toggleDelayChoice(['2nd delay: Not applicable', '1st delay: Poverty'], '2nd delay: Poor roads');
    expect(withFactor).toEqual(['1st delay: Poverty', '2nd delay: Poor roads']);
    const marked = toggleDelayChoice(withFactor, notApplicableValue('2nd'));
    expect(marked).toEqual(['1st delay: Poverty', '2nd delay: Not applicable']);
    expect(toggleDelayChoice(marked, '2nd delay: Not applicable')).toEqual(['1st delay: Poverty']);
  });

  it('needs at least one level with factors', () => {
    expect(allNotApplicable(['1st delay: Not applicable', '2nd delay: Not applicable', '3rd delay: Not applicable'])).toBe(true);
    expect(allNotApplicable(chosen)).toBe(false);
    expect(allNotApplicable([])).toBe(false);
  });
});
