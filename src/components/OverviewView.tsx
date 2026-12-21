import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Database,
  History,
  Plus,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BRANCH_MAP,
  SUB_BRANCHES_BY_PARENT,
  type ActiveTab,
  type BranchId,
  type BranchInfo,
  type Rab,
  type ScopeBranch,
  type ScopeSubBranch,
  type Transaction,
} from '../types';
import {
  clampPercent,
  formatCompactRupiah,
  formatDateId,
  formatMonthLabel,
  formatPercent,
  formatRupiah,
  formatShortMonthLabel,
} from '../lib/format';
import { BRANCH_THEME, SUB_BRANCH_THEME } from '../lib/theme';

interface OverviewViewProps {
  isAdminPusat: boolean;
  scopeBranch: ScopeBranch;
  scopeSubBranch?: ScopeSubBranch;
  monthFilter: string;
  branches: BranchInfo[];
  transactions: Transaction[];
  allScopedTransactions: Transaction[]; // ignores monthFilter for monthly trend chart
  rabs: Rab[];
  onSelectBranch: (b: ScopeBranch) => void;
  onSelectSubBranch?: (sub: ScopeSubBranch) => void;
  onNavigate: (tab: ActiveTab) => void;
  onOpenNewTx: () => void;
  onOpenNewRab: () => void;
  onSeedSamples: () => Promise<void>;
  hasAnyDataInDb: boolean;
}

const PIE_COLORS = ['#0d9488', '#2563eb', '#f59e0b', '#e11d48', '#7c3aed', '#0891b2'];

