import { delayLevels } from '../constants/delayFactors';

// Each level of delay (1st, 2nd and 3rd) either has factors ticked, and then exactly one
// recommendation, or is marked "Not applicable", and then has no recommendation and no responsible
// person. The gap of a recommendation is the factors ticked for its delay, for example
// "1st delay: Poverty; Long distance".
//
// "Not applicable" is kept only in MPDSR, as "2nd delay: Not applicable" among the ticked factors.
// It is never sent to the backend: a level with no factors there is a level marked Not applicable.

export const NOT_APPLICABLE = 'Not applicable';

export interface DelayGap {
  delay: string;
  title: string;
  factors: string[];
  gap: string;
  notApplicable: boolean;
}

function prefixOf(delay: string) {
  return `${delay} delay: `;
}

export function notApplicableValue(delay: string) {
  return `${prefixOf(delay)}${NOT_APPLICABLE}`;
}

function isNotApplicable(value: string) {
  return delayLevels.some((level) => value === notApplicableValue(level.id));
}

export function delayGaps(selectedFactors: string[]): DelayGap[] {
  return delayLevels.map((level) => {
    const prefix = prefixOf(level.id);
    const factors = selectedFactors
      .filter((factor) => factor.startsWith(prefix) && !isNotApplicable(factor))
      .map((factor) => factor.slice(prefix.length));
    return {
      delay: level.id,
      title: level.title,
      factors,
      gap: factors.length > 0 ? `${prefix}${factors.join('; ')}` : '',
      notApplicable: factors.length === 0 && selectedFactors.includes(notApplicableValue(level.id)),
    };
  });
}

// The delays that need a recommendation: those with factors ticked.
export function delaysWithFactors(selectedFactors: string[]): DelayGap[] {
  return delayGaps(selectedFactors).filter((item) => item.factors.length > 0);
}

// The delays with nothing chosen yet: no factor ticked and not marked Not applicable.
export function delaysMissing(selectedFactors: string[]): string[] {
  return delayGaps(selectedFactors)
    .filter((item) => item.factors.length === 0 && !item.notApplicable)
    .map((item) => item.delay);
}

// Every level marked Not applicable: the case still needs at least one factor.
export function allNotApplicable(selectedFactors: string[]): boolean {
  return delaysWithFactors(selectedFactors).length === 0 && delaysMissing(selectedFactors).length === 0;
}

// The factors to save on the backend: without the Not applicable marks.
export function realFactors(selectedFactors: string[]): string[] {
  return selectedFactors.filter((factor) => !isNotApplicable(factor));
}

// A saved case's factors, with each level that has none marked Not applicable.
export function withNotApplicable(savedFactors: string[]): string[] {
  const marks = delayGaps(savedFactors)
    .filter((item) => item.factors.length === 0)
    .map((item) => notApplicableValue(item.delay));
  return [...realFactors(savedFactors), ...marks];
}

// Ticking or unticking one choice. Not applicable and the factors of the same level exclude each
// other: choosing one clears the other.
export function toggleDelayChoice(selectedFactors: string[], value: string): string[] {
  if (selectedFactors.includes(value)) return selectedFactors.filter((item) => item !== value);
  const delay = delayLevels.find((level) => value.startsWith(prefixOf(level.id)))?.id;
  if (!delay) return [...selectedFactors, value];
  const mark = notApplicableValue(delay);
  const kept =
    value === mark
      ? selectedFactors.filter((item) => !item.startsWith(prefixOf(delay)))
      : selectedFactors.filter((item) => item !== mark);
  return [...kept, value];
}

// Which delay a recommendation belongs to, read from the start of its gap.
export function delayOfGap(gap: string): string {
  return delayLevels.find((level) => gap.startsWith(prefixOf(level.id)))?.id ?? '';
}
