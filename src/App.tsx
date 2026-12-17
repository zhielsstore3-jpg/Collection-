import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  appendInvoiceRecord,
  appendUserRecord,
  deleteInvoiceRecord,
  deleteUserRecord,
  fetchWorkspaceData,
  loginWithAppsScript,
  registerWithAppsScript,
  updateInvoiceRecord,
} from './services/sheetsApi';
import type {
  ConfirmationRequest,
  DirectoryUser,
  InvoiceExchange,
  InvoiceFormInput,
  OperatorProfile,
  SheetConnection,
  UserFormInput,
  UserRole,
  VerificationLog,
} from './types/invoice';
import {
  deriveStatusFromDebtorChecklists,
  extractScriptUrlFromSearch,
  formatRupiah,
  generateReceiptNumber,
  getPrimaryRefLabel,
  invoicesToCsv,
  isValidAppsScriptUrl,
} from './utils/invoiceLogic';
import { SignedOutConnect } from './components/SignedOutConnect';
import { WorkspaceShell } from './components/WorkspaceShell';
import { ConfirmDialog } from './components/ConfirmDialog';

const SAVED_ENDPOINT_KEY = 'fakturlink_endpoint_v1';

interface SavedEndpointConfig {
  appsScriptUrl: string;
  spreadsheetTitle?: string;
  spreadsheetUrl?: string;
  pollIntervalSec: number;
  lastIdentifier?: string;
}