function getPreviousMonthKey(monthKey: string): string | null {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return null;
  const [y, m] = monthKey.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return null;
  if (m === 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function OverviewView({
  isAdminPusat,
  scopeBranch,
  scopeSubBranch = 'all',
  monthFilter,
  branches,
  transactions,
  allScopedTransactions,
  rabs,
  onSelectBranch,
  onSelectSubBranch,
  onNavigate,
  onOpenNewTx,
  onOpenNewRab,
  onSeedSamples,
  hasAnyDataInDb,
}: OverviewViewProps) {
  const [seeding, setSeeding] = useState(false);

  const prevMonthKey = monthFilter === 'all' ? null : getPreviousMonthKey(monthFilter);

  const stats = useMemo(() => {
    const previousBalance =
      monthFilter === 'all'
        ? 0
        : allScopedTransactions
            .filter((t) => t.monthKey && t.monthKey < monthFilter)
            .reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);

    const previousTxCount =
      monthFilter === 'all'
        ? 0
        : allScopedTransactions.filter((t) => t.monthKey && t.monthKey < monthFilter).length;

    const income = transactions
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const expense = transactions
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const net = previousBalance + income - expense;

    const spentByRab = new Map<string, number>();
    for (const tx of allScopedTransactions) {
      if (tx.type === 'expense' && tx.rabId) {
        spentByRab.set(tx.rabId, (spentByRab.get(tx.rabId) ?? 0) + tx.amount);
      }
    }

    return { previousBalance, previousTxCount, income, expense, net, spentByRab };
  }, [transactions, allScopedTransactions, monthFilter]);

  const branchCards = useMemo(() => {
    return branches.map((b) => {
      const bPrevBalance =
        monthFilter === 'all'
          ? 0
          : allScopedTransactions
              .filter((t) => t.branchId === b.id && t.monthKey && t.monthKey < monthFilter)
              .reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
      const bTx = transactions.filter((t) => t.branchId === b.id);
      const inc = bTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const exp = bTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const bRabs = rabs.filter((r) => r.branchId === b.id);
      const pagu = bRabs.reduce((s, r) => s + r.targetAmount, 0);
      const real = bRabs.reduce((s, r) => s + (stats.spentByRab.get(r.id) ?? 0), 0);
      return {
        branch: b,
        prevBalance: bPrevBalance,
        income: inc,
        expense: exp,
        net: bPrevBalance + inc - exp,
        txCount: bTx.length,
        rabCount: bRabs.length,
        rabPct: pagu > 0 ? (real / pagu) * 100 : 0,
      };
    });
  }, [branches, transactions, allScopedTransactions, monthFilter, rabs, stats.spentByRab]);

  const subBranchList = scopeBranch === 'all' ? [] : SUB_BRANCHES_BY_PARENT[scopeBranch];
  const subBranchCards = useMemo(() => {
    if (subBranchList.length === 0 || scopeSubBranch !== 'all') return [];
    return subBranchList.map((sub) => {
      const sPrevBalance =
        monthFilter === 'all'
          ? 0
          : allScopedTransactions
              .filter((t) => t.subBranchId === sub.id && t.monthKey && t.monthKey < monthFilter)
              .reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
      const sTx = transactions.filter((t) => t.subBranchId === sub.id);
      const inc = sTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const exp = sTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const sRabs = rabs.filter((r) => r.subBranchId === sub.id);
      return {
        sub,
        prevBalance: sPrevBalance,
        income: inc,
        expense: exp,
        net: sPrevBalance + inc - exp,
        txCount: sTx.length,
        rabCount: sRabs.length,
      };
    });
  }, [subBranchList, scopeSubBranch, transactions, allScopedTransactions, monthFilter, rabs]);

  const monthlyTrend = useMemo(() => {
    const map = new Map<string, { monthKey: string; label: string; pemasukan: number; pengeluaran: number }>();
    for (const tx of allScopedTransactions) {
      const existing = map.get(tx.monthKey) ?? {
        monthKey: tx.monthKey,
        label: formatShortMonthLabel(tx.monthKey),
        pemasukan: 0,
        pengeluaran: 0,
      };
      if (tx.type === 'income') existing.pemasukan += tx.amount;
      else existing.pengeluaran += tx.amount;
      map.set(tx.monthKey, existing);
    }
    return Array.from(map.values())
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .slice(-6);
  }, [allScopedTransactions]);

  const expenseCategories = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type === 'expense') {
        map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
      }
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [transactions]);

  const branchComparisonData = useMemo(() => {
    return branchCards.map((c) => ({
      label: c.branch.shortName,
      pemasukan: c.income,
      pengeluaran: c.expense,
    }));
  }, [branchCards]);

  const activeRabs = useMemo(() => {
    return rabs.slice(0, 5).map((r) => {
      const realized = stats.spentByRab.get(r.id) ?? 0;
      const pct = r.targetAmount > 0 ? (realized / r.targetAmount) * 100 : 0;
      return { rab: r, realized, pct };
    });
  }, [rabs, stats.spentByRab]);

  const recentTx = useMemo(() => transactions.slice(0, 7), [transactions]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedSamples();
    } finally {
      setSeeding(false);
    }
  };

  if (!hasAnyDataInDb) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 sm:p-14 text-center max-w-2xl mx-auto mt-6">
        <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-4">
          <Wallet className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-bold text-slate-900 mb-2">
          Belum Ada Data Keuangan Tercatat
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto mb-7">
          Mulai catat transaksi pemasukan atau pengeluaran pertama Anda, buat Rencana Anggaran Biaya (RAB),
          atau muat contoh data awal untuk melihat laporan visual 3 cabang dapur.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenNewTx}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Catat Transaksi Pertama
          </button>
          <button
            type="button"
            onClick={onOpenNewRab}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ReceiptText className="w-4 h-4" />
            Buat RAB Baru
          </button>
          {isAdminPusat && (
            <button
              type="button"
              onClick={() => void handleSeed()}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Memuat Contoh...' : 'Muat Contoh Data 3 Dapur'}
            </button>
          )}
        </div>
      </div>
    );
  }

  const isExpenseOnlySubTab =
    scopeSubBranch === 'ngasem' ||
    scopeSubBranch === 'tugurejo' ||
    scopeSubBranch === 'pagu';

  return (
    <div className="space-y-6">
      {/* KPI Strip: Saldo Bulan Sebelumnya + Total Pemasukan - Total Pengeluaran = Saldo Bersih */}
      {isExpenseOnlySubTab ? (
        <div className="grid grid-cols-1 max-w-sm">
          <div className="bg-rose-50/85 border border-rose-200/90 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-rose-800">Total Pengeluaran</span>
              <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <ArrowDownRight className="w-4 h-4" />
              </div>
            </div>
            <p className="font-mono text-2xl font-bold text-rose-950 tabular-nums tracking-tight">
              {formatRupiah(stats.expense)}
            </p>
            <p className="text-xs text-rose-700/80 mt-1.5 tabular-nums">
              {transactions.filter((t) => t.type === 'expense').length} transaksi keluar
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-indigo-50/80 border border-indigo-200/90 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-indigo-900">Saldo Bulan Sebelumnya</span>
              <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <History className="w-4 h-4" />
              </div>
            </div>
            <p
              className={`font-mono text-2xl font-bold tabular-nums tracking-tight ${
                stats.previousBalance >= 0 ? 'text-indigo-950' : 'text-rose-700'
              }`}
            >
              {formatRupiah(stats.previousBalance)}
            </p>
            <p className="text-xs text-indigo-800/75 mt-1.5 tabular-nums">
              {prevMonthKey
                ? `Saldo akhir ${formatMonthLabel(prevMonthKey)}`
                : 'Semua periode dipilih (saldo awal Rp 0)'}
            </p>
          </div>

          <div className="bg-emerald-50/85 border border-emerald-200/90 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-emerald-900">Total Pemasukan</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
            <p className="font-mono text-2xl font-bold text-emerald-950 tabular-nums tracking-tight">
              {formatRupiah(stats.income)}
            </p>
            <p className="text-xs text-emerald-800/75 mt-1.5 tabular-nums">
              {transactions.filter((t) => t.type === 'income').length} transaksi masuk
            </p>
          </div>

          <div className="bg-rose-50/85 border border-rose-200/90 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-rose-900">Total Pengeluaran</span>
              <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <ArrowDownRight className="w-4 h-4" />
              </div>
            </div>
            <p className="font-mono text-2xl font-bold text-rose-950 tabular-nums tracking-tight">
              {formatRupiah(stats.expense)}
            </p>
            <p className="text-xs text-rose-800/75 mt-1.5 tabular-nums">
              {transactions.filter((t) => t.type === 'expense').length} transaksi keluar
            </p>
          </div>

          <div
            className={`rounded-xl p-5 border ${
              stats.net >= 0
                ? 'bg-sky-50/85 border-sky-200/90'
                : 'bg-rose-100/75 border-rose-300'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <span
                className={`text-xs font-semibold ${
                  stats.net >= 0 ? 'text-sky-900' : 'text-rose-900'
                }`}
              >
                Saldo Bersih
              </span>
              {stats.net < 0 ? (
                <span className="text-xs font-bold text-rose-700">Defisit</span>
              ) : (
                <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4" />
                </div>
              )}
            </div>
            <p
              className={`font-mono text-2xl font-bold tabular-nums tracking-tight ${
                stats.net >= 0 ? 'text-sky-950' : 'text-rose-800'
              }`}
            >
              {formatRupiah(stats.net)}
            </p>
            <p
              className={`text-xs mt-1.5 ${
                stats.net >= 0 ? 'text-sky-800/75' : 'text-rose-800/85'
              }`}
            >
              {monthFilter === 'all'
                ? 'Akumulasi seluruh periode'
                : `Saldo awal + masuk − keluar · ${formatMonthLabel(monthFilter)}`}
            </p>
          </div>
        </div>
      )}

      {/* Consolidated 3-Kitchen Summary Cards (Admin Pusat in 'all' view) */}
      {isAdminPusat && scopeBranch === 'all' && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Ringkasan per Cabang Dapur
            </h2>
            <span className="text-xs text-slate-500">Klik cabang untuk melihat detail</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {branchCards.map(({ branch, prevBalance, income, expense, net, txCount, rabCount, rabPct }) => {
              const theme = BRANCH_THEME[branch.id];
              return (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => onSelectBranch(branch.id as BranchId)}
                  className={`text-left bg-white border ${theme.cardBorder} ${theme.cardHoverBorder} rounded-xl overflow-hidden transition-colors cursor-pointer group`}
                >
                  <div className={`px-5 py-3.5 ${theme.headerBg} border-b ${theme.headerBorder} flex items-start justify-between gap-3`}>
                    <div className="min-w-0">
                      <p className={`text-xs font-mono font-semibold ${theme.codeText}`}>{branch.code}</p>
                      <h3 className="font-display text-sm font-bold text-slate-900 truncate mt-0.5">
                        {branch.name}
                      </h3>
                    </div>
                    <ArrowRight className={`w-4 h-4 ${theme.accentText} group-hover:translate-x-0.5 transition-transform shrink-0 mt-1`} />
                  </div>

                  <div className="p-5">
                    {prevMonthKey && (
                      <div className="flex items-baseline justify-between gap-2 text-xs mb-2.5 pb-2.5 border-b border-slate-100">
                        <span className="text-slate-500">Saldo bln lalu</span>
                        <span
                          className={`font-mono font-medium tabular-nums ${
                            prevBalance >= 0 ? 'text-indigo-800' : 'text-rose-700'
                          }`}
                        >
                          {formatRupiah(prevBalance)}
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3 text-xs mb-3.5 pb-3.5 border-b border-slate-100">
                      <div>
                        <span className="text-slate-500 block">Pemasukan</span>
                        <span className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5 block">
                          {formatCompactRupiah(income)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Pengeluaran</span>
                        <span className="font-mono font-semibold text-rose-700 tabular-nums mt-0.5 block">
                          {formatCompactRupiah(expense)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="text-slate-600 font-medium">Saldo Bersih</span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          net >= 0 ? 'text-sky-900' : 'text-rose-700'
                        }`}
                      >
                        {formatRupiah(net)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-2 tabular-nums">
                      {txCount} transaksi · {rabCount} RAB · serapan {formatPercent(rabPct)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Sub-Kitchen Summary Cards (Dapur Papar-Wates / Dapur Pagu Group) */}
      {subBranchCards.length > 0 && onSelectSubBranch && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Ringkasan per Sub-Dapur
            </h2>
            <span className="text-xs text-slate-500">Klik unit dapur untuk melihat detail</span>
          </div>
          <div
            className={`grid grid-cols-1 gap-4 ${
              subBranchCards.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
            }`}
          >
            {subBranchCards.map(({ sub, prevBalance, income, expense, net, txCount, rabCount }) => {
              const subTheme = SUB_BRANCH_THEME[sub.id];
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => onSelectSubBranch(sub.id)}
                  className={`text-left bg-white border ${subTheme.cardBorder} ${subTheme.cardHoverBorder} rounded-xl overflow-hidden transition-colors cursor-pointer group`}
                >
                  <div className={`px-5 py-3.5 ${subTheme.headerBg} border-b ${subTheme.headerBorder} flex items-start justify-between gap-3`}>
                    <div className="min-w-0">
                      <p className={`text-xs font-mono font-semibold ${subTheme.codeText}`}>{sub.code}</p>
                      <h3 className="font-display text-sm font-bold text-slate-900 truncate mt-0.5">
                        {sub.name}
                      </h3>
                    </div>
                    <ArrowRight className={`w-4 h-4 ${subTheme.accentText} group-hover:translate-x-0.5 transition-transform shrink-0 mt-1`} />
                  </div>

                  <div className="p-5">
                    {prevMonthKey && (
                      <div className="flex items-baseline justify-between gap-2 text-xs mb-2.5 pb-2.5 border-b border-slate-100">
                        <span className="text-slate-500">Saldo bln lalu</span>
                        <span
                          className={`font-mono font-medium tabular-nums ${
                            prevBalance >= 0 ? 'text-indigo-800' : 'text-rose-700'
                          }`}
                        >
                          {formatRupiah(prevBalance)}
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3 text-xs mb-3.5 pb-3.5 border-b border-slate-100">
                      <div>
                        <span className="text-slate-500 block">Pemasukan</span>
                        <span className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5 block">
                          {formatCompactRupiah(income)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Pengeluaran</span>
                        <span className="font-mono font-semibold text-rose-700 tabular-nums mt-0.5 block">
                          {formatCompactRupiah(expense)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="text-slate-600 font-medium">Saldo Bersih</span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          net >= 0 ? 'text-sky-900' : 'text-rose-700'
                        }`}
                      >
                        {formatRupiah(net)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-2 tabular-nums">
                      {txCount} transaksi · {rabCount} RAB
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 bg-gradient-to-r from-emerald-50/50 via-white to-rose-50/40 border-b border-slate-100 flex items-baseline justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                {scopeBranch === 'all' && isAdminPusat
                  ? 'Perbandingan Arus Kas 3 Cabang'
                  : 'Tren Pemasukan & Pengeluaran'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {scopeBranch === 'all' && isAdminPusat
                  ? 'Total pemasukan vs pengeluaran masing-masing dapur'
                  : 'Ringkasan 6 bulan terakhir'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-700 font-medium shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
                Pengeluaran
              </span>
            </div>
          </div>

          <div className="p-5 h-[286px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={
                  scopeBranch === 'all' && isAdminPusat
                    ? branchComparisonData
                    : monthlyTrend.map(({ label, pemasukan, pengeluaran }) => ({
                        label,
                        pemasukan,
                        pengeluaran,
                      }))
                }
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                barGap={6}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactRupiah(Number(v)).replace('Rp ', '')}
                  width={60}
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value))}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="pemasukan" name="Pemasukan" fill="#059669" radius={[5, 5, 0, 0]} maxBarSize={42} />
                <Bar dataKey="pengeluaran" name="Pengeluaran" fill="#e11d48" radius={[5, 5, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expense Category Breakdown */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 bg-gradient-to-r from-amber-50/55 via-white to-sky-50/40 border-b border-slate-100">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Komposisi Pengeluaran
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Berdasarkan kategori terbesar pada periode aktif
            </p>
          </div>
          <div className="p-5 flex-1 flex flex-col">

          {expenseCategories.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 py-10">
              Belum ada data pengeluaran pada periode ini.
            </div>
          ) : (
            <div className="flex-1 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
              <div className="w-full sm:w-[190px] h-[190px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseCategories}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {expenseCategories.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatRupiah(Number(value))}
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 w-full space-y-2.5 min-w-0">
                {expenseCategories.map((cat, idx) => {
                  const pct = stats.expense > 0 ? (cat.value / stats.expense) * 100 : 0;
                  return (
                    <div key={cat.name} className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                        />
                        <span className="text-slate-700 truncate">{cat.name}</span>
                      </div>
                      <span className="font-mono text-slate-900 tabular-nums shrink-0">
                        {formatPercent(pct)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Bottom Grid: RAB Progress + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-teal-50/60 border-b border-teal-100 flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-teal-950">
              Progress RAB
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('rabs')}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer whitespace-nowrap"
            >
              Kelola Semua
            </button>
          </div>
          <div className="p-5">

          {activeRabs.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-500 mb-3">Belum ada RAB untuk cakupan ini.</p>
              <button
                type="button"
                onClick={onOpenNewRab}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                + Tambah RAB Baru
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {activeRabs.map(({ rab, realized, pct }) => (
                <div key={rab.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3 mb-1.5">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{rab.title}</p>
                      <p className="text-xs text-slate-500">
                        {rab.code} · {BRANCH_MAP[rab.branchId]?.shortName}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                        pct > 100
                          ? 'text-rose-700'
                          : pct >= 85
                            ? 'text-amber-700'
                            : 'text-teal-700'
                      }`}
                    >
                      {formatPercent(pct)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct > 100
                          ? 'bg-rose-600'
                          : pct >= 85
                            ? 'bg-amber-500'
                            : 'bg-teal-600'
                      }`}
                      style={{ width: `${clampPercent(pct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mt-1 tabular-nums">
                    <span>Realisasi: {formatCompactRupiah(realized)}</span>
                    <span>Pagu: {formatCompactRupiah(rab.targetAmount)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-sky-50/65 border-b border-sky-100 flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-sky-950">
              Transaksi Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer whitespace-nowrap"
            >
              Lihat Buku Kas
            </button>
          </div>
          <div className="p-5">

          {recentTx.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Tidak ada transaksi pada periode yang dipilih.
            </p>
          ) : (
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                    <th className="pb-2.5 font-medium pr-3">Tanggal</th>
                    <th className="pb-2.5 font-medium pr-3">Keterangan</th>
                    {scopeBranch === 'all' && (
                      <th className="pb-2.5 font-medium pr-3">Cabang</th>
                    )}
                    <th className="pb-2.5 font-medium text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentTx.map((tx) => (
                    <tr key={tx.id} className="even:bg-slate-50/50 hover:bg-sky-50/40 transition-colors">
                      <td className="py-2.5 pr-3 text-xs font-mono text-slate-500 whitespace-nowrap tabular-nums">
                        {formatDateId(tx.date)}
                      </td>
                      <td className="py-2.5 pr-3 min-w-[180px]">
                        <p className="text-slate-900 font-medium truncate max-w-[260px]">
                          {tx.description}
                        </p>
                        <p className="text-xs text-slate-500">
                          <span className={tx.type === 'income' ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'}>
                            {tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                          </span>
                          {' · '}{tx.category}
                          {tx.rabTitle ? ` · ${tx.rabTitle}` : ''}
                        </p>
                      </td>
                      {scopeBranch === 'all' && (
                        <td className={`py-2.5 pr-3 text-xs font-medium whitespace-nowrap ${BRANCH_THEME[tx.branchId].accentText}`}>
                          {BRANCH_MAP[tx.branchId]?.shortName}
                        </td>
                      )}
                      <td
                        className={`py-2.5 text-right font-mono font-semibold whitespace-nowrap tabular-nums ${
                          tx.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'} {formatRupiah(tx.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
