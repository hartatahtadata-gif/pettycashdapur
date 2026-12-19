import * as XLSX from 'xlsx';
import {
  BRANCH_MAP,
  DEFAULT_BRANCHES,
  PAYMENT_METHOD_LABELS,
  RAB_STATUS_LABELS,
  SUB_BRANCH_MAP,
  type BranchId,
  type Rab,
  type ScopeBranch,
  type ScopeSubBranch,
  type Transaction,
} from '../types';
import { formatMonthLabel } from './format';

interface ExportOptions {
  scopeBranch: ScopeBranch;
  scopeSubBranch?: ScopeSubBranch;
  monthFilter: string; // 'all' or 'YYYY-MM'
  transactions: Transaction[];
  rabs: Rab[];
  exportedBy: string;
}

function getScopeLabel(scopeBranch: ScopeBranch, scopeSubBranch: ScopeSubBranch = 'all'): string {
  if (scopeBranch === 'all') return 'Konsolidasi Semua Cabang';
  const base = BRANCH_MAP[scopeBranch].name;
  if (scopeSubBranch !== 'all' && SUB_BRANCH_MAP[scopeSubBranch]) {
    return `${base} - ${SUB_BRANCH_MAP[scopeSubBranch].name}`;
  }
  return base;
}

function getMonthText(monthFilter: string): string {
  return monthFilter === 'all' ? 'Semua Periode' : formatMonthLabel(monthFilter);
}

function buildRabSpentMap(transactions: Transaction[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type === 'expense' && tx.rabId) {
      map.set(tx.rabId, (map.get(tx.rabId) ?? 0) + tx.amount);
    }
  }
  return map;
}

