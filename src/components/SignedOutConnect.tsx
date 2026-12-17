import React, { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Lock,
  Settings2,
  X,
} from 'lucide-react';
import type { UserRole } from '../types/invoice';
import { APPS_SCRIPT_CODE } from '../services/sheetsApi';
import {
  isValidAppsScriptUrl,
  validateLoginInput,
  validateRegisterInput,
} from '../utils/invoiceLogic';

interface SignedOutConnectProps {
  initialScriptUrl?: string;
  initialIdentifier?: string;
  onLogin: (
    appsScriptUrl: string,
    identifier: string,
    password: string
  ) => Promise<void>;
  onRegister: (
    appsScriptUrl: string,
    input: {
      name: string;
      role: UserRole;
      organization: string;
      phone: string;
      email: string;
      password: string;
    }
  ) => Promise<void>;
  notice: string | null;
}

export const SignedOutConnect: React.FC<SignedOutConnectProps> = ({
  initialScriptUrl = '',
  initialIdentifier = '',
  onLogin,
  onRegister,
  notice,
}) => {
  const hasValidInitialUrl = isValidAppsScriptUrl(initialScriptUrl);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [scriptUrl, setScriptUrl] = useState(initialScriptUrl);
  const [showScriptField, setShowScriptField] = useState(!hasValidInitialUrl);
  const [showScriptModal, setShowScriptModal] = useState(false);

  // Login fields
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register fields
  const [regName, setRegName] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('Collector');
  const [regOrg, setRegOrg] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  const switchMode = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setFieldErrors({});
    setSubmitError(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const errors = validateLoginInput({
      appsScriptUrl: scriptUrl,
      identifier,
      password,
    });
    if (Object.keys(errors).length > 0) {
      if (errors.appsScriptUrl) setShowScriptField(true);
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      await onLogin(scriptUrl.trim(), identifier.trim(), password);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk. Periksa email, kata sandi, dan URL Google Apps Script.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const errors = validateRegisterInput({
      appsScriptUrl: scriptUrl,
      name: regName,
      organization: regOrg,
      phone: regPhone,
      email: regEmail,
      password: regPassword,
      confirmPassword: regConfirmPassword,
    });
    if (Object.keys(errors).length > 0) {
      if (errors.appsScriptUrl) setShowScriptField(true);
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      await onRegister(scriptUrl.trim(), {
        name: regName.trim(),
        role: regRole,
        organization: regOrg.trim(),
        phone: regPhone.trim(),
        email: regEmail.trim(),
        password: regPassword,
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Gagal mendaftarkan akun baru ke Google Sheets.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // clipboard unavailable
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([APPS_SCRIPT_CODE], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Code.gs';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:grid lg:grid-cols-12">
      {/* Left Brand & Workflow Context Panel */}
      <aside className="flex flex-col justify-between bg-slate-900 px-6 py-5 text-slate-100 sm:px-10 lg:col-span-5 lg:px-12 lg:py-12">
        <div>
          <div className="flex items-center justify-between gap-4">
            <span className="font-display text-xl font-bold tracking-tight text-white">
              FakturLink
            </span>
            <button
              type="button"
              onClick={() => setShowScriptModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap lg:hidden"
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              Code.gs
            </button>
          </div>

          <h1 className="mt-4 max-w-md font-display text-2xl font-bold tracking-tight text-white sm:text-3xl lg:mt-8 lg:text-4xl [text-wrap:balance] leading-[1.15]">
            Masuk ke portal tukar faktur debitur dan collector.
          </h1>
          <p className="mt-2.5 hidden max-w-md text-sm leading-relaxed text-slate-300 lg:mt-4 lg:block">
            Seluruh data pengguna, nomor COB/CL/AR, dan ceklis verifikasi tersimpan real-time
            di Google Sheets melalui Google Apps Script.
          </p>

          <ol className="mt-8 hidden space-y-5 border-t border-slate-800 pt-7 text-sm lg:block">
            <li className="flex gap-3.5">
              <span className="font-mono text-xs font-semibold text-teal-400">01.</span>
              <div>
                <p className="font-semibold text-white">Collector Input No. COB / CL / AR</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  Mencatat dokumen atau faktur saat diterima dari debitur.
                </p>
              </div>
            </li>
            <li className="flex gap-3.5">
              <span className="font-mono text-xs font-semibold text-teal-400">02.</span>
              <div>
                <p className="font-semibold text-white">Debitur Ceklis Terima &amp; Balik Faktur</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  Debitur menceklis data terima, lalu menceklis kembali saat faktur balik.
                </p>
              </div>
            </li>
            <li className="flex gap-3.5">
              <span className="font-mono text-xs font-semibold text-teal-400">03.</span>
              <div>
                <p className="font-semibold text-white">Database Google Sheets Real-Time</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  Akun pengguna dan riwayat audit tercatat otomatis dan siap deploy di GitHub Pages.
                </p>
              </div>
            </li>
          </ol>
        </div>

        <div className="mt-10 hidden items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400 lg:flex">
          <span>Google Apps Script · GitHub Pages</span>
          <button
            type="button"
            onClick={() => setShowScriptModal(true)}
            className="inline-flex items-center gap-1.5 font-medium text-teal-400 hover:text-teal-300 whitespace-nowrap"
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            Panduan &amp; Code.gs
          </button>
        </div>
      </aside>

      {/* Right Focused Login / Register Card */}
      <main className="flex items-center justify-center px-4 py-6 sm:px-10 lg:col-span-7 lg:py-12">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
              <h2 className="whitespace-nowrap font-display text-base font-bold text-slate-900 sm:text-lg">
                {authMode === 'login' ? 'Masuk Akun' : 'Daftar Akun'}
              </h2>
            </div>

            <div className="inline-flex shrink-0 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  authMode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  authMode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Daftar Akun
              </button>
            </div>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            {authMode === 'login'
              ? 'Masuk menggunakan email atau nomor HP yang terdaftar di tab Pengguna Google Sheets.'
              : 'Buat akun Collector atau Debitur baru. Data otomatis tersimpan ke tab Pengguna di Google Sheets.'}
          </p>

          {notice && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900"
            >
              {notice}
            </div>
          )}

          {/* Server Connection Status / URL Field */}
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50/80 p-3.5">
            {!showScriptField && isValidAppsScriptUrl(scriptUrl) ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-600">
                    Server Google Apps Script
                  </p>
                  <p className="truncate font-mono text-[11px] text-slate-800">{scriptUrl}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowScriptField(true)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Settings2 className="h-3 w-3" aria-hidden="true" />
                  Ubah
                </button>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="apps-script-url-input"
                    className="block text-xs font-medium text-slate-700"
                  >
                    URL Web App Google Apps Script *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowScriptModal(true)}
                    className="text-[11px] font-semibold text-teal-800 hover:underline whitespace-nowrap"
                  >
                    Ambil Code.gs
                  </button>
                </div>
                <input
                  id="apps-script-url-input"
                  type="url"
                  value={scriptUrl}
                  onChange={(e) => {
                    setScriptUrl(e.target.value);
                    setFieldErrors((p) => ({ ...p, appsScriptUrl: '' }));
                    setSubmitError(null);
                  }}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                />
                {fieldErrors.appsScriptUrl && (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {fieldErrors.appsScriptUrl}
                  </p>
                )}
              </div>
            )}
          </div>

          {authMode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-medium text-slate-700"
                >
                  Email atau No. HP *
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    setFieldErrors((p) => ({ ...p, identifier: '' }));
                    setSubmitError(null);
                  }}
                  placeholder="nama@perusahaan.co.id atau 0812xxxxxxxx"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                />
                {fieldErrors.identifier && (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {fieldErrors.identifier}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Kata Sandi *
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setFieldErrors((p) => ({ ...p, password: '' }));
                      setSubmitError(null);
                    }}
                    placeholder="Masukkan kata sandi"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-3 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {submitError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                >
                  {submitError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60 whitespace-nowrap"
              >
                {submitting ? 'Memverifikasi Akun...' : 'Masuk'}
              </button>

              <p className="text-center text-xs text-slate-500">
                Belum terdaftar di spreadsheet?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-semibold text-teal-800 hover:underline"
                >
                  Daftar Akun Baru
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3.5" noValidate>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700">
                    Nama Lengkap *
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={regName}
                    onChange={(e) => {
                      setRegName(e.target.value);
                      setFieldErrors((p) => ({ ...p, name: '' }));
                    }}
                    placeholder="Rina Wijaya"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  {fieldErrors.name && (
                    <p role="alert" className="mt-1 text-xs text-red-700">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="reg-role" className="block text-xs font-medium text-slate-700">
                    Peran *
                  </label>
                  <select
                    id="reg-role"
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value as UserRole)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Collector">Collector</option>
                    <option value="Debitur">Debitur</option>
                    <option value="Admin Keuangan">Admin Keuangan</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-org" className="block text-xs font-medium text-slate-700">
                    Perusahaan / Cabang *
                  </label>
                  <input
                    id="reg-org"
                    type="text"
                    value={regOrg}
                    onChange={(e) => {
                      setRegOrg(e.target.value);
                      setFieldErrors((p) => ({ ...p, organization: '' }));
                    }}
                    placeholder="PT Nusantara Logistik"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  {fieldErrors.organization && (
                    <p role="alert" className="mt-1 text-xs text-red-700">
                      {fieldErrors.organization}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700">
                    No. HP / WhatsApp *
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    value={regPhone}
                    onChange={(e) => {
                      setRegPhone(e.target.value);
                      setFieldErrors((p) => ({ ...p, phone: '' }));
                    }}
                    placeholder="0812xxxxxxxx"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  {fieldErrors.phone && (
                    <p role="alert" className="mt-1 text-xs text-red-700">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700">
                  Email *
                </label>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  value={regEmail}
                  onChange={(e) => {
                    setRegEmail(e.target.value);
                    setFieldErrors((p) => ({ ...p, email: '' }));
                  }}
                  placeholder="nama@perusahaan.co.id"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
                {fieldErrors.email && (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Kata Sandi (Min. 6) *
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      setFieldErrors((p) => ({ ...p, password: '' }));
                    }}
                    placeholder="Min. 6 karakter"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  {fieldErrors.password && (
                    <p role="alert" className="mt-1 text-xs text-red-700">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Ulangi Kata Sandi *
                  </label>
                  <input
                    id="reg-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={regConfirmPassword}
                    onChange={(e) => {
                      setRegConfirmPassword(e.target.value);
                      setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
                    }}
                    placeholder="Ulangi sandi"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  {fieldErrors.confirmPassword && (
                    <p role="alert" className="mt-1 text-xs text-red-700">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>

              {submitError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                >
                  {submitError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60 whitespace-nowrap"
              >
                {submitting ? 'Menyimpan Akun...' : 'Daftar & Masuk'}
              </button>

              <p className="text-center text-xs text-slate-500">
                Sudah punya akun?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-teal-800 hover:underline"
                >
                  Masuk di sini
                </button>
              </p>
            </form>
          )}
        </div>
      </main>

      {/* Setup Google Apps Script & Code.gs Modal */}
      {showScriptModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="script-guide-title"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2
                  id="script-guide-title"
                  className="font-display text-lg font-bold text-slate-900"
                >
                  Pasang Google Apps Script (Code.gs)
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Kode ini membuat tab TukarFaktur, Pengguna (termasuk login tersandi), dan
                  RiwayatVerifikasi secara otomatis di Google Sheets Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowScriptModal(false)}
                aria-label="Tutup panduan Google Script"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="mt-4 grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
              <li className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <strong className="font-mono text-teal-800">01.</strong> Buka Google Sheets baru
                → menu <strong>Ekstensi → Apps Script</strong>.
              </li>
              <li className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <strong className="font-mono text-teal-800">02.</strong> Tempel seluruh kode{' '}
                <code className="font-mono">Code.gs</code> di bawah dan simpan.
              </li>
              <li className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <strong className="font-mono text-teal-800">03.</strong> Klik{' '}
                <strong>Terapkan → Deployment baru → Aplikasi Web</strong> (Akses: Siapa saja).
              </li>
              <li className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <strong className="font-mono text-teal-800">04.</strong> Salin URL{' '}
                <code className="font-mono">/exec</code> ke formulir Login atau Daftar Akun.
              </li>
            </ol>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <span className="font-mono text-xs font-semibold text-slate-700">Code.gs</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadCode}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Unduh Code.gs
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Salin Code.gs
                      </>
                    )}
                  </button>
                </div>
              </div>
              <pre className="max-h-72 overflow-auto bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                {APPS_SCRIPT_CODE}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
