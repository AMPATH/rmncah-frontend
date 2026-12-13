// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import ContributingFactors from './ContributingFactors';
import RecommendationsStep from './RecommendationsStep';
import { toggleDelayChoice } from '../../utils/delayRecommendations';
import type { DelayLevel } from '../../constants/delayFactors';

const levels: DelayLevel[] = [
  { id: '1st', title: 'Personal or family', factors: ['Poverty'] },
  { id: '2nd', title: 'Access to skilled attendance', factors: ['Poor roads'] },
  { id: '3rd', title: 'Quality of care', factors: ['Staff shortage'] },
];

function Picker({ start = [] as string[], showErrors = false }) {
  const [chosen, setChosen] = useState(start);
  return (
    <ContributingFactors
      delayLevels={levels}
      selectedFactors={chosen}
      showErrors={showErrors}
      onToggleFactor={(value) => setChosen((current) => toggleDelayChoice(current, value))}
    />
  );
}

const group = (name: RegExp) => within(screen.getByRole('group', { name }));
const box = (scope: ReturnType<typeof group>, name: string) => scope.getByRole('checkbox', { name }) as HTMLInputElement;

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

afterEach(cleanup);

describe('Not applicable for a level of delay', () => {
  it('offers Not applicable in each level, and it clears the factors of that level', () => {
    render(<Picker />);
    const second = group(/2nd delay/);
    fireEvent.click(box(second, 'Poor roads'));
    expect(box(second, 'Poor roads').checked).toBe(true);
    fireEvent.click(box(second, 'Not applicable'));
    expect(box(second, 'Not applicable').checked).toBe(true);
    expect(box(second, 'Poor roads').checked).toBe(false);
    fireEvent.click(box(second, 'Poor roads'));
    expect(box(second, 'Not applicable').checked).toBe(false);
  });

  it("won't let the last level be made Not applicable too", () => {
    render(<Picker start={['1st delay: Not applicable', '2nd delay: Not applicable']} />);
    expect(box(group(/3rd delay/), 'Not applicable').disabled).toBe(true);
    expect(box(group(/1st delay/), 'Not applicable').disabled).toBe(false);
    fireEvent.click(box(group(/1st delay/), 'Not applicable'));
    expect(box(group(/3rd delay/), 'Not applicable').disabled).toBe(false);
  });

  it('asks for factors in at least one level when every level is Not applicable', () => {
    render(<Picker start={['1st delay: Not applicable', '2nd delay: Not applicable', '3rd delay: Not applicable']} showErrors />);
    expect(screen.getByText('Tick factors for at least one level of delay')).toBeTruthy();
  });

  it('asks for no recommendation for a level that is Not applicable', () => {
    render(
      <RecommendationsStep
        selectedFactors={['1st delay: Poverty', '2nd delay: Not applicable', '3rd delay: Staff shortage']}
        texts={{}}
        showErrors={false}
        onTextChange={() => {}}
      />,
    );
    expect(screen.getByLabelText('Recommendation for the 1st delay')).toBeTruthy();
    expect(screen.getByLabelText('Recommendation for the 3rd delay')).toBeTruthy();
    expect(screen.queryByLabelText('Recommendation for the 2nd delay')).toBeNull();
    expect(screen.getByText(/Not applicable, so no recommendation: 2nd delay · Access to skilled attendance/)).toBeTruthy();
  });

  it('keeps Not applicable fixed where it is locked', () => {
    render(
      <ContributingFactors
        delayLevels={levels}
        selectedFactors={['1st delay: Poverty', '2nd delay: Not applicable', '3rd delay: Staff shortage']}
        showErrors={false}
        onToggleFactor={() => {}}
        lockNotApplicable
      />,
    );
    const second = group(/2nd delay/);
    expect(box(second, 'Not applicable').disabled).toBe(true);
    expect(box(second, 'Poor roads').disabled).toBe(true);
    expect(box(group(/1st delay/), 'Poverty').disabled).toBe(false);
  });
});
