import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  BRANCH_MAP,
  RAB_STATUS_LABELS,
  SUB_BRANCH_MAP,
  type Rab,
  type RabStatus,
  type ScopeBranch,
  type Transaction,
  type UserProfile,
} from '../types';
import {
  clampPercent,
  formatCompactRupiah,
  formatDateId,
  formatPercent,
  formatRupiah,
} from '../lib/format';
import { ConfirmModal } from './ConfirmModal';
import { BRANCH_THEME, SUB_BRANCH_THEME } from '../lib/theme';

interface RabViewProps {
  profile: UserProfile;
  scopeBranch: ScopeBranch;
  rabs: Rab[];
  transactions: Transaction[];
  onOpenNew: () => void;
  onEdit: (rab: Rab) => void;
  onDelete: (id: string) => Promise<void>;
  onQuickExpense: (rab: Rab) => void;
}

export function RabView({
  profile,
  scopeBranch,
  rabs,
  transactions,
  onOpenNew,
  onEdit,
  onDelete,
  onQuickExpense,
}: RabViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | RabStatus>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Rab | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdminPusat = profile.role === 'admin_pusat';
  const isBranchAdmin = profile.role === 'branch_admin';
  const canCreate = isAdminPusat || isBranchAdmin;

  const canModify = (rab: Rab) => {
    if (isAdminPusat) return true;
    if (isBranchAdmin && rab.branchId === profile.branchId && rab.status !== 'ditutup') {
      return true;
    }
    return false;
  };

  const expenseByRab = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.rabId) {
        const list = map.get(tx.rabId) ?? [];
        list.push(tx);
        map.set(tx.rabId, list);
      }
    }
    return map;
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rabs.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        BRANCH_MAP[r.branchId].name.toLowerCase().includes(q)
      );
    });
  }, [rabs, statusFilter, search]);

  const summary = useMemo(() => {
    const totalTarget = filtered.reduce((s, r) => s + r.targetAmount, 0);
    const totalRealized = filtered.reduce((s, r) => {
      const list = expenseByRab.get(r.id) ?? [];
      return s + list.reduce((a, tx) => a + tx.amount, 0);
    }, 0);
    const remaining = totalTarget - totalRealized;
    const pct = totalTarget > 0 ? (totalRealized / totalTarget) * 100 : 0;
    return { totalTarget, totalRealized, remaining, pct };
  }, [filtered, expenseByRab]);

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
      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-indigo-50/80 border border-indigo-200/90 rounded-xl p-4">
          <span className="text-xs font-semibold text-indigo-900">Total Pagu RAB</span>
          <p className="font-mono text-xl font-bold text-indigo-950 tabular-nums mt-1">
            {formatRupiah(summary.totalTarget)}
          </p>
        </div>
        <div className="bg-teal-50/80 border border-teal-200/90 rounded-xl p-4">
          <span className="text-xs font-semibold text-teal-900">Total Realisasi</span>
          <p className="font-mono text-xl font-bold text-teal-950 tabular-nums mt-1">
            {formatRupiah(summary.totalRealized)}
          </p>
        </div>
        <div
          className={`rounded-xl p-4 border ${
            summary.remaining < 0
              ? 'bg-rose-50/85 border-rose-200/90'
              : 'bg-emerald-50/85 border-emerald-200/90'
          }`}
        >
          <span
            className={`text-xs font-semibold ${
              summary.remaining < 0 ? 'text-rose-900' : 'text-emerald-900'
            }`}
          >
            Sisa Anggaran
          </span>
          <p
            className={`font-mono text-xl font-bold tabular-nums mt-1 ${
              summary.remaining < 0 ? 'text-rose-800' : 'text-emerald-950'
            }`}
          >
            {formatRupiah(summary.remaining)}
          </p>
        </div>
        <div
          className={`rounded-xl p-4 border ${
            summary.pct > 100
              ? 'bg-rose-50/85 border-rose-200/90'
              : summary.pct >= 85
                ? 'bg-amber-50/85 border-amber-200/90'
                : 'bg-sky-50/85 border-sky-200/90'
          }`}
        >
          <span
            className={`text-xs font-semibold ${
              summary.pct > 100
                ? 'text-rose-900'
                : summary.pct >= 85
                  ? 'text-amber-900'
                  : 'text-sky-900'
            }`}
          >
            Rata-rata Serapan
          </span>
          <p
            className={`font-mono text-xl font-bold tabular-nums mt-1 ${
              summary.pct > 100
                ? 'text-rose-800'
                : summary.pct >= 85
                  ? 'text-amber-800'
                  : 'text-sky-900'
            }`}
          >
            {formatPercent(summary.pct)}
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 rounded-lg self-start shrink-0 gap-0.5">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'aktif', label: 'Aktif' },
              { id: 'draft', label: 'Draf' },
              { id: 'selesai', label: 'Selesai' },
              { id: 'ditutup', label: 'Ditutup' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === tab.id
                  ? tab.id === 'aktif'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : tab.id === 'selesai'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : tab.id === 'ditutup'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode RAB, judul, atau kategori..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
          />
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={onOpenNew}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Buat RAB Baru
          </button>
        )}
      </div>

      {/* RAB List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-900 mb-1">Belum ada RAB ditemukan</p>
          <p className="text-xs text-slate-500 mb-5">
            Buat Rencana Anggaran Biaya untuk memantau target anggaran vs realisasi belanja dapur.
          </p>
          {canCreate && (
            <button
              type="button"
              onClick={onOpenNew}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Buat RAB Baru
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rab) => {
            const linkedTx = expenseByRab.get(rab.id) ?? [];
            const realized = linkedTx.reduce((s, t) => s + t.amount, 0);
            const remaining = rab.targetAmount - realized;
            const pct = rab.targetAmount > 0 ? (realized / rab.targetAmount) * 100 : 0;
            const isExpanded = expandedId === rab.id;
            const healthText =
              pct > 100 ? 'Melebihi Pagu' : pct >= 85 ? 'Mendekati Batas' : 'Dalam Anggaran';
            const healthColor =
              pct > 100 ? 'text-rose-700' : pct >= 85 ? 'text-amber-700' : 'text-teal-700';
            const barColor =
              pct > 100 ? 'bg-rose-600' : pct >= 85 ? 'bg-amber-500' : 'bg-teal-600';

            const branchTheme = BRANCH_THEME[rab.branchId];
            const statusColor =
              rab.status === 'aktif'
                ? 'text-emerald-700'
                : rab.status === 'selesai'
                  ? 'text-blue-700'
                  : rab.status === 'ditutup'
                    ? 'text-amber-700'
                    : 'text-slate-600';

            return (
              <div
                key={rab.id}
                className={`bg-white border ${branchTheme.cardBorder} rounded-xl overflow-hidden`}
              >
                <div className={`px-5 py-4 ${branchTheme.headerBg} border-b ${branchTheme.headerBorder}`}>
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 mb-1">
                        <span className={`font-mono font-semibold ${branchTheme.codeText}`}>{rab.code}</span>
                        {scopeBranch === 'all' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-slate-700">{BRANCH_MAP[rab.branchId].name}</span>
                          </>
                        )}
                        {rab.subBranchId && SUB_BRANCH_MAP[rab.subBranchId] && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className={`font-semibold ${SUB_BRANCH_THEME[rab.subBranchId].accentText}`}>
                              {SUB_BRANCH_MAP[rab.subBranchId].name}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{rab.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`inline-flex items-center gap-1 font-semibold ${statusColor}`}>
                          {rab.status === 'ditutup' && <Lock className="w-3 h-3" />}
                          {RAB_STATUS_LABELS[rab.status]}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-bold text-slate-900">
                        {rab.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Periode: {formatDateId(rab.startDate)} – {formatDateId(rab.endDate)} ·{' '}
                        {rab.items.length} item anggaran · {linkedTx.length} transaksi realisasi
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {rab.status !== 'ditutup' && (
                        <button
                          type="button"
                          onClick={() => onQuickExpense(rab)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Catat Realisasi
                        </button>
                      )}
                      {canModify(rab) && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEdit(rab)}
                            className="p-1.5 text-slate-600 hover:text-teal-700 hover:bg-white/80 rounded-lg transition-colors cursor-pointer"
                            title="Ubah RAB"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(rab)}
                            className="p-1.5 text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Hapus RAB"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : rab.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-white/85 border border-slate-200 hover:bg-white rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isExpanded ? 'Tutup Rincian' : 'Rincian'}
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="px-5 py-4 bg-white">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`font-semibold ${healthColor}`}>{healthText}</span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatPercent(pct)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums text-slate-600">
                      <span>
                        Realisasi: <strong className="text-teal-800">{formatRupiah(realized)}</strong>
                      </span>
                      <span>
                        Pagu: <strong className="text-indigo-900">{formatRupiah(rab.targetAmount)}</strong>
                      </span>
                      <span>
                        Sisa:{' '}
                        <strong className={remaining < 0 ? 'text-rose-700' : 'text-emerald-700'}>
                          {formatRupiah(remaining)}
                        </strong>
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${clampPercent(pct)}%` }}
                    />
                  </div>
                </div>

                {/* Expanded Details: Items + Linked Transactions */}
                {isExpanded && (
                  <div className="border-t border-slate-200 bg-slate-50/70 p-5 space-y-5">
                    {rab.notes && (
                      <p className="text-xs text-slate-600">
                        <strong className="text-slate-800">Catatan:</strong> {rab.notes}
                      </p>
                    )}

                    {/* Item Breakdown */}
                    <div>
                      <h4 className="text-xs font-semibold text-slate-800 mb-2.5">
                        Rincian Item Anggaran vs Realisasi
                      </h4>
                      {rab.items.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          RAB ini menggunakan pagu total tanpa rincian item.
                        </p>
                      ) : (
                        <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                                <th className="py-2 px-3 font-semibold">Item</th>
                                <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">Volume</th>
                                <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">Harga Satuan</th>
                                <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">Anggaran</th>
                                <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">Realisasi</th>
                                <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">Sisa</th>
                                <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">Serapan</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {rab.items.map((item, idx) => {
                                const itemRealized = linkedTx
                                  .filter(
                                    (t) =>
                                      t.rabItemName &&
                                      t.rabItemName.toLowerCase() === item.name.toLowerCase()
                                  )
                                  .reduce((s, t) => s + t.amount, 0);
                                const itemRem = item.subtotal - itemRealized;
                                const itemPct =
                                  item.subtotal > 0 ? (itemRealized / item.subtotal) * 100 : 0;
                                return (
                                  <tr key={`${item.name}-${idx}`}>
                                    <td className="py-2 px-3 font-medium text-slate-900">
                                      {item.name}
                                    </td>
                                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                      {item.qty} {item.unit}
                                    </td>
                                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                      {formatRupiah(item.unitPrice)}
                                    </td>
                                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                                      {formatRupiah(item.subtotal)}
                                    </td>
                                    <td className="py-2 px-3 text-right font-mono tabular-nums text-teal-700 whitespace-nowrap">
                                      {formatRupiah(itemRealized)}
                                    </td>
                                    <td
                                      className={`py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                                        itemRem < 0 ? 'text-rose-700' : 'text-slate-700'
                                      }`}
                                    >
                                      {formatRupiah(itemRem)}
                                    </td>
                                    <td
                                      className={`py-2 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                                        itemPct > 100
                                          ? 'text-rose-700'
                                          : itemPct >= 85
                                            ? 'text-amber-700'
                                            : 'text-slate-700'
                                      }`}
                                    >
                                      {formatPercent(itemPct)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Linked Transactions */}
                    <div>
                      <h4 className="text-xs font-semibold text-slate-800 mb-2.5">
                        Riwayat Transaksi Realisasi ({linkedTx.length})
                      </h4>
                      {linkedTx.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Belum ada pengeluaran yang dihubungkan ke RAB ini.
                        </p>
                      ) : (
                        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
                          {linkedTx.map((tx) => (
                            <div
                              key={tx.id}
                              className="px-3 py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-slate-900 truncate">
                                  {tx.description}
                                </p>
                                <p className="text-slate-500">
                                  {formatDateId(tx.date)}
                                  {tx.rabItemName ? ` · Item: ${tx.rabItemName}` : ''}
                                  {' · '}
                                  {tx.createdByName}
                                </p>
                              </div>
                              <span className="font-mono font-semibold text-rose-700 tabular-nums whitespace-nowrap shrink-0">
                                {formatCompactRupiah(tx.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Hapus RAB?"
        description={
          pendingDelete
            ? `RAB "${pendingDelete.code} — ${pendingDelete.title}" akan dihapus. Transaksi pengeluaran yang sudah tercatat tidak akan ikut terhapus.`
            : ''
        }
        confirmLabel="Hapus RAB"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
