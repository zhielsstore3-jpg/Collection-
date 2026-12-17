import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, RefreshCw, Share2 } from 'lucide-react';
import type { SheetConnection } from '../types/invoice';
import { APPS_SCRIPT_CODE } from '../services/sheetsApi';
import { buildTeamShareUrl } from '../utils/invoiceLogic';

interface DeployGuideViewProps {
  connection: SheetConnection;
  onChangePollInterval: (seconds: number) => void;
  onSwitchSpreadsheet: () => void;
  onExportCsv: () => void;
  invoiceCount: number;
}

const GITHUB_WORKFLOW_SNIPPET = `name: Deploy FakturLink ke GitHub Pages
on:
  push:
    branches: ["main", "master"]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: "pages"
  cancel-in-progress: false
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
      - uses: actions/configure-pages@v5
      - run: |
          if [ -f package-lock.json ]; then npm ci; else npm install; fi
          npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4`;

export const DeployGuideView: React.FC<DeployGuideViewProps> = ({
  connection,
  onChangePollInterval,
  onSwitchSpreadsheet,
  onExportCsv,
  invoiceCount,
}) => {
  const [activeCode, setActiveCode] = useState<'apps-script' | 'workflow'>('apps-script');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const codeText = activeCode === 'apps-script' ? APPS_SCRIPT_CODE : GITHUB_WORKFLOW_SNIPPET;

  const teamShareUrl =
    typeof window !== 'undefined'
      ? buildTeamShareUrl(window.location.href, connection.appsScriptUrl)
      : connection.appsScriptUrl;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(teamShareUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCode = () => {
    const filename = activeCode === 'apps-script' ? 'Code.gs' : 'deploy.yml';
    const blob = new Blob([codeText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">
          Koneksi Google Script & Deploy GitHub Pages
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Kelola URL Web App Google Apps Script, bagikan tautan siap pakai untuk collector
          dan debitur, serta lihat panduan deploy statis GitHub Pages.
        </p>
      </div>

      {/* Active Connection & Polling */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Koneksi Google Apps Script Aktif
          </h3>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <dt className="text-slate-500">Nama Spreadsheet</dt>
              <dd className="text-right font-medium text-slate-900">
                {connection.spreadsheetTitle || 'Spreadsheet Tukar Faktur'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <dt className="text-slate-500">URL Web App</dt>
              <dd className="max-w-[260px] truncate font-mono text-xs text-slate-700">
                {connection.appsScriptUrl}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Sinkronisasi Otomatis</dt>
              <dd>
                <label htmlFor="poll-interval" className="sr-only">
                  Interval sinkronisasi otomatis
                </label>
                <select
                  id="poll-interval"
                  value={connection.pollIntervalSec}
                  onChange={(e) => onChangePollInterval(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-700 focus:outline-none"
                >
                  <option value={0}>Manual saja</option>
                  <option value={10}>Setiap 10 detik</option>
                  <option value={30}>Setiap 30 detik</option>
                  <option value={60}>Setiap 60 detik</option>
                </select>
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {connection.spreadsheetUrl && (
              <a
                href={connection.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
              >
                Buka Google Sheets
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={handleCopyShareUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              {copiedShare ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  Tautan Tim Tersalin
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Salin Tautan Tim
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onSwitchSpreadsheet}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Ganti URL Script
            </button>
            <button
              type="button"
              onClick={onExportCsv}
              disabled={invoiceCount === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Unduh CSV ({invoiceCount})
            </button>
          </div>
        </div>

        {/* GitHub Pages Checklist */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Langkah Deploy ke GitHub Pages
          </h3>
          <ol className="mt-4 space-y-3 text-sm text-slate-700">
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-teal-800">01.</span>
              <span>
                Unggah seluruh kode proyek ini ke repositori GitHub. File{' '}
                <code className="font-mono text-xs">.github/workflows/deploy.yml</code> dan{' '}
                <code className="font-mono text-xs">base: &apos;./&apos;</code> sudah siap.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-teal-800">02.</span>
              <span>
                Di GitHub buka <strong>Settings → Pages</strong> dan pilih Source:{' '}
                <strong>GitHub Actions</strong>.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-teal-800">03.</span>
              <span>
                Buka situs GitHub Pages Anda, hubungkan URL Google Apps Script sekali, lalu
                klik <strong>Salin Tautan Tim</strong> agar collector dan debitur tinggal
                membuka link tersebut tanpa menyalin URL skrip lagi.
              </span>
            </li>
          </ol>
        </div>
      </div>

      {/* Copyable Templates */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setActiveCode('apps-script');
                setCopiedCode(false);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeCode === 'apps-script'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Code.gs (Google Apps Script)
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveCode('workflow');
                setCopiedCode(false);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeCode === 'workflow'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              .github/workflows/deploy.yml
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCode}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Unduh
            </button>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {copiedCode ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Salin Kode
                </>
              )}
            </button>
          </div>
        </div>

        <pre className="mt-4 max-h-80 overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
          {codeText}
        </pre>
      </div>
    </div>
  );
};