export function exportFinancialWorkbook({
  scopeBranch,
  scopeSubBranch = 'all',
  monthFilter,
  transactions,
  rabs,
  exportedBy,
}: ExportOptions): void {
  const wb = XLSX.utils.book_new();
  const rabSpentMap = buildRabSpentMap(transactions);
  const nowStr = new Date().toLocaleString('id-ID');

  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0);
  const netBalance = totalIncome - totalExpense;
  const totalRabTarget = rabs.reduce((acc, r) => acc + r.targetAmount, 0);
  const totalRabRealized = rabs.reduce((acc, r) => acc + (rabSpentMap.get(r.id) ?? 0), 0);

  // Sheet 1: Ringkasan
  const summaryRows = [
    ['LAPORAN KEUANGAN KASDAPUR GROUP'],
    ['Cakupan', getScopeLabel(scopeBranch, scopeSubBranch)],
    ['Periode', getMonthText(monthFilter)],
    ['Diekspor Oleh', exportedBy],
    ['Waktu Ekspor', nowStr],
    [],
    ['RINGKASAN ARUS KAS', 'NOMINAL (Rp)'],
    ['Total Pemasukan', totalIncome],
    ['Total Pengeluaran', totalExpense],
    ['Saldo Bersih (Laba/Rugi)', netBalance],
    ['Jumlah Transaksi', transactions.length],
    [],
    ['RINGKASAN ANGGARAN (RAB)', 'NOMINAL (Rp)'],
    ['Total Pagu RAB', totalRabTarget],
    ['Total Realisasi RAB', totalRabRealized],
    ['Sisa Anggaran RAB', totalRabTarget - totalRabRealized],
    [
      'Persentase Serapan RAB',
      totalRabTarget > 0 ? Number(((totalRabRealized / totalRabTarget) * 100).toFixed(2)) : 0,
    ],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 30 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

  // Sheet 2: Perbandingan Cabang (only when consolidated or always helpful)
  const branchList: BranchId[] =
    scopeBranch === 'all'
      ? DEFAULT_BRANCHES.map((b) => b.id)
      : [scopeBranch];

  const branchComparisonRows = branchList.map((bId) => {
    const bTx = transactions.filter((t) => t.branchId === bId);
    const inc = bTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = bTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const bRabs = rabs.filter((r) => r.branchId === bId);
    const pagu = bRabs.reduce((s, r) => s + r.targetAmount, 0);
    const real = bRabs.reduce((s, r) => s + (rabSpentMap.get(r.id) ?? 0), 0);
    return {
      Kode: BRANCH_MAP[bId].code,
      Cabang: BRANCH_MAP[bId].name,
      'Total Pemasukan (Rp)': inc,
      'Total Pengeluaran (Rp)': exp,
      'Saldo Bersih (Rp)': inc - exp,
      'Jumlah Transaksi': bTx.length,
      'Jumlah RAB': bRabs.length,
      'Total Pagu RAB (Rp)': pagu,
      'Realisasi RAB (Rp)': real,
      'Sisa RAB (Rp)': pagu - real,
      'Serapan RAB (%)': pagu > 0 ? Number(((real / pagu) * 100).toFixed(2)) : 0,
    };
  });
  const wsBranch = XLSX.utils.json_to_sheet(branchComparisonRows);
  wsBranch['!cols'] = [
    { wch: 10 },
    { wch: 24 },
    { wch: 20 },
    { wch: 20 },
    { wch: 18 },
    { wch: 16 },
    { wch: 12 },
    { wch: 20 },
    { wch: 20 },
    { wch: 18 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, wsBranch, 'Rekap Cabang');

  // Sheet 3: Transaksi
  const sortedTx = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
  const txRows = sortedTx.map((t, idx) => ({
    No: idx + 1,
    Tanggal: t.date,
    Cabang: BRANCH_MAP[t.branchId]?.name ?? t.branchId,
    'Sub-Dapur': t.subBranchId && SUB_BRANCH_MAP[t.subBranchId] ? SUB_BRANCH_MAP[t.subBranchId].name : '',
    Jenis: t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
    Kategori: t.category,
    Keterangan: t.description,
    'Metode Bayar': PAYMENT_METHOD_LABELS[t.paymentMethod] ?? t.paymentMethod,
    'No. Referensi': t.referenceNo || '',
    'Terkait RAB': t.rabTitle || '',
    'Item RAB': t.rabItemName || '',
    'Nominal (Rp)': t.amount,
    'Pemasukan (Rp)': t.type === 'income' ? t.amount : 0,
    'Pengeluaran (Rp)': t.type === 'expense' ? t.amount : 0,
    'Dicatat Oleh': t.createdByName,
  }));
  const wsTx = XLSX.utils.json_to_sheet(
    txRows.length > 0
      ? txRows
      : [{ Info: 'Tidak ada transaksi pada filter yang dipilih.' }]
  );
  wsTx['!cols'] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 22 },
    { wch: 16 },
    { wch: 13 },
    { wch: 24 },
    { wch: 36 },
    { wch: 16 },
    { wch: 16 },
    { wch: 24 },
    { wch: 20 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTx, 'Transaksi');

  // Sheet 3b: Detail Item Transaksi (per produk)
  const txItemRows: Record<string, string | number>[] = [];
  for (const t of sortedTx) {
    if (t.items && t.items.length > 0) {
      t.items.forEach((it, idx) => {
        txItemRows.push({
          Tanggal: t.date,
          Cabang: BRANCH_MAP[t.branchId]?.name ?? t.branchId,
          'Sub-Dapur': t.subBranchId && SUB_BRANCH_MAP[t.subBranchId] ? SUB_BRANCH_MAP[t.subBranchId].name : '',
          Jenis: t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
          Kategori: t.category,
          'No. Referensi': t.referenceNo || '',
          No: idx + 1,
          'Nama Item': it.name,
          Jumlah: it.qty,
          Satuan: it.unit,
          'Nominal (Rp)':
            it.total !== undefined
              ? it.amount
              : it.qty > 0
                ? Math.round(it.amount / it.qty)
                : it.amount,
          'Total (Rp)': it.total ?? it.amount,
        });
      });
    }
  }
  if (txItemRows.length > 0) {
    const wsTxItems = XLSX.utils.json_to_sheet(txItemRows);
    wsTxItems['!cols'] = [
      { wch: 12 },
      { wch: 22 },
      { wch: 16 },
      { wch: 13 },
      { wch: 22 },
      { wch: 16 },
      { wch: 5 },
      { wch: 28 },
      { wch: 10 },
      { wch: 12 },
      { wch: 16 },
      { wch: 16 },
    ];
    XLSX.utils.book_append_sheet(wb, wsTxItems, 'Detail Item Transaksi');
  }

  // Sheet 4: Progress RAB
  const rabRows = rabs.map((r, idx) => {
    const realized = rabSpentMap.get(r.id) ?? 0;
    const remaining = r.targetAmount - realized;
    const pct = r.targetAmount > 0 ? Number(((realized / r.targetAmount) * 100).toFixed(2)) : 0;
    return {
      No: idx + 1,
      'Kode RAB': r.code,
      Cabang: BRANCH_MAP[r.branchId]?.name ?? r.branchId,
      'Sub-Dapur': r.subBranchId && SUB_BRANCH_MAP[r.subBranchId] ? SUB_BRANCH_MAP[r.subBranchId].name : '',
      'Judul RAB': r.title,
      Kategori: r.category,
      Status: RAB_STATUS_LABELS[r.status] ?? r.status,
      'Tgl Mulai': r.startDate,
      'Tgl Selesai': r.endDate,
      'Pagu Anggaran (Rp)': r.targetAmount,
      'Realisasi (Rp)': realized,
      'Sisa Anggaran (Rp)': remaining,
      'Serapan (%)': pct,
      Kondisi: pct > 100 ? 'Melebihi Pagu' : pct >= 85 ? 'Mendekati Batas' : 'Aman',
      Catatan: r.notes || '',
    };
  });
  const wsRab = XLSX.utils.json_to_sheet(
    rabRows.length > 0 ? rabRows : [{ Info: 'Belum ada data RAB pada filter ini.' }]
  );
  wsRab['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 22 },
    { wch: 16 },
    { wch: 30 },
    { wch: 20 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
    { wch: 16 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, wsRab, 'Progress RAB');

  // Sheet 5: Rincian Item RAB
  const rabItemRows: Record<string, string | number>[] = [];
  for (const r of rabs) {
    for (const item of r.items) {
      const itemRealized = transactions
        .filter(
          (tx) =>
            tx.type === 'expense' &&
            tx.rabId === r.id &&
            tx.rabItemName &&
            tx.rabItemName.toLowerCase() === item.name.toLowerCase()
        )
        .reduce((sum, tx) => sum + tx.amount, 0);
      rabItemRows.push({
        'Kode RAB': r.code,
        'Judul RAB': r.title,
        Cabang: BRANCH_MAP[r.branchId]?.name ?? r.branchId,
        'Nama Item': item.name,
        Volume: item.qty,
        Satuan: item.unit,
        'Harga Satuan (Rp)': item.unitPrice,
        'Anggaran Item (Rp)': item.subtotal,
        'Realisasi Item (Rp)': itemRealized,
        'Sisa Item (Rp)': item.subtotal - itemRealized,
      });
    }
  }
  const wsItems = XLSX.utils.json_to_sheet(
    rabItemRows.length > 0
      ? rabItemRows
      : [{ Info: 'Belum ada rincian item RAB.' }]
  );
  wsItems['!cols'] = [
    { wch: 14 },
    { wch: 26 },
    { wch: 22 },
    { wch: 28 },
    { wch: 10 },
    { wch: 12 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsItems, 'Rincian Item RAB');

  // File name
  const scopeSlug =
    scopeBranch === 'all'
      ? 'konsolidasi'
      : scopeSubBranch !== 'all'
        ? `${scopeBranch}_${scopeSubBranch}`
        : scopeBranch;
  const periodSlug = monthFilter === 'all' ? 'semua-periode' : monthFilter;
  const filename = `KasDapur_${scopeSlug}_${periodSlug}.xlsx`;
  XLSX.writeFile(wb, filename);
}
