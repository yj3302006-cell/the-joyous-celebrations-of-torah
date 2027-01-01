import { getSedra, HDate, Locale } from '@hebcal/core';
import { strToU8, zipSync } from 'fflate';
import { Wedding, WeddingLabel } from '../types/wedding';
import { formatWeddingCycle } from './weddingExport';

export function getWeddingParasha(dateGregorian: string): string {
  const [year, month, day] = dateGregorian.split('-').map(Number);
  const hebrewDate = new HDate(new Date(year, month - 1, day, 12));
  const { parsha } = getSedra(hebrewDate.getFullYear(), true).lookup(hebrewDate);
  return parsha.map((name) => Locale.gettext(name, 'he-x-NoNikud')).join('־');
}

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getColumnLetter(index: number): string {
  let columnNumber = index + 1;
  let columnName = '';
  while (columnNumber > 0) {
    const remainder = (columnNumber - 1) % 26;
    columnName = String.fromCharCode(65 + remainder) + columnName;
    columnNumber = Math.floor((columnNumber - 1) / 26);
  }
  return columnName;
}

export function exportWeddingsToExcel(weddings: Wedding[], labels: WeddingLabel[] = []): void {
  const headers = [
    'פרשה',
    'תאריך',
    'חתן',
    'מחזור',
    'אולם',
  ];

  const rows = [...weddings]
    .sort((first, second) => first.dateGregorian.localeCompare(second.dateGregorian))
    .map((w) => [
      getWeddingParasha(w.dateGregorian),
      [w.dayOfWeekHebrew, w.dateHebrew].filter(Boolean).join(', '),
      [w.groomTitle, w.groomName].filter(Boolean).join(' '),
      formatWeddingCycle(w, labels),
      w.hallName || '',
    ]);

  const parashaMerges: Array<{ startRow: number; endRow: number }> = [];
  const parashaCellStyles = new Map<number, number>();
  for (let start = 0; start < rows.length;) {
    let end = start;
    while (end + 1 < rows.length && rows[end + 1][0] === rows[start][0]) end += 1;
    if (end > start) {
      parashaMerges.push({ startRow: start + 2, endRow: end + 2 });
      parashaCellStyles.set(start, 3);
      for (let rowIndex = start + 1; rowIndex < end; rowIndex += 1) {
        parashaCellStyles.set(rowIndex, 4);
      }
      parashaCellStyles.set(end, 5);
    }
    start = end + 1;
  }

  const columnWidths = headers.map((header, columnIndex) => {
    const longestValue = rows.reduce(
      (longest, row) => Math.max(longest, Array.from(row[columnIndex]).length),
      Array.from(header).length,
    );
    return Math.min(255, Math.max(10, longestValue + 2));
  });

  const worksheetRows = [headers, ...rows]
    .map((row, rowIndex) => {
      const cells = row
        .map((value, columnIndex) => (
          (() => {
            const dataRowIndex = rowIndex - 1;
            const isMergedParashaCell = rowIndex > 0 && columnIndex === 0
              && parashaCellStyles.has(dataRowIndex);
            const styleIndex = rowIndex === 0
              ? 2
              : columnIndex === 0 && isMergedParashaCell
                ? parashaCellStyles.get(dataRowIndex) ?? 1
                : 1;
            const cellValue = rowIndex > 0 && columnIndex === 0
              && isMergedParashaCell && styleIndex !== 3
                ? ''
                : value;
            const inlineString = cellValue
              ? `<is><t xml:space="preserve">${escapeXml(cellValue)}</t></is>`
              : '';
            return `<c r="${getColumnLetter(columnIndex)}${rowIndex + 1}" s="${styleIndex}" t="inlineStr">${inlineString}</c>`;
          })()
        ))
        .join('');
      return `<row r="${rowIndex + 1}" ht="${rowIndex === 0 ? 22 : 19}" customHeight="1">${cells}</row>`;
    })
    .join('');
  const mergeCells = parashaMerges.length
    ? `<mergeCells count="${parashaMerges.length}">${parashaMerges.map(({ startRow, endRow }) => `<mergeCell ref="A${startRow}:A${endRow}"/>`).join('')}</mergeCells>`
    : '';

  const worksheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:E${Math.max(1, rows.length + 1)}"/>
  <sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="19"/>
  <cols>${columnWidths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('')}</cols>
  <sheetData>${worksheetRows}</sheetData>
  ${mergeCells}
</worksheet>`;

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Arial"/></font>
    <font><b/><sz val="11"/><name val="Arial"/></font>
  </fonts>
  <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
  <borders count="5">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FF808080"/></left>
      <right style="thin"><color rgb="FF808080"/></right>
      <top style="thin"><color rgb="FF808080"/></top>
      <bottom style="thin"><color rgb="FF808080"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF808080"/></left>
      <right style="thin"><color rgb="FF808080"/></right>
      <top style="thin"><color rgb="FF808080"/></top>
      <bottom/>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF808080"/></left>
      <right style="thin"><color rgb="FF808080"/></right>
      <top/>
      <bottom/>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF808080"/></left>
      <right style="thin"><color rgb="FF808080"/></right>
      <top/>
      <bottom style="thin"><color rgb="FF808080"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="2" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="3" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="4" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  const workbookFiles: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <bookViews><workbookView/></bookViews>
  <sheets><sheet name="חתונות" sheetId="1" r:id="rId1"/></sheets>
</workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    'xl/worksheets/sheet1.xml': strToU8(worksheet),
    'xl/styles.xml': strToU8(styles),
  };
  const blob = new Blob([zipSync(workbookFiles)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const filename = `חתונות_רנה_של_תורה_${dateStr}.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
