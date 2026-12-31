import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Maximize2,
  Minimize2,
  Printer,
  Redo2,
  RotateCw,
  ScrollText,
  Search,
  Undo2,
} from 'lucide-react';
import type { BookScope, CustomBook, Language, LedgerEntry } from '../types';
import { bsKey, formatBsMonthYear, formatBsShort, formatNumber, formatRupees, getTodayBS } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import {
  buildKhataPages,
  formatSimpleRegisterLine,
  getAvailableBsMonths,
  type KhataPage,
  type KhataPageRow,
} from '../utils/ledger';
import { localizeText } from '../utils/localizeText';
import { TopHeader } from './UI';

const SIMPLE_COLS = 'grid-cols-[72px_92px_minmax(280px,1fr)_96px]';
const ACCOUNT_COLS = 'grid-cols-[68px_minmax(260px,1fr)_88px_88px_96px]';
const PDF_GRID_ROWS = 12;

const PdfLedgerRow = memo(function PdfLedgerRow({
  row,
  lang,
  viewMode,
  isHighlighted,
  onEditEntry,
}: {
  row: KhataPageRow;
  lang: Language;
  viewMode: 'simple' | 'account';
  isHighlighted: boolean;
  onEditEntry: (entry: LedgerEntry) => void;
}) {
  const s = getStrings(lang);
  const e = row.entry;
  const noteText = localizeText(e.note, lang) || s.categories[e.category];
  const personText = localizeText(e.personName, lang);
  const description = formatSimpleRegisterLine(e, lang, noteText, personText);
  const isIn = e.type === 'income' || e.type === 'udhari_repaid_in';
  const isOut = e.type === 'expense' || e.type === 'udhari_repaid_out';
  const isCredit = e.type === 'udhari_given' || e.type === 'udhari_taken';

  if (viewMode === 'account') {
    return (
      <button
        type="button"
        onClick={() => onEditEntry(e)}
        className={`w-full grid ${ACCOUNT_COLS} items-stretch text-left tabular-nums min-h-[38px] ${
          isHighlighted
            ? 'bg-amber-100/80 dark:bg-amber-900/35'
            : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.03] active:bg-black/[0.04]'
        }`}
      >
        <span className="px-2 py-2 border-r border-black/15 dark:border-white/15 text-[11px] font-medium text-[#3F3F46] dark:text-[#A1A1AA] flex items-center justify-center leading-tight text-center whitespace-nowrap">
          {formatBsShort({ year: e.bsYear, month: e.bsMonth, day: e.bsDay }, lang)}
        </span>
        <span className="px-2.5 py-2 border-r border-black/15 dark:border-white/15 text-[12px] font-medium text-[#111113] dark:text-[#F4F4F6] leading-snug flex flex-col justify-center min-w-0">
          <span className="break-words">{personText ? `${personText} · ${noteText}` : noteText}</span>
          {isCredit && (
            <span className="text-[10px] font-semibold text-[#A65E0E] dark:text-[#E5A955] mt-0.5">
              {s.simpleOnCredit}
            </span>
          )}
        </span>
        <span className="px-2 py-2 border-r border-black/15 dark:border-white/15 text-[11.5px] font-semibold text-[#0E7A4A] dark:text-[#2EB872] flex items-center justify-end whitespace-nowrap">
          {isIn ? formatNumber(e.amount, lang) : ''}
        </span>
        <span className="px-2 py-2 border-r border-black/15 dark:border-white/15 text-[11.5px] font-semibold text-[#C0322B] dark:text-[#EE6C68] flex items-center justify-end whitespace-nowrap">
          {isOut ? formatNumber(e.amount, lang) : ''}
        </span>
        <span className="px-2 py-2 text-[11.5px] font-semibold text-[#111113] dark:text-[#F4F4F6] flex items-center justify-end whitespace-nowrap">
          {formatNumber(row.balanceAfter, lang)}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onEditEntry(e)}
      className={`w-full grid ${SIMPLE_COLS} items-stretch text-left tabular-nums min-h-[38px] ${
        isHighlighted
          ? 'bg-amber-100/80 dark:bg-amber-900/35'
          : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.03] active:bg-black/[0.04]'
      }`}
    >
      <span className="px-2 py-2 border-r border-black/15 dark:border-white/15 text-[11px] font-medium text-[#3F3F46] dark:text-[#A1A1AA] flex items-center justify-center leading-tight text-center whitespace-nowrap">
        {formatBsShort({ year: e.bsYear, month: e.bsMonth, day: e.bsDay }, lang)}
      </span>
      <span className="px-2 py-2 border-r border-black/15 dark:border-white/15 text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B4BC] flex items-center justify-center text-center leading-tight">
        <span className="break-words">{s.categories[e.category]}</span>
      </span>
      <span className="px-2.5 py-2 border-r border-black/15 dark:border-white/15 text-[12px] font-medium text-[#111113] dark:text-[#F4F4F6] flex flex-col justify-center min-w-0 leading-snug">
        <span className="break-words">{description}</span>
        {isCredit && (
          <span className="text-[10px] font-semibold text-[#A65E0E] dark:text-[#E5A955] mt-0.5">
            {s.simpleOnCredit}
          </span>
        )}
      </span>
      <span
        className={`px-2 py-2 text-[12px] font-semibold flex items-center justify-end whitespace-nowrap ${
          isIn
            ? 'text-[#0E7A4A] dark:text-[#2EB872]'
            : isOut
            ? 'text-[#C0322B] dark:text-[#EE6C68]'
            : 'text-[#A65E0E] dark:text-[#E5A955]'
        }`}
      >
        {isIn ? '+' : isOut ? '-' : ''}
        {formatNumber(e.amount, lang)}
      </span>
    </button>
  );
});

