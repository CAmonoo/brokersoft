import fs from 'node:fs/promises';
import path from 'node:path';
import { FileBlob, SpreadsheetFile, Workbook } from '@oai/artifact-tool';

const outputDirectory = process.env.IMPORT_TEMPLATES_DIR || new URL('../public/templates/', import.meta.url).pathname;
await fs.mkdir(outputDirectory, { recursive: true });

const templates = [
  ['clients-import-template.xlsx', 'Clients', ['Company Name', 'Primary Contact', 'Email', 'Phone', 'Client Type', 'Industry', 'Status', 'Address', 'Location', 'Notes'], [
    ['Company Name', 'Required. Enter the client or business name.', 'Example Trading Ltd.'],
    ['Primary Contact', 'Enter the main contact person’s full name.', 'Jane Doe'],
    ['Email', 'Enter a valid email address. Duplicate email addresses are skipped.', 'jane@example.com'],
    ['Phone', 'Enter a phone number, including country code if available.', '+233 24 123 4567'],
    ['Client Type', 'Enter Individual or Corporate. If blank, Corporate is used.', 'Corporate'],
    ['Industry', 'Enter the client’s industry. If blank, Commercial Business is used.', 'Retail'],
    ['Status', 'Use Active, Inactive, Suspended, Onboarding, or Pending Review. Leads and prospects are skipped.', 'Active'],
    ['Address', 'Enter the street or postal address.', '12 Oxford Street'],
    ['Location', 'Enter the city or area.', 'Osu, Accra'],
    ['Notes', 'Enter any additional notes.', 'Renewal contact prefers email'],
  ]],
  ['policies-import-template.xlsx', 'Policies', ['Policy Number', 'Client Name', 'Risk Type', 'Insurance Company', 'Effective Date', 'Expiration Date', 'Annual Premium', 'Coverage Limit', 'Status', 'Paid Amount', 'Currency'], [
    ['Policy Number', 'Required. Must be unique and not already in the system.', 'POL-2026-001'],
    ['Client Name', 'Required. Must match an existing client’s name or client ID.', 'Example Trading Ltd.'],
    ['Risk Type', 'Required. Enter the policy risk type/category.', 'Motor'],
    ['Insurance Company', 'Required. Enter the insurer name.', 'Example Insurance Co.'],
    ['Effective Date', 'Required. Enter as YYYY-MM-DD.', '2026-01-01'],
    ['Expiration Date', 'Required. Enter as YYYY-MM-DD.', '2026-12-31'],
    ['Annual Premium', 'Required. Enter a non-negative number without a currency symbol.', '2500.00'],
    ['Coverage Limit', 'Enter the coverage amount, if known.', '100000.00'],
    ['Status', 'Optional. Use Active, Expiring Soon, In Renewal, Expired, or Lapsed. Otherwise status is inferred from dates.', 'Active'],
    ['Paid Amount', 'Optional. Enter the amount already paid; it is capped at the annual premium.', '500.00'],
    ['Currency', 'Enter a supported currency code. Defaults to GHS when blank.', 'GHS'],
  ]],
  ['claims-import-template.xlsx', 'Claims', ['Claim Number', 'Policy Number', 'Title', 'Loss Date', 'Filed Date', 'Claimed Amount', 'Loss Description', 'Location', 'Status', 'Claimant Contact', 'Adjuster Name'], [
    ['Claim Number', 'Required. Must be unique and not already in the system.', 'CLM-2026-001'],
    ['Policy Number', 'Required. Must match an existing policy number.', 'POL-2026-001'],
    ['Title', 'Required. Enter a short incident title. Claim Number is used if blank.', 'Vehicle collision'],
    ['Loss Date', 'Required. Enter as YYYY-MM-DD.', '2026-03-15'],
    ['Filed Date', 'Optional. Enter as YYYY-MM-DD. Defaults to today when blank.', '2026-03-18'],
    ['Claimed Amount', 'Required. Enter a non-negative number without a currency symbol.', '12500.00'],
    ['Loss Description', 'Describe the loss and relevant circumstances.', 'Damage to the rear of the vehicle'],
    ['Location', 'Enter where the loss occurred.', 'Tema, Ghana'],
    ['Status', 'Optional. Enter the claim workflow status; defaults to Notification.', 'Notification'],
    ['Claimant Contact', 'Enter the claimant’s phone or email details.', '024 123 4567'],
    ['Adjuster Name', 'Enter the assigned adjuster’s name.', 'Alex Mensah'],
  ]],
];

