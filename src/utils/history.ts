import type { LedgerEntry } from '../types';

export interface HistoryStack {
  past: LedgerEntry[][];
  future: LedgerEntry[][];
  limit: number;
}

export function createHistoryStack(limit = 40): HistoryStack {
  return { past: [], future: [], limit: Math.max(1, limit) };
}

function cloneEntries(entries: LedgerEntry[]): LedgerEntry[] {
  return entries.map((e) => ({ ...e }));
}

export function pushHistory(stack: HistoryStack, snapshot: LedgerEntry[]): HistoryStack {
  const nextPast = [...stack.past, cloneEntries(snapshot)];
  if (nextPast.length > stack.limit) {
    nextPast.splice(0, nextPast.length - stack.limit);
  }
  return {
    ...stack,
    past: nextPast,
    future: [],
  };
}

export function undoHistory(
  stack: HistoryStack,
  current: LedgerEntry[]
): { stack: HistoryStack; entries: LedgerEntry[] } | null {
  if (stack.past.length === 0) return null;
  const previous = stack.past[stack.past.length - 1];
  const nextPast = stack.past.slice(0, -1);
  const nextFuture = [cloneEntries(current), ...stack.future].slice(0, stack.limit);
  return {
    stack: { ...stack, past: nextPast, future: nextFuture },
    entries: cloneEntries(previous),
  };
}

export function redoHistory(
  stack: HistoryStack,
  current: LedgerEntry[]
): { stack: HistoryStack; entries: LedgerEntry[] } | null {
  if (stack.future.length === 0) return null;
  const next = stack.future[0];
  const nextFuture = stack.future.slice(1);
  const nextPast = [...stack.past, cloneEntries(current)].slice(-stack.limit);
  return {
    stack: { ...stack, past: nextPast, future: nextFuture },
    entries: cloneEntries(next),
  };
}
