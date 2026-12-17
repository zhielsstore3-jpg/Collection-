import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  FileText,
  GitBranch,
  History,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import type {
  DirectoryUser,
  ExchangeStatus,
  InvoiceExchange,
  InvoiceFilters,
  InvoiceFormInput,
  SheetConnection,
  UserFormInput,
  UserRole,
  VerificationLog,
} from '../types/invoice';
import {
  EXCHANGE_STATUSES,
  computeDashboardStats,
  filterInvoices,
  formatDateId,
  formatRupiah,
  getChecklistProgress,
  getPrimaryRefLabel,
} from '../utils/invoiceLogic';
import { InvoiceFormModal } from './InvoiceFormModal';
import { VerificationDrawer } from './VerificationDrawer';
import { UsersDirectoryView } from './UsersDirectoryView';
import { DeployGuideView } from './DeployGuideView';

type ActiveNav = 'invoices' | 'verify-queue' | 'users' | 'audit' | 'deploy';

interface WorkspaceShellProps {
  accountName: string;
  accountOrganization?: string;
  operatorRole: UserRole;
  connection: SheetConnection;
  invoices: InvoiceExchange[];
  users: DirectoryUser[];
  logs: VerificationLog[];
  loading: boolean;
  syncing: boolean;
  error: string | null;
  lastSyncedAt: string | null;
  onRefresh: () => void;
  onCreateInvoice: (input: InvoiceFormInput) => void;
  onQuickCheckStage: (invoice: InvoiceExchange, stage: 'terima' | 'balik') => void;
  onVerifyInvoice: (
    updated: InvoiceExchange,
    verifierName: string,
    note: string
  ) => void;
  onDeleteInvoice: (invoice: InvoiceExchange) => void;
  onAddUser: (input: UserFormInput) => void;
  onDeleteUser: (user: DirectoryUser) => void;
  onChangePollInterval: (seconds: number) => void;
  onSwitchSpreadsheet: () => void;
  onExportCsv: () => void;
  onSignOut: () => void;
}

