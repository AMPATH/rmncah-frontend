import { pictureToPng, type ChartPicture } from './chartSvg';

export interface PdfSection {
  title: string;
  // An empty head means the section has no table, only its chart.
  head: string[];
  rows: (string | number)[][];
  note?: string;
  // Drawn above the table, as a picture.
  chart?: ChartPicture;
}

export interface PdfReport {
  fileName: string;
  title: string;
  details: string[];
  sections: PdfSection[];
}

const MARGIN = 40;
const BLUE: [number, number, number] = [15, 98, 254];

export async function downloadPdf(report: PdfReport) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const endOfLastTable = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(report.title, MARGIN, MARGIN + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(82, 82, 82);
  report.details.forEach((line, index) =>
    doc.text(line, MARGIN, MARGIN + 28 + index * 12, { maxWidth: pageWidth - 2 * MARGIN })
  );
  doc.setTextColor(22, 22, 22);

  const contentWidth = pageWidth - 2 * MARGIN;
  // Every chart is turned into a picture first, all at once.
  const pictures = await Promise.all(report.sections.map((section) => (section.chart ? pictureToPng(section.chart) : Promise.resolve(''))));

  let y = MARGIN + 28 + report.details.length * 12 + 16;
  for (const [index, section] of report.sections.entries()) {
    const chart = section.chart;
    // A chart is shown no wider than the page, and never stretched past its own size.
    const chartWidth = chart ? Math.min(contentWidth, chart.width * 0.75) : 0;
    const chartHeight = chart ? (chart.height * chartWidth) / chart.width : 0;
    // The title, chart and a short table stay together on one page when they fit on one.
    const shortTable = section.head.length > 0 && section.rows.length <= 15 ? (section.rows.length + 1) * 19 + 30 : 0;
    const together = 24 + chartHeight + shortTable;
    const fitsOnAPage = together < pageHeight - 2 * MARGIN - 40;
    if (y + (fitsOnAPage ? together : 24 + chartHeight) > pageHeight - 50 || y > pageHeight - 120) {
      doc.addPage();
      y = MARGIN;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(section.title, MARGIN, y);
    if (chart) {
      doc.addImage(pictures[index], 'PNG', MARGIN, y + 8, chartWidth, chartHeight, undefined, 'FAST');
      y += chartHeight + 10;
    }
    if (section.head.length === 0) {
      y += 18;
      continue;
    }
    // A short table moves to the next page whole rather than splitting.
    const tableHeight = (section.rows.length + 1) * 19;
    if (section.rows.length <= 15 && y + 6 + tableHeight > pageHeight - 50) {
      doc.addPage();
      y = MARGIN;
    }
    autoTable(doc, {
      startY: y + 6,
      head: [section.head],
      body: section.rows,
      margin: { left: MARGIN, right: MARGIN },
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 4 },
      headStyles: { fillColor: BLUE, textColor: 255 },
      didParseCell: (cell) => {
        if (cell.column.index > 0) cell.cell.styles.halign = 'right';
      },
    });
    y = endOfLastTable() + 14;
    if (section.note) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(82, 82, 82);
      doc.text(section.note, MARGIN, y, { maxWidth: pageWidth - 2 * MARGIN });
      doc.setTextColor(22, 22, 22);
      y += 22;
    } else {
      y += 8;
    }
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(82, 82, 82);
    doc.text(`${report.title} - page ${page} of ${pages}`, MARGIN, pageHeight - 20);
  }

  doc.save(report.fileName);
}
