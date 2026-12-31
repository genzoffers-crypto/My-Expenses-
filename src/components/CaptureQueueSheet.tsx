import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  Mic,
  Pause,
  Play,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AISettings, BookScope, CustomBook, DraftEntry, Language, QueueItem } from '../types';
import { compressImageDataUrl, parseCaptureWithAI } from '../utils/aiClient';
import { formatNumber } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { parseNaturalEntry } from '../utils/ledger';
import {
  canProcessQueueWithAI,
  formatRecordingDuration,
  pickSupportedAudioMime,
} from '../utils/queueHelpers';
import { saveMediaBlob } from '../utils/storage';
import { ConfirmActionModal } from './ConfirmActionModal';
import { EmptyState, TopHeader } from './UI';

export function CaptureSheet({
  kind,
  lang,
  khataEntryLanguage,
  isOnline,
  aiSettings,
  books,
  defaultScope,
  currencyCode,
  currencySymbol,
  onScopeChange,
  onQueueAdd,
  onQueueUpsert,
  onDraftsReady,
  onAutoSaveEntries,
  onOpenManual,
  saveAndCloseRef,
  onClose,
}: {
  kind: 'voice' | 'camera' | 'upload';
  lang: Language;
  khataEntryLanguage: Language;
  isOnline: boolean;
  aiSettings: AISettings;
  books?: CustomBook[];
  defaultScope?: BookScope;
  currencyCode?: string;
  currencySymbol?: string;
  onScopeChange?: (scope: BookScope) => void;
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
  onOpenManual?: (note?: string, receiptId?: string, source?: 'voice' | 'camera' | 'upload', scope?: BookScope) => void;
  saveAndCloseRef?: React.MutableRefObject<(() => void) | null>;
  onClose: () => void;
}) {
  const s = getStrings(lang);
  const bookList: CustomBook[] =
    books && books.length > 0
      ? books
      : [
          { id: 'shop', name: s.shop, isDefault: true },
          { id: 'home', name: s.homeScope },
        ];
  const [activeScope, setActiveScope] = useState<BookScope>(defaultScope || bookList[0]?.id || 'shop');
  const activeScopeRef = useRef<BookScope>(activeScope);
  activeScopeRef.current = activeScope;
  const handleSelectScope = (next: BookScope) => {
    setActiveScope(next);
    activeScopeRef.current = next;
    onScopeChange?.(next);
  };
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingPaused, setRecordingPaused] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<string>('audio/webm');
  const [voiceError, setVoiceError] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [aiError, setAiError] = useState('');
  const [lastQueueId, setLastQueueId] = useState<string | null>(null);
  const [lastMediaKey, setLastMediaKey] = useState<string | undefined>(undefined);
  const [hasUnsavedWork, setHasUnsavedWork] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mountedRef = useRef(true);
  const closingRef = useRef(false);
  const skipAutoProcessOnStopRef = useRef(false);
  const savedToQueueRef = useRef(false);
  const activeAbortRef = useRef<AbortController | null>(null);

  // Live refs so async callbacks (onstop, Back handler) never read stale React closures
  const textRef = useRef(text);
  const recordingRef = useRef(recording);
  const recordingPausedRef = useRef(recordingPaused);
  const audioDataUrlRef = useRef(audioDataUrl);
  const audioMimeRef = useRef(audioMimeType);
  const previewRef = useRef(preview);
  const fileNameRef = useRef(fileName);
  const busyRef = useRef(busy);
  const lastQueueIdRef = useRef(lastQueueId);
  const lastMediaKeyRef = useRef(lastMediaKey);
  const savedClipFlagRef = useRef(hasUnsavedWork);

  textRef.current = text;
  recordingRef.current = recording;
  recordingPausedRef.current = recordingPaused;
  audioDataUrlRef.current = audioDataUrl;
  audioMimeRef.current = audioMimeType;
  previewRef.current = preview;
  fileNameRef.current = fileName;
  busyRef.current = busy;
  lastQueueIdRef.current = lastQueueId;
  lastMediaKeyRef.current = lastMediaKey;
  savedClipFlagRef.current = hasUnsavedWork;

  const canRunAI = canProcessQueueWithAI(aiSettings, isOnline);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Recording elapsed timer (pauses cleanly when recordingPaused is true)
  useEffect(() => {
    if (!recording || recordingPaused) return;
    const id = window.setInterval(() => {
      setRecordSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [recording, recordingPaused]);

  const shouldAutoAccept = (source: 'voice' | 'camera' | 'upload') => {
    if (aiSettings.autoAccept) return true;
    if (source === 'voice') return Boolean(aiSettings.autoAcceptVoice);
    if (source === 'camera') return Boolean(aiSettings.autoAcceptCamera);
    return Boolean(aiSettings.autoAcceptUpload);
  };

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const persistBlobToQueue = useCallback(
    async (opts: {
      dataUrl?: string | null;
      mime?: string;
      noteText?: string;
      itemLabel?: string;
      status?: QueueItem['status'];
      lastError?: string;
      navigateToQueue?: boolean;
      toast?: string;
    }) => {
      const queueId = lastQueueIdRef.current || `q_${Date.now()}`;
      const existingMediaKey = lastMediaKeyRef.current;
      let mediaKey = existingMediaKey;
      if (opts.dataUrl && !mediaKey) {
        mediaKey = kind === 'voice' ? `qmedia_${Date.now()}` : `rcpt_${Date.now()}`;
        await saveMediaBlob(mediaKey, opts.dataUrl);
        lastMediaKeyRef.current = mediaKey;
        if (mountedRef.current) setLastMediaKey(mediaKey);
      }
      lastQueueIdRef.current = queueId;
      if (mountedRef.current) setLastQueueId(queueId);

      const cleanNote = (opts.noteText ?? textRef.current).trim();
      const item: QueueItem = {
        id: queueId,
        kind,
        label:
          opts.itemLabel ||
          cleanNote ||
          fileNameRef.current ||
          (kind === 'voice' ? s.voiceCaptured : kind === 'camera' ? s.billCaptured : s.uploadCaptured),
        transcript: cleanNote || undefined,
        mediaKey,
        mediaPreview: kind !== 'voice' && opts.dataUrl ? opts.dataUrl : undefined,
        mimeType: opts.mime || (opts.dataUrl ? opts.dataUrl.match(/^data:([^;,]+);/i)?.[1] : undefined),
        status: opts.status || 'waiting',
        attempts: 0,
        lastError: opts.lastError,
        createdAt: Date.now(),
        scope: activeScopeRef.current,
        parsedDraft: mediaKey && kind !== 'voice' ? { receiptId: mediaKey, scope: activeScopeRef.current } : { scope: activeScopeRef.current },
      };
      savedToQueueRef.current = true;
      if (opts.navigateToQueue) {
        onQueueAdd(item, opts.toast || s.savedClipOnBack);
      } else {
        onQueueUpsert?.(item);
      }
      return item;
    },
    [kind, onQueueAdd, onQueueUpsert, s.billCaptured, s.savedClipOnBack, s.uploadCaptured, s.voiceCaptured]
  );

  const finalizeDrafts = (
    rawList: DraftEntry[],
    source: 'voice' | 'camera' | 'upload',
    reply?: string,
    receiptId?: string,
    queueItemId?: string
  ) => {
    const list = rawList.map((d, idx) => ({
      ...d,
      scope: d.scope || activeScopeRef.current,
      draftId: d.draftId || `d_${Date.now()}_${idx}`,
      receiptId: receiptId || d.receiptId,
    }));
    const allClear = list.length > 0 && list.every((d) => (d.amount || 0) > 0 && (d.confidence ?? 0.85) >= 0.7);
    if (allClear && shouldAutoAccept(source)) {
      savedToQueueRef.current = true;
      onAutoSaveEntries(list, source, receiptId, queueItemId);
      if (mountedRef.current) onClose();
      return;
    }
    savedToQueueRef.current = true;
    onDraftsReady(list, source, reply, receiptId, queueItemId);
  };

  const handleCancelProcessing = () => {
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    if (mountedRef.current) {
      setBusy(false);
      setStatusMsg('');
      setAiError(s.aiStopped);
    }
  };

  const handleProcessVoice = async (
    audioUrlOverride?: string | null,
    textOverride?: string,
    mimeOverride?: string
  ) => {
    const activeAudio = audioUrlOverride !== undefined ? audioUrlOverride : audioDataUrlRef.current;
    const activeMime = mimeOverride || audioMimeRef.current;
    const activeText = (textOverride !== undefined ? textOverride : textRef.current).trim();
    if (!activeText && !activeAudio) return;

    setAiError('');
    setVoiceError('');
    const queueId = lastQueueIdRef.current || `q_${Date.now()}`;
    let mediaKey = lastMediaKeyRef.current;
    if (activeAudio && !mediaKey) {
      mediaKey = `qmedia_${Date.now()}`;
      await saveMediaBlob(mediaKey, activeAudio);
      lastMediaKeyRef.current = mediaKey;
      if (mountedRef.current) setLastMediaKey(mediaKey);
    }
    lastQueueIdRef.current = queueId;
    if (mountedRef.current) {
      setLastQueueId(queueId);
      setHasUnsavedWork(true);
    }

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
      scope: activeScopeRef.current,
    };

    if (canRunAI) {
      savedToQueueRef.current = true;
      onQueueUpsert?.(baseItem);
      const controller = new AbortController();
      activeAbortRef.current = controller;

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
        currencyCode,
        currencySymbol,
        availableBooks: bookList,
        defaultScope: activeScopeRef.current,
        aiSettings,
        signal: controller.signal,
        timeoutMs: 35_000,
      });

      if (activeAbortRef.current === controller) activeAbortRef.current = null;
      if (mountedRef.current) {
        setBusy(false);
        setStatusMsg('');
      }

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
          lastError: undefined,
          label: aiRes.reply || drafts[0]?.note || baseItem.label,
          transcript: aiRes.transcript || baseItem.transcript,
          savedDrafts: drafts,
          reviewReply: aiRes.reply,
        });
        if (!mountedRef.current || closingRef.current) return;
        finalizeDrafts(drafts, 'voice', aiRes.reply, mediaKey, queueId);
        return;
      }

      const nextTranscript = aiRes.transcript || baseItem.transcript || '';
      if (aiRes.transcript && !activeText && mountedRef.current) {
        setText(aiRes.transcript);
        textRef.current = aiRes.transcript;
      }
      const parsedFallback = nextTranscript ? parseNaturalEntry(nextTranscript) : null;
      const errMsg = aiRes.aborted
        ? s.aiStopped
        : aiRes.timedOut
        ? s.aiTimedOutMsg
        : aiRes.failed
        ? aiRes.error || s.aiNoEntriesFound
        : s.aiNoEntriesFound;

      onQueueUpsert?.({
        ...baseItem,
        status: 'waiting',
        lastError: aiRes.aborted ? undefined : errMsg,
        transcript: nextTranscript || undefined,
        parsedDraft: parsedFallback || undefined,
      });

      if (!mountedRef.current || closingRef.current) return;
      if (parsedFallback && parsedFallback.amount && !aiRes.aborted) {
        finalizeDrafts([{ ...parsedFallback, confidence: 0.88 }], 'voice', undefined, mediaKey, queueId);
        return;
      }
      // Stay open with a clear error/retry banner instead of closing silently with no output!
      setAiError(errMsg);
      return;
    }

    // Offline or no AI key configured yet: parse text locally if possible, otherwise store safely in Queue
    const parsed = activeText ? parseNaturalEntry(activeText) : null;
    if (parsed && parsed.amount) {
      finalizeDrafts([{ ...parsed, confidence: 0.88 }], 'voice', undefined, mediaKey);
      return;
    }
    savedToQueueRef.current = true;
    onQueueAdd(
      { ...baseItem, parsedDraft: parsed || undefined },
      !isOnline ? s.savedOfflineVoice : s.savedDraftInQueue
    );
    onClose();
  };

  const handleProcessMedia = async (previewOverride?: string | null, fileNameOverride?: string) => {
    const activePreview = previewOverride !== undefined ? previewOverride : previewRef.current;
    const activeFileName = fileNameOverride !== undefined ? fileNameOverride : fileNameRef.current;
    const activeText = textRef.current.trim();
    if (!activePreview && !activeText) return;

    setAiError('');
    const queueId = lastQueueIdRef.current || `q_${Date.now()}`;
    let receiptId = lastMediaKeyRef.current;
    if (activePreview && !receiptId) {
      receiptId = `rcpt_${Date.now()}`;
      await saveMediaBlob(receiptId, activePreview);
      lastMediaKeyRef.current = receiptId;
      if (mountedRef.current) setLastMediaKey(receiptId);
    }
    lastQueueIdRef.current = queueId;
    if (mountedRef.current) {
      setLastQueueId(queueId);
      setHasUnsavedWork(true);
    }

    const mimeMatch = activePreview?.match(/^data:([^;,]+);/i)?.[1];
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
      scope: activeScopeRef.current,
      parsedDraft: receiptId ? { receiptId, scope: activeScopeRef.current } : { scope: activeScopeRef.current },
    };

    if (canRunAI) {
      savedToQueueRef.current = true;
      onQueueUpsert?.(baseItem);
      const controller = new AbortController();
      activeAbortRef.current = controller;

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
        currencyCode,
        currencySymbol,
        availableBooks: bookList,
        defaultScope: activeScopeRef.current,
        aiSettings,
        signal: controller.signal,
        timeoutMs: 35_000,
      });

      if (activeAbortRef.current === controller) activeAbortRef.current = null;
      if (mountedRef.current) {
        setBusy(false);
        setStatusMsg('');
      }

      if (aiRes.entries.length > 0) {
        const drafts = aiRes.entries.map((d, idx) => ({
          ...d,
          scope: d.scope || activeScopeRef.current,
          draftId: d.draftId || `d_${Date.now()}_${idx}`,
          note: d.note || activeText || activeFileName || s[kind],
          receiptId: receiptId || d.receiptId,
        }));
        onQueueUpsert?.({
          ...baseItem,
          status: 'waiting',
          lastError: undefined,
          label: aiRes.reply || drafts[0]?.note || baseItem.label,
          savedDrafts: drafts,
          reviewReply: aiRes.reply,
        });
        if (!mountedRef.current || closingRef.current) return;
        finalizeDrafts(drafts, kind, aiRes.reply, receiptId, queueId);
        return;
      }

      if (!aiRes.failed && !aiRes.aborted && activePreview) {
        const fallbackDraft: DraftEntry = {
          draftId: `d_${Date.now()}_0`,
          type: 'expense',
          scope: activeScopeRef.current,
          category: 'stock',
          note: aiRes.reply || activeText || activeFileName || s[kind],
          receiptId,
        };
        onQueueUpsert?.({
          ...baseItem,
          status: 'waiting',
          lastError: undefined,
          savedDrafts: [fallbackDraft],
          reviewReply: aiRes.reply,
        });
        if (!mountedRef.current || closingRef.current) return;
        onDraftsReady([fallbackDraft], kind, aiRes.reply, receiptId, queueId);
        return;
      }

      const errMsg = aiRes.aborted
        ? s.aiStopped
        : aiRes.timedOut
        ? s.aiTimedOutMsg
        : aiRes.error || s.aiNoEntriesFound;

      onQueueUpsert?.({
        ...baseItem,
        status: 'waiting',
        lastError: aiRes.aborted ? undefined : errMsg,
      });

      if (!mountedRef.current || closingRef.current) return;
      const parsedFallback = activeText ? parseNaturalEntry(activeText) : undefined;
      if (parsedFallback && parsedFallback.amount && !aiRes.aborted) {
        finalizeDrafts([{ ...parsedFallback, confidence: 0.85 }], kind, undefined, receiptId, queueId);
        return;
      }
      setAiError(errMsg);
      return;
    }

    const parsed = activeText ? parseNaturalEntry(activeText) : undefined;
    if (parsed && parsed.amount) {
      finalizeDrafts([{ ...parsed, confidence: 0.85 }], kind, undefined, receiptId);
      return;
    }

    savedToQueueRef.current = true;
    onQueueAdd(
      {
        ...baseItem,
        parsedDraft: receiptId ? { ...(parsed || {}), receiptId } : parsed || undefined,
      },
      !isOnline ? s.savedOfflinePhoto : s.savedDraftInQueue
    );
    onClose();
  };

  const startAudioRecord = async () => {
    try {
      setVoiceError('');
      setAiError('');
      setAudioDataUrl(null);
      audioDataUrlRef.current = null;
      lastQueueIdRef.current = null;
      lastMediaKeyRef.current = undefined;
      savedToQueueRef.current = false;
      setLastQueueId(null);
      setLastMediaKey(undefined);
      setRecordSeconds(0);
      setRecordingPaused(false);
      recordingPausedRef.current = false;
      skipAutoProcessOnStopRef.current = false;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const chosenMime =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? pickSupportedAudioMime((m) => MediaRecorder.isTypeSupported(m))
          : undefined;
      const recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || chosenMime || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mime });
        stopStream();
        if (blob.size === 0) {
          if (mountedRef.current && !skipAutoProcessOnStopRef.current) {
            setVoiceError(s.aiNoEntriesFound);
          }
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result);
          audioMimeRef.current = mime;
          audioDataUrlRef.current = dataUrl;
          if (mountedRef.current) {
            setAudioMimeType(mime);
            setAudioDataUrl(dataUrl);
            setHasUnsavedWork(true);
          }
          if (skipAutoProcessOnStopRef.current) {
            // User hit Back/Close while recording — save clip safely into Queue so nothing disappears!
            void persistBlobToQueue({
              dataUrl,
              mime,
              noteText: textRef.current,
              status: 'waiting',
              navigateToQueue: false,
            });
            return;
          }
          void handleProcessVoice(dataUrl, textRef.current, mime);
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      // 250ms timeslice guarantees chunks are flushed even if paused or stopped quickly on Android WebViews
      recorder.start(250);
      setRecording(true);
      recordingRef.current = true;
      setHasUnsavedWork(true);
    } catch {
      startSpeechRecognition();
    }
  };

  const pauseOrResumeRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec || !recordingRef.current) return;
    try {
      if (rec.state === 'recording' && typeof rec.pause === 'function') {
        rec.pause();
        setRecordingPaused(true);
        recordingPausedRef.current = true;
      } else if (rec.state === 'paused' && typeof rec.resume === 'function') {
        rec.resume();
        setRecordingPaused(false);
        recordingPausedRef.current = false;
      }
    } catch {
      // Ignore if WebView does not support pause/resume
    }
  };

  const stopAudioRecord = (discardAutoProcess = false) => {
    const rec = mediaRecorderRef.current;
    if (rec && (rec.state === 'recording' || rec.state === 'paused')) {
      skipAutoProcessOnStopRef.current = discardAutoProcess;
      try {
        if (rec.state === 'paused' && typeof rec.requestData === 'function') {
          rec.requestData();
        }
        rec.stop();
      } catch {
        stopStream();
      }
      setRecording(false);
      setRecordingPaused(false);
      recordingRef.current = false;
      recordingPausedRef.current = false;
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
      const combined = textRef.current ? `${textRef.current} ${spoken}` : spoken;
      textRef.current = combined;
      setText(combined);
      setHasUnsavedWork(true);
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
      stopAudioRecord(false);
      return;
    }
    if (typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function') {
      void startAudioRecord();
    } else {
      startSpeechRecognition();
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    fileNameRef.current = file.name;
    setAiError('');
    setStatusMsg('');
    lastQueueIdRef.current = null;
    lastMediaKeyRef.current = undefined;
    savedToQueueRef.current = false;
    setLastQueueId(null);
    setLastMediaKey(undefined);
    const reader = new FileReader();
    reader.onload = async () => {
      const rawUrl = String(reader.result);
      const compact = file.type.startsWith('image/')
        ? await compressImageDataUrl(rawUrl, 1280, 0.82)
        : rawUrl;
      previewRef.current = compact;
      setPreview(compact);
      setHasUnsavedWork(true);
      void handleProcessMedia(compact, file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleSafeClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;

    // 1. Recording live/paused: stop & flush chunks into Queue so nothing disappears on Back!
    if (recordingRef.current) {
      stopAudioRecord(true);
      onClose();
      return;
    }

    // 2. AI currently running: already persisted in Queue as 'sending' — close sheet and let it finish in background!
    if (busyRef.current) {
      onClose();
      return;
    }

    // 3. Unsent clip, photo, or typed note not yet persisted to Queue: save safely right now
    const hasDraftContent = Boolean(audioDataUrlRef.current || previewRef.current || textRef.current.trim());
    if (hasDraftContent && !savedToQueueRef.current) {
      void persistBlobToQueue({
        dataUrl: kind === 'voice' ? audioDataUrlRef.current : previewRef.current,
        mime: kind === 'voice' ? audioMimeRef.current : undefined,
        noteText: textRef.current,
        status: 'waiting',
        navigateToQueue: false,
      });
    }
    onClose();
  }, [kind, onClose, persistBlobToQueue]);

  useEffect(() => {
    if (!saveAndCloseRef) return;
    saveAndCloseRef.current = handleSafeClose;
    return () => {
      saveAndCloseRef.current = null;
    };
  }, [handleSafeClose, saveAndCloseRef]);

  const supportsPause =
    typeof MediaRecorder !== 'undefined' &&
    typeof MediaRecorder.prototype?.pause === 'function' &&
    typeof MediaRecorder.prototype?.resume === 'function';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60">
      <div className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-hairline)] overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-5 pt-5 pb-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="min-w-0">
            <h2 className="text-[19px] font-bold truncate">{s[kind]}</h2>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">
              {isOnline && canRunAI ? s.autoReadingHint : s.offlineSaveHint}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSafeClose}
            aria-label={s.closeBtn}
            className="w-10 h-10 rounded-full bg-[var(--bg-tile)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 pb-safe space-y-4">
          {/* 1-Tap Book Selector so everyone knows which book they are recording into */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span className="text-[11.5px] font-medium text-[var(--text-muted)] whitespace-nowrap shrink-0 mr-0.5">
              {s.whichBookLabel}
            </span>
            {bookList.map((b) => {
              const selected = activeScope === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleSelectScope(b.id)}
                  className={`min-h-[32px] px-3 rounded-lg text-[12px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                    selected
                      ? 'bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] border-transparent'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {b.name}
                </button>
              );
            })}
          </div>
          {kind === 'voice' ? (
            <div className="space-y-4">
              {/* Primary Voice Capture Surface */}
              {recording ? (
                <div className="rounded-3xl bg-[#111113] dark:bg-[#1C1C21] text-white p-5 space-y-4 border border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[13px] font-semibold">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          recordingPaused ? 'bg-amber-400' : 'bg-red-500 animate-pulse'
                        }`}
                      />
                      <span>{recordingPaused ? s.recordingPaused : s.recordingLive}</span>
                    </span>
                    <span className="text-[22px] font-bold tabular-nums tracking-tight">
                      {formatRecordingDuration(recordSeconds)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    {supportsPause && (
                      <button
                        type="button"
                        onClick={pauseOrResumeRecording}
                        className="flex-1 min-h-[50px] px-4 rounded-2xl bg-white/12 hover:bg-white/18 text-white text-[14.5px] font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
                      >
                        {recordingPaused ? (
                          <>
                            <Play className="w-4.5 h-4.5 fill-current shrink-0" />
                            <span>{s.resumeBtn}</span>
                          </>
                        ) : (
                          <>
                            <Pause className="w-4.5 h-4.5 fill-current shrink-0" />
                            <span>{s.pauseBtn}</span>
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => stopAudioRecord(false)}
                      className="flex-1 min-h-[50px] px-4 rounded-2xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[14.5px] font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <Square className="w-4 h-4 fill-current shrink-0" />
                      <span>{s.aiStopVoice}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleVoiceButton}
                  className={`w-full min-h-[120px] rounded-3xl flex flex-col items-center justify-center gap-2 border transition-colors ${
                    listening
                      ? 'bg-[var(--accent-red)] text-white border-transparent'
                      : busy
                      ? 'bg-[var(--bg-tile)] text-[var(--accent-blue)] border-[var(--border-hairline)]'
                      : audioDataUrl
                      ? 'bg-[var(--bg-tile)] text-[var(--text-primary)] border-[var(--border-hairline)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {busy ? (
                    <Loader2 className="w-9 h-9 animate-spin" />
                  ) : (
                    <Mic className="w-9 h-9" strokeWidth={1.8} />
                  )}
                  <span className="text-[15px] font-semibold">
                    {busy
                      ? statusMsg || s.aiReadingAudio
                      : listening
                      ? s.listening
                      : audioDataUrl
                      ? s.aiVoiceRecorded
                      : s.holdToSpeak}
                  </span>
                </button>
              )}

              {voiceError && <p className="text-[13px] text-[var(--accent-amber)] text-center">{voiceError}</p>}

              {aiError && !busy && (
                <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2 text-[13px] font-medium text-[var(--accent-red)]">
                    <AlertCircle className="w-4.5 h-4.5 shrink-0 mt-0.5" />
                    <span className="leading-snug">{aiError}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleProcessVoice()}
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[12.5px] font-semibold whitespace-nowrap"
                    >
                      {s.retryNow}
                    </button>
                    {onOpenManual && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenManual(textRef.current.trim(), lastMediaKeyRef.current, 'voice', activeScopeRef.current);
                          onClose();
                        }}
                        className="flex-1 min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] font-semibold whitespace-nowrap"
                      >
                        {s.openManualBtn}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        void persistBlobToQueue({
                          dataUrl: audioDataUrlRef.current,
                          mime: audioMimeRef.current,
                          noteText: textRef.current,
                          status: 'waiting',
                          lastError: aiError,
                          navigateToQueue: true,
                          toast: s.savedClipOnBack,
                        });
                        onClose();
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] font-semibold whitespace-nowrap"
                    >
                      {s.keepInQueueBtn}
                    </button>
                  </div>
                </div>
              )}

              <label className="block">
                <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
                  {s.voiceFallbackLabel}
                </span>
                <textarea
                  rows={3}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    textRef.current = e.target.value;
                    if (e.target.value.trim()) setHasUnsavedWork(true);
                  }}
                  placeholder={s.voiceFallbackPlaceholder}
                  className="w-full p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[15px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </label>

              {busy ? (
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 min-h-[54px] px-4 rounded-2xl bg-[var(--bg-tile)] text-[var(--text-primary)] text-[15px] font-semibold flex items-center justify-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-[var(--accent-blue)]" />
                    <span className="truncate">{statusMsg || s.aiThinking}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelProcessing}
                    className="min-h-[54px] px-4 rounded-2xl bg-red-500/15 text-[var(--accent-red)] text-[14.5px] font-semibold whitespace-nowrap shrink-0"
                  >
                    {s.aiStop}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={(!text.trim() && !audioDataUrl) || recording}
                  onClick={() => void handleProcessVoice()}
                  className="w-full min-h-[54px] rounded-2xl bg-[var(--accent-forest)] text-white text-[16px] font-semibold disabled:opacity-40 flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <span>
                    {audioDataUrl ? s.reReadWithAI : shouldAutoAccept('voice') ? s.save : s.parseEntry}
                  </span>
                </button>
              )}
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

              {aiError && !busy && (
                <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2 text-[13px] font-medium text-[var(--accent-red)]">
                    <AlertCircle className="w-4.5 h-4.5 shrink-0 mt-0.5" />
                    <span className="leading-snug">{aiError}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleProcessMedia()}
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[12.5px] font-semibold whitespace-nowrap"
                    >
                      {s.retryNow}
                    </button>
                    {onOpenManual && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenManual(textRef.current.trim(), lastMediaKeyRef.current, kind, activeScopeRef.current);
                          onClose();
                        }}
                        className="flex-1 min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] font-semibold whitespace-nowrap"
                      >
                        {s.openManualBtn}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        void persistBlobToQueue({
                          dataUrl: previewRef.current,
                          noteText: textRef.current,
                          status: 'waiting',
                          lastError: aiError,
                          navigateToQueue: true,
                          toast: s.savedClipOnBack,
                        });
                        onClose();
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] font-semibold whitespace-nowrap"
                    >
                      {s.keepInQueueBtn}
                    </button>
                  </div>
                </div>
              )}

              <label className="block">
                <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">{s.note}</span>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    textRef.current = e.target.value;
                    if (e.target.value.trim()) setHasUnsavedWork(true);
                  }}
                  placeholder={s.voiceFallbackPlaceholder}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </label>

              {busy ? (
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 min-h-[54px] px-4 rounded-2xl bg-[var(--bg-tile)] text-[var(--text-primary)] text-[15px] font-semibold flex items-center justify-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-[var(--accent-blue)]" />
                    <span className="truncate">{statusMsg || s.aiReadingImage}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelProcessing}
                    className="min-h-[54px] px-4 rounded-2xl bg-red-500/15 text-[var(--accent-red)] text-[14.5px] font-semibold whitespace-nowrap shrink-0"
                  >
                    {s.aiStop}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!preview && !text.trim()}
                  onClick={() => void handleProcessMedia()}
                  className="w-full min-h-[54px] rounded-2xl bg-[var(--accent-forest)] text-white text-[16px] font-semibold disabled:opacity-40 flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <span>
                    {preview ? s.reReadWithAI : shouldAutoAccept(kind) ? s.save : s.parseEntry}
                  </span>
                </button>
              )}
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
  paused = false,
  onTogglePause,
  onStopProcessing,
  onBack,
  onRetry,
  onDelete,
  onReview,
  onProcessAll,
}: {
  items: QueueItem[];
  lang: Language;
  paused?: boolean;
  onTogglePause?: () => void;
  onStopProcessing?: (id: string) => void;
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
  const sendingCount = items.filter((i) => i.status === 'sending').length;
  const waitingCount = items.filter(
    (i) => !isReady(i) && (i.status === 'waiting' || i.status === 'sending' || i.status === 'retrying')
  ).length;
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
            onTogglePause || (onProcessAll && waitingCount > 0) ? (
              <div className="flex items-center gap-1.5 shrink-0">
                {onTogglePause && (items.length > 0 || paused) && (
                  <button
                    type="button"
                    onClick={onTogglePause}
                    className={`min-h-[38px] px-3 rounded-lg text-[12.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap border ${
                      paused
                        ? 'bg-[#15803D] text-white border-transparent'
                        : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {paused ? (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                        <span>{s.queueResumeBtn}</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5 fill-current shrink-0" />
                        <span>{s.queuePauseBtn}</span>
                      </>
                    )}
                  </button>
                )}
                {onProcessAll && waitingCount > 0 && !paused && sendingCount === 0 && (
                  <button
                    type="button"
                    onClick={onProcessAll}
                    className="min-h-[38px] px-3 rounded-lg bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[12.5px] font-semibold whitespace-nowrap"
                  >
                    {s.queueProcessAll}
                  </button>
                )}
              </div>
            ) : undefined
          }
        />

        <div className="px-4 space-y-3">
          {paused && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5">
              <span className="text-[13px] font-medium text-[var(--accent-amber)] leading-snug block">
                {s.queuePausedNotice}
              </span>
            </div>
          )}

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
                      {item.lastError && !isReady(item) && (
                        <p className="text-[12px] text-[var(--accent-red)] mt-1 leading-snug break-words">
                          {item.lastError}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onReview(item)}
                      className="flex-1 min-h-[42px] px-3 rounded-lg bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[13.5px] font-semibold whitespace-nowrap"
                    >
                      {s.reviewAndSave}
                    </button>
                    {item.status === 'sending' && onStopProcessing ? (
                      <button
                        type="button"
                        onClick={() => onStopProcessing(item.id)}
                        aria-label={s.aiStop}
                        className="min-h-[42px] px-3 rounded-lg bg-red-500/15 text-[var(--accent-red)] text-[13px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
                      >
                        <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                        <span>{s.aiStop}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRetry(item.id)}
                        aria-label={s.retryNow}
                        className="min-h-[42px] w-10 rounded-lg bg-[var(--bg-tile)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPendingDelete(item)}
                      aria-label={s.delete}
                      className="min-h-[42px] w-10 rounded-lg bg-[var(--bg-tile)] text-[var(--accent-red)] flex items-center justify-center shrink-0"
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
