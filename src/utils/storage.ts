import type {
  AppSettings,
  AppStateData,
  LedgerEntry,
} from '../types';
import { adToBs, bsKey, getTodayBS, shiftBsMonth } from './bsCalendar';
import { pruneExpiredDeleted } from './recycleBin';

const STORAGE_KEY = 'dukaan_khata_state_v2';
const GUEST_STORAGE_KEY = 'dukaan_khata_state_v2__guest';
const LEGACY_STORAGE_KEY = 'dukaan_khata_state_v1';
const CURRENT_SCHEMA_VERSION = 2;
const IDB_NAME = 'dukaan_khata_media';
const IDB_STORE = 'blobs';

export function getStorageKeyForUser(uid?: string | null): string {
  if (!uid) return GUEST_STORAGE_KEY;
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return `${STORAGE_KEY}__uid_${safeUid}`;
}

export function stripInlineChatImages(state: AppStateData): AppStateData {
  const stripMsgs = (msgs: AppStateData['aiMessages']) =>
    msgs.map((m) =>
      m.imagePreview || m.audioPreview
        ? { ...m, imagePreview: undefined, audioPreview: undefined }
        : m
    );
  return {
    ...state,
    aiMessages: stripMsgs(state.aiMessages || []),
    chatSessions: (state.chatSessions || []).map((s) => ({
      ...s,
      messages: stripMsgs(s.messages || []),
    })),
  };
}

export function createEmptyAccountState(base?: Partial<AppSettings>): AppStateData {
  const initial = createInitialState();
  return {
    ...initial,
    entries: [], // Signed-in cloud accounts start clean (no demo entries polluting Firestore)
    settings: {
      ...initial.settings,
      ...(base || {}),
      onboardingDone: true,
    },
  };
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      const already = await navigator.storage.persisted?.();
      if (already) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported browsers
  }
  return false;
}

export const DEFAULT_SETTINGS: AppSettings = {
  shopName: '',
  ownerName: '',
  shopPhone: '',
  shopAddress: '',
  language: 'ne',
  khataEntryLanguage: 'ne',
  theme: 'light',
  largeText: false,
  openingBalance: 0,
  pinEnabled: false,
  pinCode: '',
  onboardingDone: false,
  ai: {
    enabled: true,
    provider: 'gemini',
    apiKey: '',
    model: 'gemini-2.5-flash',
    photoModel: '',
    audioModel: '',
    endpointUrl: 'https://generativelanguage.googleapis.com/v1beta',
    backupEnabled: false,
    backupProvider: 'openai',
    backupModel: 'gpt-4o-mini',
    backupPhotoModel: '',
    backupAudioModel: '',
    backupApiKey: '',
    backupEndpointUrl: 'https://api.openai.com/v1/chat/completions',
    autoAccept: false,
    autoAcceptVoice: false,
    autoAcceptCamera: false,
    autoAcceptUpload: false,
  },
  queue: {
    autoSendOnline: true,
    timerMinutes: 5,
    autoSaveClear: false,
    paused: false,
  },
  reminders: {
    dailyEnabled: true,
    dailyTime: '20:00',
    udhariEnabled: true,
    udhariDay: 6,
    udhariTime: '10:00',
    monthEndEnabled: true,
    monthEndTime: '19:00',
    backupReminderEnabled: true,
    backupIntervalDays: 7,
  },
};

export function createInitialState(): AppStateData {
  const todayBs = getTodayBS();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    entries: [],
    recycleBin: [],
    activityLog: [],
    recurring: [],
    budgets: [],
    goals: [],
    templates: [],
    queue: [],
    aiMessages: [],
    chatSessions: [],
    notifications: [],
    monthlyReports: [],
    lastRolloverBsKey: bsKey(todayBs.year, todayBs.month),
    settings: { ...DEFAULT_SETTINGS, ai: { ...DEFAULT_SETTINGS.ai }, queue: { ...DEFAULT_SETTINGS.queue }, reminders: { ...DEFAULT_SETTINGS.reminders } },
  };
}

