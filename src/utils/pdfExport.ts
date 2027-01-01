import { jsPDF } from 'jspdf';
import { Wedding, WeddingLabel } from '../types/wedding';
import { getWeddingParasha } from './excelExport';
import { approximateHebrewDate, formatGregorianDateHe } from './hebrewDate';
import { formatWeddingCycle } from './weddingExport';

interface WeddingPdfRow {
  cells: string[];
  lines: string[][];
  height: number;
}

const PAGE_WIDTH = 720;
const PAGE_HEIGHT = 1060;
const TABLE_X = 16;
const TABLE_Y = 176;
const TABLE_WIDTH = PAGE_WIDTH - TABLE_X * 2;
const PAGE_BOTTOM_MARGIN = 60;
const HEADER_HEIGHT = 28;
const ROW_LINE_HEIGHT = 14;
const CELL_PADDING = 4;
const COLUMN_RATIOS = [0.08, 0.13, 0.4, 0.17, 0.22];
const HEADERS = ['פרשה', 'תאריך', 'חתן', 'מחזור', 'אולם'];
const LOGO_SIZE = 112;
const LOGO_TOP = 18;
const HEADER_TITLE_Y = 151;
const PDF_FONT_FAMILY = '"Frank Ruhl Libre", "David Libre", serif';
const FOOTER_LINES = [
  'הורד מלוח חתונות ושמחות ישיבת רנה של תורה - כרמיאל',
  'לכניסה לאתר חפשו בגוגל "חתונות רנה של תורה"',
];

function wrapText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [''];

  const lines: string[] = [];
  let line = '';

  words.forEach((word) => {
    const candidate = line ? `${line} ${word}` : word;
    if (context.measureText(candidate).width <= maxWidth) {
      line = candidate;
      return;
    }

    if (line) {
      lines.push(line);
      line = '';
    }

    if (context.measureText(word).width <= maxWidth) {
      line = word;
      return;
    }

    let fragment = '';
    Array.from(word).forEach((character) => {
      const nextFragment = fragment + character;
      if (fragment && context.measureText(nextFragment).width > maxWidth) {
        lines.push(fragment);
        fragment = character;
      } else {
        fragment = nextFragment;
      }
    });
    line = fragment;
  });

  if (line) lines.push(line);
  return lines;
}

function getColumnWidths(): number[] {
  return COLUMN_RATIOS.map((ratio) => TABLE_WIDTH * ratio);
}

function prepareRows(weddings: Wedding[], labels: WeddingLabel[]): WeddingPdfRow[] {
  const measureCanvas = document.createElement('canvas');
  const context = measureCanvas.getContext('2d');
  if (!context) throw new Error('Unable to prepare PDF text layout');

  context.font = `11px ${PDF_FONT_FAMILY}`;
  const columnWidths = getColumnWidths();

  return [...weddings]
    .sort((first, second) => first.dateGregorian.localeCompare(second.dateGregorian))
    .map((wedding) => {
      const cells = [
        getWeddingParasha(wedding.dateGregorian),
        [wedding.dayOfWeekHebrew, wedding.dateHebrew].filter(Boolean).join(', '),
        [wedding.groomTitle, wedding.groomName].filter(Boolean).join(' '),
        formatWeddingCycle(wedding, labels),
        wedding.hallName || '',
      ];
      const lines = cells.map((value, index) =>
        wrapText(context, value, columnWidths[index] - CELL_PADDING * 2)
      );
      const lineCount = Math.max(1, ...lines.map((cellLines) => cellLines.length));

      return {
        cells,
        lines,
        height: Math.max(34, lineCount * ROW_LINE_HEIGHT + CELL_PADDING * 2),
      };
    });
}

function splitRowsIntoPages(rows: WeddingPdfRow[]): WeddingPdfRow[][] {
  const pages: WeddingPdfRow[][] = [];
  let page: WeddingPdfRow[] = [];
  let usedHeight = HEADER_HEIGHT;
  const maxTableHeight = PAGE_HEIGHT - TABLE_Y - PAGE_BOTTOM_MARGIN;

  rows.forEach((row) => {
    if (page.length && usedHeight + row.height > maxTableHeight) {
      pages.push(page);
      page = [];
      usedHeight = HEADER_HEIGHT;
    }
    page.push(row);
    usedHeight += row.height;
  });

  if (page.length) pages.push(page);
  return pages.length ? pages : [[]];
}

function drawCell(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  lines: string[],
  font: string
): void {
  context.strokeStyle = '#888888';
  context.lineWidth = 1;
  context.strokeRect(x, y, width, height);
  context.font = font;
  context.fillStyle = '#111111';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.direction = 'rtl';

  const lineHeight = font.startsWith('bold') ? 18 : ROW_LINE_HEIGHT;
  const firstLineY = y + height / 2 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    context.fillText(line, x + width / 2, firstLineY + index * lineHeight);
  });
}

