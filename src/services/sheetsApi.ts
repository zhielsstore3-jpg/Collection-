import type {
  DirectoryUser,
  InvoiceExchange,
  OperatorProfile,
  SheetConnection,
  UserRole,
  VerificationLog,
} from '../types/invoice';
import {
  INVOICE_HEADERS,
  LOG_HEADERS,
  USER_HEADERS,
  invoiceToRow,
  logToRow,
  rowToInvoice,
  rowToLog,
  rowToUser,
  userToRow,
} from '../utils/invoiceLogic';

export interface WorkspaceSnapshot {
  invoices: InvoiceExchange[];
  users: DirectoryUser[];
  logs: VerificationLog[];
  spreadsheetTitle?: string;
  spreadsheetUrl?: string;
}

export async function fetchWorkspaceData(
  connection: SheetConnection
): Promise<WorkspaceSnapshot> {
  if (!connection.appsScriptUrl) {
    throw new Error('URL Web App Google Apps Script belum diatur.');
  }

  const sep = connection.appsScriptUrl.includes('?') ? '&' : '?';
  const res = await fetch(`${connection.appsScriptUrl}${sep}action=sync&_t=${Date.now()}`, {
    method: 'GET',
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(
      `Google Apps Script mengembalikan status ${res.status}. Pastikan deployment Web App diatur ke "Siapa saja" (Anyone).`
    );
  }

  let payload: {
    ok?: boolean;
    error?: string;
    spreadsheetTitle?: string;
    spreadsheetUrl?: string;
    invoices?: string[][];
    users?: string[][];
    logs?: string[][];
  };

  try {
    payload = await res.json();
  } catch {
    throw new Error(
      'Respons Google Apps Script bukan JSON valid. Pastikan kode Code.gs sudah ditempel dengan benar dan di-deploy sebagai Aplikasi Web.'
    );
  }

  if (payload.ok === false) {
    throw new Error(payload.error || 'Gagal membaca data dari Google Apps Script.');
  }

  const invoices = (payload.invoices || [])
    .slice(1)
    .map((row, idx) => rowToInvoice(row, idx + 2))
    .filter((x): x is InvoiceExchange => x !== null);

  const users = (payload.users || [])
    .slice(1)
    .map((row, idx) => rowToUser(row, idx + 2))
    .filter((x): x is DirectoryUser => x !== null);

  const logs = (payload.logs || [])
    .slice(1)
    .map((row) => rowToLog(row))
    .filter((x): x is VerificationLog => x !== null);

  return {
    invoices,
    users,
    logs,
    spreadsheetTitle: payload.spreadsheetTitle || 'Spreadsheet Tukar Faktur',
    spreadsheetUrl: payload.spreadsheetUrl || '',
  };
}

interface AppsScriptPostResponse {
  ok?: boolean;
  error?: string;
  spreadsheetTitle?: string;
  spreadsheetUrl?: string;
  user?: {
    id?: string;
    name?: string;
    role?: UserRole;
    organization?: string;
    phone?: string;
    email?: string;
  };
}

async function postAppsScript(
  appsScriptUrl: string,
  payload: Record<string, unknown>
): Promise<AppsScriptPostResponse> {
  const res = await fetch(appsScriptUrl, {
    method: 'POST',
    // Use text/plain to avoid CORS preflight failures on Google Apps Script Web Apps
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`Gagal menghubungi Google Apps Script (${res.status}).`);
  }

  let data: AppsScriptPostResponse;
  try {
    data = (await res.json()) as AppsScriptPostResponse;
  } catch {
    throw new Error(
      'Respons dari Google Apps Script tidak valid. Periksa izin akses Web App Anda.'
    );
  }

  if (data.ok === false) {
    throw new Error(data.error || 'Google Apps Script menolak permintaan.');
  }

  return data;
}

export async function loginWithAppsScript(
  appsScriptUrl: string,
  identifier: string,
  password: string
): Promise<{
  user: OperatorProfile;
  spreadsheetTitle?: string;
  spreadsheetUrl?: string;
}> {
  const data = await postAppsScript(appsScriptUrl, {
    action: 'loginUser',
    identifier: identifier.trim(),
    password,
  });

  if (!data.user?.name) {
    throw new Error(
      'Skrip Code.gs belum mendukung login akun. Silakan perbarui Code.gs dari menu Pengaturan Script.'
    );
  }

  return {
    user: {
      id: data.user.id,
      name: data.user.name,
      role: data.user.role || 'Collector',
      organization: data.user.organization || '',
      email: data.user.email || '',
      phone: data.user.phone || '',
    },
    spreadsheetTitle: data.spreadsheetTitle,
    spreadsheetUrl: data.spreadsheetUrl,
  };
}

export async function registerWithAppsScript(
  appsScriptUrl: string,
  input: {
    name: string;
    role: UserRole;
    organization: string;
    phone: string;
    email: string;
    area?: string;
    password: string;
  }
): Promise<{
  user: OperatorProfile;
  spreadsheetTitle?: string;
  spreadsheetUrl?: string;
}> {
  const data = await postAppsScript(appsScriptUrl, {
    action: 'registerUser',
    name: input.name.trim(),
    role: input.role,
    organization: input.organization.trim(),
    phone: input.phone.trim(),
    email: input.email.trim(),
    area: (input.area || '').trim(),
    password: input.password,
  });

  if (!data.user?.name) {
    throw new Error(
      'Skrip Code.gs belum mendukung pendaftaran akun. Silakan perbarui Code.gs dari menu Pengaturan Script.'
    );
  }

  return {
    user: {
      id: data.user.id,
      name: data.user.name,
      role: data.user.role || input.role,
      organization: data.user.organization || input.organization.trim(),
      email: data.user.email || input.email.trim(),
      phone: data.user.phone || input.phone.trim(),
    },
    spreadsheetTitle: data.spreadsheetTitle,
    spreadsheetUrl: data.spreadsheetUrl,
  };
}

export async function appendInvoiceRecord(
  connection: SheetConnection,
  invoice: InvoiceExchange,
  log: VerificationLog
): Promise<void> {
  await postAppsScript(connection.appsScriptUrl, {
    action: 'appendInvoice',
    id: invoice.id,
    row: invoiceToRow(invoice),
    logRow: logToRow(log),
  });
}

export async function updateInvoiceRecord(
  connection: SheetConnection,
  invoice: InvoiceExchange,
  log: VerificationLog
): Promise<void> {
  await postAppsScript(connection.appsScriptUrl, {
    action: 'updateInvoice',
    id: invoice.id,
    rowIndex: invoice.rowIndex,
    row: invoiceToRow(invoice),
    logRow: logToRow(log),
  });
}

export async function deleteInvoiceRecord(
  connection: SheetConnection,
  invoice: InvoiceExchange,
  log: VerificationLog
): Promise<void> {
  await postAppsScript(connection.appsScriptUrl, {
    action: 'deleteInvoice',
    id: invoice.id,
    rowIndex: invoice.rowIndex,
    logRow: logToRow(log),
  });
}

export async function appendUserRecord(
  connection: SheetConnection,
  user: DirectoryUser,
  password?: string
): Promise<void> {
  await postAppsScript(connection.appsScriptUrl, {
    action: 'appendUser',
    id: user.id,
    row: userToRow(user),
    password: password || '',
  });
}

export async function deleteUserRecord(
  connection: SheetConnection,
  user: DirectoryUser
): Promise<void> {
  await postAppsScript(connection.appsScriptUrl, {
    action: 'deleteUser',
    id: user.id,
    rowIndex: user.rowIndex,
  });
}

export const APPS_SCRIPT_CODE = `/**
 * FakturLink — Backend Google Apps Script untuk Google Sheets
 * Cara pasang:
 * 1. Buka Google Sheets Anda -> menu Ekstensi -> Apps Script
 * 2. Hapus kode lama, tempel seluruh skrip ini, lalu Simpan (Ctrl+S)
 * 3. (Opsional) Pilih fungsi "setupDatabase" lalu klik Jalankan untuk memberi izin akses
 * 4. Klik Terapkan -> Deployment baru -> pilih Jenis: Aplikasi Web
 * 5. Jalankan sebagai: Saya (Me) | Yang memiliki akses: Siapa saja (Anyone)
 * 6. Salin URL Web App (/exec) dan tempel ke halaman Login FakturLink
 */

// Opsional: isi ID Google Sheets jika Apps Script dibuat terpisah (bukan dari menu Ekstensi)
const SPREADSHEET_ID = '';

const TABS = {
  invoices: 'TukarFaktur',
  users: 'Pengguna',
  logs: 'RiwayatVerifikasi',
};

const HEADERS = {
  invoices: ${JSON.stringify(INVOICE_HEADERS)},
  users: ${JSON.stringify(USER_HEADERS)},
  logs: ${JSON.stringify(LOG_HEADERS)},
};

function setupDatabase() {
  const ss = getSpreadsheet();
  ensureSheet(ss, TABS.invoices, HEADERS.invoices);
  ensureSheet(ss, TABS.users, HEADERS.users);
  ensureSheet(ss, TABS.logs, HEADERS.logs);
  Logger.log('Database FakturLink siap: ' + ss.getUrl());
  return ss.getUrl();
}

function getSpreadsheet() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;

  const props = PropertiesService.getScriptProperties();
  const targetId = String(SPREADSHEET_ID || props.getProperty('FAKTURLINK_SHEET_ID') || '').trim();
  if (targetId) {
    try {
      return SpreadsheetApp.openById(targetId);
    } catch (_err) {
      // Buat spreadsheet baru jika ID lama tidak dapat diakses
    }
  }

  const created = SpreadsheetApp.create('FakturLink — Database Tukar Faktur');
  props.setProperty('FAKTURLINK_SHEET_ID', created.getId());
  return created;
}

function ensureSheet(ss, name, headers) {
  const book = ss || getSpreadsheet();
  const sheetName = name || TABS.invoices;
  const sheetHeaders =
    Array.isArray(headers) && headers.length > 0 ? headers : HEADERS.invoices;

  let sheet = book.getSheetByName(sheetName);
  if (!sheet) {
    sheet = book.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(sheetHeaders);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, sheetHeaders.length).setFontWeight('bold');
  } else if (sheetName === TABS.users && sheet.getLastColumn() < sheetHeaders.length) {
    sheet.getRange(1, 1, 1, sheetHeaders.length).setValues([sheetHeaders]);
    sheet.getRange(1, 1, 1, sheetHeaders.length).setFontWeight('bold');
  }
  return sheet;
}

function sanitizeSheetCell(val) {
  const s = String(val === undefined || val === null ? '' : val);
  const first = s.charAt(0);
  const code = s.charCodeAt(0);
  if (first === '=' || first === '+' || first === '-' || first === '@' || code === 9 || code === 13) {
    return "'" + s;
  }
  return s;
}

function sanitizeSheetRow(row) {
  if (!Array.isArray(row)) return [];
  return row.map(sanitizeSheetCell);
}

function hashPasswordWithSalt(password, salt) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(salt) + ':' + String(password),
    Utilities.Charset.UTF_8
  );
  return digest
    .map(function (b) {
      const v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('');
}

function createPasswordHash(password) {
  const salt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  return salt + '$' + hashPasswordWithSalt(password, salt);
}

function verifyPasswordHash(password, storedValue) {
  const parts = String(storedValue || '').split('$');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const candidate = hashPasswordWithSalt(password, parts[0]);
  if (candidate.length !== parts[1].length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ parts[1].charCodeAt(i);
  }
  return diff === 0;
}

function normalizePhoneDigits(value) {
  return String(value || '').replace(/[^0-9]/g, '');
}

function findRowById(sheet, recordId, fallbackRowIndex) {
  if (recordId) {
    const lastRow = sheet.getLastRow();
    if (lastRow >= 2) {
      const ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
      for (let i = 0; i < ids.length; i++) {
        if (String(ids[i][0]).trim() === String(recordId).trim()) {
          return i + 2;
        }
      }
    }
  }
  if (fallbackRowIndex && fallbackRowIndex >= 2 && fallbackRowIndex <= sheet.getLastRow()) {
    return fallbackRowIndex;
  }
  return -1;
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  try {
    const ss = getSpreadsheet();
    const inv = ensureSheet(ss, TABS.invoices, HEADERS.invoices);
    const usr = ensureSheet(ss, TABS.users, HEADERS.users);
    const log = ensureSheet(ss, TABS.logs, HEADERS.logs);

    // Strip password hash column (col 10) from directory sync responses
    const safeUsers = usr.getDataRange().getDisplayValues().map(function (row) {
      return row.slice(0, 9);
    });

    return jsonOut({
      ok: true,
      spreadsheetTitle: ss.getName(),
      spreadsheetUrl: ss.getUrl(),
      invoices: inv.getDataRange().getDisplayValues(),
      users: safeUsers,
      logs: log.getDataRange().getDisplayValues(),
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const ss = getSpreadsheet();
    const inv = ensureSheet(ss, TABS.invoices, HEADERS.invoices);
    const usr = ensureSheet(ss, TABS.users, HEADERS.users);
    const log = ensureSheet(ss, TABS.logs, HEADERS.logs);

    if (body.action === 'registerUser') {
      const ALLOWED_ROLES = ['Debitur', 'Collector', 'Admin Keuangan'];
      const name = String(body.name || '').trim();
      const rawRole = String(body.role || 'Collector').trim();
      const role = ALLOWED_ROLES.indexOf(rawRole) !== -1 ? rawRole : 'Collector';
      const organization = String(body.organization || '').trim();
      const phone = String(body.phone || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const area = String(body.area || '').trim();
      const password = String(body.password || '');

      if (!name || !email || password.length < 6) {
        return jsonOut({ ok: false, error: 'Nama, email, dan kata sandi minimal 6 karakter wajib diisi.' });
      }

      const existing = usr.getDataRange().getDisplayValues();
      const phoneDigits = normalizePhoneDigits(phone);
      for (let i = 1; i < existing.length; i++) {
        const rowEmail = String(existing[i][5] || '').trim().toLowerCase();
        const rowPhone = normalizePhoneDigits(existing[i][4]);
        if (rowEmail === email || (phoneDigits.length >= 6 && rowPhone && rowPhone === phoneDigits)) {
          return jsonOut({ ok: false, error: 'Email atau nomor HP sudah terdaftar. Silakan masuk melalui tab Masuk.' });
        }
      }

      const id = 'USR-' + Date.now().toString(36).toUpperCase();
      const now = new Date().toISOString();
      const passwordHash = createPasswordHash(password);
      usr.appendRow(
        sanitizeSheetRow([id, name, role, organization, phone, email, area, 'YA', now]).concat([passwordHash])
      );

      return jsonOut({
        ok: true,
        spreadsheetTitle: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        user: { id: id, name: name, role: role, organization: organization, phone: phone, email: email },
      });
    } else if (body.action === 'loginUser') {
      const identifier = String(body.identifier || '').trim().toLowerCase();
      const isEmailInput = identifier.indexOf('@') !== -1;
      const identifierDigits = !isEmailInput ? normalizePhoneDigits(identifier) : '';
      const password = String(body.password || '');
      if (!identifier || !password) {
        return jsonOut({ ok: false, error: 'Email/No. HP dan kata sandi wajib diisi.' });
      }

      const rows = usr.getDataRange().getDisplayValues();
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        const rowEmail = String(r[5] || '').trim().toLowerCase();
        const rowPhone = normalizePhoneDigits(r[4]);
        const isMatch =
          (rowEmail && rowEmail === identifier) ||
          (identifierDigits.length >= 6 && rowPhone && rowPhone === identifierDigits);
        if (!isMatch) continue;

        const active = String(r[7] || 'YA').trim().toUpperCase();
        if (active === 'TIDAK' || active === 'FALSE') {
          return jsonOut({ ok: false, error: 'Akun ini sedang dinonaktifkan oleh admin.' });
        }

        if (!verifyPasswordHash(password, r[9])) {
          return jsonOut({ ok: false, error: 'Email/No. HP atau kata sandi salah.' });
        }

        return jsonOut({
          ok: true,
          spreadsheetTitle: ss.getName(),
          spreadsheetUrl: ss.getUrl(),
          user: {
            id: String(r[0] || ''),
            name: String(r[1] || ''),
            role: String(r[2] || 'Collector'),
            organization: String(r[3] || ''),
            phone: String(r[4] || ''),
            email: String(r[5] || ''),
          },
        });
      }

      return jsonOut({ ok: false, error: 'Email/No. HP atau kata sandi salah.' });
    } else if (body.action === 'appendInvoice') {
      inv.appendRow(sanitizeSheetRow(body.row));
      if (body.logRow) log.appendRow(sanitizeSheetRow(body.logRow));
    } else if (body.action === 'updateInvoice') {
      const targetRow = findRowById(inv, body.id, body.rowIndex);
      if (targetRow < 2) {
        return jsonOut({ ok: false, error: 'Baris faktur tidak ditemukan di spreadsheet.' });
      }
      const cleanRow = sanitizeSheetRow(body.row);
      inv.getRange(targetRow, 1, 1, cleanRow.length).setValues([cleanRow]);
      if (body.logRow) log.appendRow(sanitizeSheetRow(body.logRow));
    } else if (body.action === 'deleteInvoice') {
      const targetRow = findRowById(inv, body.id, body.rowIndex);
      if (targetRow < 2) {
        return jsonOut({ ok: false, error: 'Baris faktur tidak ditemukan untuk dihapus.' });
      }
      inv.deleteRow(targetRow);
      if (body.logRow) log.appendRow(sanitizeSheetRow(body.logRow));
    } else if (body.action === 'appendUser') {
      const row = sanitizeSheetRow(Array.isArray(body.row) ? body.row.slice(0, 9) : []);
      while (row.length < 9) row.push('');
      const pwd = String(body.password || '');
      row.push(pwd.length >= 6 ? createPasswordHash(pwd) : '');
      usr.appendRow(row);
    } else if (body.action === 'deleteUser') {
      const targetRow = findRowById(usr, body.id, body.rowIndex);
      if (targetRow < 2) {
        return jsonOut({ ok: false, error: 'Baris pengguna tidak ditemukan untuk dihapus.' });
      }
      usr.deleteRow(targetRow);
    } else {
      return jsonOut({ ok: false, error: 'Aksi tidak dikenali: ' + body.action });
    }

    return jsonOut({ ok: true });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (_err) {}
  }
}`;
