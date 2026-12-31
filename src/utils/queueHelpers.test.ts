import assert from 'node:assert/strict';
import test from 'node:test';
import type { AISettings, QueueItem } from '../types';
import {
  canProcessQueueWithAI,
  createTimedAbortSignal,
  formatRecordingDuration,
  normalizeAudioMimeForUpload,
  pickSupportedAudioMime,
  shouldAutoProcessQueueItem,
} from './queueHelpers';

const baseAI: AISettings = {
  enabled: true,
  provider: 'gemini',
  apiKey: '',
  model: 'gemini-2.5-flash',
  endpointUrl: 'https://generativelanguage.googleapis.com/v1beta',
  backupEnabled: false,
  backupProvider: 'openai',
  backupModel: 'gpt-4o-mini',
  backupApiKey: '',
  backupEndpointUrl: 'https://api.openai.com/v1/chat/completions',
  autoAccept: false,
};

const baseQueueItem: QueueItem = {
  id: 'q1',
  kind: 'voice',
  label: 'Voice clip',
  mediaKey: 'qmedia_1',
  status: 'waiting',
  attempts: 0,
  createdAt: 1000,
};

test('canProcessQueueWithAI supports primary Gemini, backup Gemini, and OpenAI-compatible providers', () => {
  assert.equal(canProcessQueueWithAI(baseAI, true), false);
  assert.equal(canProcessQueueWithAI({ ...baseAI, apiKey: 'AIzaTest' }, false), false);
  assert.equal(canProcessQueueWithAI({ ...baseAI, enabled: false, apiKey: 'AIzaTest' }, true), false);
  assert.equal(canProcessQueueWithAI({ ...baseAI, apiKey: 'AIzaTest' }, true), true);
  assert.equal(
    canProcessQueueWithAI({ ...baseAI, provider: 'groq', apiKey: 'gsk_test' }, true),
    true
  );
  assert.equal(
    canProcessQueueWithAI(
      {
        ...baseAI,
        provider: 'openai',
        apiKey: '',
        backupEnabled: true,
        backupProvider: 'gemini',
        backupApiKey: 'AIzaBackup',
      },
      true
    ),
    true
  );
});

test('shouldAutoProcessQueueItem respects paused, backoff, failed, and savedDrafts', () => {
  assert.equal(
    shouldAutoProcessQueueItem(baseQueueItem, {
      isOnline: true,
      autoSendOnline: true,
      paused: false,
      now: 2000,
    }),
    true
  );
  assert.equal(
    shouldAutoProcessQueueItem(baseQueueItem, {
      isOnline: true,
      autoSendOnline: true,
      paused: true,
      now: 2000,
    }),
    false
  );
  assert.equal(
    shouldAutoProcessQueueItem(
      { ...baseQueueItem, status: 'retrying', nextRetryAt: 5000 },
      { isOnline: true, autoSendOnline: true, now: 4000 }
    ),
    false
  );
  assert.equal(
    shouldAutoProcessQueueItem(
      { ...baseQueueItem, status: 'retrying', nextRetryAt: 5000 },
      { isOnline: true, autoSendOnline: true, now: 5000 }
    ),
    true
  );
  assert.equal(
    shouldAutoProcessQueueItem(
      { ...baseQueueItem, status: 'failed' },
      { isOnline: true, autoSendOnline: true, now: 9000 }
    ),
    false
  );
  assert.equal(
    shouldAutoProcessQueueItem(
      { ...baseQueueItem, savedDrafts: [{ amount: 100 }] },
      { isOnline: true, autoSendOnline: true, now: 9000 }
    ),
    false
  );
});

test('pickSupportedAudioMime chooses best supported codec safely', () => {
  assert.equal(pickSupportedAudioMime(undefined), undefined);
  assert.equal(
    pickSupportedAudioMime((m) => m === 'audio/mp4' || m === 'audio/aac'),
    'audio/mp4'
  );
  assert.equal(
    pickSupportedAudioMime((m) => {
      if (m.includes('opus')) throw new Error('unsupported');
      return m === 'audio/webm';
    }),
    'audio/webm'
  );
});

test('normalizeAudioMimeForUpload maps Android variants cleanly', () => {
  assert.deepEqual(normalizeAudioMimeForUpload('audio/webm;codecs=opus'), {
    mimeType: 'audio/webm',
    extension: 'webm',
  });
  assert.deepEqual(normalizeAudioMimeForUpload('audio/x-m4a'), {
    mimeType: 'audio/m4a',
    extension: 'm4a',
  });
  assert.deepEqual(normalizeAudioMimeForUpload('audio/3gpp'), {
    mimeType: 'audio/3gpp',
    extension: '3gp',
  });
});

test('formatRecordingDuration formats mm:ss accurately', () => {
  assert.equal(formatRecordingDuration(0), '00:00');
  assert.equal(formatRecordingDuration(9.8), '00:09');
  assert.equal(formatRecordingDuration(65), '01:05');
  assert.equal(formatRecordingDuration(-4), '00:00');
});

test('createTimedAbortSignal cancels manually and propagates external abort', () => {
  const ext = new AbortController();
  const handle = createTimedAbortSignal(10_000, ext.signal);
  assert.equal(handle.signal.aborted, false);
  ext.abort();
  assert.equal(handle.signal.aborted, true);
  assert.equal(handle.didTimeout(), false);
  handle.cleanup();

  const manual = createTimedAbortSignal(10_000);
  manual.cancel();
  assert.equal(manual.signal.aborted, true);
  assert.equal(manual.didTimeout(), false);
  manual.cleanup();
});
