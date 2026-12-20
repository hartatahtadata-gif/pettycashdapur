import type { Timestamp } from 'firebase/firestore';

export type BranchId = 'wonojoyo-4' | 'papar-wates' | 'pagu-group';
export type SubBranchId = 'papar' | 'wates' | 'ngasem' | 'tugurejo' | 'pagu';
export type ScopeSubBranch = SubBranchId | 'all';
export type UserBranchId = BranchId | 'all' | 'none';
export type UserRole = 'admin_pusat' | 'branch_admin' | 'branch_staff' | 'pending';
export type TransactionType = 'income' | 'expense';
export type PaymentMethod = 'tunai' | 'transfer' | 'qris' | 'giro';
export type RabStatus = 'draft' | 'aktif' | 'selesai' | 'ditutup';
export type ScopeBranch = BranchId | 'all';

export interface SubBranchInfo {
  id: SubBranchId;
  parentBranchId: BranchId;
  name: string;
  shortName: string;
  code: string;
}

export interface BranchInfo {
  id: BranchId;
  name: string;
  shortName: string;
  code: string;
  location: string;
  managerName: string;
  phone: string;
  monthlyTarget: number;
  color: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const DEFAULT_BRANCHES: BranchInfo[] = [
  {
    id: 'wonojoyo-4',
    name: 'Dapur Wonojoyo 4',
    shortName: 'Wonojoyo 4',
    code: 'DWJ-4',
    location: 'Wonojoyo, Kab. Kediri',
    managerName: 'Koordinator Wonojoyo 4',
    phone: '',
    monthlyTarget: 0,
    color: '#0f766e', // teal-700
  },
  {
    id: 'papar-wates',
    name: 'Dapur Papar-Wates',
    shortName: 'Papar-Wates',
    code: 'DPW',
    location: 'Papar - Wates, Kab. Kediri',
    managerName: 'Koordinator Papar-Wates',
    phone: '',
    monthlyTarget: 0,
    color: '#2563eb', // blue-600
  },
  {
    id: 'pagu-group',
    name: 'Dapur Pagu Group',
    shortName: 'Pagu Group',
    code: 'DPG',
    location: 'Pagu, Kab. Kediri',
    managerName: 'Koordinator Pagu Group',
    phone: '',
    monthlyTarget: 0,
    color: '#b45309', // amber-700
  },
];

export const BRANCH_MAP: Record<BranchId, BranchInfo> = {
  'wonojoyo-4': DEFAULT_BRANCHES[0],
  'papar-wates': DEFAULT_BRANCHES[1],
  'pagu-group': DEFAULT_BRANCHES[2],
};

export const SUB_BRANCHES: SubBranchInfo[] = [
  { id: 'papar', parentBranchId: 'papar-wates', name: 'Dapur Papar', shortName: 'Papar', code: 'DP' },
  { id: 'wates', parentBranchId: 'papar-wates', name: 'Dapur Wates', shortName: 'Wates', code: 'DW' },
  { id: 'ngasem', parentBranchId: 'pagu-group', name: 'Dapur Ngasem', shortName: 'Ngasem', code: 'DN' },
  { id: 'tugurejo', parentBranchId: 'pagu-group', name: 'Dapur Tugurejo', shortName: 'Tugurejo', code: 'DT' },
  { id: 'pagu', parentBranchId: 'pagu-group', name: 'Dapur Pagu', shortName: 'Pagu', code: 'DPG-1' },
];

export const SUB_BRANCH_MAP: Record<SubBranchId, SubBranchInfo> = {
  papar: SUB_BRANCHES[0],
  wates: SUB_BRANCHES[1],
  ngasem: SUB_BRANCHES[2],
  tugurejo: SUB_BRANCHES[3],
  pagu: SUB_BRANCHES[4],
};

export const SUB_BRANCHES_BY_PARENT: Record<BranchId, SubBranchInfo[]> = {
  'wonojoyo-4': [],
  'papar-wates': SUB_BRANCHES.filter((s) => s.parentBranchId === 'papar-wates'),
  'pagu-group': SUB_BRANCHES.filter((s) => s.parentBranchId === 'pagu-group'),
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin_pusat: 'Admin Pusat',
  branch_admin: 'Admin Cabang',
  branch_staff: 'Staf Keuangan',
  pending: 'Menunggu Aktivasi',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  tunai: 'Tunai / Kas',
  transfer: 'Transfer Bank',
  qris: 'QRIS',
  giro: 'Giro / Cek',
};

export const RAB_STATUS_LABELS: Record<RabStatus, string> = {
  draft: 'Draf',
  aktif: 'Aktif',
  selesai: 'Selesai',
  ditutup: 'Ditutup',
};

export const INCOME_CATEGORIES = [
  'Petty Cash',
  'Pemindahan Dana',
  'Dana RAB',
  'Dana Lainnya',
];

export const EXPENSE_CATEGORIES = [
  'Dana RAB',
  'Pembelian Sarpras',
  'Pembuatan Sarpras',
  'Pembangunan dan Instalasi',
  'Utilitas',
  'Kemasan & Peralatan Sekali Pakai',
  'Gaji & Upah Karyawan',
  'Transportasi & Pengiriman',
  'Jasa dan Pemeliharaan',
  'Administrasi & Perijinan',
  'Sewa & Operasional',
  'Pengeluaran Lainnya',
];

export const RAB_CATEGORIES = [
  'Operasional Bulanan',
  'Bahan Baku & Logistik',
  'Pengadaan Alat Dapur',
  'Renovasi & Fasilitas',
  'Event / Pesanan Besar',
  'SDM & Pelatihan',
  'Lainnya',
];

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  branchId: UserBranchId;
  isActive: boolean;
  inviteId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const DEFAULT_OPERATOR_PROFILE: UserProfile = {
  uid: 'admin-pusat',
  email: '',
  displayName: 'Admin Pusat',
  role: 'admin_pusat',
  branchId: 'all',
  isActive: true,
};

export interface RabItem {
  name: string;
  unit: string;
  qty: number;
  unitPrice: number;
  subtotal: number;
}

export interface Rab {
  id: string;
  branchId: BranchId;
  subBranchId?: SubBranchId | '';
  code: string;
  title: string;
  category: string;
  period?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  targetAmount: number;
  status: RabStatus;
  notes?: string;
  items: RabItem[];
  createdBy: string;
  createdByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TransactionItem {
  name: string;
  qty: number;
  unit: string;
  amount: number; // nominal / harga satuan
  total?: number; // qty * amount
}

export interface Transaction {
  id: string;
  branchId: BranchId;
  subBranchId?: SubBranchId | '';
  type: TransactionType;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  category: string;
  amount: number;
  description: string;
  paymentMethod: PaymentMethod;
  referenceNo?: string;
  rabId?: string;
  rabTitle?: string;
  rabItemName?: string;
  items?: TransactionItem[];
  createdBy: string;
  createdByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ActiveTab =
  | 'overview'
  | 'transactions'
  | 'rabs'
  | 'reports'
  | 'users';
