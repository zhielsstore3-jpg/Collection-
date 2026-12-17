import type {
  DashboardStats,
  DirectoryUser,
  DocumentChecklist,
  ExchangeStatus,
  InvoiceExchange,
  InvoiceFilters,
  InvoiceFormInput,
  UserFormInput,
  UserRole,
  VerificationLog,
} from '../types/invoice';

export const DOCUMENT_CHECKLIST_ITEMS: Array<{
  key: keyof DocumentChecklist;
  label: string;
  shortLabel: string;
  required: boolean;
}> = [
  { key: 'fakturAsli', label: 'Faktur / Invoice Asli', shortLabel: 'Faktur Asli', required: true },
  { key: 'fakturPajak', label: 'e-Faktur Pajak', shortLabel: 'Faktur Pajak', required: false },
  { key: 'suratJalan', label: 'Surat Jalan / Delivery Order', shortLabel: 'Surat Jalan', required: false },
  { key: 'purchaseOrder', label: 'Salinan Purchase Order (PO)', shortLabel: 'PO', required: false },
  { key: 'kwitansiMaterai', label: 'Kwitansi Bermaterai', shortLabel: 'Kwitansi', required: false },
];

export const EXCHANGE_STATUSES: ExchangeStatus[] = [
  'Menunggu Ceklis Terima',
  'Diceklis Debitur (Terima)',
  'Faktur Balik (Diceklis Debitur)',
  'Perlu Revisi',
  'Lunas',
];

export const DEFAULT_SHEET_TABS = {
  invoices: 'TukarFaktur',
  users: 'Pengguna',
  logs: 'RiwayatVerifikasi',
} as const;

export const INVOICE_HEADERS = [
  'ID',
  'No Tanda Terima',
  'No COB',
  'No CL',
  'No AR',
  'No Faktur',
  'Nama Debitur',
  'Perusahaan Debitur',
  'Nama Collector',
  'HP Collector',
  'Nominal (IDR)',
  'Tgl Terima Dokumen',
  'Jatuh Tempo',
  'Tgl Faktur Balik',
  'Status',
  'Ceklis Terima (Debitur)',
  'Diceklis Terima Oleh',
  'Waktu Ceklis Terima',
  'Ceklis Balik Faktur (Debitur)',
  'Diceklis Balik Oleh',
  'Waktu Ceklis Balik',
  'Faktur Asli',
  'Faktur Pajak',
  'Surat Jalan',
  'Purchase Order',
  'Kwitansi Materai',
  'Catatan',
  'Terakhir Diperbarui',
];

export const USER_HEADERS = [
  'ID',
  'Nama Lengkap',
  'Peran',
  'Perusahaan / Cabang',
  'No Telepon',
  'Email',
  'Area Penagihan',
  'Aktif',
  'Dibuat Pada',
  'Hash Sandi',
];

export const LOG_HEADERS = [
  'ID Log',
  'Ref Dokumen (COB/CL/AR)',
  'No Tanda Terima',
  'Pelaku',
  'Peran',
  'Aksi',
  'Status Sebelumnya',
  'Status Baru',
  'Catatan',
  'Waktu',
];

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]{15,})/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{20,80}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function isValidAppsScriptUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      parsed.pathname.includes('/macros/s/') &&
      parsed.pathname.endsWith('/exec')
    );
  } catch {
    return false;
  }
}

export function buildTeamShareUrl(baseHref: string, appsScriptUrl: string): string {
  const url = new URL(baseHref);
  url.searchParams.set('script', appsScriptUrl.trim());
  url.hash = '';
  return url.toString();
}

