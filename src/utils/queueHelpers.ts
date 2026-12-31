import type { AISettings, QueueItem } from '../types';
import { buildProviderChain } from './aiProviders';

export function canProcessQueueWithAI(aiSettings: AISettings, isOnline: boolean): boolean {
  if (!isOnline || !aiSettings.enabled) return false;
  return buildProviderChain(aiSettings).length > 0;
}

export function shouldAutoProcessQueueItem(
  item: QueueItem,
  opts: {
    isOnline: boolean;
    autoSendOnline: boolean;
    paused?: boolean;
    now?: number;
  }
): boolean {
  if (!opts.isOnline || !opts.autoSendOnline || opts.paused) return false;
  if (item.status === 'sending' || item.status === 'failed') return false;
  if (item.savedDrafts && item.savedDrafts.length > 0) return false;
  if (!item.mediaKey && !item.mediaPreview && !item.transcript?.trim()) return false;
  if (item.status === 'retrying' && typeof item.nextRetryAt === 'number') {
    const now = opts.now ?? Date.now();
    if (now < item.nextRetryAt) return false;
  }
  return true;
}

const PREFERRED_AUDIO_MIMES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/aac',
];

export function pickSupportedAudioMime(
  isTypeSupported?: (mime: string) => boolean
): string | undefined {
  if (typeof isTypeSupported !== 'function') return undefined;
  for (const mime of PREFERRED_AUDIO_MIMES) {
    try {
      if (isTypeSupported(mime)) return mime;
    } catch {
      // Skip unsupported probes on strict WebViews
    }
  }
  return undefined;
}

export function normalizeAudioMimeForUpload(rawMime?: string): { mimeType: string; extension: string } {
  const base = (rawMime || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-m4a' || base === 'audio/m4a' || base === 'audio/mp4') {
    return { mimeType: base === 'audio/x-m4a' ? 'audio/m4a' : base, extension: 'm4a' };
  }
  if (base === 'audio/mpeg' || base === 'audio/mp3') {
    return { mimeType: 'audio/mpeg', extension: 'mp3' };
  }
  if (base === 'audio/ogg') {
    return { mimeType: 'audio/ogg', extension: 'ogg' };
  }
  if (base === 'audio/wav' || base === 'audio/x-wav') {
    return { mimeType: 'audio/wav', extension: 'wav' };
  }
  if (base === 'audio/aac') {
    return { mimeType: 'audio/aac', extension: 'aac' };
  }
  if (base === 'audio/3gpp') {
    return { mimeType: 'audio/3gpp', extension: '3gp' };
  }
  return { mimeType: 'audio/webm', extension: 'webm' };
}

export function formatRecordingDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createTimedAbortSignal(
  timeoutMs: number,
  externalSignal?: AbortSignal
): {
  signal: AbortSignal;
  didTimeout: () => boolean;
  cancel: () => void;
  cleanup: () => void;
} {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, Math.max(1000, timeoutMs));

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cancel: () => controller.abort(),
    cleanup: () => {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}
