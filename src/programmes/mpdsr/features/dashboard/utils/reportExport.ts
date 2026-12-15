import type { PdfReport, PdfSection } from './downloadPdf';
import type { Reports } from '../services/reportsService';
import type { PieSlice } from '../../overview/utils/overviewPeriods';
import { percentages } from '../../overview/utils/overviewPeriods';
import { barsSvg, headlineSvg, monthlySvg, pieSvg } from './chartSvg';
import { delayKey, typeColours, type BarRow, type ReportCharts } from './reportCharts';
import { reportPanels } from './reportPanels';

// The Reports page as a PDF or Excel file: each chart as a picture, with its numbers in a table.

function pieTable(slices: PieSlice[], what: string): Pick<PdfSection, 'head' | 'rows'> {
  const shares = percentages(slices.map((slice) => slice.value));
  return { head: ['Status', what, 'Share'], rows: slices.map((slice, index) => [slice.label, slice.value, `${shares[index]}%`]) };
}

function barTable(rows: BarRow[], first: string, what: string): Pick<PdfSection, 'head' | 'rows'> {
  return { head: [first, what], rows: rows.length ? rows.map((row) => [row.label, row.value]) : [['None recorded', 0]] };
}

export interface ReportFileDetails {
  today: string;
  // Who made it, when known.
  madeBy?: string;
  // The filters, in words: "Trans Nzoia · Maternal · This year".
  filters: string;
}

export function reportFile(reports: Reports, charts: ReportCharts, details: ReportFileDetails, extension: 'xlsx' | 'pdf'): PdfReport {
  const { totals, rings, monthly } = charts;
  const panels = reportPanels(reports);
  const panel = (title: string) => panels.find((item) => item.title === title);

  const sections: PdfSection[] = [
    {
      title: 'Summary',
      head: ['Figure', 'Value'],
      rows: [
        ['All cases', totals.all],
        ['Maternal deaths', totals.maternal],
        ['Perinatal deaths', totals.perinatal],
        ['Near misses', totals.nearMiss],
        ...rings.map((ring) => [ring.label, `${ring.detail}${ring.percent === null ? '' : ` (${Math.round(ring.percent)}%)`}`]),
      ],
      chart: headlineSvg(totals, rings, typeColours),
    },
    {
      title: 'Cases by month',
      head: ['Month', 'All cases', 'Maternal', 'Perinatal', 'Near miss'],
      rows: monthly.months.map((month, index) => [
        month,
        monthly.series.reduce((sum, series) => sum + series.values[index], 0),
        ...monthly.series.map((series) => series.values[index]),
      ]),
      note: 'The last 12 months, by the date each case was notified.',
      chart: monthlySvg(monthly, typeColours),
    },
    { title: 'Cases by status', ...pieTable(charts.caseStatus, 'Cases'), chart: pieSvg(charts.caseStatus) },
    {
      title: 'Top contributing factors',
      head: ['Factor', 'Delay', 'Cases'],
      rows: charts.factors.length ? charts.factors.map((row) => [row.label, row.group ?? '', row.value]) : [['None recorded', '', 0]],
      note: 'Number of cases with each factor.',
      chart: barsSvg(charts.factors, 560, delayKey),
    },
    {
      title: 'Maternal causes of death',
      ...barTable(charts.maternalCauses, 'Cause', 'Cases'),
      note: 'Final cause, set at the review.',
      chart: barsSvg(charts.maternalCauses),
    },
    {
      title: 'Perinatal causes of death',
      ...barTable(charts.perinatalCauses, 'Cause', 'Cases'),
      note: 'Final cause, set at the review.',
      chart: barsSvg(charts.perinatalCauses),
    },
    { title: 'Recommendations by status', ...pieTable(charts.recommendationStatus, 'Recommendations'), chart: pieSvg(charts.recommendationStatus) },
    { title: 'Close-out', ...pieTable(charts.closeOut, 'Recommendations'), chart: pieSvg(charts.closeOut) },
    { title: 'Recommendations by classification', ...barTable(charts.classification, 'Classification', 'Recommendations'), chart: barsSvg(charts.classification) },
    { title: 'Recommendations by level of implementation', ...barTable(charts.level, 'Level', 'Recommendations'), chart: barsSvg(charts.level) },
    { title: 'Escalations by reason', ...barTable(charts.escalationReason, 'Reason', 'Escalations'), chart: barsSvg(charts.escalationReason) },
    { title: 'Escalations by status', ...barTable(charts.escalationStatus, 'Status', 'Escalations'), chart: barsSvg(charts.escalationStatus) },
  ];

  // The timing figures have no chart: they are shown as they are.
  for (const title of ['Case reviews', 'Recommendation performance']) {
    const found = panel(title);
    if (found) sections.push({ title, head: ['Figure', 'Value'], rows: found.rows.map((row) => [row.label, row.value]) });
  }

  return {
    fileName: `mpdsr-report-${details.today}.${extension}`,
    title: 'MPDSR report',
    details: [`Made ${details.today}${details.madeBy ? ` by ${details.madeBy}` : ''}`, details.filters, 'Figures come from the server and are limited to your access level.'],
    sections,
  };
}
