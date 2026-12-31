import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Calendar,
  ChevronDown,
  ChevronRight,
  Home,
  Package,
  Plus,
  Scissors,
  ShoppingBag,
  Tag,
  TrendingUp,
  Truck,
  Users,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';
import type {
  AppRoute,
  BookScope,
  CategoryBudget,
  CategoryId,
  CustomBook,
  InsightsTab,
  LedgerEntry,
  Language,
  SavingsGoal,
} from '../types';
import {
  BS_MONTH_NAMES,
  bsKey,
  formatBsMonthYear,
  formatNumber,
  formatPercent,
  formatRupees,
  getTodayBS,
  parseBsKey,
  shiftBsMonth,
} from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import {
  getAvailableBsMonths,
  getCategoryBreakdown,
  getCategoryEntryCounts,
  getDailyBars,
  getMonthDeltaPct,
  getMonthTotals,
  getProfitInsights,
  getSixMonthTrend,
  getUdhariSummaries,
} from '../utils/ledger';
import { localizeText } from '../utils/localizeText';
import {
  CATEGORY_RING_COLORS,
  CompactCategoryDonut,
  DailyBarsWithAvgChart,
  ProgressRing,
  RoundedDonutChart,
  SixMonthBarChart,
} from './Charts';
import { EmptyState, TopHeader } from './UI';

function CategoryGlyph({ id }: { id: CategoryId }) {
  const cls = 'w-4 h-4 text-[var(--text-secondary)] shrink-0';
  switch (id) {
    case 'stock':
      return <Package className={cls} strokeWidth={1.9} />;
    case 'rent':
      return <Home className={cls} strokeWidth={1.9} />;
    case 'utilities':
      return <Zap className={cls} strokeWidth={1.9} />;
    case 'transport':
      return <Truck className={cls} strokeWidth={1.9} />;
    case 'food':
      return <Utensils className={cls} strokeWidth={1.9} />;
    case 'salary':
      return <Users className={cls} strokeWidth={1.9} />;
    case 'packing':
      return <ShoppingBag className={cls} strokeWidth={1.9} />;
    case 'sales':
      return <Tag className={cls} strokeWidth={1.9} />;
    case 'tailoring':
      return <Scissors className={cls} strokeWidth={1.9} />;
    case 'commission':
      return <Briefcase className={cls} strokeWidth={1.9} />;
    default:
      return <Wallet className={cls} strokeWidth={1.9} />;
  }
}

