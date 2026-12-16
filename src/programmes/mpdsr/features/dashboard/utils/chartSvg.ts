import { axisFor, pieLayout, type MonthSeries, type PieSlice } from '../../overview/utils/overviewPeriods';
import type { BarRow, Ring } from './reportCharts';

// The Reports charts drawn as stand-alone SVG pictures for the PDF and Excel downloads. Every
// colour and font is written into the picture, as no page styles reach it there.

export interface ChartPicture {
  svg: string;
  width: number;
  height: number;
}

const FONT = 'Helvetica, Arial, sans-serif';
const TEXT = '#1c2321';
const MUTED = '#5f6b67';

function escape(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function picture(width: number, height: number, body: string): ChartPicture {
  return {
    width,
    height,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT}"><rect width="${width}" height="${height}" fill="#ffffff"/>${body}</svg>`,
  };
}

// A row of coloured dots with names, right-aligned at the top; wraps onto more lines when long.
function legend(items: { label: string; colour: string }[], width: number, y: number) {
  const lines: { label: string; colour: string; w: number }[][] = [[]];
  let used = 0;
  for (const item of items) {
    const w = 18 + item.label.length * 6.2 + 14;
    if (used + w > width - 20 && lines[lines.length - 1].length > 0) {
      lines.push([]);
      used = 0;
    }
    lines[lines.length - 1].push({ ...item, w });
    used += w;
  }
  let svg = '';
  lines.forEach((line, row) => {
    let x = width - line.reduce((sum, item) => sum + item.w, 0) - 6;
    for (const item of line) {
      svg += `<circle cx="${x + 5}" cy="${y + row * 18 - 4}" r="5" fill="${item.colour}"/><text x="${x + 15}" y="${y + row * 18}" font-size="12" fill="${TEXT}">${escape(item.label)}</text>`;
      x += item.w;
    }
  });
  return { svg, height: lines.length * 18 };
}

export function pieSvg(slices: PieSlice[], width = 560, height = 300): ChartPicture {
  const shown = slices.filter((slice) => slice.value > 0);
  if (shown.length === 0) {
    return picture(width, 60, `<text x="${width / 2}" y="34" text-anchor="middle" font-size="13" fill="${MUTED}">Nothing to show.</text>`);
  }
  const key = legend(shown, width, 18);
  const top = key.height + 10;
  const plot = height - top;
  const cy = top + plot / 2;
  const sides = pieLayout(shown, cy, 80, height);
  const room = (side: 'left' | 'right') =>
    Math.max(0, ...sides.filter((label) => label.side === side).map((label) => `${label.label} ${label.percent}%`.length)) * 6.9 + 36;
  const left = room('left');
  const right = room('right');
  const radius = Math.max(50, Math.min(110, (width - left - right) / 2, plot / 2 - 24));
  const cx = left + (width - left - right) / 2;
  const labels = pieLayout(shown, cy, radius, height);
  const at = (r: number, angle: number) => [cx + r * Math.sin(angle), cy - r * Math.cos(angle)] as const;

  let body = key.svg;
  for (const label of labels) {
    const [x1, y1] = at(radius, label.start);
    const [x2, y2] = at(radius, label.end);
    body +=
      labels.length === 1
        ? `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${label.colour}"/>`
        : `<path d="M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${radius},${radius} 0 ${label.end - label.start > Math.PI ? 1 : 0} 1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${label.colour}"/>`;
  }
  for (const label of labels) {
    const middle = (label.start + label.end) / 2;
    const [ex, ey] = at(radius, middle);
    const [kx] = at(radius + 14, middle);
    const isRight = label.side === 'right';
    const tx = isRight ? Math.max(kx, cx + radius * 0.6) + 14 : Math.min(kx, cx - radius * 0.6) - 14;
    body += `<polyline points="${ex.toFixed(1)},${ey.toFixed(1)} ${kx.toFixed(1)},${label.labelY.toFixed(1)} ${tx.toFixed(1)},${label.labelY.toFixed(1)}" fill="none" stroke="#a8afac"/>`;
    body += `<text x="${(isRight ? tx + 4 : tx - 4).toFixed(1)}" y="${(label.labelY + 4).toFixed(1)}" text-anchor="${isRight ? 'start' : 'end'}" font-size="12" fill="${TEXT}">${escape(label.label)} <tspan fill="${MUTED}">${label.percent}%</tspan></text>`;
  }
  return picture(width, height, body);
}

