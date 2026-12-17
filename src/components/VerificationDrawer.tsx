import React, { useEffect, useState } from 'react';
import { Printer, Trash2, X } from 'lucide-react';
import type {
  DocumentChecklist,
  ExchangeStatus,
  InvoiceExchange,
  UserRole,
} from '../types/invoice';
import {
  DOCUMENT_CHECKLIST_ITEMS,
  EXCHANGE_STATUSES,
  deriveStatusFromDebtorChecklists,
  formatDateId,
  formatRupiah,
  getChecklistProgress,
  getPrimaryRefLabel,
  validateVerificationInput,
} from '../utils/invoiceLogic';

interface VerificationDrawerProps {
  invoice: InvoiceExchange | null;
  verifierDefaultName: string;
  operatorRole?: UserRole;
  onClose: () => void;
  onSubmitVerification: (
    updated: InvoiceExchange,
    verifierName: string,
    note: string
  ) => void;
  onRequestDelete: (invoice: InvoiceExchange) => void;
}

const getTodayIso = () => new Date().toISOString().slice(0, 10);

export const VerificationDrawer: React.FC<VerificationDrawerProps> = ({
  invoice,
  verifierDefaultName,
  operatorRole = 'Debitur',
  onClose,
  onSubmitVerification,
  onRequestDelete,
}) => {
  const [viewMode, setViewMode] = useState<'verify' | 'receipt'>('verify');
  const [debiturCeklisTerima, setDebiturCeklisTerima] = useState(false);
  const [debiturCeklisBalik, setDebiturCeklisBalik] = useState(false);
  const [returnedDate, setReturnedDate] = useState('');
  const [checklist, setChecklist] = useState<DocumentChecklist>({
    fakturAsli: false,
    fakturPajak: false,
    suratJalan: false,
    purchaseOrder: false,
    kwitansiMaterai: false,
  });
  const [status, setStatus] = useState<ExchangeStatus>('Menunggu Ceklis Terima');
  const [verifierName, setVerifierName] = useState(verifierDefaultName);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!invoice) return;
    setDebiturCeklisTerima(invoice.debiturCeklisTerima);
    setDebiturCeklisBalik(invoice.debiturCeklisBalik);
    setReturnedDate(invoice.returnedDate || '');
    setChecklist({ ...invoice.checklist });
    setStatus(invoice.status);
    setVerifierName(
      invoice.debiturCeklisBalikOleh ||
        invoice.debiturCeklisTerimaOleh ||
        invoice.debtorName ||
        verifierDefaultName
    );
    setNote(invoice.notes || '');
    setError(null);
    setViewMode('verify');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoice?.id, invoice?.updatedAt, verifierDefaultName]);

  if (!invoice) return null;

  const isDebtorReadOnly = operatorRole === 'Collector';

  const progress = getChecklistProgress(checklist);
  const refLabel = getPrimaryRefLabel(invoice);

  const handleToggleTerima = (checked: boolean) => {
    const nextBalik = checked ? debiturCeklisBalik : false;
    setDebiturCeklisTerima(checked);
    if (!checked) {
      setDebiturCeklisBalik(false);
      setReturnedDate('');
    }
    setStatus((prev) => deriveStatusFromDebtorChecklists(checked, nextBalik, prev));
    setError(null);
  };

  const handleToggleBalik = (checked: boolean) => {
    const nextTerima = checked ? true : debiturCeklisTerima;
    setDebiturCeklisTerima(nextTerima);
    setDebiturCeklisBalik(checked);
    if (checked && !returnedDate) {
      setReturnedDate(getTodayIso());
    }
    setStatus((prev) => deriveStatusFromDebtorChecklists(nextTerima, checked, prev));
    setError(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (isDebtorReadOnly) return;
    const validationErr = validateVerificationInput(
      status,
      debiturCeklisTerima,
      debiturCeklisBalik,
      returnedDate,
      note
    );
    if (validationErr) {
      setError(validationErr);
      return;
    }
    if (!verifierName.trim()) {
      setError('Nama debitur / pemeriksa wajib diisi.');
      return;
    }

    const now = new Date().toISOString();
    const checker = verifierName.trim();
    const updated: InvoiceExchange = {
      ...invoice,
      status,
      returnedDate: debiturCeklisBalik ? returnedDate : '',
      debiturCeklisTerima,
      debiturCeklisTerimaOleh: debiturCeklisTerima
        ? invoice.debiturCeklisTerimaOleh || checker
        : '',
      debiturCeklisTerimaAt: debiturCeklisTerima
        ? invoice.debiturCeklisTerimaAt || now
        : '',
      debiturCeklisBalik,
      debiturCeklisBalikOleh: debiturCeklisBalik
        ? invoice.debiturCeklisBalikOleh || checker
        : '',
      debiturCeklisBalikAt: debiturCeklisBalik
        ? invoice.debiturCeklisBalikAt || now
        : '',
      checklist,
      notes: note.trim(),
      updatedAt: now,
    };

    onSubmitVerification(updated, checker, note.trim());
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-drawer-title"
    >
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="no-print flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <p className="font-mono text-xs text-slate-500">{invoice.receiptNo}</p>
            <h2
              id="verify-drawer-title"
              className="truncate font-display text-lg font-bold text-slate-900"
            >
              Ceklis Debitur · {refLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel verifikasi"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-3">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('verify')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'verify'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ceklis & Verifikasi
            </button>
            <button
              type="button"
              onClick={() => setViewMode('receipt')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'receipt'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tanda Terima (TTTF)
            </button>
          </div>

          <button
            type="button"
            onClick={() => onRequestDelete(invoice)}
            aria-label={`Hapus catatan ${refLabel}`}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Hapus Baris
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {viewMode === 'verify' ? (
            <form onSubmit={handleSave} className="space-y-6" noValidate>
              {/* Summary Grid: COB / CL / AR & Parties */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-slate-200 pb-5 text-sm">
                <div className="col-span-2 grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div>
                    <p className="text-[11px] text-slate-500">No. COB</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900">
                      {invoice.cobNo || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">No. CL</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900">
                      {invoice.clNo || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">No. AR</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900">
                      {invoice.arNo || '—'}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Debitur</p>
                  <p className="mt-0.5 font-semibold text-slate-900">{invoice.debtorCompany}</p>
                  <p className="text-xs text-slate-600">PIC: {invoice.debtorName}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Collector Penerima</p>
                  <p className="mt-0.5 font-semibold text-slate-900">{invoice.collectorName}</p>
                  <p className="font-mono text-xs text-slate-600">
                    {invoice.collectorPhone || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">No. Faktur & Nominal</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                    {invoice.amount > 0 ? formatRupiah(invoice.amount) : '—'}
                  </p>
                  {invoice.invoiceNo && (
                    <p className="font-mono text-xs text-slate-500">{invoice.invoiceNo}</p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-slate-500">Tgl Terima / Jatuh Tempo</p>
                  <p className="mt-0.5 font-mono text-xs text-slate-800 tabular-nums">
                    {formatDateId(invoice.exchangeDate)} · JT {formatDateId(invoice.dueDate)}
                  </p>
                </div>
              </div>

              {/* 2-Stage Debtor Checklist (Primary Workflow) */}
              <fieldset className="space-y-3" disabled={isDebtorReadOnly}>
                <legend className="text-xs font-semibold text-slate-900">
                  Ceklis Persetujuan Debitur (2 Tahap)
                </legend>
                {isDebtorReadOnly && (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    Ceklis tahap terima dan faktur balik hanya dapat dilakukan menggunakan akun{' '}
                    <strong>Debitur</strong> atau <strong>Admin Keuangan</strong>.
                  </p>
                )}

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={debiturCeklisTerima}
                    onChange={(e) => handleToggleTerima(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      Tahap 1 · Ceklis Debitur (Saat Dokumen Diterima Collector)
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      Debitur memverifikasi bahwa No. COB / CL / AR yang diinput collector
                      benar dan dokumen telah diserahkan.
                    </p>
                    {invoice.debiturCeklisTerimaOleh && (
                      <p className="mt-1 font-mono text-[11px] text-emerald-700">
                        Diceklis oleh {invoice.debiturCeklisTerimaOleh}
                      </p>
                    )}
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={debiturCeklisBalik}
                    onChange={(e) => handleToggleBalik(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      Tahap 2 · Ceklis Debitur (Ketika Faktur Balik)
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      Centang setelah faktur kembali ke debitur / proses tukar faktur balik
                      selesai diverifikasi.
                    </p>
                    {invoice.debiturCeklisBalikOleh && (
                      <p className="mt-1 font-mono text-[11px] text-emerald-700">
                        Faktur balik diceklis oleh {invoice.debiturCeklisBalikOleh}
                      </p>
                    )}
                  </div>
                </label>

                {debiturCeklisBalik && (
                  <div>
                    <label
                      htmlFor="verify-return-date"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Tanggal Faktur Balik *
                    </label>
                    <input
                      id="verify-return-date"
                      type="date"
                      value={returnedDate}
                      onChange={(e) => {
                        setReturnedDate(e.target.value);
                        setError(null);
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                )}
              </fieldset>

              {/* Physical Document Attachment Checklist */}
              <fieldset className="border-t border-slate-200 pt-4" disabled={isDebtorReadOnly}>
                <div className="flex items-center justify-between">
                  <legend className="text-xs font-semibold text-slate-800">
                    Kelengkapan Lampiran ({progress.completed}/{progress.total})
                  </legend>
                </div>

                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {DOCUMENT_CHECKLIST_ITEMS.map((doc) => (
                    <label
                      key={doc.key}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 transition-colors hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={checklist[doc.key]}
                        onChange={(e) => {
                          setChecklist((prev) => ({
                            ...prev,
                            [doc.key]: e.target.checked,
                          }));
                          setError(null);
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                      />
                      <span className="text-xs font-medium text-slate-800">{doc.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {/* Status & Sign-off */}
              <div className="space-y-4 border-t border-slate-200 pt-4">
                <fieldset className="space-y-4" disabled={isDebtorReadOnly}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="verify-status"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Status Proses
                    </label>
                    <select
                      id="verify-status"
                      value={status}
                      onChange={(e) => {
                        const next = e.target.value as ExchangeStatus;
                        setStatus(next);
                        if (next === 'Diceklis Debitur (Terima)') {
                          setDebiturCeklisTerima(true);
                          setDebiturCeklisBalik(false);
                        } else if (next === 'Faktur Balik (Diceklis Debitur)') {
                          setDebiturCeklisTerima(true);
                          setDebiturCeklisBalik(true);
                          if (!returnedDate) setReturnedDate(getTodayIso());
                        }
                        setError(null);
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-700 focus:outline-none"
                    >
                      {EXCHANGE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="verify-by"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Nama Debitur / Pemeriksa *
                    </label>
                    <input
                      id="verify-by"
                      type="text"
                      value={verifierName}
                      onChange={(e) => {
                        setVerifierName(e.target.value);
                        setError(null);
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="verify-note"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Catatan Verifikasi {status === 'Perlu Revisi' ? '(Wajib diisi)' : ''}
                  </label>
                  <textarea
                    id="verify-note"
                    rows={2}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      setError(null);
                    }}
                    placeholder="Contoh: No. COB dan faktur sesuai, faktur sudah kembali ke bagian finance."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                </fieldset>

                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                  >
                    {error}
                  </p>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    {isDebtorReadOnly ? 'Tutup' : 'Batal'}
                  </button>
                  {!isDebtorReadOnly && (
                    <button
                      type="submit"
                      className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                    >
                      Simpan Ceklis Debitur
                    </button>
                  )}
                </div>
              </div>
            </form>
          ) : (
            /* Printable Tanda Terima Tukar Faktur (TTTF) */
            <div className="space-y-6">
              <div className="rounded-lg border border-slate-300 bg-white p-6">
                <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                  <div>
                    <p className="font-display text-base font-bold text-slate-900">
                      TANDA TERIMA TUKAR FAKTUR
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-slate-600">
                      No. {invoice.receiptNo}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Status</p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-900">
                      {invoice.status}
                    </p>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <dt className="text-slate-500">No. COB / CL / AR</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                      {refLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">No. Faktur & Nominal</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900">
                      {invoice.invoiceNo || '—'} ·{' '}
                      {invoice.amount > 0 ? formatRupiah(invoice.amount) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Debitur</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">
                      {invoice.debtorCompany} ({invoice.debtorName})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Collector</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">
                      {invoice.collectorName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Ceklis Terima (Debitur)</dt>
                    <dd className="mt-0.5 font-mono text-slate-800">
                      {invoice.debiturCeklisTerima
                        ? `Sudah Ceklis (${invoice.debiturCeklisTerimaOleh})`
                        : 'Belum Diceklis'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Ceklis Faktur Balik (Debitur)</dt>
                    <dd className="mt-0.5 font-mono text-slate-800">
                      {invoice.debiturCeklisBalik
                        ? `Sudah Balik ${formatDateId(invoice.returnedDate)}`
                        : 'Belum Balik'}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 border-t border-slate-200 pt-4">
                  <p className="text-xs font-semibold text-slate-800">
                    Lampiran Dokumen Fisik
                  </p>
                  <ul className="mt-2 grid grid-cols-2 gap-1.5 text-xs text-slate-700">
                    {DOCUMENT_CHECKLIST_ITEMS.map((doc) => (
                      <li key={doc.key} className="flex items-center gap-2">
                        <span className="font-mono font-semibold">
                          {invoice.checklist[doc.key] ? '[✓]' : '[ ]'}
                        </span>
                        <span>{doc.shortLabel}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {invoice.notes && (
                  <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Catatan: </span>
                    {invoice.notes}
                  </div>
                )}

                <div className="mt-8 grid grid-cols-2 gap-6 border-t border-slate-200 pt-6 text-center text-xs">
                  <div>
                    <p className="text-slate-500">Collector</p>
                    <div className="mt-10 border-b border-slate-300" />
                    <p className="mt-1.5 font-medium text-slate-900">{invoice.collectorName}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Ceklis Debitur</p>
                    <div className="mt-10 border-b border-slate-300" />
                    <p className="mt-1.5 font-medium text-slate-900">
                      {invoice.debiturCeklisBalikOleh ||
                        invoice.debiturCeklisTerimaOleh ||
                        invoice.debtorName}
                    </p>
                  </div>
                </div>
              </div>

              <div className="no-print flex justify-end">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Cetak Tanda Terima
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
