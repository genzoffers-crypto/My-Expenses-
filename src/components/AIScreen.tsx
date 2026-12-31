import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Clock,
  History,
  ImagePlus,
  Loader2,
  Mic,
  Pause,
  Pencil,
  Play,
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
import { formatRecordingDuration, pickSupportedAudioMime } from '../utils/queueHelpers';
import { getMediaBlob, saveMediaBlob } from '../utils/storage';
import { TopHeader } from './UI';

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
  onSendMessage: (
    cleanText: string,
    imgData?: string | null,
    receiptId?: string,
    bookScope?: string,
    audio?: { dataUrl: string; mediaKey: string; mimeType: string }
  ) => void;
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
  const [recording, setRecording] = useState(false);
  const [recordingPaused, setRecordingPaused] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [attachedImg, setAttachedImg] = useState<string | null>(null);
  const [attachedAudio, setAttachedAudio] = useState<{ dataUrl: string; mimeType: string; seconds: number } | null>(null);
  const [micError, setMicError] = useState('');
  const [hydratedImgs, setHydratedImgs] = useState<Record<string, string>>({});
  const [hydratedAudio, setHydratedAudio] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const discardOnStopRef = useRef(false);
  const recordSecondsRef = useRef(0);
  recordSecondsRef.current = recordSeconds;

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!recording || recordingPaused) return;
    const id = window.setInterval(() => setRecordSeconds((prev) => prev + 1), 1000);
    return () => window.clearInterval(id);
  }, [recording, recordingPaused]);

  useEffect(() => {
    let active = true;
    const missingImgs = state.aiMessages.filter(
      (m) => m.imageMediaKey && !m.imagePreview && !hydratedImgs[m.imageMediaKey]
    );
    const missingAudios = state.aiMessages.filter(
      (m) => m.audioMediaKey && !m.audioPreview && !hydratedAudio[m.audioMediaKey]
    );
    if (missingImgs.length === 0 && missingAudios.length === 0) return;

    Promise.all([
      ...missingImgs.map(async (m) => {
        const key = m.imageMediaKey!;
        const blob = await getMediaBlob(key);
        return blob ? { kind: 'img' as const, key, blob } : null;
      }),
      ...missingAudios.map(async (m) => {
        const key = m.audioMediaKey!;
        const blob = await getMediaBlob(key);
        return blob ? { kind: 'audio' as const, key, blob } : null;
      }),
    ]).then((items) => {
      if (!active) return;
      const imgUpdates: Record<string, string> = {};
      const audioUpdates: Record<string, string> = {};
      for (const it of items) {
        if (!it) continue;
        if (it.kind === 'img') imgUpdates[it.key] = it.blob;
        else audioUpdates[it.key] = it.blob;
      }
      if (Object.keys(imgUpdates).length > 0) {
        setHydratedImgs((prev) => ({ ...prev, ...imgUpdates }));
      }
      if (Object.keys(audioUpdates).length > 0) {
        setHydratedAudio((prev) => ({ ...prev, ...audioUpdates }));
      }
    });
    return () => {
      active = false;
    };
  }, [state.aiMessages, hydratedImgs, hydratedAudio]);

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

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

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

  const sendMessage = async (
    raw: string,
    audioOverride?: { dataUrl: string; mimeType: string; seconds: number } | null
  ) => {
    const clean = raw.trim();
    const imgData = attachedImg;
    const audioPayload = audioOverride !== undefined ? audioOverride : attachedAudio;
    if ((!clean && !imgData && !audioPayload) || aiBusy) return;

    setInput('');
    setAttachedImg(null);
    setAttachedAudio(null);
    setMicError('');

    let receiptId: string | undefined;
    if (imgData) {
      receiptId = `rcpt_${Date.now()}`;
      await saveMediaBlob(receiptId, imgData);
      setHydratedImgs((prev) => ({ ...prev, [receiptId!]: imgData }));
    }

    let savedAudio: { dataUrl: string; mediaKey: string; mimeType: string } | undefined;
    if (audioPayload) {
      const mediaKey = `aiaudio_${Date.now()}`;
      await saveMediaBlob(mediaKey, audioPayload.dataUrl);
      setHydratedAudio((prev) => ({ ...prev, [mediaKey]: audioPayload.dataUrl }));
      savedAudio = { dataUrl: audioPayload.dataUrl, mediaKey, mimeType: audioPayload.mimeType };
    }

    onSendMessage(clean, imgData, receiptId, undefined, savedAudio);
  };

  const startSpeechFallback = () => {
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
    if (!Rec) {
      setMicError(s.voiceNotSupported);
      return;
    }
    const r = new Rec();
    r.lang = lang === 'ne' ? 'ne-NP' : lang === 'hi' ? 'hi-IN' : 'en-US';
    r.onresult = (ev) => {
      const spoken = ev.results[0][0].transcript;
      setInput((prev) => (prev ? `${prev} ${spoken}` : spoken));
    };
    r.onerror = () => {
      setListening(false);
      setMicError(s.voiceNotSupported);
    };
    r.onend = () => setListening(false);
    setListening(true);
    r.start();
  };

  const startRecording = async () => {
    setMicError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const preferredMime = pickSupportedAudioMime();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      discardOnStopRef.current = false;
      setRecordSeconds(0);
      setRecordingPaused(false);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stopStream();
        const shouldDiscard = discardOnStopRef.current;
        discardOnStopRef.current = false;
        if (shouldDiscard || chunksRef.current.length === 0) return;
        const rawMime = recorder.mimeType || preferredMime || 'audio/webm';
        const mimeType = rawMime.split(';')[0].trim().toLowerCase() || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const secs = Math.max(1, recordSecondsRef.current);
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result);
          // Attach cleanly so user can review, add a photo/text, OR tap Send right away
          setAttachedAudio({ dataUrl, mimeType, seconds: secs });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
    } catch {
      startSpeechFallback();
    }
  };

  const pauseOrResumeRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    try {
      if (rec.state === 'recording' && typeof rec.pause === 'function') {
        rec.pause();
        setRecordingPaused(true);
      } else if (rec.state === 'paused' && typeof rec.resume === 'function') {
        rec.resume();
        setRecordingPaused(false);
      }
    } catch {
      // Ignore if unsupported by WebView
    }
  };

  const stopRecording = (discard = false) => {
    const rec = mediaRecorderRef.current;
    if (rec && (rec.state === 'recording' || rec.state === 'paused')) {
      discardOnStopRef.current = discard;
      try {
        if (rec.state === 'paused' && typeof rec.requestData === 'function') rec.requestData();
        rec.stop();
      } catch {
        stopStream();
      }
    }
    setRecording(false);
    setRecordingPaused(false);
  };

  const handleMic = () => {
    if (recording) {
      stopRecording(false);
      return;
    }
    if (typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function') {
      void startRecording();
    } else {
      startSpeechFallback();
    }
  };

  const supportsPause =
    typeof MediaRecorder !== 'undefined' &&
    typeof MediaRecorder.prototype?.pause === 'function' &&
    typeof MediaRecorder.prototype?.resume === 'function';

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
              <h2 className="text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
                {s.aiWelcomeTitle}
              </h2>
              <p className="text-[14.5px] text-[var(--text-muted)] mt-2 max-w-[280px] leading-relaxed">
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
                      {(msg.audioPreview || (msg.audioMediaKey && hydratedAudio[msg.audioMediaKey])) && (
                        <audio
                          controls
                          src={msg.audioPreview || hydratedAudio[msg.audioMediaKey!]}
                          className="w-full max-w-[230px] h-9"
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

          {recording && (
            <div className="mb-2 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#111113] dark:bg-[#1C1C21] text-white border border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    recordingPaused ? 'bg-amber-400' : 'bg-red-500 animate-pulse'
                  }`}
                />
                <span className="text-[12.5px] font-semibold truncate">
                  {recordingPaused ? s.recordingPaused : s.recordingLive}
                </span>
                <span className="text-[13px] font-bold tabular-nums shrink-0">
                  {formatRecordingDuration(recordSeconds)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {supportsPause && (
                  <button
                    type="button"
                    onClick={pauseOrResumeRecording}
                    aria-label={recordingPaused ? s.resumeBtn : s.pauseBtn}
                    className="h-8 px-2.5 rounded-lg bg-white/15 text-white text-[12px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    {recordingPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5 fill-current" />}
                    <span>{recordingPaused ? s.resumeBtn : s.pauseBtn}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => stopRecording(false)}
                  aria-label={s.aiStop}
                  className="h-8 px-2.5 rounded-lg bg-red-600 text-white text-[12px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>{s.aiStop}</span>
                </button>
                <button
                  type="button"
                  onClick={() => stopRecording(true)}
                  aria-label={s.cancel}
                  className="w-8 h-8 rounded-lg bg-white/10 text-white flex items-center justify-center shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {micError && (
            <p className="mb-2 px-1 text-[12px] font-medium text-[var(--accent-red)]">{micError}</p>
          )}

          {(attachedImg || attachedAudio) && (
            <div className="mb-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
              {attachedImg && (
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shrink-0 max-w-full">
                  <img
                    src={attachedImg}
                    alt={s.receiptPhoto}
                    className="w-10 h-10 rounded-lg object-cover border border-[var(--border-hairline)] shrink-0"
                  />
                  <span className="text-[12px] font-medium text-[var(--text-secondary)] truncate">
                    {s.aiPhotoAttached}
                  </span>
                  <button
                    type="button"
                    aria-label={s.removePhoto}
                    onClick={() => setAttachedImg(null)}
                    className="w-6 h-6 rounded-full bg-[var(--bg-tile)] flex items-center justify-center shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {attachedAudio && (
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shrink-0">
                  <Mic className="w-4 h-4 text-[var(--accent-blue)] shrink-0" />
                  <audio controls src={attachedAudio.dataUrl} className="w-[140px] h-7" />
                  <span className="text-[11.5px] font-semibold tabular-nums text-[var(--text-muted)] shrink-0">
                    {formatRecordingDuration(attachedAudio.seconds)}
                  </span>
                  <button
                    type="button"
                    aria-label={s.cancel}
                    onClick={() => setAttachedAudio(null)}
                    className="w-6 h-6 rounded-full bg-[var(--bg-tile)] flex items-center justify-center shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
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
                recording
                  ? 'bg-[#DC2626] text-white'
                  : listening
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-[var(--bg-tile)] text-[var(--text-primary)]'
              }`}
            >
              {recording ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-[19px] h-[19px]" strokeWidth={1.9} />}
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
                disabled={(!input.trim() && !attachedImg && !attachedAudio) || recording}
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
