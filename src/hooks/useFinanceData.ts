import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import {
  DEFAULT_BRANCHES,
  DEFAULT_OPERATOR_PROFILE,
  type BranchId,
  type BranchInfo,
  type Rab,
  type RabItem,
  type RabStatus,
  type SubBranchId,
  type Transaction,
  type TransactionItem,
  type TransactionType,
  type UserBranchId,
  type UserProfile,
  type UserRole,
} from '../types';

export interface TransactionInput {
  branchId: BranchId;
  subBranchId?: SubBranchId | '';
  type: TransactionType;
  date: string;
  category: string;
  amount: number;
  description: string;
  paymentMethod: 'tunai' | 'transfer' | 'qris' | 'giro';
  referenceNo?: string;
  rabId?: string;
  rabTitle?: string;
  rabItemName?: string;
  items?: TransactionItem[];
}

export interface RabInput {
  branchId: BranchId;
  subBranchId?: SubBranchId | '';
  code: string;
  title: string;
  category: string;
  period?: string;
  startDate: string;
  endDate: string;
  targetAmount: number;
  status: RabStatus;
  notes?: string;
  items: RabItem[];
}

export function useFinanceData(selectedOperatorUid: string) {
  const [branches, setBranches] = useState<BranchInfo[]>(DEFAULT_BRANCHES);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [rabs, setRabs] = useState<Rab[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const activeOperator = useMemo<UserProfile>(() => {
    const found = usersList.find(
      (u) => u.uid === selectedOperatorUid && u.isActive && u.role !== 'pending'
    );
    return found ?? DEFAULT_OPERATOR_PROFILE;
  }, [usersList, selectedOperatorUid]);

  useEffect(() => {
    void testConnection();
    setLoading(true);
    setDataError(null);

    const unsubs: Array<() => void> = [];
    let settled = 0;
    const expectedStreams = 4;
    const markSettled = () => {
      settled += 1;
      if (settled >= expectedStreams) setLoading(false);
    };

    // 1. Branches
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'branches'),
          where('id', 'in', ['wonojoyo-4', 'papar-wates', 'pagu-group']),
          limit(10)
        ),
        (snap) => {
          if (!snap.empty) {
            const fetched = new Map<string, Partial<BranchInfo>>();
            snap.docs.forEach((d) => fetched.set(d.id, d.data() as Partial<BranchInfo>));
            setBranches(
              DEFAULT_BRANCHES.map((def) => {
                const ov = fetched.get(def.id);
                return ov
                  ? {
                      ...def,
                      ...ov,
                      color: def.color,
                      shortName: def.shortName,
                    }
                  : def;
              })
            );
          } else {
            setBranches(DEFAULT_BRANCHES);
          }
          markSettled();
        },
        (err) => {
          console.warn('Gagal memuat cabang:', err);
          setBranches(DEFAULT_BRANCHES);
          markSettled();
        }
      )
    );

    // 2. Transactions
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'transactions'),
          where('branchId', 'in', ['wonojoyo-4', 'papar-wates', 'pagu-group']),
          limit(500)
        ),
        (snap) => {
          const rows = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, 'id'>) }))
            .sort((a, b) => {
              const cmp = b.date.localeCompare(a.date);
              if (cmp !== 0) return cmp;
              const aSec = a.createdAt?.seconds ?? 0;
              const bSec = b.createdAt?.seconds ?? 0;
              return bSec - aSec;
            });
          setTransactions(rows);
          markSettled();
        },
        (err) => {
          setDataError('Gagal memuat data transaksi dari database.');
          markSettled();
          try {
            handleFirestoreError(err, OperationType.LIST, 'transactions');
          } catch {
            // logged
          }
        }
      )
    );

    // 3. RABs
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'rabs'),
          where('branchId', 'in', ['wonojoyo-4', 'papar-wates', 'pagu-group']),
          limit(150)
        ),
        (snap) => {
          const rows = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Rab, 'id'>) }))
            .sort((a, b) => b.startDate.localeCompare(a.startDate));
          setRabs(rows);
          markSettled();
        },
        (err) => {
          setDataError('Gagal memuat data RAB dari database.');
          markSettled();
          try {
            handleFirestoreError(err, OperationType.LIST, 'rabs');
          } catch {
            // logged
          }
        }
      )
    );

    // 4. Local branch operators / users list
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'users'),
          where('role', 'in', ['admin_pusat', 'branch_admin', 'branch_staff', 'pending']),
          limit(100)
        ),
        (snap) => {
          const rows = snap.docs
            .map((d) => d.data() as UserProfile)
            .sort((a, b) => a.displayName.localeCompare(b.displayName));
          setUsersList(rows);
          markSettled();
        },
        (err) => {
          markSettled();
          try {
            handleFirestoreError(err, OperationType.LIST, 'users');
          } catch {
            // logged
          }
        }
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, []);

  // CRUD: Transactions
  const addTransaction = useCallback(
    async (input: TransactionInput) => {
      const cleanItems: TransactionItem[] = (input.items ?? [])
        .filter((it) => it.name.trim().length > 0 && Number(it.amount) > 0)
        .slice(0, 30)
        .map((it) => {
          const qty = Math.max(0.01, Math.min(1000000, Number(it.qty) || 1));
          const amount = Math.round(Number(it.amount));
          const total = Math.max(1, Math.round(Number(it.total ?? qty * amount)));
          return {
            name: it.name.trim().slice(0, 120),
            qty,
            unit: (it.unit || 'pcs').trim().slice(0, 40),
            amount,
            total,
          };
        });
      const computedAmount =
        cleanItems.length > 0
          ? cleanItems.reduce((sum, it) => sum + (it.total ?? it.amount), 0)
          : Math.round(Number(input.amount));
      if (!Number.isFinite(computedAmount) || computedAmount <= 0) {
        throw new Error('Nominal harus lebih besar dari 0.');
      }
      const dateStr = input.date.slice(0, 10);
      const monthKey = dateStr.slice(0, 7);
      const payload = {
        branchId: input.branchId,
        subBranchId: input.subBranchId ?? '',
        type: input.type,
        date: dateStr,
        monthKey,
        category: input.category.trim().slice(0, 80),
        amount: computedAmount,
        description: input.description.trim().slice(0, 400),
        paymentMethod: input.paymentMethod,
        referenceNo: (input.referenceNo ?? '').trim().slice(0, 80),
        rabId: (input.rabId ?? '').trim().slice(0, 128),
        rabTitle: (input.rabTitle ?? '').trim().slice(0, 160),
        rabItemName: (input.rabItemName ?? '').trim().slice(0, 120),
        items: cleanItems,
        createdBy: activeOperator.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'admin-pusat',
        createdByName: activeOperator.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await addDoc(collection(db, 'transactions'), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'transactions');
      }
    },
    [activeOperator]
  );

  const updateTransaction = useCallback(async (id: string, input: Partial<TransactionInput>) => {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (input.subBranchId !== undefined) patch.subBranchId = input.subBranchId;
    if (input.type) patch.type = input.type;
    if (input.date) {
      patch.date = input.date.slice(0, 10);
      patch.monthKey = input.date.slice(0, 7);
    }
    if (input.category !== undefined) patch.category = input.category.trim().slice(0, 80);
    if (input.items !== undefined) {
      const cleanItems: TransactionItem[] = input.items
        .filter((it) => it.name.trim().length > 0 && Number(it.amount) > 0)
        .slice(0, 30)
        .map((it) => {
          const qty = Math.max(0.01, Math.min(1000000, Number(it.qty) || 1));
          const amount = Math.round(Number(it.amount));
          const total = Math.max(1, Math.round(Number(it.total ?? qty * amount)));
          return {
            name: it.name.trim().slice(0, 120),
            qty,
            unit: (it.unit || 'pcs').trim().slice(0, 40),
            amount,
            total,
          };
        });
      patch.items = cleanItems;
      if (cleanItems.length > 0) {
        patch.amount = cleanItems.reduce((sum, it) => sum + (it.total ?? it.amount), 0);
      }
    }
    if (input.amount !== undefined && patch.amount === undefined) {
      const amount = Number(input.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Nominal harus lebih besar dari 0.');
      }
      patch.amount = Math.round(amount);
    }
    if (input.description !== undefined) patch.description = input.description.trim().slice(0, 400);
    if (input.paymentMethod) patch.paymentMethod = input.paymentMethod;
    if (input.referenceNo !== undefined) patch.referenceNo = input.referenceNo.trim().slice(0, 80);
    if (input.rabId !== undefined) patch.rabId = input.rabId.trim().slice(0, 128);
    if (input.rabTitle !== undefined) patch.rabTitle = input.rabTitle.trim().slice(0, 160);
    if (input.rabItemName !== undefined) patch.rabItemName = input.rabItemName.trim().slice(0, 120);

    try {
      await updateDoc(doc(db, 'transactions', id), patch);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `transactions/${id}`);
    }
  }, []);

  const deleteTransaction = useCallback(async (id: string) => {
    try {
      await deleteDoc(doc(db, 'transactions', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `transactions/${id}`);
    }
  }, []);

  // CRUD: RAB
  const addRab = useCallback(
    async (input: RabInput) => {
      const cleanItems: RabItem[] = input.items
        .filter((it) => it.name.trim().length > 0)
        .slice(0, 30)
        .map((it) => {
          const qty = Math.max(0, Number(it.qty) || 0);
          const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
          return {
            name: it.name.trim().slice(0, 120),
            unit: (it.unit || 'pkt').trim().slice(0, 40),
            qty,
            unitPrice,
            subtotal: Math.round(qty * unitPrice),
          };
        });
      const computedTarget =
        cleanItems.length > 0
          ? cleanItems.reduce((s, it) => s + it.subtotal, 0)
          : Math.max(0, Math.round(Number(input.targetAmount) || 0));

      const payload = {
        branchId: input.branchId,
        subBranchId: input.subBranchId ?? '',
        code: input.code.trim().slice(0, 40),
        title: input.title.trim().slice(0, 160),
        category: input.category.trim().slice(0, 80),
        period: (input.period ?? input.startDate.slice(0, 7)).trim().slice(0, 40),
        startDate: input.startDate.slice(0, 10),
        endDate: input.endDate.slice(0, 10),
        targetAmount: computedTarget,
        status: input.status,
        notes: (input.notes ?? '').trim().slice(0, 1000),
        items: cleanItems,
        createdBy: activeOperator.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'admin-pusat',
        createdByName: activeOperator.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await addDoc(collection(db, 'rabs'), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'rabs');
      }
    },
    [activeOperator]
  );

  const updateRab = useCallback(async (id: string, input: Partial<RabInput>) => {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (input.subBranchId !== undefined) patch.subBranchId = input.subBranchId;
    if (input.code !== undefined) patch.code = input.code.trim().slice(0, 40);
    if (input.title !== undefined) patch.title = input.title.trim().slice(0, 160);
    if (input.category !== undefined) patch.category = input.category.trim().slice(0, 80);
    if (input.period !== undefined) patch.period = input.period.trim().slice(0, 40);
    if (input.startDate !== undefined) patch.startDate = input.startDate.slice(0, 10);
    if (input.endDate !== undefined) patch.endDate = input.endDate.slice(0, 10);
    if (input.status !== undefined) patch.status = input.status;
    if (input.notes !== undefined) patch.notes = input.notes.trim().slice(0, 1000);
    if (input.items !== undefined) {
      const cleanItems: RabItem[] = input.items
        .filter((it) => it.name.trim().length > 0)
        .slice(0, 30)
        .map((it) => {
          const qty = Math.max(0, Number(it.qty) || 0);
          const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
          return {
            name: it.name.trim().slice(0, 120),
            unit: (it.unit || 'pkt').trim().slice(0, 40),
            qty,
            unitPrice,
            subtotal: Math.round(qty * unitPrice),
          };
        });
      patch.items = cleanItems;
      patch.targetAmount =
        cleanItems.length > 0
          ? cleanItems.reduce((s, it) => s + it.subtotal, 0)
          : Math.max(0, Math.round(Number(input.targetAmount) || 0));
    } else if (input.targetAmount !== undefined) {
      patch.targetAmount = Math.max(0, Math.round(Number(input.targetAmount) || 0));
    }

    try {
      await updateDoc(doc(db, 'rabs', id), patch);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rabs/${id}`);
    }
  }, []);

  const deleteRab = useCallback(async (id: string) => {
    try {
      await deleteDoc(doc(db, 'rabs', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `rabs/${id}`);
    }
  }, []);

  // Local Branch Operator / User Management (no login required)
  const createOperator = useCallback(
    async (
      displayName: string,
      contact: string,
      role: Exclude<UserRole, 'pending'>,
      branchId: Exclude<UserBranchId, 'none'>
    ) => {
      const name = displayName.trim().slice(0, 120);
      if (name.length < 2) {
        throw new Error('Nama lengkap minimal 2 karakter.');
      }
      const id = `op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        await setDoc(doc(db, 'users', id), {
          uid: id,
          email: contact.trim().slice(0, 180),
          displayName: name,
          photoURL: '',
          role,
          branchId: role === 'admin_pusat' ? 'all' : branchId,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${id}`);
      }
    },
    []
  );

  const updateUserAccess = useCallback(
    async (
      targetUid: string,
      role: UserRole,
      branchId: UserBranchId,
      isActiveFlag: boolean
    ) => {
      try {
        await updateDoc(doc(db, 'users', targetUid), {
          role,
          branchId: role === 'admin_pusat' ? 'all' : role === 'pending' ? 'none' : branchId,
          isActive: role === 'pending' ? false : isActiveFlag,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
      }
    },
    []
  );

  const deleteOperator = useCallback(async (targetUid: string) => {
    try {
      await deleteDoc(doc(db, 'users', targetUid));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${targetUid}`);
    }
  }, []);

  const updateBranchInfo = useCallback(
    async (branchId: BranchId, data: { code: string; location: string }) => {
      const def = DEFAULT_BRANCHES.find((b) => b.id === branchId);
      if (!def) return;
      const cleanCode = data.code.trim().slice(0, 20);
      if (cleanCode.length < 2) {
        throw new Error('ID Dapur minimal 2 karakter.');
      }
      const cleanLocation = data.location.trim().slice(0, 200);
      const ref = doc(db, 'branches', branchId);
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            code: cleanCode,
            location: cleanLocation,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            id: def.id,
            name: def.name,
            code: cleanCode,
            location: cleanLocation,
            managerName: def.managerName,
            phone: def.phone,
            monthlyTarget: def.monthlyTarget,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `branches/${branchId}`);
      }
    },
    []
  );

  // Explicit one-click sample data loader (<= 9 docs) on empty database
  const seedInitialSamples = useCallback(async () => {
    if (transactions.length > 0 || rabs.length > 0) {
      throw new Error('Data sudah ada. Penghapusan otomatis tidak dilakukan.');
    }
    const today = new Date();
    const ym = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    const lastDay = `${ym}-28`;
    const firstDay = `${ym}-01`;
    const d5 = `${ym}-05`;
    const d8 = `${ym}-08`;
    const d12 = `${ym}-12`;

    const batch = writeBatch(db);
    for (const b of DEFAULT_BRANCHES) {
      batch.set(doc(db, 'branches', b.id), {
        id: b.id,
        name: b.name,
        code: b.code,
        location: b.location,
        managerName: b.managerName,
        phone: b.phone,
        monthlyTarget: 45000000,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const rab1Ref = doc(db, 'rabs', 'rab-sample-wonojoyo');
    const rab2Ref = doc(db, 'rabs', 'rab-sample-papar');
    const rab3Ref = doc(db, 'rabs', 'rab-sample-pagu');

    batch.set(rab1Ref, {
      branchId: 'wonojoyo-4',
      code: 'RAB-DWJ-01',
      title: 'Belanja Bahan Baku & Operasional Dapur',
      category: 'Operasional Bulanan',
      period: ym,
      startDate: firstDay,
      endDate: lastDay,
      targetAmount: 28000000,
      status: 'aktif',
      notes: 'Contoh anggaran operasional bulanan Dapur Wonojoyo 4',
      items: [
        { name: 'Beras & Sembako Utama', unit: 'paket', qty: 4, unitPrice: 3500000, subtotal: 14000000 },
        { name: 'Protein (Ayam, Telur, Ikan)', unit: 'paket', qty: 4, unitPrice: 2500000, subtotal: 10000000 },
        { name: 'Gas LPG & Listrik', unit: 'bulan', qty: 1, unitPrice: 4000000, subtotal: 4000000 },
      ],
      createdBy: activeOperator.uid,
      createdByName: activeOperator.displayName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(rab2Ref, {
      branchId: 'papar-wates',
      code: 'RAB-DPW-01',
      title: 'Operasional Catering & Logistik',
      category: 'Bahan Baku & Logistik',
      period: ym,
      startDate: firstDay,
      endDate: lastDay,
      targetAmount: 22000000,
      status: 'aktif',
      notes: 'Contoh anggaran Dapur Papar-Wates',
      items: [
        { name: 'Sayur & Bumbu Harian', unit: 'minggu', qty: 4, unitPrice: 2500000, subtotal: 10000000 },
        { name: 'Kemasan Box & Plastik', unit: 'karton', qty: 20, unitPrice: 300000, subtotal: 6000000 },
        { name: 'Transportasi Pengiriman', unit: 'bulan', qty: 1, unitPrice: 6000000, subtotal: 6000000 },
      ],
      createdBy: activeOperator.uid,
      createdByName: activeOperator.displayName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(rab3Ref, {
      branchId: 'pagu-group',
      code: 'RAB-DPG-01',
      title: 'Pengadaan & Operasional Dapur Pagu',
      category: 'Pengadaan Alat Dapur',
      period: ym,
      startDate: firstDay,
      endDate: lastDay,
      targetAmount: 30000000,
      status: 'aktif',
      notes: 'Contoh anggaran Dapur Pagu Group',
      items: [
        { name: 'Kompor & Peralatan Masak', unit: 'unit', qty: 2, unitPrice: 6000000, subtotal: 12000000 },
        { name: 'Bahan Baku Produksi', unit: 'paket', qty: 3, unitPrice: 4000000, subtotal: 12000000 },
        { name: 'Gaji Tim Dapur', unit: 'bulan', qty: 1, unitPrice: 6000000, subtotal: 6000000 },
      ],
      createdBy: activeOperator.uid,
      createdByName: activeOperator.displayName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const samples: Array<Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>> = [
      {
        branchId: 'wonojoyo-4',
        type: 'income',
        date: d5,
        monthKey: ym,
        category: 'Petty Cash',
        amount: 34500000,
        description: 'Pencairan dana petty cash operasional dapur minggu 1–2',
        paymentMethod: 'transfer',
        referenceNo: 'TRF-DWJ-001',
        rabId: '',
        rabTitle: '',
        rabItemName: '',
        createdBy: activeOperator.uid,
        createdByName: activeOperator.displayName,
      },
      {
        branchId: 'wonojoyo-4',
        type: 'expense',
        date: d8,
        monthKey: ym,
        category: 'Bahan Baku Utama',
        amount: 10500000,
        description: 'Belanja beras dan sembako gudang',
        paymentMethod: 'transfer',
        referenceNo: 'INV-DWJ-101',
        rabId: 'rab-sample-wonojoyo',
        rabTitle: 'Belanja Bahan Baku & Operasional Dapur',
        rabItemName: 'Beras & Sembako Utama',
        items: [
          { name: 'Beras Premium', qty: 300, unit: 'kg', amount: 15000, total: 4500000 },
          { name: 'Minyak Goreng', qty: 300, unit: 'liter', amount: 20000, total: 6000000 },
        ],
        createdBy: activeOperator.uid,
        createdByName: activeOperator.displayName,
      },
      {
        branchId: 'papar-wates',
        type: 'income',
        date: d5,
        monthKey: ym,
        category: 'Pemindahan Dana',
        amount: 26800000,
        description: 'Pemindahan dana operasional Dapur Papar-Wates',
        paymentMethod: 'transfer',
        referenceNo: 'TRF-DPW-014',
        rabId: '',
        rabTitle: '',
        rabItemName: '',
        createdBy: activeOperator.uid,
        createdByName: activeOperator.displayName,
      },
      {
        branchId: 'papar-wates',
        type: 'expense',
        date: d12,
        monthKey: ym,
        category: 'Sayur & Bumbu Dapur',
        amount: 7900000,
        description: 'Pasokan sayur segar, rempah, dan bumbu dapur',
        paymentMethod: 'tunai',
        referenceNo: 'NOTA-DPW-205',
        rabId: 'rab-sample-papar',
        rabTitle: 'Operasional Catering & Logistik',
        rabItemName: 'Sayur & Bumbu Harian',
        items: [
          { name: 'Sayur Segar Campur', qty: 100, unit: 'ikat', amount: 35000, total: 3500000 },
          { name: 'Bumbu & Rempah Dapur', qty: 44, unit: 'paket', amount: 100000, total: 4400000 },
        ],
        createdBy: activeOperator.uid,
        createdByName: activeOperator.displayName,
      },
      {
        branchId: 'pagu-group',
        type: 'income',
        date: d8,
        monthKey: ym,
        category: 'Dana Lainnya',
        amount: 41200000,
        description: 'Penerimaan dana tambahan operasional Pagu Group',
        paymentMethod: 'transfer',
        referenceNo: 'TRF-DPG-308',
        rabId: '',
        rabTitle: '',
        rabItemName: '',
        createdBy: activeOperator.uid,
        createdByName: activeOperator.displayName,
      },
      {
        branchId: 'pagu-group',
        type: 'expense',
        date: d12,
        monthKey: ym,
        category: 'Jasa dan Pemeliharaan',
        amount: 14200000,
        description: 'Pembelian kompor tekanan tinggi dan perlengkapan stainless',
        paymentMethod: 'transfer',
        referenceNo: 'INV-DPG-402',
        rabId: 'rab-sample-pagu',
        rabTitle: 'Pengadaan & Operasional Dapur Pagu',
        rabItemName: 'Kompor & Peralatan Masak',
        items: [
          { name: 'Kompor Tekanan Tinggi', qty: 2, unit: 'unit', amount: 5100000, total: 10200000 },
          { name: 'Meja Stainless Prep', qty: 2, unit: 'unit', amount: 2000000, total: 4000000 },
        ],
        createdBy: activeOperator.uid,
        createdByName: activeOperator.displayName,
      },
    ];

    for (const s of samples) {
      batch.set(doc(collection(db, 'transactions')), {
        ...s,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
    }
  }, [activeOperator, transactions.length, rabs.length]);

  return {
    branches,
    transactions,
    rabs,
    usersList,
    loading,
    dataError,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addRab,
    updateRab,
    deleteRab,
    createOperator,
    updateUserAccess,
    deleteOperator,
    updateBranchInfo,
    seedInitialSamples,
  };
}
