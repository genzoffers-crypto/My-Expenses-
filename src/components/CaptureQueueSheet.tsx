import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Clock, Loader2, Mic, RefreshCw, Square, Trash2, Upload, X } from 'lucide-react';
import type { AISettings, DraftEntry, Language, QueueItem } from '../types';
import { compressImageDataUrl, parseCaptureWithAI } from '../utils/aiClient';
import { formatNumber } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { parseNaturalEntry } from '../utils/ledger';
import { saveMediaBlob } from '../utils/storage';
import { ConfirmActionModal } from './ConfirmActionModal';
import { EmptyState, TopHeader } from './UI';

export function CaptureSheet({
  kind,
  lang,
  khataEntryLanguage,
  isOnline,
  aiSettings,
  onQueueAdd,
  onQueueUpsert,
  onDraftsReady,
  onAutoSaveEntries,
  onClose,
}: {
  kind: 'voice' | 'camera' | 'upload';
  lang: Language;
  khataEntryLanguage: Language;
  isOnline: boolean;
  aiSettings: AISettings;
  onQueueAdd: (item: QueueItem, toastMessage?: string) => void;
  onQueueUpsert?: (item: QueueItem) => void;
  onDraftsReady: (
    drafts: DraftEntry[],
    source: 'voice' | 'camera' | 'upload',
    reply?: string,
    receiptId?: string,
    queueItemId?: string
  ) => void;
  onAutoSaveEntries: (
    drafts: DraftEntry[],
    source: 'voice' | 'camera' | 'upload',
    receiptId?: string,
    queueItemId?: string
  ) => void;
  onClose: () => void;
}) {
  const s = getStrings(lang);
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [recording, setRecording] = useState(false);
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<string>('audio/webm');
  const [voiceError, setVoiceError] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const shouldAutoAccept = (source: 'voice' | 'camera' | 'upload') => {
    if (aiSettings.autoAccept) return true;
    if (source === 'voice') return Boolean(aiSettings.autoAcceptVoice);
    if (source === 'camera') return Boolean(aiSettings.autoAcceptCamera);
    return Boolean(aiSettings.autoAcceptUpload);
  };

  const startAudioRecord = async () => {
    try {
      setVoiceError('');
      setAudioDataUrl(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mime });
        stream.getTracks().forEach((t) => t.stop());
        if (blob.size === 0) return;
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result);
          setAudioMimeType(mime);
          setAudioDataUrl(dataUrl);
          // Save offline immediately; if online with AI, automatically listen & preview in Khata copy
          void handleProcessVoice(dataUrl, text, mime);
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      startSpeechRecognition();
    }
  };

  const stopAudioRecord = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  const startSpeechRecognition = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setVoiceError(s.voiceNotSupported);
      return;
    }
    setVoiceError('');
    const recognition = new Rec();
    recognition.lang = lang === 'ne' ? 'ne-NP' : lang === 'hi' ? 'hi-IN' : 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (ev) => {
      const spoken = ev.results[0][0].transcript;
      const combined = text ? `${text} ${spoken}` : spoken;
      setText(combined);
      // Automatically read & process spoken text right when speech ends
      void handleProcessVoice(null, combined);
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceError(s.voiceNotSupported);
    };
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  };

  const handleVoiceButton = () => {
    if (recording) {
      stopAudioRecord();
      return;
    }
    if (typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function') {
      startAudioRecord();
    } else {
      startSpeechRecognition();
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setStatusMsg('');
    const reader = new FileReader();
    reader.onload = async () => {
      const rawUrl = String(reader.result);
      const compact = file.type.startsWith('image/')
        ? await compressImageDataUrl(rawUrl, 1280, 0.82)
        : rawUrl;
      setPreview(compact);
      // Automatically read the photo/bill as soon as captured or chosen
      void handleProcessMedia(compact, file.name);
    };
    reader.readAsDataURL(file);
  };

  const finalizeDrafts = (
    rawList: DraftEntry[],
    source: 'voice' | 'camera' | 'upload',
    reply?: string,
    receiptId?: string,
    queueItemId?: string
  ) => {
    const list = rawList.map((d, idx) => ({
      ...d,
      draftId: d.draftId || `d_${Date.now()}_${idx}`,
      receiptId: receiptId || d.receiptId,
    }));
    const allClear = list.length > 0 && list.every((d) => (d.amount || 0) > 0 && (d.confidence ?? 0.85) >= 0.7);
    if (allClear && shouldAutoAccept(source)) {
      onAutoSaveEntries(list, source, receiptId, queueItemId);
      if (mountedRef.current) onClose();
      return;
    }
    onDraftsReady(list, source, reply, receiptId, queueItemId);
  };

  const handleProcessVoice = async (
    audioUrlOverride?: string | null,
    textOverride?: string,
    mimeOverride?: string
  ) => {
    const activeAudio = audioUrlOverride !== undefined ? audioUrlOverride : audioDataUrl;
    const activeMime = mimeOverride || audioMimeType;
    const activeText = (textOverride !== undefined ? textOverride : text).trim();
    if (!activeText && !activeAudio) return;

    const queueId = `q_${Date.now()}`;
    const mediaKey = activeAudio ? `qmedia_${Date.now()}` : undefined;
    if (mediaKey && activeAudio) {
      await saveMediaBlob(mediaKey, activeAudio);
    }

    const canRunAI = isOnline && aiSettings.enabled && aiSettings.provider === 'gemini';
    const baseItem: QueueItem = {
      id: queueId,
      kind: 'voice',
      label: activeText || s.voiceCaptured,
      transcript: activeText || undefined,
      mediaKey,
      mimeType: activeAudio ? activeMime : undefined,
      status: canRunAI ? 'sending' : 'waiting',
      attempts: 0,
      createdAt: Date.now(),
    };

    // Always persist item BEFORE any async AI read so closing the app never loses the recording
    if (canRunAI) {
      onQueueUpsert?.(baseItem);
      if (mountedRef.current) {
        setBusy(true);
        setStatusMsg(activeAudio ? s.aiReadingAudio : s.aiThinking);
      }
      const aiRes = await parseCaptureWithAI({
        kind: 'voice',
        dataUrl: activeAudio || undefined,
        text: activeText || undefined,
        lang,
        entryLang: khataEntryLanguage,
        aiSettings,
      });
      if (mountedRef.current) setBusy(false);

      if (aiRes.entries.length > 0) {
        const drafts = aiRes.entries.map((d, idx) => ({
          ...d,
          draftId: d.draftId || `d_${Date.now()}_${idx}`,
          note: d.note || aiRes.transcript || activeText || s.voice,
          receiptId: mediaKey || d.receiptId,
        }));
        onQueueUpsert?.({
          ...baseItem,
          status: 'waiting',
          label: aiRes.reply || drafts[0]?.note || baseItem.label,
          transcript: aiRes.transcript || baseItem.transcript,
          savedDrafts: drafts,
          reviewReply: aiRes.reply,
        });
        if (!mountedRef.current) return;
        finalizeDrafts(drafts, 'voice', aiRes.reply, mediaKey, queueId);
        return;
      }

      if (aiRes.transcript && !activeText && mountedRef.current) {
        setText(aiRes.transcript);
      }
      const parsedFallback = activeText ? parseNaturalEntry(activeText) : null;
      onQueueUpsert?.({
        ...baseItem,
        status: 'waiting',
        transcript: aiRes.transcript || baseItem.transcript,
        parsedDraft: parsedFallback || undefined,
      });
      if (!mountedRef.current) return;
      if (parsedFallback && parsedFallback.amount) {
        finalizeDrafts([{ ...parsedFallback, confidence: 0.88 }], 'voice', undefined, mediaKey, queueId);
        return;
      }
      onClose();
      return;
    }

    // Offline path: parse immediately if text present, else keep safely in Queue
    const parsed = activeText ? parseNaturalEntry(activeText) : null;
    if (parsed && parsed.amount) {
      finalizeDrafts([{ ...parsed, confidence: 0.88 }], 'voice', undefined, mediaKey);
      return;
    }
    onQueueAdd({ ...baseItem, parsedDraft: parsed || undefined }, !isOnline ? s.savedOfflineVoice : s.savedDraftInQueue);
    onClose();
  };

  const handleProcessMedia = async (previewOverride?: string | null, fileNameOverride?: string) => {
    const activePreview = previewOverride !== undefined ? previewOverride : preview;
    const activeFileName = fileNameOverride !== undefined ? fileNameOverride : fileName;
    const activeText = text.trim();
    if (!activePreview && !activeText) return;

    const queueId = `q_${Date.now()}`;
    const receiptId = activePreview ? `rcpt_${Date.now()}` : undefined;
    if (receiptId && activePreview) {
      await saveMediaBlob(receiptId, activePreview);
    }
    const mimeMatch = activePreview?.match(/^data:([^;,]+);/i)?.[1];
    const canRunAI = isOnline && aiSettings.enabled && aiSettings.provider === 'gemini';
    const baseItem: QueueItem = {
      id: queueId,
      kind,
      label: activeFileName || activeText || (kind === 'camera' ? s.billCaptured : s.uploadCaptured),
      transcript: activeText || undefined,
      mediaKey: receiptId,
      mediaPreview: activePreview || undefined,
      mimeType: mimeMatch || undefined,
      status: canRunAI ? 'sending' : 'waiting',
      attempts: 0,
      createdAt: Date.now(),
      parsedDraft: receiptId ? { receiptId } : undefined,
    };

    // Always persist photo item BEFORE any async AI read so closing the app never drops the bill
    if (canRunAI) {
      onQueueUpsert?.(baseItem);
      if (mountedRef.current) {
        setBusy(true);
        setStatusMsg(activePreview ? s.aiReadingImage : s.aiThinking);
      }
      const aiRes = await parseCaptureWithAI({
        kind,
        dataUrl: activePreview || undefined,
        text: activeText || undefined,
        lang,
        entryLang: khataEntryLanguage,
        aiSettings,
      });
      if (mountedRef.current) setBusy(false);

      if (aiRes.entries.length > 0) {
        const drafts = aiRes.entries.map((d, idx) => ({
          ...d,
          draftId: d.draftId || `d_${Date.now()}_${idx}`,
          note: d.note || activeText || activeFileName || s[kind],
          receiptId: receiptId || d.receiptId,
        }));
        onQueueUpsert?.({
          ...baseItem,
          status: 'waiting',
          label: aiRes.reply || drafts[0]?.note || baseItem.label,
          savedDrafts: drafts,
          reviewReply: aiRes.reply,
        });
        if (!mountedRef.current) return;
        finalizeDrafts(drafts, kind, aiRes.reply, receiptId, queueId);
        return;
      }

      if (!aiRes.failed && activePreview) {
        const fallbackDraft: DraftEntry = {
          draftId: `d_${Date.now()}_0`,
          type: 'expense',
          scope: 'shop',
          category: 'stock',
          note: aiRes.reply || activeText || activeFileName || s[kind],
          receiptId,
        };
        onQueueUpsert?.({
          ...baseItem,
          status: 'waiting',
          savedDrafts: [fallbackDraft],
          reviewReply: aiRes.reply,
        });
        if (!mountedRef.current) return;
        onDraftsReady([fallbackDraft], kind, aiRes.reply, receiptId, queueId);
        return;
      }

      onQueueUpsert?.({
        ...baseItem,
        status: 'waiting',
      });
      if (!mountedRef.current) return;
      const parsedFallback = activeText ? parseNaturalEntry(activeText) : undefined;
      if (parsedFallback && parsedFallback.amount) {
        finalizeDrafts([{ ...parsedFallback, confidence: 0.85 }], kind, undefined, receiptId, queueId);
        return;
      }
      onClose();
      return;
    }

    const parsed = activeText ? parseNaturalEntry(activeText) : undefined;
    if (parsed && parsed.amount) {
      finalizeDrafts([{ ...parsed, confidence: 0.85 }], kind, undefined, receiptId);
      return;
    }

    onQueueAdd(
      {
        ...baseItem,
        parsedDraft: receiptId ? { ...(parsed || {}), receiptId } : parsed || undefined,
      },
      !isOnline ? s.savedOfflinePhoto : s.savedDraftInQueue
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60">
      <div className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-hairline)] overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-5 pt-5 pb-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="min-w-0">
            <h2 className="text-[19px] font-bold truncate">{s[kind]}</h2>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">
              {isOnline ? s.autoReadingHint : s.offlineSaveHint}
            </p>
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

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 pb-safe space-y-4">
          {kind === 'voice' ? (
            <div className="space-y-4">
              <button
                type="button"
                disabled={busy}
                onClick={handleVoiceButton}
                className={`w-full min-h-[120px] rounded-3xl flex flex-col items-center justify-center gap-2 border transition-colors ${
                  recording || listening
                    ? 'bg-[var(--accent-red)] text-white border-transparent'
                    : busy
                    ? 'bg-[var(--bg-tile)] text-[var(--accent-blue)] border-[var(--border-hairline)]'
                    : audioDataUrl
                    ? 'bg-[var(--bg-tile)] text-[var(--accent-blue)] border-[var(--accent-blue)]/40'
                    : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]'
                }`}
              >
                {busy ? (
                  <Loader2 className="w-9 h-9 animate-spin" />
                ) : recording ? (
                  <Square className="w-8 h-8 fill-current" />
                ) : (
                  <Mic className="w-9 h-9" strokeWidth={1.8} />
                )}
                <span className="text-[15px] font-semibold">
                  {busy
                    ? statusMsg || s.aiReadingAudio
                    : recording
                    ? s.aiStopVoice
                    : listening
                    ? s.listening
                    : audioDataUrl
                    ? s.aiVoiceRecorded
                    : s.holdToSpeak}
                </span>
              </button>

              {voiceError && <p className="text-[13px] text-[var(--accent-amber)] text-center">{voiceError}</p>}

              <label className="block">
                <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
                  {s.voiceFallbackLabel}
                </span>
                <textarea
                  rows={3}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={s.voiceFallbackPlaceholder}
                  className="w-full p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[15px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </label>

              <button
                type="button"
                disabled={(!text.trim() && !audioDataUrl) || busy || recording}
                onClick={() => handleProcessVoice()}
                className="w-full min-h-[54px] rounded-2xl bg-[var(--accent-forest)] text-white text-[16px] font-semibold disabled:opacity-40 flex items-center justify-center gap-2"
              >
                {busy ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>{statusMsg || s.aiThinking}</span>
                  </>
                ) : (
                  <span>
                    {audioDataUrl ? s.reReadWithAI : shouldAutoAccept('voice') ? s.save : s.parseEntry}
                  </span>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
                className="w-full min-h-[168px] rounded-3xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-hairline)] flex flex-col items-center justify-center gap-2 p-4"
              >
                {preview ? (
                  <img src={preview} alt={fileName} className="max-h-44 rounded-2xl object-contain" />
                ) : (
                  <>
                    {kind === 'camera' ? (
                      <Camera className="w-9 h-9 text-[var(--accent-blue)]" strokeWidth={1.8} />
                    ) : (
                      <Upload className="w-9 h-9 text-[var(--accent-blue)]" strokeWidth={1.8} />
                    )}
                    <span className="text-[15px] font-semibold">{fileName || s[kind]}</span>
                  </>
                )}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture={kind === 'camera' ? 'environment' : undefined}
                className="hidden"
                onChange={handleFile}
              />

              <label className="block">
                <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">{s.note}</span>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={s.voiceFallbackPlaceholder}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </label>

              <button
                type="button"
                disabled={(!preview && !text.trim()) || busy}
                onClick={() => handleProcessMedia()}
                className="w-full min-h-[54px] rounded-2xl bg-[var(--accent-forest)] text-white text-[16px] font-semibold disabled:opacity-40 flex items-center justify-center gap-2"
              >
                {busy ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>{statusMsg || s.aiReadingImage}</span>
                  </>
                ) : (
                  <span>
                    {preview ? s.reReadWithAI : shouldAutoAccept(kind) ? s.save : s.parseEntry}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function QueueScreen({
  items,
  lang,
  onBack,
  onRetry,
  onDelete,
  onReview,
  onProcessAll,
}: {
  items: QueueItem[];
  lang: Language;
  onBack: () => void;
  onRetry: (id: string) => void;
  onDelete: (id: string) => void;
  onReview: (item: QueueItem) => void;
  onProcessAll?: () => void;
}) {
  const s = getStrings(lang);
  const [filter, setFilter] = useState<'all' | 'waiting' | 'ready' | 'failed'>('all');
  const [pendingDelete, setPendingDelete] = useState<QueueItem | null>(null);

  const isReady = (item: QueueItem) => Boolean(item.savedDrafts && item.savedDrafts.length > 0);
  const readyCount = items.filter(isReady).length;
  const waitingCount = items.filter((i) => !isReady(i) && (i.status === 'waiting' || i.status === 'sending' || i.status === 'retrying')).length;
  const failedCount = items.filter((i) => i.status === 'failed').length;

  const filtered = items.filter((item) => {
    if (filter === 'ready') return isReady(item);
    if (filter === 'failed') return item.status === 'failed';
    if (filter === 'waiting') return !isReady(item) && item.status !== 'failed';
    return true;
  });

  const formatTime = (ts: number) => {
    try {
      return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const statusText = (item: QueueItem) => {
    if (isReady(item)) return s.queueReadyLabel;
    switch (item.status) {
      case 'waiting':
        return s.queueWaiting;
      case 'sending':
        return s.queueSending;
      case 'retrying':
        return s.queueRetrying;
      case 'failed':
        return s.queueFailed;
    }
  };

  const statusClass = (item: QueueItem) => {
    if (isReady(item)) return 'text-[var(--accent-green)]';
    if (item.status === 'failed') return 'text-[var(--accent-red)]';
    if (item.status === 'sending') return 'text-[var(--accent-blue)]';
    return 'text-[var(--text-muted)]';
  };

  const filterTabs: { id: 'all' | 'waiting' | 'ready' | 'failed'; label: string; count: number }[] = [
    { id: 'all', label: s.filterAll, count: items.length },
    { id: 'waiting', label: s.queueFilterWaiting, count: waitingCount },
    { id: 'ready', label: s.queueFilterReady, count: readyCount },
    { id: 'failed', label: s.queueFilterFailed, count: failedCount },
  ];

  return (
    <div className="min-h-dvh pb-[128px] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="max-w-lg lg:max-w-3xl mx-auto">
        <TopHeader
          title={s.queueTitle}
          onBack={onBack}
          backLabel={s.backBtn}
          rightAction={
            onProcessAll && waitingCount > 0 ? (
              <button
                type="button"
                onClick={onProcessAll}
                className="min-h-[38px] px-3 rounded-lg bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[12.5px] font-semibold whitespace-nowrap"
              >
                {s.queueProcessAll}
              </button>
            ) : undefined
          }
        />

        <div className="px-4 space-y-3">
          {items.length > 0 && (
            <div className="flex items-center gap-1 border-b border-[var(--border-hairline)] overflow-x-auto no-scrollbar">
              {filterTabs.map((t) => {
                const active = filter === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFilter(t.id)}
                    className={`px-3 py-2.5 text-[13px] font-semibold whitespace-nowrap border-b-2 transition-colors tabular-nums ${
                      active
                        ? 'text-[var(--text-primary)] border-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text-secondary)]'
                    }`}
                  >
                    {t.label} ({formatNumber(t.count, lang)})
                  </button>
                );
              })}
            </div>
          )}

          {filtered.length === 0 ? (
            <EmptyState title={s.queueEmpty} icon={<CheckCircle2 className="w-6 h-6" />} />
          ) : (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
              {filtered.map((item) => (
                <div key={item.id} className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    {item.mediaPreview ? (
                      <img
                        src={item.mediaPreview}
                        alt={item.label}
                        className="w-12 h-12 rounded-lg object-cover shrink-0 border border-[var(--border-hairline)]"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-[var(--bg-tile)] flex items-center justify-center shrink-0">
                        {item.status === 'sending' ? (
                          <Loader2 className="w-4.5 h-4.5 animate-spin text-[var(--accent-blue)]" />
                        ) : (
                          <Clock className="w-4.5 h-4.5 text-[var(--text-secondary)]" />
                        )}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-[14.5px] font-semibold leading-snug break-words">{item.label}</p>
                      <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5 flex-wrap tabular-nums">
                        <span>{s[item.kind]}</span>
                        <span>·</span>
                        <span className={`font-semibold ${statusClass(item)}`}>{statusText(item)}</span>
                        {formatTime(item.createdAt) && (
                          <>
                            <span>·</span>
                            <span>{formatTime(item.createdAt)}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onReview(item)}
                      className="flex-1 min-h-[42px] rounded-lg bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[13.5px] font-semibold"
                    >
                      {s.reviewAndSave}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRetry(item.id)}
                      aria-label={s.retryNow}
                      className="min-h-[42px] w-10 rounded-lg bg-[var(--bg-tile)] border border-[var(--border-hairline)] flex items-center justify-center"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(item)}
                      aria-label={s.delete}
                      className="min-h-[42px] w-10 rounded-lg bg-[var(--bg-tile)] text-[var(--accent-red)] flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {pendingDelete && (
        <ConfirmActionModal
          title={s.confirmDeleteItemTitle}
          message={`${s.confirmDeleteItemMsg} (${pendingDelete.label})`}
          confirmLabel={s.delete}
          cancelLabel={s.cancel}
          tone="danger"
          icon="trash"
          lang={lang}
          onConfirm={() => onDelete(pendingDelete.id)}
          onClose={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
