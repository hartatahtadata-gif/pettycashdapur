import { useMemo } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BRANCH_MAP,
  SUB_BRANCH_MAP,
  type BranchId,
  type BranchInfo,
  type Rab,
  type ScopeBranch,
  type ScopeSubBranch,
  type Transaction,
} from '../types';
import {
  formatCompactRupiah,
  formatMonthLabel,
  formatPercent,
  formatRupiah,
  formatShortMonthLabel,
} from '../lib/format';
import { BRANCH_THEME } from '../lib/theme';

interface ReportsViewProps {
  isAdminPusat: boolean;
  scopeBranch: ScopeBranch;
  scopeSubBranch?: ScopeSubBranch;
  monthFilter: string;
  branches: BranchInfo[];
  transactions: Transaction[];
  allScopedTransactions: Transaction[];
  rabs: Rab[];
  onSelectBranch: (branch: ScopeBranch) => void;
  onExportExcel: () => void;
}

export function ReportsView({
  isAdminPusat,
  scopeBranch,
  scopeSubBranch = 'all',
  monthFilter,
  branches,
  transactions,
  allScopedTransactions,
  rabs,
  onSelectBranch,
  onExportExcel,
}: ReportsViewProps) {
  const spentByRab = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of allScopedTransactions) {
      if (tx.type === 'expense' && tx.rabId) {
        map.set(tx.rabId, (map.get(tx.rabId) ?? 0) + tx.amount);
      }
    }
    return map;
  }, [allScopedTransactions]);

  const branchSummaryRows = useMemo(() => {
    const targetBranches =
      scopeBranch === 'all' && isAdminPusat
        ? branches
        : branches.filter((b) => b.id === scopeBranch);

    const rows = targetBranches.map((b) => {
      const bTx = transactions.filter((t) => t.branchId === b.id);
      const income = bTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = bTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const bRabs = rabs.filter((r) => r.branchId === b.id);
      const pagu = bRabs.reduce((s, r) => s + r.targetAmount, 0);
      const realized = bRabs.reduce((s, r) => s + (spentByRab.get(r.id) ?? 0), 0);
      return {
        branch: b,
        income,
        expense,
        net: income - expense,
        txCount: bTx.length,
        pagu,
        realized,
        remaining: pagu - realized,
        rabPct: pagu > 0 ? (realized / pagu) * 100 : 0,
      };
    });

    const grand = rows.reduce(
      (acc, r) => ({
        income: acc.income + r.income,
        expense: acc.expense + r.expense,
        net: acc.net + r.net,
        txCount: acc.txCount + r.txCount,
        pagu: acc.pagu + r.pagu,
        realized: acc.realized + r.realized,
        remaining: acc.remaining + r.remaining,
      }),
      { income: 0, expense: 0, net: 0, txCount: 0, pagu: 0, realized: 0, remaining: 0 }
    );

    return { rows, grand };
  }, [branches, scopeBranch, isAdminPusat, transactions, rabs, spentByRab]);

  const monthlySeries = useMemo(() => {
    const map = new Map<
      string,
      { monthKey: string; label: string; pemasukan: number; pengeluaran: number; saldo: number }
    >();
    for (const tx of allScopedTransactions) {
      const entry = map.get(tx.monthKey) ?? {
        monthKey: tx.monthKey,
        label: formatShortMonthLabel(tx.monthKey),
        pemasukan: 0,
        pengeluaran: 0,
        saldo: 0,
      };
      if (tx.type === 'income') entry.pemasukan += tx.amount;
      else entry.pengeluaran += tx.amount;
      entry.saldo = entry.pemasukan - entry.pengeluaran;
      map.set(tx.monthKey, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
  }, [allScopedTransactions]);

  const rabChartData = useMemo(() => {
    return rabs.slice(0, 8).map((r) => ({
      name: `${r.code}`,
      title: r.title,
      pagu: r.targetAmount,
      realisasi: spentByRab.get(r.id) ?? 0,
    }));
  }, [rabs, spentByRab]);

  const incomeByCat = useMemo(() => {
    const map = new Map<string, number>();
    transactions
      .filter((t) => t.type === 'income')
      .forEach((t) => map.set(t.category, (map.get(t.category) ?? 0) + t.amount));
    return Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [transactions]);

  const expenseByCat = useMemo(() => {
    const map = new Map<string, number>();
    transactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => map.set(t.category, (map.get(t.category) ?? 0) + t.amount));
    return Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [transactions]);

  const totalIncome = branchSummaryRows.grand.income;
  const totalExpense = branchSummaryRows.grand.expense;
  const scopeLabel =
    scopeBranch === 'all'
      ? 'Konsolidasi 3 Cabang Dapur'
      : scopeSubBranch !== 'all'
        ? `${BRANCH_MAP[scopeBranch].name} — ${SUB_BRANCH_MAP[scopeSubBranch].name}`
        : BRANCH_MAP[scopeBranch].name;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-teal-50/90 via-white to-sky-50/75 border border-teal-200/80 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Laporan Keuangan & Konsolidasi — {scopeLabel}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Periode: {monthFilter === 'all' ? 'Seluruh Periode Tercatat' : formatMonthLabel(monthFilter)}
              {' · '}
              {transactions.length} transaksi · {rabs.length} RAB
            </p>
          </div>
          <div className="flex items-center gap-2.5 no-print shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Cetak
            </button>
            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Ekspor Excel (.xlsx)
            </button>
          </div>
        </div>

        {/* Branch Scope Selector Buttons */}
        {isAdminPusat && (
          <div className="pt-3.5 border-t border-teal-200/60 flex flex-wrap items-center gap-2 no-print">
            <span className="text-xs font-semibold text-slate-600 mr-1 whitespace-nowrap">
              Cakupan Cabang:
            </span>
            <button
              type="button"
              onClick={() => onSelectBranch('all')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                scopeBranch === 'all'
                  ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Semua Cabang (3 Dapur)
            </button>
            {branches.map((b) => {
              const theme = BRANCH_THEME[b.id as BranchId];
              const isSelected = scopeBranch === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onSelectBranch(b.id)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? `${theme.activeBtn} border-transparent`
                      : `bg-white ${theme.cardBorder} ${theme.accentText} ${theme.rowHover}`
                  }`}
                >
                  {b.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Consolidation Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-200">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Rekapitulasi Keuangan & Anggaran per Cabang
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-100/85 border-b border-slate-200 text-xs text-slate-700 text-left">
                <th className="py-3 px-5 font-semibold">Cabang Dapur</th>
                <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Pemasukan</th>
                <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Pengeluaran</th>
                <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Saldo Bersih</th>
                <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Pagu RAB</th>
                <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Realisasi RAB</th>
                <th className="py-3 px-5 font-semibold text-right whitespace-nowrap">Serapan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {branchSummaryRows.rows.map((row) => {
                const theme = BRANCH_THEME[row.branch.id];
                return (
                <tr key={row.branch.id} className={theme.rowHover}>
                  <td className="py-3 px-5">
                    <p className={`font-bold ${theme.accentText}`}>{row.branch.name}</p>
                    <p className="text-xs text-slate-500">
                      {row.branch.code} · {row.txCount} transaksi
                    </p>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                    {formatRupiah(row.income)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-700 whitespace-nowrap">
                    {formatRupiah(row.expense)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                      row.net >= 0 ? 'text-slate-900' : 'text-rose-700'
                    }`}
                  >
                    {formatRupiah(row.net)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatRupiah(row.pagu)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-700 whitespace-nowrap">
                    {formatRupiah(row.realized)}
                  </td>
                  <td
                    className={`py-3 px-5 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                      row.rabPct > 100
                        ? 'text-rose-700'
                        : row.rabPct >= 85
                          ? 'text-amber-700'
                          : 'text-slate-800'
                    }`}
                  >
                    {formatPercent(row.rabPct)}
                  </td>
                </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-teal-900 text-white text-sm font-semibold">
                <td className="py-3.5 px-5">TOTAL KONSOLIDASI</td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(branchSummaryRows.grand.income)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(branchSummaryRows.grand.expense)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(branchSummaryRows.grand.net)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(branchSummaryRows.grand.pagu)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(branchSummaryRows.grand.realized)}
                </td>
                <td className="py-3.5 px-5 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatPercent(
                    branchSummaryRows.grand.pagu > 0
                      ? (branchSummaryRows.grand.realized / branchSummaryRows.grand.pagu) * 100
                      : 0
                  )}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Tren Arus Kas Bulanan
          </h3>
          <p className="text-xs text-slate-500 mb-4">Pemasukan, pengeluaran, dan saldo bersih</p>
          {monthlySeries.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-slate-500">
              Belum ada data transaksi.
            </div>
          ) : (
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCompactRupiah(Number(v)).replace('Rp ', '')}
                    width={60}
                  />
                  <Tooltip
                    formatter={(val) => formatRupiah(Number(val))}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="pemasukan" name="Pemasukan" stroke="#0d9488" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="pengeluaran" name="Pengeluaran" stroke="#e11d48" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="saldo" name="Saldo Bersih" stroke="#2563eb" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Target Pagu vs Realisasi per RAB
          </h3>
          <p className="text-xs text-slate-500 mb-4">Perbandingan anggaran dan serapan aktual</p>
          {rabChartData.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-slate-500">
              Belum ada data RAB.
            </div>
          ) : (
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rabChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCompactRupiah(Number(v)).replace('Rp ', '')}
                    width={60}
                  />
                  <Tooltip
                    formatter={(val) => formatRupiah(Number(val))}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="pagu" name="Pagu RAB" fill="#cbd5e1" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="realisasi" name="Realisasi" fill="#0f766e" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Category Breakdown Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-emerald-200/85 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-emerald-50/80 border-b border-emerald-100">
            <h3 className="font-display text-sm font-bold text-emerald-950">
              Rincian Pemasukan per Kategori
            </h3>
          </div>
          <div className="p-5">
            {incomeByCat.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">Tidak ada pemasukan pada periode ini.</p>
            ) : (
              <div className="space-y-3 text-xs">
                {incomeByCat.map((item) => {
                  const pct = totalIncome > 0 ? (item.amount / totalIncome) * 100 : 0;
                  return (
                    <div key={item.category}>
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <span className="text-slate-800 font-medium truncate">{item.category}</span>
                        <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                          <span className="text-emerald-700 font-medium">{formatPercent(pct)}</span>
                          <span className="text-emerald-900 font-bold w-28 text-right">
                            {formatRupiah(item.amount)}
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-emerald-100/70 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-rose-200/85 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-rose-50/80 border-b border-rose-100">
            <h3 className="font-display text-sm font-bold text-rose-950">
              Rincian Pengeluaran per Kategori
            </h3>
          </div>
          <div className="p-5">
            {expenseByCat.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">Tidak ada pengeluaran pada periode ini.</p>
            ) : (
              <div className="space-y-3 text-xs">
                {expenseByCat.map((item) => {
                  const pct = totalExpense > 0 ? (item.amount / totalExpense) * 100 : 0;
                  return (
                    <div key={item.category}>
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <span className="text-slate-800 font-medium truncate">{item.category}</span>
                        <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                          <span className="text-rose-700 font-medium">{formatPercent(pct)}</span>
                          <span className="text-rose-900 font-bold w-28 text-right">
                            {formatRupiah(item.amount)}
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-rose-100/70 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-rose-500 rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
