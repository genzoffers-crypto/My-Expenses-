import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AppStateData,
  CategoryBudget,
  DeletedEntryRecord,
  LedgerEntry,
  QuickTemplate,
  RecurringItem,
  SavingsGoal,
} from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
  };
}

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const user = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: user?.uid,
      email: user?.email,
      emailVerified: user?.emailVerified,
      isAnonymous: user?.isAnonymous,
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('the client is offline')) {
      console.warn('Firestore is currently offline; using local storage until online.');
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

// Sanitize a LedgerEntry into a strict Firestore document (NO base64 blobs, NO undefined values)
function toSafeCloudEntry(entry: LedgerEntry, ownerId: string, isCreate: boolean): Record<string, unknown> {
  const safeId = entry.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId,
    type: entry.type,
    scope: entry.scope,
    amount: Math.max(1, Math.min(100_000_000, Math.round(entry.amount))),
    note: (entry.note || '').trim().slice(0, 200),
    category: entry.category,
    adDate: /^\d{4}-\d{2}-\d{2}$/.test(entry.adDate) ? entry.adDate : '2026-12-19',
    bsYear: Math.max(2070, Math.min(2095, Math.round(entry.bsYear))),
    bsMonth: Math.max(1, Math.min(12, Math.round(entry.bsMonth))),
    bsDay: Math.max(1, Math.min(32, Math.round(entry.bsDay))),
    source: entry.source,
    entryCreatedAtMs: Math.max(0, Math.round(entry.createdAt || Date.now())),
    entryUpdatedAtMs: Math.max(0, Math.round(entry.updatedAt || Date.now())),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) payload.createdAt = serverTimestamp();
  if (entry.costPrice !== undefined && Number.isFinite(entry.costPrice) && entry.costPrice >= 0) {
    payload.costPrice = Math.min(100_000_000, Math.round(entry.costPrice));
  }
  if (entry.quantity !== undefined && Number.isFinite(entry.quantity) && entry.quantity >= 1) {
    payload.quantity = Math.min(1_000_000, Math.round(entry.quantity));
  }
  if (entry.personName && entry.personName.trim()) {
    payload.personName = entry.personName.trim().slice(0, 100);
  }
  if (entry.personPhone && entry.personPhone.trim()) {
    payload.personPhone = entry.personPhone.trim().slice(0, 32);
  }
  if (entry.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(entry.dueDate)) {
    payload.dueDate = entry.dueDate;
  }
  if (entry.paymentMode && ['cash', 'qr', 'wallet', 'bank'].includes(entry.paymentMode)) {
    payload.paymentMode = entry.paymentMode;
  }
  if (typeof entry.isDemo === 'boolean') {
    payload.isDemo = entry.isDemo;
  }
  return payload;
}

function safeJsonArray(items: unknown[], maxLen: number): string {
  // Fit as many items as safely possible without ever slicing mid-JSON
  let list = Array.isArray(items) ? items : [];
  let encoded = JSON.stringify(list);
  while (encoded.length > maxLen && list.length > 0) {
    list = list.slice(0, Math.max(0, list.length - Math.max(1, Math.floor(list.length * 0.25))));
    encoded = JSON.stringify(list);
  }
  return encoded.length <= maxLen ? encoded : '[]';
}

function toSafeCloudMeta(state: AppStateData, ownerId: string, isCreate: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    ownerId,
    openingBalance: Math.max(0, Math.min(100_000_000, Math.round(state.settings.openingBalance || 0))),
    shopName: (state.settings.shopName || '').trim().slice(0, 100),
    ownerName: (state.settings.ownerName || '').trim().slice(0, 100),
    shopPhone: (state.settings.shopPhone || '').trim().slice(0, 32),
    shopAddress: (state.settings.shopAddress || '').trim().slice(0, 160),
    language: state.settings.language,
    theme: state.settings.theme,
    largeText: Boolean(state.settings.largeText),
    budgetsJson: safeJsonArray(state.budgets || [], 32000),
    goalsJson: safeJsonArray(state.goals || [], 32000),
    recurringJson: safeJsonArray(state.recurring || [], 32000),
    templatesJson: safeJsonArray(state.templates || [], 32000),
    recycleBinJson: safeJsonArray(state.recycleBin || [], 64000),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) payload.createdAt = serverTimestamp();
  return payload;
}

