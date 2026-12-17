import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, Users } from 'lucide-react';
import type { DirectoryUser, UserFormInput, UserRole } from '../types/invoice';
import { validateUserInput } from '../utils/invoiceLogic';

interface UsersDirectoryViewProps {
  users: DirectoryUser[];
  loading: boolean;
  onAddUser: (input: UserFormInput) => void;
  onDeleteUser: (user: DirectoryUser) => void;
}

const ROLES: Array<UserRole | 'Semua'> = ['Semua', 'Debitur', 'Collector', 'Admin Keuangan'];

export const UsersDirectoryView: React.FC<UsersDirectoryViewProps> = ({
  users,
  loading,
  onAddUser,
  onDeleteUser,
}) => {
  const [roleFilter, setRoleFilter] = useState<UserRole | 'Semua'>('Semua');
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<UserFormInput>({
    name: '',
    role: 'Debitur',
    organization: '',
    phone: '',
    email: '',
    area: '',
    password: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'Semua' && u.role !== roleFilter) return false;
      if (!q) return true;
      return [u.name, u.organization, u.phone, u.email, u.area, u.role]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [users, roleFilter, query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateUserInput(form);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    onAddUser(form);
    setForm({
      name: '',
      role: 'Debitur',
      organization: '',
      phone: '',
      email: '',
      area: '',
      password: '',
    });
    setErrors({});
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Data Pengguna (Debitur & Collector)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Tersimpan real-time di tab <span className="font-mono text-xs">Pengguna</span>{' '}
            Google Sheets dan tersedia sebagai isian cepat saat pencatatan tukar faktur.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {showForm ? 'Tutup Form' : 'Tambah Pengguna'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5"
          noValidate
        >
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Registrasi Pengguna Baru ke Google Sheets
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="usr-name" className="block text-xs font-medium text-slate-700">
                Nama Lengkap *
              </label>
              <input
                id="usr-name"
                type="text"
                value={form.name}
                onChange={(e) => {
                  setForm((p) => ({ ...p, name: e.target.value }));
                  setErrors((p) => ({ ...p, name: '' }));
                }}
                placeholder="Budi Santoso"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              {errors.name && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="usr-role" className="block text-xs font-medium text-slate-700">
                Peran *
              </label>
              <select
                id="usr-role"
                value={form.role}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as UserRole }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                <option value="Debitur">Debitur</option>
                <option value="Collector">Collector</option>
                <option value="Admin Keuangan">Admin Keuangan</option>
              </select>
            </div>

            <div>
              <label htmlFor="usr-org" className="block text-xs font-medium text-slate-700">
                Perusahaan / Cabang *
              </label>
              <input
                id="usr-org"
                type="text"
                value={form.organization}
                onChange={(e) => {
                  setForm((p) => ({ ...p, organization: e.target.value }));
                  setErrors((p) => ({ ...p, organization: '' }));
                }}
                placeholder="PT Nusantara Logistik"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              {errors.organization && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.organization}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="usr-phone" className="block text-xs font-medium text-slate-700">
                No. Telepon / WA *
              </label>
              <input
                id="usr-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => {
                  setForm((p) => ({ ...p, phone: e.target.value }));
                  setErrors((p) => ({ ...p, phone: '' }));
                }}
                placeholder="0812xxxxxxxx"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              {errors.phone && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.phone}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="usr-email" className="block text-xs font-medium text-slate-700">
                Email
              </label>
              <input
                id="usr-email"
                type="email"
                value={form.email}
                onChange={(e) => {
                  setForm((p) => ({ ...p, email: e.target.value }));
                  setErrors((p) => ({ ...p, email: '' }));
                }}
                placeholder="finance@perusahaan.co.id"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              {errors.email && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="usr-area" className="block text-xs font-medium text-slate-700">
                Area / Wilayah
              </label>
              <input
                id="usr-area"
                type="text"
                value={form.area}
                onChange={(e) => setForm((p) => ({ ...p, area: e.target.value }))}
                placeholder="Jakarta Selatan"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="usr-password" className="block text-xs font-medium text-slate-700">
                Kata Sandi Login (Opsional, min. 6 karakter agar pengguna bisa login)
              </label>
              <input
                id="usr-password"
                type="password"
                value={form.password || ''}
                onChange={(e) => {
                  setForm((p) => ({ ...p, password: e.target.value }));
                  setErrors((p) => ({ ...p, password: '' }));
                }}
                placeholder="Kosongkan jika hanya kontak referensi"
                className="mt-1 w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              {errors.password && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.password}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Simpan Pengguna
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          {ROLES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                roleFilter === r
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, perusahaan, area..."
            aria-label="Cari pengguna"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="divide-y divide-slate-200 p-4">
            {[1, 2, 3].map((k) => (
              <div key={k} className="flex items-center justify-between py-3">
                <div className="h-4 w-48 rounded bg-slate-100" />
                <div className="h-4 w-32 rounded bg-slate-100" />
                <div className="h-4 w-24 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Users className="h-8 w-8 text-slate-300" aria-hidden="true" />
            <p className="mt-3 font-display text-sm font-semibold text-slate-900">
              {users.length === 0
                ? 'Belum ada data pengguna di spreadsheet'
                : 'Tidak ada pengguna yang cocok dengan filter'}
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              {users.length === 0
                ? 'Tambahkan profil Debitur dan Collector agar pencatatan tukar faktur lebih cepat dan konsisten.'
                : 'Coba ubah kata kunci pencarian atau pilih peran Semua.'}
            </p>
            {users.length === 0 && (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Tambah Pengguna Pertama
              </button>
            )}
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Nama & Peran</th>
                <th className="px-4 py-3">Perusahaan / Cabang</th>
                <th className="px-4 py-3">Kontak</th>
                <th className="px-4 py-3">Area</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.role}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{u.organization}</td>
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs text-slate-800">{u.phone || '—'}</p>
                    {u.email && <p className="text-xs text-slate-500">{u.email}</p>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{u.area || '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteUser(u)}
                      aria-label={`Hapus pengguna ${u.name}`}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