const PdfSheet = memo(function PdfSheet({
  page,
  totalPages,
  shopName,
  scopeLabel,
  viewMode,
  lang,
  highlightId,
  animClass,
  onEditEntry,
}: {
  page: KhataPage;
  totalPages: number;
  shopName: string;
  scopeLabel: string;
  viewMode: 'simple' | 'account';
  lang: Language;
  highlightId?: string;
  animClass?: string;
  onEditEntry: (entry: LedgerEntry) => void;
}) {
  const s = getStrings(lang);

  const pageCashIn = useMemo(
    () =>
      page.rows
        .filter((r) => r.entry.type === 'income' || r.entry.type === 'udhari_repaid_in')
        .reduce((acc, r) => acc + r.entry.amount, 0),
    [page.rows]
  );

  const pageCashOut = useMemo(
    () =>
      page.rows
        .filter((r) => r.entry.type === 'expense' || r.entry.type === 'udhari_repaid_out')
        .reduce((acc, r) => acc + r.entry.amount, 0),
    [page.rows]
  );

  const usedRows = page.rows.length + (viewMode === 'account' ? 1 : 0);
  const blankRows = Math.max(0, PDF_GRID_ROWS - usedRows);

  return (
    <article className={`khata-paper rounded-[6px] px-3.5 py-5 sm:px-6 sm:py-6 ${animClass || ''}`}>
      {/* Printable PDF Title Header (matches clean printable sheet reference) */}
      <header className="text-center pb-3.5">
        <h2 className="text-[22px] sm:text-[25px] font-extrabold tracking-tight text-[#111113] dark:text-[#F4F4F6] leading-tight truncate">
          {localizeText(shopName, lang)}
        </h2>
        <p className="text-[11px] font-medium text-[#5E5E66] dark:text-[#A1A1AA] mt-0.5 tabular-nums">
          {viewMode === 'simple' ? s.simpleView : s.accountView} · {scopeLabel}
          {totalPages > 1 ? ` · ${s.pageLabel} ${formatNumber(page.pageNumber, lang)}/${formatNumber(totalPages, lang)}` : ''}
        </p>
      </header>

      {/* Crisp Rectangular Printable Grid Table — Horizontally & vertically scrollable without triggering page flip */}
      <div className="border border-black/30 dark:border-white/25 overflow-x-auto overflow-y-visible touch-pan-x touch-pan-y overscroll-x-contain">
        <div className={viewMode === 'account' ? 'min-w-[600px]' : 'min-w-[540px]'}>
          {/* Column Headers */}
          {viewMode === 'account' ? (
            <div
              className={`grid ${ACCOUNT_COLS} items-center text-[11px] font-bold text-[#111113] dark:text-[#F4F4F6] border-b border-black/30 dark:border-white/25 bg-[#F7F7F8] dark:bg-[#232329]`}
            >
              <span className="px-2 py-2.5 border-r border-black/20 dark:border-white/20 text-center whitespace-nowrap">
                {s.registerDate}
              </span>
              <span className="px-2.5 py-2.5 border-r border-black/20 dark:border-white/20 text-center">
                {s.colDescription}
              </span>
              <span className="px-2 py-2.5 border-r border-black/20 dark:border-white/20 text-center">
                {s.simpleMoneyIn}
              </span>
              <span className="px-2 py-2.5 border-r border-black/20 dark:border-white/20 text-center">
                {s.simpleMoneyOut}
              </span>
              <span className="px-2 py-2.5 text-center">{s.registerBalance}</span>
            </div>
          ) : (
            <div
              className={`grid ${SIMPLE_COLS} items-center text-[11.5px] font-bold text-[#111113] dark:text-[#F4F4F6] border-b border-black/30 dark:border-white/25 bg-[#F7F7F8] dark:bg-[#232329]`}
            >
              <span className="px-2 py-2.5 border-r border-black/20 dark:border-white/20 text-center whitespace-nowrap">
                {s.registerDate}
              </span>
              <span className="px-2 py-2.5 border-r border-black/20 dark:border-white/20 text-center">
                {s.category}
              </span>
              <span className="px-2.5 py-2.5 border-r border-black/20 dark:border-white/20 text-center">
                {s.colDescription}
              </span>
              <span className="px-2 py-2.5 text-center">{s.simpleAmount}</span>
            </div>
          )}

          {/* Opening Balance Row (Register Mode) */}
          {viewMode === 'account' && (
            <div
              className={`grid ${ACCOUNT_COLS} items-center text-[11px] font-semibold text-[#5E5E66] dark:text-[#A1A1AA] border-b border-black/15 dark:border-white/15 bg-black/[0.015] dark:bg-white/[0.02] tabular-nums min-h-[32px]`}
            >
              <span className="px-2 py-1.5 border-r border-black/15 dark:border-white/15 text-center">
                —
              </span>
              <span className="px-2.5 py-1.5 border-r border-black/15 dark:border-white/15 truncate">
                {s.broughtForward}
              </span>
              <span className="px-2 py-1.5 border-r border-black/15 dark:border-white/15 text-right">—</span>
              <span className="px-2 py-1.5 border-r border-black/15 dark:border-white/15 text-right">—</span>
              <span className="px-2 py-1.5 text-right font-bold text-[#111113] dark:text-[#F4F4F6] whitespace-nowrap">
                {formatNumber(page.openingBalance, lang)}
              </span>
            </div>
          )}

          {/* Ruled Entry Rows + Empty Printable Rows */}
          <div className="divide-y divide-black/15 dark:divide-white/15">
            {page.rows.map((row) => (
              <PdfLedgerRow
                key={row.entry.id}
                row={row}
                lang={lang}
                viewMode={viewMode}
                isHighlighted={highlightId === row.entry.id}
                onEditEntry={onEditEntry}
              />
            ))}

            {Array.from({ length: blankRows }).map((_, idx) => (
              <div
                key={`blank-${idx}`}
                className={viewMode === 'account' ? `grid ${ACCOUNT_COLS} h-[28px]` : `grid ${SIMPLE_COLS} h-[28px]`}
                aria-hidden="true"
              >
                <span className="border-r border-black/15 dark:border-white/15" />
                <span className="border-r border-black/15 dark:border-white/15" />
                <span className="border-r border-black/15 dark:border-white/15" />
                {viewMode === 'account' ? (
                  <>
                    <span className="border-r border-black/15 dark:border-white/15" />
                    <span />
                  </>
                ) : (
                  <span />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Clean Printable Footer matching reference: quiet In/Out left + boxed Total right */}
      <footer className="mt-3.5 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-3 text-[11px] font-medium tabular-nums text-[#5E5E66] dark:text-[#A1A1AA]">
          <span>
            {s.simpleMoneyIn}:{' '}
            <strong className="text-[#0E7A4A] dark:text-[#2EB872] font-semibold">
              {formatRupees(pageCashIn, lang)}
            </strong>
          </span>
          <span>
            {s.simpleMoneyOut}:{' '}
            <strong className="text-[#C0322B] dark:text-[#EE6C68] font-semibold">
              {formatRupees(pageCashOut, lang)}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <span className="text-[12.5px] font-bold text-[#111113] dark:text-[#F4F4F6]">
            {s.sheetTotal} :
          </span>
          <span className="min-w-[96px] h-[30px] px-2.5 inline-flex items-center justify-end bg-[#EFEFF2] dark:bg-[#232329] border border-black/25 dark:border-white/25 rounded-[3px] text-[12.5px] font-bold text-[#111113] dark:text-[#F4F4F6] tabular-nums whitespace-nowrap">
            {formatRupees(page.closingBalance, lang)}
          </span>
        </div>
      </footer>
    </article>
  );
});

export function KhataBookScreen({
  entries,
  openingBalance,
  shopName,
  books,
  activeBook,
  lang,
  khataEntryLanguage,
  highlightId,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onEditEntry,
  onBack,
}: {
  entries: LedgerEntry[];
  openingBalance: number;
  shopName: string;
  books?: CustomBook[];
  activeBook?: BookScope;
  lang: Language;
  khataEntryLanguage?: Language;
  highlightId?: string;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onBack: () => void;
}) {
  const s = getStrings(lang);
  const khataLang: Language = khataEntryLanguage || lang;
  const ks = getStrings(khataLang);
  const bookList: CustomBook[] =
    books && books.length > 0
      ? books
      : [
          { id: 'shop', name: ks.shop, isDefault: true },
          { id: 'home', name: ks.homeScope },
        ];
  const primaryBookId = bookList[0]?.id || 'shop';
  const todayBs = getTodayBS();
  const currentMonthKey = bsKey(todayBs.year, todayBs.month);
  const [scope, setScope] = useState<'all' | BookScope>(activeBook || primaryBookId);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [viewMode, setViewMode] = useState<'simple' | 'account'>('simple');
  const [browseMode, setBrowseMode] = useState<'page' | 'scroll'>('page');
  const [query, setQuery] = useState('');
  const [flipDir, setFlipDir] = useState<'next' | 'prev' | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isRotated, setIsRotated] = useState(false);
  const displayShopName = shopName.trim() ? localizeText(shopName, khataLang) : ks.defaultShopLabel;

  const monthChoices = useMemo(() => getAvailableBsMonths(entries, todayBs), [entries, todayBs.year, todayBs.month]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsRotated(false);
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (scope !== 'all' && e.scope !== scope) return false;
      if (selectedMonth !== 'all' && bsKey(e.bsYear, e.bsMonth) !== selectedMonth) return false;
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
  }, [entries, scope, selectedMonth, query, lang, s.categories]);

  const pageSize = PDF_GRID_ROWS;
  const pages = useMemo(
    () => buildKhataPages(filtered, scope === primaryBookId || scope === 'all' ? openingBalance : 0, pageSize),
    [filtered, openingBalance, scope, primaryBookId, pageSize]
  );

  const initialPageIdx = useMemo(() => {
    if (highlightId) {
      const idx = pages.findIndex((p) => p.rows.some((r) => r.entry.id === highlightId));
      if (idx >= 0) return idx;
    }
    return Math.max(0, pages.length - 1);
  }, [pages, highlightId]);

  const [pageIdx, setPageIdx] = useState<number>(initialPageIdx);
  const safeIdx = Math.min(Math.max(0, pageIdx), pages.length - 1);
  const activePage = pages[safeIdx];
  const scopeBase =
    scope === 'all'
      ? ks.filterAll
      : bookList.find((b) => b.id === scope)?.name || (scope === 'home' ? ks.homeScope : ks.shop);
  const monthLabel =
    selectedMonth === 'all'
      ? ks.allMonths
      : (() => {
          const [yy, mm] = selectedMonth.split('-').map(Number);
          return formatBsMonthYear(yy, mm, khataLang);
        })();
  const scopeLabel = `${scopeBase} · ${monthLabel}`;

  const goPrev = () => {
    if (safeIdx <= 0) return;
    setFlipDir('prev');
    setPageIdx(safeIdx - 1);
  };

  const goNext = () => {
    if (safeIdx >= pages.length - 1) return;
    setFlipDir('next');
    setPageIdx(safeIdx + 1);
  };

  return (
    <div className="min-h-dvh pb-[136px] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="max-w-lg lg:max-w-3xl mx-auto">
        <div className="no-print">
          <TopHeader
            title={s.khataBookTitle}
            onBack={onBack}
            backLabel={s.backBtn}
            rightAction={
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
                <button
                  type="button"
                  onClick={() => setIsFullscreen(true)}
                  aria-label={s.khataFullscreen}
                  className="w-10 h-10 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center"
                >
                  <Maximize2 className="w-4 h-4" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  aria-label={s.exportPdf}
                  className="w-10 h-10 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center"
                >
                  <Printer className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
            }
          />
        </div>

        <div className="px-4 space-y-3">
          {/* Row 1: Scope chips + Pages / Scroll toggle */}
          <div className="flex items-center justify-between gap-2 no-print">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
              {([...bookList.map((b) => ({ id: b.id, label: b.name })), { id: 'all', label: s.filterAll }] as const).map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setScope(sc.id);
                    setFlipDir(null);
                    setPageIdx(9999);
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-[12.5px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    scope === sc.id
                      ? 'bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)]'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>

            <div className="flex items-center p-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] shrink-0">
              <button
                type="button"
                onClick={() => setBrowseMode('page')}
                className={`min-h-[30px] px-2.5 rounded-md text-[11.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                  browseMode === 'page'
                    ? 'bg-[var(--bg-tile)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{s.pageView}</span>
              </button>
              <button
                type="button"
                onClick={() => setBrowseMode('scroll')}
                className={`min-h-[30px] px-2.5 rounded-md text-[11.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                  browseMode === 'scroll'
                    ? 'bg-[var(--bg-tile)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <ScrollText className="w-3.5 h-3.5" />
                <span>{s.scrollView}</span>
              </button>
            </div>
          </div>

          {/* Row 2: Search + Simple / Register toggle */}
          <div className="flex items-center gap-2 no-print">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setFlipDir(null);
                  setPageIdx(9999);
                }}
                placeholder={s.khataSearchPlaceholder}
                className="w-full min-w-0 min-h-[40px] pl-9 pr-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px]"
              />
            </div>

            <div className="flex items-center p-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] shrink-0">
              {(['simple', 'account'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setViewMode(m);
                    setFlipDir(null);
                    setPageIdx(9999);
                  }}
                  className={`min-h-[34px] px-2.5 rounded-md text-[11.5px] font-semibold whitespace-nowrap ${
                    viewMode === m
                      ? 'bg-[var(--bg-tile)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {m === 'simple' ? s.simpleView : s.accountView}
                </button>
              ))}
            </div>
          </div>

          {/* Mom-friendly 1-tap Month Switcher (defaults to current month, old months always viewable) */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 no-print">
            {monthChoices.map((m) => {
              const active = selectedMonth === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    setSelectedMonth(m.key);
                    setFlipDir(null);
                    setPageIdx(9999);
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-[12.5px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? 'bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] border-transparent'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {formatBsMonthYear(m.year, m.month, lang)}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setSelectedMonth('all');
                setFlipDir(null);
                setPageIdx(9999);
              }}
              className={`min-h-[34px] px-3 rounded-lg text-[12.5px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                selectedMonth === 'all'
                  ? 'bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] border-transparent'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
              }`}
            >
              {s.allMonths}
            </button>
          </div>

          <p className="text-[11.5px] font-medium text-[var(--text-muted)] text-right sm:hidden no-print">
            {s.khataScrollHint}
          </p>

          {/* PDF Sheets: Button-controlled Page Flip OR Continuous Vertical Scroll (NO swipe-to-flip collision!) */}
          {browseMode === 'scroll' ? (
            <div className="space-y-5">
              {pages.map((p) => (
                <PdfSheet
                  key={`scroll-${scope}-${selectedMonth}-${viewMode}-${p.pageNumber}`}
                  page={p}
                  totalPages={pages.length}
                  shopName={displayShopName}
                  scopeLabel={scopeLabel}
                  viewMode={viewMode}
                  lang={khataLang}
                  highlightId={highlightId}
                  onEditEntry={onEditEntry}
                />
              ))}
            </div>
          ) : (
            <>
              <div>
                <PdfSheet
                  key={`page-${scope}-${selectedMonth}-${viewMode}-${activePage.pageNumber}`}
                  page={activePage}
                  totalPages={pages.length}
                  shopName={displayShopName}
                  scopeLabel={scopeLabel}
                  viewMode={viewMode}
                  lang={khataLang}
                  highlightId={highlightId}
                  animClass={
                    flipDir === 'next' ? 'animate-page-next' : flipDir === 'prev' ? 'animate-page-prev' : ''
                  }
                  onEditEntry={onEditEntry}
                />
              </div>

              {/* Clean Page Flip Controls */}
              <div className="flex items-center justify-between gap-2.5 pt-1 no-print">
                <button
                  type="button"
                  disabled={safeIdx <= 0}
                  onClick={goPrev}
                  className="flex-1 min-h-[46px] px-4 rounded-xl card-clean font-semibold text-[13.5px] flex items-center justify-center gap-1 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>{s.prevPage}</span>
                </button>

                <span className="text-[12.5px] font-semibold text-[var(--text-secondary)] tabular-nums shrink-0 px-1.5">
                  {formatNumber(activePage.pageNumber, lang)} / {formatNumber(pages.length, lang)}
                </span>

                <button
                  type="button"
                  disabled={safeIdx >= pages.length - 1}
                  onClick={goNext}
                  className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] font-semibold text-[13.5px] flex items-center justify-center gap-1 disabled:bg-[var(--bg-surface)] disabled:text-[var(--text-muted)] disabled:border disabled:border-[var(--border-hairline)] disabled:opacity-65"
                >
                  <span>{s.nextPage}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Fullscreen & 90° Rotate Khata Viewer */}
      {isFullscreen &&
        createPortal(
          <div className="fixed inset-0 z-[80] bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden no-print">
            <div
              className={
                isRotated
                  ? 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 w-[100dvh] h-[100vw] flex flex-col bg-[var(--bg-canvas)]'
                  : 'fixed inset-0 flex flex-col bg-[var(--bg-canvas)]'
              }
            >
              {/* Compact Fullscreen Toolbar */}
              <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2.5 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)]">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRotated(false);
                      setIsFullscreen(false);
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-[var(--bg-tile)] text-[var(--text-primary)] text-[12.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>{s.khataExitFullscreen}</span>
                  </button>
                  <span className="text-[12.5px] font-semibold text-[var(--text-secondary)] tabular-nums truncate">
                    {formatNumber(activePage.pageNumber, lang)} / {formatNumber(pages.length, lang)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsRotated((r) => !r)}
                    className={`min-h-[36px] px-3 rounded-lg text-[12.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap border ${
                      isRotated
                        ? 'bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] border-transparent'
                        : 'bg-[var(--bg-tile)] text-[var(--text-primary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>{s.khataRotate}</span>
                  </button>
                  <button
                    type="button"
                    disabled={safeIdx <= 0}
                    onClick={goPrev}
                    aria-label={s.prevPage}
                    className="w-9 h-9 rounded-lg bg-[var(--bg-tile)] border border-[var(--border-hairline)] flex items-center justify-center disabled:opacity-35"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={safeIdx >= pages.length - 1}
                    onClick={goNext}
                    aria-label={s.nextPage}
                    className="w-9 h-9 rounded-lg bg-[var(--bg-tile)] border border-[var(--border-hairline)] flex items-center justify-center disabled:opacity-35"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Smooth Vertical + Horizontal Scrollable Sheet Canvas */}
              <div className="flex-1 min-h-0 overflow-auto touch-pan-x touch-pan-y overscroll-contain p-3 pb-10">
                <PdfSheet
                  key={`fs-${scope}-${selectedMonth}-${viewMode}-${activePage.pageNumber}`}
                  page={activePage}
                  totalPages={pages.length}
                  shopName={displayShopName}
                  scopeLabel={scopeLabel}
                  viewMode={viewMode}
                  lang={khataLang}
                  highlightId={highlightId}
                  onEditEntry={(entry) => {
                    setIsRotated(false);
                    setIsFullscreen(false);
                    onEditEntry(entry);
                  }}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
