import JSZip from 'jszip';

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[character] ?? character);
}

function columnName(index: number): string {
  let name = '';
  let current = index + 1;
  while (current > 0) {
    const remainder = (current - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    current = Math.floor((current - 1) / 26);
  }
  return name;
}

function worksheetXml(rows: string[][], withAttendanceValidation = false): string {
  const body = rows.map((row, rowIndex) => {
    const cells = row.map((value, columnIndex) => {
      const ref = `${columnName(columnIndex)}${rowIndex + 1}`;
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    }).join('');
    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join('');
  const lastRow = Math.max(1, rows.length);
  const lastColumn = columnName(Math.max(0, ...rows.map((row) => row.length - 1)));
  const freezePane = '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
  const filter = withAttendanceValidation ? `<autoFilter ref="A1:E${lastRow}"/>` : '';
  const validation = withAttendanceValidation && lastRow > 1
    ? `<dataValidations count="1"><dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="E2:E${lastRow}"><formula1>"PRESENT,ABSENT,LATE,EXCUSED"</formula1></dataValidation></dataValidations>`
    : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${freezePane}<sheetFormatPr defaultRowHeight="18"/><dimension ref="A1:${lastColumn}${lastRow}"/><sheetData>${body}</sheetData>${filter}${validation}</worksheet>`;
}

export async function createAttendanceWorkbook(input: {
  referenceCode: string;
  attendanceSessionId: string;
  templateId: string;
  templateVersion: number;
  schemaVersion: string;
  generatedAt: string;
  roster: Array<{ studentNumber: string; name: string }>;
}): Promise<Buffer> {
  const attendanceRows = [
    ['sheet_reference', 'attendance_session_id', 'student_id', 'student_name', 'status'],
    ...input.roster.map((student) => [
      input.referenceCode,
      input.attendanceSessionId,
      student.studentNumber,
      student.name,
      '',
    ]),
  ];
  const readMeRows = [
    ['Field', 'Value'],
    ['Sheet reference', input.referenceCode],
    ['Attendance session ID', input.attendanceSessionId],
    ['Template ID', input.templateId],
    ['Template version', String(input.templateVersion)],
    ['Schema version', input.schemaVersion],
    ['Generated at', input.generatedAt],
    ['Instructions', 'Do not change student IDs or session metadata. Enter one status value per row. Blank means unmarked.'],
    ['Allowed statuses', 'PRESENT, ABSENT, LATE, EXCUSED'],
  ];

  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  zip.file('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Attendance" sheetId="1" r:id="rId1"/><sheet name="Read Me" sheetId="2" r:id="rId2"/></sheets></workbook>');
  zip.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>');
  zip.file('xl/worksheets/sheet1.xml', worksheetXml(attendanceRows, true));
  zip.file('xl/worksheets/sheet2.xml', worksheetXml(readMeRows));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