export function monthlySvg(data: MonthSeries, colours: Record<string, string>, width = 900, height = 320): ChartPicture {
  const key = legend(data.series.map((series) => ({ label: series.name, colour: colours[series.name] })), width, 18);
  const pad = { top: key.height + 18, right: 12, bottom: 30, left: 34 };
  const max = Math.max(0, ...data.series.flatMap((series) => series.values));
  const { top, ticks } = axisFor(max);
  const base = height - pad.bottom;
  const y = (value: number) => base - ((base - pad.top) * value) / top;
  const slot = (width - pad.left - pad.right) / Math.max(data.months.length, 1);
  const count = data.series.length;
  const gap = 3;
  const barWidth = Math.min(16, (slot * 0.62 - gap * (count - 1)) / count);
  const group = barWidth * count + gap * (count - 1);

  let body = key.svg;
  for (const tick of ticks) {
    body += `<line x1="${pad.left}" x2="${width - pad.right}" y1="${y(tick)}" y2="${y(tick)}" stroke="${tick === 0 ? '#c6ccca' : '#eef0ef'}"/><text x="${pad.left - 8}" y="${y(tick) + 4}" text-anchor="end" font-size="11" fill="#8a9491">${tick}</text>`;
  }
  data.months.forEach((month, index) => {
    const centre = pad.left + slot * index + slot / 2;
    body += `<text x="${centre}" y="${base + 20}" text-anchor="middle" font-size="12" fill="${MUTED}">${escape(month)}</text>`;
    data.series.forEach((series, seriesIndex) => {
      const value = series.values[index];
      const x = centre - group / 2 + seriesIndex * (barWidth + gap);
      body +=
        value === 0
          ? `<rect x="${x.toFixed(1)}" y="${base - 1.5}" width="${barWidth.toFixed(1)}" height="1.5" fill="${colours[series.name]}" opacity="0.35"/>`
          : `<rect x="${x.toFixed(1)}" y="${y(value).toFixed(1)}" width="${barWidth.toFixed(1)}" height="${(base - y(value)).toFixed(1)}" rx="2" fill="${colours[series.name]}"/>`;
    });
  });
  return picture(width, height, body);
}

// Ranked rows: the name, a bar as long as its share of the biggest, and the number.
export function barsSvg(rows: BarRow[], width = 560, key?: { label: string; colour: string }[]): ChartPicture {
  if (rows.length === 0) {
    return picture(width, 60, `<text x="${width / 2}" y="34" text-anchor="middle" font-size="13" fill="${MUTED}">None recorded.</text>`);
  }
  const top = key ? legend(key, width, 18).height + 14 : 10;
  const rowHeight = 28;
  const height = top + rows.length * rowHeight + 6;
  const labelWidth = Math.min(width * 0.48, Math.max(...rows.map((row) => row.label.length)) * 6.6 + 8);
  const trackX = labelWidth + 12;
  const trackWidth = width - trackX - 44;
  const most = Math.max(1, ...rows.map((row) => row.value));
  let body = key ? legend(key, width, 18).svg : '';
  rows.forEach((row, index) => {
    const yy = top + index * rowHeight;
    const label = row.label.length * 6.6 > labelWidth ? `${row.label.slice(0, Math.floor(labelWidth / 6.6) - 1)}…` : row.label;
    body += `<text x="0" y="${yy + 15}" font-size="12.5" fill="${TEXT}">${escape(label)}</text>`;
    body += `<rect x="${trackX}" y="${yy + 5}" width="${trackWidth}" height="12" rx="3" fill="#f2f4f3"/>`;
    if (row.value > 0) body += `<rect x="${trackX}" y="${yy + 5}" width="${((trackWidth * row.value) / most).toFixed(1)}" height="12" rx="3" fill="${row.colour}"/>`;
    body += `<text x="${width - 2}" y="${yy + 15}" text-anchor="end" font-size="12.5" font-weight="bold" fill="${TEXT}">${row.value}</text>`;
  });
  return picture(width, height, body);
}

