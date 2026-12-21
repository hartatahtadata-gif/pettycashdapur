import React, { useMemo, useState } from 'react';
import { Building2, Check, Trash2, UserPlus, Users } from 'lucide-react';
import {
  DEFAULT_BRANCHES,
  type BranchId,
  type BranchInfo,
  type UserBranchId,
  type UserProfile,
  type UserRole,
} from '../types';
import { ConfirmModal } from './ConfirmModal';
import { BRANCH_THEME } from '../lib/theme';

interface UsersViewProps {
  activeOperator: UserProfile;
  branches: BranchInfo[];
  usersList: UserProfile[];
  onSelectActiveOperator: (op: UserProfile) => void;
  onCreateOperator: (
    displayName: string,
    contact: string,
    role: Exclude<UserRole, 'pending'>,
    branchId: Exclude<UserBranchId, 'none'>
  ) => Promise<void>;
  onUpdateUserAccess: (
    targetUid: string,
    role: UserRole,
    branchId: UserBranchId,
    isActive: boolean
  ) => Promise<void>;
  onDeleteOperator: (targetUid: string) => Promise<void>;
  onUpdateBranchInfo: (
    branchId: BranchId,
    data: { code: string; location: string }
  ) => Promise<void>;
}

export function UsersView({
  activeOperator,
  branches,
  usersList,
  onSelectActiveOperator,
  onCreateOperator,
  onUpdateUserAccess,
  onDeleteOperator,
  onUpdateBranchInfo,
}: UsersViewProps) {
  const [branchFilter, setBranchFilter] = useState<'all' | BranchId>('all');
  const [newName, setNewName] = useState('');
  const [newContact, setNewContact] = useState('');
  const [newRole, setNewRole] = useState<Exclude<UserRole, 'pending'>>('branch_admin');
  const [newBranch, setNewBranch] = useState<BranchId>('wonojoyo-4');
  const [adding, setAdding] = useState(false);
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null);
  const [editingBranchId, setEditingBranchId] = useState<BranchId | null>(null);
  const [branchDraft, setBranchDraft] = useState({
    code: '',
    location: '',
  });
  const [branchError, setBranchError] = useState<string | null>(null);
  const [savingBranch, setSavingBranch] = useState(false);

  const filteredUsers = useMemo(() => {
    if (branchFilter === 'all') return usersList;
    return usersList.filter((u) => u.branchId === branchFilter || u.role === 'admin_pusat');
  }, [usersList, branchFilter]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);
    setAdding(true);
    try {
      await onCreateOperator(
        newName,
        newContact,
        newRole,
        newRole === 'admin_pusat' ? 'all' : newBranch
      );
      setNewName('');
      setNewContact('');
      setFormMsg({
        type: 'ok',
        text: 'Pengelola cabang berhasil ditambahkan dan langsung dapat dipilih sebagai operator aktif.',
      });
    } catch (err) {
      setFormMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menambahkan pengelola.',
      });
    } finally {
      setAdding(false);
    }
  };

  const openBranchEdit = (b: BranchInfo) => {
    setEditingBranchId(b.id);
    setBranchError(null);
    setBranchDraft({
      code: b.code,
      location: b.location,
    });
  };

  const saveBranchEdit = async () => {
    if (!editingBranchId) return;
    const cleanCode = branchDraft.code.trim();
    if (cleanCode.length < 2) {
      setBranchError('ID Dapur minimal 2 karakter.');
      return;
    }
    setBranchError(null);
    setSavingBranch(true);
    try {
      await onUpdateBranchInfo(editingBranchId, {
        code: cleanCode,
        location: branchDraft.location,
      });
      setEditingBranchId(null);
    } finally {
      setSavingBranch(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Add Local Branch Operator */}
      <div className="bg-white border border-teal-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 bg-teal-50/70 border-b border-teal-100 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
            <UserPlus className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-teal-950">
              Tambah Pengelola / Staf Cabang
            </h2>
            <p className="text-xs text-teal-900/75">
              Daftarkan nama penanggung jawab atau staf pencatat keuangan untuk setiap cabang dapur tanpa perlu akun Google atau login.
            </p>
          </div>
        </div>
        <div className="p-5">

        <form onSubmit={(e) => void handleAddSubmit(e)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              maxLength={120}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
          </div>
          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kontak / Catatan (Opsional)
            </label>
            <input
              type="text"
              maxLength={180}
              value={newContact}
              onChange={(e) => setNewContact(e.target.value)}
              placeholder="0812xxxx / Jabatan"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Peran</label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as Exclude<UserRole, 'pending'>)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            >
              <option value="branch_admin">Admin Cabang</option>
              <option value="branch_staff">Staf Keuangan</option>
              <option value="admin_pusat">Admin Pusat</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Cabang Dapur</label>
            <select
              value={newRole === 'admin_pusat' ? 'all' : newBranch}
              disabled={newRole === 'admin_pusat'}
              onChange={(e) => setNewBranch(e.target.value as BranchId)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            >
              {newRole === 'admin_pusat' ? (
                <option value="all">Semua Cabang</option>
              ) : (
                DEFAULT_BRANCHES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={adding}
              className="w-full px-4 py-2 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {adding ? 'Menyimpan...' : 'Tambah Staf'}
            </button>
          </div>
        </form>

        {formMsg && (
          <div
            className={`mt-3 p-3 rounded-lg text-xs border ${
              formMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {formMsg.text}
          </div>
        )}
        </div>
      </div>

      {/* Operators Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-600" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Daftar Pengelola Cabang ({usersList.length})
            </h2>
          </div>

          <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 rounded-lg gap-0.5 self-start">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'wonojoyo-4', label: 'Wonojoyo 4' },
                { id: 'papar-wates', label: 'Papar-Wates' },
                { id: 'pagu-group', label: 'Pagu Group' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setBranchFilter(f.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  branchFilter === f.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada staf tambahan terdaftar untuk filter ini. Anda dapat langsung mencatat transaksi sebagai <strong>Admin Pusat</strong> atau menambahkan staf cabang di atas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 text-left">
                  <th className="py-3 px-5 font-semibold">Nama Pengelola</th>
                  <th className="py-3 px-3 font-semibold">Peran</th>
                  <th className="py-3 px-3 font-semibold">Cabang Dapur</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const isCurrent = u.uid === activeOperator.uid;
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="py-3 px-5">
                        <p className="font-medium text-slate-900">
                          {u.displayName}{' '}
                          {isCurrent && <span className="text-xs text-teal-700 font-semibold">(Aktif Dipakai)</span>}
                        </p>
                        {u.email && <p className="text-xs text-slate-500">{u.email}</p>}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={u.role === 'pending' ? 'branch_staff' : u.role}
                          onChange={(e) => {
                            const nextRole = e.target.value as Exclude<UserRole, 'pending'>;
                            const nextBranch: UserBranchId =
                              nextRole === 'admin_pusat'
                                ? 'all'
                                : u.branchId === 'all' || u.branchId === 'none'
                                  ? 'wonojoyo-4'
                                  : u.branchId;
                            void onUpdateUserAccess(u.uid, nextRole, nextBranch, true);
                          }}
                          className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                        >
                          <option value="admin_pusat">Admin Pusat</option>
                          <option value="branch_admin">Admin Cabang</option>
                          <option value="branch_staff">Staf Keuangan</option>
                        </select>
                      </td>
                      <td className="py-3 px-3">
                        {u.role === 'admin_pusat' ? (
                          <span className="text-xs text-slate-600">Semua Cabang</span>
                        ) : (
                          <select
                            value={u.branchId === 'all' || u.branchId === 'none' ? 'wonojoyo-4' : u.branchId}
                            onChange={(e) =>
                              void onUpdateUserAccess(
                                u.uid,
                                u.role === 'pending' ? 'branch_staff' : u.role,
                                e.target.value as BranchId,
                                u.isActive
                              )
                            }
                            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                          >
                            {DEFAULT_BRANCHES.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateUserAccess(
                              u.uid,
                              u.role === 'pending' ? 'branch_staff' : u.role,
                              u.branchId === 'none' ? 'wonojoyo-4' : u.branchId,
                              !u.isActive
                            )
                          }
                          className={`text-xs font-semibold hover:underline cursor-pointer ${
                            u.isActive ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {u.isActive ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {u.isActive && !isCurrent && (
                            <button
                              type="button"
                              onClick={() => onSelectActiveOperator(u)}
                              className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                            >
                              Gunakan
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeletingUser(u)}
                            className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                            title="Hapus pengelola"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Branch Profile Settings */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Building2 className="w-4 h-4 text-slate-600" />
          <h3 className="font-display text-base font-semibold text-slate-900">
            Profil 3 Cabang Dapur
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {branches.map((b) => {
            const isEditing = editingBranchId === b.id;
            const theme = BRANCH_THEME[b.id];
            return (
              <div key={b.id} className={`border ${theme.cardBorder} rounded-xl overflow-hidden bg-white`}>
                <div className={`px-4 py-3 ${theme.headerBg} border-b ${theme.headerBorder} flex items-start justify-between gap-2`}>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{b.name}</h4>
                  </div>
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => openBranchEdit(b)}
                      className={`text-xs font-semibold ${theme.accentText} hover:underline cursor-pointer shrink-0`}
                    >
                      Ubah
                    </button>
                  )}
                </div>
                <div className="p-4">
                {isEditing ? (
                  <div className="space-y-3 text-xs mt-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        ID Dapur
                      </label>
                      <input
                        type="text"
                        maxLength={20}
                        placeholder="Contoh: DWJ-4"
                        value={branchDraft.code}
                        onChange={(e) => {
                          setBranchError(null);
                          setBranchDraft((p) => ({ ...p, code: e.target.value }));
                        }}
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Lokasi / Alamat
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        placeholder="Lokasi / Alamat"
                        value={branchDraft.location}
                        onChange={(e) =>
                          setBranchDraft((p) => ({ ...p, location: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                      />
                    </div>
                    {branchError && (
                      <p className="text-[11px] text-rose-700">{branchError}</p>
                    )}
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void saveBranchEdit()}
                        disabled={savingBranch}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-teal-700 text-white rounded-md font-medium cursor-pointer disabled:opacity-60"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBranchError(null);
                          setEditingBranchId(null);
                        }}
                        className="px-3 py-1.5 border border-slate-200 rounded-md text-slate-600 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5 text-xs text-slate-600 mt-2">
                    <p>
                      ID Dapur:{' '}
                      <span className="font-mono font-medium text-slate-900">
                        {b.code || '-'}
                      </span>
                    </p>
                    <p>
                      Lokasi / Alamat:{' '}
                      <span className="text-slate-800">{b.location || '-'}</span>
                    </p>
                  </div>
                )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deletingUser)}
        title="Hapus Pengelola?"
        description={
          deletingUser
            ? `Data pengelola "${deletingUser.displayName}" akan dihapus dari daftar cabang.`
            : ''
        }
        confirmLabel="Hapus"
        onConfirm={() => {
          if (deletingUser) {
            void onDeleteOperator(deletingUser.uid).finally(() => setDeletingUser(null));
          }
        }}
        onCancel={() => setDeletingUser(null)}
      />
    </div>
  );
}
