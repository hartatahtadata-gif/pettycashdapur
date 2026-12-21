import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Plus,
  ReceiptText,
  Users,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { TransactionsView } from './components/TransactionsView';
import { TransactionModal } from './components/TransactionModal';
import { RabView } from './components/RabView';
import { RabModal } from './components/RabModal';
import { ReportsView } from './components/ReportsView';
import { UsersView } from './components/UsersView';
import { useFinanceData, type RabInput, type TransactionInput } from './hooks/useFinanceData';
import { exportFinancialWorkbook } from './lib/excel';
import { formatMonthLabel } from './lib/format';
import { parseFriendlyError } from './lib/firebase';
import { BRANCH_THEME, SUB_BRANCH_THEME } from './lib/theme';
import {
  BRANCH_MAP,
  DEFAULT_OPERATOR_PROFILE,
  ROLE_LABELS,
  SUB_BRANCHES_BY_PARENT,
  SUB_BRANCH_MAP,
  type ActiveTab,
  type BranchId,
  type Rab,
  type ScopeBranch,
  type ScopeSubBranch,
  type SubBranchId,
  type Transaction,
  type UserProfile,
} from './types';

const OPERATOR_STORAGE_KEY = 'kasdapur_active_operator_id';

function ToastBanner({
  toast,
  onClose,
}: {
  toast: { type: 'ok' | 'err'; text: string } | null;
  onClose: () => void;
}) {
  if (!toast) return null;
  return (
    <div
      className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-lg border shadow-md flex items-center justify-between gap-3 text-sm no-print ${
        toast.type === 'ok'
          ? 'bg-slate-900 text-white border-slate-800'
          : 'bg-rose-700 text-white border-rose-800'
      }`}
    >
      <span>{toast.text}</span>
      <button
        type="button"
        onClick={onClose}
        className="text-white/70 hover:text-white cursor-pointer"
        aria-label="Tutup"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

function DashboardShell() {
  const [selectedOperatorUid, setSelectedOperatorUid] = useState<string>(() => {
    try {
      return localStorage.getItem(OPERATOR_STORAGE_KEY) || DEFAULT_OPERATOR_PROFILE.uid;
    } catch {
      return DEFAULT_OPERATOR_PROFILE.uid;
    }
  });

  const finance = useFinanceData(selectedOperatorUid);

  const availableOperators = useMemo<UserProfile[]>(() => {
    const activeFromDb = finance.usersList.filter(
      (u) => u.isActive && u.role !== 'pending' && u.uid !== DEFAULT_OPERATOR_PROFILE.uid
    );
    return [DEFAULT_OPERATOR_PROFILE, ...activeFromDb];
  }, [finance.usersList]);

  const profile = useMemo<UserProfile>(() => {
    const found = availableOperators.find((u) => u.uid === selectedOperatorUid);
    return found ?? DEFAULT_OPERATOR_PROFILE;
  }, [availableOperators, selectedOperatorUid]);

  useEffect(() => {
    try {
      localStorage.setItem(OPERATOR_STORAGE_KEY, profile.uid);
    } catch {
      // ignore storage errors
    }
  }, [profile.uid]);

  const isAdminPusat = profile.role === 'admin_pusat';

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [adminScopeBranch, setAdminScopeBranch] = useState<ScopeBranch>('all');
  const [scopeSubBranch, setScopeSubBranch] = useState<ScopeSubBranch>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [prelinkRab, setPrelinkRab] = useState<Rab | null>(null);

  const [rabModalOpen, setRabModalOpen] = useState(false);
  const [editingRab, setEditingRab] = useState<Rab | null>(null);

  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  // Switch active operator (keeps user inside valid tabs)
  const handleSelectOperator = (op: UserProfile) => {
    setSelectedOperatorUid(op.uid);
    if (op.role !== 'admin_pusat' && activeTab === 'users') {
      setActiveTab('overview');
    }
  };

  // Effective scope: locked to assigned branch when switched to a branch operator
  const scopeBranch: ScopeBranch = isAdminPusat
    ? adminScopeBranch
    : ((profile.branchId !== 'all' && profile.branchId !== 'none'
        ? profile.branchId
        : 'wonojoyo-4') as BranchId);

  const subBranchesForScope =
    scopeBranch === 'all' ? [] : SUB_BRANCHES_BY_PARENT[scopeBranch];

  const activeSubBranch: ScopeSubBranch =
    scopeSubBranch !== 'all' &&
    subBranchesForScope.some((s) => s.id === scopeSubBranch)
      ? scopeSubBranch
      : 'all';

  const handleSelectBranch = (b: ScopeBranch) => {
    setAdminScopeBranch(b);
    setScopeSubBranch('all');
  };

  const handleSelectSubBranch = (parent: BranchId, sub: ScopeSubBranch) => {
    if (isAdminPusat) {
      setAdminScopeBranch(parent);
    }
    setScopeSubBranch(sub);
  };

  const defaultBranchForCreate: BranchId =
    scopeBranch === 'all' ? 'wonojoyo-4' : scopeBranch;

  const defaultSubBranchForCreate: SubBranchId | '' =
    activeSubBranch === 'all' ? '' : activeSubBranch;

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const tx of finance.transactions) {
      if (tx.monthKey) set.add(tx.monthKey);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [finance.transactions]);

  const scopedTransactionsAllMonths = useMemo(() => {
    return finance.transactions.filter((t) => {
      if (scopeBranch !== 'all' && t.branchId !== scopeBranch) return false;
      if (activeSubBranch !== 'all' && t.subBranchId !== activeSubBranch) return false;
      return true;
    });
  }, [finance.transactions, scopeBranch, activeSubBranch]);

  const scopedTransactions = useMemo(() => {
    if (monthFilter === 'all') return scopedTransactionsAllMonths;
    return scopedTransactionsAllMonths.filter((t) => t.monthKey === monthFilter);
  }, [scopedTransactionsAllMonths, monthFilter]);

  const scopedRabs = useMemo(() => {
    return finance.rabs.filter((r) => {
      if (scopeBranch !== 'all' && r.branchId !== scopeBranch) return false;
      if (activeSubBranch !== 'all' && r.subBranchId !== activeSubBranch) return false;
      return true;
    });
  }, [finance.rabs, scopeBranch, activeSubBranch]);

  const handleSaveTransaction = async (input: TransactionInput, editingId?: string) => {
    try {
      if (editingId) {
        await finance.updateTransaction(editingId, input);
        showToast('ok', 'Transaksi berhasil diperbarui.');
      } else {
        await finance.addTransaction(input);
        showToast('ok', 'Transaksi baru berhasil dicatat.');
      }
    } catch (err) {
      const msg = parseFriendlyError(err);
      showToast('err', msg);
      throw new Error(msg);
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    try {
      await finance.deleteTransaction(id);
      showToast('ok', 'Transaksi berhasil dihapus.');
    } catch (err) {
      showToast('err', parseFriendlyError(err));
    }
  };

  const handleSaveRab = async (input: RabInput, editingId?: string) => {
    try {
      if (editingId) {
        await finance.updateRab(editingId, input);
        showToast('ok', 'Data RAB berhasil diperbarui.');
      } else {
        await finance.addRab(input);
        showToast('ok', 'RAB baru berhasil dibuat.');
      }
    } catch (err) {
      const msg = parseFriendlyError(err);
      showToast('err', msg);
      throw new Error(msg);
    }
  };

  const handleDeleteRab = async (id: string) => {
    try {
      await finance.deleteRab(id);
      showToast('ok', 'RAB berhasil dihapus.');
    } catch (err) {
      showToast('err', parseFriendlyError(err));
    }
  };

  const handleQuickRabExpense = (rab: Rab) => {
    setEditingTx(null);
    setPrelinkRab(rab);
    setTxModalOpen(true);
  };

  const handleExportExcel = () => {
    try {
      exportFinancialWorkbook({
        scopeBranch,
        scopeSubBranch: activeSubBranch,
        monthFilter,
        transactions: scopedTransactions,
        rabs: scopedRabs,
        exportedBy: `${profile.displayName} (${ROLE_LABELS[profile.role]})`,
      });
      showToast('ok', 'Laporan Excel (.xlsx) berhasil diunduh.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Gagal mengekspor file Excel.');
    }
  };

  const handleSeedSamples = async () => {
    try {
      await finance.seedInitialSamples();
      showToast('ok', 'Contoh data 3 cabang dapur berhasil dimuat.');
    } catch (err) {
      showToast('err', parseFriendlyError(err));
    }
  };

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'transactions', label: 'Buku Kas', icon: BookOpen },
    { id: 'rabs', label: 'RAB & Progress', icon: ReceiptText },
    { id: 'reports', label: 'Laporan Visual', icon: BarChart3 },
    ...(isAdminPusat ? [{ id: 'users' as ActiveTab, label: 'Pengguna & Cabang', icon: Users }] : []),
  ];

  const tabTitles: Record<ActiveTab, string> = {
    overview: scopeBranch === 'all' ? 'Konsolidasi Pusat' : BRANCH_MAP[scopeBranch].name,
    transactions: 'Pemasukan & Pengeluaran',
    rabs: 'Rencana Anggaran Biaya (RAB)',
    reports: 'Laporan Keuangan Visual',
    users: 'Manajemen Pengguna & Cabang',
  };

  const scopeLabel =
    scopeBranch === 'all'
      ? 'Semua Cabang (3 Dapur)'
      : activeSubBranch !== 'all'
        ? `${BRANCH_MAP[scopeBranch].name} / ${SUB_BRANCH_MAP[activeSubBranch].name}`
        : BRANCH_MAP[scopeBranch].name;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-emerald-100 bg-gradient-to-r from-emerald-50/80 via-white to-white shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-white border border-emerald-100 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
            <img
              src="/assets/aistudio/Logo_PPN_7028391e.png"
              alt="Logo PPN Group"
              className="w-full h-full object-contain scale-[1.45]"
            />
          </div>
          <span className="font-display font-bold text-base tracking-tight text-slate-900 truncate">
            Petty Cash Dapur PPN
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <p className="px-3 text-[11px] font-medium text-slate-400 mb-2">Menu Utama</p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-teal-50/70 hover:text-teal-900'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}

        {/* Branch Quick Switcher for Admin Pusat */}
        {isAdminPusat && (
          <div className="pt-6 mt-6 border-t border-slate-100">
            <p className="px-3 text-[11px] font-medium text-slate-400 mb-2">Cakupan Cabang</p>
            <button
              type="button"
              onClick={() => {
                handleSelectBranch('all');
                setMobileMenuOpen(false);
              }}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                adminScopeBranch === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Konsolidasi Pusat (3 Dapur)
            </button>
            <div className="mt-1 space-y-1">
              {finance.branches.map((b) => {
                const subs = SUB_BRANCHES_BY_PARENT[b.id];
                const isBranchSelected = adminScopeBranch === b.id;
                const theme = BRANCH_THEME[b.id];
                return (
                  <div key={b.id}>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectBranch(b.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        isBranchSelected && activeSubBranch === 'all'
                          ? theme.activeBtn
                          : isBranchSelected
                            ? theme.softBtn
                            : `text-slate-700 ${theme.rowHover}`
                      }`}
                    >
                      <span className="truncate">{b.name}</span>
                      <span
                        className={`font-mono text-[10px] shrink-0 ${
                          isBranchSelected && activeSubBranch === 'all'
                            ? 'text-white/85'
                            : theme.codeText
                        }`}
                      >
                        {b.code}
                      </span>
                    </button>
                    {subs.length > 0 && (
                      <div className="ml-3 pl-2.5 border-l border-slate-200 mt-1 mb-1.5 space-y-0.5">
                        {subs.map((sub) => {
                          const isSubActive = isBranchSelected && activeSubBranch === sub.id;
                          const subTheme = SUB_BRANCH_THEME[sub.id];
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => {
                                handleSelectSubBranch(b.id, sub.id);
                                setMobileMenuOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                isSubActive
                                  ? subTheme.activeBtn
                                  : `text-slate-600 ${subTheme.rowHover} hover:text-slate-900`
                              }`}
                            >
                              <span className="truncate">{sub.name}</span>
                              <span
                                className={`font-mono text-[9px] shrink-0 ${
                                  isSubActive ? 'text-white/85' : subTheme.codeText
                                }`}
                              >
                                {sub.code}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Active Operator Switcher (no login required) */}
      <div className="p-4 border-t border-slate-200 bg-slate-50/80 shrink-0 space-y-2">
        <label
          htmlFor="active-operator-select"
          className="block text-[11px] font-medium text-slate-500"
        >
          Operator Pencatat
        </label>
        <select
          id="active-operator-select"
          value={profile.uid}
          onChange={(e) => {
            const next = availableOperators.find((u) => u.uid === e.target.value);
            if (next) handleSelectOperator(next);
          }}
          className="w-full px-2.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 cursor-pointer"
        >
          {availableOperators.map((op) => (
            <option key={op.uid} value={op.uid}>
              {op.displayName} — {ROLE_LABELS[op.role]}
              {op.branchId !== 'all' && op.branchId !== 'none'
                ? ` (${BRANCH_MAP[op.branchId].shortName})`
                : ''}
            </option>
          ))}
        </select>
        <p className="text-[11px] text-slate-400">
          {ROLE_LABELS[profile.role]}
          {profile.branchId !== 'all' && profile.branchId !== 'none'
            ? ` · ${BRANCH_MAP[profile.branchId].name}`
            : ' · Akses 3 cabang'}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100/80 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[252px] shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-[272px] max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="truncate">{scopeLabel}</span>
                <span aria-hidden="true">/</span>
                <span className="text-slate-900 font-semibold truncate">{tabTitles[activeTab]}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="hidden sm:block px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 cursor-pointer"
              aria-label="Filter periode bulan"
            >
              <option value="all">Semua Periode</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Unduh laporan Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span className="hidden md:inline">Ekspor Excel</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setPrelinkRab(null);
                setTxModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Catat Transaksi</span>
            </button>
          </div>
        </header>

        {/* Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {finance.dataError && (
            <div className="mb-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
              {finance.dataError}
            </div>
          )}

          {/* Sub-Kitchen Tab Bar (inside Dapur Papar-Wates & Dapur Pagu Group) */}
          {subBranchesForScope.length > 0 && activeTab !== 'users' && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex flex-wrap items-center p-1 bg-white border border-slate-200 rounded-xl gap-1">
                <button
                  type="button"
                  onClick={() => setScopeSubBranch('all')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    activeSubBranch === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  Semua {scopeBranch !== 'all' ? BRANCH_MAP[scopeBranch].shortName : ''}
                </button>
                {subBranchesForScope.map((sub) => {
                  const subTheme = SUB_BRANCH_THEME[sub.id];
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setScopeSubBranch(sub.id)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        activeSubBranch === sub.id
                          ? subTheme.activeBtn
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      {sub.name}
                    </button>
                  );
                })}
              </div>
              {activeSubBranch !== 'all' && (
                <span className="text-xs text-slate-600">
                  Menampilkan data khusus{' '}
                  <strong className={SUB_BRANCH_THEME[activeSubBranch].accentText}>
                    {SUB_BRANCH_MAP[activeSubBranch].name}
                  </strong>
                </span>
              )}
            </div>
          )}

          {finance.loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  isAdminPusat={isAdminPusat}
                  scopeBranch={scopeBranch}
                  scopeSubBranch={activeSubBranch}
                  monthFilter={monthFilter}
                  branches={finance.branches}
                  transactions={scopedTransactions}
                  allScopedTransactions={scopedTransactionsAllMonths}
                  rabs={scopedRabs}
                  onSelectBranch={handleSelectBranch}
                  onSelectSubBranch={(sub) => setScopeSubBranch(sub)}
                  onNavigate={(tab) => setActiveTab(tab)}
                  onOpenNewTx={() => {
                    setEditingTx(null);
                    setPrelinkRab(null);
                    setTxModalOpen(true);
                  }}
                  onOpenNewRab={() => {
                    setEditingRab(null);
                    setRabModalOpen(true);
                  }}
                  onSeedSamples={handleSeedSamples}
                  hasAnyDataInDb={
                    finance.transactions.length > 0 || finance.rabs.length > 0
                  }
                />
              )}

              {activeTab === 'transactions' && (
                <TransactionsView
                  profile={profile}
                  scopeBranch={scopeBranch}
                  transactions={scopedTransactions}
                  allScopedTransactions={scopedTransactionsAllMonths}
                  onOpenNew={() => {
                    setEditingTx(null);
                    setPrelinkRab(null);
                    setTxModalOpen(true);
                  }}
                  onEdit={(tx) => {
                    setEditingTx(tx);
                    setPrelinkRab(null);
                    setTxModalOpen(true);
                  }}
                  onDelete={handleDeleteTransaction}
                />
              )}

              {activeTab === 'rabs' && (
                <RabView
                  profile={profile}
                  scopeBranch={scopeBranch}
                  rabs={scopedRabs}
                  transactions={scopedTransactionsAllMonths}
                  onOpenNew={() => {
                    setEditingRab(null);
                    setRabModalOpen(true);
                  }}
                  onEdit={(rab) => {
                    setEditingRab(rab);
                    setRabModalOpen(true);
                  }}
                  onDelete={handleDeleteRab}
                  onQuickExpense={handleQuickRabExpense}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsView
                  isAdminPusat={isAdminPusat}
                  scopeBranch={scopeBranch}
                  scopeSubBranch={activeSubBranch}
                  monthFilter={monthFilter}
                  branches={finance.branches}
                  transactions={scopedTransactions}
                  allScopedTransactions={scopedTransactionsAllMonths}
                  rabs={scopedRabs}
                  onSelectBranch={handleSelectBranch}
                  onExportExcel={handleExportExcel}
                />
              )}

              {activeTab === 'users' && isAdminPusat && (
                <UsersView
                  activeOperator={profile}
                  branches={finance.branches}
                  usersList={finance.usersList}
                  onSelectActiveOperator={(op) => {
                    handleSelectOperator(op);
                    showToast('ok', `Operator aktif beralih ke ${op.displayName}.`);
                  }}
                  onCreateOperator={async (displayName, contact, role, branchId) => {
                    await finance.createOperator(displayName, contact, role, branchId);
                    showToast('ok', 'Pengelola cabang berhasil ditambahkan.');
                  }}
                  onUpdateUserAccess={async (uid, role, bId, active) => {
                    try {
                      await finance.updateUserAccess(uid, role, bId, active);
                      showToast('ok', 'Data pengelola berhasil diperbarui.');
                    } catch (err) {
                      showToast('err', parseFriendlyError(err));
                    }
                  }}
                  onDeleteOperator={async (uid) => {
                    try {
                      await finance.deleteOperator(uid);
                      if (selectedOperatorUid === uid) {
                        setSelectedOperatorUid(DEFAULT_OPERATOR_PROFILE.uid);
                      }
                      showToast('ok', 'Pengelola cabang dihapus.');
                    } catch (err) {
                      showToast('err', parseFriendlyError(err));
                    }
                  }}
                  onUpdateBranchInfo={async (bId, data) => {
                    try {
                      await finance.updateBranchInfo(bId, data);
                      showToast('ok', 'Profil cabang berhasil disimpan.');
                    } catch (err) {
                      showToast('err', parseFriendlyError(err));
                    }
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <TransactionModal
        open={txModalOpen}
        profile={profile}
        defaultBranchId={defaultBranchForCreate}
        defaultSubBranchId={defaultSubBranchForCreate}
        editingTx={editingTx}
        prelinkRab={prelinkRab}
        rabs={finance.rabs}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
          setPrelinkRab(null);
        }}
        onSave={handleSaveTransaction}
      />

      <RabModal
        open={rabModalOpen}
        profile={profile}
        defaultBranchId={defaultBranchForCreate}
        defaultSubBranchId={defaultSubBranchForCreate}
        editingRab={editingRab}
        onClose={() => {
          setRabModalOpen(false);
          setEditingRab(null);
        }}
        onSave={handleSaveRab}
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DashboardShell />
    </ErrorBoundary>
  );
}
