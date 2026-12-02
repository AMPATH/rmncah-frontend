import { delayOfGap } from './delayRecommendations';
import type { BackendFactor } from '../types/backendCase.types';

// MPDSR keeps one recommendation for each delay. The backend keeps recommendations on each
// contributing factor, and every factor needs one, so each factor gets its delay's wording.

export const DELAY_OF_LEVEL: Record<BackendFactor['delayLevel'], string> = { FIRST: '1st', SECOND: '2nd', THIRD: '3rd' };
const LEVEL_OF_DELAY: Record<string, BackendFactor['delayLevel']> = { '1st': 'FIRST', '2nd': 'SECOND', '3rd': 'THIRD' };

// The wording for each delay level, from recommendations like { gap: "1st delay: Poverty", text }.
export function textsByLevel(recommendations: { gap: string; text: string }[]): Map<BackendFactor['delayLevel'], string> {
  const texts = new Map<BackendFactor['delayLevel'], string>();
  for (const item of recommendations) {
    const level = LEVEL_OF_DELAY[delayOfGap(item.gap)];
    const text = item.text.trim();
    if (level && text && !texts.has(level)) texts.set(level, text);
  }
  return texts;
}

// The delays that have a factor but no recommendation wording, as "1st", "2nd", "3rd".
export function delaysWithoutText(levels: BackendFactor['delayLevel'][], texts: Map<BackendFactor['delayLevel'], string>): string[] {
  const missing = new Set(levels.filter((level) => !texts.has(level)));
  return (['FIRST', 'SECOND', 'THIRD'] as const).filter((level) => missing.has(level)).map((level) => DELAY_OF_LEVEL[level]);
}