export function extractScriptUrlFromSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const candidate = params.get('script')?.trim() || '';
    return isValidAppsScriptUrl(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

function parseBoolCell(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === 'ya' || normalized === 'true' || normalized === '1' || normalized === '✓';
}

function formatBoolCell(value: boolean): string {
  return value ? 'YA' : 'TIDAK';
}

function normalizeStatus(value: string | undefined): ExchangeStatus {
  const trimmed = (value || '').trim();
  if (EXCHANGE_STATUSES.includes(trimmed as ExchangeStatus)) {
    return trimmed as ExchangeStatus;
  }
  return 'Menunggu Ceklis Terima';
}

function normalizeRole(value: string | undefined): UserRole {
  const trimmed = (value || '').trim();
  if (trimmed === 'Debitur' || trimmed === 'Collector' || trimmed === 'Admin Keuangan') {
    return trimmed;
  }
  return 'Collector';
}

export function getPrimaryRefLabel(item: {
  cobNo?: string;
  clNo?: string;
  arNo?: string;
  invoiceNo?: string;
  receiptNo?: string;
}): string {
  const parts: string[] = [];
  if (item.cobNo?.trim()) parts.push(`COB: ${item.cobNo.trim()}`);
  if (item.clNo?.trim()) parts.push(`CL: ${item.clNo.trim()}`);
  if (item.arNo?.trim()) parts.push(`AR: ${item.arNo.trim()}`);
  if (parts.length > 0) return parts.join(' · ');
  if (item.invoiceNo?.trim()) return item.invoiceNo.trim();
  return item.receiptNo || 'Dokumen';
}

export function invoiceToRow(item: InvoiceExchange): string[] {
  return [
    item.id,
    item.receiptNo,
    item.cobNo || '',
    item.clNo || '',
    item.arNo || '',
    item.invoiceNo || '',
    item.debtorName,
    item.debtorCompany,
    item.collectorName,
    item.collectorPhone,
    String(Math.round(item.amount || 0)),
    item.exchangeDate,
    item.dueDate || '',
    item.returnedDate || '',
    item.status,
    formatBoolCell(item.debiturCeklisTerima),
    item.debiturCeklisTerimaOleh || '',
    item.debiturCeklisTerimaAt || '',
    formatBoolCell(item.debiturCeklisBalik),
    item.debiturCeklisBalikOleh || '',
    item.debiturCeklisBalikAt || '',
    formatBoolCell(item.checklist.fakturAsli),
    formatBoolCell(item.checklist.fakturPajak),
    formatBoolCell(item.checklist.suratJalan),
    formatBoolCell(item.checklist.purchaseOrder),
    formatBoolCell(item.checklist.kwitansiMaterai),
    item.notes || '',
    item.updatedAt,
  ];
}

export function rowToInvoice(row: string[], rowIndex: number): InvoiceExchange | null {
  const id = (row[0] || '').trim();
  const cobNo = (row[2] || '').trim();
  const clNo = (row[3] || '').trim();
  const arNo = (row[4] || '').trim();
  const invoiceNo = (row[5] || '').trim();
  if (!id && !cobNo && !clNo && !arNo && !invoiceNo) return null;

  const rawAmount = (row[10] || '0').replace(/[^0-9.-]/g, '');
  const amount = Number.isFinite(Number(rawAmount)) ? Math.max(0, Number(rawAmount)) : 0;

  return {
    rowIndex,
    id: id || `INV-ROW-${rowIndex}`,
    receiptNo: (row[1] || '').trim() || `TTTF-${rowIndex}`,
    cobNo,
    clNo,
    arNo,
    invoiceNo,
    debtorName: (row[6] || '').trim(),
    debtorCompany: (row[7] || '').trim(),
    collectorName: (row[8] || '').trim(),
    collectorPhone: (row[9] || '').trim(),
    amount,
    exchangeDate: (row[11] || '').trim(),
    dueDate: (row[12] || '').trim(),
    returnedDate: (row[13] || '').trim(),
    status: normalizeStatus(row[14]),
    debiturCeklisTerima: parseBoolCell(row[15]),
    debiturCeklisTerimaOleh: (row[16] || '').trim(),
    debiturCeklisTerimaAt: (row[17] || '').trim(),
    debiturCeklisBalik: parseBoolCell(row[18]),
    debiturCeklisBalikOleh: (row[19] || '').trim(),
    debiturCeklisBalikAt: (row[20] || '').trim(),
    checklist: {
      fakturAsli: parseBoolCell(row[21]),
      fakturPajak: parseBoolCell(row[22]),
      suratJalan: parseBoolCell(row[23]),
      purchaseOrder: parseBoolCell(row[24]),
      kwitansiMaterai: parseBoolCell(row[25]),
    },
    notes: (row[26] || '').trim(),
    updatedAt: (row[27] || '').trim() || new Date().toISOString(),
  };
}

export function userToRow(user: DirectoryUser): string[] {
  return [
    user.id,
    user.name,
    user.role,
    user.organization,
    user.phone,
    user.email,
    user.area,
    formatBoolCell(user.active),
    user.createdAt,
  ];
}

export function rowToUser(row: string[], rowIndex: number): DirectoryUser | null {
  const id = (row[0] || '').trim();
  const name = (row[1] || '').trim();
  if (!id && !name) return null;

  return {
    rowIndex,
    id: id || `USR-${rowIndex}`,
    name,
    role: normalizeRole(row[2]),
    organization: (row[3] || '').trim(),
    phone: (row[4] || '').trim(),
    email: (row[5] || '').trim(),
    area: (row[6] || '').trim(),
    active: row[7] === undefined || row[7] === '' ? true : parseBoolCell(row[7]),
    createdAt: (row[8] || '').trim() || new Date().toISOString(),
  };
}

export function logToRow(log: VerificationLog): string[] {
  return [
    log.id,
    log.invoiceNo,
    log.receiptNo,
    log.actorName,
    log.actorRole,
    log.action,
    log.previousStatus,
    log.newStatus,
    log.note,
    log.timestamp,
  ];
}

export function rowToLog(row: string[]): VerificationLog | null {
  const id = (row[0] || '').trim();
  const invoiceNo = (row[1] || '').trim();
  if (!id && !invoiceNo) return null;

  return {
    id: id || `LOG-${Date.now()}`,
    invoiceNo,
    receiptNo: (row[2] || '').trim(),
    actorName: (row[3] || '').trim(),
    actorRole: normalizeRole(row[4]),
    action: (row[5] || '').trim(),
    previousStatus: (row[6] || '').trim(),
    newStatus: (row[7] || '').trim(),
    note: (row[8] || '').trim(),
    timestamp: (row[9] || '').trim(),
  };
}

export function getChecklistProgress(checklist: DocumentChecklist): {
  completed: number;
  total: number;
  requiredComplete: boolean;
  missingRequiredLabels: string[];
} {
  let completed = 0;
  const missingRequiredLabels: string[] = [];

  for (const item of DOCUMENT_CHECKLIST_ITEMS) {
    if (checklist[item.key]) {
      completed += 1;
    } else if (item.required) {
      missingRequiredLabels.push(item.shortLabel);
    }
  }

  return {
    completed,
    total: DOCUMENT_CHECKLIST_ITEMS.length,
    requiredComplete: missingRequiredLabels.length === 0,
    missingRequiredLabels,
  };
}

export function deriveStatusFromDebtorChecklists(
  debiturCeklisTerima: boolean,
  debiturCeklisBalik: boolean,
  currentStatus: ExchangeStatus
): ExchangeStatus {
  if (currentStatus === 'Perlu Revisi' || currentStatus === 'Lunas') {
    return currentStatus;
  }
  if (debiturCeklisBalik) {
    return 'Faktur Balik (Diceklis Debitur)';
  }
  if (debiturCeklisTerima) {
    return 'Diceklis Debitur (Terima)';
  }
  return 'Menunggu Ceklis Terima';
}

export function validateInvoiceInput(input: InvoiceFormInput): Record<string, string> {
  const errors: Record<string, string> = {};

  const hasRefNo =
    Boolean(input.cobNo.trim()) ||
    Boolean(input.clNo.trim()) ||
    Boolean(input.arNo.trim());
  if (!hasRefNo) {
    errors.cobNo = 'Minimal isi salah satu nomor dokumen: No. COB, No. CL, atau No. AR.';
  }

  if (!input.debtorCompany.trim()) {
    errors.debtorCompany = 'Nama perusahaan debitur wajib diisi.';
  }
  if (!input.debtorName.trim()) {
    errors.debtorName = 'Nama PIC debitur wajib diisi.';
  }
  if (!input.collectorName.trim()) {
    errors.collectorName = 'Nama collector wajib diisi.';
  }

  if (input.amount.trim()) {
    const numericAmount = Number(input.amount.replace(/[^0-9.-]/g, ''));
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      errors.amount = 'Nominal faktur tidak valid.';
    }
  }

  if (!input.exchangeDate) {
    errors.exchangeDate = 'Tanggal terima dokumen wajib dipilih.';
  }
  if (input.dueDate && input.exchangeDate && input.dueDate < input.exchangeDate) {
    errors.dueDate = 'Jatuh tempo tidak boleh lebih awal dari tanggal terima dokumen.';
  }

  return errors;
}

