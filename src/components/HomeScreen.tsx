import React from 'react';
import {
  ArrowDown,
  ArrowRight,
  Bell,
  BookOpen,
  Camera,
  ChevronRight,
  Clock,
  Mic,
  Plus,
  TrendingDown,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react';
import type { AppRoute, AppSettings, BookScope, LedgerEntry, MonthlyReportRecord, QueueItem } from '../types';
import { getBookName, getBooks, getCurrencyPreset } from '../utils/books';
import {
  formatBsMonthYear,
  formatPercent,
  formatRelativeBsDate,
  formatRupees,
  getAccountingAdDate,
  getTodayBS,
  shiftBsMonth,
} from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import {
  getCashInHand,
  getCategoryBreakdown,
  getDailyIncomeCurve,
  getDigitalTotals,
  getMonthDeltaPct,
  getMonthTotals,
  getProfitLossSummary,
  getTodayTotal,
  getUdhariSummaries,
  isCashIncome,
} from '../utils/ledger';
import { getCurrentHHMM, parseMinutesHHMM } from '../utils/notifications';
import { getDisplayGreeting, localizeText } from '../utils/localizeText';
import { IncomeAreaChart } from './Charts';
import { CategoryIcon, CountUpRupees, EmptyState, ShopAvatar } from './UI';

export function HomeScreen({
  entries,
  queue,
  settings,
  activeBook,
  onSelectBook,
  unreadNotifications,
  isOnline,
  onNavigate,
  onOpenAdd,
  onOpenCapture,
  onOpenEntry,
  onOpenNotifications,
  completedReport,
  onDismissRollover,
}: {
  entries: LedgerEntry[];
  queue: QueueItem[];
  settings: AppSettings;
  activeBook?: BookScope;
  onSelectBook?: (bookId: BookScope) => void;
  unreadNotifications: number;
  isOnline: boolean;
  onNavigate: (route: AppRoute) => void;
  onOpenAdd: (defaultType?: 'income' | 'expense') => void;
  onOpenCapture: (kind: 'camera' | 'voice' | 'upload') => void;
  onOpenEntry: (entry: LedgerEntry) => void;
  onOpenNotifications: () => void;
  completedReport?: MonthlyReportRecord | null;
  onDismissRollover?: () => void;
}) {
  const lang = settings.language;
  const s = getStrings(lang);
  const books = getBooks(settings, lang);
  const primaryBookId = books[0]?.id || 'shop';
  const activeScope = activeBook && books.some((b) => b.id === activeBook) ? activeBook : primaryBookId;
  const currency = getCurrencyPreset(settings.currencyCode);
  const greeting = getDisplayGreeting(settings);
  const todayAd = getAccountingAdDate();
  const todayBs = getTodayBS();
  const prevMonth = shiftBsMonth(todayBs.year, todayBs.month, -1);

  const monthTotals = getMonthTotals(entries, todayBs.year, todayBs.month, activeScope);
  const prevTotals = getMonthTotals(entries, prevMonth.year, prevMonth.month, activeScope);
  const todayTotals = getTodayTotal(entries, todayAd, activeScope);
  const cashInHand = getCashInHand(entries, settings.openingBalance);
  const digital = getDigitalTotals(entries, activeScope);
  const deltaPct = getMonthDeltaPct(monthTotals.income, prevTotals.income);
  const pl = getProfitLossSummary(monthTotals.income, monthTotals.expense);
  const nowMin = parseMinutesHHMM(getCurrentHHMM());
  const dailyTargetMin = parseMinutesHHMM(settings.reminders.dailyTime || '20:00');
  const showDailyBanner =
    settings.reminders.dailyEnabled &&
    todayTotals.count === 0 &&
    nowMin >= 0 &&
    dailyTargetMin >= 0 &&
    nowMin >= dailyTargetMin;

  const plLabel =
    pl.status === 'profit'
      ? `${s.profitLabel} +${formatPercent(Math.abs(pl.pct ?? 0), lang)}`
      : pl.status === 'loss'
      ? `${s.lossLabel} -${formatPercent(Math.abs(pl.pct ?? 0), lang)}`
      : pl.status === 'even'
      ? `${s.evenLabel} ${formatPercent(0, lang)}`
      : null;

  const topExpenses = getCategoryBreakdown(entries, todayBs.year, todayBs.month, activeScope, 'expense').slice(0, 4);
  const incomeCurve = getDailyIncomeCurve(entries, todayBs.year, todayBs.month, activeScope);
  const recentEntries = [...entries]
    .sort((a, b) => {
      if (a.adDate !== b.adDate) return b.adDate.localeCompare(a.adDate);
      return b.createdAt - a.createdAt;
    })
    .slice(0, 6);

  const waitingQueue = queue.filter(
    (q) => q.status === 'waiting' || q.status === 'sending' || q.status === 'retrying' || q.status === 'failed'
  );
  const udhariTotalOwed = getUdhariSummaries(entries, s.unnamedCredit)
    .filter((u) => u.netOwedToMe > 0)
    .reduce((sum, u) => sum + u.netOwedToMe, 0);

  return (
    <div className="min-h-dvh pb-[112px] bg-[var(--bg-canvas)] animate-fade-in">
      <div className="max-w-lg lg:max-w-4xl mx-auto">
        {/* Top Hero + Dark Quick Action Band */}
        <div className="bg-[var(--bg-recessed)] lg:rounded-b-[36px] lg:overflow-hidden">
          {/* Hero Balance Card with Concave Notch Curve */}
          <section className="relative bg-[var(--bg-hero)] text-[var(--text-primary)] px-5 pt-safe pb-3">
            {/* Top Row: Two-line Greeting + Tappable Avatar + Bell */}
            <div className="flex items-start justify-between gap-3 pt-2">
              <div className="min-w-0 pt-0.5">
                <p className="text-[17px] leading-[1.38] text-[var(--text-primary)]">
                  <span className="font-bold">{greeting.title}</span>{' '}
                  <span className="font-normal text-[var(--text-secondary)]">
                    {greeting.subtitle.split(' ').slice(0, 1).join(' ')}
                  </span>
                </p>
                <p className="text-[15.5px] font-normal text-[var(--text-secondary)] leading-[1.4] truncate">
                  {greeting.subtitle.split(' ').slice(1).join(' ')}
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'settings', section: 'shop' })}
                  aria-label={s.profilePhoto}
                  className="rounded-full ring-1 ring-black/5 dark:ring-[var(--border-hairline)] active:scale-95 transition-transform focus-visible:outline-2"
                >
                  <ShopAvatar
                    name={localizeText(settings.ownerName, lang) || s.appName}
                    avatarUrl={settings.avatarDataUrl}
                    size="md"
                  />
                </button>
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  aria-label={s.notifications}
                  className="relative w-11 h-11 rounded-full flex items-center justify-center bg-white/85 dark:bg-[var(--bg-tile)] border border-black/[0.04] dark:border-[var(--border-hairline)] text-[var(--text-primary)] active:scale-95 transition-transform shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                >
                  <Bell className="w-5 h-5" strokeWidth={2} />
                  {unreadNotifications > 0 && (
                    <span
                      className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-[var(--bg-hero)]"
                    >
                      {unreadNotifications > 9 ? '9+' : unreadNotifications}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Clean Flat Balance Heading (zero capsule / zero pill / zero glass opacity) */}
            <div className="mt-6 flex flex-col items-center text-center">
              <span className="text-[12px] font-semibold tracking-[0.12em] uppercase text-[var(--text-muted)]">
                {currency.code}
                {books.length > 2 ? ` · ${getBookName(activeScope, settings, lang)}` : ''}
              </span>

              {/* Giant Hero Balance */}
              <div className="mt-3">
                <CountUpRupees
                  amount={monthTotals.income}
                  lang={lang}
                  className="text-[clamp(2.55rem,11vw,3.65rem)] font-bold tracking-tight text-[var(--text-primary)] leading-none"
                />
              </div>

              {/* Quiet Single-Line Context Row */}
              <p className="mt-2.5 text-[12px] text-[var(--text-secondary)] tabular-nums truncate max-w-full">
                {formatBsMonthYear(todayBs.year, todayBs.month, lang)}
                <span aria-hidden="true"> · </span>
                {s.todayTotal}: {formatRupees(todayTotals.net, lang)}
                <span aria-hidden="true"> · </span>
                {s.cashInHand}: {formatRupees(cashInHand, lang)}
              </p>
              {digital.total !== 0 && (
                <p className="mt-1 text-[11.5px] font-medium text-[var(--text-secondary)] tabular-nums truncate max-w-full">
                  {s.digitalBalances}: {formatRupees(digital.total, lang)}
                </p>
              )}
            </div>
          </section>

          {/* Concave Bottom Hero Curve + Floating Profit/Loss % Badge */}
          <div className="relative w-full h-[40px] bg-[var(--bg-recessed)] -mt-[1px]">
            <svg
              viewBox="0 0 390 40"
              preserveAspectRatio="none"
              className="w-full h-full block"
              aria-hidden="true"
            >
              <path
                d={
                  plLabel
                    ? 'M0,0 L390,0 L390,4 C390,22 376,34 356,34 L276,34 C252,34 244,10 222,8 L168,8 C146,10 138,34 114,34 L34,34 C14,34 0,22 0,4 Z'
                    : 'M0,0 L390,0 L390,4 C390,22 376,34 356,34 L34,34 C14,34 0,22 0,4 Z'
                }
                fill="var(--bg-hero)"
              />
            </svg>
            {plLabel && (
              <div className="absolute left-1/2 top-[22px] -translate-x-1/2 -translate-y-1/2 z-10">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12.5px] font-semibold tabular-nums whitespace-nowrap shadow-xs ${
                    pl.status === 'profit'
                      ? 'bg-[#469B1E] text-white'
                      : pl.status === 'loss'
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-[#3F3F46] text-white'
                  }`}
                >
                  {pl.status === 'profit' ? (
                    <TrendingUp className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                  ) : pl.status === 'loss' ? (
                    <TrendingDown className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                  ) : null}
                  <span>{plLabel}</span>
                </span>
              </div>
            )}
          </div>

          {/* Quick Action Band: Camera | Mic | Upload */}
          <div className="px-4 pt-4 pb-4 bg-[var(--bg-recessed)]">
            <div className="flex items-stretch gap-2.5 max-w-md mx-auto">
              <button
                type="button"
                onClick={() => onOpenCapture('camera')}
                className="flex-1 min-h-[54px] px-3 rounded-[15px] bg-[#2B2C32] hover:bg-[#36373E] text-[#F4F4F6] dark:bg-[#E8EAF0] dark:hover:bg-[#DCE0E8] dark:text-[#111113] text-[14.5px] font-semibold flex items-center justify-center gap-2 whitespace-nowrap active:scale-[0.98] transition-all"
              >
                <span className="truncate">{s.camera}</span>
                <Camera className="w-[18px] h-[18px] shrink-0" strokeWidth={1.9} />
              </button>

              <button
                type="button"
                onClick={() => onOpenCapture('voice')}
                aria-label={s.voice}
                className="w-[58px] min-h-[54px] shrink-0 rounded-[15px] bg-[#E8EAF0] hover:bg-white text-[#111113] dark:bg-[#111113] dark:hover:bg-[#26262D] dark:text-white flex items-center justify-center active:scale-[0.96] transition-all shadow-sm"
              >
                <Mic className="w-[22px] h-[22px]" strokeWidth={2.1} />
              </button>

              <button
                type="button"
                onClick={() => onOpenCapture('upload')}
                className="flex-1 min-h-[54px] px-3 rounded-[15px] bg-[#2B2C32] hover:bg-[#36373E] text-[#F4F4F6] dark:bg-[#E8EAF0] dark:hover:bg-[#DCE0E8] dark:text-[#111113] text-[14.5px] font-semibold flex items-center justify-center gap-2 whitespace-nowrap active:scale-[0.98] transition-all"
              >
                <Upload className="w-[18px] h-[18px] shrink-0" strokeWidth={1.9} />
                <span className="truncate">{s.upload}</span>
              </button>
            </div>
          </div>
          {/* Curved Lower Sheet Top Valley */}
          <div className="relative w-full h-[30px] -mb-[1px] bg-[var(--bg-recessed)]">
            <svg
              viewBox="0 0 390 30"
              preserveAspectRatio="none"
              className="w-full h-full block"
              aria-hidden="true"
            >
              <path
                d="M0,30 L0,26 C0,10 14,2 34,2 L134,2 C154,2 162,20 182,20 L208,20 C228,20 236,2 256,2 L356,2 C376,2 390,10 390,26 L390,30 Z"
                fill="var(--bg-canvas)"
              />
            </svg>
            <div
              className="absolute left-1/2 top-[7px] -translate-x-1/2 w-9 h-[4px] rounded-full bg-[#6B6D75]/80 dark:bg-[#B4B6BE]"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Lower Main Sheet Content */}
        <div className="relative bg-[var(--bg-canvas)] px-4 pt-1 pb-6 space-y-5">

          {/* Status / Queue Strip */}
          {!isOnline && (
            <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)]">
              <Clock className="w-4 h-4 text-[var(--accent-amber)] shrink-0" />
              <span className="flex-1">{s.offlineNote}</span>
            </div>
          )}

          {/* Monthly Rollover Completed Banner */}
          {completedReport && (() => {
            const [ry, rm] = completedReport.bsKey.split('-').map(Number);
            const doneMonthName = formatBsMonthYear(ry, rm, lang);
            const curMonthName = formatBsMonthYear(todayBs.year, todayBs.month, lang);
            return (
              <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2.5">
                <div className="space-y-0.5">
                  <p className="text-[14.5px] font-bold text-[var(--text-primary)]">
                    {s.monthCompletedTitle.replace('{m}', doneMonthName)}
                  </p>
                  <p className="text-[12.5px] text-[var(--text-secondary)] leading-snug">
                    {s.monthCompletedBody.replace('{cur}', curMonthName)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'month_report', bsKey: completedReport.bsKey })}
                    className="min-h-[38px] px-3.5 rounded-lg bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] text-[12.5px] font-semibold"
                  >
                    {s.viewReportBtn}
                  </button>
                  {onDismissRollover && (
                    <button
                      type="button"
                      onClick={onDismissRollover}
                      className="min-h-[38px] px-3.5 rounded-lg bg-[var(--bg-tile)] text-[var(--text-secondary)] text-[12.5px] font-semibold"
                    >
                      {s.closeBtn}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {showDailyBanner && (
            <button
              type="button"
              onClick={() => onOpenAdd('income')}
              className="w-full min-h-[50px] flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-left active:scale-[0.99] transition-transform"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Bell className="w-4 h-4 text-[var(--accent-blue)] shrink-0" />
                <span className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                  {s.dailyReminderBanner}
                </span>
              </div>
              <span className="text-[12.5px] font-semibold text-[var(--accent-blue)] whitespace-nowrap shrink-0">
                {s.addEntry}
              </span>
            </button>
          )}

          {waitingQueue.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate({ name: 'queue' })}
              className="w-full min-h-[52px] flex items-center justify-between gap-3 px-4 py-3 rounded-2xl card-clean text-left active:scale-[0.99] transition-transform"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Clock className="w-5 h-5 text-[var(--accent-amber)] shrink-0" />
                <span className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                  {s.queueWaitingBanner} ({waitingQueue.length})
                </span>
              </div>
              <ChevronRight className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
            </button>
          )}

          {books.length > 2 && onSelectBook && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1">
              {books.map((b) => {
                const selected = activeScope === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onSelectBook(b.id)}
                    className={`min-h-[34px] px-3.5 rounded-lg text-[12.5px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      selected
                        ? 'bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] border-transparent'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {b.name}
                  </button>
                );
              })}
            </div>
          )}

          {/* SIDE-BY-SIDE 2-Column Split EVEN ON MOBILE (Exact match to home.jpeg!) */}
          <div className="grid grid-cols-2 gap-3 items-stretch">
            {/* LEFT: Most Expenses 2x2 Grid */}
            <div className="flex flex-col min-w-0">
              <h2 className="text-[15px] font-bold text-[var(--text-primary)] mb-2.5 px-0.5 truncate">
                {s.mostExpenses}
              </h2>
              {topExpenses.length === 0 ? (
                <div className="flex-1 rounded-[22px] card-clean p-3 flex items-center justify-center text-center text-[12px] text-[var(--text-muted)]">
                  {s.noInsightData}
                </div>
              ) : (
                <div className="grid grid-cols-2 grid-rows-2 gap-2 flex-1 content-start">
                  {topExpenses.map((slice) => (
                    <button
                      key={slice.category}
                      type="button"
                      onClick={() => onNavigate({ name: 'insights', tab: 'expense' })}
                      className="text-left p-2.5 rounded-[18px] card-clean flex flex-col justify-between min-h-[82px] hover:bg-[var(--bg-tile)] active:scale-[0.97] transition-all min-w-0"
                    >
                      <div className="text-[var(--text-primary)]">
                        <CategoryIcon category={slice.category} className="w-[18px] h-[18px]" />
                      </div>
                      <div className="mt-2 min-w-0">
                        <p className="text-[10.5px] leading-tight text-[var(--text-secondary)] truncate">
                          {s.categories[slice.category]}
                        </p>
                        <p className="text-[13px] font-bold text-[var(--text-primary)] tabular-nums mt-0.5 truncate">
                          {formatRupees(slice.amount, lang)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* RIGHT: Your Income Curve Card */}
            <div className="flex flex-col min-w-0">
              <h2 className="text-[15px] font-bold text-[var(--text-primary)] mb-2.5 px-0.5 truncate">
                {s.yourIncome}
              </h2>
              <div className="flex-1 rounded-[22px] card-clean p-3.5 flex flex-col justify-between min-w-0">
                <div className="flex items-start justify-between gap-1">
                  <span className="text-[11.5px] text-[var(--text-secondary)] leading-tight">
                    {s.thisMonth}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'insights', tab: 'income' })}
                    aria-label={s.tabIncome}
                    className="w-7 h-7 rounded-full border border-[var(--text-primary)]/40 flex items-center justify-center text-[var(--text-primary)] shrink-0 active:scale-95 transition-transform"
                  >
                    <ArrowDown className="w-3.5 h-3.5" strokeWidth={2} />
                  </button>
                </div>

                <div className="my-1">
                  <IncomeAreaChart data={incomeCurve} isLoss={pl.status === 'loss'} />
                </div>

                <div className="flex items-center justify-between gap-1 pt-0.5 min-w-0">
                  <span className="text-[14px] font-bold text-[var(--text-primary)] tabular-nums truncate">
                    {formatRupees(monthTotals.income, lang)}
                  </span>
                  {pl.pct !== null ? (
                    <span
                      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums shrink-0 ${
                        pl.status === 'profit'
                          ? 'bg-[#469B1E] text-white'
                          : pl.status === 'loss'
                          ? 'bg-[#DC2626] text-white'
                          : 'bg-[#3F3F46] text-white'
                      }`}
                    >
                      {pl.status === 'profit' ? (
                        <TrendingUp className="w-2.5 h-2.5 shrink-0" strokeWidth={2.5} />
                      ) : pl.status === 'loss' ? (
                        <TrendingDown className="w-2.5 h-2.5 shrink-0" strokeWidth={2.5} />
                      ) : null}
                      {pl.pct > 0 ? '+' : ''}
                      {formatPercent(pl.pct, lang)}
                    </span>
                  ) : deltaPct !== null ? (
                    <span
                      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums shrink-0 ${
                        deltaPct >= 0 ? 'bg-[#469B1E] text-white' : 'bg-[#DC2626] text-white'
                      }`}
                    >
                      {deltaPct >= 0 ? '+' : ''}
                      {formatPercent(deltaPct, lang)}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* Primary Actions: Add Entry + Udhari Ledger + Khata Copy Book */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenAdd('income')}
                className="min-h-[52px] px-4 rounded-2xl bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] text-[14px] font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
              >
                <Plus className="w-4 h-4 shrink-0" strokeWidth={2.3} />
                <span className="truncate">{s.addEntry}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate({ name: 'udhari' })}
                className="min-h-[52px] px-3.5 rounded-2xl card-clean text-[var(--text-primary)] flex items-center justify-between gap-2 active:scale-[0.98] transition-all min-w-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Users className="w-4 h-4 text-[var(--text-secondary)] shrink-0" strokeWidth={1.9} />
                  <span className="text-[13px] font-semibold truncate">{s.tabUdhari}</span>
                </div>
                <span className="text-[13px] font-bold tabular-nums text-[var(--text-secondary)] shrink-0">
                  {formatRupees(udhariTotalOwed, lang)}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate({ name: 'khata_book' })}
                className="min-h-[46px] px-3.5 rounded-2xl card-clean text-[var(--text-primary)] flex items-center justify-between gap-2 active:scale-[0.98] transition-all min-w-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <BookOpen className="w-4 h-4 text-[var(--text-secondary)] shrink-0" strokeWidth={1.9} />
                  <span className="text-[13px] font-semibold truncate">{s.khataBook}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate({ name: 'cash_tally' })}
                className="min-h-[46px] px-3.5 rounded-2xl card-clean text-[var(--text-primary)] flex items-center justify-between gap-2 active:scale-[0.98] transition-all min-w-0"
              >
                <span className="text-[13px] font-semibold truncate">{s.cashTally}</span>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              </button>
            </div>
          </div>

          {/* Recent Activity (exact match to home.jpeg) */}
          <section>
            <div className="flex items-center justify-between mb-2.5 px-0.5">
              <h2 className="text-[16px] font-bold text-[var(--text-primary)]">{s.recentActivity}</h2>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'history' })}
                aria-label={s.historyTitle}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-surface)] active:scale-95 transition-all"
              >
                <ArrowRight className="w-5 h-5" strokeWidth={2} />
              </button>
            </div>

            {recentEntries.length === 0 ? (
              <EmptyState
                title={s.noEntriesYet}
                hint={s.noEntriesHint}
                actionLabel={s.addEntry}
                onAction={() => onOpenAdd('income')}
              />
            ) : (
              <div className="space-y-2.5">
                {recentEntries.map((entry) => {
                  const income = isCashIncome(entry);
                  const isCredit = entry.type === 'udhari_given' || entry.type === 'udhari_taken';
                  const title = localizeText(entry.note, lang) || s.categories[entry.category];
                  const person = localizeText(entry.personName, lang);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => onOpenEntry(entry)}
                      className="w-full min-h-[68px] px-4 py-3 rounded-[20px] card-clean flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-tile)] active:scale-[0.99] transition-all"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-full bg-[var(--bg-tile)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                          <CategoryIcon category={entry.category} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold text-[var(--text-primary)] truncate">
                            {title}
                          </p>
                          <p className="text-[12px] text-[var(--text-muted)] mt-0.5 truncate">
                            {formatRelativeBsDate(
                              entry.adDate,
                              { year: entry.bsYear, month: entry.bsMonth, day: entry.bsDay },
                              lang,
                              todayAd
                            )}
                            {person ? ` · ${person}` : ''}
                            {entry.scope !== primaryBookId ? ` · ${getBookName(entry.scope, settings, lang)}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`text-[15px] font-bold tabular-nums ${
                            isCredit
                              ? 'text-[var(--accent-amber)]'
                              : income
                              ? 'text-[var(--accent-green)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {isCredit
                            ? formatRupees(entry.amount, lang)
                            : `${income ? '+' : '-'}${formatRupees(entry.amount, lang)}`}
                        </p>
                        {isCredit && (
                          <p className="text-[10.5px] text-[var(--text-muted)]">
                            {entry.type === 'udhari_given' ? s.udhariGiven : s.udhariTaken}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
