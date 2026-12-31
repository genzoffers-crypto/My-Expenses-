import React, { useEffect, useRef, useState } from 'react';
import { Camera, Copy, Eye, Repeat, Trash2, X } from 'lucide-react';
import type {
  BookScope,
  CategoryId,
  CustomBook,
  EntrySource,
  EntryType,
  Language,
  LedgerEntry,
  PaymentMode,
  QuickTemplate,
} from '../types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../types';
import { getPaymentModeLabel } from '../utils/security';
import {
  bsToAd,
  formatBsShort,
  formatRupees,
  fromDevanagariDigits,
  getActiveCurrencySymbol,
  getMonthDays,
  getTodayBS,
} from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { evaluateAmountExpression, formatSimpleRegisterLine, getCashEffect } from '../utils/ledger';
import { localizeText } from '../utils/localizeText';
import { deleteMediaBlob, getMediaBlob, saveMediaBlob } from '../utils/storage';

export interface EntryDraftInit {
  entry?: LedgerEntry;
  defaultType?: EntryType;
  prefill?: Partial<LedgerEntry> & { aiFields?: string[] };
  source?: EntrySource;
  isReviewMode?: boolean;
}

export function EntrySheet({
  init,
  currentCashBalance,
  lastEntry,
  templates = [],
  knownCustomers = [],
  books,
  defaultScope,
  lang,
  khataEntryLanguage,
  onSave,
  onDelete,
  onDuplicate,
  requestCloseRef,
  onClose,
}: {
  init: EntryDraftInit;
  currentCashBalance: number;
  lastEntry?: LedgerEntry;
  templates?: QuickTemplate[];
  knownCustomers?: Array<{ name: string; phone?: string }>;
  books?: CustomBook[];
  defaultScope?: BookScope;
  lang: Language;
  khataEntryLanguage?: Language;
  onSave: (data: Omit<LedgerEntry, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => void;
  onDelete?: (entry: LedgerEntry) => void;
  onDuplicate?: (entry: LedgerEntry) => void;
  requestCloseRef?: React.MutableRefObject<(() => boolean) | null>;
  onClose: () => void;
}) {
  const s = getStrings(lang);
  const khataLang = khataEntryLanguage || lang;
  const ks = getStrings(khataLang);
  const bookList: CustomBook[] =
    books && books.length > 0
      ? books
      : [
          { id: 'shop', name: s.shop, isDefault: true },
          { id: 'home', name: s.homeScope },
        ];
  const todayBs = getTodayBS();
  const base = init.entry || init.prefill;
  const aiFields = new Set(init.prefill?.aiFields || []);

  const [type, setType] = useState<EntryType>(base?.type || init.defaultType || 'income');
  const [scope, setScope] = useState<BookScope>(base?.scope || defaultScope || bookList[0]?.id || 'shop');
  const [amountStr, setAmountStr] = useState<string>(base?.amount ? String(base.amount) : '');
  const [costStr, setCostStr] = useState<string>(base?.costPrice !== undefined ? String(base.costPrice) : '');
  const [qtyStr, setQtyStr] = useState<string>(base?.quantity ? String(base.quantity) : '1');
  const [note, setNote] = useState<string>(base?.note || '');
  const [category, setCategory] = useState<CategoryId>(
    base?.category || ((init.defaultType || 'income') === 'expense' ? 'stock' : 'sales')
  );
  const [personName, setPersonName] = useState<string>(base?.personName || '');
  const [personPhone, setPersonPhone] = useState<string>(base?.personPhone || '');
  const [dueDate, setDueDate] = useState<string>(base?.dueDate || '');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(base?.paymentMode || 'cash');
  const [bsYear, setBsYear] = useState<number>(base?.bsYear || todayBs.year);
  const [bsMonth, setBsMonth] = useState<number>(base?.bsMonth || todayBs.month);
  const [bsDay, setBsDay] = useState<number>(base?.bsDay || todayBs.day);
  const [receiptId, setReceiptId] = useState<string | undefined>(base?.receiptId);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [showReceiptFull, setShowReceiptFull] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [error, setError] = useState<string>('');
  const fileRef = useRef<HTMLInputElement>(null);

  const isDirty =
    !init.entry &&
    !init.isReviewMode &&
    Boolean(amountStr.trim() || note.trim() || personName.trim() || personPhone.trim() || receiptId);

  const handleRequestClose = (): boolean => {
    if (showReceiptFull) {
      setShowReceiptFull(false);
      return true;
    }
    if (isDirty && !showDiscardConfirm) {
      setShowDiscardConfirm(true);
      return true;
    }
    onClose();
    return false;
  };

  useEffect(() => {
    if (!requestCloseRef) return;
    requestCloseRef.current = handleRequestClose;
    return () => {
      requestCloseRef.current = null;
    };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleRequestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (!receiptId) {
      setReceiptPreview(null);
      return;
    }
    let mounted = true;
    getMediaBlob(receiptId).then((url) => {
      if (mounted && url) setReceiptPreview(url);
    });
    return () => {
      mounted = false;
    };
  }, [receiptId]);

  const isExpenseLike = type === 'expense' || type === 'udhari_repaid_out';
  const needsPerson =
    type === 'udhari_given' ||
    type === 'udhari_taken' ||
    type === 'udhari_repaid_in' ||
    type === 'udhari_repaid_out';
  const catList: CategoryId[] = isExpenseLike ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const evalResult = evaluateAmountExpression(amountStr);
  const parsedAmount = evalResult.valid ? evalResult.amount : 0;
  const primaryBookId = bookList[0]?.id || 'shop';
  const projectedBalance =
    currentCashBalance +
    (scope === primaryBookId && paymentMode === 'cash' ? getCashEffect({ type, amount: parsedAmount }) : 0);

  const handleTypeChange = (nextType: EntryType) => {
    setType(nextType);
    const exp = nextType === 'expense' || nextType === 'udhari_repaid_out';
    if (exp && !EXPENSE_CATEGORIES.includes(category as typeof EXPENSE_CATEGORIES[number])) {
      setCategory('stock');
    } else if (!exp && !INCOME_CATEGORIES.includes(category as typeof INCOME_CATEGORIES[number])) {
      setCategory('sales');
    }
  };

  const handleAttachPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result);
      const key = `rcpt_${Date.now()}`;
      await saveMediaBlob(key, dataUrl);
      setReceiptId(key);
      setReceiptPreview(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = evaluateAmountExpression(amountStr);
    if (!check.valid) {
      setError(s.invalidAmount);
      return;
    }
    // Common-sense rule: never block saving a credit entry if no customer name was written on the note
    setError('');
    const safeDay = Math.min(getMonthDays(bsYear, bsMonth), Math.max(1, bsDay));
    const costClean = fromDevanagariDigits(costStr).trim();
    const costNum = costClean ? Math.max(0, Math.round(Number(costClean) || 0)) : undefined;
    const qtyNum = Math.max(1, Math.round(Number(fromDevanagariDigits(qtyStr)) || 1));

    onSave(
      {
        type,
        scope,
        amount: check.amount,
        costPrice: type === 'income' && costNum !== undefined && costClean ? costNum : undefined,
        quantity: type === 'income' && costClean ? qtyNum : undefined,
        note: note.trim() || s.categories[category],
        category,
        personName: personName.trim() || undefined,
        personPhone: personPhone.trim() || undefined,
        dueDate: needsPerson && dueDate ? dueDate : undefined,
        paymentMode,
        adDate: bsToAd({ year: bsYear, month: bsMonth, day: safeDay }),
        bsYear,
        bsMonth,
        bsDay: safeDay,
        receiptId,
        source: init.entry?.source || init.source || 'manual',
      },
      init.entry?.id
    );
  };

  const highlightIfAi = (field: string) =>
    init.isReviewMode && aiFields.has(field) ? 'ring-2 ring-[var(--accent-green)]/50' : '';

  const quickAmounts = [100, 200, 500, 1000, 2000];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={init.entry ? s.editEntry : s.addEntry}
        className="w-full max-w-lg max-h-[92dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-hairline)] overflow-hidden"
      >
        <div className="shrink-0 flex items-center justify-between px-5 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)]">
          <h2 className="text-[19px] font-bold">
            {init.isReviewMode ? s.confirmEntry : init.entry ? s.editEntry : s.addEntry}
          </h2>
          <button
            type="button"
            onClick={handleRequestClose}
            aria-label={s.closeBtn}
            className="w-10 h-10 rounded-full bg-[var(--bg-tile)] border border-[var(--border-hairline)] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {showDiscardConfirm && (
          <div className="shrink-0 px-5 py-3 bg-[var(--bg-insight)] border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
            <span className="text-[13px] font-semibold text-[var(--text-primary)]">{s.unsavedChangesConfirm}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="min-h-[34px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] font-semibold"
              >
                {s.keepEditingBtn}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[34px] px-3 rounded-xl bg-red-500/15 text-[var(--accent-red)] text-[12.5px] font-bold"
              >
                {s.discardBtn}
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 space-y-4">
          {init.isReviewMode && (
            <p className="text-[13px] font-medium px-3.5 py-2.5 rounded-xl bg-[var(--bg-insight)] text-[var(--accent-green)]">
              {init.source === 'voice'
                ? `${s.voiceCaptured} · ${s.aiFilledNote}`
                : init.source === 'camera'
                ? `${s.billCaptured} · ${s.aiFilledNote}`
                : init.source === 'upload'
                ? `${s.uploadCaptured} · ${s.aiFilledNote}`
                : s.aiFilledNote}
            </p>
          )}

          {/* Quick Favorite Templates */}
          {!init.entry && !init.isReviewMode && templates.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[12px] font-semibold text-[var(--text-secondary)] px-0.5">{s.favorites}</p>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {templates.map((tpl) => {
                  const localizedLabel = localizeText(tpl.label, lang);
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setType(tpl.type);
                        setScope(tpl.scope);
                        setAmountStr(String(tpl.amount));
                        setCategory(tpl.category);
                        setNote(localizedLabel);
                        setError('');
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 flex items-center gap-1.5 active:scale-[0.97] transition-transform"
                    >
                      <span>{localizedLabel}</span>
                      <span className={tpl.type === 'expense' ? 'text-[var(--accent-red)] tabular-nums' : 'text-[var(--accent-green)] tabular-nums'}>
                        {formatRupees(tpl.amount, lang)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Fast Helper: Repeat last entry */}
          {!init.entry && !init.isReviewMode && lastEntry && (
            <button
              type="button"
              onClick={() => {
                setType(lastEntry.type);
                setScope(lastEntry.scope);
                setAmountStr(String(lastEntry.amount));
                setCategory(lastEntry.category);
                setNote(localizeText(lastEntry.note, lang));
                setPersonName(localizeText(lastEntry.personName, lang));
                setPersonPhone(lastEntry.personPhone || '');
                setPaymentMode(lastEntry.paymentMode || 'cash');
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] font-semibold text-[var(--text-secondary)] flex items-center justify-center gap-2"
            >
              <Repeat className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {s.repeatLast}: {localizeText(lastEntry.note, lang)} ({formatRupees(lastEntry.amount, lang)})
              </span>
            </button>
          )}

          {/* Printable Ledger Row Preview */}
          <div className="khata-paper rounded-[6px] overflow-hidden">
            <div className="px-3 py-1.5 border-b border-black/20 dark:border-white/20 bg-[#F7F7F8] dark:bg-white/[0.04] flex items-center justify-between gap-2 text-[11px] font-semibold text-[#5E5E66] dark:text-[#A1A1AA]">
              <span>{ks.simpleNotePreview}</span>
              <span className="tabular-nums text-[#111113] dark:text-[#F4F4F6]">
                {ks.simpleCashLeft}: {formatRupees(projectedBalance, khataLang)}
              </span>
            </div>
            <div
              className={`grid grid-cols-[62px_1fr_auto] items-stretch ${
                init.isReviewMode ? 'bg-amber-50/90 dark:bg-amber-950/30' : ''
              }`}
            >
              <span className="px-2 py-3 border-r border-black/15 dark:border-white/15 text-[11.5px] font-medium text-[#3F3F46] dark:text-[#A1A1AA] tabular-nums flex items-center justify-center">
                {formatBsShort({ year: bsYear, month: bsMonth, day: bsDay }, khataLang)}
              </span>
              <span className="px-3 py-3 text-[13.5px] font-medium text-[#111113] dark:text-[#F4F4F6] leading-snug flex items-center min-w-0 break-words">
                {parsedAmount > 0
                  ? formatSimpleRegisterLine(
                      { type, amount: parsedAmount, note, personName, category },
                      khataLang,
                      note.trim() || ks.categories[category],
                      personName.trim()
                    )
                  : note.trim() || s.notePlaceholder}
              </span>
              <span
                className={`px-3 py-3 border-l border-black/15 dark:border-white/15 text-right text-[13.5px] font-semibold tabular-nums flex flex-col items-end justify-center shrink-0 ${
                  isExpenseLike
                    ? 'text-[#C0322B] dark:text-[#EE6C68]'
                    : type === 'udhari_given' || type === 'udhari_taken'
                    ? 'text-[#A65E0E] dark:text-[#E5A955]'
                    : 'text-[#0E7A4A] dark:text-[#2EB872]'
                }`}
              >
                <span>
                  {parsedAmount > 0
                    ? `${isExpenseLike ? '-' : type === 'income' || type === 'udhari_repaid_in' ? '+' : ''}${formatRupees(parsedAmount, khataLang)}`
                    : '—'}
                </span>
                {(type === 'udhari_given' || type === 'udhari_taken') && parsedAmount > 0 && (
                  <span className="text-[10px] font-semibold">{ks.simpleOnCredit}</span>
                )}
              </span>
            </div>
          </div>

          {/* Entry Type Selector */}
          <div className={`grid grid-cols-2 gap-2 ${highlightIfAi('type')}`}>
            {(
              [
                { id: 'income', label: s.moneyIn },
                { id: 'expense', label: s.moneyOut },
                { id: 'udhari_given', label: s.udhariGiven },
                { id: 'udhari_taken', label: s.udhariTaken },
              ] as { id: EntryType; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleTypeChange(opt.id)}
                className={`min-h-[48px] px-3 rounded-xl text-[14px] font-semibold border transition-colors ${
                  type === opt.id
                    ? opt.id === 'expense'
                      ? 'bg-[#C0322B] text-white border-transparent'
                      : opt.id.startsWith('udhari')
                      ? 'bg-[#A65E0E] text-white border-transparent'
                      : 'bg-[#0E7A4A] text-white border-transparent'
                    : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Book / Account Selector (segmented for 2 books, scrollable single-line row for 3+) */}
          <div className={highlightIfAi('scope')}>
            {bookList.length <= 2 ? (
              <div className="flex items-center p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                {bookList.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setScope(b.id)}
                    className={`flex-1 min-h-[40px] rounded-lg text-[14px] font-semibold whitespace-nowrap transition-colors ${
                      scope === b.id
                        ? 'bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {bookList.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setScope(b.id)}
                    className={`min-h-[40px] px-4 rounded-xl text-[13.5px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      scope === b.id
                        ? 'bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] border-transparent'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Payment Mode Selector */}
          <div>
            <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">{s.paymentModeLabel}</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['cash', 'qr', 'wallet', 'bank'] as PaymentMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPaymentMode(mode)}
                  className={`min-h-[40px] px-2.5 rounded-xl text-[12.5px] font-semibold border transition-colors ${
                    paymentMode === mode
                      ? 'bg-[var(--accent-forest)] text-white border-transparent'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {getPaymentModeLabel(mode, lang)}
                </button>
              ))}
            </div>
          </div>

          {/* Amount + Inline Math Calculator + Quick Amount Chips */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-[13px] font-medium text-[var(--text-secondary)]" htmlFor="entry-amount">
                {s.amount} ({getActiveCurrencySymbol()})
              </label>
              {evalResult.isExpression && evalResult.valid ? (
                <span className="text-[13px] font-bold text-[var(--accent-green)] tabular-nums">
                  = {formatRupees(evalResult.amount, lang)}
                </span>
              ) : (
                <span className="text-[11px] text-[var(--text-muted)] truncate">{s.calcHint}</span>
              )}
            </div>
            <input
              id="entry-amount"
              type="text"
              inputMode="text"
              value={amountStr}
              onChange={(e) => {
                setAmountStr(e.target.value);
                setError('');
              }}
              placeholder="0"
              className={`w-full min-h-[60px] px-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[28px] font-bold tabular-nums text-[var(--text-primary)] ${highlightIfAi('amount')}`}
            />
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar mt-2">
              {quickAmounts.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    setAmountStr(String(amt));
                    setError('');
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] font-semibold tabular-nums whitespace-nowrap shrink-0"
                >
                  {formatRupees(amt, lang)}
                </button>
              ))}
            </div>
          </div>

          {/* Note / Particular */}
          <label className="block">
            <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">{s.note}</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={s.notePlaceholder}
              className={`w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[15px] ${highlightIfAi('note')}`}
            />
          </label>

          {/* Category */}
          <div className={highlightIfAi('category')}>
            <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">{s.category}</span>
            <div className="flex flex-wrap gap-2">
              {catList.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-[13px] font-semibold border transition-colors ${
                    category === cat
                      ? 'bg-[var(--accent-forest)] text-white border-transparent'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {s.categories[cat]}
                </button>
              ))}
            </div>
          </div>

          {/* Person Name + Autocomplete + Phone + Optional Due Date */}
          <div className="space-y-3">
            <label className="block">
              <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
                {s.personOptional}
              </span>
              <input
                type="text"
                list="khata-customers-list"
                value={personName}
                onChange={(e) => {
                  const val = e.target.value;
                  setPersonName(val);
                  setError('');
                  const matched = knownCustomers.find((c) => c.name.toLowerCase() === val.trim().toLowerCase());
                  if (matched?.phone && !personPhone) {
                    setPersonPhone(matched.phone);
                  }
                }}
                placeholder={s.personName}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[15px]"
              />
              {knownCustomers.length > 0 && (
                <datalist id="khata-customers-list">
                  {knownCustomers.map((c) => (
                    <option key={c.name} value={c.name} />
                  ))}
                </datalist>
              )}
            </label>

            <div className={`grid ${needsPerson ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5`}>
              <label className="block">
                <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
                  {s.phoneOptional}
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  value={personPhone}
                  onChange={(e) => setPersonPhone(e.target.value)}
                  placeholder="98XXXXXXXX"
                  className="w-full min-h-[46px] px-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[14.5px] tabular-nums"
                />
              </label>
              {needsPerson && (
                <label className="block">
                  <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
                    {s.dueDateOptional}
                  </span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13.5px] tabular-nums"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Profit tracking (Cost Price + Quantity on sales) */}
          {type === 'income' && (
            <div className="grid grid-cols-3 gap-2.5 items-end">
              <label className="col-span-2 block min-w-0">
                <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5 leading-tight">
                  {s.costPrice}
                  <span className="block text-[11px] font-normal text-[var(--text-muted)] truncate">
                    {s.costPriceHint}
                  </span>
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={costStr}
                  onChange={(e) => setCostStr(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[15px] tabular-nums"
                />
              </label>
              <label className="block min-w-0">
                <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5 leading-tight">
                  {s.quantity}
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={qtyStr}
                  onChange={(e) => setQtyStr(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[15px] tabular-nums text-center"
                />
              </label>
            </div>
          )}

          {/* BS Date Picker */}
          <div>
            <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">{s.dateBs}</span>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                aria-label="BS Year"
                min={2080}
                max={2085}
                value={bsYear}
                onChange={(e) => setBsYear(Number(e.target.value) || todayBs.year)}
                className="min-h-[46px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[14px] tabular-nums text-center"
              />
              <input
                type="number"
                aria-label="BS Month"
                min={1}
                max={12}
                value={bsMonth}
                onChange={(e) => setBsMonth(Math.min(12, Math.max(1, Number(e.target.value) || 1)))}
                className="min-h-[46px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[14px] tabular-nums text-center"
              />
              <input
                type="number"
                aria-label="BS Day"
                min={1}
                max={getMonthDays(bsYear, bsMonth)}
                value={bsDay}
                onChange={(e) => setBsDay(Math.min(getMonthDays(bsYear, bsMonth), Math.max(1, Number(e.target.value) || 1)))}
                className="min-h-[46px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[14px] tabular-nums text-center"
              />
            </div>
          </div>

          {/* Receipt Photo Attachment */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <span className="text-[14px] font-medium shrink-0">{s.receiptPhoto}</span>
            <div className="flex flex-wrap items-center gap-2">
              {receiptPreview && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowReceiptFull(true)}
                    className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-tile)] text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Eye className="w-4 h-4 shrink-0" />
                    <span>{s.viewPhoto}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (receiptId) await deleteMediaBlob(receiptId);
                      setReceiptId(undefined);
                      setReceiptPreview(null);
                    }}
                    className="w-[38px] h-[38px] rounded-xl bg-[var(--bg-tile)] text-[var(--accent-red)] inline-flex items-center justify-center shrink-0"
                    aria-label={s.removePhoto}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-tile)] text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Camera className="w-4 h-4 shrink-0" />
                <span>{receiptPreview ? s.changePhoto : s.attachPhoto}</span>
              </button>
              <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleAttachPhoto} />
            </div>
          </div>

          {error && <p className="text-[14px] font-semibold text-[var(--accent-red)] px-1">{error}</p>}
          </div>

          {/* Pinned Action Buttons Footer */}
          <div className="shrink-0 px-5 py-3.5 pb-safe bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] flex items-center gap-2.5">
            {init.entry && onDuplicate && (
              <button
                type="button"
                onClick={() => onDuplicate(init.entry!)}
                aria-label={s.duplicate}
                className="min-h-[52px] w-14 rounded-2xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0"
              >
                <Copy className="w-5 h-5" />
              </button>
            )}
            {init.entry && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(init.entry!)}
                aria-label={s.delete}
                className="min-h-[52px] w-14 rounded-2xl bg-red-500/15 text-[var(--accent-red)] flex items-center justify-center shrink-0"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
            <button
              type="submit"
              className="flex-1 min-h-[52px] rounded-2xl bg-[var(--accent-green)] text-white dark:text-[#07130C] text-[16px] font-bold active:scale-[0.98] transition-transform"
            >
              {s.save}
            </button>
          </div>
        </form>
      </div>

      {showReceiptFull && receiptPreview && (
        <div className="fixed inset-0 z-[60] bg-black/90 flex flex-col items-center justify-center p-4">
          <img src={receiptPreview} alt={s.receiptPhoto} className="max-h-[80dvh] rounded-2xl object-contain" />
          <button
            type="button"
            onClick={() => setShowReceiptFull(false)}
            className="mt-4 min-h-[48px] px-6 rounded-2xl bg-white text-black font-semibold"
          >
            {s.closeBtn}
          </button>
        </div>
      )}
    </div>
  );
}
