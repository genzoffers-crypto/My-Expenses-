import React, { useEffect, useState } from 'react';
import { Check, Loader2, Mic, Pencil, Send, Sparkles, Trash2, X } from 'lucide-react';
import type { AISettings, CustomBook, DraftEntry, EntrySource, Language } from '../types';
import { editDraftsWithAI } from '../utils/aiClient';
import { formatBsShort, formatNumber, formatRupees, getTodayBS } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { getMediaBlob } from '../utils/storage';

const PREVIEW_COLS = 'grid-cols-[46px_minmax(0,1fr)_64px_64px]';

export function MultiEntryReviewSheet({
  initialDrafts,
  source,
  reply,
  receiptId,
  books,
  lang,
  khataEntryLanguage,
  aiEnabled,
  aiSettings,
  onSaveAll,
  onManualEditOne,
  onDraftsChange,
  onDiscardDraft,
  onClose,
}: {
  initialDrafts: DraftEntry[];
  source: EntrySource;
  reply?: string;
  receiptId?: string;
  books?: CustomBook[];
  lang: Language;
  khataEntryLanguage: Language;
  aiEnabled: boolean;
  aiSettings?: AISettings;
  onSaveAll: (drafts: DraftEntry[], source: EntrySource) => void;
  onManualEditOne: (draft: DraftEntry, index: number, allDrafts: DraftEntry[]) => void;
  onDraftsChange?: (drafts: DraftEntry[]) => void;
  onDiscardDraft?: (draft: DraftEntry, source: EntrySource) => void;
  onClose: () => void;
}) {
  const s = getStrings(lang);
  const khataLang: Language = khataEntryLanguage || lang;
  const ks = getStrings(khataLang);
  const [drafts, setDrafts] = useState<DraftEntry[]>(initialDrafts);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [aiInstruction, setAiInstruction] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessage, setAiMessage] = useState(reply || '');
  const [aiError, setAiError] = useState('');
  const [listening, setListening] = useState(false);

  const todayShort = formatBsShort(getTodayBS(), khataLang);

  useEffect(() => {
    setDrafts(initialDrafts);
  }, [initialDrafts]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!receiptId) {
      setReceiptPreview(null);
      return;
    }
    let mounted = true;
    getMediaBlob(receiptId).then((url) => {
      if (mounted && url && url.startsWith('data:image/')) {
        setReceiptPreview(url);
      } else if (mounted) {
        setReceiptPreview(null);
      }
    });
    return () => {
      mounted = false;
    };
  }, [receiptId]);

  const handleRemove = (idx: number) => {
    const removed = drafts[idx];
    if (removed) onDiscardDraft?.(removed, source);
    setDrafts((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      onDraftsChange?.(next);
      return next;
    });
  };

  const handleAIEdit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = aiInstruction.trim();
    if (!clean || drafts.length === 0 || aiBusy) return;
    setAiBusy(true);
    setAiError('');
    const res = await editDraftsWithAI({
      drafts,
      instruction: clean,
      lang,
      entryLang: khataEntryLanguage,
      aiSettings,
    });
    setAiBusy(false);
    if (!res.ok) {
      setAiError(s.aiEditFailed);
      return;
    }
    setDrafts(res.entries);
    onDraftsChange?.(res.entries);
    setAiMessage(res.reply);
    setAiInstruction('');
  };

  const handleMic = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = lang === 'ne' ? 'ne-NP' : lang === 'hi' ? 'hi-IN' : 'en-US';
    rec.onresult = (ev) => {
      const spoken = ev.results[0][0].transcript;
      setAiInstruction((prev) => (prev ? `${prev} ${spoken}` : spoken));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  const totalIn = drafts
    .filter((d) => d.type === 'income' || d.type === 'udhari_repaid_in')
    .reduce((sum, d) => sum + (d.amount || 0), 0);
  const totalOut = drafts
    .filter((d) => d.type === 'expense' || d.type === 'udhari_repaid_out')
    .reduce((sum, d) => sum + (d.amount || 0), 0);
  const netTotal = totalIn - totalOut;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={s.khataPreviewTitle}
        className="w-full max-w-lg max-h-[92dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-hairline)] overflow-hidden"
      >
        {/* Crisp Pinned Header (no backdrop-blur) */}
        <div className="shrink-0 px-5 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold truncate">
              {s.khataPreviewTitle} · {formatNumber(drafts.length, lang)}
            </h2>
            {aiMessage && (
              <p className="text-[12.5px] text-[var(--text-secondary)] truncate mt-0.5">{aiMessage}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={s.closeBtn}
            className="w-10 h-10 rounded-full bg-[var(--bg-tile)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Ruled Khata Copy Register Preview */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-3.5 space-y-3">
          {receiptPreview && (
            <div className="flex items-center gap-3 p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              <img
                src={receiptPreview}
                alt={s.receiptPhoto}
                className="w-12 h-12 rounded-lg object-cover shrink-0 border border-[var(--border-hairline)]"
              />
              <span className="text-[13px] font-medium text-[var(--text-secondary)] truncate">
                {s.receiptPhoto}
              </span>
            </div>
          )}

          <article className="khata-paper rounded-[6px] px-2.5 py-3.5 sm:px-4 sm:py-4">
            <header className="text-center pb-2.5">
              <h3 className="text-[17px] font-extrabold tracking-tight text-[#111113] dark:text-[#F4F4F6] leading-tight">
                {ks.khataBookTitle}
              </h3>
              <p className="text-[11px] font-medium text-[#5E5E66] dark:text-[#A1A1AA] mt-0.5">
                {source === 'voice'
                  ? ks.voiceCaptured
                  : source === 'camera'
                  ? ks.billCaptured
                  : source === 'upload'
                  ? ks.uploadCaptured
                  : ks.foundEntries.replace('{n}', formatNumber(drafts.length, khataLang))}
              </p>
            </header>

            <div className="border border-black/30 dark:border-white/25 overflow-hidden">
              {/* Ruled Table Headers: मिति | विवरण | आय | खर्च */}
              <div
                className={`grid ${PREVIEW_COLS} items-center text-[11px] font-bold text-[#111113] dark:text-[#F4F4F6] border-b border-black/30 dark:border-white/25 bg-[#F7F7F8] dark:bg-white/[0.04]`}
              >
                <span className="px-1 py-2 border-r border-black/20 dark:border-white/20 text-center">
                  {ks.registerDate}
                </span>
                <span className="px-2 py-2 border-r border-black/20 dark:border-white/20 text-center">
                  {ks.colDescription}
                </span>
                <span className="px-1 py-2 border-r border-black/20 dark:border-white/20 text-center">
                  {ks.simpleMoneyIn}
                </span>
                <span className="px-1 py-2 text-center">{ks.simpleMoneyOut}</span>
              </div>

              {drafts.length === 0 ? (
                <p className="py-10 text-center text-[13.5px] text-[var(--text-muted)]">
                  {ks.noEntriesYet}
                </p>
              ) : (
                <div className="divide-y divide-black/15 dark:divide-white/15">
                  {drafts.map((draft, idx) => {
                    const type = draft.type || 'expense';
                    const category = draft.category || (type === 'income' ? 'sales' : 'stock');
                    const amount = draft.amount || 0;
                    const isIn = type === 'income' || type === 'udhari_repaid_in';
                    const isOut = type === 'expense' || type === 'udhari_repaid_out';
                    const isCredit = type === 'udhari_given' || type === 'udhari_taken';
                    const label = draft.note || ks.categories[category];

                    return (
                      <div
                        key={draft.draftId || idx}
                        className={`grid ${PREVIEW_COLS} items-stretch tabular-nums min-h-[48px]`}
                      >
                        <span className="px-1 py-2 border-r border-black/15 dark:border-white/15 text-[10.5px] font-medium text-[#3F3F46] dark:text-[#A1A1AA] flex items-center justify-center text-center leading-tight">
                          {todayShort}
                        </span>

                        <div className="px-2 py-1.5 border-r border-black/15 dark:border-white/15 flex flex-col justify-center min-w-0">
                          <span className="text-[12.5px] font-semibold text-[#111113] dark:text-[#F4F4F6] leading-snug break-words">
                            {draft.personName ? `${draft.personName} · ${label}` : label}
                          </span>
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                            {isCredit && (
                              <span className="text-[10px] font-semibold text-[#A65E0E] dark:text-[#E5A955]">
                                {type === 'udhari_given' ? ks.udhariGiven : ks.udhariTaken}
                              </span>
                            )}
                            <span className="text-[10px] text-[#5E5E66] dark:text-[#A1A1AA]">
                              {(books && books.find((b) => b.id === draft.scope)?.name) ||
                                (draft.scope === 'home' ? ks.homeScope : ks.shop)}
                            </span>
                            <div className="flex items-center gap-1 ml-auto">
                              <button
                                type="button"
                                onClick={() => onManualEditOne(draft, idx, drafts)}
                                aria-label={s.editManual}
                                className="h-6 px-1.5 rounded bg-black/[0.06] dark:bg-white/[0.1] text-[#111113] dark:text-[#F4F4F6] inline-flex items-center gap-1 text-[10.5px] font-semibold"
                              >
                                <Pencil className="w-2.5 h-2.5" />
                                <span>{s.edit}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemove(idx)}
                                aria-label={s.removeItem}
                                className="w-6 h-6 rounded bg-red-500/12 text-[#C0322B] dark:text-[#EE6C68] flex items-center justify-center"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>

                        <span className="px-1.5 py-2 border-r border-black/15 dark:border-white/15 text-[12px] font-bold text-[#0E7A4A] dark:text-[#2EB872] flex items-center justify-end whitespace-nowrap">
                          {isIn ? formatNumber(amount, khataLang) : isCredit && type === 'udhari_taken' ? formatNumber(amount, khataLang) : ''}
                        </span>

                        <span className="px-1.5 py-2 text-[12px] font-bold text-[#C0322B] dark:text-[#EE6C68] flex items-center justify-end whitespace-nowrap">
                          {isOut ? formatNumber(amount, khataLang) : isCredit && type === 'udhari_given' ? formatNumber(amount, khataLang) : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Shaded Total Box matching KhataBookScreen PDF Sheet */}
            <footer className="mt-3 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5 text-[11px] font-medium tabular-nums text-[#5E5E66] dark:text-[#A1A1AA]">
                <span>
                  {ks.simpleMoneyIn}:{' '}
                  <strong className="text-[#0E7A4A] dark:text-[#2EB872] font-semibold">
                    {formatRupees(totalIn, khataLang)}
                  </strong>
                </span>
                <span>
                  {ks.simpleMoneyOut}:{' '}
                  <strong className="text-[#C0322B] dark:text-[#EE6C68] font-semibold">
                    {formatRupees(totalOut, khataLang)}
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <span className="text-[12.5px] font-bold text-[#111113] dark:text-[#F4F4F6]">
                  {ks.sheetTotal} :
                </span>
                <span className="min-w-[88px] h-[28px] px-2 inline-flex items-center justify-end bg-[#EFEFF2] dark:bg-[#232329] border border-black/25 dark:border-white/25 rounded-[3px] text-[12.5px] font-bold text-[#111113] dark:text-[#F4F4F6] tabular-nums whitespace-nowrap">
                  {netTotal < 0 ? '-' : ''}
                  {formatRupees(Math.abs(netTotal), khataLang)}
                </span>
              </div>
            </footer>
            <p className="mt-2.5 text-[11px] text-center text-[#5E5E66] dark:text-[#A1A1AA]">
              {s.draftsSavedNotice}
            </p>
          </article>
        </div>

        {/* AI Edit + Accept / Later Footer */}
        <div className="shrink-0 p-4 pt-3 pb-safe bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] space-y-3">
          {aiEnabled && drafts.length > 0 && (
            <form onSubmit={handleAIEdit} className="space-y-1.5">
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)]">
                <span className="w-8 h-8 rounded-lg bg-[var(--bg-surface)] text-[var(--text-secondary)] flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={aiInstruction}
                  onChange={(e) => setAiInstruction(e.target.value)}
                  placeholder={s.aiEditPlaceholder}
                  className="flex-1 min-w-0 bg-transparent text-[13.5px] px-1 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleMic}
                  aria-label={s.voice}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    listening ? 'bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#09090B]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={!aiInstruction.trim() || aiBusy}
                  aria-label={s.editWithAI}
                  className="w-8 h-8 rounded-lg bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] shrink-0 disabled:opacity-30 flex items-center justify-center"
                >
                  {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                </button>
              </div>
              {aiError && <p className="text-[12px] text-[var(--accent-red)] px-2">{aiError}</p>}
            </form>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[50px] px-4 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[var(--text-secondary)] text-[13.5px] font-semibold whitespace-nowrap"
            >
              {s.khataLaterBtn}
            </button>
            <button
              type="button"
              disabled={drafts.length === 0}
              onClick={() => onSaveAll(drafts, source)}
              className="flex-1 min-h-[50px] rounded-xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[15.5px] font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 active:scale-[0.98] transition-transform"
            >
              <Check className="w-4 h-4" strokeWidth={2.5} />
              <span>
                {s.khataSaveBtn} ({formatNumber(drafts.length, lang)})
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