function loadSavedEndpoint(): SavedEndpointConfig | null {
  try {
    const raw = localStorage.getItem(SAVED_ENDPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedEndpointConfig;
    if (!parsed?.appsScriptUrl || !isValidAppsScriptUrl(parsed.appsScriptUrl)) {
      return null;
    }
    return {
      appsScriptUrl: parsed.appsScriptUrl,
      spreadsheetTitle: parsed.spreadsheetTitle,
      spreadsheetUrl: parsed.spreadsheetUrl,
      pollIntervalSec: typeof parsed.pollIntervalSec === 'number' ? parsed.pollIntervalSec : 30,
      lastIdentifier: typeof parsed.lastIdentifier === 'string' ? parsed.lastIdentifier : '',
    };
  } catch {
    return null;
  }
}

function persistEndpoint(config: SavedEndpointConfig | null) {
  try {
    if (!config) {
      localStorage.removeItem(SAVED_ENDPOINT_KEY);
    } else {
      localStorage.setItem(SAVED_ENDPOINT_KEY, JSON.stringify(config));
    }
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const initialQueryUrl =
    typeof window !== 'undefined' ? extractScriptUrlFromSearch(window.location.search) : null;
  const initialSaved = loadSavedEndpoint();

  const [savedEndpoint, setSavedEndpoint] = useState<SavedEndpointConfig | null>(() => {
    if (initialQueryUrl) {
      return {
        appsScriptUrl: initialQueryUrl,
        spreadsheetTitle: initialSaved?.spreadsheetTitle,
        spreadsheetUrl: initialSaved?.spreadsheetUrl,
        pollIntervalSec: initialSaved?.pollIntervalSec ?? 30,
        lastIdentifier: initialSaved?.lastIdentifier ?? '',
      };
    }
    return initialSaved;
  });

  // Authenticated user session held in memory only
  const [operator, setOperator] = useState<OperatorProfile | null>(null);
  const [connection, setConnection] = useState<SheetConnection | null>(null);
  const [connectNotice, setConnectNotice] = useState<string | null>(null);

  // Live synced data from Google Sheets via Apps Script
  const [invoices, setInvoices] = useState<InvoiceExchange[]>([]);
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [logs, setLogs] = useState<VerificationLog[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [syncingData, setSyncingData] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Confirmation modal & toast
  const [confirmRequest, setConfirmRequest] = useState<ConfirmationRequest | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
    }, 3600);
  }, []);

  const syncFromScript = useCallback(async (conn: SheetConnection, silent = false) => {
    if (silent) {
      setSyncingData(true);
    } else {
      setLoadingData(true);
    }
    setWorkspaceError(null);

    try {
      const snapshot = await fetchWorkspaceData(conn);
      setInvoices(snapshot.invoices);
      setUsers(snapshot.users);
      setLogs(snapshot.logs);
      setConnection((prev) => {
        if (!prev) return prev;
        const nextTitle = snapshot.spreadsheetTitle || prev.spreadsheetTitle;
        const nextUrl = snapshot.spreadsheetUrl || prev.spreadsheetUrl;
        if (nextTitle === prev.spreadsheetTitle && nextUrl === prev.spreadsheetUrl) {
          return prev;
        }
        return { ...prev, spreadsheetTitle: nextTitle, spreadsheetUrl: nextUrl };
      });
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      setWorkspaceError(
        err instanceof Error
          ? err.message
          : 'Gagal menyinkronkan data dari Google Apps Script.'
      );
    } finally {
      setLoadingData(false);
      setSyncingData(false);
    }
  }, []);

  // Real-time background polling while authenticated
  useEffect(() => {
    if (!connection || !operator || connection.pollIntervalSec <= 0) return;
    const timer = window.setInterval(() => {
      void syncFromScript(connection, true);
    }, connection.pollIntervalSec * 1000);
    return () => window.clearInterval(timer);
  }, [connection, operator, syncFromScript]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) {
        window.clearTimeout(toastTimer.current);
      }
    };
  }, []);

  const enterAuthenticatedWorkspace = async (
    appsScriptUrl: string,
    profile: OperatorProfile,
    identifierHint?: string
  ) => {
    const conn: SheetConnection = {
      appsScriptUrl,
      pollIntervalSec: savedEndpoint?.pollIntervalSec ?? 30,
    };
    const snapshot = await fetchWorkspaceData(conn);
    const readyConn: SheetConnection = {
      ...conn,
      spreadsheetTitle: snapshot.spreadsheetTitle || 'Spreadsheet Tukar Faktur',
      spreadsheetUrl: snapshot.spreadsheetUrl || '',
    };

    const nextEndpoint: SavedEndpointConfig = {
      appsScriptUrl: readyConn.appsScriptUrl,
      spreadsheetTitle: readyConn.spreadsheetTitle,
      spreadsheetUrl: readyConn.spreadsheetUrl,
      pollIntervalSec: readyConn.pollIntervalSec,
      lastIdentifier: identifierHint || profile.email || profile.phone || '',
    };

    persistEndpoint(nextEndpoint);
    setSavedEndpoint(nextEndpoint);
    setOperator(profile);
    setConnection(readyConn);
    setInvoices(snapshot.invoices);
    setUsers(snapshot.users);
    setLogs(snapshot.logs);
    setLastSyncedAt(new Date().toISOString());
    setConnectNotice(null);
    showToast(`Selamat datang, ${profile.name} (${profile.role}).`);
  };

  const handleLogin = async (
    appsScriptUrl: string,
    identifier: string,
    password: string
  ) => {
    const authResult = await loginWithAppsScript(appsScriptUrl, identifier, password);
    await enterAuthenticatedWorkspace(appsScriptUrl, authResult.user, identifier);
  };

  const handleRegister = async (
    appsScriptUrl: string,
    input: {
      name: string;
      role: UserRole;
      organization: string;
      phone: string;
      email: string;
      password: string;
    }
  ) => {
    const authResult = await registerWithAppsScript(appsScriptUrl, input);
    await enterAuthenticatedWorkspace(appsScriptUrl, authResult.user, input.email);
  };

  const handleCreateInvoice = (input: InvoiceFormInput) => {
    if (!connection || !operator) return;
    const now = new Date().toISOString();
    const parsedAmount = Number(input.amount.replace(/[^0-9.-]/g, ''));
    const numericAmount = Number.isFinite(parsedAmount)
      ? Math.max(0, Math.round(parsedAmount))
      : 0;
    const maxSeq = invoices.reduce((max, item) => {
      const m = item.receiptNo.match(/-(\d+)$/);
      const num = m ? Number(m[1]) : 0;
      return num > max ? num : max;
    }, invoices.length);
    const receiptNo = generateReceiptNumber(maxSeq, input.exchangeDate);
    const newRecord: InvoiceExchange = {
      id: `EX-${Date.now().toString(36).toUpperCase()}`,
      receiptNo,
      cobNo: input.cobNo.trim(),
      clNo: input.clNo.trim(),
      arNo: input.arNo.trim(),
      invoiceNo: input.invoiceNo.trim(),
      debtorName: input.debtorName.trim(),
      debtorCompany: input.debtorCompany.trim(),
      collectorName: input.collectorName.trim(),
      collectorPhone: input.collectorPhone.trim(),
      amount: numericAmount,
      exchangeDate: input.exchangeDate,
      dueDate: input.dueDate,
      returnedDate: '',
      status: 'Menunggu Ceklis Terima',
      debiturCeklisTerima: false,
      debiturCeklisTerimaOleh: '',
      debiturCeklisTerimaAt: '',
      debiturCeklisBalik: false,
      debiturCeklisBalikOleh: '',
      debiturCeklisBalikAt: '',
      checklist: input.checklist,
      notes: input.notes.trim(),
      updatedAt: now,
    };

    const refLabel = getPrimaryRefLabel(newRecord);
    const logEntry: VerificationLog = {
      id: `LOG-${Date.now().toString(36).toUpperCase()}`,
      invoiceNo: refLabel,
      receiptNo: newRecord.receiptNo,
      actorName: operator.name || newRecord.collectorName,
      actorRole: operator.role,
      action: 'Input Dokumen Collector (COB/CL/AR)',
      previousStatus: 'Baru',
      newStatus: 'Menunggu Ceklis Terima',
      note: newRecord.notes || 'Dokumen diterima collector dari debitur, menunggu ceklis debitur.',
      timestamp: now,
    };

    setConfirmRequest({
      title: 'Simpan Input Dokumen ke Google Sheets?',
      description:
        'Baris baru akan dikirim melalui Google Apps Script ke tab TukarFaktur dan RiwayatVerifikasi agar siap diceklis oleh debitur.',
      details: [
        `Ref Dokumen: ${refLabel}`,
        `Debitur: ${newRecord.debtorCompany} — ${newRecord.debtorName}`,
        `Collector: ${newRecord.collectorName}`,
        `Nominal: ${newRecord.amount > 0 ? formatRupiah(newRecord.amount) : '—'}`,
      ],
      confirmLabel: 'Simpan ke Spreadsheet',
      tone: 'primary',
      onConfirm: async () => {
        try {
          await appendInvoiceRecord(connection, newRecord, logEntry);
          await syncFromScript(connection, true);
          showToast(`Dokumen ${refLabel} tersimpan ke Google Sheets.`);
        } catch (err) {
          setWorkspaceError(
            err instanceof Error ? err.message : 'Gagal menyimpan tukar faktur.'
          );
        }
      },
    });
  };

  const handleQuickCheckStage = (
    invoice: InvoiceExchange,
    stage: 'terima' | 'balik'
  ) => {
    if (!connection || !operator) return;
    const now = new Date().toISOString();
    const todayIso = now.slice(0, 10);
    const checker = operator.name || invoice.debtorName || 'Debitur';
    const refLabel = getPrimaryRefLabel(invoice);

    const nextTerima = true;
    const nextBalik = stage === 'balik' ? true : invoice.debiturCeklisBalik;
    const baseStatus =
      invoice.status === 'Perlu Revisi' ? 'Menunggu Ceklis Terima' : invoice.status;
    const nextStatus = deriveStatusFromDebtorChecklists(nextTerima, nextBalik, baseStatus);

    const updated: InvoiceExchange = {
      ...invoice,
      status: nextStatus,
      returnedDate: stage === 'balik' ? invoice.returnedDate || todayIso : invoice.returnedDate,
      debiturCeklisTerima: true,
      debiturCeklisTerimaOleh: invoice.debiturCeklisTerimaOleh || checker,
      debiturCeklisTerimaAt: invoice.debiturCeklisTerimaAt || now,
      debiturCeklisBalik: nextBalik,
      debiturCeklisBalikOleh:
        stage === 'balik'
          ? checker
          : invoice.debiturCeklisBalikOleh,
      debiturCeklisBalikAt:
        stage === 'balik'
          ? now
          : invoice.debiturCeklisBalikAt,
      updatedAt: now,
    };

    const actionLabel =
      stage === 'terima'
        ? 'Ceklis Terima Dokumen (Debitur)'
        : 'Ceklis Faktur Balik (Debitur)';

    const logEntry: VerificationLog = {
      id: `LOG-${Date.now().toString(36).toUpperCase()}`,
      invoiceNo: refLabel,
      receiptNo: invoice.receiptNo,
      actorName: checker,
      actorRole: operator.role,
      action: actionLabel,
      previousStatus: invoice.status,
      newStatus: nextStatus,
      note:
        stage === 'terima'
          ? `Debitur menceklis penerimaan dokumen ${refLabel}.`
          : `Debitur menceklis faktur balik (${updated.returnedDate}).`,
      timestamp: now,
    };

    setConfirmRequest({
      title:
        stage === 'terima'
          ? `Konfirmasi Ceklis Terima ${refLabel}?`
          : `Konfirmasi Ceklis Faktur Balik ${refLabel}?`,
      description:
        stage === 'terima'
          ? 'Status penerimaan dokumen dari collector akan dicatat sebagai sudah diceklis oleh debitur di Google Sheets.'
          : 'Faktur akan ditandai sudah balik dan diceklis oleh debitur langsung di Google Sheets.',
      details: [
        `Dokumen: ${refLabel}`,
        `Debitur: ${invoice.debtorCompany}`,
        `Status baru: ${nextStatus}`,
        `Diceklis oleh: ${checker}`,
      ],
      confirmLabel: stage === 'terima' ? 'Konfirmasi Ceklis Terima' : 'Konfirmasi Faktur Balik',
      tone: 'primary',
      onConfirm: async () => {
        try {
          await updateInvoiceRecord(connection, updated, logEntry);
          await syncFromScript(connection, true);
          showToast(`${refLabel} diperbarui: ${nextStatus}.`);
        } catch (err) {
          setWorkspaceError(
            err instanceof Error ? err.message : 'Gagal menyimpan ceklis debitur.'
          );
        }
      },
    });
  };

  const handleVerifyInvoice = (
    updated: InvoiceExchange,
    verifierName: string,
    note: string
  ) => {
    if (!connection || !operator) return;
    const prev = invoices.find((i) => i.id === updated.id);
    const refLabel = getPrimaryRefLabel(updated);
    const logEntry: VerificationLog = {
      id: `LOG-${Date.now().toString(36).toUpperCase()}`,
      invoiceNo: refLabel,
      receiptNo: updated.receiptNo,
      actorName: verifierName,
      actorRole: operator.role,
      action: updated.debiturCeklisBalik
        ? 'Ceklis Faktur Balik (Debitur)'
        : updated.debiturCeklisTerima
        ? 'Ceklis Terima Dokumen (Debitur)'
        : 'Pembaruan Verifikasi',
      previousStatus: prev?.status || 'Menunggu Ceklis Terima',
      newStatus: updated.status,
      note: note || `Status diperbarui menjadi ${updated.status}.`,
      timestamp: updated.updatedAt,
    };

    setConfirmRequest({
      title: `Perbarui Ceklis ${refLabel}?`,
      description:
        'Status ceklis terima, ceklis faktur balik, dan kelengkapan dokumen akan diperbarui langsung di Google Sheets melalui Google Apps Script.',
      details: [
        `Dokumen: ${refLabel} (${updated.debtorCompany})`,
        `Status baru: ${updated.status}`,
        `Pemeriksa: ${verifierName}`,
      ],
      confirmLabel: 'Simpan Ceklis',
      tone: 'primary',
      onConfirm: async () => {
        try {
          await updateInvoiceRecord(connection, updated, logEntry);
          await syncFromScript(connection, true);
          showToast(`Ceklis ${refLabel} diperbarui (${updated.status}).`);
        } catch (err) {
          setWorkspaceError(
            err instanceof Error ? err.message : 'Gagal memperbarui verifikasi.'
          );
        }
      },
    });
  };

  const handleDeleteInvoice = (invoice: InvoiceExchange) => {
    if (!connection || !operator) return;
    const now = new Date().toISOString();
    const refLabel = getPrimaryRefLabel(invoice);
    const logEntry: VerificationLog = {
      id: `LOG-${Date.now().toString(36).toUpperCase()}`,
      invoiceNo: refLabel,
      receiptNo: invoice.receiptNo,
      actorName: operator.name || 'Admin Keuangan',
      actorRole: operator.role,
      action: 'Hapus Catatan Faktur',
      previousStatus: invoice.status,
      newStatus: 'Dihapus',
      note: `Catatan dokumen ${refLabel} dihapus dari spreadsheet.`,
      timestamp: now,
    };

    setConfirmRequest({
      title: `Hapus Catatan ${refLabel}?`,
      description:
        'Tindakan ini akan menghapus baris dokumen secara permanen dari tab TukarFaktur di Google Sheets dan tidak dapat dibatalkan.',
      details: [
        `Dokumen: ${refLabel}`,
        `Debitur: ${invoice.debtorCompany}`,
        `Nominal: ${invoice.amount > 0 ? formatRupiah(invoice.amount) : '—'}`,
      ],
      confirmLabel: 'Hapus Permanen',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await deleteInvoiceRecord(connection, invoice, logEntry);
          await syncFromScript(connection, true);
          showToast(`Catatan ${refLabel} telah dihapus dari Google Sheets.`);
        } catch (err) {
          setWorkspaceError(
            err instanceof Error ? err.message : 'Gagal menghapus baris faktur.'
          );
        }
      },
    });
  };

  const handleAddUser = (input: UserFormInput) => {
    if (!connection) return;
    const newUser: DirectoryUser = {
      id: `USR-${Date.now().toString(36).toUpperCase()}`,
      name: input.name.trim(),
      role: input.role,
      organization: input.organization.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      area: input.area.trim(),
      active: true,
      createdAt: new Date().toISOString(),
    };

    setConfirmRequest({
      title: 'Tambahkan Pengguna ke Google Sheets?',
      description:
        'Data pengguna baru akan disimpan secara real-time ke tab Pengguna melalui Google Apps Script.',
      details: [
        `Nama: ${newUser.name} (${newUser.role})`,
        `Perusahaan / Cabang: ${newUser.organization}`,
        `Telepon: ${newUser.phone}`,
      ],
      confirmLabel: 'Simpan Pengguna',
      tone: 'primary',
      onConfirm: async () => {
        try {
          await appendUserRecord(connection, newUser, input.password);
          await syncFromScript(connection, true);
          showToast(`Pengguna "${newUser.name}" disimpan ke Google Sheets.`);
        } catch (err) {
          setWorkspaceError(
            err instanceof Error ? err.message : 'Gagal menyimpan pengguna baru.'
          );
        }
      },
    });
  };

  const handleDeleteUser = (target: DirectoryUser) => {
    if (!connection) return;
    setConfirmRequest({
      title: `Hapus Pengguna "${target.name}"?`,
      description:
        'Baris pengguna ini akan dihapus secara permanen dari tab Pengguna di Google Sheets.',
      details: [`${target.name} · ${target.role}`, target.organization],
      confirmLabel: 'Hapus Pengguna',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await deleteUserRecord(connection, target);
          await syncFromScript(connection, true);
          showToast(`Pengguna "${target.name}" dihapus dari spreadsheet.`);
        } catch (err) {
          setWorkspaceError(
            err instanceof Error ? err.message : 'Gagal menghapus pengguna.'
          );
        }
      },
    });
  };

  const handleChangePollInterval = (seconds: number) => {
    setConnection((prev) => (prev ? { ...prev, pollIntervalSec: seconds } : prev));
    setSavedEndpoint((prev) => {
      if (!prev) return prev;
      const next = { ...prev, pollIntervalSec: seconds };
      persistEndpoint(next);
      return next;
    });
  };

  const handleExportCsv = () => {
    const csv = invoicesToCsv(invoices);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fakturlink-tukar-faktur-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('File CSV berhasil diunduh.');
  };

  const handleSignOut = () => {
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
      toastTimer.current = null;
    }
    setToast(null);
    setOperator(null);
    setConnection(null);
    setInvoices([]);
    setUsers([]);
    setLogs([]);
    setWorkspaceError(null);
    setLastSyncedAt(null);
  };

  const handleSwitchSpreadsheet = () => {
    persistEndpoint(null);
    setSavedEndpoint(null);
    handleSignOut();
  };

  return (
    <>
      {!connection || !operator ? (
        <SignedOutConnect
          initialScriptUrl={savedEndpoint?.appsScriptUrl || ''}
          initialIdentifier={savedEndpoint?.lastIdentifier || ''}
          onLogin={handleLogin}
          onRegister={handleRegister}
          notice={connectNotice}
        />
      ) : (
        <WorkspaceShell
          accountName={operator.name}
          accountOrganization={operator.organization}
          operatorRole={operator.role}
          connection={connection}
          invoices={invoices}
          users={users}
          logs={logs}
          loading={loadingData}
          syncing={syncingData}
          error={workspaceError}
          lastSyncedAt={lastSyncedAt}
          onRefresh={() => void syncFromScript(connection, true)}
          onCreateInvoice={handleCreateInvoice}
          onQuickCheckStage={handleQuickCheckStage}
          onVerifyInvoice={handleVerifyInvoice}
          onDeleteInvoice={handleDeleteInvoice}
          onAddUser={handleAddUser}
          onDeleteUser={handleDeleteUser}
          onChangePollInterval={handleChangePollInterval}
          onSwitchSpreadsheet={handleSwitchSpreadsheet}
          onExportCsv={handleExportCsv}
          onSignOut={handleSignOut}
        />
      )}

      <ConfirmDialog
        request={confirmRequest}
        onClose={() => setConfirmRequest(null)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </>
  );
}
