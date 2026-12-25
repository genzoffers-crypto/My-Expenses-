import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Clock,
  History,
  ImagePlus,
  Loader2,
  Mic,
  Pencil,
  Send,
  Settings as SettingsIcon,
  Square,
  SquarePen,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { AIMessage, AppStateData, ChatSession, DraftEntry } from '../types';
import { compressImageDataUrl } from '../utils/aiClient';
import { formatNumber, formatRupees } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { formatSimpleRegisterLine } from '../utils/ledger';
import { getMediaBlob, saveMediaBlob } from '../utils/storage';
import { BrandLogo, TopHeader } from './UI';

export function AIScreen({
  state,
  aiBusy,
  interruptedPrompt,
  onSendMessage,
  onStopAI,
  onRetryInterrupted,
  onDismissInterrupted,
  onBack,
  onOpenSettings,
  onNewChat,
  onSelectChatSession,
  onDeleteChatSession,
  onClearCurrentChat,
  onOpenQueue,
  onConfirmEntries,
  onOpenDraftsReview,
  onUpdateMessageStatus,
}: {
  state: AppStateData;
  aiBusy: boolean;
  interruptedPrompt?: string | null;
  onSendMessage: (cleanText: string, imgData?: string | null, receiptId?: string) => void;
  onStopAI: () => void;
  onRetryInterrupted?: () => void;
  onDismissInterrupted?: () => void;
  onBack: () => void;
  onOpenSettings: () => void;
  onNewChat: () => void;
  onSelectChatSession: (session: ChatSession) => void;
  onDeleteChatSession: (sessionId: string) => void;
  onClearCurrentChat?: () => void;
  onOpenQueue: () => void;
  onConfirmEntries: (entries: DraftEntry[], msgId: string) => void;
  onOpenDraftsReview: (drafts: DraftEntry[], reply: string, msgId: string, receiptId?: string) => void;
  onUpdateMessageStatus: (msgId: string, status: 'saved' | 'cancelled') => void;
}) {
  const lang = state.settings.language;
  const s = getStrings(lang);
  const [showSessions, setShowSessions] = useState(false);
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [attachedImg, setAttachedImg] = useState<string | null>(null);
  const [hydratedImgs, setHydratedImgs] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const missing = state.aiMessages.filter(
      (m) => m.imageMediaKey && !m.imagePreview && !hydratedImgs[m.imageMediaKey]
    );
    if (missing.length === 0) return;
    Promise.all(
      missing.map(async (m) => {
        const key = m.imageMediaKey!;
        const blob = await getMediaBlob(key);
        return blob ? { key, blob } : null;
      })
    ).then((items) => {
      if (!active) return;
      const updates: Record<string, string> = {};
      for (const it of items) {
        if (it) updates[it.key] = it.blob;
      }
      if (Object.keys(updates).length > 0) {
        setHydratedImgs((prev) => ({ ...prev, ...updates }));
      }
    });
    return () => {
      active = false;
    };
  }, [state.aiMessages, hydratedImgs]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [state.aiMessages.length, aiBusy]);

  useEffect(() => {
    if (!showSessions) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSessions(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showSessions]);

  const handlePickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const compressed = await compressImageDataUrl(String(reader.result), 1200, 0.82);
      setAttachedImg(compressed);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const sendMessage = async (raw: string) => {
    const clean = raw.trim();
    const imgData = attachedImg;
    if ((!clean && !imgData) || aiBusy) return;

    setInput('');
    setAttachedImg(null);

    let receiptId: string | undefined;
    if (imgData) {
      receiptId = `rcpt_${Date.now()}`;
      await saveMediaBlob(receiptId, imgData);
      setHydratedImgs((prev) => ({ ...prev, [receiptId!]: imgData }));
    }

    onSendMessage(clean, imgData, receiptId);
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
    const r = new Rec();
    r.lang = lang === 'ne' ? 'ne-NP' : lang === 'hi' ? 'hi-IN' : 'en-US';
    r.onresult = (ev) => {
      const spoken = ev.results[0][0].transcript;
      setInput((prev) => (prev ? `${prev} ${spoken}` : spoken));
    };
    r.onerror = () => setListening(false);
    r.onend = () => setListening(false);
    setListening(true);
    r.start();
  };

  const isEmpty = state.aiMessages.length === 0;

  return (
    <div className="fixed inset-0 z-10 flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden">
      <div className="max-w-lg lg:max-w-3xl mx-auto w-full flex-1 min-h-0 flex flex-col">
        <div className="shrink-0">
          <TopHeader
            title={s.aiTitle}
            onBack={onBack}
            backLabel={s.backBtn}
            rightAction={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowSessions(true)}
                  aria-label={s.pastChats}
                  className="w-10 h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center"
                >
                  <History className="w-4.5 h-4.5" strokeWidth={1.9} />
                </button>
                <button
                  type="button"
                  onClick={onNewChat}
                  aria-label={s.newChat}
                  className="w-10 h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center"
                >
                  <SquarePen className="w-4.5 h-4.5" strokeWidth={1.9} />
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label={s.aiSettings}
                  className="w-10 h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center"
                >
                  <SettingsIcon className="w-4.5 h-4.5" strokeWidth={1.9} />
                </button>
              </div>
            }
          />
          {state.queue.length > 0 && (
            <div className="px-4 pb-2">
              <button
                type="button"
                onClick={onOpenQueue}
                className="w-full px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-left"
              >
                <span className="text-[12.5px] font-medium text-[var(--text-primary)] flex items-center gap-1.5 truncate">
                  <Clock className="w-4 h-4 text-[var(--accent-blue)] shrink-0" />
                  <span className="truncate">
                    {s.pendingReviewsLabel.replace('{n}', formatNumber(state.queue.length, lang))}
                  </span>
                </span>
                <span className="text-[12px] font-semibold text-[var(--accent-blue)] shrink-0">
                  {s.openPendingReviews}
                </span>
              </button>
            </div>
          )}
          {interruptedPrompt && (
            <div className="px-4 pb-2">
              <div className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[12.5px]">
                <span className="text-[var(--text-secondary)] truncate min-w-0">
                  {s.aiInterruptedNotice}
                </span>
                <div className="flex items-center gap-2.5 shrink-0">
                  {onRetryInterrupted && (
                    <button
                      type="button"
                      onClick={onRetryInterrupted}
                      className="font-semibold text-[var(--accent-blue)] whitespace-nowrap"
                    >
                      {s.aiRetryLast}
                    </button>
                  )}
                  {onDismissInterrupted && (
                    <button
                      type="button"
                      onClick={onDismissInterrupted}
                      aria-label={s.closeBtn}
                      className="text-[var(--text-muted)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Chat Thread ONLY */}
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 space-y-3"
        >
          {isEmpty ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 py-8">
              <BrandLogo size={52} className="mb-4" />
              <h2 className="text-[19px] font-semibold tracking-tight text-[var(--text-primary)]">
                {s.aiWelcomeTitle}
              </h2>
              <p className="text-[14px] text-[var(--text-muted)] mt-1.5 max-w-[260px] leading-relaxed">
                {s.aiWelcomeSubtitle}
              </p>
            </div>
          ) : (
            <>
              {state.aiMessages.map((msg) => {
                const drafts: DraftEntry[] =
                  msg.pendingEntries || (msg.pendingEntry ? [msg.pendingEntry as DraftEntry] : []);
                const status =
                  msg.entriesStatus ||
                  (msg.pendingEntry?.confirmed
                    ? 'saved'
                    : msg.pendingEntry?.cancelled
                    ? 'cancelled'
                    : 'pending');

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[86%] rounded-[22px] px-4 py-2.5 text-[15px] leading-relaxed space-y-2 ${
                        msg.role === 'user'
                          ? 'bg-[var(--accent-forest)] text-white rounded-br-md'
                          : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] rounded-bl-md'
                      }`}
                    >
                      {(msg.imagePreview || (msg.imageMediaKey && hydratedImgs[msg.imageMediaKey])) && (
                        <img
                          src={msg.imagePreview || hydratedImgs[msg.imageMediaKey!]}
                          alt={s.receiptPhoto}
                          className="w-full max-w-[220px] max-h-[200px] rounded-xl object-cover border border-white/15"
                        />
                      )}
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    </div>

                    {/* Multi-Entry Save / Edit Card */}
                    {drafts.length > 0 && status === 'pending' && (
                      <div className="mt-2 w-full max-w-[92%] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3.5 space-y-2.5">
                        <div className="divide-y divide-[var(--border-hairline)]">
                          {drafts.map((d, idx) => {
                            const type = d.type || 'expense';
                            const cat = d.category || (type === 'income' ? 'sales' : 'stock');
                            const isIn = type === 'income' || type === 'udhari_repaid_in';
                            const isOut = type === 'expense' || type === 'udhari_repaid_out';
                            const line = formatSimpleRegisterLine(
                              {
                                type,
                                amount: d.amount || 0,
                                note: d.note || '',
                                personName: d.personName,
                                category: cat,
                              },
                              lang,
                              d.note || s.categories[cat],
                              d.personName
                            );
                            return (
                              <div
                                key={d.draftId || idx}
                                className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2.5"
                              >
                                <span className="text-[13.5px] font-semibold text-[var(--text-primary)] leading-snug min-w-0">
                                  {line}
                                </span>
                                <span
                                  className={`text-[13.5px] font-bold tabular-nums shrink-0 ${
                                    isIn
                                      ? 'text-[var(--accent-green)]'
                                      : isOut
                                      ? 'text-[var(--accent-red)]'
                                      : 'text-[var(--accent-amber)]'
                                  }`}
                                >
                                  {isIn ? '+' : isOut ? '-' : ''}
                                  {formatRupees(d.amount || 0, lang)}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onConfirmEntries(drafts, msg.id)}
                            className="flex-1 min-h-[42px] rounded-lg bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[13.5px] font-semibold"
                          >
                            {drafts.length > 1 ? `${s.saveAll} (${drafts.length})` : s.aiConfirmSave}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDraftsReview(drafts, msg.text, msg.id, msg.receiptId)}
                            className="min-h-[42px] px-3.5 rounded-lg bg-[var(--bg-tile)] text-[13px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>{s.edit}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateMessageStatus(msg.id, 'cancelled')}
                            aria-label={s.cancel}
                            className="min-h-[42px] w-10 rounded-lg bg-[var(--bg-tile)] text-[var(--text-muted)] flex items-center justify-center shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    {drafts.length > 0 && status === 'saved' && (
                      <p className="text-[11.5px] font-medium text-[var(--text-muted)] mt-1 px-1">
                        {s.aiSavedToast}
                      </p>
                    )}

                    {/* Forecast Card */}
                    {msg.forecast && (
                      <div className="mt-2 w-full max-w-[90%] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[14px] font-semibold flex items-center gap-1.5">
                            <TrendingUp className="w-4 h-4 text-[var(--accent-blue)]" />
                            {s.aiForecastTitle}
                          </span>
                          <span className="text-[12px] font-medium text-[var(--text-muted)]">
                            {s.aiEstimateLabel}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-3 pt-1 tabular-nums">
                          <div>
                            <p className="text-[12px] text-[var(--text-secondary)]">{s.tabIncome}</p>
                            <p className="text-[18px] font-bold text-[var(--accent-green)]">
                              {formatRupees(msg.forecast.avgIncome, lang)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[12px] text-[var(--text-secondary)]">{s.tabSpending}</p>
                            <p className="text-[18px] font-bold text-[var(--text-primary)]">
                              {formatRupees(msg.forecast.avgExpense, lang)}
                            </p>
                          </div>
                        </div>
                        <p className="text-[12px] text-[var(--text-muted)]">
                          {s.aiBasisMonths}: {msg.forecast.basisMonths.join(', ')}
                        </p>
                      </div>
                    )}

                    {/* What-If Card */}
                    {msg.whatIf && (
                      <div className="mt-2 w-full max-w-[90%] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-1.5 tabular-nums">
                        <p className="text-[14px] font-semibold mb-1">{s.aiWhatIfTitle}</p>
                        <div className="flex justify-between text-[13px]">
                          <span className="text-[var(--text-secondary)]">{s.aiCurrentBase}</span>
                          <span>{formatRupees(msg.whatIf.baseIncome, lang)}</span>
                        </div>
                        <div className="flex justify-between text-[13px]">
                          <span className="text-[var(--text-secondary)]">{s.aiAddedAmount}</span>
                          <span className="text-[var(--accent-green)]">
                            +{formatRupees(msg.whatIf.addedAmount, lang)}
                          </span>
                        </div>
                        <div className="flex justify-between text-[15px] font-bold pt-1.5 border-t border-[var(--border-hairline)]">
                          <span>{s.aiNewTotal}</span>
                          <span>{formatRupees(msg.whatIf.newTotal, lang)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {aiBusy && (
                <div className="flex items-start">
                  <div className="rounded-xl rounded-bl-sm px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-secondary)] inline-flex items-center gap-3">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-blue)]" />
                      <span>{s.aiThinking}</span>
                    </span>
                    <button
                      type="button"
                      onClick={onStopAI}
                      className="text-[12.5px] font-semibold text-[var(--accent-red)] pl-2.5 border-l border-[var(--border-hairline)] whitespace-nowrap"
                    >
                      {s.aiStop}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Pinned Composer neatly above floating bottom nav */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="shrink-0 px-3 pt-2 pb-[92px] bg-[var(--bg-canvas)] border-t border-[var(--border-hairline)]"
        >
          {attachedImg && (
            <div className="mb-2 flex items-center gap-2.5 px-2.5 py-2 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] w-fit max-w-full">
              <img
                src={attachedImg}
                alt={s.receiptPhoto}
                className="w-11 h-11 rounded-xl object-cover border border-[var(--border-hairline)] shrink-0"
              />
              <span className="text-[12.5px] font-medium text-[var(--text-secondary)] truncate">
                {s.aiPhotoAttached}
              </span>
              <button
                type="button"
                aria-label={s.removePhoto}
                onClick={() => setAttachedImg(null)}
                className="w-7 h-7 rounded-full bg-[var(--bg-tile)] flex items-center justify-center shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label={s.aiAttachPhoto}
              className="w-10 h-10 rounded-lg bg-[var(--bg-tile)] text-[var(--text-primary)] flex items-center justify-center shrink-0"
            >
              <ImagePlus className="w-[19px] h-[19px]" strokeWidth={1.9} />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePickImage}
            />
            <button
              type="button"
              onClick={handleMic}
              aria-label={s.voice}
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                listening
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-[var(--bg-tile)] text-[var(--text-primary)]'
              }`}
            >
              <Mic className="w-[19px] h-[19px]" strokeWidth={1.9} />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={s.aiPlaceholder}
              className="flex-1 min-w-0 bg-transparent text-[15px] px-2 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            {aiBusy ? (
              <button
                type="button"
                onClick={onStopAI}
                aria-label={s.aiStop}
                className="w-10 h-10 rounded-lg bg-[#DC2626] text-white flex items-center justify-center shrink-0"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() && !attachedImg}
                aria-label={s.save}
                className="w-10 h-10 rounded-lg bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] flex items-center justify-center shrink-0 disabled:opacity-30"
              >
                <Send className="w-[18px] h-[18px]" strokeWidth={2} />
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Past Conversations Sheet (portaled above root floating bottom nav) */}
      {showSessions &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowSessions(false);
            }}
          >
            <div className="w-full max-w-md max-h-[82dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden text-[var(--text-primary)]">
              <div className="shrink-0 flex items-center justify-between px-5 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)]">
                <h2 className="text-[18px] font-bold">{s.pastChats}</h2>
                <button
                  type="button"
                  onClick={() => setShowSessions(false)}
                  aria-label={s.closeBtn}
                  className="w-9 h-9 rounded-full bg-[var(--bg-tile)] flex items-center justify-center"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 pb-safe space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowSessions(false);
                    onNewChat();
                  }}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[14px] font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <SquarePen className="w-4 h-4 shrink-0" />
                  <span>{s.newChat}</span>
                </button>

                {state.aiMessages.length > 0 && onClearCurrentChat && (
                  <div className="flex items-center gap-2 p-2.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--text-primary)]/20">
                    <div className="flex-1 min-w-0 px-1.5 py-1">
                      <p className="text-[14px] font-semibold truncate">
                        {state.aiMessages.find((m) => m.role === 'user')?.text || state.aiMessages[0]?.text || s.aiTitle}
                      </p>
                      <p className="text-[11.5px] text-[var(--accent-green)] font-medium mt-0.5 tabular-nums">
                        {lang === 'ne' ? 'हालको कुराकानी' : lang === 'hi' ? 'चालू चैट' : 'Active chat'} · {formatNumber(state.aiMessages.length, lang)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClearCurrentChat();
                        setShowSessions(false);
                      }}
                      aria-label={s.delete}
                      className="w-9 h-9 rounded-xl bg-red-500/12 text-[var(--accent-red)] flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {(() => {
                  const showActiveCard = state.aiMessages.length > 0 && Boolean(onClearCurrentChat);
                  const savedList = showActiveCard
                    ? (state.chatSessions || []).filter((sess) => sess.id !== state.activeChatSessionId)
                    : state.chatSessions || [];
                  if (!showActiveCard && savedList.length === 0) {
                    return (
                      <p className="py-8 text-center text-[14px] text-[var(--text-muted)]">{s.noPastChats}</p>
                    );
                  }
                  return savedList.map((sess) => {
                    const isActive = sess.id === state.activeChatSessionId;
                    return (
                      <div
                        key={sess.id}
                        className={`flex items-center gap-2 p-2.5 rounded-2xl bg-[var(--bg-surface)] border ${
                          isActive ? 'border-[var(--text-primary)]/35' : 'border-[var(--border-hairline)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectChatSession(sess);
                            setShowSessions(false);
                          }}
                          className="flex-1 min-w-0 text-left px-1.5 py-1"
                        >
                          <p className="text-[14px] font-semibold truncate">{sess.title}</p>
                          <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                            {formatNumber(sess.messages.length, lang)}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteChatSession(sess.id);
                            if (isActive) setShowSessions(false);
                          }}
                          aria-label={s.delete}
                          className="w-9 h-9 rounded-xl bg-red-500/12 text-[var(--accent-red)] flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
