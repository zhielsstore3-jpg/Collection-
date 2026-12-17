import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { APPS_SCRIPT_CODE } from '../services/sheetsApi';
import {
  buildTeamShareUrl,
  computeDashboardStats,
  deriveStatusFromDebtorChecklists,
  extractScriptUrlFromSearch,
  extractSpreadsheetId,
  filterInvoices,
  generateReceiptNumber,
  getPrimaryRefLabel,
  invoicesToCsv,
  invoiceToRow,
  isValidAppsScriptUrl,
  rowToInvoice,
  rowToUser,
  userToRow,
  validateInvoiceInput,
  validateLoginInput,
  validateRegisterInput,
  validateUserInput,
  validateVerificationInput,
} from './invoiceLogic';
import type { DirectoryUser, InvoiceExchange } from '../types/invoice';

test('extractSpreadsheetId parses full Google Sheets URLs and raw IDs', () => {
  assert.equal(
    extractSpreadsheetId(
      'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0'
    ),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(extractSpreadsheetId('https://example.com/not-a-sheet'), null);
});

test('isValidAppsScriptUrl and team share URL helpers validate and preserve Apps Script URLs', () => {
  const validScript = 'https://script.google.com/macros/s/AKfycbx1234567890/exec';
  assert.equal(isValidAppsScriptUrl(validScript), true);
  assert.equal(isValidAppsScriptUrl('https://evil.example.com/macros/s/abc/exec'), false);

  const shared = buildTeamShareUrl('https://org.github.io/fakturlink/', validScript);
  assert.equal(extractScriptUrlFromSearch(new URL(shared).search), validScript);
});

test('invoiceToRow and rowToInvoice round-trip 28 columns including COB, CL, AR and 2-stage debtor checklists', () => {
  const sample: InvoiceExchange = {
    rowIndex: 2,
    id: 'EX-1001',
    receiptNo: 'TTTF-20261216-0001',
    cobNo: 'COB-2026-011',
    clNo: 'CL-8821',
    arNo: 'AR-4402',
    invoiceNo: 'INV/2026/12/088',
    debtorName: 'Budi Santoso',
    debtorCompany: 'PT Nusantara Logistik',
    collectorName: 'Rina Wijaya',
    collectorPhone: '081234567890',
    amount: 45250000,
    exchangeDate: '2026-12-16',
    dueDate: '2026-12-30',
    returnedDate: '2026-12-20',
    status: 'Faktur Balik (Diceklis Debitur)',
    debiturCeklisTerima: true,
    debiturCeklisTerimaOleh: 'Budi Santoso',
    debiturCeklisTerimaAt: '2026-12-16T08:00:00.000Z',
    debiturCeklisBalik: true,
    debiturCeklisBalikOleh: 'Budi Santoso',
    debiturCeklisBalikAt: '2026-12-20T09:15:00.000Z',
    checklist: {
      fakturAsli: true,
      fakturPajak: true,
      suratJalan: true,
      purchaseOrder: false,
      kwitansiMaterai: true,
    },
    notes: 'Dokumen diterima dan faktur balik sudah diceklis debitur',
    updatedAt: '2026-12-20T09:15:00.000Z',
  };

  const row = invoiceToRow(sample);
  assert.equal(row.length, 28);
  const parsed = rowToInvoice(row, 2);
  assert.deepEqual(parsed, sample);
  assert.equal(getPrimaryRefLabel(sample), 'COB: COB-2026-011 · CL: CL-8821 · AR: AR-4402');
});

test('userToRow and rowToUser round-trip directory records', () => {
  const user: DirectoryUser = {
    rowIndex: 3,
    id: 'USR-01',
    name: 'Andi Pratama',
    role: 'Collector',
    organization: 'Cabang Jakarta Selatan',
    phone: '081299887766',
    email: 'andi@perusahaan.co.id',
    area: 'TB Simatupang',
    active: true,
    createdAt: '2026-12-16T08:00:00.000Z',
  };

  assert.deepEqual(rowToUser(userToRow(user), 3), user);
});

test('validateInvoiceInput requires at least one of COB / CL / AR and debtor/collector details', () => {
  const errors = validateInvoiceInput({
    cobNo: '',
    clNo: '',
    arNo: '',
    invoiceNo: '',
    debtorName: '',
    debtorCompany: '',
    collectorName: '',
    collectorPhone: '',
    amount: '',
    exchangeDate: '2026-12-20',
    dueDate: '2026-12-10',
    notes: '',
    checklist: {
      fakturAsli: true,
      fakturPajak: false,
      suratJalan: false,
      purchaseOrder: false,
      kwitansiMaterai: false,
    },
  });

  assert.ok(errors.cobNo);
  assert.ok(errors.debtorCompany);
  assert.ok(errors.debtorName);
  assert.ok(errors.collectorName);
  assert.ok(errors.dueDate);

  const validMinimal = validateInvoiceInput({
    cobNo: 'COB-001',
    clNo: '',
    arNo: '',
    invoiceNo: '',
    debtorName: 'Budi',
    debtorCompany: 'PT Maju',
    collectorName: 'Rina',
    collectorPhone: '',
    amount: '',
    exchangeDate: '2026-12-16',
    dueDate: '',
    notes: '',
    checklist: {
      fakturAsli: true,
      fakturPajak: false,
      suratJalan: false,
      purchaseOrder: false,
      kwitansiMaterai: false,
    },
  });
  assert.deepEqual(validMinimal, {});
});

test('2-stage debtor checklist derivation and validation enforce receive-then-return flow', () => {
  assert.equal(
    deriveStatusFromDebtorChecklists(false, false, 'Menunggu Ceklis Terima'),
    'Menunggu Ceklis Terima'
  );
  assert.equal(
    deriveStatusFromDebtorChecklists(true, false, 'Menunggu Ceklis Terima'),
    'Diceklis Debitur (Terima)'
  );
  assert.equal(
    deriveStatusFromDebtorChecklists(true, true, 'Diceklis Debitur (Terima)'),
    'Faktur Balik (Diceklis Debitur)'
  );

  // Cannot check Balik without Terima
  assert.ok(
    validateVerificationInput(
      'Faktur Balik (Diceklis Debitur)',
      false,
      true,
      '2026-12-20',
      ''
    )
  );
  // Needs return date when Balik is checked
  assert.ok(
    validateVerificationInput('Faktur Balik (Diceklis Debitur)', true, true, '', '')
  );
  // Valid stage 1 & stage 2
  assert.equal(
    validateVerificationInput('Diceklis Debitur (Terima)', true, false, '', ''),
    null
  );
  assert.equal(
    validateVerificationInput('Faktur Balik (Diceklis Debitur)', true, true, '2026-12-20', ''),
    null
  );
});

test('validateUserInput checks required user fields and email format', () => {
  const invalid = validateUserInput({
    name: '',
    role: 'Debitur',
    organization: '',
    phone: '',
    email: 'bukan-email',
    area: '',
    password: '123',
  });
  assert.ok(invalid.name);
  assert.ok(invalid.organization);
  assert.ok(invalid.phone);
  assert.ok(invalid.email);
  assert.ok(invalid.password);
});

test('validateLoginInput and validateRegisterInput enforce Apps Script URL, email, and password rules', () => {
  const badLogin = validateLoginInput({
    appsScriptUrl: 'https://example.com/bad',
    identifier: '',
    password: '',
  });
  assert.ok(badLogin.appsScriptUrl);
  assert.ok(badLogin.identifier);
  assert.ok(badLogin.password);

  const validUrl = 'https://script.google.com/macros/s/AKfycbx123456/exec';
  assert.deepEqual(
    validateLoginInput({
      appsScriptUrl: validUrl,
      identifier: 'rina@ptmaju.co.id',
      password: 'password123',
    }),
    {}
  );

  const badReg = validateRegisterInput({
    appsScriptUrl: validUrl,
    name: 'Rina',
    organization: 'PT Maju',
    phone: '08123456789',
    email: 'rina@ptmaju.co.id',
    password: 'secret1',
    confirmPassword: 'secret2',
  });
  assert.ok(badReg.confirmPassword);

  const okReg = validateRegisterInput({
    appsScriptUrl: validUrl,
    name: 'Rina',
    organization: 'PT Maju',
    phone: '08123456789',
    email: 'rina@ptmaju.co.id',
    password: 'secret123',
    confirmPassword: 'secret123',
  });
  assert.deepEqual(okReg, {});
});

test('computeDashboardStats and filterInvoices support COB/CL/AR search and stage counts', () => {
  const baseChecklist = {
    fakturAsli: true,
    fakturPajak: true,
    suratJalan: true,
    purchaseOrder: true,
    kwitansiMaterai: true,
  };

  const list: InvoiceExchange[] = [
    {
      id: '1',
      receiptNo: 'TTTF-1',
      cobNo: 'COB-101',
      clNo: '',
      arNo: 'AR-901',
      invoiceNo: 'INV-001',
      debtorName: 'Siti',
      debtorCompany: 'PT Karya Jaya',
      collectorName: 'Dedi',
      collectorPhone: '0811',
      amount: 10000000,
      exchangeDate: '2026-12-10',
      dueDate: '2026-12-24',
      returnedDate: '',
      status: 'Menunggu Ceklis Terima',
      debiturCeklisTerima: false,
      debiturCeklisTerimaOleh: '',
      debiturCeklisTerimaAt: '',
      debiturCeklisBalik: false,
      debiturCeklisBalikOleh: '',
      debiturCeklisBalikAt: '',
      checklist: baseChecklist,
      notes: '',
      updatedAt: '2026-12-16T08:00:00Z',
    },
    {
      id: '2',
      receiptNo: 'TTTF-2',
      cobNo: 'COB-102',
      clNo: 'CL-55',
      arNo: '',
      invoiceNo: 'INV-002',
      debtorName: 'Hendra',
      debtorCompany: 'CV Maju Bersama',
      collectorName: 'Dedi',
      collectorPhone: '0811',
      amount: 25000000,
      exchangeDate: '2026-12-08',
      dueDate: '2026-12-30',
      returnedDate: '',
      status: 'Diceklis Debitur (Terima)',
      debiturCeklisTerima: true,
      debiturCeklisTerimaOleh: 'Hendra',
      debiturCeklisTerimaAt: '2026-12-12T09:00:00Z',
      debiturCeklisBalik: false,
      debiturCeklisBalikOleh: '',
      debiturCeklisBalikAt: '',
      checklist: baseChecklist,
      notes: 'Diterima',
      updatedAt: '2026-12-16T09:00:00Z',
    },
    {
      id: '3',
      receiptNo: 'TTTF-3',
      cobNo: '',
      clNo: 'CL-77',
      arNo: 'AR-303',
      invoiceNo: 'INV-003',
      debtorName: 'Rudi',
      debtorCompany: 'PT Sentosa',
      collectorName: 'Rina',
      collectorPhone: '0812',
      amount: 15000000,
      exchangeDate: '2026-12-05',
      dueDate: '2026-12-25',
      returnedDate: '2026-12-15',
      status: 'Faktur Balik (Diceklis Debitur)',
      debiturCeklisTerima: true,
      debiturCeklisTerimaOleh: 'Rudi',
      debiturCeklisTerimaAt: '2026-12-06T09:00:00Z',
      debiturCeklisBalik: true,
      debiturCeklisBalikOleh: 'Rudi',
      debiturCeklisBalikAt: '2026-12-15T11:00:00Z',
      checklist: baseChecklist,
      notes: 'Faktur balik selesai',
      updatedAt: '2026-12-16T10:00:00Z',
    },
  ];

  const stats = computeDashboardStats(list);
  assert.equal(stats.totalCount, 3);
  assert.equal(stats.totalAmount, 50000000);
  assert.equal(stats.waitingTerimaCount, 1);
  assert.equal(stats.waitingBalikCount, 1);
  assert.equal(stats.completedBalikCount, 1);

  const byAr = filterInvoices(list, {
    query: 'AR-303',
    status: 'Semua',
    sortBy: 'updated_desc',
  });
  assert.equal(byAr.length, 1);
  assert.equal(byAr[0].id, '3');

  const csv = invoicesToCsv(list);
  assert.ok(csv.includes('COB-101'));
  assert.ok(csv.includes('CL-77'));
  assert.equal(generateReceiptNumber(5, '2026-12-16'), 'TTTF-20261216-0006');
});

test('APPS_SCRIPT_CODE parses cleanly as valid JavaScript/Apps Script and sanitizes formula cells', () => {
  const createdSheets: Record<string, { rows: unknown[][] }> = {};
  const mockBook = {
    getUrl: () => 'https://docs.google.com/spreadsheets/d/mock123/edit',
    getId: () => 'mock123',
    getName: () => 'Mock Sheet',
    getSheetByName: (name: string) => {
      const s = createdSheets[name];
      if (!s) return null;
      return {
        getLastRow: () => s.rows.length,
        getLastColumn: () => (s.rows[0] ? s.rows[0].length : 0),
        appendRow: (r: unknown[]) => s.rows.push(r),
        setFrozenRows: () => {},
        getRange: () => ({ setFontWeight: () => {}, setValues: () => {} }),
      };
    },
    insertSheet: (name: string) => {
      createdSheets[name] = { rows: [] };
      return mockBook.getSheetByName(name);
    },
  };

  const ctx: Record<string, unknown> = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => null,
      create: () => mockBook,
      openById: () => mockBook,
    },
    PropertiesService: {
      getScriptProperties: () => ({
        store: {} as Record<string, string>,
        getProperty(k: string) {
          return this.store[k] || null;
        },
        setProperty(k: string, v: string) {
          this.store[k] = v;
        },
      }),
    },
    Logger: { log: () => {} },
  };
  vm.createContext(ctx);
  const script = new vm.Script(APPS_SCRIPT_CODE, { filename: 'Code.gs' });
  script.runInContext(ctx);

  const sanitize = ctx.sanitizeSheetCell as (v: unknown) => string;
  assert.equal(typeof sanitize, 'function');
  assert.equal(sanitize('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitize('+cmd'), "'+cmd");
  assert.equal(sanitize('-123'), "'-123");
  assert.equal(sanitize('@calc'), "'@calc");
  assert.equal(sanitize('\tcell'), "'\tcell");
  assert.equal(sanitize('\rcell'), "'\rcell");
  assert.equal(sanitize('COB-2026-101'), 'COB-2026-101');

  const setupDatabase = ctx.setupDatabase as () => string;
  const ensureSheet = ctx.ensureSheet as () => unknown;
  assert.equal(setupDatabase(), 'https://docs.google.com/spreadsheets/d/mock123/edit');
  assert.ok(createdSheets['TukarFaktur']);
  assert.ok(createdSheets['Pengguna']);
  assert.ok(createdSheets['RiwayatVerifikasi']);
  assert.ok(ensureSheet());
});

