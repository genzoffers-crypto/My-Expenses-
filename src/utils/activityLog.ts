import type { ActivityLogCategory, ActivityLogItem, EntrySource } from '../types';

export const ACTIVITY_LOG_MAX = 200;

export function createActivityItem(params: {
  category: ActivityLogCategory;
  action: string;
  title: string;
  detail?: string;
  amount?: number;
  source?: EntrySource | 'system';
  now?: number;
}): ActivityLogItem {
  const ts = typeof params.now === 'number' ? params.now : Date.now();
  return {
    id: `act_${ts}_${Math.random().toString(36).slice(2, 7)}`,
    category: params.category,
    action: params.action,
    title: params.title,
    detail: params.detail,
    amount: typeof params.amount === 'number' && Number.isFinite(params.amount) ? Math.round(params.amount) : undefined,
    source: params.source || 'system',
    createdAt: ts,
  };
}

export function appendActivity(
  existing: ActivityLogItem[] | undefined,
  item: ActivityLogItem,
  maxItems: number = ACTIVITY_LOG_MAX
): ActivityLogItem[] {
  const base = Array.isArray(existing) ? existing : [];
  return [item, ...base].slice(0, Math.max(1, maxItems));
}

export type ActivityFilter = 'all' | 'added' | 'edited' | 'deleted' | 'settings' | 'ai';

export function filterActivities(
  items: ActivityLogItem[] | undefined,
  filter: ActivityFilter
): ActivityLogItem[] {
  const list = Array.isArray(items) ? items : [];
  if (filter === 'all') return list;
  if (filter === 'ai') return list.filter((i) => i.category === 'ai' || i.source === 'ai');
  if (filter === 'added') return list.filter((i) => i.category === 'added' || i.category === 'queue');
  if (filter === 'settings') return list.filter((i) => i.category === 'settings' || i.category === 'backup');
  return list.filter((i) => i.category === filter);
}

export function groupActivitiesByDay(items: ActivityLogItem[]): { dayKey: string; items: ActivityLogItem[] }[] {
  const groups = new Map<string, ActivityLogItem[]>();
  const sorted = [...items].sort((a, b) => b.createdAt - a.createdAt);
  for (const item of sorted) {
    const dt = new Date(item.createdAt);
    const dayKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const arr = groups.get(dayKey);
    if (arr) arr.push(item);
    else groups.set(dayKey, [item]);
  }
  return [...groups.entries()].map(([dayKey, list]) => ({ dayKey, items: list }));
}