export function validateUserInput(input: UserFormInput): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.name.trim()) {
    errors.name = 'Nama lengkap wajib diisi.';
  }
  if (!input.organization.trim()) {
    errors.organization = 'Perusahaan atau cabang wajib diisi.';
  }
  if (!input.phone.trim()) {
    errors.phone = 'Nomor telepon / WhatsApp wajib diisi.';
  }
  if (input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Format alamat email tidak valid.';
  }
  if (input.password && input.password.length > 0 && input.password.length < 6) {
    errors.password = 'Kata sandi minimal 6 karakter.';
  }

  return errors;
}

export function validateLoginInput(input: {
  appsScriptUrl: string;
  identifier: string;
  password: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!isValidAppsScriptUrl(input.appsScriptUrl)) {
    errors.appsScriptUrl =
      'URL Web App Google Apps Script harus diawali https://script.google.com/macros/s/.../exec.';
  }
  if (!input.identifier.trim()) {
    errors.identifier = 'Masukkan email atau nomor HP yang terdaftar.';
  }
  if (!input.password) {
    errors.password = 'Kata sandi wajib diisi.';
  }

  return errors;
}

export function validateRegisterInput(input: {
  appsScriptUrl: string;
  name: string;
  organization: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Record<string, string> {
  const errors = validateUserInput({
    name: input.name,
    role: 'Collector',
    organization: input.organization,
    phone: input.phone,
    email: input.email,
    area: '',
  });

  if (!isValidAppsScriptUrl(input.appsScriptUrl)) {
    errors.appsScriptUrl =
      'URL Web App Google Apps Script harus diawali https://script.google.com/macros/s/.../exec.';
  }
  if (!input.email.trim()) {
    errors.email = 'Email wajib diisi untuk login akun.';
  }
  if (!input.password || input.password.length < 6) {
    errors.password = 'Kata sandi minimal 6 karakter.';
  }
  if (input.password !== input.confirmPassword) {
    errors.confirmPassword = 'Konfirmasi kata sandi tidak cocok.';
  }

  return errors;
}

export function validateVerificationInput(
  nextStatus: ExchangeStatus,
  debiturCeklisTerima: boolean,
  debiturCeklisBalik: boolean,
  returnedDate: string,
  note: string
): string | null {
  if (nextStatus === 'Perlu Revisi' && !note.trim()) {
    return 'Wajib mencantumkan alasan revisi agar collector dapat menindaklanjuti.';
  }
  if (debiturCeklisBalik && !debiturCeklisTerima) {
    return 'Ceklis Terima (Tahap 1) harus dicentang sebelum Ceklis Faktur Balik (Tahap 2).';
  }
  if (nextStatus === 'Faktur Balik (Diceklis Debitur)' && !debiturCeklisBalik) {
    return 'Centang Ceklis Faktur Balik oleh Debitur untuk menggunakan status Faktur Balik.';
  }
  if (nextStatus === 'Diceklis Debitur (Terima)' && !debiturCeklisTerima) {
    return 'Centang Ceklis Terima oleh Debitur untuk status Diceklis Debitur (Terima).';
  }
  if (debiturCeklisBalik && !returnedDate) {
    return 'Tentukan tanggal faktur balik saat menceklis Faktur Balik.';
  }
  return null;
}

export function computeDashboardStats(invoices: InvoiceExchange[]): DashboardStats {
  let totalAmount = 0;
  let waitingTerimaCount = 0;
  let waitingTerimaAmount = 0;
  let waitingBalikCount = 0;
  let waitingBalikAmount = 0;
  let completedBalikCount = 0;
  let completedBalikAmount = 0;
  let revisionCount = 0;

  for (const inv of invoices) {
    totalAmount += inv.amount;
    if (inv.status === 'Perlu Revisi') {
      revisionCount += 1;
    } else if (
      inv.status === 'Faktur Balik (Diceklis Debitur)' ||
      inv.status === 'Lunas' ||
      inv.debiturCeklisBalik
    ) {
      completedBalikCount += 1;
      completedBalikAmount += inv.amount;
    } else if (inv.status === 'Diceklis Debitur (Terima)' || inv.debiturCeklisTerima) {
      waitingBalikCount += 1;
      waitingBalikAmount += inv.amount;
    } else {
      waitingTerimaCount += 1;
      waitingTerimaAmount += inv.amount;
    }
  }

  return {
    totalCount: invoices.length,
    totalAmount,
    waitingTerimaCount,
    waitingTerimaAmount,
    waitingBalikCount,
    waitingBalikAmount,
    completedBalikCount,
    completedBalikAmount,
    revisionCount,
  };
}

export function filterInvoices(
  invoices: InvoiceExchange[],
  filters: InvoiceFilters
): InvoiceExchange[] {
  const query = filters.query.trim().toLowerCase();

  const filtered = invoices.filter((inv) => {
    if (filters.status !== 'Semua' && inv.status !== filters.status) {
      return false;
    }
    if (query) {
      const haystack = [
        inv.cobNo,
        inv.clNo,
        inv.arNo,
        inv.invoiceNo,
        inv.receiptNo,
        inv.debtorName,
        inv.debtorCompany,
        inv.collectorName,
        inv.status,
        inv.notes,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'due_asc') {
      return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
    }
    if (filters.sortBy === 'amount_desc') {
      return b.amount - a.amount;
    }
    return (b.updatedAt || '').localeCompare(a.updatedAt || '');
  });
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount || 0));
}

export function formatDateId(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('T')[0].split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const date = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(date.getTime())) return isoDate;

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function generateReceiptNumber(existingCount: number, dateIso: string): string {
  const cleanDate = (dateIso || new Date().toISOString().slice(0, 10)).replace(/-/g, '');
  const seq = String(existingCount + 1).padStart(4, '0');
  return `TTTF-${cleanDate}-${seq}`;
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function invoicesToCsv(invoices: InvoiceExchange[]): string {
  const lines = [INVOICE_HEADERS.map(escapeCsvCell).join(',')];
  for (const inv of invoices) {
    lines.push(invoiceToRow(inv).map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}