export async function saveCloudMeta(userId: string, state: AppStateData): Promise<void> {
  const path = `users/${userId}/ledgerMeta/state`;
  const ref = doc(db, 'users', userId, 'ledgerMeta', 'state');
  try {
    const existing = await getDoc(ref);
    await setDoc(ref, toSafeCloudMeta(state, userId, !existing.exists()), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function upsertCloudEntry(userId: string, entry: LedgerEntry): Promise<void> {
  const safeId = entry.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/entries/${safeId}`;
  const ref = doc(db, 'users', userId, 'entries', safeId);
  try {
    const existing = await getDoc(ref);
    await setDoc(ref, toSafeCloudEntry(entry, userId, !existing.exists()), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudEntry(userId: string, entryId: string): Promise<void> {
  const safeId = entryId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/entries/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'entries', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface CloudSnapshot {
  entries: LedgerEntry[];
  meta?: {
    openingBalance?: number;
    shopName?: string;
    ownerName?: string;
    shopPhone?: string;
    shopAddress?: string;
    language?: AppStateData['settings']['language'];
    theme?: AppStateData['settings']['theme'];
    largeText?: boolean;
    budgets?: CategoryBudget[];
    goals?: SavingsGoal[];
    recurring?: RecurringItem[];
    templates?: QuickTemplate[];
    recycleBin?: DeletedEntryRecord[];
  };
}

function mapDocToEntry(id: string, data: Record<string, unknown>): LedgerEntry {
  return {
    id: String(data.id || id),
    type: data.type,
    scope: data.scope,
    amount: Number(data.amount),
    costPrice: typeof data.costPrice === 'number' ? data.costPrice : undefined,
    quantity: typeof data.quantity === 'number' ? data.quantity : undefined,
    note: String(data.note || ''),
    category: data.category,
    personName: typeof data.personName === 'string' && data.personName ? data.personName : undefined,
    personPhone: typeof data.personPhone === 'string' && data.personPhone ? data.personPhone : undefined,
    dueDate: typeof data.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.dueDate) ? data.dueDate : undefined,
    paymentMode:
      data.paymentMode === 'cash' || data.paymentMode === 'qr' || data.paymentMode === 'wallet' || data.paymentMode === 'bank'
        ? data.paymentMode
        : undefined,
    adDate: String(data.adDate),
    bsYear: Number(data.bsYear),
    bsMonth: Number(data.bsMonth),
    bsDay: Number(data.bsDay),
    source: data.source,
    isDemo: typeof data.isDemo === 'boolean' ? data.isDemo : undefined,
    createdAt: Number(data.entryCreatedAtMs || Date.now()),
    updatedAt: Number(data.entryUpdatedAtMs || Date.now()),
  } as LedgerEntry;
}

function parseMetaDoc(d: Record<string, unknown>): CloudSnapshot['meta'] {
  const safeParse = <T,>(raw: unknown): T | undefined => {
    if (typeof raw !== 'string') return undefined;
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? (v as T) : undefined;
    } catch {
      return undefined;
    }
  };
  return {
    openingBalance: typeof d.openingBalance === 'number' ? d.openingBalance : undefined,
    shopName: typeof d.shopName === 'string' ? d.shopName : undefined,
    ownerName: typeof d.ownerName === 'string' ? d.ownerName : undefined,
    shopPhone: typeof d.shopPhone === 'string' ? d.shopPhone : undefined,
    shopAddress: typeof d.shopAddress === 'string' ? d.shopAddress : undefined,
    language: d.language as AppStateData['settings']['language'] | undefined,
    theme: d.theme as AppStateData['settings']['theme'] | undefined,
    largeText: typeof d.largeText === 'boolean' ? d.largeText : undefined,
    budgets: safeParse<CategoryBudget[]>(d.budgetsJson),
    goals: safeParse<SavingsGoal[]>(d.goalsJson),
    recurring: safeParse<RecurringItem[]>(d.recurringJson),
    templates: safeParse<QuickTemplate[]>(d.templatesJson),
    recycleBin: safeParse<DeletedEntryRecord[]>(d.recycleBinJson),
  };
}

export function subscribeToUserEntries(
  userId: string,
  onData: (entries: LedgerEntry[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const colRef = collection(db, 'users', userId, 'entries');
  return onSnapshot(
    colRef,
    (snap) => {
      const list = snap.docs.map((d) => mapDocToEntry(d.id, d.data() as Record<string, unknown>));
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeToUserMeta(
  userId: string,
  onData: (meta: CloudSnapshot['meta']) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const docRef = doc(db, 'users', userId, 'ledgerMeta', 'state');
  return onSnapshot(
    docRef,
    (snap) => {
      if (snap.exists()) {
        onData(parseMetaDoc(snap.data() as Record<string, unknown>));
      }
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function pullCloudSnapshot(userId: string): Promise<CloudSnapshot> {
  const entriesPath = `users/${userId}/entries`;
  const metaPath = `users/${userId}/ledgerMeta/state`;
  let entries: LedgerEntry[] = [];
  let meta: CloudSnapshot['meta'];

  try {
    const snap = await getDocs(collection(db, 'users', userId, 'entries'));
    entries = snap.docs.map((d) => mapDocToEntry(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, entriesPath);
  }

  try {
    const metaSnap = await getDoc(doc(db, 'users', userId, 'ledgerMeta', 'state'));
    if (metaSnap.exists()) {
      meta = parseMetaDoc(metaSnap.data() as Record<string, unknown>);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, metaPath);
  }

  return { entries, meta };
}

export async function syncAllToCloud(
  userId: string,
  state: AppStateData,
  existingRemoteIds: Set<string> = new Set(),
  explicitDeleteIds: string[] = []
): Promise<void> {
  const path = `users/${userId}`;
  try {
    // NEVER upload demo entries to the user's real cloud ledger
    const realEntries = state.entries.filter((e) => !e.isDemo);
    const ops: Array<() => Promise<void>> = [];

    for (let i = 0; i < realEntries.length; i += 350) {
      const slice = realEntries.slice(i, i + 350);
      ops.push(async () => {
        const batch = writeBatch(db);
        for (const e of slice) {
          const safeId = e.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
          const ref = doc(db, 'users', userId, 'entries', safeId);
          batch.set(ref, toSafeCloudEntry(e, userId, !existingRemoteIds.has(safeId)), { merge: true });
        }
        await batch.commit();
      });
    }

    // Only delete IDs explicitly removed on THIS device (safe multi-device behavior!)
    const safeDeletes = explicitDeleteIds
      .map((id) => id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128))
      .filter((id) => id.length > 0 && existingRemoteIds.has(id));
    for (let i = 0; i < safeDeletes.length; i += 350) {
      const slice = safeDeletes.slice(i, i + 350);
      ops.push(async () => {
        const batch = writeBatch(db);
        for (const id of slice) {
          batch.delete(doc(db, 'users', userId, 'entries', id));
        }
        await batch.commit();
      });
    }

    for (const run of ops) {
      await run();
    }

    await saveCloudMeta(userId, state);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
