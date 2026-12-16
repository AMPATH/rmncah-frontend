import type { PdfReport } from './downloadPdf';
import { pictureToPng } from './chartSvg';

const BLUE = 'FF0F62FE';
const GREY = 'FF525252';

export async function downloadExcel(report: PdfReport) {
  const { Workbook } = await import('exceljs');
  const workbook = new Workbook();
  // Printed landscape, one page wide, so each table and its chart print side by side.
  const sheet = workbook.addWorksheet('Report', {
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  sheet.addRow([report.title]).font = { bold: true, size: 14 };
  for (const line of report.details) {
    sheet.addRow([line]).font = { color: { argb: GREY }, size: 9 };
  }

  // Each chart sits to the right of its table, starting one column past the widest table.
  const widest = Math.max(2, ...report.sections.map((section) => section.head.length));
  const pictures = await Promise.all(report.sections.map((section) => (section.chart ? pictureToPng(section.chart) : Promise.resolve(''))));
  const ROW_PX = 20;

  for (const [index, section] of report.sections.entries()) {
    sheet.addRow([]);
    const titleRow = sheet.addRow([section.title]);
    titleRow.font = { bold: true, size: 11 };
    let chartRows = 0;
    if (section.chart) {
      const width = Math.min(640, section.chart.width * 0.75);
      const height = (section.chart.height * width) / section.chart.width;
      const image = workbook.addImage({ base64: pictures[index], extension: 'png' });
      // A section with no table puts its chart under the title instead.
      const col = section.head.length === 0 ? 0 : widest + 1;
      sheet.addImage(image, { tl: { col, row: titleRow.number }, ext: { width, height } });
      chartRows = Math.ceil(height / ROW_PX) + 1;
    }
    const firstRow = titleRow.number;
    if (section.head.length === 0) {
      for (let row = 0; row < chartRows; row += 1) sheet.addRow([]);
      continue;
    }

    const head = sheet.addRow(section.head);
    head.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE } };
    });

    for (const row of section.rows) {
      const added = sheet.addRow(row);
      added.eachCell((cell, column) => {
        if (column > 1) cell.alignment = { horizontal: 'right' };
      });
    }

    if (section.note) {
      sheet.addRow([section.note]).font = { italic: true, color: { argb: GREY }, size: 9 };
    }
    // Leave room for the chart beside the table before the next section starts.
    while (sheet.rowCount < firstRow + chartRows) sheet.addRow([]);
  }

  sheet.getColumn(1).width = 36;
  for (let column = 2; column <= widest; column += 1) {
    sheet.getColumn(column).width = 18;
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = report.fileName;
  link.click();
  URL.revokeObjectURL(link.href);
}