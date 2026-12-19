import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  DEFAULT_BRANCHES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  SUB_BRANCHES_BY_PARENT,
  type BranchId,
  type PaymentMethod,
  type Rab,
  type SubBranchId,
  type Transaction,
  type TransactionItem,
  type TransactionType,
  type UserProfile,
} from '../types';
import type { TransactionInput } from '../hooks/useFinanceData';
import { formatRupiah, getTodayISO } from '../lib/format';

interface TransactionModalProps {
  open: boolean;
  profile: UserProfile;
  defaultBranchId: BranchId;
  defaultSubBranchId?: SubBranchId | '';
  editingTx: Transaction | null;
  prelinkRab?: Rab | null;
  rabs: Rab[];
  onClose: () => void;
  onSave: (input: TransactionInput, editingId?: string) => Promise<void>;
}

const COMMON_UNITS = [
  'kg',
  'gram',
  'liter',
  'ml',
  'pcs',
  'pack',
  'bungkus',
  'dus',
  'karton',
  'sak',
  'ikat',
  'ekor',
  'porsi',
  'box',
  'tabung',
  'paket',
  'bulan',
];

interface DraftRow {
  name: string;
  qtyStr: string;
  unit: string;
  amountStr: string;
}

const createEmptyRow = (): DraftRow => ({
  name: '',
  qtyStr: '1',
  unit: 'kg',
  amountStr: '',
});

