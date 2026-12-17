export type ExchangeStatus =
  | 'Menunggu Ceklis Terima'
  | 'Diceklis Debitur (Terima)'
  | 'Faktur Balik (Diceklis Debitur)'
  | 'Perlu Revisi'
  | 'Lunas';

export type UserRole = 'Debitur' | 'Collector' | 'Admin Keuangan';

export interface DocumentChecklist {
  fakturAsli: boolean;
  fakturPajak: boolean;
  suratJalan: boolean;
  purchaseOrder: boolean;
  kwitansiMaterai: boolean;
}

export interface InvoiceExchange {
  rowIndex?: number;
  id: string;
  receiptNo: string;
  cobNo: string;
  clNo: string;
  arNo: string;
  invoiceNo: string;
  debtorName: string;
  debtorCompany: string;
  collectorName: string;
  collectorPhone: string;
  amount: number;
  exchangeDate: string; // Tanggal terima dokumen dari debitur (YYYY-MM-DD)
  dueDate: string; // Jatuh tempo (YYYY-MM-DD or '')
  returnedDate: string; // Tanggal faktur balik (YYYY-MM-DD or '')
  status: ExchangeStatus;
  debiturCeklisTerima: boolean;
  debiturCeklisTerimaOleh: string;
  debiturCeklisTerimaAt: string;
  debiturCeklisBalik: boolean;
  debiturCeklisBalikOleh: string;
  debiturCeklisBalikAt: string;
  checklist: DocumentChecklist;
  notes: string;
  updatedAt: string; // ISO string
}

export interface InvoiceFormInput {
  cobNo: string;
  clNo: string;
  arNo: string;
  invoiceNo: string;
  debtorName: string;
  debtorCompany: string;
  collectorName: string;
  collectorPhone: string;
  amount: string;
  exchangeDate: string;
  dueDate: string;
  notes: string;
  checklist: DocumentChecklist;
}

export interface DirectoryUser {
  rowIndex?: number;
  id: string;
  name: string;
  role: UserRole;
  organization: string;
  phone: string;
  email: string;
  area: string;
  active: boolean;
  createdAt: string;
}

export interface UserFormInput {
  name: string;
  role: UserRole;
  organization: string;
  phone: string;
  email: string;
  area: string;
  password?: string;
}

export interface VerificationLog {
  id: string;
  invoiceNo: string;
  receiptNo: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  previousStatus: string;
  newStatus: string;
  note: string;
  timestamp: string;
}

export interface InvoiceFilters {
  query: string;
  status: ExchangeStatus | 'Semua';
  sortBy: 'updated_desc' | 'due_asc' | 'amount_desc';
}

export interface DashboardStats {
  totalCount: number;
  totalAmount: number;
  waitingTerimaCount: number;
  waitingTerimaAmount: number;
  waitingBalikCount: number;
  waitingBalikAmount: number;
  completedBalikCount: number;
  completedBalikAmount: number;
  revisionCount: number;
}

export interface OperatorProfile {
  id?: string;
  name: string;
  role: UserRole;
  organization?: string;
  email?: string;
  phone?: string;
}

export interface SheetConnection {
  appsScriptUrl: string;
  spreadsheetTitle?: string;
  spreadsheetUrl?: string;
  pollIntervalSec: number;
}

export interface ConfirmationRequest {
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  tone: 'primary' | 'danger';
  onConfirm: () => Promise<void>;
}