for (const [filename, sheetName, headers, fieldGuides] of templates) {
  const workbook = Workbook.create({ defaultFont: 'Aptos' });
  const sheet = workbook.worksheets.add(sheetName);
  const headerRange = sheet.getRangeByIndexes(0, 0, 1, headers.length);
  headerRange.values = [headers];
  headerRange.format = {
    fill: '#0F766E',
    font: { name: 'Aptos', size: 11, bold: true, color: '#FFFFFF' },
    wrapText: true,
  };
  sheet.showGridlines = true;
  sheet.freezePanes.freezeRows(1);
  sheet.getRangeByIndexes(0, 0, 100, headers.length).format.columnWidth = 18;
  headers.forEach((header, columnIndex) => {
    const cells = sheet.getRangeByIndexes(1, columnIndex, 100, 1);
    if (/date/i.test(header)) cells.format.numberFormat = 'yyyy-mm-dd';
    if (/amount|premium/i.test(header)) cells.format.numberFormat = '#,##0.00';
  });

  // Keep the import data sheet first because the app reads the first worksheet.
  const guide = workbook.worksheets.add('Read Me');
  guide.getRangeByIndexes(0, 0, 1, 1).values = [[`${sheetName} Import Template Guide`]];
  guide.getRangeByIndexes(0, 0, 1, 3).format = {
    fill: '#0F766E',
    font: { name: 'Aptos', size: 16, bold: true, color: '#FFFFFF' },
  };
  guide.getRangeByIndexes(1, 0, 4, 1).values = [
    ['How to use this template'],
    ['Enter one record per row on the first worksheet. Keep the column headers unchanged and do not add a title row above them.'],
    ['Dates must use YYYY-MM-DD. Enter amounts as numbers without currency symbols or thousands separators.'],
    ['Required fields are marked below. Rows that are incomplete, linked to missing records, or duplicated may be skipped during import.'],
  ];
  guide.getRangeByIndexes(1, 0, 1, 3).format = {
    fill: '#E6F6EF',
    font: { name: 'Aptos', size: 11, bold: true, color: '#075B4F' },
  };
  guide.getRangeByIndexes(2, 0, 3, 3).format = {
    font: { name: 'Aptos', size: 10, color: '#334155' },
    wrapText: true,
  };
  guide.getRangeByIndexes(6, 0, 1, 3).values = [['Column', 'How to enter the data', 'Example']];
  guide.getRangeByIndexes(6, 0, 1, 3).format = {
    fill: '#0F766E',
    font: { name: 'Aptos', size: 10, bold: true, color: '#FFFFFF' },
    wrapText: true,
  };
  guide.getRangeByIndexes(7, 0, fieldGuides.length, 3).values = fieldGuides;
  guide.getRangeByIndexes(7, 0, fieldGuides.length, 3).format = {
    font: { name: 'Aptos', size: 10, color: '#334155' },
    wrapText: true,
  };
  guide.showGridlines = false;
  guide.getRangeByIndexes(0, 0, 1, 1).format.rowHeight = 30;
  guide.getRangeByIndexes(0, 0, 12, 1).format.columnWidth = 24;
  guide.getRangeByIndexes(0, 1, 12, 1).format.columnWidth = 92;
  guide.getRangeByIndexes(0, 2, 12, 1).format.columnWidth = 30;
  guide.freezePanes.freezeRows(7);

  const output = await SpreadsheetFile.exportXlsx(workbook);
  const outputPath = path.join(outputDirectory, filename);
  await output.save(outputPath);
  const reopened = await SpreadsheetFile.importXlsx(await FileBlob.load(outputPath));
  const savedHeaders = reopened.worksheets.getItem(sheetName).getRangeByIndexes(0, 0, 1, headers.length).values[0];
  if (savedHeaders.join('|') !== headers.join('|')) throw new Error(`Template verification failed: ${filename}`);
  const savedGuideHeaders = reopened.worksheets.getItem('Read Me').getRangeByIndexes(6, 0, 1, 3).values[0];
  if (savedGuideHeaders.join('|') !== 'Column|How to enter the data|Example') throw new Error(`Guide sheet verification failed: ${filename}`);
}
