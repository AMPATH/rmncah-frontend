import { describe, expect, it } from 'vitest';
import { barsSvg, headlineSvg, monthlySvg, pieSvg } from './chartSvg';

const colours = { Maternal: '#c0392b', Perinatal: '#6929c4', 'Near miss': '#b35900' };

describe('chart pictures for the downloads', () => {
  it('draws a pie with each slice named and its share', () => {
    const chart = pieSvg([
      { label: 'Open', value: 3, colour: '#0f62fe' },
      { label: 'Closed', value: 1, colour: '#24a148' },
    ]);
    expect(chart.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(chart.svg).toContain('Open <tspan fill="#5f6b67">75%</tspan>');
    expect(chart.svg).toContain('Closed <tspan fill="#5f6b67">25%</tspan>');
    expect(chart.svg.match(/<path /g)).toHaveLength(2);
  });

  it('says so when there is nothing to draw', () => {
    expect(pieSvg([]).svg).toContain('Nothing to show.');
    expect(barsSvg([]).svg).toContain('None recorded.');
  });

  it('keeps names safe to put in a picture', () => {
    const chart = barsSvg([{ label: 'Lack of <blood> & "staff"', value: 2, colour: '#000' }]);
    expect(chart.svg).toContain('Lack of &lt;blood&gt; &amp; &quot;staff&quot;');
  });

  it('draws a bar for every month and type with cases, and a key', () => {
    const chart = monthlySvg({ months: ['Nov', 'Dec'], series: [{ name: 'Maternal', values: [1, 0] }, { name: 'Perinatal', values: [2, 3] }] }, colours);
    expect(chart.svg).toContain('>Nov</text>');
    expect(chart.svg).toContain('>Perinatal</text>');
    expect(chart.svg.match(/rx="2"/g)).toHaveLength(3);
  });

  it('shows the totals and each rate in the headline', () => {
    const chart = headlineSvg({ all: 10, maternal: 4, perinatal: 5, nearMiss: 1 }, [
      { label: 'Reviewed on time', percent: 80, detail: '8 of 10', note: 'Average 2.0 days', colour: '#24a148' },
      { label: 'Approved as done', percent: null, detail: 'None yet', note: '0 overdue', colour: '#f1c21b' },
    ], colours);
    expect(chart.svg).toContain('>10</text>');
    expect(chart.svg).toContain('>80%</text>');
    expect(chart.svg).toContain('>—</text>');
  });
});