// The headline figures: all cases with its split, then a ring for each rate.
export function headlineSvg(totals: { all: number; maternal: number; perinatal: number; nearMiss: number }, rings: Ring[], colours: Record<string, string>, width = 900): ChartPicture {
  const height = 120;
  const cell = width / 4;
  let body = `<text x="12" y="28" font-size="13" fill="${MUTED}">All cases</text><text x="12" y="66" font-size="34" font-weight="bold" fill="${TEXT}">${totals.all}</text>`;
  const splitWidth = cell - 36;
  let x = 12;
  for (const [value, colour] of [
    [totals.maternal, colours.Maternal],
    [totals.perinatal, colours.Perinatal],
    [totals.nearMiss, colours['Near miss']],
  ] as const) {
    const w = totals.all === 0 ? 0 : (splitWidth * value) / totals.all;
    if (w > 0) body += `<rect x="${x.toFixed(1)}" y="80" width="${w.toFixed(1)}" height="6" fill="${colour}"/>`;
    x += w;
  }
  body += `<text x="12" y="104" font-size="11" fill="${MUTED}">${totals.maternal} maternal · ${totals.perinatal} perinatal · ${totals.nearMiss} near miss</text>`;
  rings.forEach((ring, index) => {
    const left = cell * (index + 1) + 8;
    const r = 30;
    const circumference = 2 * Math.PI * r;
    const share = ring.percent === null ? 0 : Math.max(0, Math.min(100, ring.percent));
    body += `<circle cx="${left + 38}" cy="60" r="${r}" fill="none" stroke="#e8ecea" stroke-width="8"/>`;
    if (share > 0) {
      body += `<circle cx="${left + 38}" cy="60" r="${r}" fill="none" stroke="${ring.colour}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${((circumference * share) / 100).toFixed(1)} ${circumference.toFixed(1)}" transform="rotate(-90 ${left + 38} 60)"/>`;
    }
    body += `<text x="${left + 38}" y="65" text-anchor="middle" font-size="14" font-weight="bold" fill="${TEXT}">${ring.percent === null ? '—' : `${Math.round(ring.percent)}%`}</text>`;
    // The name on up to two lines, so it stays inside its quarter.
    const room = Math.floor((cell - 96) / 6.4);
    const words = ring.label.split(' ');
    const lines = [''];
    for (const word of words) {
      const line = lines[lines.length - 1];
      if (line && (line + ' ' + word).length > room) lines.push(word);
      else lines[lines.length - 1] = line ? `${line} ${word}` : word;
    }
    lines.slice(0, 2).forEach((line, row) => {
      body += `<text x="${left + 80}" y="${(lines.length > 1 ? 32 : 44) + row * 14}" font-size="12" fill="${MUTED}">${escape(line)}</text>`;
    });
    body += `<text x="${left + 80}" y="${lines.length > 1 ? 66 : 62}" font-size="13" font-weight="bold" fill="${TEXT}">${escape(ring.detail)}</text>`;
    body += `<text x="${left + 80}" y="${lines.length > 1 ? 83 : 79}" font-size="11" fill="${ring.alert ? '#a2191f' : MUTED}">${escape(ring.note)}</text>`;
  });
  return picture(width, height, body);
}

// Turns a picture into a PNG (twice the size, so it stays sharp when printed), as a data URL.
export function pictureToPng(chart: ChartPicture, scale = 2): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = chart.width * scale;
      canvas.height = chart.height * scale;
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('This browser cannot draw the charts.'));
        return;
      }
      context.scale(scale, scale);
      context.drawImage(image, 0, 0, chart.width, chart.height);
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror = () => reject(new Error('A chart could not be drawn.'));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(chart.svg)}`;
  });
}
