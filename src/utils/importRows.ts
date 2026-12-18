import { unzipSync } from 'fflate';

export const normalizeImportHeader = (header: string) => header.toLowerCase().replace(/[^a-z0-9]/g, '');

export const parseImportDate = (value: string): string => {
  const raw = value.trim();
  if (!raw) return '';
  const serial = Number(raw);
  if (Number.isFinite(serial) && serial >= 20000 && serial <= 100000) {
    return new Date(Date.UTC(1899, 11, 30) + Math.round(serial * 86400000)).toISOString().slice(0, 10);
  }
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
};

export const parseCsvRows = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (char === '"' && quoted && input[i + 1] === '"') { value += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { row.push(value.trim()); value = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && input[i + 1] === '\n') i += 1;
      row.push(value.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = []; value = '';
    } else value += char;
  }
  row.push(value.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
};

export const parseXlsxRows = (buffer: ArrayBuffer): string[][] => {
  const files = unzipSync(new Uint8Array(buffer));
  const readXml = (path: string) => files[path] ? new TextDecoder().decode(files[path]) : null;
  const parseXml = (content: string) => {
    const xml = new DOMParser().parseFromString(content, 'application/xml');
    if (xml.querySelector('parsererror')) throw new Error('Invalid Excel workbook XML');
    return xml;
  };
  const sharedText = readXml('xl/sharedStrings.xml');
  const shared = sharedText ? Array.from(parseXml(sharedText).querySelectorAll('sst > si')).map((item) => item.textContent || '') : [];
  const columnIndex = (ref: string) => [...ref.replace(/[0-9]/g, '').toUpperCase()].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1;
  const readSheet = (path: string) => {
    const text = readXml(path);
    if (!text) return null;
    return Array.from(parseXml(text).querySelectorAll('sheetData > row')).map((row) => {
      const cells: string[] = [];
      Array.from(row.children).forEach((cell) => {
        const index = columnIndex(cell.getAttribute('r') || 'A1');
        const raw = cell.querySelector('v')?.textContent || '';
        cells[index] = cell.getAttribute('t') === 's' ? shared[Number(raw)] || '' : cell.getAttribute('t') === 'inlineStr' ? cell.querySelector('is')?.textContent || '' : raw;
      });
      return cells;
    });
  };
  const workbookText = readXml('xl/workbook.xml');
  const relText = readXml('xl/_rels/workbook.xml.rels');
  if (workbookText && relText) {
    const workbook = parseXml(workbookText);
    const rels = Array.from(parseXml(relText).querySelectorAll('Relationship'));
    const targets = Array.from(workbook.querySelectorAll('sheets > sheet')).map((sheet) => {
      const rid = sheet.getAttribute('r:id') || sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      const target = rels.find((rel) => rel.getAttribute('Id') === rid)?.getAttribute('Target');
      if (!target) return null;
      const parts: string[] = [];
      (target.startsWith('/') ? target.slice(1) : `xl/${target}`).split('/').forEach((part) => { if (part === '..') parts.pop(); else if (part && part !== '.') parts.push(part); });
      return readSheet(parts.join('/'));
    }).filter((rows): rows is string[][] => Boolean(rows));
    if (targets[0]) return targets[0];
  }
  const sheetPath = Object.keys(files).find((path) => /^xl\/worksheets\/sheet\d+\.xml$/.test(path));
  const rows = sheetPath ? readSheet(sheetPath) : null;
  if (!rows) throw new Error('The Excel workbook does not contain a readable worksheet');
  return rows;
};

export const readImportFile = async (file: File) => file.name.toLowerCase().endsWith('.xlsx')
  ? parseXlsxRows(await file.arrayBuffer())
  : parseCsvRows(await file.text());