export function TransactionModal({
  open,
  profile,
  defaultBranchId,
  defaultSubBranchId = '',
  editingTx,
  prelinkRab = null,
  rabs,
  onClose,
  onSave,
}: TransactionModalProps) {
  const isAdminPusat = profile.role === 'admin_pusat';

  const [branchId, setBranchId] = useState<BranchId>(defaultBranchId);
  const [subBranchId, setSubBranchId] = useState<SubBranchId | ''>(defaultSubBranchId);
  const [type, setType] = useState<TransactionType>('expense');
  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [incomeAmountStr, setIncomeAmountStr] = useState('');
  const [rows, setRows] = useState<DraftRow[]>([createEmptyRow()]);
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transfer');
  const [referenceNo, setReferenceNo] = useState('');
  const [rabId, setRabId] = useState('');
  const [rabItemName, setRabItemName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingTx) {
      setBranchId(editingTx.branchId);
      setSubBranchId(editingTx.subBranchId ?? '');
      setType(editingTx.type);
      setDate(editingTx.date);
      setCategory(editingTx.category);
      setIncomeAmountStr(String(editingTx.amount));
      if (editingTx.items && editingTx.items.length > 0) {
        setRows(
          editingTx.items.map((it) => {
            const unitPrice =
              it.total !== undefined
                ? it.amount
                : it.qty > 0
                  ? Math.round(it.amount / it.qty)
                  : it.amount;
            return {
              name: it.name,
              qtyStr: String(it.qty),
              unit: it.unit,
              amountStr: String(unitPrice),
            };
          })
        );
      } else {
        setRows([
          editingTx.type === 'expense'
            ? {
                name: editingTx.description,
                qtyStr: '1',
                unit: 'paket',
                amountStr: String(editingTx.amount),
              }
            : createEmptyRow(),
        ]);
      }
      setDescription(editingTx.description);
      setPaymentMethod(editingTx.paymentMethod);
      setReferenceNo(editingTx.referenceNo ?? '');
      setRabId(editingTx.rabId ?? '');
      setRabItemName(editingTx.rabItemName ?? '');
    } else {
      const targetBranch = prelinkRab
        ? prelinkRab.branchId
        : isAdminPusat
          ? defaultBranchId
          : ((profile.branchId !== 'all' && profile.branchId !== 'none'
              ? profile.branchId
              : 'wonojoyo-4') as BranchId);
      setBranchId(targetBranch);
      const validSubs = SUB_BRANCHES_BY_PARENT[targetBranch];
      const preSub = prelinkRab?.subBranchId || defaultSubBranchId;
      setSubBranchId(validSubs.some((s) => s.id === preSub) ? (preSub as SubBranchId) : '');
      setType('expense');
      setDate(getTodayISO());
      setCategory(EXPENSE_CATEGORIES[0]);
      setIncomeAmountStr('');
      setRows([createEmptyRow()]);
      setDescription('');
      setPaymentMethod('transfer');
      setReferenceNo('');
      setRabId(prelinkRab?.id ?? '');
      setRabItemName('');
    }
  }, [open, editingTx, prelinkRab, defaultBranchId, defaultSubBranchId, isAdminPusat, profile.branchId]);

  const subBranchOptions = SUB_BRANCHES_BY_PARENT[branchId];

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const branchRabs = useMemo(
    () => rabs.filter((r) => r.branchId === branchId && r.status !== 'ditutup'),
    [rabs, branchId]
  );

  const selectedRab = useMemo(
    () => rabs.find((r) => r.id === rabId) ?? null,
    [rabs, rabId]
  );

  const parsedItems = useMemo<TransactionItem[]>(() => {
    return rows
      .map((r) => {
        const name = r.name.trim();
        const qty = Number(r.qtyStr.replace(',', '.')) || 0;
        const unit = r.unit.trim() || 'pcs';
        const amount = Number(r.amountStr.replace(/[^\d]/g, '')) || 0;
        const total = Math.round(qty * amount);
        return { name, qty, unit, amount, total };
      })
      .filter((it) => it.name.length > 0 || it.amount > 0);
  }, [rows]);

  const incomeNumericAmount = Number(incomeAmountStr.replace(/[^\d]/g, '')) || 0;

  const totalAmount = useMemo(
    () =>
      rows.reduce((sum, r) => {
        const qty = Number(r.qtyStr.replace(',', '.')) || 0;
        const unitPrice = Number(r.amountStr.replace(/[^\d]/g, '')) || 0;
        return sum + Math.round(qty * unitPrice);
      }, 0),
    [rows]
  );

  if (!open) return null;

  const updateRow = (index: number, patch: Partial<DraftRow>) => {
    setRows((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  const addRow = () => {
    if (rows.length >= 30) return;
    setRows((prev) => [...prev, createEmptyRow()]);
  };

  const removeRow = (index: number) => {
    setRows((prev) => (prev.length === 1 ? [createEmptyRow()] : prev.filter((_, idx) => idx !== index)));
  };

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    setError(null);
    const nextCats = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!nextCats.includes(category)) {
      setCategory(nextCats[0]);
    }
    if (nextType === 'income') {
      setRabId('');
      setRabItemName('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (type === 'income') {
      if (incomeNumericAmount <= 0) {
        setError('Masukkan nominal pemasukan lebih dari Rp 0.');
        return;
      }
      if (description.trim().length < 2) {
        setError('Isi keterangan transaksi minimal 2 karakter.');
        return;
      }

      setSaving(true);
      try {
        await onSave(
          {
            branchId,
            subBranchId: subBranchOptions.length > 0 ? subBranchId : '',
            type: 'income',
            date,
            category,
            amount: incomeNumericAmount,
            description: description.trim().slice(0, 400),
            paymentMethod,
            referenceNo: referenceNo.trim(),
            rabId: '',
            rabTitle: '',
            rabItemName: '',
            items: [],
          },
          editingTx?.id
        );
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (parsedItems.length === 0) {
      setError('Isi minimal satu item produk lengkap dengan nama item dan nominal.');
      return;
    }

    for (let i = 0; i < parsedItems.length; i += 1) {
      const it = parsedItems[i];
      if (!it.name) {
        setError(`Baris ${i + 1}: Nama Item wajib diisi.`);
        return;
      }
      if (it.qty <= 0) {
        setError(`Baris ${i + 1} (${it.name}): Jumlah harus lebih dari 0.`);
        return;
      }
      if (!it.unit) {
        setError(`Baris ${i + 1} (${it.name}): Satuan wajib diisi.`);
        return;
      }
      if (it.amount <= 0) {
        setError(`Baris ${i + 1} (${it.name}): Nominal harus lebih dari Rp 0.`);
        return;
      }
    }

    const computedTotal = parsedItems.reduce(
      (sum, it) => sum + (it.total ?? Math.round(it.qty * it.amount)),
      0
    );
    if (computedTotal <= 0) {
      setError('Total nominal transaksi harus lebih dari Rp 0.');
      return;
    }

    const autoSummary =
      parsedItems.length === 1
        ? `${parsedItems[0].name} (${parsedItems[0].qty} ${parsedItems[0].unit})`
        : `${parsedItems[0].name}, ${parsedItems[1].name}${
            parsedItems.length > 2 ? ` +${parsedItems.length - 2} item lainnya` : ''
          }`;

    const finalDescription = (description.trim() || autoSummary).slice(0, 400);

    setSaving(true);
    try {
      await onSave(
        {
          branchId,
          subBranchId: subBranchOptions.length > 0 ? subBranchId : '',
          type: 'expense',
          date,
          category,
          amount: computedTotal,
          description: finalDescription,
          paymentMethod,
          referenceNo: referenceNo.trim(),
          rabId,
          rabTitle: selectedRab ? selectedRab.title : '',
          rabItemName,
          items: parsedItems,
        },
        editingTx?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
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
      <div
        className={`w-full bg-white border border-slate-200 rounded-xl shadow-xl max-h-[92vh] flex flex-col transition-all ${
          type === 'expense' ? 'max-w-4xl' : 'max-w-lg'
        }`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <h2 className="font-display text-base font-bold text-slate-900">
            {editingTx
              ? 'Ubah Transaksi'
              : prelinkRab
                ? `Catat Realisasi — ${prelinkRab.code}`
                : 'Catat Transaksi Baru'}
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

          {/* Type switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                type === 'income'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pemasukan
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                type === 'expense'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pengeluaran
            </button>
          </div>

          {type === 'income' ? (
            <>
              <div
                className={`grid grid-cols-1 gap-4 ${
                  subBranchOptions.length > 0 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                }`}
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Cabang Dapur</label>
                  <select
                    value={branchId}
                    disabled={!isAdminPusat || Boolean(editingTx)}
                    onChange={(e) => {
                      setBranchId(e.target.value as BranchId);
                      setSubBranchId('');
                      setRabId('');
                      setRabItemName('');
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  >
                    {DEFAULT_BRANCHES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                {subBranchOptions.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Unit / Sub-Dapur</label>
                    <select
                      value={subBranchId}
                      onChange={(e) => setSubBranchId(e.target.value as SubBranchId | '')}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                    >
                      <option value="">Umum / Gabungan</option>
                      {subBranchOptions.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nominal (Rp)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={incomeAmountStr}
                    onChange={(e) => setIncomeAmountStr(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Contoh: 2500000"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  />
                  {incomeNumericAmount > 0 && (
                    <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                      {formatRupiah(incomeNumericAmount)}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Keterangan</label>
                <textarea
                  rows={2}
                  required
                  maxLength={400}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Pembayaran paket catering rutin minggu 2"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 resize-none"
                />
              </div>
            </>
          ) : (
            <>
              <div
                className={`grid grid-cols-1 gap-4 ${
                  subBranchOptions.length > 0 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
                }`}
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Cabang Dapur</label>
                  <select
                    value={branchId}
                    disabled={!isAdminPusat || Boolean(editingTx)}
                    onChange={(e) => {
                      setBranchId(e.target.value as BranchId);
                      setSubBranchId('');
                      setRabId('');
                      setRabItemName('');
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  >
                    {DEFAULT_BRANCHES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                {subBranchOptions.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Unit / Sub-Dapur</label>
                    <select
                      value={subBranchId}
                      onChange={(e) => setSubBranchId(e.target.value as SubBranchId | '')}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                    >
                      <option value="">Umum / Gabungan</option>
                      {subBranchOptions.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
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
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Product Item Table */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-800">
                      Detail Item / Produk
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Masukkan rincian produk untuk menghitung total nominal secara otomatis (maks. 30 baris).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addRow}
                    disabled={rows.length >= 30}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Baris
                  </button>
                </div>

                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                          <th className="py-2.5 px-2.5 font-semibold text-center w-10">No</th>
                          <th className="py-2.5 px-2.5 font-semibold min-w-[180px]">Nama Item</th>
                          <th className="py-2.5 px-2.5 font-semibold w-20 text-right">Jumlah</th>
                          <th className="py-2.5 px-2.5 font-semibold w-24">Satuan</th>
                          <th className="py-2.5 px-2.5 font-semibold w-36 text-right">Nominal (Rp)</th>
                          <th className="py-2.5 px-2.5 font-semibold w-36 text-right">Total (Rp)</th>
                          <th className="py-2.5 px-2 w-9" aria-label="Aksi" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {rows.map((row, idx) => {
                          const rowQty = Number(row.qtyStr.replace(',', '.')) || 0;
                          const rowPrice = Number(row.amountStr.replace(/[^\d]/g, '')) || 0;
                          const rowTotal = Math.round(rowQty * rowPrice);
                          return (
                            <tr key={idx} className="align-middle">
                              <td className="py-2 px-2.5 text-center font-mono text-slate-500 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="text"
                                  maxLength={120}
                                  value={row.name}
                                  onChange={(e) => updateRow(idx, { name: e.target.value })}
                                  placeholder="Contoh: Beras Premium"
                                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50/70 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                                />
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={row.qtyStr}
                                  onChange={(e) =>
                                    updateRow(idx, { qtyStr: e.target.value.replace(/[^0-9.,]/g, '') })
                                  }
                                  placeholder="1"
                                  className="w-full px-2.5 py-1.5 text-xs font-mono text-right tabular-nums bg-slate-50/70 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                                />
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="text"
                                  list="tx-unit-options"
                                  maxLength={40}
                                  value={row.unit}
                                  onChange={(e) => updateRow(idx, { unit: e.target.value })}
                                  placeholder="kg / pcs"
                                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50/70 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                                />
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={row.amountStr}
                                  onChange={(e) =>
                                    updateRow(idx, { amountStr: e.target.value.replace(/[^\d]/g, '') })
                                  }
                                  placeholder="0"
                                  className="w-full px-2.5 py-1.5 text-xs font-mono text-right tabular-nums bg-slate-50/70 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                                />
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap bg-slate-50/40">
                                {formatRupiah(rowTotal)}
                              </td>
                              <td className="py-2 px-1.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => removeRow(idx)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer"
                                  title="Hapus baris"
                                  aria-label={`Hapus baris ${idx + 1}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-900 text-white">
                          <td colSpan={5} className="py-2.5 px-3 text-xs font-medium">
                            Total Keseluruhan ({parsedItems.length} item)
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono text-sm font-bold tabular-nums whitespace-nowrap">
                            {formatRupiah(totalAmount)}
                          </td>
                          <td />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                <datalist id="tx-unit-options">
                  {COMMON_UNITS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Keterangan / Catatan Tambahan (Opsional)
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Otomatis terisi ringkasan nama item jika dikosongkan"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 resize-none"
                />
              </div>
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Metode Pembayaran</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              >
                {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                No. Nota / Referensi (Opsional)
              </label>
              <input
                type="text"
                maxLength={80}
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="INV-001 / NOTA-12"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
          </div>

          {type === 'expense' && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Hubungkan ke RAB (Opsional)
                </label>
                <select
                  value={rabId}
                  onChange={(e) => {
                    setRabId(e.target.value);
                    setRabItemName('');
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                >
                  <option value="">Tidak terkait RAB</option>
                  {branchRabs.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code} — {r.title}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Pengeluaran yang dihubungkan akan otomatis dihitung sebagai realisasi progress RAB.
                </p>
              </div>

              {selectedRab && selectedRab.items.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Rincian Item RAB (Opsional)
                  </label>
                  <select
                    value={rabItemName}
                    onChange={(e) => setRabItemName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  >
                    <option value="">Semua / umum pada RAB ini</option>
                    {selectedRab.items.map((it) => (
                      <option key={it.name} value={it.name}>
                        {it.name} (Anggaran: {formatRupiah(it.subtotal)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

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
              {saving ? 'Menyimpan...' : editingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
