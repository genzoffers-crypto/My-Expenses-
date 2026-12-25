import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RECYCLE_RETENTION_DAYS,
  RECYCLE_RETENTION_MS,
  createDeletedQueueRecord,
  createDeletedRecord,
  createDiscardedDraftRecord,
  getDaysLeft,
  matchesDeleteConfirmation,
  pruneExpiredDeleted,
} from './recycleBin';
import type { DraftEntry, QueueItem } from '../types';

test('createDiscardedDraftRecord archives unsaved AI draft with ai_discarded reason and unique ids', () => {
  const now = Date.UTC(2026, 11, 20, 12, 0, 0);
  const draft: DraftEntry = {
    type: 'income',
    scope: 'shop',
    amount: 450.6,
    note: 'Sold 2 jackets',
    category: 'sales',
    personName: 'Sita',
  };
  const r1 = createDiscardedDraftRecord(draft, 'ai', now);
  const r2 = createDiscardedDraftRecord(draft, 'ai', now);

  assert.equal(r1.reason, 'ai_discarded');
  assert.equal(r1.entry.amount, 451);
  assert.equal(r1.entry.note, 'Sold 2 jackets');
  assert.equal(r1.entry.personName, 'Sita');
  assert.equal(r1.entry.source, 'ai');
  assert.equal(r1.deletedAt, now);
  assert.notEqual(r1.id, r2.id);
});

test('createDeletedQueueRecord preserves queueSnapshot and handles unparsed scans', () => {
  const now = Date.UTC(2026, 11, 20, 12, 0, 0);
  const item: QueueItem = {
    id: 'q_123',
    kind: 'voice',
    status: 'waiting',
    label: 'Voice note',
    transcript: 'Chiya 40',
    mediaKey: 'media_abc',
    attempts: 0,
    createdAt: now - 1000,
  };
  const rec = createDeletedQueueRecord(item, now);

  assert.equal(rec.reason, 'queue_deleted');
  assert.equal(rec.entry.amount, 0);
  assert.equal(rec.entry.note, 'Chiya 40');
  assert.equal(rec.entry.receiptId, 'media_abc');
  assert.deepEqual(rec.queueSnapshot, item);
});

test('pruneExpiredDeleted removes only expired records and getDaysLeft clamps cleanly', () => {
  const now = Date.UTC(2026, 11, 20, 12, 0, 0);
  const baseEntry = {
    id: 'e1',
    type: 'expense' as const,
    scope: 'shop' as const,
    amount: 100,
    note: 'Tea',
    category: 'other' as const,
    adDate: '2026-12-20',
    bsYear: 2083,
    bsMonth: 9,
    bsDay: 5,
    source: 'manual' as const,
    createdAt: now,
    updatedAt: now,
  };
  const fresh = createDeletedRecord(baseEntry, 'manual', now - 2 * 86_400_000);
  const expired = createDeletedRecord(baseEntry, 'manual', now - RECYCLE_RETENTION_MS - 1000);

  const kept = pruneExpiredDeleted([fresh, expired], now);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].id, fresh.id);
  assert.equal(getDaysLeft(fresh.deletedAt, now), RECYCLE_RETENTION_DAYS - 2);
  assert.equal(getDaysLeft(expired.deletedAt, now), 0);
  assert.equal(matchesDeleteConfirmation('  DELETE '), true);
  assert.equal(matchesDeleteConfirmation('yes'), false);
});
