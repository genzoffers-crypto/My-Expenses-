import type { DeletedEntryRecord, DraftEntry, EntrySource, LedgerEntry, QueueItem } from '../types';
import { bsToAd, getTodayBS } from './bsCalendar';

export const RECYCLE_RETENTION_DAYS = 30;
export const RECYCLE_RETENTION_MS = RECYCLE_RETENTION_DAYS * 24 * 60 * 60 * 1000;

/**
 * Wrap a deleted ledger entry in a Recycle Bin record with a 30-day retention timestamp.
 */
export function createDeletedRecord(
  entry: LedgerEntry,
  reason: DeletedEntryRecord['reason'] = 'manual',
  now = Date.now()
): DeletedEntryRecord {
  return {
    id: `del_${entry.id}_${now}_${Math.random().toString(36).slice(2, 6)}`,
    entry,
    deletedAt: now,
    reason,
  };
}

/**
 * Archive an unsaved AI-scanned draft into the Recycle Bin so scanned entries are never lost.
 */
export function createDiscardedDraftRecord(
  draft: DraftEntry,
  source: EntrySource = 'ai',
  now = Date.now()
): DeletedEntryRecord {
  const todayBs = getTodayBS(new Date(now));
  const type = draft.type || 'expense';
  const entry: LedgerEntry = {
    id: draft.id || `draft_${now}_${Math.random().toString(36).slice(2, 6)}`,
    type,
    scope: draft.scope || 'shop',
    amount: Math.max(0, Math.round(Number(draft.amount) || 0)),
    costPrice: draft.costPrice,
    quantity: draft.quantity,
    note: (draft.note || '').trim(),
    category: draft.category || (type === 'income' || type === 'udhari_repaid_in' ? 'sales' : 'stock'),
    personName: draft.personName?.trim() || undefined,
    adDate: draft.adDate || bsToAd(todayBs),
    bsYear: draft.bsYear || todayBs.year,
    bsMonth: draft.bsMonth || todayBs.month,
    bsDay: draft.bsDay || todayBs.day,
    receiptId: draft.receiptId,
    source,
    createdAt: draft.createdAt || now,
    updatedAt: now,
  };
  return createDeletedRecord(entry, 'ai_discarded', now);
}

/**
 * Archive a deleted queue item (e.g. unparsed voice note or photo bill) into the Recycle Bin.
 */
export function createDeletedQueueRecord(
  item: QueueItem,
  now = Date.now()
): DeletedEntryRecord {
  const todayBs = getTodayBS(new Date(item.createdAt || now));
  const draft = item.parsedDraft;
  const entry: LedgerEntry = {
    id: `qdel_${item.id}`,
    type: draft?.type || 'expense',
    scope: draft?.scope || 'shop',
    amount: Math.max(0, Math.round(Number(draft?.amount) || 0)),
    note: (item.transcript || item.label || draft?.note || '').trim(),
    category: draft?.category || 'other',
    personName: draft?.personName,
    adDate: bsToAd(todayBs),
    bsYear: todayBs.year,
    bsMonth: todayBs.month,
    bsDay: todayBs.day,
    receiptId: item.mediaKey,
    source: item.kind,
    createdAt: item.createdAt || now,
    updatedAt: now,
  };
  return {
    id: `del_${item.id}_${now}`,
    entry,
    deletedAt: now,
    reason: 'queue_deleted',
    queueSnapshot: item,
  };
}

/**
 * Remove records older than 30 days from the Recycle Bin.
 */
export function pruneExpiredDeleted(
  items: DeletedEntryRecord[],
  now = Date.now(),
  retentionMs = RECYCLE_RETENTION_MS
): DeletedEntryRecord[] {
  if (!Array.isArray(items)) return [];
  return items.filter((item) => item && item.entry && now - item.deletedAt < retentionMs);
}

/**
 * Compute how many full days remain before permanent auto-deletion (clamped 0..30).
 */
export function getDaysLeft(
  deletedAt: number,
  now = Date.now(),
  retentionDays = RECYCLE_RETENTION_DAYS
): number {
  const elapsedMs = Math.max(0, now - deletedAt);
  const elapsedDays = Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
  return Math.max(0, retentionDays - elapsedDays);
}

/**
 * Strict confirmation check for destructive deletes: user must type "Delete" (case-insensitive).
 */
export function matchesDeleteConfirmation(input: string): boolean {
  return input.trim().toLowerCase() === 'delete';
}