export function InsightsScreen({
  entries,
  budgets,
  goals,
  queueCount = 0,
  books,
  activeBook,
  lang,
  isDark,
  initialTab = 'overall',
  onBack,
  onNavigate,
  onUpdateGoalSaved,
}: {
  entries: LedgerEntry[];
  budgets: CategoryBudget[];
  goals: SavingsGoal[];
  queueCount?: number;
  books?: CustomBook[];
  activeBook?: BookScope;
  lang: Language;
  isDark: boolean;
  initialTab?: InsightsTab;
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
  onUpdateGoalSaved: (goalId: string, addAmount: number) => void;
}) {
  const s = getStrings(lang);
  const bookList: CustomBook[] =
    books && books.length > 0
      ? books
      : [
          { id: 'shop', name: s.shop, isDefault: true },
          { id: 'home', name: s.homeScope },
        ];
  const todayBs = getTodayBS();
  const [scope, setScope] = useState<BookScope>(activeBook || bookList[0]?.id || 'shop');
  const [tab, setTab] = useState<InsightsTab>(initialTab);
  const [overallMetric, setOverallMetric] = useState<'expense' | 'income'>('expense');
  const [selectedBsKey, setSelectedBsKey] = useState(bsKey(todayBs.year, todayBs.month));

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const { year, month } = parseBsKey(selectedBsKey);
  const prevBs = shiftBsMonth(year, month, -1);
  const monthOptions = getAvailableBsMonths(entries, todayBs);
  const totals = getMonthTotals(entries, year, month, scope);
  const prevTotals = getMonthTotals(entries, prevBs.year, prevBs.month, scope);
  const expBreakdown = getCategoryBreakdown(entries, year, month, scope, 'expense');
  const incBreakdown = getCategoryBreakdown(entries, year, month, scope, 'income');
  const expCounts = getCategoryEntryCounts(entries, year, month, scope, 'expense');
  const incCounts = getCategoryEntryCounts(entries, year, month, scope, 'income');
  const trendMonths = getSixMonthTrend(entries, year, month, scope);
  const udhariList = getUdhariSummaries(entries);
  const profit = getProfitInsights(entries, year, month, scope);

  const totalBudget = budgets.reduce((sum, b) => sum + b.limit, 0);
  const budgetPct = totalBudget > 0 ? Math.round((totals.expense / totalBudget) * 100) : 0;
  const totalGoalsSaved = goals.reduce((acc, g) => acc + g.saved, 0);
  const totalGoalsTarget = goals.reduce((acc, g) => acc + g.target, 0);
  const goalsPct = totalGoalsTarget > 0 ? Math.min(100, Math.round((totalGoalsSaved / totalGoalsTarget) * 100)) : 0;

  const overallIsExpense = overallMetric === 'expense';
  const overallTotal = overallIsExpense ? totals.expense : totals.income;
  const overallPrevTotal = overallIsExpense ? prevTotals.expense : prevTotals.income;
  const overallDeltaPct = getMonthDeltaPct(overallTotal, overallPrevTotal);
  const overallBreakdown = overallIsExpense ? expBreakdown : incBreakdown;
  const overallCounts = overallIsExpense ? expCounts : incCounts;
  const overallDaily = getDailyBars(entries, year, month, scope, overallMetric, todayBs, 14);
  const prevMonthName = BS_MONTH_NAMES[lang][prevBs.month - 1];
  const curMonthName = BS_MONTH_NAMES[lang][month - 1];
  const isCurrentSelected = year === todayBs.year && month === todayBs.month;
  const overallColoredSlices = overallBreakdown.map((row, idx) => ({
    ...row,
    color: CATEGORY_RING_COLORS[idx % CATEGORY_RING_COLORS.length],
    count: overallCounts[row.category] || 0,
  }));

  const tabs: { id: InsightsTab; label: string }[] = [
    { id: 'overall', label: s.tabOverall },
    { id: 'expense', label: s.tabSpending },
    { id: 'income', label: s.tabIncome },
    { id: 'udhari', label: s.tabUdhari },
    { id: 'goals', label: s.tabGoals },
    { id: 'profit', label: s.tabProfit },
  ];

  const activeSlices = (tab === 'expense' ? expBreakdown : incBreakdown).map((sl) => ({
    label: s.categories[sl.category],
    amount: sl.amount,
    pct: sl.pct,
  }));

  const budgetMessage =
    totalBudget === 0
      ? s.underBudgetTitle
      : budgetPct > 100
      ? s.overBudgetTitle
      : budgetPct >= 80
      ? s.nearBudgetTitle
      : s.underBudgetTitle;

  const budgetSub =
    totalBudget > 0
      ? lang === 'ne'
        ? `मासिक बजेटको ${formatPercent(budgetPct, lang)} खर्च भयो।`
        : lang === 'hi'
        ? `मासिक बजट का ${formatPercent(budgetPct, lang)} खर्च हुआ।`
        : `${formatPercent(budgetPct, lang)} of your monthly budget used.`
      : `${s.netBalance}: ${formatRupees(totals.net, lang)}`;

  return (
    <div className="min-h-dvh pb-[112px] bg-[var(--bg-canvas)] text-[var(--text-primary)] animate-fade-in">
      <div className="max-w-lg lg:max-w-4xl mx-auto">
        <TopHeader
          title={s.insightsTitle}
          onBack={onBack}
          backLabel={s.backBtn}
          rightAction={
            <button
              type="button"
              onClick={() => onNavigate({ name: 'month_report', bsKey: selectedBsKey })}
              aria-label={s.monthReportTitle}
              className="w-11 h-11 rounded-xl flex items-center justify-center bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] active:scale-95 transition-transform"
            >
              <Calendar className="w-5 h-5" strokeWidth={1.85} />
            </button>
          }
        />

        <div className="px-4 space-y-4">
          {/* Dynamic Book Switch (Segmented for 2, scrollable single-line row for 3+) */}
          {bookList.length <= 2 ? (
            <div className="flex items-center p-1 rounded-lg bg-[var(--bg-tile)] border border-[var(--border-hairline)]">
              {bookList.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setScope(b.id)}
                  className={`flex-1 min-h-[38px] rounded-md text-[14px] font-semibold whitespace-nowrap transition-colors ${
                    scope === b.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {b.name}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {bookList.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setScope(b.id)}
                  className={`min-h-[38px] px-4 rounded-lg text-[13.5px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                    scope === b.id
                      ? 'bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] border-transparent'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {b.name}
                </button>
              ))}
            </div>
          )}

          {/* Scrollable Rectangular Tabs (no bubbly pills) */}
          <div className="relative -mx-4 px-4">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 snap-x">
              {tabs.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`min-h-[40px] px-4 rounded-lg text-[13.5px] font-semibold whitespace-nowrap shrink-0 snap-start transition-colors border ${
                      active
                        ? 'bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] border-transparent'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Overall Default Summary Tab — crisp reference-matched cards */}
          {tab === 'overall' && (
            <div className="space-y-3.5">
              {/* Compact Month Dropdown + Expense/Income Switch */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-tile)] border border-[var(--border-hairline)]">
                  {(['expense', 'income'] as const).map((mk) => {
                    const active = overallMetric === mk;
                    return (
                      <button
                        key={mk}
                        type="button"
                        onClick={() => setOverallMetric(mk)}
                        className={`min-h-[34px] px-3.5 rounded-md text-[13px] font-semibold whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {mk === 'expense' ? s.tabSpending : s.tabIncome}
                      </button>
                    );
                  })}
                </div>

                <div className="relative shrink-0">
                  <select
                    aria-label={s.dateBs}
                    value={selectedBsKey}
                    onChange={(e) => setSelectedBsKey(e.target.value)}
                    className="appearance-none bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg pl-3 pr-8 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] min-h-[36px] cursor-pointer"
                  >
                    {monthOptions.map((m) => (
                      <option key={m.key} value={m.key}>
                        {formatBsMonthYear(m.year, m.month, lang)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              {/* Card 1: Total Hero + Comparison Badge + Daily Thin Bar Chart with Dashed Avg Line */}
              <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-5">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[var(--text-muted)]">
                      {overallIsExpense ? s.insightsTotalSpentMonth : s.insightsTotalEarnedMonth}
                    </p>
                    <p className="text-[32px] leading-none font-extrabold tracking-tight tabular-nums text-[var(--text-primary)] mt-1.5">
                      {formatRupees(overallTotal, lang)}
                    </p>
                  </div>

                  {overallDeltaPct !== null && (
                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-md text-[11.5px] font-bold tabular-nums whitespace-nowrap ${
                        overallIsExpense
                          ? overallDeltaPct <= 0
                            ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-[#143321] dark:text-[#4ADE80]'
                            : 'bg-[#FEE2E2] text-[#C0322B] dark:bg-[#3A1818] dark:text-[#F87171]'
                          : overallDeltaPct >= 0
                          ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-[#143321] dark:text-[#4ADE80]'
                          : 'bg-[#FEE2E2] text-[#C0322B] dark:bg-[#3A1818] dark:text-[#F87171]'
                      }`}
                    >
                      {(overallDeltaPct <= 0 ? s.insightsLessThanPrev : s.insightsMoreThanPrev)
                        .replace('{p}', formatPercent(Math.abs(overallDeltaPct), lang))
                        .replace('{prev}', prevMonthName)}
                    </span>
                  )}
                </div>

                <DailyBarsWithAvgChart
                  bars={overallDaily.bars}
                  avgPerDay={overallDaily.avgPerDay}
                  startLabel={`${curMonthName} ${formatNumber(overallDaily.startDay, lang)}`}
                  avgLabel={s.insightsAvgPerDay.replace('{a}', formatRupees(overallDaily.avgPerDay, lang))}
                  endLabel={
                    isCurrentSelected
                      ? s.insightsToday
                      : `${curMonthName} ${formatNumber(overallDaily.endDay, lang)}`
                  }
                  accent={overallIsExpense ? 'blue' : 'green'}
                  lang={lang}
                />
              </section>

              {/* Card 2: By Category — Side-by-side Compact Multi-color Donut + Legend */}
              <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[16px] font-bold text-[var(--text-primary)]">{s.insightsByCategory}</h3>
                  <button
                    type="button"
                    onClick={() => setTab(overallIsExpense ? 'expense' : 'income')}
                    className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap"
                  >
                    {s.seeAll}
                  </button>
                </div>

                {overallColoredSlices.length === 0 ? (
                  <p className="text-[13.5px] text-[var(--text-muted)] py-4 text-center">
                    {s.insightsNoCategories}
                  </p>
                ) : (
                  <div className="flex items-center gap-4">
                    <CompactCategoryDonut
                      slices={overallColoredSlices.map((sl) => ({
                        label: s.categories[sl.category],
                        amount: sl.amount,
                        color: sl.color,
                      }))}
                      totalAmount={overallTotal}
                      centerLabel={s.sheetTotal}
                      lang={lang}
                    />
                    <div className="flex-1 min-w-0 space-y-2.5">
                      {overallColoredSlices.slice(0, 4).map((sl) => (
                        <button
                          key={sl.category}
                          type="button"
                          onClick={() => setTab(overallIsExpense ? 'expense' : 'income')}
                          className="w-full flex items-center justify-between gap-2 text-left"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: sl.color }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate leading-tight">
                                {s.categories[sl.category]}
                              </p>
                              <p className="text-[11.5px] text-[var(--text-muted)] tabular-nums leading-tight mt-0.5">
                                {formatRupees(sl.amount, lang)}
                              </p>
                            </div>
                          </div>
                          <span className="text-[13px] font-semibold text-[var(--text-primary)] tabular-nums shrink-0">
                            {formatPercent(sl.pct, lang)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Card 3: Top Categories (Reference 1 crisp white list with colored square dot + Lucide icon + count + chevron) */}
              {overallColoredSlices.length > 0 && (
                <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
                  <div className="px-5 pt-4 pb-2">
                    <h3 className="text-[13px] font-semibold text-[var(--text-muted)]">
                      {s.insightsTopCategories}
                    </h3>
                  </div>
                  <div className="divide-y divide-[var(--border-hairline)]">
                    {overallColoredSlices.slice(0, 6).map((sl) => (
                      <button
                        key={`top-${sl.category}`}
                        type="button"
                        onClick={() => setTab(overallIsExpense ? 'expense' : 'income')}
                        className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-tile)]/60 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                            style={{ backgroundColor: sl.color }}
                            aria-hidden="true"
                          />
                          <CategoryGlyph id={sl.category} />
                          <span className="text-[14.5px] font-semibold text-[var(--text-primary)] truncate">
                            {s.categories[sl.category]}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-[4px] bg-[var(--bg-tile)] text-[11px] font-semibold text-[var(--text-muted)] tabular-nums shrink-0">
                            {formatNumber(sl.count, lang)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[14px] font-bold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                            {formatRupees(sl.amount, lang)}
                          </span>
                          <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Compact Savings Goals progress row (only if user created goals) */}
              {totalGoalsTarget > 0 && (
                <button
                  type="button"
                  onClick={() => setTab('goals')}
                  className="w-full rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-5 py-4 text-left space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-[var(--text-primary)]">{s.tabGoals}</span>
                    <span className="text-[13px] font-semibold tabular-nums text-[var(--text-secondary)]">
                      {formatRupees(totalGoalsSaved, lang)} / {formatRupees(totalGoalsTarget, lang)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[var(--bg-tile)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent-green)]"
                      style={{ width: `${goalsPct}%` }}
                    />
                  </div>
                </button>
              )}

              {/* Conditional Needs Attention Row (pending queue / budget warning) */}
              {(queueCount > 0 || (totalBudget > 0 && budgetPct >= 90)) && (
                <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                  {queueCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'queue' })}
                      className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left"
                    >
                      <span className="text-[14px] font-medium text-[var(--text-primary)] truncate">
                        {s.pendingReviewsLabel.replace('{n}', formatNumber(queueCount, lang))}
                      </span>
                      <span className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                        <span>{s.insightsOpenQueue}</span>
                        <ChevronRight className="w-4 h-4" />
                      </span>
                    </button>
                  )}
                  {totalBudget > 0 && budgetPct >= 90 && (
                    <button
                      type="button"
                      onClick={() => setTab('expense')}
                      className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left"
                    >
                      <span className="text-[14px] font-medium text-[var(--text-primary)] truncate">
                        {budgetMessage}
                      </span>
                      <span className="text-[13px] font-semibold text-[var(--accent-red)] inline-flex items-center gap-1 shrink-0 tabular-nums whitespace-nowrap">
                        <span>{formatPercent(budgetPct, lang)}</span>
                        <ChevronRight className="w-4 h-4" />
                      </span>
                    </button>
                  )}
                </section>
              )}
            </div>
          )}

          {/* Spending & Income Tabs */}
          {(tab === 'expense' || tab === 'income') && (
            <div className="space-y-4">
              {/* Donut Summary Card */}
              <div className="rounded-3xl card-clean p-5">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h2 className="text-[18px] font-bold text-[var(--text-primary)]">
                    {tab === 'expense' ? s.tabSpending : s.tabIncome}
                  </h2>
                  <div className="relative">
                    <select
                      aria-label={s.dateBs}
                      value={selectedBsKey}
                      onChange={(e) => setSelectedBsKey(e.target.value)}
                      className="appearance-none bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-xl pl-3 pr-8 py-2 text-[13px] font-semibold text-[var(--text-primary)] min-h-[40px]"
                    >
                      {monthOptions.map((m) => (
                        <option key={m.key} value={m.key}>
                          {formatBsMonthYear(m.year, m.month, lang)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[var(--text-secondary)] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                {activeSlices.length === 0 ? (
                  <p className="py-10 text-center text-[15px] text-[var(--text-muted)]">{s.noInsightData}</p>
                ) : (
                  <RoundedDonutChart
                    slices={activeSlices}
                    totalAmount={tab === 'expense' ? totals.expense : totals.income}
                    centerLabel={tab === 'expense' ? s.totalSpent : s.totalIncome}
                    lang={lang}
                    isDark={isDark}
                    variant={tab === 'income' ? 'income' : 'expense'}
                  />
                )}
              </div>

              {/* Clean Neutral Budget Summary Card (shown only on Spending tab) */}
              {tab === 'expense' && (
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'settings', section: 'helpers' })}
                  className="w-full p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center gap-3.5 text-left active:scale-[0.99] transition-transform"
                >
                  <div className="w-10 h-10 rounded-lg bg-[var(--bg-tile)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                    <Wallet className="w-5 h-5" strokeWidth={1.8} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14.5px] font-semibold text-[var(--text-primary)]">{budgetMessage}</p>
                    <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">{budgetSub}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                </button>
              )}

              {/* 6-Month Bar Trend Card */}
              <div className="rounded-3xl card-clean p-5">
                <h3 className="text-[17px] font-bold text-[var(--text-primary)]">
                  {tab === 'expense' ? s.spendingTrend : s.incomeTrend}
                </h3>
                <SixMonthBarChart
                  months={trendMonths}
                  kind={tab === 'expense' ? 'expense' : 'income'}
                  lang={lang}
                  isDark={isDark}
                  hintText={s.tapBarHint}
                />
              </div>
            </div>
          )}

          {/* Udhari Tab */}
          {tab === 'udhari' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4">
                  <p className="text-[13px] text-[var(--text-secondary)]">{s.youWillGet}</p>
                  <p className="text-[22px] font-bold text-[var(--accent-green)] tabular-nums mt-1">
                    {formatRupees(
                      udhariList.filter((u) => u.netOwedToMe > 0).reduce((acc, u) => acc + u.netOwedToMe, 0),
                      lang
                    )}
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4">
                  <p className="text-[13px] text-[var(--text-secondary)]">{s.youWillGive}</p>
                  <p className="text-[22px] font-bold text-[var(--accent-red)] tabular-nums mt-1">
                    {formatRupees(
                      udhariList.filter((u) => u.netOwedToMe < 0).reduce((acc, u) => acc + Math.abs(u.netOwedToMe), 0),
                      lang
                    )}
                  </p>
                </div>
              </div>

              {udhariList.length === 0 ? (
                <EmptyState
                  title={s.noUdhariYet}
                  icon={<Users className="w-6 h-6" />}
                  actionLabel={s.udhariTitle}
                  onAction={() => onNavigate({ name: 'udhari' })}
                />
              ) : (
                <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                  {udhariList.map((u) => (
                    <button
                      key={u.personName}
                      type="button"
                      onClick={() => onNavigate({ name: 'udhari', person: u.personName })}
                      className="w-full min-h-[68px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-tile)] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-[var(--text-primary)] truncate">{localizeText(u.personName, lang)}</p>
                        <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                          {u.netOwedToMe > 0 ? s.youWillGet : u.netOwedToMe < 0 ? s.youWillGive : s.settled}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[16px] font-bold tabular-nums ${
                            u.netOwedToMe > 0
                              ? 'text-[var(--accent-green)]'
                              : u.netOwedToMe < 0
                              ? 'text-[var(--accent-red)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {formatRupees(Math.abs(u.netOwedToMe), lang)}
                        </span>
                        <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Goals Tab */}
          {tab === 'goals' && (
            <div className="space-y-3">
              {goals.length === 0 ? (
                <EmptyState
                  title={s.goals}
                  actionLabel={s.addGoal}
                  onAction={() => onNavigate({ name: 'settings', section: 'helpers' })}
                />
              ) : (
                goals.map((g) => {
                  const pct = g.target > 0 ? Math.round((g.saved / g.target) * 100) : 0;
                  return (
                    <div
                      key={g.id}
                      className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 flex items-center gap-4"
                    >
                      <ProgressRing progressPct={pct} isDark={isDark} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[16px] font-bold text-[var(--text-primary)] truncate">{localizeText(g.title, lang)}</p>
                        <p className="text-[13px] text-[var(--text-secondary)] tabular-nums mt-1">
                          {formatRupees(g.saved, lang)} / {formatRupees(g.target, lang)}
                        </p>
                        <div className="flex items-center gap-2 mt-2.5">
                          <button
                            type="button"
                            onClick={() => onUpdateGoalSaved(g.id, 500)}
                            className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-tile)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{formatRupees(500, lang)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateGoalSaved(g.id, 1000)}
                            className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-tile)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{formatRupees(1000, lang)}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <button
                type="button"
                onClick={() => onNavigate({ name: 'settings', section: 'helpers' })}
                className="w-full min-h-[52px] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[15px] font-semibold text-[var(--text-primary)]"
              >
                {s.addGoal}
              </button>
            </div>
          )}

          {/* Profit Tab */}
          {tab === 'profit' && (
            <div className="space-y-4">
              {profit.items.length === 0 ? (
                <EmptyState title={s.noProfitYet} icon={<TrendingUp className="w-6 h-6" />} />
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4">
                      <p className="text-[13px] text-[var(--text-secondary)]">{s.totalProfit}</p>
                      <p
                        className={`text-[24px] font-bold tabular-nums mt-1 ${
                          profit.totalProfit > 0
                            ? 'text-[var(--accent-green)]'
                            : profit.totalProfit < 0
                            ? 'text-[var(--accent-red)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {profit.totalProfit > 0 ? '+' : ''}
                        {formatRupees(profit.totalProfit, lang)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4">
                      <p className="text-[13px] text-[var(--text-secondary)]">{s.profitMargin}</p>
                      <p
                        className={`text-[24px] font-bold tabular-nums mt-1 ${
                          profit.marginPct > 0
                            ? 'text-[var(--accent-green)]'
                            : profit.marginPct < 0
                            ? 'text-[var(--accent-red)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {profit.marginPct > 0 ? '+' : ''}
                        {formatPercent(profit.marginPct, lang)}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                    {profit.bestItem && (
                      <div className="px-4 py-3.5 flex items-center justify-between gap-2">
                        <span className="text-[14px] text-[var(--text-secondary)]">{s.bestProfitItem}</span>
                        <span className="text-[14px] font-bold text-[var(--text-primary)] truncate">
                          {localizeText(profit.bestItem.name, lang)} · {formatRupees(profit.bestItem.profit, lang)}
                        </span>
                      </div>
                    )}
                    {profit.bestDay && (
                      <div className="px-4 py-3.5 flex items-center justify-between gap-2">
                        <span className="text-[14px] text-[var(--text-secondary)]">{s.bestDay}</span>
                        <span className="text-[14px] font-bold text-[var(--text-primary)] tabular-nums">
                          {formatNumber(profit.bestDay.day, lang)} · {formatRupees(profit.bestDay.profit, lang)}
                        </span>
                      </div>
                    )}
                    {profit.bestCategory && (
                      <div className="px-4 py-3.5 flex items-center justify-between gap-2">
                        <span className="text-[14px] text-[var(--text-secondary)]">{s.bestCategory}</span>
                        <span className="text-[14px] font-bold text-[var(--text-primary)]">
                          {s.categories[profit.bestCategory.category]}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
                    {profit.items.map((item) => {
                      const barPct =
                        item.marginPct === 0 ? 0 : Math.max(4, Math.min(100, Math.round(Math.abs(item.marginPct))));
                      return (
                        <div
                          key={item.name}
                          className="px-4 py-3.5 border-b last:border-b-0 border-[var(--border-hairline)] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[15px] font-semibold text-[var(--text-primary)] truncate">{localizeText(item.name, lang)}</p>
                              <p className="text-[12px] text-[var(--text-muted)] tabular-nums mt-0.5">
                                {formatRupees(item.revenue, lang)} · {formatPercent(item.marginPct, lang)}
                              </p>
                            </div>
                            <span
                              className={`text-[15px] font-bold tabular-nums shrink-0 ${
                                item.profit > 0
                                  ? 'text-[var(--accent-green)]'
                                  : item.profit < 0
                                  ? 'text-[var(--accent-red)]'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {item.profit > 0 ? '+' : ''}
                              {formatRupees(item.profit, lang)}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-[var(--bg-tile)] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                item.profit >= 0 ? 'bg-[var(--accent-green)]' : 'bg-[var(--accent-red)]'
                              }`}
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
