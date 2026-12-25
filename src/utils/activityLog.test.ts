import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTIVITY_LOG_MAX,
  appendActivity,
  createActivityItem,
  filterActivities,
  groupActivitiesByDay,
} from './activityLog.ts';

test('createActivityItem creates normalized record with rounded amount', () => {
  const item = createActivityItem({
    category: 'added',
    action: 'entry_added',
    title: 'खातामा थपियो',
    detail: 'कपी बेचेको',
    amount: 249.6,
    source: 'voice',
    now: 1700000000000,
  });
  assert.equal(item.category, 'added');
  assert.equal(item.amount, 250);
  assert.equal(item.source, 'voice');
  assert.equal(item.createdAt, 1700000000000);
  assert.ok(item.id.startsWith('act_1700000000000_'));
});

test('appendActivity prepends newest and caps at maxItems', () => {
  let list = appendActivity([], createActivityItem({ category: 'added', action: 'a', title: 'first', now: 1 }));
  for (let i = 2; i <= ACTIVITY_LOG_MAX + 5; i++) {
    list = appendActivity(list, createActivityItem({ category: 'edited', action: 'e', title: `item_${i}`, now: i }));
  }
  assert.equal(list.length, ACTIVITY_LOG_MAX);
  assert.equal(list[0].title, `item_${ACTIVITY_LOG_MAX + 5}`);
});

test('filterActivities separates added, edited, deleted, settings, and ai', () => {
  const items = [
    createActivityItem({ category: 'added', action: 'entry_added', title: 'A', source: 'manual', now: 1 }),
    createActivityItem({ category: 'edited', action: 'entry_edited', title: 'E', source: 'manual', now: 2 }),
    createActivityItem({ category: 'deleted', action: 'entry_deleted', title: 'D', source: 'manual', now: 3 }),
    createActivityItem({ category: 'settings', action: 'theme', title: 'S', source: 'system', now: 4 }),
    createActivityItem({ category: 'ai', action: 'ai_nav', title: 'AI', source: 'ai', now: 5 }),
    createActivityItem({ category: 'added', action: 'ai_entry', title: 'AIA', source: 'ai', now: 6 }),
  ];
  assert.equal(filterActivities(items, 'all').length, 6);
  assert.equal(filterActivities(items, 'added').length, 2);
  assert.equal(filterActivities(items, 'edited').length, 1);
  assert.equal(filterActivities(items, 'deleted').length, 1);
  assert.equal(filterActivities(items, 'settings').length, 1);
  assert.equal(filterActivities(items, 'ai').length, 2);
});

test('groupActivitiesByDay groups newest first by YYYY-MM-DD', () => {
  const day1 = Date.UTC(2026, 0, 10, 8, 0, 0);
  const day2 = Date.UTC(2026, 0, 11, 10, 0, 0);
  const groups = groupActivitiesByDay([
    createActivityItem({ category: 'added', action: 'a', title: 'old', now: day1 }),
    createActivityItem({ category: 'added', action: 'b', title: 'new1', now: day2 }),
    createActivityItem({ category: 'deleted', action: 'c', title: 'new2', now: day2 + 1000 }),
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].items.length, 2);
  assert.equal(groups[0].items[0].title, 'new2');
  assert.equal(groups[1].items[0].title, 'old');
});
