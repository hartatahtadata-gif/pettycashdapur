import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  DEFAULT_BRANCHES,
  RAB_CATEGORIES,
  RAB_STATUS_LABELS,
  SUB_BRANCHES_BY_PARENT,
  type BranchId,
  type Rab,
  type RabItem,
  type RabStatus,
  type SubBranchId,
  type UserProfile,
} from '../types';
import type { RabInput } from '../hooks/useFinanceData';
import { formatRupiah, getTodayISO } from '../lib/format';

interface RabModalProps {
  open: boolean;
  profile: UserProfile;
  defaultBranchId: BranchId;
  defaultSubBranchId?: SubBranchId | '';
  editingRab: Rab | null;
  onClose: () => void;
  onSave: (input: RabInput, editingId?: string) => Promise<void>;
}

const emptyItem = (): RabItem => ({
  name: '',
  unit: 'paket',
  qty: 1,
  unitPrice: 0,
  subtotal: 0,
});

export function RabModal({
  open,
  profile,
  defaultBranchId,
  defaultSubBranchId = '',
  editingRab,
  onClose,
  onSave,
}: RabModalProps) {
  const isAdminPusat = profile.role === 'admin_pusat';

  const [branchId, setBranchId] = useState<BranchId>(defaultBranchId);
  const [subBranchId, setSubBranchId] = useState<SubBranchId | ''>(defaultSubBranchId);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(RAB_CATEGORIES[0]);
  const [startDate, setStartDate] = useState(getTodayISO());
  const [endDate, setEndDate] = useState(getTodayISO());
  const [status, setStatus] = useState<RabStatus>('aktif');
  const [manualTargetStr, setManualTargetStr] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<RabItem[]>([emptyItem()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingRab) {
      setBranchId(editingRab.branchId);
      setSubBranchId(editingRab.subBranchId ?? '');
      setCode(editingRab.code);
      setTitle(editingRab.title);
      setCategory(editingRab.category);
      setStartDate(editingRab.startDate);
      setEndDate(editingRab.endDate);
      setStatus(editingRab.status);
      setNotes(editingRab.notes ?? '');
      setManualTargetStr(String(editingRab.targetAmount));
      setItems(editingRab.items.length > 0 ? editingRab.items.map((it) => ({ ...it })) : [emptyItem()]);
    } else {
      const targetBranch = isAdminPusat
        ? defaultBranchId
        : ((profile.branchId !== 'all' && profile.branchId !== 'none'
            ? profile.branchId
            : 'wonojoyo-4') as BranchId);
      const branchCode = DEFAULT_BRANCHES.find((b) => b.id === targetBranch)?.code ?? 'RAB';
      const today = new Date();
      const ym = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
      setBranchId(targetBranch);
      const validSubs = SUB_BRANCHES_BY_PARENT[targetBranch];
      setSubBranchId(
        validSubs.some((s) => s.id === defaultSubBranchId) ? defaultSubBranchId : ''
      );
      setCode(`RAB-${branchCode}-${String(today.getMonth() + 1).padStart(2, '0')}`);
      setTitle('');
      setCategory(RAB_CATEGORIES[0]);
      setStartDate(`${ym}-01`);
      setEndDate(`${ym}-28`);
      setStatus('aktif');
      setNotes('');
      setManualTargetStr('');
      setItems([emptyItem()]);
    }
  }, [open, editingRab, defaultBranchId, defaultSubBranchId, isAdminPusat, profile.branchId]);

  const subBranchOptions = SUB_BRANCHES_BY_PARENT[branchId];

  if (!open) return null;

  const selectableBranches =
    Boolean(editingRab) || !isAdminPusat
      ? DEFAULT_BRANCHES.filter((b) => b.id === branchId)
      : DEFAULT_BRANCHES;

  const combinedBranchValue =
    subBranchId && subBranchOptions.some((s) => s.id === subBranchId)
      ? `${branchId}::${subBranchId}`
      : branchId;

  const isBranchSelectDisabled =
    selectableBranches.length === 1 && SUB_BRANCHES_BY_PARENT[selectableBranches[0].id].length === 0;

  const handleCombinedBranchChange = (raw: string) => {
    const [nextBranch, nextSub = ''] = raw.split('::') as [BranchId, SubBranchId | ''];
    setBranchId(nextBranch);
    setSubBranchId(nextSub);
  };

  const renderBranchOptions = () =>
    selectableBranches.map((b) => {
      const subs = SUB_BRANCHES_BY_PARENT[b.id];
      if (subs.length === 0) {
        return (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        );
      }
      return (
        <optgroup key={b.id} label={b.name}>
          <option value={b.id}>{b.name} (Umum / Gabungan)</option>
          {subs.map((sub) => (
            <option key={`${b.id}::${sub.id}`} value={`${b.id}::${sub.id}`}>
              {sub.name}
            </option>
          ))}
        </optgroup>
      );
    });

  const updateItem = (idx: number, patch: Partial<RabItem>) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const next = { ...it, ...patch };
        next.subtotal = Math.round((Number(next.qty) || 0) * (Number(next.unitPrice) || 0));
        return next;
      })
    );
  };

  const addItemRow = () => {
    if (items.length >= 30) return;
    setItems((prev) => [...prev, emptyItem()]);
  };

  const removeItemRow = (idx: number) => {
    setItems((prev) => (prev.length === 1 ? [emptyItem()] : prev.filter((_, i) => i !== idx)));
  };

  const filledItems = items.filter((it) => it.name.trim().length > 0);
  const itemsTotal = filledItems.reduce((s, it) => s + (Number(it.subtotal) || 0), 0);
  const manualTarget = Number(manualTargetStr.replace(/[^\d]/g, '')) || 0;
  const effectiveTarget = filledItems.length > 0 ? itemsTotal : manualTarget;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!code.trim() || !title.trim()) {
      setError('Kode dan judul RAB wajib diisi.');
      return;
    }
    if (endDate < startDate) {
      setError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }
    if (effectiveTarget <= 0) {
      setError('Masukkan minimal 1 item anggaran atau isi pagu total manual lebih dari Rp 0.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          branchId,
          subBranchId: subBranchOptions.length > 0 ? subBranchId : '',
          code: code.trim(),
          title: title.trim(),
          category,
          period: startDate.slice(0, 7),
          startDate,
          endDate,
          targetAmount: effectiveTarget,
          status,
          notes: notes.trim(),
          items: filledItems,
        },
        editingRab?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan RAB.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <h2 className="font-display text-base font-bold text-slate-900">
            {editingRab ? 'Ubah Rencana Anggaran Biaya (RAB)' : 'Buat RAB Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 overflow-y-auto space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Cabang Dapur</label>
              <select
                value={combinedBranchValue}
                disabled={isBranchSelectDisabled}
                onChange={(e) => handleCombinedBranchChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              >
                {renderBranchOptions()}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kode RAB</label>
              <input
                type="text"
                required
                maxLength={40}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="RAB-DWJ-01"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as RabStatus)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              >
                {(Object.keys(RAB_STATUS_LABELS) as RabStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {RAB_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Judul RAB</label>
              <input
                type="text"
                required
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Belanja Bahan Baku & Operasional Desember 2026"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              >
                {RAB_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Mulai</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Selesai</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="pt-3 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Rincian Item RAB</h3>
                <p className="text-xs text-slate-500">
                  Total pagu dihitung otomatis dari rincian item (maks. 30 item).
                </p>
              </div>
              <button
                type="button"
                onClick={addItemRow}
                disabled={items.length >= 30}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Baris
              </button>
            </div>

            <div className="space-y-2">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center bg-slate-50 border border-slate-200 rounded-lg p-2.5"
                >
                  <input
                    type="text"
                    placeholder="Nama item (mis. Beras & Sembako)"
                    maxLength={120}
                    value={item.name}
                    onChange={(e) => updateItem(idx, { name: e.target.value })}
                    className="col-span-12 sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                  />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Qty"
                    value={item.qty}
                    onChange={(e) => updateItem(idx, { qty: Number(e.target.value) })}
                    className="col-span-3 sm:col-span-1 px-2 py-1.5 text-xs font-mono text-right bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                  />
                  <input
                    type="text"
                    placeholder="Satuan"
                    maxLength={40}
                    value={item.unit}
                    onChange={(e) => updateItem(idx, { unit: e.target.value })}
                    className="col-span-4 sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Harga Satuan"
                    value={item.unitPrice || ''}
                    onChange={(e) => updateItem(idx, { unitPrice: Number(e.target.value) })}
                    className="col-span-5 sm:col-span-2 px-2 py-1.5 text-xs font-mono text-right bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                  />
                  <div className="col-span-10 sm:col-span-2 text-right font-mono text-xs font-semibold text-slate-800 tabular-nums px-1">
                    {formatRupiah(item.subtotal)}
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeItemRow(idx)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md cursor-pointer"
                      aria-label="Hapus baris"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {filledItems.length === 0 && (
              <div className="mt-3 max-w-xs">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Atau Isi Pagu Total Manual (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={manualTargetStr}
                  onChange={(e) => setManualTargetStr(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="Contoh: 15000000"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>
            )}

            <div className="mt-4 flex items-center justify-between bg-slate-900 text-white rounded-lg px-4 py-3 text-sm">
              <span className="font-medium">Total Pagu Anggaran RAB</span>
              <span className="font-mono font-bold text-base tabular-nums">
                {formatRupiah(effectiveTarget)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Catatan Tambahan (Opsional)
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan persetujuan, prioritas pembelian, atau jadwal pencairan..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 resize-none"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : editingRab ? 'Simpan Perubahan' : 'Simpan RAB'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
