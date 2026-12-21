import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  BRANCH_MAP,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  SUB_BRANCH_MAP,
  type ScopeBranch,
  type Transaction,
  type UserProfile,
} from '../types';
import { formatDateId, formatRupiah } from '../lib/format';
import { ConfirmModal } from './ConfirmModal';
import { TransactionDetailModal } from './TransactionDetailModal';
import { BRANCH_THEME, SUB_BRANCH_THEME } from '../lib/theme';

interface TransactionsViewProps {
  profile: UserProfile;
  scopeBranch: ScopeBranch;
  transactions: Transaction[];
  allScopedTransactions?: Transaction[];
  onOpenNew: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => Promise<void>;
}

export function TransactionsView({
  profile,
  scopeBranch,
  transactions,
  allScopedTransactions,
  onOpenNew,
  onEdit,
  onDelete,
}: TransactionsViewProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);
  const [viewingTx, setViewingTx] = useState<Transaction | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdminPusat = profile.role === 'admin_pusat';
  const isBranchAdmin = profile.role === 'branch_admin';

  const allCategories = useMemo(() => {
    const base =
      typeFilter === 'income'
        ? INCOME_CATEGORIES
        : typeFilter === 'expense'
          ? EXPENSE_CATEGORIES
          : Array.from(new Set([...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES]));
    const extras = transactions.map((t) => t.category).filter((c) => !base.includes(c));
    return Array.from(new Set([...base, ...extras]));
  }, [typeFilter, transactions]);

  // Sort chronologically (earliest date on top) and compute real-time running balance
  const runningBalanceMap = useMemo(() => {
    const source = allScopedTransactions ?? transactions;
    const sortedAsc = [...source].sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      if (cmp !== 0) return cmp;
      const aSec = a.createdAt?.seconds ?? 0;
      const bSec = b.createdAt?.seconds ?? 0;
      if (aSec !== bSec) return aSec - bSec;
      return a.id.localeCompare(b.id);
    });
    const map = new Map<string, number>();
    let running = 0;
    for (const tx of sortedAsc) {
      running += tx.type === 'income' ? tx.amount : -tx.amount;
      map.set(tx.id, running);
    }
    return map;
  }, [allScopedTransactions, transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((t) => {
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (!q) return true;
        const itemMatch = (t.items ?? []).some((it) => it.name.toLowerCase().includes(q));
        return (
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          (t.referenceNo ?? '').toLowerCase().includes(q) ||
          (t.rabTitle ?? '').toLowerCase().includes(q) ||
          t.createdByName.toLowerCase().includes(q) ||
          itemMatch
        );
      })
      .sort((a, b) => {
        const cmp = a.date.localeCompare(b.date);
        if (cmp !== 0) return cmp;
        const aSec = a.createdAt?.seconds ?? 0;
        const bSec = b.createdAt?.seconds ?? 0;
        if (aSec !== bSec) return aSec - bSec;
        return a.id.localeCompare(b.id);
      });
  }, [transactions, typeFilter, categoryFilter, search]);

  const totals = useMemo(() => {
    const income = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { income, expense, net: income - expense };
  }, [filtered]);

  const canEdit = (tx: Transaction) =>
    isAdminPusat ||
    (isBranchAdmin && tx.branchId === profile.branchId) ||
    tx.createdBy === profile.uid;

  const canDelete = (tx: Transaction) =>
    isAdminPusat || (isBranchAdmin && tx.branchId === profile.branchId);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await onDelete(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start shrink-0">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'income', label: 'Pemasukan' },
              { id: 'expense', label: 'Pengeluaran' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTypeFilter(item.id);
                setCategoryFilter('all');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                typeFilter === item.id
                  ? item.id === 'income'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : item.id === 'expense'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari keterangan, nama produk, no. referensi, atau RAB..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
        >
          <option value="all">Semua Kategori</option>
          {allCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={onOpenNew}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Catat Transaksi
        </button>
      </div>

      {/* Totals Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <div className="flex items-baseline justify-between sm:block bg-emerald-50/85 border border-emerald-200/90 rounded-xl p-4">
          <span className="text-xs font-semibold text-emerald-900">
            Pemasukan ({filtered.filter((t) => t.type === 'income').length})
          </span>
          <p className="font-mono text-lg font-bold text-emerald-950 tabular-nums mt-0.5">
            {formatRupiah(totals.income)}
          </p>
        </div>
        <div className="flex items-baseline justify-between sm:block bg-rose-50/85 border border-rose-200/90 rounded-xl p-4">
          <span className="text-xs font-semibold text-rose-900">
            Pengeluaran ({filtered.filter((t) => t.type === 'expense').length})
          </span>
          <p className="font-mono text-lg font-bold text-rose-950 tabular-nums mt-0.5">
            {formatRupiah(totals.expense)}
          </p>
        </div>
        <div
          className={`flex items-baseline justify-between sm:block rounded-xl p-4 border ${
            totals.net >= 0
              ? 'bg-sky-50/85 border-sky-200/90'
              : 'bg-rose-100/75 border-rose-300'
          }`}
        >
          <span
            className={`text-xs font-semibold ${
              totals.net >= 0 ? 'text-sky-900' : 'text-rose-900'
            }`}
          >
            Selisih Bersih ({filtered.length} baris)
          </span>
          <p
            className={`font-mono text-lg font-bold tabular-nums mt-0.5 ${
              totals.net >= 0 ? 'text-sky-950' : 'text-rose-800'
            }`}
          >
            {formatRupiah(totals.net)}
          </p>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900 mb-1">Tidak ada transaksi ditemukan</p>
            <p className="text-xs text-slate-500 mb-5">
              Coba ubah kata kunci pencarian atau filter periode, atau tambahkan catatan baru.
            </p>
            <button
              type="button"
              onClick={onOpenNew}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Catat Transaksi
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-100/90 border-b border-slate-200 text-xs text-slate-700 text-left">
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Tanggal</th>
                  {scopeBranch === 'all' && (
                    <th className="py-3 px-3 font-semibold whitespace-nowrap">Cabang</th>
                  )}
                  <th className="py-3 px-3 font-semibold">Keterangan & Detail Item</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">Metode</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">Pencatat</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Nominal</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Saldo</th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => {
                  const hasItems = Boolean(tx.items && tx.items.length > 0);
                  const isExpanded = expandedTxId === tx.id;
                  const colSpanCount = scopeBranch === 'all' ? 8 : 7;
                  const runningBalance = runningBalanceMap.get(tx.id) ?? 0;
                  return (
                    <React.Fragment key={tx.id}>
                      <tr className="even:bg-slate-50/55 hover:bg-teal-50/40 transition-colors">
                        <td className="py-3 px-4 text-xs font-mono text-slate-600 whitespace-nowrap tabular-nums">
                          {formatDateId(tx.date)}
                          {tx.referenceNo && (
                            <span className="block text-[11px] text-slate-400 mt-0.5">
                              {tx.referenceNo}
                            </span>
                          )}
                        </td>
                        {scopeBranch === 'all' && (
                          <td className="py-3 px-3 text-xs whitespace-nowrap">
                            <span className={`font-semibold ${BRANCH_THEME[tx.branchId].accentText}`}>
                              {BRANCH_MAP[tx.branchId]?.shortName}
                            </span>
                            {tx.subBranchId && SUB_BRANCH_MAP[tx.subBranchId] && (
                              <span className={`block text-[11px] font-medium ${SUB_BRANCH_THEME[tx.subBranchId].accentText}`}>
                                {SUB_BRANCH_MAP[tx.subBranchId].name}
                              </span>
                            )}
                          </td>
                        )}
                        <td className="py-3 px-3 min-w-[220px]">
                          <p className="font-medium text-slate-900">{tx.description}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            <span
                              className={
                                tx.type === 'income'
                                  ? 'text-emerald-700 font-medium'
                                  : 'text-rose-700 font-medium'
                              }
                            >
                              {tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span>{tx.category}</span>
                            {scopeBranch !== 'all' && tx.subBranchId && SUB_BRANCH_MAP[tx.subBranchId] && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="text-teal-700 font-medium">
                                  {SUB_BRANCH_MAP[tx.subBranchId].name}
                                </span>
                              </>
                            )}
                            {tx.rabTitle && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="text-teal-700">
                                  RAB: {tx.rabTitle}
                                  {tx.rabItemName ? ` (${tx.rabItemName})` : ''}
                                </span>
                              </>
                            )}
                            {hasItems && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <button
                                  type="button"
                                  onClick={() => setExpandedTxId(isExpanded ? null : tx.id)}
                                  className="inline-flex items-center gap-0.5 text-teal-700 font-medium hover:underline cursor-pointer"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-3 h-3" />
                                  ) : (
                                    <ChevronRight className="w-3 h-3" />
                                  )}
                                  {tx.items!.length} item produk
                                </button>
                              </>
                            )}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                          {PAYMENT_METHOD_LABELS[tx.paymentMethod] ?? tx.paymentMethod}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                          {tx.createdByName}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold whitespace-nowrap tabular-nums ${
                            tx.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'} {formatRupiah(tx.amount)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold whitespace-nowrap tabular-nums ${
                            runningBalance >= 0 ? 'text-slate-900' : 'text-rose-700'
                          }`}
                        >
                          {formatRupiah(runningBalance)}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingTx(tx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                              title="Lihat detail transaksi"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View</span>
                            </button>
                            {canEdit(tx) && (
                              <button
                                type="button"
                                onClick={() => onEdit(tx)}
                                className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                                title="Ubah transaksi"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canDelete(tx) && (
                              <button
                                type="button"
                                onClick={() => setPendingDelete(tx)}
                                className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                                title="Hapus transaksi"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {hasItems && isExpanded && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={colSpanCount} className="px-4 py-3 sm:px-8">
                            <div className="border border-slate-200 bg-white rounded-lg overflow-hidden max-w-3xl">
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                                    <th className="py-2 px-3 font-semibold w-10 text-center">No</th>
                                    <th className="py-2 px-3 font-semibold">Nama Item</th>
                                    <th className="py-2 px-3 font-semibold text-right">Jumlah</th>
                                    <th className="py-2 px-3 font-semibold">Satuan</th>
                                    <th className="py-2 px-3 font-semibold text-right">Nominal</th>
                                    <th className="py-2 px-3 font-semibold text-right">Total</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {tx.items!.map((item, idx) => (
                                    <tr key={`${item.name}-${idx}`}>
                                      <td className="py-1.5 px-3 text-center font-mono text-slate-500 tabular-nums">
                                        {idx + 1}
                                      </td>
                                      <td className="py-1.5 px-3 font-medium text-slate-900">
                                        {item.name}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                        {item.qty}
                                      </td>
                                      <td className="py-1.5 px-3 text-slate-600">{item.unit}</td>
                                      <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                        {formatRupiah(
                                          item.total !== undefined
                                            ? item.amount
                                            : item.qty > 0
                                              ? Math.round(item.amount / item.qty)
                                              : item.amount
                                        )}
                                      </td>
                                      <td className="py-1.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                                        {formatRupiah(item.total ?? item.amount)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <TransactionDetailModal
        transaction={viewingTx}
        canEdit={viewingTx ? canEdit(viewingTx) : false}
        onClose={() => setViewingTx(null)}
        onEdit={onEdit}
      />

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Hapus Transaksi?"
        description={
          pendingDelete
            ? `Transaksi "${pendingDelete.description}" sebesar ${formatRupiah(
                pendingDelete.amount
              )} akan dihapus permanen dari buku kas dan perhitungan RAB.`
            : ''
        }
        confirmLabel="Hapus Transaksi"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