function getStatusTextClass(status: ExchangeStatus): string {
  switch (status) {
    case 'Faktur Balik (Diceklis Debitur)':
      return 'text-emerald-700';
    case 'Diceklis Debitur (Terima)':
      return 'text-blue-700';
    case 'Lunas':
      return 'text-slate-700';
    case 'Perlu Revisi':
      return 'text-red-700';
    case 'Menunggu Ceklis Terima':
    default:
      return 'text-amber-700';
  }
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  accountName,
  accountOrganization,
  operatorRole,
  connection,
  invoices,
  users,
  logs,
  loading,
  syncing,
  error,
  lastSyncedAt,
  onRefresh,
  onCreateInvoice,
  onQuickCheckStage,
  onVerifyInvoice,
  onDeleteInvoice,
  onAddUser,
  onDeleteUser,
  onChangePollInterval,
  onSwitchSpreadsheet,
  onExportCsv,
  onSignOut,
}) => {
  const [activeNav, setActiveNav] = useState<ActiveNav>(
    operatorRole === 'Debitur' ? 'verify-queue' : 'invoices'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [filters, setFilters] = useState<InvoiceFilters>({
    query: '',
    status: 'Semua',
    sortBy: 'updated_desc',
  });

  const canCreateInvoice = operatorRole === 'Collector' || operatorRole === 'Admin Keuangan';
  const canCheckAsDebtor = operatorRole === 'Debitur' || operatorRole === 'Admin Keuangan';

  const stats = useMemo(() => computeDashboardStats(invoices), [invoices]);

  const displayedInvoices = useMemo(() => {
    const baseList =
      activeNav === 'verify-queue'
        ? invoices.filter(
            (i) =>
              i.status === 'Menunggu Ceklis Terima' ||
              i.status === 'Diceklis Debitur (Terima)' ||
              i.status === 'Perlu Revisi'
          )
        : invoices;

    return filterInvoices(baseList, filters);
  }, [invoices, activeNav, filters]);

  const selectedInvoice = useMemo(
    () => invoices.find((i) => i.id === selectedInvoiceId) || null,
    [invoices, selectedInvoiceId]
  );

  const navItems: Array<{
    id: ActiveNav;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'invoices', label: 'Daftar Tukar Faktur', icon: FileText, count: invoices.length },
    {
      id: 'verify-queue',
      label: 'Antrean Ceklis Debitur',
      icon: ClipboardCheck,
      count: stats.waitingTerimaCount + stats.waitingBalikCount + stats.revisionCount,
    },
    { id: 'users', label: 'Data Pengguna', icon: Users, count: users.length },
    { id: 'audit', label: 'Riwayat Audit', icon: History, count: logs.length },
    { id: 'deploy', label: 'Deploy & Koneksi', icon: GitBranch },
  ];

  const currentBreadcrumb =
    navItems.find((n) => n.id === activeNav)?.label || 'Daftar Tukar Faktur';

  const lastSyncedFormatted = lastSyncedAt
    ? new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date(lastSyncedAt))
    : 'Belum sinkron';

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            FakturLink
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu navigasi"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-200 px-5 py-3.5">
          <p className="text-[11px] font-medium text-slate-500">Database Spreadsheet</p>
          <p className="mt-0.5 truncate text-xs font-semibold text-slate-900">
            {connection.spreadsheetTitle || 'Google Sheets Aktif'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
            Sinkron: {lastSyncedFormatted}
          </p>
        </div>

        <nav aria-label="Menu workspace" className="space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveNav(item.id);
                  setMobileMenuOpen(false);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-50 text-teal-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-200 p-4">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-slate-900">{accountName}</p>
          <p className="mt-0.5 truncate text-[11px] text-slate-500">
            {operatorRole}
            {accountOrganization ? ` · ${accountOrganization}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Keluar Akun
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] bg-white shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Contextual Top Header */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline">FakturLink</span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-display text-sm font-semibold text-slate-900 sm:text-base">
                {currentBreadcrumb}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={syncing}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {syncing ? 'Menyinkronkan...' : 'Sinkronkan'}
              </span>
            </button>

            {canCreateInvoice && (
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Catat Faktur</span>
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={onRefresh}
                className="whitespace-nowrap rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-800 hover:bg-red-100"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {/* INVOICES & DEBITUR CHECKLIST QUEUE VIEWS */}
          {(activeNav === 'invoices' || activeNav === 'verify-queue') && (
            <div className="space-y-6">
              {/* 4-column flat hairline KPI strip */}
              <section
                aria-label="Ringkasan alur tukar faktur"
                className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
              >
                <div className="p-4 sm:border-b sm:border-r lg:border-b-0 lg:border-r-0">
                  <p className="text-xs font-medium text-slate-500">Total Dokumen Tercatat</p>
                  <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-slate-900">
                    {stats.totalCount} dokumen
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                    {formatRupiah(stats.totalAmount)}
                  </p>
                </div>

                <div className="p-4 sm:border-b lg:border-b-0">
                  <p className="text-xs font-medium text-slate-500">Menunggu Ceklis Terima</p>
                  <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-amber-700">
                    {stats.waitingTerimaCount} dokumen
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                    {formatRupiah(stats.waitingTerimaAmount)}
                  </p>
                </div>

                <div className="p-4 sm:border-r lg:border-r-0">
                  <p className="text-xs font-medium text-slate-500">Menunggu Faktur Balik</p>
                  <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-blue-700">
                    {stats.waitingBalikCount} dokumen
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                    {formatRupiah(stats.waitingBalikAmount)}
                  </p>
                </div>

                <div className="p-4">
                  <p className="text-xs font-medium text-slate-500">Faktur Balik Selesai</p>
                  <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-emerald-700">
                    {stats.completedBalikCount} selesai
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                    {stats.revisionCount} perlu revisi
                  </p>
                </div>
              </section>

              {/* Toolbar: Search, Status Filter, Sort */}
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="relative w-full md:max-w-sm">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={filters.query}
                    onChange={(e) => setFilters((p) => ({ ...p, query: e.target.value }))}
                    placeholder="Cari No. COB, CL, AR, faktur, debitur, collector..."
                    aria-label="Cari dokumen tukar faktur"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeNav === 'invoices' && (
                    <div>
                      <label htmlFor="filter-status" className="sr-only">
                        Filter status
                      </label>
                      <select
                        id="filter-status"
                        value={filters.status}
                        onChange={(e) =>
                          setFilters((p) => ({
                            ...p,
                            status: e.target.value as ExchangeStatus | 'Semua',
                          }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="Semua">Semua Status</option>
                        {EXCHANGE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label htmlFor="sort-invoices" className="sr-only">
                      Urutkan daftar
                    </label>
                    <select
                      id="sort-invoices"
                      value={filters.sortBy}
                      onChange={(e) =>
                        setFilters((p) => ({
                          ...p,
                          sortBy: e.target.value as InvoiceFilters['sortBy'],
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-teal-700 focus:outline-none"
                    >
                      <option value="updated_desc">Terbaru Diperbarui</option>
                      <option value="due_asc">Jatuh Tempo Terdekat</option>
                      <option value="amount_desc">Nominal Terbesar</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Main Data Table / Responsive Ledger List */}
              <div className="rounded-xl border border-slate-200 bg-white">
                {loading ? (
                  <div className="divide-y divide-slate-200 p-4" aria-label="Memuat data">
                    {[1, 2, 3, 4].map((row) => (
                      <div key={row} className="flex items-center justify-between gap-4 py-3.5">
                        <div className="h-4 w-36 rounded bg-slate-100" />
                        <div className="h-4 w-44 rounded bg-slate-100" />
                        <div className="hidden h-4 w-28 rounded bg-slate-100 sm:block" />
                        <div className="h-4 w-24 rounded bg-slate-100" />
                      </div>
                    ))}
                  </div>
                ) : displayedInvoices.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                    <FileSpreadsheet className="h-9 w-9 text-slate-300" aria-hidden="true" />
                    <h2 className="mt-3 font-display text-base font-semibold text-slate-900">
                      {invoices.length === 0
                        ? 'Spreadsheet Tukar Faktur masih kosong'
                        : activeNav === 'verify-queue'
                        ? 'Semua dokumen sudah selesai diceklis debitur'
                        : 'Tidak ada dokumen yang sesuai pencarian'}
                    </h2>
                    <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
                      {invoices.length === 0
                        ? 'Collector dapat menginput No. COB, CL, atau AR saat menerima dokumen. Data langsung tersimpan ke Google Sheets untuk diceklis debitur.'
                        : 'Ubah filter status atau kata kunci untuk menampilkan catatan lainnya.'}
                    </p>
                    {invoices.length === 0 && canCreateInvoice && (
                      <button
                        type="button"
                        onClick={() => setShowNewModal(true)}
                        className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Catat Dokumen Pertama
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Desktop High-Density Table */}
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                            <th className="px-4 py-3">No. COB / CL / AR</th>
                            <th className="px-4 py-3">Debitur &amp; Collector</th>
                            <th className="px-4 py-3 text-right">Nominal</th>
                            <th className="px-4 py-3">Ceklis Terima (Debitur)</th>
                            <th className="px-4 py-3">Ceklis Balik Faktur</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Tindakan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {displayedInvoices.map((inv) => {
                            const docProgress = getChecklistProgress(inv.checklist);
                            const refLabel = getPrimaryRefLabel(inv);
                            return (
                              <tr
                                key={inv.id}
                                className="transition-colors hover:bg-slate-50/90"
                              >
                                <td className="px-4 py-3 align-top">
                                  <div className="space-y-0.5 font-mono text-xs font-semibold text-slate-900">
                                    {inv.cobNo && <p className="whitespace-nowrap">COB: {inv.cobNo}</p>}
                                    {inv.clNo && <p className="whitespace-nowrap">CL: {inv.clNo}</p>}
                                    {inv.arNo && <p className="whitespace-nowrap">AR: {inv.arNo}</p>}
                                    {!inv.cobNo && !inv.clNo && !inv.arNo && (
                                      <p className="whitespace-nowrap">{inv.invoiceNo || inv.receiptNo}</p>
                                    )}
                                  </div>
                                  <p className="mt-1 whitespace-nowrap font-mono text-[11px] text-slate-500">
                                    {inv.invoiceNo ? `${inv.invoiceNo} · ` : ''}
                                    {inv.receiptNo}
                                  </p>
                                </td>

                                <td className="px-4 py-3 align-top">
                                  <p className="text-xs font-semibold text-slate-900">
                                    {inv.debtorCompany}
                                  </p>
                                  <p className="mt-0.5 text-xs text-slate-500">
                                    PIC: {inv.debtorName}
                                  </p>
                                  <p className="mt-1 text-[11px] text-slate-500">
                                    Collector: {inv.collectorName} ·{' '}
                                    <span className="font-mono tabular-nums">
                                      {formatDateId(inv.exchangeDate)}
                                    </span>
                                  </p>
                                </td>

                                <td className="px-4 py-3 text-right align-top">
                                  <p className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                                    {inv.amount > 0 ? formatRupiah(inv.amount) : '—'}
                                  </p>
                                  <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-500">
                                    {docProgress.completed}/{docProgress.total} lampiran
                                  </p>
                                </td>

                                <td className="px-4 py-3 align-top">
                                  {inv.debiturCeklisTerima ? (
                                    <div>
                                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                        Sudah Ceklis
                                      </span>
                                      {inv.debiturCeklisTerimaOleh && (
                                        <p className="mt-0.5 text-[11px] text-slate-500">
                                          oleh {inv.debiturCeklisTerimaOleh}
                                        </p>
                                      )}
                                    </div>
                                  ) : canCheckAsDebtor ? (
                                    <button
                                      type="button"
                                      onClick={() => onQuickCheckStage(inv, 'terima')}
                                      aria-label={`Ceklis Terima ${refLabel}`}
                                      className="whitespace-nowrap rounded-lg border border-teal-700 bg-teal-50/70 px-2.5 py-1 text-xs font-semibold text-teal-900 transition-colors hover:bg-teal-100"
                                    >
                                      Ceklis Terima
                                    </button>
                                  ) : (
                                    <span className="text-xs text-amber-700">
                                      Menunggu ceklis debitur
                                    </span>
                                  )}
                                </td>

                                <td className="px-4 py-3 align-top">
                                  {inv.debiturCeklisBalik ? (
                                    <div>
                                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                        Faktur Balik
                                      </span>
                                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                                        {formatDateId(inv.returnedDate)}
                                        {inv.debiturCeklisBalikOleh
                                          ? ` · ${inv.debiturCeklisBalikOleh}`
                                          : ''}
                                      </p>
                                    </div>
                                  ) : inv.debiturCeklisTerima ? (
                                    canCheckAsDebtor ? (
                                      <button
                                        type="button"
                                        onClick={() => onQuickCheckStage(inv, 'balik')}
                                        aria-label={`Ceklis Balik ${refLabel}`}
                                        className="whitespace-nowrap rounded-lg border border-blue-700 bg-blue-50/70 px-2.5 py-1 text-xs font-semibold text-blue-900 transition-colors hover:bg-blue-100"
                                      >
                                        Ceklis Balik
                                      </button>
                                    ) : (
                                      <span className="text-xs text-blue-700">
                                        Menunggu balik debitur
                                      </span>
                                    )
                                  ) : (
                                    <span className="text-xs text-slate-400">
                                      Menunggu terima
                                    </span>
                                  )}
                                </td>

                                <td className="px-4 py-3 align-top">
                                  <span
                                    className={`text-xs font-semibold ${getStatusTextClass(
                                      inv.status
                                    )}`}
                                  >
                                    {inv.status}
                                  </span>
                                  {inv.dueDate && (
                                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                                      JT {formatDateId(inv.dueDate)}
                                    </p>
                                  )}
                                </td>

                                <td className="px-4 py-3 text-right align-top">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedInvoiceId(inv.id)}
                                    aria-label={`Detail ${refLabel}`}
                                    className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-teal-700 hover:text-teal-800"
                                  >
                                    Detail
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Stacked Hairline Ledger Rows */}
                    <div className="divide-y divide-slate-200 md:hidden">
                      {displayedInvoices.map((inv) => {
                        const refLabel = getPrimaryRefLabel(inv);
                        return (
                          <div key={inv.id} className="space-y-2.5 p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-mono text-xs font-semibold text-slate-900">
                                  {refLabel}
                                </p>
                                <p className="text-sm font-semibold text-slate-900">
                                  {inv.debtorCompany}
                                </p>
                                <p className="text-xs text-slate-500">
                                  PIC: {inv.debtorName} · Collector: {inv.collectorName}
                                </p>
                              </div>
                              <p className="whitespace-nowrap font-mono text-sm font-semibold tabular-nums text-slate-900">
                                {inv.amount > 0 ? formatRupiah(inv.amount) : '—'}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                              <span
                                className={`font-semibold ${getStatusTextClass(inv.status)}`}
                              >
                                {inv.status}
                              </span>

                              <div className="flex flex-wrap items-center gap-2">
                                {canCheckAsDebtor && !inv.debiturCeklisTerima && (
                                  <button
                                    type="button"
                                    onClick={() => onQuickCheckStage(inv, 'terima')}
                                    className="rounded-lg border border-teal-700 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-900"
                                  >
                                    Ceklis Terima
                                  </button>
                                )}
                                {canCheckAsDebtor &&
                                  inv.debiturCeklisTerima &&
                                  !inv.debiturCeklisBalik && (
                                    <button
                                      type="button"
                                      onClick={() => onQuickCheckStage(inv, 'balik')}
                                      className="rounded-lg border border-blue-700 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-900"
                                    >
                                      Ceklis Balik
                                    </button>
                                  )}
                                <button
                                  type="button"
                                  onClick={() => setSelectedInvoiceId(inv.id)}
                                  aria-label={`Detail ${refLabel}`}
                                  className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-800 hover:border-teal-700 hover:text-teal-800"
                                >
                                  Detail
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* USERS DIRECTORY VIEW */}
          {activeNav === 'users' && (
            <UsersDirectoryView
              users={users}
              loading={loading}
              onAddUser={onAddUser}
              onDeleteUser={onDeleteUser}
            />
          )}

          {/* AUDIT TRAIL VIEW */}
          {activeNav === 'audit' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Riwayat Audit Verifikasi
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Rekaman kronologis dari tab{' '}
                  <span className="font-mono text-xs">RiwayatVerifikasi</span> di Google
                  Sheets.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white">
                {logs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                    <Clock className="h-8 w-8 text-slate-300" aria-hidden="true" />
                    <p className="mt-3 font-display text-sm font-semibold text-slate-900">
                      Belum ada riwayat verifikasi
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Setiap pencatatan COB/CL/AR dan ceklis debitur akan muncul otomatis di
                      sini.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {[...logs].reverse().map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-semibold text-slate-900">
                              {log.invoiceNo}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-medium text-slate-800">{log.action}</span>
                            {log.newStatus && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">
                                  →
                                </span>
                                <span className="font-semibold text-teal-800">
                                  {log.newStatus}
                                </span>
                              </>
                            )}
                          </div>
                          {log.note && (
                            <p className="mt-1 text-xs text-slate-600">{log.note}</p>
                          )}
                        </div>
                        <div className="shrink-0 text-left sm:text-right">
                          <p className="text-xs font-medium text-slate-700">
                            {log.actorName} ({log.actorRole})
                          </p>
                          <p className="font-mono text-[11px] tabular-nums text-slate-500">
                            {log.timestamp
                              ? new Intl.DateTimeFormat('id-ID', {
                                  dateStyle: 'medium',
                                  timeStyle: 'short',
                                }).format(new Date(log.timestamp))
                              : '—'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* GITHUB DEPLOY & CONNECTION SETTINGS VIEW */}
          {activeNav === 'deploy' && (
            <DeployGuideView
              connection={connection}
              onChangePollInterval={onChangePollInterval}
              onSwitchSpreadsheet={onSwitchSpreadsheet}
              onExportCsv={onExportCsv}
              invoiceCount={invoices.length}
            />
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <InvoiceFormModal
        open={showNewModal}
        users={users}
        defaultCollectorName={accountName}
        onClose={() => setShowNewModal(false)}
        onSubmitValid={(input) => {
          setShowNewModal(false);
          onCreateInvoice(input);
        }}
      />

      <VerificationDrawer
        invoice={selectedInvoice}
        verifierDefaultName={accountName}
        operatorRole={operatorRole}
        onClose={() => setSelectedInvoiceId(null)}
        onSubmitVerification={(updated, verifierName, note) => {
          onVerifyInvoice(updated, verifierName, note);
        }}
        onRequestDelete={(inv) => {
          onDeleteInvoice(inv);
        }}
      />
    </div>
  );
};