export function migrateState(raw: unknown): AppStateData {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<AppStateData>;
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(obj.settings || {}),
    ai: {
      ...DEFAULT_SETTINGS.ai,
      ...(obj.settings?.ai || {}),
      endpointUrl:
        obj.settings?.ai?.endpointUrl === '/api/gemini'
          ? DEFAULT_SETTINGS.ai.endpointUrl
          : obj.settings?.ai?.endpointUrl || DEFAULT_SETTINGS.ai.endpointUrl,
      backupEndpointUrl:
        obj.settings?.ai?.backupEndpointUrl === '/api/gemini'
          ? DEFAULT_SETTINGS.ai.endpointUrl
          : obj.settings?.ai?.backupEndpointUrl,
    },
    queue: { ...DEFAULT_SETTINGS.queue, ...(obj.settings?.queue || {}) },
    reminders: { ...DEFAULT_SETTINGS.reminders, ...(obj.settings?.reminders || {}) },
  };
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    entries: Array.isArray(obj.entries) ? obj.entries : [],
    recycleBin: pruneExpiredDeleted(Array.isArray(obj.recycleBin) ? obj.recycleBin : []),
    activityLog: Array.isArray(obj.activityLog) ? obj.activityLog.slice(0, 200) : [],
    recurring: Array.isArray(obj.recurring) ? obj.recurring : [],
    budgets: Array.isArray(obj.budgets) ? obj.budgets : [],
    goals: Array.isArray(obj.goals) ? obj.goals : [],
    templates: Array.isArray(obj.templates) ? obj.templates : [],
    queue: Array.isArray(obj.queue)
      ? obj.queue.map((q) => (q.status === 'sending' ? { ...q, status: 'waiting' as const } : q))
      : [],
    aiMessages: Array.isArray(obj.aiMessages) ? obj.aiMessages : [],
    chatSessions: Array.isArray(obj.chatSessions) ? obj.chatSessions.slice(0, 12) : [],
    activeChatSessionId: typeof obj.activeChatSessionId === 'string' ? obj.activeChatSessionId : undefined,
    notifications: Array.isArray(obj.notifications) ? obj.notifications : [],
    monthlyReports: Array.isArray(obj.monthlyReports) ? obj.monthlyReports : [],
    lastRolloverBsKey: typeof obj.lastRolloverBsKey === 'string' ? obj.lastRolloverBsKey : base.lastRolloverBsKey,
    dismissedRolloverKey: typeof obj.dismissedRolloverKey === 'string' ? obj.dismissedRolloverKey : undefined,
    settings,
  };
}

export function loadState(uid?: string | null): AppStateData {
  try {
    const key = getStorageKeyForUser(uid);
    const raw = localStorage.getItem(key);
    if (raw) return migrateState(JSON.parse(raw));

    // One-time migration from legacy shared key ONLY into guest mode (never leak into another user's UID!)
    if (!uid) {
      const shared = localStorage.getItem(STORAGE_KEY);
      if (shared) {
        const migrated = migrateState(JSON.parse(shared));
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(stripInlineChatImages(migrated)));
        return migrated;
      }
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        const migrated = migrateState(JSON.parse(legacy));
        migrated.settings.theme = 'light';
        return migrated;
      }
      return createInitialState();
    }

    // New signed-in user on this device starts completely isolated
    return createEmptyAccountState();
  } catch {
    return uid ? createEmptyAccountState() : createInitialState();
  }
}

export function getGuestRealEntries(): LedgerEntry[] {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY) || localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = migrateState(JSON.parse(raw));
    return parsed.entries.filter((e) => !e.isDemo);
  } catch {
    return [];
  }
}

export function clearGuestRealEntries(): void {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return;
    const parsed = migrateState(JSON.parse(raw));
    parsed.entries = parsed.entries.filter((e) => e.isDemo);
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(stripInlineChatImages(parsed)));
  } catch {
    // Ignore storage errors
  }
}

export function saveState(state: AppStateData, uid?: string | null): { ok: boolean; quotaExceeded?: boolean } {
  const key = getStorageKeyForUser(uid);
  const compact = stripInlineChatImages(state);
  try {
    localStorage.setItem(key, JSON.stringify(compact));
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err.code === 22);
    // Emergency trim: drop archived chat sessions & keep last 20 AI messages so ledger entries still save
    if (isQuota) {
      try {
        const trimmed: AppStateData = {
          ...compact,
          chatSessions: compact.chatSessions.slice(0, 3),
          aiMessages: compact.aiMessages.slice(-20),
        };
        localStorage.setItem(key, JSON.stringify(trimmed));
        return { ok: true, quotaExceeded: true };
      } catch {
        return { ok: false, quotaExceeded: true };
      }
    }
    return { ok: false };
  }
}

export function mergeBackupData(current: AppStateData, incoming: AppStateData, mode: 'replace' | 'merge'): AppStateData {
  if (mode === 'replace') {
    return migrateState({ ...incoming, settings: { ...current.settings, ...incoming.settings } });
  }
  const entryMap = new Map<string, LedgerEntry>();
  for (const e of current.entries) entryMap.set(e.id, e);
  for (const e of incoming.entries) {
    const prev = entryMap.get(e.id);
    if (!prev || e.updatedAt >= prev.updatedAt) entryMap.set(e.id, e);
  }
  const recMap = new Map(current.recurring.map((r) => [r.id, r]));
  for (const r of incoming.recurring) recMap.set(r.id, r);
  const goalMap = new Map(current.goals.map((g) => [g.id, g]));
  for (const g of incoming.goals) goalMap.set(g.id, g);
  const budgetMap = new Map(current.budgets.map((b) => [b.category, b]));
  for (const b of incoming.budgets) budgetMap.set(b.category, b);

  return {
    ...current,
    entries: [...entryMap.values()].sort((a, b) => b.createdAt - a.createdAt),
    recurring: [...recMap.values()],
    goals: [...goalMap.values()],
    budgets: [...budgetMap.values()],
  };
}

// IndexedDB helper for offline receipt photos & voice blobs
function openBlobDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IDB_UNAVAILABLE'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveMediaBlob(key: string, dataUrl: string): Promise<void> {
  try {
    const db = await openBlobDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(dataUrl, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback gracefully
  }
}

export async function getMediaBlob(key: string): Promise<string | null> {
  try {
    const db = await openBlobDB();
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteMediaBlob(key: string): Promise<void> {
  try {
    const db = await openBlobDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}
