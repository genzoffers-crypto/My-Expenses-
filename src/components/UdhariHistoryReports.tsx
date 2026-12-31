import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Copy,
  Download,
  History,
  Image as ImageIcon,
  MessageCircle,
  Phone,
  Printer,
  Redo2,
  Search,
  Share2,
  Trash2,
  Undo2,
  Users,
} from 'lucide-react';
import type { BookScope, CustomBook, EntryType, Language, LedgerEntry, PaymentMode } from '../types';
import {
  bsKey,
  formatBsDate,
  formatBsMonthYear,
  formatBsShort,
  formatRupees,
  getAccountingAdDate,
  getRecentBsMonths,
  getTodayBS,
  parseBsKey,
} from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import {
  buildCsvFromEntries,
  getMonthTotals,
  getProfitInsights,
  getUdhariSummaries,
  isCashIncome,
  validateRupeeAmount,
} from '../utils/ledger';
import { localizeText } from '../utils/localizeText';
import { buildSafeReminderLinks, getPaymentModeLabel } from '../utils/security';
import { generateMonthSharePng, triggerDownload } from '../utils/shareImage';
import { CategoryIcon, EmptyState, TopHeader } from './UI';

// 1. Udhari List & Person Khata Detail
export function UdhariScreen({
  entries,
  lang,
  selectedPerson,
  onSelectPerson,
  onRecordRepayment,
  onEditEntry,
  onBack,
  onToast,
}: {
  entries: LedgerEntry[];
  lang: Language;
  selectedPerson?: string;
  onSelectPerson: (person?: string) => void;
  onRecordRepayment: (personName: string, amount: number, isReceiving: boolean) => void;
  onEditEntry?: (entry: LedgerEntry) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}) {
  const s = getStrings(lang);
  const todayAd = getAccountingAdDate();
  const summaries = useMemo(() => getUdhariSummaries(entries, s.unnamedCredit), [entries, s.unnamedCredit]);
  const [repayStr, setRepayStr] = useState('');

  const active = selectedPerson ? summaries.find((u) => u.personName === selectedPerson) : undefined;

  if (active) {
    const personDisplay = localizeText(active.personName, lang);
    const shareText = `${personDisplay} (${s.udhariTitle})\n${
      active.netOwedToMe >= 0 ? s.youWillGet : s.youWillGive
    }: ${formatRupees(Math.abs(active.netOwedToMe), lang)}\n${active.entries
      .slice(0, 10)
      .map(
        (r) =>
          `${formatBsShort({ year: r.entry.bsYear, month: r.entry.bsMonth, day: r.entry.bsDay }, lang)} ${localizeText(r.entry.note, lang)}: ${formatRupees(r.entry.amount, lang)}`
      )
      .join('\n')}`;

    const handleShare = async () => {
      if (navigator.share) {
        try {
          await navigator.share({ text: shareText });
          return;
        } catch {
          // Fall back to clipboard
        }
      }
      await navigator.clipboard?.writeText(shareText);
      onToast(s.reminderCopied);
    };

    const reminderMsg =
      lang === 'ne'
        ? `नमस्ते ${personDisplay}, पसलको उधारी खातामा ${formatRupees(Math.abs(active.netOwedToMe), lang)} बाँकी छ। कृपया समयमा मिलान गरिदिनुहोला।`
        : lang === 'hi'
        ? `नमस्ते ${personDisplay}, दुकान के उधारी खाते में ${formatRupees(Math.abs(active.netOwedToMe), lang)} बाकी है।`
        : `Hi ${personDisplay}, your remaining balance in the shop ledger is ${formatRupees(Math.abs(active.netOwedToMe), lang)}.`;

    const safeLinks = buildSafeReminderLinks(active.phone, reminderMsg);
    const isOverdue = Boolean(active.netOwedToMe > 0 && active.earliestDueDate && active.earliestDueDate < todayAd);

    const handleReminder = async () => {
      await navigator.clipboard?.writeText(reminderMsg);
      onToast(s.reminderCopied);
    };

    return (
      <div className="min-h-dvh pb-[112px] bg-[var(--bg-canvas)] text-[var(--text-primary)] animate-fade-in">
        <div className="max-w-lg lg:max-w-3xl mx-auto">
          <TopHeader
            title={personDisplay}
            onBack={() => onSelectPerson(undefined)}
            backLabel={s.backBtn}
            rightAction={
              <button
                type="button"
                onClick={handleShare}
                aria-label={s.shareKhata}
                className="w-11 h-11 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center"
              >
                <Share2 className="w-5 h-5" />
              </button>
            }
          />

          <div className="px-4 space-y-4">
            <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 text-center">
              <p className="text-[13px] text-[var(--text-secondary)]">
                {active.netOwedToMe > 0 ? s.youWillGet : active.netOwedToMe < 0 ? s.youWillGive : s.settled}
                {isOverdue && (
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-red-500/15 text-[var(--accent-red)] text-[11px] font-bold">
                    {s.overdueLabel}
                  </span>
                )}
              </p>
              <p
                className={`text-[34px] font-bold tabular-nums mt-1 ${
                  active.netOwedToMe > 0
                    ? 'text-[var(--accent-green)]'
                    : active.netOwedToMe < 0
                    ? 'text-[var(--accent-red)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {formatRupees(Math.abs(active.netOwedToMe), lang)}
              </p>
              {(active.phone || active.earliestDueDate) && (
                <p className="text-[12px] text-[var(--text-muted)] mt-1 tabular-nums">
                  {active.phone ? active.phone : ''}
                  {active.phone && active.earliestDueDate ? ' · ' : ''}
                  {active.earliestDueDate ? `${s.dueDateOptional.split(' (')[0]}: ${active.earliestDueDate}` : ''}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5 mt-4">
                <button
                  type="button"
                  onClick={handleShare}
                  className="min-h-[46px] rounded-xl bg-[var(--bg-tile)] text-[14px] font-semibold"
                >
                  {s.shareKhata}
                </button>
                <button
                  type="button"
                  onClick={handleReminder}
                  className="min-h-[46px] rounded-xl bg-[var(--bg-tile)] text-[14px] font-semibold"
                >
                  {s.sendReminder}
                </button>
              </div>

              {safeLinks && active.netOwedToMe !== 0 && (
                <div className="grid grid-cols-3 gap-2 mt-2.5">
                  <a
                    href={safeLinks.telUrl}
                    className="min-h-[42px] rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[12.5px] font-semibold flex items-center justify-center gap-1"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{s.callCustomer}</span>
                  </a>
                  <a
                    href={safeLinks.smsUrl}
                    className="min-h-[42px] rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[12.5px] font-semibold flex items-center justify-center gap-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{s.smsReminder}</span>
                  </a>
                  <a
                    href={safeLinks.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] rounded-xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[12.5px] font-semibold flex items-center justify-center gap-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{s.whatsappReminder}</span>
                  </a>
                </div>
              )}
            </div>

            {/* Partial Repayment Form */}
            {active.netOwedToMe !== 0 && (
              <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
                <p className="text-[14px] font-bold">{s.recordRepayment}</p>
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={repayStr}
                    onChange={(e) => setRepayStr(e.target.value)}
                    placeholder={s.repaymentAmount}
                    className="flex-1 min-w-0 w-full min-h-[48px] px-4 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[15px] font-semibold tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={!validateRupeeAmount(repayStr).valid}
                    onClick={() => {
                      const check = validateRupeeAmount(repayStr);
                      if (!check.valid) return;
                      onRecordRepayment(active.personName, check.amount, active.netOwedToMe > 0);
                      setRepayStr('');
                    }}
                    className="shrink-0 min-h-[48px] px-5 rounded-xl bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] text-[14px] font-semibold whitespace-nowrap active:scale-[0.98] transition-transform disabled:opacity-40"
                  >
                    {s.save}
                  </button>
                </div>
              </div>
            )}

            {/* Person Register Rows */}
            <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
              <div className="grid grid-cols-12 text-[11px] font-semibold text-[var(--text-muted)] bg-[var(--bg-tile)] px-4 py-2.5 border-b border-[var(--border-hairline)]">
                <span className="col-span-3">{s.registerDate}</span>
                <span className="col-span-4">{s.registerParticular}</span>
                <span className="col-span-2 text-right">{s.amount}</span>
                <span className="col-span-3 text-right">{s.registerBalance}</span>
              </div>
              {active.entries.map(({ entry, balanceAfter }) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onEditEntry?.(entry)}
                  className="w-full grid grid-cols-12 text-[13px] px-4 py-3 border-b last:border-b-0 border-[var(--border-hairline)] items-center tabular-nums text-left active:bg-[var(--bg-tile)]"
                >
                  <span className="col-span-3 text-[var(--text-muted)] truncate">
                    {formatBsShort({ year: entry.bsYear, month: entry.bsMonth, day: entry.bsDay }, lang)}
                  </span>
                  <span className="col-span-4 font-medium truncate">{localizeText(entry.note, lang)}</span>
                  <span className="col-span-2 text-right font-semibold">{formatRupees(entry.amount, lang)}</span>
                  <span className="col-span-3 text-right font-bold">{formatRupees(Math.abs(balanceAfter), lang)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh pb-[112px] bg-[var(--bg-canvas)] text-[var(--text-primary)] animate-fade-in">
      <div className="max-w-lg lg:max-w-3xl mx-auto">
        <TopHeader title={s.udhariTitle} onBack={onBack} backLabel={s.backBtn} />
        <div className="px-4 space-y-3">
          {summaries.length === 0 ? (
            <EmptyState title={s.noUdhariYet} icon={<Users className="w-6 h-6" />} />
          ) : (
            summaries.map((u) => (
              <button
                key={u.personName}
                type="button"
                onClick={() => onSelectPerson(u.personName)}
                className="w-full min-h-[70px] px-4 py-3 rounded-2xl card-clean flex items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0">
                  <p className="text-[16px] font-semibold truncate">{localizeText(u.personName, lang)}</p>
                  <p className="text-[12px] text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <span>{u.netOwedToMe > 0 ? s.youWillGet : u.netOwedToMe < 0 ? s.youWillGive : s.settled}</span>
                    {u.netOwedToMe > 0 && u.earliestDueDate && u.earliestDueDate < todayAd && (
                      <span className="px-1.5 py-0.5 rounded-full bg-red-500/15 text-[var(--accent-red)] text-[10px] font-bold">
                        {s.overdueLabel}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[17px] font-bold tabular-nums ${
                      u.netOwedToMe > 0
                        ? 'text-[var(--accent-green)]'
                        : u.netOwedToMe < 0
                        ? 'text-[var(--accent-red)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {formatRupees(Math.abs(u.netOwedToMe), lang)}
                  </span>
                  <ChevronRight className="w-5 h-5 text-[var(--text-muted)]" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// 2. Full History & Search Screen (grouped by day with subtotals & sort)
export function HistoryScreen({
  entries,
  books,
  lang,
  canUndo = false,
  canRedo = false,
  recycleBinCount = 0,
  onUndo,
  onRedo,
  onOpenRecycleBin,
  onOpenActivityLog,
  onBack,
  onEdit,
  onDelete,
  onDuplicate,
}: {
  entries: LedgerEntry[];
  books?: CustomBook[];
  lang: Language;
  canUndo?: boolean;
  canRedo?: boolean;
  recycleBinCount?: number;
  onUndo?: () => void;
  onRedo?: () => void;
  onOpenRecycleBin?: () => void;
  onOpenActivityLog?: () => void;
  onBack: () => void;
  onEdit: (entry: LedgerEntry) => void;
  onDelete: (entry: LedgerEntry) => void;
  onDuplicate: (entry: LedgerEntry) => void;
}) {
  const s = getStrings(lang);
  const bookList: CustomBook[] =
    books && books.length > 0
      ? books
      : [
          { id: 'shop', name: s.shop, isDefault: true },
          { id: 'home', name: s.homeScope },
        ];
  const [query, setQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | BookScope>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | EntryType>('all');
  const [modeFilter, setModeFilter] = useState<'all' | PaymentMode>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'high' | 'low'>('newest');

  const hasExtraFilters =
    scopeFilter !== 'all' || typeFilter !== 'all' || modeFilter !== 'all' || Boolean(fromDate) || Boolean(toDate);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = entries.filter((e) => {
      if (scopeFilter !== 'all' && e.scope !== scopeFilter) return false;
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      if (modeFilter !== 'all' && (e.paymentMode || 'cash') !== modeFilter) return false;
      if (fromDate && e.adDate < fromDate) return false;
      if (toDate && e.adDate > toDate) return false;
      if (!q) return true;
      return (
        localizeText(e.note, lang).toLowerCase().includes(q) ||
        e.note.toLowerCase().includes(q) ||
        localizeText(e.personName, lang).toLowerCase().includes(q) ||
        (e.personName || '').toLowerCase().includes(q) ||
        (e.personPhone || '').toLowerCase().includes(q) ||
        s.categories[e.category].toLowerCase().includes(q) ||
        String(e.amount).includes(q)
      );
    });
    return list.sort((a, b) => {
      if (sortBy === 'oldest') return a.adDate.localeCompare(b.adDate) || a.createdAt - b.createdAt;
      if (sortBy === 'high') return b.amount - a.amount;
      if (sortBy === 'low') return a.amount - b.amount;
      return b.adDate.localeCompare(a.adDate) || b.createdAt - a.createdAt;
    });
  }, [entries, query, scopeFilter, typeFilter, modeFilter, fromDate, toDate, sortBy, s.categories, lang]);

  const grouped = useMemo(() => {
    const map = new Map<string, LedgerEntry[]>();
    for (const e of filtered) {
      const arr = map.get(e.adDate) || [];
      arr.push(e);
      map.set(e.adDate, arr);
    }
    return [...map.entries()];
  }, [filtered]);

  const searchTotalNet = filtered.reduce(
    (sum, e) => sum + (isCashIncome(e) ? e.amount : e.type === 'expense' || e.type === 'udhari_repaid_out' ? -e.amount : 0),
    0
  );

  return (
    <div className="min-h-dvh pb-[112px] bg-[var(--bg-canvas)] text-[var(--text-primary)] animate-fade-in">
      <div className="max-w-lg lg:max-w-4xl mx-auto">
        <TopHeader
          title={s.historyTitle}
          onBack={onBack}
          backLabel={s.backBtn}
          rightAction={
            (onUndo || onRedo || onOpenRecycleBin || onOpenActivityLog) ? (
              <div className="flex items-center gap-1.5">
                {onUndo && (
                  <button
                    type="button"
                    disabled={!canUndo}
                    onClick={onUndo}
                    aria-label={s.undo}
                    className="w-10 h-10 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center disabled:opacity-35"
                  >
                    <Undo2 className="w-4 h-4" strokeWidth={2} />
                  </button>
                )}
                {onRedo && (
                  <button
                    type="button"
                    disabled={!canRedo}
                    onClick={onRedo}
                    aria-label={s.redo}
                    className="w-10 h-10 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center disabled:opacity-35"
                  >
                    <Redo2 className="w-4 h-4" strokeWidth={2} />
                  </button>
                )}
                {onOpenActivityLog && (
                  <button
                    type="button"
                    onClick={onOpenActivityLog}
                    aria-label={s.activityLogTitle}
                    className="w-10 h-10 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center"
                  >
                    <History className="w-4 h-4" strokeWidth={2} />
                  </button>
                )}
                {onOpenRecycleBin && (
                  <button
                    type="button"
                    onClick={onOpenRecycleBin}
                    aria-label={s.recycleBinTitle}
                    className="relative w-10 h-10 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={2} />
                    {recycleBinCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--accent-red)] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                        {recycleBinCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
            ) : undefined
          }
        />

        <div className="px-4 space-y-3">
          <div className="relative">
            <Search className="w-5 h-5 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={s.searchPlaceholder}
              className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[15px]"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
              {([{ id: 'all', label: s.filterAll }, ...bookList.map((b) => ({ id: b.id, label: b.name }))] as const).map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setScopeFilter(sc.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-[13px] font-semibold whitespace-nowrap shrink-0 border ${
                    scopeFilter === sc.id
                      ? 'bg-[var(--accent-forest)] text-white border-transparent'
                      : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
            <select
              aria-label="Sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="shrink-0 min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] font-semibold"
            >
              <option value="newest">{s.sortNewest}</option>
              <option value="oldest">{s.sortOldest}</option>
              <option value="high">{s.sortHigh}</option>
              <option value="low">{s.sortLow}</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label={s.filterType}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | EntryType)}
              className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] font-semibold"
            >
              <option value="all">{s.filterType}: {s.filterAll}</option>
              <option value="income">{s.moneyIn}</option>
              <option value="expense">{s.moneyOut}</option>
              <option value="udhari_given">{s.udhariGiven}</option>
              <option value="udhari_taken">{s.udhariTaken}</option>
              <option value="udhari_repaid_in">{s.udhariRepaidIn}</option>
              <option value="udhari_repaid_out">{s.udhariRepaidOut}</option>
            </select>
            <select
              aria-label={s.filterPayment}
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as 'all' | PaymentMode)}
              className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] font-semibold"
            >
              <option value="all">{s.filterPayment}: {s.filterAll}</option>
              {(['cash', 'qr', 'wallet', 'bank'] as PaymentMode[]).map((m) => (
                <option key={m} value={m}>{getPaymentModeLabel(m, lang)}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="sr-only">{s.filterFrom}</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label={s.filterFrom}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] tabular-nums"
              />
            </label>
            <label className="block">
              <span className="sr-only">{s.filterTo}</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label={s.filterTo}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] tabular-nums"
              />
            </label>
          </div>

          {hasExtraFilters && (
            <button
              type="button"
              onClick={() => {
                setScopeFilter('all');
                setTypeFilter('all');
                setModeFilter('all');
                setFromDate('');
                setToDate('');
              }}
              className="text-[12.5px] font-semibold text-[var(--accent-blue)] px-1"
            >
              {s.clearFilters}
            </button>
          )}

          <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-[var(--bg-insight)] border border-[var(--border-hairline)] text-[14px]">
            <span className="text-[var(--text-secondary)]">{s.searchTotal}</span>
            <span className="font-bold tabular-nums">{formatRupees(searchTotalNet, lang)}</span>
          </div>

          {grouped.length === 0 ? (
            <EmptyState title={s.noEntriesYet} />
          ) : (
            grouped.map(([adDate, items]) => {
              const first = items[0];
              const sub = items.reduce(
                (acc, e) => acc + (isCashIncome(e) ? e.amount : e.type === 'expense' || e.type === 'udhari_repaid_out' ? -e.amount : 0),
                0
              );
              return (
                <section key={adDate} className="space-y-2">
                  <div className="flex items-center justify-between px-2 pt-2 text-[13px] font-semibold text-[var(--text-secondary)]">
                    <span>{formatBsDate({ year: first.bsYear, month: first.bsMonth, day: first.bsDay }, lang)}</span>
                    <span className="tabular-nums">{s.daySubtotal}: {formatRupees(sub, lang)}</span>
                  </div>
                  <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                    {items.map((e) => (
                      <div key={e.id} className="px-4 py-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(e)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <div className="w-10 h-10 rounded-full bg-[var(--bg-tile)] flex items-center justify-center shrink-0">
                            <CategoryIcon category={e.category} className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold truncate flex items-center gap-1.5">
                              <span className="truncate">{localizeText(e.note, lang)}</span>
                              {e.receiptId && (
                                <ImageIcon className="w-3.5 h-3.5 text-[var(--accent-blue)] shrink-0" aria-label={s.receiptPhoto} />
                              )}
                            </p>
                            <p className="text-[12px] text-[var(--text-muted)] truncate">
                              {s.categories[e.category]}
                              {e.paymentMode && e.paymentMode !== 'cash'
                                ? ` · ${getPaymentModeLabel(e.paymentMode, lang)}`
                                : ''}
                              {e.personName ? ` · ${localizeText(e.personName, lang)}` : ''}
                            </p>
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className={`text-[14px] font-bold tabular-nums mr-1 ${
                              isCashIncome(e) ? 'text-[var(--accent-green)]' : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {formatRupees(e.amount, lang)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDuplicate(e)}
                            aria-label={s.duplicate}
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-tile)]"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(e)}
                            aria-label={s.delete}
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--accent-red)] hover:bg-red-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

// 3. Month Report & 30-Day Report Screen
export function MonthReportScreen({
  entries,
  shopName,
  lang,
  initialBsKey,
  isThirtyDay = false,
  onBack,
  onToast,
}: {
  entries: LedgerEntry[];
  shopName: string;
  lang: Language;
  initialBsKey?: string;
  isThirtyDay?: boolean;
  onBack: () => void;
  onToast: (msg: string) => void;
}) {
  const s = getStrings(lang);
  const todayBs = getTodayBS();
  const [selectedKey, setSelectedKey] = useState(initialBsKey || bsKey(todayBs.year, todayBs.month));
  const { year, month } = parseBsKey(selectedKey);
  const monthOptions = getRecentBsMonths(todayBs.year, todayBs.month, 12).reverse();

  const stats = useMemo(() => {
    if (!isThirtyDay) {
      return {
        ...getMonthTotals(entries, year, month, 'shop'),
        profit: getProfitInsights(entries, year, month, 'shop').totalProfit,
      };
    }
    const cutoff = Date.now() - 30 * 86400000;
    const recent = entries.filter((e) => e.scope === 'shop' && e.createdAt >= cutoff);
    const income = recent.filter((e) => isCashIncome(e)).reduce((a, b) => a + b.amount, 0);
    const expense = recent
      .filter((e) => e.type === 'expense' || e.type === 'udhari_repaid_out')
      .reduce((a, b) => a + b.amount, 0);
    const udhariGiven = recent.filter((e) => e.type === 'udhari_given').reduce((a, b) => a + b.amount, 0);
    const profit = recent
      .filter((e) => e.type === 'income' && typeof e.costPrice === 'number')
      .reduce((a, e) => a + (e.amount - (e.costPrice || 0) * (e.quantity || 1)), 0);
    return { income, expense, net: income - expense, udhariGiven, profit };
  }, [entries, year, month, isThirtyDay]);

  const title = isThirtyDay ? s.report30Title : s.monthReportTitle;
  const periodLabel = isThirtyDay ? s.report30Title : formatBsMonthYear(year, month, lang);

  const shareText = `${shopName} · ${periodLabel}\n${s.totalIncome}: ${formatRupees(stats.income, lang)}\n${s.totalSpent}: ${formatRupees(stats.expense, lang)}\n${s.udhariGiven}: ${formatRupees(stats.udhariGiven, lang)}\n${s.netBalance}: ${formatRupees(stats.net, lang)}\n${s.totalProfit}: ${formatRupees(stats.profit, lang)}`;

  const handleExportPng = async () => {
    const blob = await generateMonthSharePng({
      shopName,
      bsYear: year,
      bsMonth: month,
      income: stats.income,
      expense: stats.expense,
      udhariGiven: stats.udhariGiven,
      net: stats.net,
      profit: stats.profit,
      lang,
    });
    if (blob) {
      triggerDownload(blob, `dukaan-khata-${selectedKey}.png`);
      onToast(s.backupDone);
    }
  };

  return (
    <div className="min-h-dvh pb-[112px] bg-[var(--bg-canvas)] text-[var(--text-primary)] animate-fade-in">
      <div className="max-w-lg lg:max-w-3xl mx-auto">
        <TopHeader title={title} onBack={onBack} backLabel={s.backBtn} />

        <div className="px-4 space-y-4">
          {!isThirtyDay && (
            <select
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[16px] font-bold"
            >
              {monthOptions.map((m) => (
                <option key={m.key} value={m.key}>
                  {formatBsMonthYear(m.year, m.month, lang)}
                </option>
              ))}
            </select>
          )}

          <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
            {[
              { label: s.totalIncome, val: stats.income, color: 'text-[var(--accent-green)]' },
              { label: s.totalSpent, val: stats.expense, color: 'text-[var(--accent-red)]' },
              { label: s.udhariGiven, val: stats.udhariGiven, color: 'text-[var(--accent-amber)]' },
              {
                label: s.netBalance,
                val: stats.net,
                color: stats.net > 0 ? 'text-[var(--accent-green)]' : stats.net < 0 ? 'text-[var(--accent-red)]' : 'text-[var(--text-primary)]',
              },
              {
                label: s.totalProfit,
                val: stats.profit,
                color: stats.profit > 0 ? 'text-[var(--accent-green)]' : stats.profit < 0 ? 'text-[var(--accent-red)]' : 'text-[var(--text-primary)]',
              },
            ].map((row) => (
              <div key={row.label} className="px-5 py-4 flex items-center justify-between">
                <span className="text-[15px] text-[var(--text-secondary)]">{row.label}</span>
                <span className={`text-[20px] font-bold tabular-nums ${row.color}`}>
                  {formatRupees(row.val, lang)}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 no-print">
            <button
              type="button"
              onClick={handleExportPng}
              className="min-h-[52px] rounded-2xl bg-[var(--accent-forest)] text-white text-[14px] font-semibold flex items-center justify-center gap-2"
            >
              <ImageIcon className="w-5 h-5" />
              <span>{s.exportPng}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                if (navigator.share) {
                  try {
                    await navigator.share({ text: shareText });
                    return;
                  } catch {
                    // Fallback
                  }
                }
                await navigator.clipboard?.writeText(shareText);
                onToast(s.reminderCopied);
              }}
              className="min-h-[52px] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[14px] font-semibold flex items-center justify-center gap-2"
            >
              <Share2 className="w-5 h-5" />
              <span>{s.exportText}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const csv = buildCsvFromEntries(
                  entries.filter((e) => isThirtyDay || (e.bsYear === year && e.bsMonth === month))
                );
                triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `dukaan-khata-${selectedKey}.csv`);
                onToast(s.backupDone);
              }}
              className="min-h-[52px] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[14px] font-semibold flex items-center justify-center gap-2"
            >
              <Download className="w-5 h-5" />
              <span>{s.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[52px] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[14px] font-semibold flex items-center justify-center gap-2"
            >
              <Printer className="w-5 h-5" />
              <span>{s.exportPdf}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
