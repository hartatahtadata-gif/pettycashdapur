import { useEffect } from 'react';
import { Pencil, X } from 'lucide-react';
import {
  BRANCH_MAP,
  PAYMENT_METHOD_LABELS,
  SUB_BRANCH_MAP,
  type Transaction,
} from '../types';
import { formatDateId, formatRupiah } from '../lib/format';

interface TransactionDetailModalProps {
  transaction: Transaction | null;
  canEdit: boolean;
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
}

export function TransactionDetailModal({
  transaction,
  canEdit,
  onClose,
  onEdit,
}: TransactionDetailModalProps) {
  useEffect(() => {
    if (!transaction) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [transaction, onClose]);

  if (!transaction) return null;

  const isIncome = transaction.type === 'income';
  const branch = BRANCH_MAP[transaction.branchId];
  const items = transaction.items ?? [];
  const hasItems = items.length > 0;
  const itemsGrandTotal = items.reduce(
    (sum, item) => sum + (item.total ?? item.amount),
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl border border-slate-200 shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`px-6 py-4 border-b flex items-center justify-between gap-4 shrink-0 ${
            isIncome
              ? 'bg-emerald-50/80 border-emerald-100'
              : 'bg-rose-50/80 border-rose-100'
          }`}
        >
          <div className="min-w-0">
            <p
              className={`text-xs font-semibold ${
                isIncome ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {isIncome ? 'Pemasukan' : 'Pengeluaran'}
              {transaction.referenceNo ? ` · ${transaction.referenceNo}` : ''}
            </p>
            <h2
              id="tx-detail-title"
              className="font-display font-bold text-lg text-slate-900 truncate mt-0.5"
            >
              Detail Transaksi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
            aria-label="Tutup detail transaksi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Amount Summary */}
          <div
            className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
              isIncome
                ? 'bg-emerald-50/70 border-emerald-200/80'
                : 'bg-rose-50/70 border-rose-200/80'
            }`}
          >
            <div>
              <span className="text-xs text-slate-500">Total Nominal</span>
              <p
                className={`font-mono font-bold text-2xl tabular-nums mt-0.5 ${
                  isIncome ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {isIncome ? '+' : '-'} {formatRupiah(transaction.amount)}
              </p>
            </div>
            <div className="sm:text-right">
              <span className="text-xs text-slate-500">Tanggal Transaksi</span>
              <p className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                {formatDateId(transaction.date)}
              </p>
            </div>
          </div>

          {/* Metadata Grid */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm border-b border-slate-100 pb-5">
            <div>
              <dt className="text-xs text-slate-500">Cabang Dapur</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {branch ? `${branch.name} (${branch.code})` : transaction.branchId}
                {transaction.subBranchId && SUB_BRANCH_MAP[transaction.subBranchId]
                  ? ` — ${SUB_BRANCH_MAP[transaction.subBranchId].name}`
                  : ''}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Kategori</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{transaction.category}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Metode Pembayaran</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {PAYMENT_METHOD_LABELS[transaction.paymentMethod] ?? transaction.paymentMethod}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">No. Referensi / Nota</dt>
              <dd className="font-mono font-medium text-slate-900 mt-0.5">
                {transaction.referenceNo || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Operator Pencatat</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{transaction.createdByName}</dd>
            </div>
            {transaction.rabTitle && (
              <div>
                <dt className="text-xs text-slate-500">Terkait RAB</dt>
                <dd className="font-medium text-teal-800 mt-0.5">
                  {transaction.rabTitle}
                  {transaction.rabItemName ? ` (${transaction.rabItemName})` : ''}
                </dd>
              </div>
            )}
          </dl>

          {/* Description */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 mb-1.5">Keterangan</h3>
            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
              {transaction.description}
            </p>
          </div>

          {/* Product Item Breakdown */}
          {hasItems && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-500">
                  Rincian Item Produk ({items.length})
                </h3>
              </div>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                        <th className="py-2.5 px-3 font-semibold w-10 text-center">No</th>
                        <th className="py-2.5 px-3 font-semibold">Nama Item</th>
                        <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                          Jumlah
                        </th>
                        <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Satuan</th>
                        <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                          Nominal
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((item, idx) => {
                        const unitPrice =
                          item.total !== undefined
                            ? item.amount
                            : item.qty > 0
                              ? Math.round(item.amount / item.qty)
                              : item.amount;
                        const rowTotal = item.total ?? item.amount;
                        return (
                          <tr key={`${item.name}-${idx}`}>
                            <td className="py-2 px-3 text-center font-mono text-slate-500 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-900">{item.name}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                              {item.qty}
                            </td>
                            <td className="py-2 px-3 text-slate-600">{item.unit}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                              {formatRupiah(unitPrice)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                              {formatRupiah(rowTotal)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-50 border-t border-slate-200">
                        <td
                          colSpan={5}
                          className="py-2.5 px-3 text-right font-semibold text-slate-700"
                        >
                          Total Rincian
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatRupiah(itemsGrandTotal)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/60 flex items-center justify-end gap-2.5 shrink-0">
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(transaction);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              Ubah
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
