import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarCheck,
  Check,
  CheckCheck,
  Clock,
  Database,
  FileText,
  Home,
  Settings,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  ActivityLogCategory,
  AIAction,
  AIMessage,
  AppRoute,
  AppSettings,
  AppStateData,
  BookScope,
  CategoryBudget,
  ChatSession,
  DeletedEntryRecord,
  DraftEntry,
  EntrySource,
  LedgerEntry,
  QueueItem,
  QuickTemplate,
  RecurringItem,
  SavingsGoal,
  SettingsSection,
} from './types';
import { ActivityLogScreen } from './components/ActivityLogScreen';
import { AIScreen } from './components/AIScreen';
import { CaptureSheet, QueueScreen } from './components/CaptureQueueSheet';
import { CashTallyScreen } from './components/CashTallyScreen';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { EntryDraftInit, EntrySheet } from './components/EntrySheet';
import { useFirebase } from './components/FirebaseProvider';
import { HomeScreen } from './components/HomeScreen';
import { InstallAppPopup } from './components/InstallAppPopup';
import { InsightsScreen } from './components/InsightsScreen';
import { KhataBookScreen } from './components/KhataBookScreen';
import { MultiEntryReviewSheet } from './components/MultiEntryReviewSheet';
import { Onboarding } from './components/Onboarding';
import { PinLockOverlay } from './components/PinLock';
import { RecycleBinScreen } from './components/RecycleBinScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { HistoryScreen, MonthReportScreen, UdhariScreen } from './components/UdhariHistoryReports';
import { useOnlineStatus } from './hooks/usePWA';
import { appendActivity, createActivityItem } from './utils/activityLog';
import { getBooks } from './utils/books';
import { bsKey, bsToAd, getTodayBS, setActiveCurrency } from './utils/bsCalendar';
import {
  pullCloudSnapshot,
  subscribeToUserEntries,
  subscribeToUserMeta,
  syncAllToCloud,
} from './utils/firebase';
import { createHistoryStack, pushHistory, redoHistory, undoHistory } from './utils/history';
import { getStrings } from './utils/i18n';
import { parseCaptureWithAI, runKhataAssistant } from './utils/aiClient';
import { buildProviderChain } from './utils/aiProviders';
import { canProcessQueueWithAI, shouldAutoProcessQueueItem } from './utils/queueHelpers';
import {
  buildMonthReportSnapshot,
  buildSmartNotifications,
  computeNextQueueState,
  getCashInHand,
  getKnownCustomers,
  getUdhariSummaries,
  sanitizeEntry,
} from './utils/ledger';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { getDisplayShopName } from './utils/localizeText';
import {
  getCurrentHHMM,
  getNotificationPermission,
  getReminderLastFired,
  markReminderFired,
  requestNotificationPermission,
  sendPhoneNotification,
  shouldFireDailyReminderNow,
  type NotificationPermState,
} from './utils/notifications';
import {
  createDeletedQueueRecord,
  createDeletedRecord,
  createDiscardedDraftRecord,
  pruneExpiredDeleted,
} from './utils/recycleBin';
import { generatePinSalt, hashPin } from './utils/security';
import {
  clearGuestRealEntries,
  deleteMediaBlob,
  getGuestRealEntries,
  getMediaBlob,
  loadState,
  mergeBackupData,
  requestPersistentStorage,
  saveState,
} from './utils/storage';

interface ToastState {
  id: number;
  message: string;
  canUndo?: boolean;
  isDelete?: boolean;
  openCopyId?: string;
}

interface ReviewBatchState {
  drafts: DraftEntry[];
  source: EntrySource;
  reply?: string;
  receiptId?: string;
  aiMsgId?: string;
  queueItemId?: string;
}

type DeleteConfirmState =
  | { kind: 'entry'; entry: LedgerEntry; reason?: 'manual' | 'ai' }
  | { kind: 'permanent'; record: DeletedEntryRecord }
  | { kind: 'empty_bin' }
  | null;

function routeToHash(route: AppRoute, section: SettingsSection): string {
  if (route.name === 'settings') {
    return section && section !== 'root' ? `#settings/${section}` : '#settings';
  }
  if (route.name === 'home') return '#home';
  return `#${route.name}`;
}