function renderPage(rows: WeddingPdfRow[], logo: HTMLImageElement, title: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = PAGE_WIDTH * scale;
  canvas.height = PAGE_HEIGHT * scale;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to render PDF page');
  context.scale(scale, scale);
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  context.drawImage(logo, (PAGE_WIDTH - LOGO_SIZE) / 2, LOGO_TOP, LOGO_SIZE, LOGO_SIZE);
  context.font = `bold 20px ${PDF_FONT_FAMILY}`;
  context.fillStyle = '#2b1a08';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.direction = 'rtl';
  context.fillText(title, PAGE_WIDTH / 2, HEADER_TITLE_Y);

  const columnWidths = getColumnWidths();
  const columnLefts: number[] = [];
  let right = TABLE_X + TABLE_WIDTH;
  columnWidths.forEach((width) => {
    columnLefts.push(right - width);
    right -= width;
  });

  let headerLeft = TABLE_X;
  columnWidths.slice().reverse().forEach((width, reverseIndex) => {
    const headerIndex = HEADERS.length - 1 - reverseIndex;
    drawCell(
      context,
      headerLeft,
      TABLE_Y,
      width,
      HEADER_HEIGHT,
      [HEADERS[headerIndex]],
      `bold 14px ${PDF_FONT_FAMILY}`
    );
    headerLeft += width;
  });

  if (!rows.length) {
    drawCell(
      context,
      TABLE_X,
      TABLE_Y + HEADER_HEIGHT,
      TABLE_WIDTH,
      42,
      ['אין חתונות קרובות'],
      `11px ${PDF_FONT_FAMILY}`
    );
    return canvas;
  }

  let rowIndex = 0;
  let y = TABLE_Y + HEADER_HEIGHT;
  while (rowIndex < rows.length) {
    let runEnd = rowIndex + 1;
    while (
      runEnd < rows.length
      && rows[runEnd].cells[0] === rows[rowIndex].cells[0]
    ) {
      runEnd += 1;
    }

    const parashaHeight = rows
      .slice(rowIndex, runEnd)
      .reduce((height, row) => height + row.height, 0);
    const parashaLines = wrapText(
      context,
      rows[rowIndex].cells[0],
      columnWidths[0] - CELL_PADDING * 2
    );
    drawCell(context, columnLefts[0], y, columnWidths[0], parashaHeight, parashaLines, `11px ${PDF_FONT_FAMILY}`);

    for (let index = rowIndex; index < runEnd; index += 1) {
      const row = rows[index];
      for (let cellIndex = 1; cellIndex < row.cells.length; cellIndex += 1) {
        drawCell(
          context,
          columnLefts[cellIndex],
          y,
          columnWidths[cellIndex],
          row.height,
          row.lines[cellIndex],
          `11px ${PDF_FONT_FAMILY}`
        );
      }
      y += row.height;
    }
    rowIndex = runEnd;
  }

  context.strokeStyle = '#b08a45';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(TABLE_X, PAGE_HEIGHT - 52);
  context.lineTo(TABLE_X + TABLE_WIDTH, PAGE_HEIGHT - 52);
  context.stroke();
  context.font = `11px ${PDF_FONT_FAMILY}`;
  context.fillStyle = '#59421d';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.direction = 'rtl';
  FOOTER_LINES.forEach((line, index) => {
    context.fillText(line, PAGE_WIDTH / 2, PAGE_HEIGHT - 35 + index * 16);
  });

  return canvas;
}

export async function exportWeddingsToPdf(
  weddings: Wedding[],
  labels: WeddingLabel[] = []
): Promise<void> {
  await Promise.all([
    document.fonts.load(`11px ${PDF_FONT_FAMILY}`),
    document.fonts.load(`bold 20px ${PDF_FONT_FAMILY}`),
  ]);
  const rows = prepareRows(weddings, labels);
  const pages = splitRowsIntoPages(rows);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const title = `חתונות מעודכן לתאריך ${approximateHebrewDate(today)} (${formatGregorianDateHe(today)})`;
  const logo = new Image();
  logo.src = '/assets/celebrations-logo.png';
  await logo.decode();

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 10;

  pages.forEach((pageRows, index) => {
    const canvas = renderPage(pageRows, logo, title);
    const ratio = Math.min(
      (pageWidth - margin * 2) / canvas.width,
      (pageHeight - margin * 2) / canvas.height
    );
    const imageWidth = canvas.width * ratio;
    const imageHeight = canvas.height * ratio;
    const x = (pageWidth - imageWidth) / 2;
    const y = (pageHeight - imageHeight) / 2;

    if (index > 0) pdf.addPage('a4', 'portrait');
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', x, y, imageWidth, imageHeight, undefined, 'FAST');
  });

  pdf.save(`חתונות_קרובות_${today}.pdf`);
}
