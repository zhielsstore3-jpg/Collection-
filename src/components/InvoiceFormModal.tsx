import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { DirectoryUser, InvoiceFormInput } from '../types/invoice';
import { DOCUMENT_CHECKLIST_ITEMS, validateInvoiceInput } from '../utils/invoiceLogic';

interface InvoiceFormModalProps {
  open: boolean;
  users: DirectoryUser[];
  defaultCollectorName: string;
  onClose: () => void;
  onSubmitValid: (input: InvoiceFormInput) => void;
}

const getTodayIso = () => new Date().toISOString().slice(0, 10);
const getPlusDaysIso = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const createInitialForm = (defaultCollectorName: string): InvoiceFormInput => ({
  cobNo: '',
  clNo: '',
  arNo: '',
  invoiceNo: '',
  debtorName: '',
  debtorCompany: '',
  collectorName: defaultCollectorName,
  collectorPhone: '',
  amount: '',
  exchangeDate: getTodayIso(),
  dueDate: getPlusDaysIso(14),
  notes: '',
  checklist: {
    fakturAsli: true,
    fakturPajak: true,
    suratJalan: true,
    purchaseOrder: false,
    kwitansiMaterai: true,
  },
});

export const InvoiceFormModal: React.FC<InvoiceFormModalProps> = ({
  open,
  users,
  defaultCollectorName,
  onClose,
  onSubmitValid,
}) => {
  const [form, setForm] = useState<InvoiceFormInput>(() =>
    createInitialForm(defaultCollectorName)
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setForm(createInitialForm(defaultCollectorName));
      setErrors({});
    }
  }, [open, defaultCollectorName]);

  const debtors = useMemo(() => users.filter((u) => u.role === 'Debitur'), [users]);
  const collectors = useMemo(() => users.filter((u) => u.role === 'Collector'), [users]);

  if (!open) return null;

  const updateField = <K extends keyof InvoiceFormInput>(
    field: K,
    value: InvoiceFormInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      if (field === 'cobNo' || field === 'clNo' || field === 'arNo') {
        delete next.cobNo;
      }
      return next;
    });
  };

  const handleSelectDebtor = (userId: string) => {
    const found = debtors.find((d) => d.id === userId);
    if (!found) return;
    setForm((prev) => ({
      ...prev,
      debtorName: found.name,
      debtorCompany: found.organization,
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.debtorName;
      delete next.debtorCompany;
      return next;
    });
  };

  const handleSelectCollector = (userId: string) => {
    const found = collectors.find((c) => c.id === userId);
    if (!found) return;
    setForm((prev) => ({
      ...prev,
      collectorName: found.name,
      collectorPhone: found.phone,
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.collectorName;
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateInvoiceInput(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    onSubmitValid(form);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2
              id="invoice-modal-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              Input Penerimaan Dokumen / Faktur (Collector)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Catat No. COB, No. CL, atau No. AR saat menerima dokumen dari debitur. Setelah
              disimpan, debitur dapat melakukan ceklis terima dan ceklis faktur balik.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir tukar faktur"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
          {(debtors.length > 0 || collectors.length > 0) && (
            <div className="grid gap-4 border-b border-slate-200 pb-4 sm:grid-cols-2">
              {debtors.length > 0 && (
                <div>
                  <label
                    htmlFor="preset-debtor"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Isi cepat dari Data Debitur
                  </label>
                  <select
                    id="preset-debtor"
                    defaultValue=""
                    onChange={(e) => handleSelectDebtor(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                  >
                    <option value="">Pilih debitur terdaftar...</option>
                    {debtors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.organization} — {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {collectors.length > 0 && (
                <div>
                  <label
                    htmlFor="preset-collector"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Isi cepat dari Data Collector
                  </label>
                  <select
                    id="preset-collector"
                    defaultValue=""
                    onChange={(e) => handleSelectCollector(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                  >
                    <option value="">Pilih collector terdaftar...</option>
                    {collectors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.area || c.organization})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Primary Collector Document Reference Numbers: COB / CL / AR */}
          <fieldset className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <legend className="px-1 text-xs font-semibold text-slate-800">
              Nomor Referensi Dokumen (Isi minimal satu) *
            </legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="inv-cob" className="block text-xs font-medium text-slate-700">
                  No. COB
                </label>
                <input
                  id="inv-cob"
                  type="text"
                  value={form.cobNo}
                  onChange={(e) => updateField('cobNo', e.target.value)}
                  placeholder="COB-2026-001"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="inv-cl" className="block text-xs font-medium text-slate-700">
                  No. CL
                </label>
                <input
                  id="inv-cl"
                  type="text"
                  value={form.clNo}
                  onChange={(e) => updateField('clNo', e.target.value)}
                  placeholder="CL-8821"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="inv-ar" className="block text-xs font-medium text-slate-700">
                  No. AR
                </label>
                <input
                  id="inv-ar"
                  type="text"
                  value={form.arNo}
                  onChange={(e) => updateField('arNo', e.target.value)}
                  placeholder="AR-4402"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            </div>
            {errors.cobNo && (
              <p role="alert" className="mt-2 text-xs text-red-700">
                {errors.cobNo}
              </p>
            )}
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="inv-no" className="block text-xs font-medium text-slate-700">
                No. Faktur / Invoice (Opsional)
              </label>
              <input
                id="inv-no"
                type="text"
                value={form.invoiceNo}
                onChange={(e) => updateField('invoiceNo', e.target.value)}
                placeholder="Contoh: INV/2026/12/041"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="inv-amount" className="block text-xs font-medium text-slate-700">
                Nominal Faktur (IDR)
              </label>
              <input
                id="inv-amount"
                type="number"
                min="0"
                step="1"
                value={form.amount}
                onChange={(e) => updateField('amount', e.target.value)}
                placeholder="Contoh: 25000000"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              {errors.amount && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.amount}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inv-debtor-company"
                className="block text-xs font-medium text-slate-700"
              >
                Perusahaan Debitur *
              </label>
              <input
                id="inv-debtor-company"
                type="text"
                value={form.debtorCompany}
                onChange={(e) => updateField('debtorCompany', e.target.value)}
                placeholder="Contoh: PT Nusantara Logistik"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              {errors.debtorCompany && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.debtorCompany}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="inv-debtor-name"
                className="block text-xs font-medium text-slate-700"
              >
                PIC Debitur *
              </label>
              <input
                id="inv-debtor-name"
                type="text"
                value={form.debtorName}
                onChange={(e) => updateField('debtorName', e.target.value)}
                placeholder="Contoh: Budi Santoso (Finance)"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              {errors.debtorName && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.debtorName}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inv-collector-name"
                className="block text-xs font-medium text-slate-700"
              >
                Nama Collector *
              </label>
              <input
                id="inv-collector-name"
                type="text"
                value={form.collectorName}
                onChange={(e) => updateField('collectorName', e.target.value)}
                placeholder="Contoh: Rina Wijaya"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              {errors.collectorName && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.collectorName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="inv-collector-phone"
                className="block text-xs font-medium text-slate-700"
              >
                No. HP / WhatsApp Collector
              </label>
              <input
                id="inv-collector-phone"
                type="tel"
                value={form.collectorPhone}
                onChange={(e) => updateField('collectorPhone', e.target.value)}
                placeholder="0812xxxxxxxx"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inv-exchange-date"
                className="block text-xs font-medium text-slate-700"
              >
                Tanggal Terima Dokumen *
              </label>
              <input
                id="inv-exchange-date"
                type="date"
                value={form.exchangeDate}
                onChange={(e) => updateField('exchangeDate', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              {errors.exchangeDate && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.exchangeDate}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="inv-due-date"
                className="block text-xs font-medium text-slate-700"
              >
                Tanggal Jatuh Tempo
              </label>
              <input
                id="inv-due-date"
                type="date"
                value={form.dueDate}
                onChange={(e) => updateField('dueDate', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              {errors.dueDate && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.dueDate}
                </p>
              )}
            </div>
          </div>

          <fieldset className="border-t border-slate-200 pt-4">
            <legend className="text-xs font-semibold text-slate-800">
              Lampiran Dokumen yang Diterima Collector
            </legend>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {DOCUMENT_CHECKLIST_ITEMS.map((doc) => (
                <label
                  key={doc.key}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 transition-colors hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={form.checklist[doc.key]}
                    onChange={(e) =>
                      updateField('checklist', {
                        ...form.checklist,
                        [doc.key]: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                  />
                  <span className="flex-1 text-xs font-medium">{doc.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="inv-notes" className="block text-xs font-medium text-slate-700">
              Catatan Collector
            </label>
            <textarea
              id="inv-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="Contoh: Diterima dari bagian finance debitur, menunggu ceklis terima & faktur balik."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              Simpan ke Spreadsheet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