function parseHashRoute(hash: string): { route: AppRoute; section: SettingsSection } | null {
  const clean = hash.replace(/^#/, '').trim();
  if (!clean) return null;
  if (clean.startsWith('settings')) {
    const [, sec] = clean.split('/');
    const validSecs: SettingsSection[] = [
      'root',
      'shop',
      'ai',
      'queue',
      'helpers',
      'reminders',
      'security',
      'backup',
      'help',
      'about',
    ];
    const section = validSecs.includes(sec as SettingsSection) ? (sec as SettingsSection) : 'root';
    return { route: { name: 'settings', section }, section };
  }
  const simpleRoutes: AppRoute['name'][] = [
    'home',
    'insights',
    'ai',
    'udhari',
    'history',
    'queue',
    'khata_book',
    'cash_tally',
    'month_report',
    'report_30',
    'recycle_bin',
    'activity_log',
  ];
  if (simpleRoutes.includes(clean as AppRoute['name'])) {
    return { route: { name: clean as AppRoute['name'] } as AppRoute, section: 'root' };
  }
  return null;
}

export default function App() {
  const isAutostart =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1';

  const [state, setState] = useState<AppStateData>(() => {
    const loaded = loadState(null);
    if (isAutostart) {
      loaded.settings.onboardingDone = true;
    }
    return loaded;
  });

  const [history, setHistory] = useState(() => createHistoryStack(40));
  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window !== 'undefined') {
      const parsed = parseHashRoute(window.location.hash);
      if (parsed) return parsed.route;
    }
    return { name: 'home' };
  });
  const [settingsSection, setSettingsSection] = useState<SettingsSection>(() => {
    if (typeof window !== 'undefined') {
      const parsed = parseHashRoute(window.location.hash);
      if (parsed) return parsed.section;
    }
    return 'root';
  });
  const [entryModal, setEntryModal] = useState<EntryDraftInit | null>(null);
  const [editingBatchIndex, setEditingBatchIndex] = useState<number | null>(null);
  const [reviewBatch, setReviewBatch] = useState<ReviewBatchState | null>(null);
  const [captureKind, setCaptureKind] = useState<'voice' | 'camera' | 'upload' | null>(null);
  const [activeQueueReviewId, setActiveQueueReviewId] = useState<string | null>(null);
  const [showNotifs, setShowNotifs] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState>(null);
  const [guestImportEntries, setGuestImportEntries] = useState<LedgerEntry[]>([]);
  const [notifPerm, setNotifPerm] = useState<NotificationPermState>(() => getNotificationPermission());
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [interruptedChat, setInterruptedChat] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem('dukaan_khata_inflight_chat');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { text?: string };
      localStorage.removeItem('dukaan_khata_inflight_chat');
      return parsed?.text ? String(parsed.text) : null;
    } catch {
      return null;
    }
  });
  const aiAbortRef = useRef<AbortController | null>(null);
  const [locked, setLocked] = useState(() => {
    const s = loadState(null).settings;
    return Boolean(s.pinEnabled && (s.pinHash || s.pinCode.length === 4));
  });
  const [confirmExit, setConfirmExit] = useState(false);

  const isOnline = useOnlineStatus();
  const { user, authReady, signIn, setSyncStatus, setLastSyncedAt } = useFirebase();
  const toastTimerRef = useRef<number | null>(null);
  const remoteIdsRef = useRef<Set<string>>(new Set());
  const explicitDeleteIdsRef = useRef<Set<string>>(new Set());
  const loadedUidRef = useRef<string>('__guest__');
  const pulledUidRef = useRef<string | null>(null);
  const quotaWarnedRef = useRef(false);
  const hiddenAtRef = useRef<number | null>(null);
  const reviewRequestIdRef = useRef(0);
  const routeRef = useRef<AppRoute>(route);
  routeRef.current = route;
  const stateRef = useRef<AppStateData>(state);
  stateRef.current = state;

  const s = getStrings(state.settings.language);
  const activeUid = user?.uid ?? null;

  // Keep active global currency symbol/code synced across formatters immediately & on changes
  setActiveCurrency(state.settings.currencyCode, state.settings.currencySymbol);
  useEffect(() => {
    setActiveCurrency(state.settings.currencyCode, state.settings.currencySymbol);
  }, [state.settings.currencyCode, state.settings.currencySymbol]);

  const appBooks = useMemo(
    () => getBooks(state.settings, state.settings.language),
    [state.settings]
  );
  const [activeBook, setActiveBook] = useState<BookScope>(() => {
    const initialBooks = getBooks(state.settings, state.settings.language);
    return initialBooks[0]?.id || 'shop';
  });
  const safeActiveBook = appBooks.some((b) => b.id === activeBook)
    ? activeBook
    : appBooks[0]?.id || 'shop';
  const activeBookRef = useRef<BookScope>(safeActiveBook);
  activeBookRef.current = safeActiveBook;

  // Ask browser for persistent storage once so offline data isn't easily evicted
  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  // Warn before closing tab if AI is actively reading audio/photo/chat
  useEffect(() => {
    const hasInFlightQueue = state.queue.some((q) => q.status === 'sending');
    if (!aiBusy && !hasInFlightQueue) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [aiBusy, state.queue]);

  // Automatic BS Month Rollover: snapshot completed prior months so old data never disappears
  useEffect(() => {
    if (!state.settings.onboardingDone) return;
    const todayBs = getTodayBS();
    const curKey = bsKey(todayBs.year, todayBs.month);
    const existingKeys = new Set((state.monthlyReports || []).map((r) => r.bsKey));
    const olderMonths = new Map<string, { year: number; month: number }>();

    for (const e of state.entries) {
      const k = bsKey(e.bsYear, e.bsMonth);
      if (e.bsYear < todayBs.year || (e.bsYear === todayBs.year && e.bsMonth < todayBs.month)) {
        if (!existingKeys.has(k) && !olderMonths.has(k)) {
          olderMonths.set(k, { year: e.bsYear, month: e.bsMonth });
        }
      }
    }

    if (olderMonths.size === 0 && state.lastRolloverBsKey === curKey) return;

    const newSnapshots = Array.from(olderMonths.values())
      .map(({ year, month }) => buildMonthReportSnapshot(state.entries, year, month))
      .sort((a, b) => b.bsKey.localeCompare(a.bsKey));

    if (newSnapshots.length === 0 && state.lastRolloverBsKey === curKey) return;

    setState((prev) => ({
      ...prev,
      lastRolloverBsKey: curKey,
      monthlyReports: [...newSnapshots, ...(prev.monthlyReports || [])]
        .filter((r, i, arr) => arr.findIndex((x) => x.bsKey === r.bsKey) === i)
        .sort((a, b) => b.bsKey.localeCompare(a.bsKey)),
    }));
  }, [state.entries, state.monthlyReports, state.lastRolloverBsKey, state.settings.onboardingDone]);

  // Reload isolated per-account local state whenever the signed-in Google account changes
  useEffect(() => {
    if (!authReady) return;
    const nextKey = activeUid ?? '__guest__';
    if (loadedUidRef.current === nextKey) return;
    loadedUidRef.current = nextKey;

    const guestReal = activeUid ? getGuestRealEntries() : [];
    const nextState = loadState(activeUid);
    if (isAutostart && !activeUid) {
      nextState.settings.onboardingDone = true;
    }
    if (activeUid) {
      nextState.settings.onboardingDone = true;
    }
    // Prune expired recycle bin entries and clean up their orphaned media blobs
    const existingBin = nextState.recycleBin || [];
    const prunedBin = pruneExpiredDeleted(existingBin);
    if (prunedBin.length < existingBin.length) {
      const kept = new Set(prunedBin.map((r) => r.id));
      for (const old of existingBin) {
        if (!kept.has(old.id) && old.entry.receiptId) {
          void deleteMediaBlob(old.entry.receiptId);
        }
      }
      nextState.recycleBin = prunedBin;
    }

    setState(nextState);
    setHistory(createHistoryStack(40));
    setEntryModal(null);
    setReviewBatch(null);
    setDeleteConfirm(null);
    setEditingBatchIndex(null);
    setActiveQueueReviewId(null);
    explicitDeleteIdsRef.current = new Set();
    remoteIdsRef.current = new Set();
    pulledUidRef.current = null;
    setGuestImportEntries(activeUid && guestReal.length > 0 ? guestReal : []);
    setLocked(Boolean(nextState.settings.pinEnabled && (nextState.settings.pinHash || nextState.settings.pinCode.length === 4)));
  }, [authReady, activeUid, isAutostart]);

  // Auto-migrate legacy plain-text PIN to salted SHA-256 hash
  useEffect(() => {
    const { pinEnabled, pinCode, pinHash } = state.settings;
    if (!pinEnabled || pinHash || !pinCode || pinCode.length !== 4) return;
    let cancelled = false;
    const salt = generatePinSalt();
    hashPin(pinCode, salt).then((hash) => {
      if (cancelled) return;
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, pinCode: '', pinHash: hash, pinSalt: salt },
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [state.settings.pinEnabled, state.settings.pinCode, state.settings.pinHash]);

  // Auto-relock PIN when returning after >= 2 minutes in background
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else {
        const prevHidden = hiddenAtRef.current;
        hiddenAtRef.current = null;
        const st = stateRef.current.settings;
        if (
          prevHidden &&
          Date.now() - prevHidden >= 120_000 &&
          st.pinEnabled &&
          (st.pinHash || st.pinCode.length === 4)
        ) {
          setLocked(true);
        }
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Persist locally on every update under the active account's isolated storage key
  useEffect(() => {
    const targetUid = loadedUidRef.current === '__guest__' ? null : loadedUidRef.current;
    const res = saveState(state, targetUid);
    if (!res.ok && res.quotaExceeded && !quotaWarnedRef.current) {
      quotaWarnedRef.current = true;
      setToast({ id: Date.now(), message: getStrings(state.settings.language).storageFullWarning });
    }
  }, [state]);

  // Initial pull & real-time listeners when signed in with Google
  useEffect(() => {
    if (!authReady || !user || !isOnline || loadedUidRef.current !== user.uid) return;
    let cancelled = false;
    let unsubEntries: (() => void) | undefined;
    let unsubMeta: (() => void) | undefined;

    if (pulledUidRef.current !== user.uid) {
      pulledUidRef.current = user.uid;
      setSyncStatus('syncing');

      pullCloudSnapshot(user.uid)
        .then(async (snap) => {
          if (cancelled) return;
          remoteIdsRef.current = new Set(snap.entries.map((e) => e.id));
          if (snap.entries.length > 0 || snap.meta) {
            setState((prev) => {
              const byId = new Map<string, LedgerEntry>();
              for (const e of snap.entries) byId.set(e.id, e);
              for (const local of prev.entries) {
                if (local.isDemo) continue;
                const remote = byId.get(local.id);
                if (!remote || (local.updatedAt || 0) >= (remote.updatedAt || 0)) {
                  byId.set(local.id, local);
                }
              }
              const mergedEntries = [...byId.values()].sort((a, b) => b.createdAt - a.createdAt);
              const nextBin =
                snap.meta?.recycleBin && snap.meta.recycleBin.length > 0
                  ? pruneExpiredDeleted([
                      ...snap.meta.recycleBin,
                      ...(prev.recycleBin || []).filter(
                        (l) => !snap.meta!.recycleBin!.some((r) => r.id === l.id)
                      ),
                    ])
                  : prev.recycleBin;
              return {
                ...prev,
                entries: mergedEntries,
                recycleBin: nextBin,
                budgets: snap.meta?.budgets?.length ? snap.meta.budgets : prev.budgets,
                goals: snap.meta?.goals?.length ? snap.meta.goals : prev.goals,
                recurring: snap.meta?.recurring?.length ? snap.meta.recurring : prev.recurring,
                templates: snap.meta?.templates?.length ? snap.meta.templates : prev.templates,
                settings: {
                  ...prev.settings,
                  openingBalance: snap.meta?.openingBalance ?? prev.settings.openingBalance,
                  shopName: snap.meta?.shopName || prev.settings.shopName,
                  ownerName: snap.meta?.ownerName || prev.settings.ownerName,
                  shopPhone: snap.meta?.shopPhone || prev.settings.shopPhone,
                  shopAddress: snap.meta?.shopAddress || prev.settings.shopAddress,
                },
              };
            });
          }
          const toDelete = [...explicitDeleteIdsRef.current];
          await syncAllToCloud(user.uid, stateRef.current, remoteIdsRef.current, toDelete);
          explicitDeleteIdsRef.current = new Set();
          remoteIdsRef.current = new Set(stateRef.current.entries.filter((e) => !e.isDemo).map((e) => e.id));
          if (!cancelled) {
            setSyncStatus('synced');
            setLastSyncedAt(Date.now());
          }
        })
        .catch(() => {
          if (!cancelled) setSyncStatus('error');
        });
    }

    // Live multi-device sync listeners (merge newer remote rows without clobbering newer local edits)
    unsubEntries = subscribeToUserEntries(
      user.uid,
      (remoteEntries) => {
        if (cancelled) return;
        remoteIdsRef.current = new Set(remoteEntries.map((e) => e.id));
        setState((prev) => {
          const byId = new Map<string, LedgerEntry>();
          let changed = false;
          for (const local of prev.entries) {
            byId.set(local.id, local);
          }
          for (const remote of remoteEntries) {
            if (explicitDeleteIdsRef.current.has(remote.id)) continue;
            const local = byId.get(remote.id);
            if (!local || (remote.updatedAt || 0) > (local.updatedAt || 0)) {
              byId.set(remote.id, remote);
              changed = true;
            }
          }
          if (!changed) return prev;
          return {
            ...prev,
            entries: [...byId.values()].sort((a, b) => b.createdAt - a.createdAt),
          };
        });
      },
      () => {
        if (!cancelled) setSyncStatus('error');
      }
    );

    unsubMeta = subscribeToUserMeta(user.uid, (meta) => {
      if (cancelled || !meta) return;
      setState((prev) => ({
        ...prev,
        budgets: meta.budgets?.length ? meta.budgets : prev.budgets,
        goals: meta.goals?.length ? meta.goals : prev.goals,
        recurring: meta.recurring?.length ? meta.recurring : prev.recurring,
        templates: meta.templates?.length ? meta.templates : prev.templates,
        settings: {
          ...prev.settings,
          openingBalance: meta.openingBalance ?? prev.settings.openingBalance,
          shopName: meta.shopName || prev.settings.shopName,
          ownerName: meta.ownerName || prev.settings.ownerName,
          shopPhone: meta.shopPhone || prev.settings.shopPhone,
          shopAddress: meta.shopAddress || prev.settings.shopAddress,
        },
      }));
    });

    return () => {
      cancelled = true;
      unsubEntries?.();
      unsubMeta?.();
    };
  }, [authReady, user, isOnline, setSyncStatus, setLastSyncedAt]);

  // Debounced background cloud sync (1.4s after mutations, signed-in & online only)
  useEffect(() => {
    if (!user || !isOnline || pulledUidRef.current !== user.uid) return;
    const timer = window.setTimeout(async () => {
      try {
        setSyncStatus('syncing');
        const toDelete = [...explicitDeleteIdsRef.current];
        await syncAllToCloud(user.uid, stateRef.current, remoteIdsRef.current, toDelete);
        explicitDeleteIdsRef.current = new Set();
        remoteIdsRef.current = new Set(stateRef.current.entries.filter((e) => !e.isDemo).map((e) => e.id));
        setSyncStatus('synced');
        setLastSyncedAt(Date.now());
      } catch {
        setSyncStatus('error');
      }
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [
    state.entries,
    state.recycleBin,
    state.budgets,
    state.goals,
    state.recurring,
    state.templates,
    state.settings.openingBalance,
    state.settings.shopName,
    state.settings.ownerName,
    user,
    isOnline,
    setSyncStatus,
    setLastSyncedAt,
  ]);

  const handleSyncCloudNow = useCallback(async (): Promise<boolean> => {
    if (!user || !isOnline) {
      setSyncStatus('error');
      return false;
    }
    setSyncStatus('syncing');
    try {
      const toDelete = [...explicitDeleteIdsRef.current];
      await syncAllToCloud(user.uid, stateRef.current, remoteIdsRef.current, toDelete);
      explicitDeleteIdsRef.current = new Set();
      remoteIdsRef.current = new Set(stateRef.current.entries.filter((e) => !e.isDemo).map((e) => e.id));
      setSyncStatus('synced');
      setLastSyncedAt(Date.now());
      return true;
    } catch {
      setSyncStatus('error');
      return false;
    }
  }, [user, isOnline, setSyncStatus, setLastSyncedAt]);

  // Theme & accessibility sync
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark =
        state.settings.theme === 'dark' ||
        (state.settings.theme === 'system' && Boolean(media?.matches));
      root.classList.toggle('dark', dark);
      root.lang = state.settings.language;
      root.dataset.largeText = state.settings.largeText ? 'true' : 'false';
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', dark ? '#0B0B0D' : '#FFFFFF');
    };
    apply();
    media?.addEventListener?.('change', apply);
    return () => media?.removeEventListener?.('change', apply);
  }, [state.settings.theme, state.settings.language, state.settings.largeText]);

  // Scheduled phone push notifications (daily / udhari / month-end)
  useEffect(() => {
    const checkReminders = () => {
      if (getNotificationPermission() !== 'granted') return;
      const curState = stateRef.current;
      const strings = getStrings(curState.settings.language);
      const todayBs = getTodayBS();
      const todayKey = bsToAd(todayBs);
      const nowHHMM = getCurrentHHMM();
      const rems = curState.settings.reminders;

      if (
        rems.dailyEnabled &&
        shouldFireDailyReminderNow(nowHHMM, rems.dailyTime, getReminderLastFired('daily'), todayKey)
      ) {
        const hasToday = curState.entries.some((e) => e.adDate === todayKey);
        if (!hasToday) {
          markReminderFired('daily', todayKey);
          void sendPhoneNotification({
            title: strings.dailyReminder,
            body: strings.testNotifBody,
            tag: 'dukaan-daily',
          });
        }
      }

      if (
        rems.udhariEnabled &&
        shouldFireDailyReminderNow(nowHHMM, rems.udhariTime, getReminderLastFired('udhari'), todayKey)
      ) {
        const owesMe = getUdhariSummaries(curState.entries, strings.unnamedCredit).filter(
          (u) => u.netOwedToMe > 0
        );
        if (owesMe.length > 0) {
          markReminderFired('udhari', todayKey);
          void sendPhoneNotification({
            title: strings.udhariReminder,
            body: strings.udhariTitle,
            tag: 'dukaan-udhari',
          });
        }
      }

      if (
        rems.monthEndEnabled &&
        todayBs.day >= 28 &&
        shouldFireDailyReminderNow(nowHHMM, rems.monthEndTime, getReminderLastFired('month_end'), todayKey)
      ) {
        markReminderFired('month_end', todayKey);
        void sendPhoneNotification({
          title: strings.monthEndReminder,
          body: strings.report30Ready,
          tag: 'dukaan-month-end',
        });
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const showToast = useCallback(
    (message: string, opts?: { canUndo?: boolean; isDelete?: boolean; openCopyId?: string }) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), message, ...opts });
      toastTimerRef.current = window.setTimeout(
        () => setToast(null),
        opts?.canUndo || opts?.openCopyId ? 4200 : 2400
      );
    },
    []
  );

  // Atomic multi-step Undo / Redo actions
  const recordSnapshot = useCallback((snapshotEntries: LedgerEntry[]) => {
    setHistory((prev) => pushHistory(prev, snapshotEntries));
  }, []);

  const handleUndo = useCallback(() => {
    const result = undoHistory(history, stateRef.current.entries);
    if (!result) return;
    setHistory(result.stack);
    const restoredIds = new Set(result.entries.map((e) => e.id));
    for (const id of restoredIds) explicitDeleteIdsRef.current.delete(id);
    setState((prev) => ({
      ...prev,
      entries: result.entries,
      // Deduplicate: if Undo restored an entry, remove it from Recycle Bin
      recycleBin: (prev.recycleBin || []).filter((r) => !restoredIds.has(r.entry.id)),
    }));
    showToast(s.undoneToast);
  }, [history, showToast, s.undoneToast]);

  const handleRedo = useCallback(() => {
    const result = redoHistory(history, stateRef.current.entries);
    if (!result) return;
    setHistory(result.stack);
    setState((prev) => ({ ...prev, entries: result.entries }));
    showToast(s.redoneToast);
  }, [history, showToast, s.redoneToast]);

  const currentIsDark =
    state.settings.theme === 'dark' ||
    (state.settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  // Auto-process offline voice/photo queue when online & AI ready (supports pause/resume + abort + all providers)
  const queueSyncingRef = useRef<Set<string>>(new Set());
  const queueAbortMapRef = useRef<Map<string, AbortController>>(new Map());
  const captureCloseRef = useRef<(() => void) | null>(null);
  const entryCloseRef = useRef<(() => boolean) | null>(null);
  const commitBatchRef = useRef<
    | ((
        drafts: DraftEntry[],
        source: EntrySource,
        opts?: { receiptId?: string; aiMsgId?: string; queueItemId?: string; openCopy?: boolean }
      ) => void)
    | null
  >(null);

  const processSingleQueueItem = useCallback(
    async (target: QueueItem) => {
      if (queueSyncingRef.current.has(target.id)) return;
      const current = stateRef.current;
      if (!canProcessQueueWithAI(current.settings.ai, isOnline)) return;

      const controller = new AbortController();
      queueSyncingRef.current.add(target.id);
      queueAbortMapRef.current.set(target.id, controller);

      setState((prev) => ({
        ...prev,
        queue: prev.queue.map((q) =>
          q.id === target.id ? { ...q, status: 'sending' as const, lastError: undefined } : q
        ),
      }));

      try {
        const mediaUrl = target.mediaPreview || (target.mediaKey ? await getMediaBlob(target.mediaKey) : null);
        const targetBooks = getBooks(current.settings, current.settings.language);
        const fallbackScope =
          target.scope && targetBooks.some((b) => b.id === target.scope)
            ? target.scope
            : targetBooks.some((b) => b.id === activeBookRef.current)
            ? activeBookRef.current
            : targetBooks[0]?.id || 'shop';
        const aiRes = await parseCaptureWithAI({
          kind: target.kind,
          dataUrl: mediaUrl || undefined,
          text: target.transcript || undefined,
          lang: current.settings.language,
          entryLang: current.settings.khataEntryLanguage || 'ne',
          aiSettings: current.settings.ai,
          currencyCode: current.settings.currencyCode,
          currencySymbol: current.settings.currencySymbol,
          availableBooks: targetBooks,
          defaultScope: fallbackScope,
          signal: controller.signal,
          timeoutMs: 35_000,
        });

        if (aiRes.aborted) {
          setState((prev) => ({
            ...prev,
            queue: prev.queue.map((q) => (q.id === target.id ? { ...q, status: 'waiting' as const } : q)),
          }));
          return;
        }

        if (aiRes.entries.length > 0) {
          const drafts: DraftEntry[] = aiRes.entries.map((d, idx) => ({
            ...d,
            draftId: d.draftId || `qd_${Date.now()}_${idx}`,
            scope: d.scope || fallbackScope,
            note: d.note || aiRes.transcript || target.transcript || target.label,
            receiptId: target.mediaKey || d.receiptId,
          }));
          const ai = current.settings.ai;
          const autoSave =
            ai.autoAccept ||
            (target.kind === 'voice' && ai.autoAcceptVoice) ||
            (target.kind === 'camera' && ai.autoAcceptCamera) ||
            (target.kind === 'upload' && ai.autoAcceptUpload);
          const allClear = drafts.every((d) => (d.amount || 0) > 0 && (d.confidence ?? 0.85) >= 0.7);
          if (autoSave && allClear && commitBatchRef.current) {
            commitBatchRef.current(drafts, target.kind, {
              receiptId: target.mediaKey,
              queueItemId: target.id,
              openCopy: false,
            });
          } else {
            setState((prev) => ({
              ...prev,
              queue: prev.queue.map((q) =>
                q.id === target.id
                  ? {
                      ...q,
                      status: 'waiting' as const,
                      lastError: undefined,
                      label: aiRes.reply || drafts[0]?.note || q.label,
                      transcript: aiRes.transcript || q.transcript,
                      savedDrafts: drafts,
                      reviewReply: aiRes.reply,
                    }
                  : q
              ),
            }));
          }
          return;
        }

        const errMsg = aiRes.timedOut
          ? s.aiTimedOutMsg
          : aiRes.failed
          ? aiRes.error || s.aiNoEntriesFound
          : s.aiNoEntriesFound;

        setState((prev) => ({
          ...prev,
          queue: prev.queue.map((q) =>
            q.id === target.id
              ? {
                  ...computeNextQueueState(q, true, errMsg),
                  transcript: aiRes.transcript || q.transcript,
                }
              : q
          ),
        }));
      } catch (err) {
        const msg = err instanceof Error ? err.message.slice(0, 120) : s.aiNoEntriesFound;
        setState((prev) => ({
          ...prev,
          queue: prev.queue.map((q) => (q.id === target.id ? computeNextQueueState(q, true, msg) : q)),
        }));
      } finally {
        queueAbortMapRef.current.delete(target.id);
        queueSyncingRef.current.delete(target.id);
      }
    },
    [isOnline, s.aiNoEntriesFound, s.aiTimedOutMsg]
  );

  const waitingQueueCount = state.queue.filter(
    (q) =>
      !q.savedDrafts?.length &&
      (q.status === 'waiting' || q.status === 'retrying') &&
      Boolean(q.mediaKey || q.mediaPreview || q.transcript?.trim())
  ).length;

  useEffect(() => {
    if (!isOnline || !state.settings.queue.autoSendOnline || state.settings.queue.paused) return;
    if (!canProcessQueueWithAI(state.settings.ai, isOnline)) return;

    let cancelled = false;
    const drainQueue = async () => {
      while (!cancelled) {
        const current = stateRef.current;
        if (!current.settings.queue.autoSendOnline || current.settings.queue.paused) break;
        const target = current.queue.find(
          (q) =>
            !queueSyncingRef.current.has(q.id) &&
            shouldAutoProcessQueueItem(q, {
              isOnline,
              autoSendOnline: current.settings.queue.autoSendOnline,
              paused: current.settings.queue.paused,
              now: Date.now(),
            })
        );
        if (!target) break;
        await processSingleQueueItem(target);
      }
    };

    void drainQueue();
    const id = window.setInterval(() => {
      void drainQueue();
    }, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [
    isOnline,
    waitingQueueCount,
    state.settings.queue.autoSendOnline,
    state.settings.queue.paused,
    state.settings.ai.enabled,
    state.settings.ai.provider,
    state.settings.ai.apiKey,
    state.settings.ai.model,
    state.settings.ai.photoModel,
    state.settings.ai.audioModel,
    state.settings.ai.backupEnabled,
    state.settings.ai.backupProvider,
    state.settings.ai.backupApiKey,
    state.settings.khataEntryLanguage,
    state.settings.language,
    processSingleQueueItem,
  ]);

  const navigate = useCallback((next: AppRoute) => {
    const nextSection: SettingsSection = next.name === 'settings' ? next.section || 'root' : 'root';
    setSettingsSection(nextSection);
    setRoute(next);
    if (typeof window !== 'undefined') {
      const nextHash = routeToHash(next, nextSection);
      if (window.location.hash !== nextHash) {
        window.history.pushState({ dkRoute: next.name, dkSection: nextSection }, '', nextHash);
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Push a history entry whenever an overlay opens so Android Back closes the modal instead of leaving the screen
  const prevOverlayCountRef = useRef(0);
  useEffect(() => {
    const count =
      (deleteConfirm ? 1 : 0) +
      (entryModal ? 1 : 0) +
      (reviewBatch ? 1 : 0) +
      (captureKind ? 1 : 0) +
      (showNotifs ? 1 : 0);
    if (count > prevOverlayCountRef.current && typeof window !== 'undefined') {
      window.history.pushState({ dkOverlay: count }, '', window.location.hash || '#home');
    }
    prevOverlayCountRef.current = count;
  }, [deleteConfirm, entryModal, reviewBatch, captureKind, showNotifs]);

  // Native Android / Browser Back button handler for overlays and routes
  useEffect(() => {
    const onPopState = () => {
      if (deleteConfirm) {
        setDeleteConfirm(null);
        return;
      }
      if (entryModal) {
        if (entryCloseRef.current) {
          const stayedOpen = entryCloseRef.current();
          if (stayedOpen) {
            window.history.pushState({ dkOverlay: 1 }, '', window.location.hash || '#home');
          }
        } else {
          setEntryModal(null);
          setEditingBatchIndex(null);
          setActiveQueueReviewId(null);
        }
        return;
      }
      if (reviewBatch) {
        saveReviewBatchToQueue(reviewBatch);
        setReviewBatch(null);
        return;
      }
      if (captureKind) {
        if (captureCloseRef.current) {
          captureCloseRef.current();
        } else {
          setCaptureKind(null);
        }
        return;
      }
      if (showNotifs) {
        setShowNotifs(false);
        return;
      }
      const parsed = parseHashRoute(window.location.hash);
      if (parsed) {
        setRoute(parsed.route);
        setSettingsSection(parsed.section);
      } else {
        setRoute({ name: 'home' });
        setSettingsSection('root');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  });

  // Escape key closes non-form overlay sheets cleanly (saving any live recording/draft first)
  useEffect(() => {
    if (!showNotifs && !captureKind) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showNotifs) setShowNotifs(false);
      else if (captureKind) {
        if (captureCloseRef.current) captureCloseRef.current();
        else setCaptureKind(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showNotifs, captureKind]);

  const logActivity = useCallback(
    (params: {
      category: ActivityLogCategory;
      action: string;
      title: string;
      detail?: string;
      amount?: number;
      source?: EntrySource | 'system';
    }) => {
      const item = createActivityItem(params);
      setState((prev) => ({
        ...prev,
        activityLog: appendActivity(prev.activityLog, item),
      }));
    },
    []
  );

  const updateSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => {
      const changedKeys = Object.keys(patch).filter((k) => k !== 'onboardingDone' && k !== 'dismissedNotifIds');
      const detail = changedKeys.join(', ');
      const now = Date.now();
      const latest = prev.activityLog[0];
      const isDuplicateBurst =
        changedKeys.length > 0 &&
        latest &&
        latest.action === 'settings_changed' &&
        latest.detail === detail &&
        now - latest.createdAt < 10_000;
      const nextLog =
        changedKeys.length === 0
          ? prev.activityLog
          : isDuplicateBurst
          ? [{ ...latest, createdAt: now }, ...prev.activityLog.slice(1)]
          : appendActivity(
              prev.activityLog,
              createActivityItem({
                category: 'settings',
                action: 'settings_changed',
                title: getStrings(patch.language || prev.settings.language).activitySettingsChanged,
                detail,
                source: 'system',
              })
            );
      return {
        ...prev,
        activityLog: nextLog,
        settings: { ...prev.settings, ...patch },
      };
    });
  };

  const upsertReviewBatchInQueue = useCallback(
    (batch: ReviewBatchState, silent = false): string => {
      const itemId = batch.queueItemId || `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      if (!batch.drafts || batch.drafts.length === 0) return itemId;
      const queueKind: 'voice' | 'camera' | 'upload' =
        batch.source === 'voice' || batch.source === 'camera' || batch.source === 'upload'
          ? batch.source
          : 'upload';
      const summaryLabel = (batch.reply || batch.drafts[0]?.note || s.reviewAndSave).slice(0, 80);
      setState((prev) => {
        const exists = prev.queue.some((q) => q.id === itemId);
        const updatedItem: QueueItem = {
          id: itemId,
          kind: queueKind,
          label: summaryLabel,
          status: 'waiting',
          attempts: 0,
          createdAt: Date.now(),
          mediaKey: batch.receiptId,
          savedDrafts: batch.drafts,
          reviewReply: batch.reply,
          aiMsgId: batch.aiMsgId,
        };
        return {
          ...prev,
          queue: exists
            ? prev.queue.map((q) => (q.id === itemId ? { ...q, ...updatedItem, createdAt: q.createdAt } : q))
            : [updatedItem, ...prev.queue],
        };
      });
      if (!silent) showToast(s.savedDraftInQueue);
      return itemId;
    },
    [showToast, s.reviewAndSave, s.savedDraftInQueue]
  );

  // Immediately persist any opened review batch to queue so pressing Back/refresh never loses drafts
  const openReviewBatch = useCallback(
    (batch: ReviewBatchState) => {
      const queueItemId = upsertReviewBatchInQueue(batch, true);
      setReviewBatch({ ...batch, queueItemId });
    },
    [upsertReviewBatchInQueue]
  );

  const saveReviewBatchToQueue = useCallback(
    (batch: ReviewBatchState) => {
      upsertReviewBatchInQueue(batch, false);
    },
    [upsertReviewBatchInQueue]
  );

  const commitBatchEntries = useCallback(
    (
      drafts: DraftEntry[],
      source: EntrySource,
      opts?: { receiptId?: string; aiMsgId?: string; queueItemId?: string; openCopy?: boolean }
    ) => {
      const todayBs = getTodayBS();
      const created: LedgerEntry[] = [];
      for (const d of drafts) {
        if (!d.amount || d.amount <= 0) continue;
        try {
          created.push(
            sanitizeEntry({
              type: d.type || 'expense',
              scope: d.scope || 'shop',
              amount: d.amount,
              costPrice: d.costPrice,
              quantity: d.quantity,
              note: d.note || s.categories[d.category || (d.type === 'income' ? 'sales' : 'stock')],
              category: d.category || (d.type === 'income' ? 'sales' : 'stock'),
              personName: d.personName,
              adDate: bsToAd(todayBs),
              bsYear: todayBs.year,
              bsMonth: todayBs.month,
              bsDay: todayBs.day,
              receiptId: opts?.receiptId || d.receiptId,
              source,
            })
          );
        } catch {
          // Skip invalid draft safely
        }
      }
      if (created.length === 0) return;

      recordSnapshot(stateRef.current.entries);
      const batchTotal = created.reduce((sum, e) => sum + e.amount, 0);
      setState((prev) => ({
        ...prev,
        entries: [...created, ...prev.entries],
        activityLog: appendActivity(
          prev.activityLog,
          createActivityItem({
            category: 'added',
            action: 'batch_saved',
            title: `${s.activityBatchSaved} (${created.length})`,
            detail: created[0]?.note,
            amount: batchTotal,
            source,
          })
        ),
        queue: opts?.queueItemId ? prev.queue.filter((q) => q.id !== opts.queueItemId) : prev.queue,
        aiMessages: opts?.aiMsgId
          ? prev.aiMessages.map((m) =>
              m.id === opts.aiMsgId ? { ...m, entriesStatus: 'saved' as const } : m
            )
          : prev.aiMessages,
      }));
      setReviewBatch(null);
      if (opts?.openCopy) {
        setRoute({ name: 'khata_book', highlightId: created[0].id });
      }
      showToast(
        created.length > 1 ? `${created.length} · ${s.entrySaved}` : s.entrySaved,
        { canUndo: true, openCopyId: created[0].id }
      );
    },
    [recordSnapshot, showToast, s.categories, s.entrySaved]
  );
  commitBatchRef.current = commitBatchEntries;

  const handleSaveEntry = (
    data: Omit<LedgerEntry, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    // Round-trip: editing one item inside a multi-entry review batch
    if (editingBatchIndex !== null && reviewBatch) {
      const updatedDrafts = reviewBatch.drafts.map((d, idx) =>
        idx === editingBatchIndex
          ? {
              ...d,
              type: data.type,
              scope: data.scope,
              amount: data.amount,
              costPrice: data.costPrice,
              quantity: data.quantity,
              note: data.note,
              category: data.category,
              personName: data.personName,
              receiptId: data.receiptId || d.receiptId,
            }
          : d
      );
      const nextBatch = { ...reviewBatch, drafts: updatedDrafts };
      setReviewBatch(nextBatch);
      upsertReviewBatchInQueue(nextBatch, true);
      setEditingBatchIndex(null);
      setEntryModal(null);
      return;
    }

    try {
      const clean = sanitizeEntry({
        ...data,
        id: existingId,
      });
      recordSnapshot(stateRef.current.entries);
      setState((prev) => {
        const exists = existingId && prev.entries.some((e) => e.id === existingId);
        const entries = exists
          ? prev.entries.map((e) => (e.id === existingId ? { ...clean, createdAt: e.createdAt } : e))
          : [clean, ...prev.entries];
        const queue = activeQueueReviewId
          ? prev.queue.filter((q) => q.id !== activeQueueReviewId)
          : prev.queue;
        return {
          ...prev,
          entries,
          queue,
          activityLog: appendActivity(
            prev.activityLog,
            createActivityItem({
              category: exists ? 'edited' : 'added',
              action: exists ? 'entry_edited' : 'entry_added',
              title: exists ? s.activityEditedEntry : s.activityAddedEntry,
              detail: clean.personName ? `${clean.personName} · ${clean.note}` : clean.note,
              amount: clean.amount,
              source: clean.source,
            })
          ),
        };
      });
      const isCaptured =
        !existingId && (clean.source === 'voice' || clean.source === 'camera' || clean.source === 'upload');
      setActiveQueueReviewId(null);
      setEntryModal(null);
      if (isCaptured) {
        setRoute({ name: 'khata_book', highlightId: clean.id });
        showToast(s.entrySaved, { canUndo: true });
      } else {
        showToast(existingId ? s.entryUpdated : s.entrySaved, { canUndo: true, openCopyId: clean.id });
      }
    } catch {
      showToast(s.invalidAmount);
    }
  };

  const requestDeleteEntry = useCallback((entry: LedgerEntry, reason: 'manual' | 'ai' = 'manual') => {
    setDeleteConfirm({ kind: 'entry', entry, reason });
  }, []);

  const executeSoftDelete = useCallback(
    (entry: LedgerEntry, reason: 'manual' | 'ai' = 'manual') => {
      recordSnapshot(stateRef.current.entries);
      explicitDeleteIdsRef.current.add(entry.id);
      const record = createDeletedRecord(entry, reason);
      setState((prev) => ({
        ...prev,
        entries: prev.entries.filter((e) => e.id !== entry.id),
        recycleBin: pruneExpiredDeleted([record, ...(prev.recycleBin || [])]),
        activityLog: appendActivity(
          prev.activityLog,
          createActivityItem({
            category: 'deleted',
            action: 'entry_deleted',
            title: s.activityDeletedEntry,
            detail: entry.personName ? `${entry.personName} · ${entry.note}` : entry.note,
            amount: entry.amount,
            source: reason === 'ai' ? 'ai' : entry.source,
          })
        ),
      }));
      setEntryModal(null);
      setDeleteConfirm(null);
      showToast(s.movedToRecycleBin, { canUndo: true, isDelete: true });
    },
    [recordSnapshot, showToast, s.movedToRecycleBin, s.activityDeletedEntry]
  );

  const handleRestoreFromBin = useCallback(
    (recordId: string) => {
      const target = (stateRef.current.recycleBin || []).find((r) => r.id === recordId);
      if (!target) return;
      if (target.queueSnapshot) {
        setState((prev) => ({
          ...prev,
          queue: [
            { ...target.queueSnapshot!, status: 'waiting' },
            ...prev.queue.filter((q) => q.id !== target.queueSnapshot!.id),
          ],
          recycleBin: (prev.recycleBin || []).filter((r) => r.id !== recordId),
          activityLog: appendActivity(
            prev.activityLog,
            createActivityItem({
              category: 'added',
              action: 'queue_restored',
              title: s.activityRestoredEntry,
              detail: target.queueSnapshot!.label,
              source: target.queueSnapshot!.kind,
            })
          ),
        }));
        showToast(s.entryRestored);
        return;
      }
      if (target.entry.amount <= 0) {
        // Safety fallback: never add a 0-amount ghost row to ledger
        setState((prev) => ({
          ...prev,
          recycleBin: (prev.recycleBin || []).filter((r) => r.id !== recordId),
        }));
        setEntryModal({
          defaultType: target.entry.type === 'income' ? 'income' : 'expense',
        });
        return;
      }
      recordSnapshot(stateRef.current.entries);
      explicitDeleteIdsRef.current.delete(target.entry.id);
      setState((prev) => {
        const exists = prev.entries.some((e) => e.id === target.entry.id);
        return {
          ...prev,
          entries: exists ? prev.entries : [{ ...target.entry, updatedAt: Date.now() }, ...prev.entries],
          recycleBin: (prev.recycleBin || []).filter((r) => r.id !== recordId),
          activityLog: appendActivity(
            prev.activityLog,
            createActivityItem({
              category: 'added',
              action: 'entry_restored',
              title: s.activityRestoredEntry,
              detail: target.entry.note,
              amount: target.entry.amount,
              source: 'system',
            })
          ),
        };
      });
      showToast(s.entryRestored, { canUndo: true });
    },
    [recordSnapshot, showToast, s.entryRestored, s.activityRestoredEntry]
  );

  const executePermanentDelete = useCallback(
    (record: DeletedEntryRecord) => {
      explicitDeleteIdsRef.current.add(record.entry.id);
      if (record.entry.receiptId) {
        void deleteMediaBlob(record.entry.receiptId);
      }
      setState((prev) => ({
        ...prev,
        recycleBin: (prev.recycleBin || []).filter((r) => r.id !== record.id),
        activityLog: appendActivity(
          prev.activityLog,
          createActivityItem({
            category: 'deleted',
            action: 'entry_perm_deleted',
            title: s.activityPermDeletedEntry,
            detail: record.entry.note,
            amount: record.entry.amount,
            source: 'system',
          })
        ),
      }));
      setDeleteConfirm(null);
      showToast(s.permanentDeletedToast, { isDelete: true });
    },
    [showToast, s.permanentDeletedToast, s.activityPermDeletedEntry]
  );

  const executeEmptyBin = useCallback(() => {
    const items = stateRef.current.recycleBin || [];
    for (const r of items) {
      explicitDeleteIdsRef.current.add(r.entry.id);
      if (r.entry.receiptId) {
        void deleteMediaBlob(r.entry.receiptId);
      }
    }
    setState((prev) => ({
      ...prev,
      recycleBin: [],
      activityLog: appendActivity(
        prev.activityLog,
        createActivityItem({
          category: 'deleted',
          action: 'bin_emptied',
          title: `${s.activityEmptiedBin} (${items.length})`,
          source: 'system',
        })
      ),
    }));
    setDeleteConfirm(null);
    showToast(s.permanentDeletedToast, { isDelete: true });
  }, [showToast, s.permanentDeletedToast, s.activityEmptiedBin]);

  const handleNewChat = useCallback(() => {
    setState((prev) => {
      const nextSessions = [...(prev.chatSessions || [])];
      if (prev.aiMessages.length > 0) {
        const firstUser = prev.aiMessages.find((m) => m.role === 'user');
        const title = (firstUser?.text || prev.aiMessages[0]?.text || s.aiTitle).trim().slice(0, 48);
        const existingIdx = prev.activeChatSessionId
          ? nextSessions.findIndex((c) => c.id === prev.activeChatSessionId)
          : -1;
        if (existingIdx >= 0) {
          nextSessions[existingIdx] = {
            ...nextSessions[existingIdx],
            title: title || s.aiTitle,
            messages: prev.aiMessages,
            updatedAt: Date.now(),
          };
        } else {
          const archived: ChatSession = {
            id: `chat_${Date.now()}`,
            title: title || s.aiTitle,
            messages: prev.aiMessages,
            updatedAt: Date.now(),
          };
          nextSessions.unshift(archived);
        }
      }
      return {
        ...prev,
        aiMessages: [],
        activeChatSessionId: undefined,
        chatSessions: nextSessions.slice(0, 12),
      };
    });
    showToast(s.newChatStarted);
  }, [showToast, s.aiTitle, s.newChatStarted]);

  const handleSelectChatSession = useCallback(
    (session: ChatSession) => {
      setState((prev) => {
        const others = (prev.chatSessions || []).filter((c) => c.id !== session.id);
        if (prev.aiMessages.length > 0 && prev.activeChatSessionId !== session.id) {
          const firstUser = prev.aiMessages.find((m) => m.role === 'user');
          const currentTitle = (firstUser?.text || prev.aiMessages[0]?.text || s.aiTitle).trim().slice(0, 48);
          const idx = prev.activeChatSessionId
            ? others.findIndex((c) => c.id === prev.activeChatSessionId)
            : -1;
          if (idx >= 0) {
            others[idx] = { ...others[idx], title: currentTitle || s.aiTitle, messages: prev.aiMessages, updatedAt: Date.now() };
          } else {
            others.unshift({
              id: prev.activeChatSessionId || `chat_${Date.now()}`,
              title: currentTitle || s.aiTitle,
              messages: prev.aiMessages,
              updatedAt: Date.now(),
            });
          }
        }
        return {
          ...prev,
          aiMessages: session.messages,
          activeChatSessionId: session.id,
          chatSessions: [session, ...others].slice(0, 12),
        };
      });
    },
    [s.aiTitle]
  );

  const handleDeleteChatSession = useCallback((sessionId: string) => {
    setState((prev) => {
      const target = (prev.chatSessions || []).find((c) => c.id === sessionId);
      const isCurrentActive =
        prev.activeChatSessionId === sessionId ||
        Boolean(
          target &&
            prev.aiMessages.length > 0 &&
            target.messages.length === prev.aiMessages.length &&
            target.messages[0]?.id === prev.aiMessages[0]?.id
        );
      return {
        ...prev,
        chatSessions: (prev.chatSessions || []).filter((c) => c.id !== sessionId),
        aiMessages: isCurrentActive ? [] : prev.aiMessages,
        activeChatSessionId: isCurrentActive ? undefined : prev.activeChatSessionId,
      };
    });
  }, []);

  const handleClearCurrentChat = useCallback(() => {
    setState((prev) => ({
      ...prev,
      chatSessions: prev.activeChatSessionId
        ? (prev.chatSessions || []).filter((c) => c.id !== prev.activeChatSessionId)
        : prev.chatSessions || [],
      aiMessages: [],
      activeChatSessionId: undefined,
    }));
  }, []);

  const handleDuplicateEntry = (entry: LedgerEntry) => {
    const todayBs = getTodayBS();
    const copy = sanitizeEntry({
      ...entry,
      id: undefined,
      adDate: bsToAd(todayBs),
      bsYear: todayBs.year,
      bsMonth: todayBs.month,
      bsDay: todayBs.day,
      isDemo: false,
      createdAt: Date.now(),
    });
    recordSnapshot(stateRef.current.entries);
    setState((prev) => ({ ...prev, entries: [copy, ...prev.entries] }));
    setEntryModal(null);
    showToast(s.entrySaved, { canUndo: true });
  };

  const handleRecordRepayment = useCallback(
    (personName: string, amount: number, isReceiving: boolean) => {
      const todayBs = getTodayBS();
      const entry = sanitizeEntry({
        type: isReceiving ? 'udhari_repaid_in' : 'udhari_repaid_out',
        scope: 'shop',
        amount,
        note: isReceiving ? s.udhariRepaidIn : s.udhariRepaidOut,
        category: isReceiving ? 'sales' : 'stock',
        personName,
        adDate: bsToAd(todayBs),
        bsYear: todayBs.year,
        bsMonth: todayBs.month,
        bsDay: todayBs.day,
        source: 'manual',
      });
      recordSnapshot(stateRef.current.entries);
      setState((prev) => ({ ...prev, entries: [entry, ...prev.entries] }));
      showToast(s.entrySaved, { canUndo: true });
    },
    [recordSnapshot, showToast, s.entrySaved, s.udhariRepaidIn, s.udhariRepaidOut]
  );

  const handlePostDueRecurring = (): number => {
    const todayBs = getTodayBS();
    const key = bsKey(todayBs.year, todayBs.month);
    const created: LedgerEntry[] = [];
    const nextRec = state.recurring.map((r) => {
      if (r.active && r.lastPostedBsKey !== key && r.dayOfMonth <= todayBs.day) {
        created.push(
          sanitizeEntry({
            type: 'expense',
            scope: r.scope,
            amount: r.amount,
            note: r.title,
            category: r.category,
            adDate: bsToAd(todayBs),
            bsYear: todayBs.year,
            bsMonth: todayBs.month,
            bsDay: todayBs.day,
            source: 'recurring',
          })
        );
        return { ...r, lastPostedBsKey: key };
      }
      return r;
    });
    if (created.length > 0) {
      recordSnapshot(stateRef.current.entries);
      setState((prev) => ({
        ...prev,
        entries: [...created, ...prev.entries],
        recurring: nextRec,
      }));
    }
    return created.length;
  };

  // Full-app AI action dispatcher
  const handleAIAction = useCallback(
    (action: AIAction) => {
      if (action.kind !== 'none') {
        logActivity({
          category: 'ai',
          action: `ai_${action.kind}`,
          title: s.activityAiAction,
          detail: action.kind,
          source: 'ai',
        });
      }
      switch (action.kind) {
        case 'undo':
          handleUndo();
          break;
        case 'redo':
          handleRedo();
          break;
        case 'new_chat':
          handleNewChat();
          break;
        case 'clear_chat':
          handleClearCurrentChat();
          break;
        case 'empty_recycle_bin':
          if ((stateRef.current.recycleBin || []).length > 0) {
            setDeleteConfirm({ kind: 'empty_bin' });
          }
          break;
        case 'open_add_entry':
          setEntryModal({ defaultType: action.defaultEntryType || 'income' });
          break;
        case 'open_capture':
          if (action.captureKind) setCaptureKind(action.captureKind);
          break;
        case 'set_theme':
          if (action.theme) {
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, theme: action.theme! },
            }));
            showToast(s.themeSwitchedToast);
          }
          break;
        case 'set_language':
          if (action.language) {
            const nextStrings = getStrings(action.language);
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, language: action.language! },
            }));
            showToast(nextStrings.langSwitchedToast);
          }
          break;
        case 'set_khata_language':
          if (action.language) {
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, khataEntryLanguage: action.language! },
            }));
            showToast(s.khataEntryLangSwitchedToast);
          }
          break;
        case 'set_large_text':
          setState((prev) => ({
            ...prev,
            settings: { ...prev.settings, largeText: Boolean(action.enabled) },
          }));
          break;
        case 'set_ai_auto_accept': {
          const val = Boolean(action.enabled);
          const src = action.autoAcceptSource || 'all';
          setState((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              ai: {
                ...prev.settings.ai,
                ...(src === 'all'
                  ? { autoAccept: val, autoAcceptVoice: val, autoAcceptCamera: val, autoAcceptUpload: val }
                  : src === 'voice'
                  ? { autoAcceptVoice: val }
                  : src === 'camera'
                  ? { autoAcceptCamera: val }
                  : { autoAcceptUpload: val }),
              },
            },
          }));
          showToast(s.aiAutoAccept);
          break;
        }
        case 'set_shop_details':
          setState((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              ...(action.shopName ? { shopName: action.shopName } : {}),
              ...(action.ownerName ? { ownerName: action.ownerName } : {}),
              ...(action.shopPhone ? { shopPhone: action.shopPhone } : {}),
              ...(action.shopAddress ? { shopAddress: action.shopAddress } : {}),
            },
          }));
          showToast(s.shopUpdatedToast);
          break;
        case 'set_opening_balance':
          if (typeof action.amount === 'number' && action.amount >= 0) {
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, openingBalance: Math.round(action.amount!) },
            }));
            showToast(s.openingBalanceUpdatedToast);
          }
          break;
        case 'set_daily_reminder':
          setState((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              reminders: {
                ...prev.settings.reminders,
                ...(action.enabled !== undefined ? { dailyEnabled: action.enabled } : {}),
                ...(action.timeHHMM ? { dailyTime: action.timeHHMM } : {}),
              },
            },
          }));
          showToast(s.reminderUpdatedToast);
          break;
        case 'set_budget':
          if (action.budgetCategory && action.amount && action.amount > 0) {
            const limit = Math.round(action.amount);
            setState((prev) => {
              const exists = prev.budgets.some((b) => b.category === action.budgetCategory);
              return {
                ...prev,
                budgets: exists
                  ? prev.budgets.map((b) => (b.category === action.budgetCategory ? { ...b, limit } : b))
                  : [...prev.budgets, { category: action.budgetCategory!, limit }],
              };
            });
            showToast(s.budgetUpdatedToast);
          }
          break;
        case 'add_goal':
          if (action.title && action.targetAmount && action.targetAmount > 0) {
            const todayBs = getTodayBS();
            setState((prev) => ({
              ...prev,
              goals: [
                ...prev.goals,
                {
                  id: `g_${Date.now()}`,
                  title: action.title!,
                  target: Math.round(action.targetAmount!),
                  saved: 0,
                  targetBsKey: bsKey(todayBs.year, Math.min(12, todayBs.month + 3)),
                },
              ],
            }));
            showToast(s.goalAddedToast);
          }
          break;
        case 'delete_goal': {
          const idOrTitle = (action.targetEntryId || action.title || '').toLowerCase().trim();
          if (idOrTitle) {
            setState((prev) => ({
              ...prev,
              goals: prev.goals.filter(
                (g) => g.id.toLowerCase() !== idOrTitle && !g.title.toLowerCase().includes(idOrTitle)
              ),
            }));
            showToast(s.entryUpdated);
          }
          break;
        }
        case 'add_recurring':
          if (action.title && action.amount && action.amount > 0) {
            setState((prev) => ({
              ...prev,
              recurring: [
                ...prev.recurring,
                {
                  id: `r_${Date.now()}`,
                  title: action.title!,
                  amount: Math.round(action.amount!),
                  category: action.budgetCategory || 'rent',
                  scope: action.scope || 'shop',
                  dayOfMonth: action.dayOfMonth || 1,
                  active: true,
                },
              ],
            }));
            showToast(s.recurringAddedToast);
          }
          break;
        case 'toggle_recurring': {
          const key = (action.targetEntryId || action.title || '').toLowerCase().trim();
          if (key) {
            setState((prev) => ({
              ...prev,
              recurring: prev.recurring.map((r) =>
                r.id.toLowerCase() === key || r.title.toLowerCase().includes(key)
                  ? { ...r, active: action.enabled !== undefined ? action.enabled : !r.active }
                  : r
              ),
            }));
            showToast(s.entryUpdated);
          }
          break;
        }
        case 'delete_recurring': {
          const key = (action.targetEntryId || action.title || '').toLowerCase().trim();
          if (key) {
            setState((prev) => ({
              ...prev,
              recurring: prev.recurring.filter(
                (r) => r.id.toLowerCase() !== key && !r.title.toLowerCase().includes(key)
              ),
            }));
            showToast(s.entryUpdated);
          }
          break;
        }
        case 'post_due_recurring': {
          const todayBs = getTodayBS();
          const mKey = bsKey(todayBs.year, todayBs.month);
          const created: LedgerEntry[] = [];
          const nextRec = stateRef.current.recurring.map((r) => {
            if (r.active && r.lastPostedBsKey !== mKey && r.dayOfMonth <= todayBs.day) {
              created.push(
                sanitizeEntry({
                  type: 'expense',
                  scope: r.scope,
                  amount: r.amount,
                  note: r.title,
                  category: r.category,
                  adDate: bsToAd(todayBs),
                  bsYear: todayBs.year,
                  bsMonth: todayBs.month,
                  bsDay: todayBs.day,
                  source: 'recurring',
                })
              );
              return { ...r, lastPostedBsKey: mKey };
            }
            return r;
          });
          if (created.length > 0) {
            recordSnapshot(stateRef.current.entries);
            setState((prev) => ({
              ...prev,
              entries: [...created, ...prev.entries],
              recurring: nextRec,
            }));
            showToast(`${created.length} ${s.entrySaved}`, { canUndo: true });
          }
          break;
        }
        case 'add_template':
          if (action.title && action.amount && action.amount > 0) {
            const type = action.defaultEntryType || 'income';
            setState((prev) => ({
              ...prev,
              templates: [
                ...prev.templates,
                {
                  id: `tpl_${Date.now()}`,
                  label: action.title!,
                  type,
                  scope: action.scope || 'shop',
                  category: type === 'expense' ? 'stock' : 'sales',
                  amount: Math.round(action.amount!),
                },
              ],
            }));
            showToast(s.entrySaved);
          }
          break;
        case 'delete_template': {
          const key = (action.targetEntryId || action.title || '').toLowerCase().trim();
          if (key) {
            setState((prev) => ({
              ...prev,
              templates: prev.templates.filter(
                (t) => t.id.toLowerCase() !== key && !t.label.toLowerCase().includes(key)
              ),
            }));
            showToast(s.entryUpdated);
          }
          break;
        }
        case 'close_day': {
          const todayBs = getTodayBS();
          const cashNow = getCashInHand(stateRef.current.entries, stateRef.current.settings.openingBalance);
          setState((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              lastClosedBsDate: bsToAd(todayBs),
              lastClosedTotal: cashNow,
            },
          }));
          logActivity({
            category: 'settings',
            action: 'day_closed',
            title: s.activityDayClosed,
            amount: cashNow,
            source: 'ai',
          });
          showToast(s.dayClosedToast);
          break;
        }
        case 'remove_demo':
          recordSnapshot(stateRef.current.entries);
          setState((prev) => ({
            ...prev,
            entries: prev.entries.filter((e) => !e.isDemo),
          }));
          showToast(s.demoRemoved);
          break;
        case 'restore_entry': {
          const bin = stateRef.current.recycleBin || [];
          const rec = action.targetEntryId
            ? bin.find((r) => r.id === action.targetEntryId || r.entry.id === action.targetEntryId)
            : bin[0];
          if (rec) {
            handleRestoreFromBin(rec.id);
          }
          break;
        }
        case 'navigate':
          if (action.targetRoute) {
            if (action.targetRoute === 'settings') {
              navigate({ name: 'settings', section: action.settingsSection || 'root' });
            } else if (action.targetRoute === 'insights') {
              navigate({ name: 'insights', tab: action.insightsTab || 'overall' });
            } else {
              navigate({ name: action.targetRoute } as AppRoute);
            }
          }
          break;
        case 'delete_entry':
          if (action.targetEntryId) {
            const target = stateRef.current.entries.find((e) => e.id === action.targetEntryId);
            if (target) {
              requestDeleteEntry(target, 'ai');
            }
          }
          break;
        case 'edit_entry':
          if (action.targetEntryId && action.patch) {
            const target = stateRef.current.entries.find((e) => e.id === action.targetEntryId);
            if (target) {
              const updated = { ...target, ...action.patch, updatedAt: Date.now() };
              recordSnapshot(stateRef.current.entries);
              setState((prev) => ({
                ...prev,
                entries: prev.entries.map((e) => (e.id === target.id ? updated : e)),
              }));
              logActivity({
                category: 'edited',
                action: 'entry_edited',
                title: s.activityEditedEntry,
                detail: updated.note || updated.personName || s.categories[updated.category],
                amount: updated.amount,
                source: 'ai',
              });
              showToast(s.entryUpdated, { canUndo: true });
            }
          }
          break;
        case 'record_repayment':
          if (action.personName && action.amount && action.amount > 0) {
            handleRecordRepayment(action.personName, action.amount, action.isReceiving !== false);
          }
          break;
        default:
          break;
      }
    },
    [
      handleUndo,
      handleRedo,
      handleNewChat,
      handleClearCurrentChat,
      handleRestoreFromBin,
      logActivity,
      navigate,
      requestDeleteEntry,
      recordSnapshot,
      showToast,
      s.entrySaved,
      s.activityAiAction,
      s.activityDayClosed,
      s.activityEditedEntry,
      s.categories,
      s.aiAutoAccept,
      s.budgetUpdatedToast,
      s.dayClosedToast,
      s.demoRemoved,
      s.entryUpdated,
      s.goalAddedToast,
      s.khataEntryLangSwitchedToast,
      s.openingBalanceUpdatedToast,
      s.recurringAddedToast,
      s.reminderUpdatedToast,
      s.shopUpdatedToast,
      s.themeSwitchedToast,
      handleRecordRepayment,
    ]
  );

  const liveNotifications = useMemo(
    () => buildSmartNotifications(state, state.settings.language),
    [state]
  );

  // First launch onboarding (shows Google Sign-In vs Offline Guest choice)
  if (!state.settings.onboardingDone) {
    return (
      <Onboarding
        initialLang={state.settings.language}
        onSelectLang={(nextLang) => updateSettings({ language: nextLang })}
        onComplete={(patch) => {
          updateSettings({ ...(patch || {}), onboardingDone: true });
        }}
      />
    );
  }

  // PIN Lock overlay (salted SHA-256 + brute-force cooldown + Google reset)
  if (locked && state.settings.pinEnabled && (state.settings.pinHash || state.settings.pinCode.length === 4)) {
    return (
      <PinLockOverlay
        expectedPin={state.settings.pinCode}
        pinHash={state.settings.pinHash}
        pinSalt={state.settings.pinSalt}
        lang={state.settings.language}
        onUnlock={() => setLocked(false)}
        onForgotPinGoogle={
          user
            ? async () => {
                const ok = Boolean(await signIn());
                if (ok) {
                  updateSettings({ pinEnabled: false, pinCode: '', pinHash: undefined, pinSalt: undefined });
                  setLocked(false);
                  showToast(s.pinResetDone);
                }
                return ok;
              }
            : undefined
        }
      />
    );
  }

  const cashBalance = getCashInHand(state.entries, state.settings.openingBalance);
  const knownCustomers = getKnownCustomers(state.entries);
  const lastEntry = [...state.entries].sort((a, b) => b.createdAt - a.createdAt)[0];
  const unreadCount = liveNotifications.filter((n) => !readNotifIds.includes(n.id)).length;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const activeNavTab =
    route.name === 'home' ||
    route.name === 'history' ||
    route.name === 'udhari' ||
    route.name === 'queue' ||
    route.name === 'khata_book' ||
    route.name === 'cash_tally' ||
    route.name === 'recycle_bin' ||
    route.name === 'activity_log'
      ? 'home'
      : route.name === 'insights' || route.name === 'month_report' || route.name === 'report_30'
      ? 'insights'
      : route.name === 'ai'
      ? 'ai'
      : 'settings';

  const navItems: { id: 'home' | 'insights' | 'ai' | 'settings'; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: s.appName, icon: <Home className="w-[22px] h-[22px]" strokeWidth={2} /> },
    { id: 'insights', label: s.insightsTitle, icon: <BarChart3 className="w-[22px] h-[22px]" strokeWidth={2} /> },
    { id: 'ai', label: s.aiTitle, icon: <Sparkles className="w-[22px] h-[22px]" strokeWidth={2} /> },
    { id: 'settings', label: s.settingsTitle, icon: <Settings className="w-[22px] h-[22px]" strokeWidth={2} /> },
  ];

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Optional Guest-to-Google Import Banner (never mixes accounts silently!) */}
      {user && guestImportEntries.length > 0 && (
        <div className="fixed top-3 left-0 right-0 mx-auto z-[65] w-[calc(100vw-24px)] max-w-[420px] rounded-2xl bg-[var(--bg-surface)] border border-[var(--accent-green)]/40 shadow-[0_14px_34px_rgba(16,24,20,0.18)] p-3.5 flex items-center justify-between gap-3 no-print">
          <div className="min-w-0">
            <p className="text-[13.5px] font-bold text-[var(--text-primary)] truncate">{s.importGuestTitle}</p>
            <p className="text-[12px] text-[var(--text-secondary)] leading-snug">
              {s.importGuestHint.replace('{n}', String(guestImportEntries.length))}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                recordSnapshot(stateRef.current.entries);
                const now = Date.now();
                const imported = guestImportEntries.map((e) => ({ ...e, updatedAt: now }));
                setState((prev) => {
                  const ids = new Set(prev.entries.map((e) => e.id));
                  const additions = imported.filter((e) => !ids.has(e.id));
                  return { ...prev, entries: [...additions, ...prev.entries] };
                });
                clearGuestRealEntries();
                setGuestImportEntries([]);
                showToast(s.entrySaved, { canUndo: true });
              }}
              className="min-h-[34px] px-3 rounded-lg bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[12px] font-semibold whitespace-nowrap"
            >
              {s.importGuestBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                clearGuestRealEntries();
                setGuestImportEntries([]);
              }}
              className="min-h-[34px] px-2.5 rounded-xl bg-[var(--bg-tile)] text-[var(--text-secondary)] text-[12px] font-semibold"
            >
              {s.skipBtn}
            </button>
          </div>
        </div>
      )}

      {route.name === 'home' && (
        <HomeScreen
          entries={state.entries}
          queue={state.queue}
          settings={state.settings}
          activeBook={safeActiveBook}
          onSelectBook={setActiveBook}
          unreadNotifications={unreadCount}
          isOnline={isOnline}
          onNavigate={navigate}
          onOpenAdd={(defType) => setEntryModal({ defaultType: defType || 'income' })}
          onOpenCapture={(kind) => setCaptureKind(kind)}
          onOpenEntry={(entry) => setEntryModal({ entry })}
          onOpenNotifications={() => {
            setNotifPerm(getNotificationPermission());
            setShowNotifs(true);
          }}
          completedReport={(() => {
            const latest = (state.monthlyReports || [])[0];
            if (!latest || latest.bsKey === state.dismissedRolloverKey || latest.entryCount === 0) return null;
            return latest;
          })()}
          onDismissRollover={() => {
            const latest = (state.monthlyReports || [])[0];
            if (!latest) return;
            setState((prev) => ({ ...prev, dismissedRolloverKey: latest.bsKey }));
          }}
        />
      )}

      {route.name === 'insights' && (
        <InsightsScreen
          entries={state.entries}
          budgets={state.budgets}
          goals={state.goals}
          queueCount={state.queue.length}
          books={appBooks}
          activeBook={safeActiveBook}
          lang={state.settings.language}
          isDark={currentIsDark}
          initialTab={route.tab}
          onBack={() => navigate({ name: 'home' })}
          onNavigate={navigate}
          onUpdateGoalSaved={(goalId, add) =>
            setState((prev) => ({
              ...prev,
              goals: prev.goals.map((g) => (g.id === goalId ? { ...g, saved: g.saved + add } : g)),
            }))
          }
        />
      )}

      {route.name === 'ai' && (
        <AIScreen
          state={state}
          aiBusy={aiBusy}
          interruptedPrompt={interruptedChat}
          onSendMessage={(clean, imgData, receiptId, bookScope, audio) => {
            void (async () => {
              if (aiAbortRef.current) aiAbortRef.current.abort();
              const controller = new AbortController();
              aiAbortRef.current = controller;
              const current = stateRef.current;
              const curStrings = getStrings(current.settings.language);
              const chosenBook = bookScope || activeBookRef.current;
              const userMsgId = `m_u_${Date.now()}`;
              const userMsg: AIMessage = {
                id: userMsgId,
                role: 'user',
                text: clean || (audio ? curStrings.aiVoiceRecorded : curStrings.aiPhotoAttached),
                imagePreview: imgData || undefined,
                imageMediaKey: receiptId,
                audioPreview: audio?.dataUrl || undefined,
                audioMediaKey: audio?.mediaKey,
                audioMimeType: audio?.mimeType,
                receiptId,
                createdAt: Date.now(),
              };
              setInterruptedChat(null);
              setState((prev) => ({ ...prev, aiMessages: [...prev.aiMessages, userMsg] }));
              setAiBusy(true);
              try {
                if (clean) {
                  localStorage.setItem('dukaan_khata_inflight_chat', JSON.stringify({ text: clean, ts: Date.now() }));
                }
              } catch {
                // ignore storage errors
              }

              // Pass full active running chat context (New Chat resets state.aiMessages to [])
              const historySnapshot = [...current.aiMessages, userMsg].map((m) => ({
                role: m.role,
                text: m.text,
              }));
              const hasMedia = Boolean(imgData || audio?.dataUrl);
              const res = await runKhataAssistant(
                clean,
                current,
                hasMedia
                  ? {
                      imageDataUrl: imgData || undefined,
                      receiptId,
                      audioDataUrl: audio?.dataUrl,
                      audioMediaKey: audio?.mediaKey,
                      audioMimeType: audio?.mimeType,
                    }
                  : undefined,
                historySnapshot,
                controller.signal,
                chosenBook
              );

              try {
                localStorage.removeItem('dukaan_khata_inflight_chat');
              } catch {
                // ignore
              }
              if (aiAbortRef.current === controller) {
                aiAbortRef.current = null;
                setAiBusy(false);
              }
              if (res.aborted || controller.signal.aborted) {
                return;
              }

              const latest = stateRef.current;
              const msgId = `m_a_${Date.now()}`;
              const draftsWithMedia = (res.pendingEntries || []).map((d, idx) => ({
                ...d,
                draftId: d.draftId || `d_${Date.now()}_${idx}`,
                scope: d.scope || chosenBook,
                receiptId: d.receiptId || receiptId,
              }));
              const hasDrafts = draftsWithMedia.length > 0;
              const shouldAutoSave =
                hasDrafts &&
                Boolean(latest.settings.ai.autoAccept) &&
                draftsWithMedia.every((d) => (d.amount || 0) > 0 && (d.confidence ?? 0.85) >= 0.75);

              const assistantMsg: AIMessage = {
                id: msgId,
                role: 'assistant',
                text: res.reply,
                createdAt: Date.now(),
                receiptId,
                pendingEntries: hasDrafts ? draftsWithMedia : undefined,
                entriesStatus: hasDrafts ? (shouldAutoSave ? 'saved' : 'pending') : undefined,
                pendingAction: res.action && res.action.kind !== 'none' ? res.action : undefined,
                forecast: res.forecast,
                whatIf: res.whatIf,
              };
              setState((prev) => ({
                ...prev,
                aiMessages: [
                  ...prev.aiMessages.map((m) =>
                    m.id === userMsgId && !clean && audio && res.transcript
                      ? { ...m, text: res.transcript }
                      : m
                  ),
                  assistantMsg,
                ],
              }));

              if (shouldAutoSave) {
                commitBatchEntries(draftsWithMedia, 'ai', { aiMsgId: msgId, openCopy: false });
              } else if (res.action && res.action.kind !== 'none' && res.action.kind !== 'add_entries') {
                handleAIAction(res.action);
              }

              if (routeRef.current.name !== 'ai') {
                showToast(getStrings(latest.settings.language).aiRepliedToast);
              }
            })();
          }}
          onStopAI={() => {
            if (aiAbortRef.current) {
              aiAbortRef.current.abort();
              aiAbortRef.current = null;
            }
            setAiBusy(false);
            try {
              localStorage.removeItem('dukaan_khata_inflight_chat');
            } catch {
              // ignore
            }
            showToast(s.aiStopped);
          }}
          onRetryInterrupted={() => {
            const prompt = interruptedChat;
            if (!prompt) return;
            setInterruptedChat(null);
            if (aiAbortRef.current) aiAbortRef.current.abort();
            const controller = new AbortController();
            aiAbortRef.current = controller;
            const current = stateRef.current;
            const chosenBook = activeBookRef.current;
            const userMsg: AIMessage = {
              id: `m_u_${Date.now()}`,
              role: 'user',
              text: prompt,
              createdAt: Date.now(),
            };
            setState((prev) => ({ ...prev, aiMessages: [...prev.aiMessages, userMsg] }));
            setAiBusy(true);
            void (async () => {
              const historySnapshot = [...current.aiMessages, userMsg].map((m) => ({
                role: m.role,
                text: m.text,
              }));
              const res = await runKhataAssistant(
                prompt,
                current,
                undefined,
                historySnapshot,
                controller.signal,
                chosenBook
              );
              if (aiAbortRef.current === controller) {
                aiAbortRef.current = null;
                setAiBusy(false);
              }
              if (res.aborted || controller.signal.aborted) return;
              const draftsWithScope = (res.pendingEntries || []).map((d, idx) => ({
                ...d,
                draftId: d.draftId || `d_${Date.now()}_${idx}`,
                scope: d.scope || chosenBook,
              }));
              const assistantMsg: AIMessage = {
                id: `m_a_${Date.now()}`,
                role: 'assistant',
                text: res.reply,
                createdAt: Date.now(),
                pendingEntries: draftsWithScope.length > 0 ? draftsWithScope : undefined,
                entriesStatus: draftsWithScope.length > 0 ? 'pending' : undefined,
                forecast: res.forecast,
                whatIf: res.whatIf,
              };
              setState((prev) => ({ ...prev, aiMessages: [...prev.aiMessages, assistantMsg] }));
              if (res.action && res.action.kind !== 'none' && res.action.kind !== 'add_entries') {
                handleAIAction(res.action);
              }
              if (routeRef.current.name !== 'ai') {
                showToast(getStrings(stateRef.current.settings.language).aiRepliedToast);
              }
            })();
          }}
          onDismissInterrupted={() => setInterruptedChat(null)}
          onBack={() => navigate({ name: 'home' })}
          onOpenSettings={() => navigate({ name: 'settings', section: 'ai' })}
          onNewChat={handleNewChat}
          onSelectChatSession={handleSelectChatSession}
          onDeleteChatSession={handleDeleteChatSession}
          onClearCurrentChat={handleClearCurrentChat}
          onOpenQueue={() => navigate({ name: 'queue' })}
          onConfirmEntries={(drafts, msgId) =>
            commitBatchEntries(drafts, 'ai', { aiMsgId: msgId, openCopy: false })
          }
          onOpenDraftsReview={(drafts, reply, msgId, receiptId) =>
            openReviewBatch({ drafts, source: 'ai', reply, receiptId, aiMsgId: msgId })
          }
          onUpdateMessageStatus={(msgId, status) => {
            if (status === 'cancelled') {
              const targetMsg = stateRef.current.aiMessages.find((m) => m.id === msgId);
              const discarded =
                targetMsg?.pendingEntries && targetMsg.pendingEntries.length > 0
                  ? targetMsg.pendingEntries
                  : targetMsg?.pendingEntry
                  ? [targetMsg.pendingEntry]
                  : [];
              const records = discarded
                .filter((d) => (d.amount || 0) > 0)
                .map((d) => createDiscardedDraftRecord(d, 'ai'));
              setState((prev) => ({
                ...prev,
                aiMessages: prev.aiMessages.map((m) =>
                  m.id === msgId ? { ...m, entriesStatus: status } : m
                ),
                recycleBin: records.length > 0 ? pruneExpiredDeleted([...records, ...(prev.recycleBin || [])]) : prev.recycleBin,
              }));
              if (records.length > 0) showToast(s.movedToRecycleBin);
              return;
            }
            setState((prev) => ({
              ...prev,
              aiMessages: prev.aiMessages.map((m) =>
                m.id === msgId ? { ...m, entriesStatus: status } : m
              ),
            }));
          }}
        />
      )}

      {route.name === 'settings' && (
        <SettingsScreen
          state={state}
          section={settingsSection}
          onSetSection={setSettingsSection}
          onBack={() => navigate({ name: 'home' })}
          onUpdateSettings={updateSettings}
          onUpdateBudgets={(budgets: CategoryBudget[]) => setState((prev) => ({ ...prev, budgets }))}
          onAddGoal={(goal: Omit<SavingsGoal, 'id'>) =>
            setState((prev) => ({
              ...prev,
              goals: [...prev.goals, { ...goal, id: `g_${Date.now()}` }],
            }))
          }
          onDeleteGoal={(id: string) =>
            setState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }))
          }
          onAddRecurring={(item: Omit<RecurringItem, 'id'>) =>
            setState((prev) => ({
              ...prev,
              recurring: [...prev.recurring, { ...item, id: `r_${Date.now()}` }],
            }))
          }
          onToggleRecurring={(id: string) =>
            setState((prev) => ({
              ...prev,
              recurring: prev.recurring.map((r) => (r.id === id ? { ...r, active: !r.active } : r)),
            }))
          }
          onPostDueRecurring={handlePostDueRecurring}
          onAddTemplate={(tpl: Omit<QuickTemplate, 'id'>) =>
            setState((prev) => ({
              ...prev,
              templates: [...prev.templates, { ...tpl, id: `tpl_${Date.now()}` }],
            }))
          }
          onDeleteTemplate={(id: string) =>
            setState((prev) => ({
              ...prev,
              templates: prev.templates.filter((t) => t.id !== id),
            }))
          }
          onRestoreBackup={(json, mode) => {
            try {
              const incoming = json as AppStateData;
              if (!incoming || !Array.isArray(incoming.entries)) return false;
              recordSnapshot(stateRef.current.entries);
              setState((prev) => ({
                ...mergeBackupData(prev, incoming, mode),
                activityLog: appendActivity(
                  prev.activityLog,
                  createActivityItem({
                    category: 'backup',
                    action: 'backup_restored',
                    title: s.activityBackup,
                    detail: `${mode} (${incoming.entries.length})`,
                    source: 'system',
                  })
                ),
              }));
              return true;
            } catch {
              return false;
            }
          }}
          onSyncCloudNow={handleSyncCloudNow}
          onNavigate={navigate}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {route.name === 'udhari' && (
        <UdhariScreen
          entries={state.entries}
          lang={state.settings.language}
          selectedPerson={route.person}
          onSelectPerson={(person) => setRoute({ name: 'udhari', person })}
          onRecordRepayment={handleRecordRepayment}
          onEditEntry={(entry) => setEntryModal({ entry })}
          onBack={() => navigate({ name: 'home' })}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {route.name === 'history' && (
        <HistoryScreen
          entries={state.entries}
          books={appBooks}
          lang={state.settings.language}
          canUndo={canUndo}
          canRedo={canRedo}
          recycleBinCount={(state.recycleBin || []).length}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onOpenRecycleBin={() => navigate({ name: 'recycle_bin' })}
          onOpenActivityLog={() => navigate({ name: 'activity_log' })}
          onBack={() => navigate({ name: 'home' })}
          onEdit={(entry) => setEntryModal({ entry })}
          onDelete={(entry) => requestDeleteEntry(entry, 'manual')}
          onDuplicate={handleDuplicateEntry}
        />
      )}

      {route.name === 'activity_log' && (
        <ActivityLogScreen
          items={state.activityLog || []}
          lang={state.settings.language}
          onClear={() => {
            setState((prev) => ({ ...prev, activityLog: [] }));
            showToast(s.activityClearedToast);
          }}
          onBack={() => navigate({ name: 'settings' })}
        />
      )}

      {route.name === 'recycle_bin' && (
        <RecycleBinScreen
          items={state.recycleBin || []}
          lang={state.settings.language}
          onBack={() => navigate({ name: 'home' })}
          onRestore={handleRestoreFromBin}
          onRequestDeleteForever={(record) => setDeleteConfirm({ kind: 'permanent', record })}
          onRequestEmptyBin={() => setDeleteConfirm({ kind: 'empty_bin' })}
        />
      )}

      {(route.name === 'month_report' || route.name === 'report_30') && (
        <MonthReportScreen
          entries={state.entries}
          shopName={getDisplayShopName(state.settings)}
          lang={state.settings.language}
          initialBsKey={route.name === 'month_report' ? route.bsKey : undefined}
          isThirtyDay={route.name === 'report_30'}
          onBack={() => navigate({ name: 'home' })}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {route.name === 'khata_book' && (
        <KhataBookScreen
          entries={state.entries}
          openingBalance={state.settings.openingBalance}
          shopName={state.settings.shopName}
          books={appBooks}
          activeBook={safeActiveBook}
          lang={state.settings.language}
          khataEntryLanguage={state.settings.khataEntryLanguage || 'ne'}
          highlightId={route.highlightId}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onEditEntry={(entry) => setEntryModal({ entry })}
          onBack={() => navigate({ name: 'home' })}
        />
      )}

      {route.name === 'cash_tally' && (
        <CashTallyScreen
          ledgerCash={cashBalance}
          lang={state.settings.language}
          onBack={() => navigate({ name: 'home' })}
        />
      )}

      {route.name === 'queue' && (
        <QueueScreen
          items={state.queue}
          lang={state.settings.language}
          paused={Boolean(state.settings.queue.paused)}
          onTogglePause={() => {
            const nextPaused = !stateRef.current.settings.queue.paused;
            if (nextPaused) {
              for (const ctrl of queueAbortMapRef.current.values()) {
                ctrl.abort();
              }
              queueAbortMapRef.current.clear();
            }
            setState((prev) => ({
              ...prev,
              queue: nextPaused
                ? prev.queue.map((q) => (q.status === 'sending' ? { ...q, status: 'waiting' as const } : q))
                : prev.queue.map((q) =>
                    q.status === 'retrying' ? { ...q, status: 'waiting' as const, nextRetryAt: undefined } : q
                  ),
              settings: {
                ...prev.settings,
                queue: {
                  ...prev.settings.queue,
                  paused: nextPaused,
                },
              },
            }));
          }}
          onStopProcessing={(id) => {
            const ctrl = queueAbortMapRef.current.get(id);
            if (ctrl) {
              ctrl.abort();
              queueAbortMapRef.current.delete(id);
            }
            queueSyncingRef.current.delete(id);
            setState((prev) => ({
              ...prev,
              queue: prev.queue.map((q) => (q.id === id ? { ...q, status: 'waiting' as const } : q)),
            }));
          }}
          onBack={() => navigate({ name: 'home' })}
          onRetry={(id) =>
            setState((prev) => ({
              ...prev,
              queue: prev.queue.map((q) =>
                q.id === id
                  ? { ...q, status: 'waiting' as const, attempts: 0, nextRetryAt: undefined, lastError: undefined }
                  : q
              ),
            }))
          }
          onDelete={async (id) => {
            const ctrl = queueAbortMapRef.current.get(id);
            if (ctrl) {
              ctrl.abort();
              queueAbortMapRef.current.delete(id);
            }
            const target = stateRef.current.queue.find((q) => q.id === id);
            const binRecords: DeletedEntryRecord[] = [];
            if (target?.savedDrafts && target.savedDrafts.length > 0) {
              for (const d of target.savedDrafts) {
                binRecords.push(createDiscardedDraftRecord(d, target.kind));
              }
            } else if (target) {
              binRecords.push(createDeletedQueueRecord(target));
            }
            setState((prev) => ({
              ...prev,
              queue: prev.queue.filter((q) => q.id !== id),
              recycleBin:
                binRecords.length > 0
                  ? pruneExpiredDeleted([...binRecords, ...(prev.recycleBin || [])])
                  : prev.recycleBin,
              activityLog: appendActivity(
                prev.activityLog,
                createActivityItem({
                  category: 'deleted',
                  action: 'queue_deleted',
                  title: s.activityQueueDeleted,
                  detail: target?.label,
                  source: target?.kind || 'system',
                })
              ),
              aiMessages: target?.aiMsgId
                ? prev.aiMessages.map((m) =>
                    m.id === target.aiMsgId && m.entriesStatus !== 'saved'
                      ? { ...m, entriesStatus: 'cancelled' as const }
                      : m
                  )
                : prev.aiMessages,
            }));
            if (binRecords.length > 0) showToast(s.movedToRecycleBin);
          }}
          onReview={async (item: QueueItem) => {
            const reqId = ++reviewRequestIdRef.current;
            if (item.savedDrafts && item.savedDrafts.length > 0) {
              openReviewBatch({
                drafts: item.savedDrafts,
                source: item.kind,
                reply: item.reviewReply,
                receiptId: item.mediaKey,
                aiMsgId: item.aiMsgId,
                queueItemId: item.id,
              });
              return;
            }
            setActiveQueueReviewId(item.id);
            const mediaUrl = item.mediaPreview || (item.mediaKey ? await getMediaBlob(item.mediaKey) : null);
            const stillViewingQueue = () =>
              reviewRequestIdRef.current === reqId &&
              routeRef.current.name === 'queue' &&
              !document.hidden;

            if (
              (mediaUrl || item.transcript) &&
              canProcessQueueWithAI(stateRef.current.settings.ai, isOnline)
            ) {
              const currentSettings = stateRef.current.settings;
              const targetBooks = getBooks(currentSettings, currentSettings.language);
              const fallbackScope =
                item.scope && targetBooks.some((b) => b.id === item.scope)
                  ? item.scope
                  : targetBooks.some((b) => b.id === activeBookRef.current)
                  ? activeBookRef.current
                  : targetBooks[0]?.id || 'shop';
              const aiRes = await parseCaptureWithAI({
                kind: item.kind,
                dataUrl: mediaUrl || undefined,
                text: item.transcript || undefined,
                lang: currentSettings.language,
                entryLang: currentSettings.khataEntryLanguage || 'ne',
                aiSettings: currentSettings.ai,
                currencyCode: currentSettings.currencyCode,
                currencySymbol: currentSettings.currencySymbol,
                availableBooks: targetBooks,
                defaultScope: fallbackScope,
                timeoutMs: 35_000,
              });
              if (aiRes.entries.length > 0) {
                const parsedDrafts = aiRes.entries.map((d, idx) => ({
                  ...d,
                  draftId: d.draftId || `qd_${Date.now()}_${idx}`,
                  scope: d.scope || fallbackScope,
                  note: d.note || aiRes.transcript || item.transcript || item.label,
                  receiptId: item.mediaKey || d.receiptId,
                }));
                setState((prev) => ({
                  ...prev,
                  queue: prev.queue.map((q) =>
                    q.id === item.id
                      ? {
                          ...q,
                          lastError: undefined,
                          transcript: aiRes.transcript || q.transcript,
                          savedDrafts: parsedDrafts,
                          reviewReply: aiRes.reply,
                        }
                      : q
                  ),
                }));
                if (!stillViewingQueue()) return;
                setActiveQueueReviewId(null);
                openReviewBatch({
                  drafts: parsedDrafts,
                  source: item.kind,
                  reply: aiRes.reply,
                  receiptId: item.mediaKey,
                  queueItemId: item.id,
                });
                return;
              }
              if (aiRes.failed || aiRes.timedOut) {
                const msg = aiRes.timedOut ? s.aiTimedOutMsg : aiRes.error || s.aiNoEntriesFound;
                setState((prev) => ({
                  ...prev,
                  queue: prev.queue.map((q) => (q.id === item.id ? { ...q, lastError: msg } : q)),
                }));
                showToast(msg);
              }
            }
            if (!stillViewingQueue()) return;
            setEntryModal({
              prefill: item.parsedDraft
                ? { ...item.parsedDraft, receiptId: item.parsedDraft.receiptId || item.mediaKey }
                : { note: item.transcript || item.label, receiptId: item.mediaKey },
              source: item.kind,
              isReviewMode: true,
            });
          }}
          onProcessAll={async () => {
            if (!isOnline) {
              showToast(s.offlineNote);
              return;
            }
            if (!canProcessQueueWithAI(stateRef.current.settings.ai, isOnline)) {
              showToast(s.aiKeyOwnHint);
              return;
            }
            const waiting = stateRef.current.queue.filter(
              (q) =>
                !q.savedDrafts?.length &&
                q.status !== 'sending' &&
                Boolean(q.mediaKey || q.mediaPreview || q.transcript?.trim())
            );
            for (const target of waiting) {
              if (stateRef.current.settings.queue.paused) break;
              await processSingleQueueItem(target);
            }
          }}
        />
      )}

      {/* Soft bottom gradient fade scrim so scrolled text never clashes with the floating nav bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 right-0 h-28 z-20 nav-scrim no-print"
      />

      {/* Floating Icon-Only 4-Tab Capsule Bottom Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex justify-center px-5 pb-safe pointer-events-none no-print"
      >
        <div className="pointer-events-auto w-full max-w-[340px] h-[64px] rounded-full bg-[var(--nav-bg)] border border-[var(--border-hairline)] shadow-[0_6px_20px_rgba(9,9,11,0.08)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.45)] flex items-center justify-around px-2">
          {navItems.map((item) => {
            const active = activeNavTab === item.id;
            const badgeCount = item.id === 'ai' ? state.queue.length : 0;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate({ name: item.id })}
                className={`relative w-[50px] h-[50px] rounded-full flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-[var(--nav-active)] text-[var(--nav-active-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.icon}
                {badgeCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-[var(--nav-bg)]">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Multi-Entry Mom-Friendly Draft Review Sheet (Save All / Manual Edit / AI Edit) */}
      {reviewBatch && editingBatchIndex === null && (
        <MultiEntryReviewSheet
          initialDrafts={reviewBatch.drafts}
          source={reviewBatch.source}
          reply={reviewBatch.reply}
          receiptId={reviewBatch.receiptId}
          books={appBooks}
          lang={state.settings.language}
          khataEntryLanguage={state.settings.khataEntryLanguage || 'ne'}
          aiEnabled={Boolean(state.settings.ai.enabled && buildProviderChain(state.settings.ai).length > 0)}
          aiSettings={state.settings.ai}
          onSaveAll={(drafts, source) =>
            commitBatchEntries(drafts, source, {
              receiptId: reviewBatch.receiptId,
              aiMsgId: reviewBatch.aiMsgId,
              queueItemId: reviewBatch.queueItemId,
              openCopy: source !== 'ai',
            })
          }
          onManualEditOne={(draft, idx, allDrafts) => {
            const nextBatch = { ...reviewBatch, drafts: allDrafts };
            setReviewBatch(nextBatch);
            upsertReviewBatchInQueue(nextBatch, true);
            setEditingBatchIndex(idx);
            setEntryModal({
              prefill: draft,
              source: reviewBatch.source,
              isReviewMode: true,
            });
          }}
          onDraftsChange={(nextDrafts) => {
            const nextBatch = { ...reviewBatch, drafts: nextDrafts };
            setReviewBatch(nextBatch);
            if (nextDrafts.length > 0) {
              upsertReviewBatchInQueue(nextBatch, true);
            }
          }}
          onDiscardDraft={(draft, draftSource) => {
            const rec = createDiscardedDraftRecord(draft, draftSource);
            setState((prev) => ({
              ...prev,
              recycleBin: pruneExpiredDeleted([rec, ...(prev.recycleBin || [])]),
            }));
            showToast(s.movedToRecycleBin);
          }}
          onClose={() => {
            if (reviewBatch.drafts.length > 0) {
              saveReviewBatchToQueue(reviewBatch);
            }
            setReviewBatch(null);
          }}
        />
      )}

      {/* Single Entry / Manual Edit Sheet */}
      {entryModal && (
        <EntrySheet
          init={entryModal}
          currentCashBalance={cashBalance}
          lastEntry={lastEntry}
          templates={state.templates}
          knownCustomers={knownCustomers}
          books={appBooks}
          defaultScope={safeActiveBook}
          lang={state.settings.language}
          khataEntryLanguage={state.settings.khataEntryLanguage || 'ne'}
          onSave={handleSaveEntry}
          onDelete={editingBatchIndex === null ? (entry) => requestDeleteEntry(entry, 'manual') : undefined}
          onDuplicate={editingBatchIndex === null ? handleDuplicateEntry : undefined}
          requestCloseRef={entryCloseRef}
          onClose={() => {
            setEntryModal(null);
            setEditingBatchIndex(null);
            setActiveQueueReviewId(null);
          }}
        />
      )}

      {/* Camera / Voice / Upload Capture Sheet */}
      {captureKind && (
        <CaptureSheet
          kind={captureKind}
          lang={state.settings.language}
          khataEntryLanguage={state.settings.khataEntryLanguage || 'ne'}
          isOnline={isOnline}
          aiSettings={state.settings.ai}
          books={appBooks}
          defaultScope={safeActiveBook}
          currencyCode={state.settings.currencyCode}
          currencySymbol={state.settings.currencySymbol}
          onScopeChange={setActiveBook}
          saveAndCloseRef={captureCloseRef}
          onOpenManual={(noteText, rcptId, src, scope) => {
            setEntryModal({
              prefill: {
                note: noteText || undefined,
                receiptId: rcptId || undefined,
                scope: scope || safeActiveBook,
              },
              source: src || captureKind,
              isReviewMode: true,
            });
          }}
          onQueueAdd={(item, toastMessage) => {
            setState((prev) => ({
              ...prev,
              queue: prev.queue.some((q) => q.id === item.id)
                ? prev.queue.map((q) => (q.id === item.id ? item : q))
                : [item, ...prev.queue],
            }));
            showToast(toastMessage || s.queueWaiting);
            navigate({ name: 'queue' });
          }}
          onQueueUpsert={(item) => {
            setState((prev) => ({
              ...prev,
              queue: prev.queue.some((q) => q.id === item.id)
                ? prev.queue.map((q) => (q.id === item.id ? item : q))
                : [item, ...prev.queue],
            }));
          }}
          onDraftsReady={(drafts, source, reply, receiptId, queueItemId) => {
            setCaptureKind(null);
            openReviewBatch({ drafts, source, reply, receiptId, queueItemId });
          }}
          onAutoSaveEntries={(drafts, source, receiptId, queueItemId) => {
            commitBatchEntries(drafts, source, { receiptId, queueItemId, openCopy: true });
          }}
          onClose={() => setCaptureKind(null)}
        />
      )}

      {/* Notifications Sheet */}
      {showNotifs && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-md max-h-[85dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden">
            <div className="shrink-0 flex items-center justify-between gap-2 px-5 pt-5 pb-3 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)]">
              <h2 className="text-[19px] font-bold flex items-center gap-2">
                <Bell className="w-5 h-5" />
                {s.notifications}
              </h2>
              <button
                type="button"
                onClick={() => setShowNotifs(false)}
                aria-label={s.closeBtn}
                className="w-10 h-10 rounded-full bg-[var(--bg-tile)] border border-[var(--border-hairline)] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 pb-safe space-y-4">
              {notifPerm === 'default' && (
                <div className="rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-bold text-[var(--text-primary)]">{s.phoneNotifsTitle}</p>
                    <p className="text-[12px] text-[var(--text-secondary)] leading-snug mt-0.5">{s.phoneNotifsHint}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await requestNotificationPermission();
                      setNotifPerm(res);
                      if (res === 'granted') {
                        await sendPhoneNotification({
                          title: s.testNotifTitle,
                          body: s.testNotifBody,
                          tag: 'dukaan-khata-welcome',
                        });
                        showToast(s.phoneNotifsOn);
                      }
                    }}
                    className="min-h-[38px] px-3.5 rounded-lg bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[12.5px] font-semibold whitespace-nowrap shrink-0"
                  >
                    {s.enablePhoneNotifs}
                  </button>
                </div>
              )}

              {liveNotifications.length > 0 && (
              <div className="flex items-center justify-end gap-3 text-[13px] font-semibold">
                <button
                  type="button"
                  onClick={() => setReadNotifIds(liveNotifications.map((n) => n.id))}
                  className="inline-flex items-center gap-1.5 text-[var(--accent-blue)]"
                >
                  <CheckCheck className="w-4 h-4" />
                  <span>{s.markAllRead}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      dismissedNotifIds: [
                        ...new Set([
                          ...(state.settings.dismissedNotifIds || []),
                          ...liveNotifications.map((n) => n.id),
                        ]),
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-[var(--text-muted)]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{s.clearAll}</span>
                </button>
              </div>
            )}

            <div className="space-y-2.5 pb-2">
              {liveNotifications.length === 0 ? (
                <p className="py-10 text-center text-[15px] text-[var(--text-muted)]">
                  {s.noNotifications}
                </p>
              ) : (
                liveNotifications.map((n) => {
                  const isRead = readNotifIds.includes(n.id);
                  const notifIcon =
                    n.type === 'month_end' ? (
                      <CalendarCheck className="w-5 h-5 text-[var(--accent-blue)]" />
                    ) : n.type === 'udhari' ? (
                      <Users className="w-5 h-5 text-[#B46A14]" />
                    ) : n.type === 'budget' ? (
                      <AlertTriangle className="w-5 h-5 text-[var(--accent-red)]" />
                    ) : n.type === 'queue' ? (
                      <Clock className="w-5 h-5 text-[#B46A14]" />
                    ) : n.type === 'backup' ? (
                      <Database className="w-5 h-5 text-[var(--text-primary)]" />
                    ) : n.type === 'report_30' ? (
                      <FileText className="w-5 h-5 text-[var(--accent-blue)]" />
                    ) : (
                      <Bell className="w-5 h-5 text-[var(--text-primary)]" />
                    );
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setReadNotifIds((prev) => (prev.includes(n.id) ? prev : [...prev, n.id]));
                        setShowNotifs(false);
                        navigate(n.targetRoute);
                      }}
                      className={`w-full text-left p-4 rounded-2xl card-clean flex items-start gap-3 ${
                        isRead ? 'opacity-70' : ''
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-[var(--bg-tile)] flex items-center justify-center shrink-0 mt-0.5">
                        {notifIcon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[15px] font-bold truncate">{n.title}</p>
                          {!isRead && <span className="w-2 h-2 rounded-full bg-[var(--accent-blue)] shrink-0" />}
                        </div>
                        <p className="text-[13px] text-[var(--text-secondary)] mt-1 leading-snug">{n.body}</p>
                      </div>
                    </button>
                  );
                })
              )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clean Solid Native Snackbar (Light card / Dark elevated card, Cobalt action) */}
      {toast && (
        <div className="fixed inset-x-0 bottom-[90px] z-[70] px-4 flex justify-center pointer-events-none no-print">
          <div
            role="status"
            aria-live="polite"
            onClick={() => setToast(null)}
            className="pointer-events-auto max-w-full px-4 py-2.5 rounded-lg bg-[#FFFFFF] dark:bg-[#27272A] text-[#09090B] dark:text-[#F4F4F5] border border-[#E4E4E7] dark:border-[#3F3F46] shadow-[0_4px_16px_rgba(9,9,11,0.10)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.45)] flex items-center gap-3.5 text-[13.5px] font-medium animate-toast-in cursor-pointer"
          >
            <span className="truncate leading-snug">{toast.message}</span>
            {toast.canUndo && canUndo && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setToast(null);
                  handleUndo();
                }}
                className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap shrink-0"
              >
                {s.undo}
              </button>
            )}
            {toast.openCopyId && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const id = toast.openCopyId;
                  setToast(null);
                  setRoute({ name: 'khata_book', highlightId: id });
                }}
                className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap shrink-0"
              >
                {s.viewInCopy}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mandatory Type "Delete" Confirmation Dialog */}
      {deleteConfirm && (
        <ConfirmDeleteModal
          entry={
            deleteConfirm.kind === 'entry'
              ? deleteConfirm.entry
              : deleteConfirm.kind === 'permanent'
              ? deleteConfirm.record.entry
              : null
          }
          permanent={deleteConfirm.kind === 'permanent' || deleteConfirm.kind === 'empty_bin'}
          customTitle={deleteConfirm.kind === 'empty_bin' ? s.emptyRecycleBin : undefined}
          lang={state.settings.language}
          onConfirm={() => {
            if (deleteConfirm.kind === 'entry') {
              executeSoftDelete(deleteConfirm.entry, deleteConfirm.reason || 'manual');
            } else if (deleteConfirm.kind === 'permanent') {
              executePermanentDelete(deleteConfirm.record);
            } else {
              executeEmptyBin();
            }
          }}
          onClose={() => setDeleteConfirm(null)}
        />
      )}

      {/* Close App Confirmation Modal */}
      {confirmExit && (
        <ConfirmActionModal
          title={s.confirmCloseAppTitle}
          message={s.confirmCloseAppMsg}
          confirmLabel={s.closeAppBtn}
          cancelLabel={s.stayBtn}
          tone="warning"
          icon="alert"
          lang={state.settings.language}
          onConfirm={() => {
            window.history.back();
          }}
          onClose={() => setConfirmExit(false)}
        />
      )}

      {/* Automatic Install App Popup */}
      <InstallAppPopup
        lang={state.settings.language}
        readyToPrompt={
          state.settings.onboardingDone &&
          !locked &&
          !entryModal &&
          !reviewBatch &&
          !captureKind &&
          !showNotifs &&
          !deleteConfirm &&
          !confirmExit
        }
      />
    </div>
  );
}
