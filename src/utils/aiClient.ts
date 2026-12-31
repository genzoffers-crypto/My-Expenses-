import type { AIAction, AISettings, AppStateData, DraftEntry } from '../types';
import { buildProviderChain, getProviderPreset } from './aiProviders';
import { getBooks, getCurrencyPreset } from './books';
import {
  chatGeminiDirect,
  editDraftsGeminiDirect,
  extractJsonObject,
  keepShortReply,
  parseCaptureGeminiDirect,
  sanitizeEntriesList,
  testGeminiDirect,
} from './geminiDirect';
import { createTimedAbortSignal, normalizeAudioMimeForUpload } from './queueHelpers';
import { formatBsMonthYear, formatNumber, formatRupees, getTodayBS } from './bsCalendar';
import { getStrings } from './i18n';
import {
  calculateForecast,
  getCashInHand,
  getCategoryBreakdown,
  getMonthTotals,
  getProfitInsights,
  getUdhariSummaries,
  parseMultipleNaturalEntries,
  parseNaturalEntry,
  parseWhatIfQuery,
  verifyAmountInUserText,
} from './ledger';

export function splitDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = dataUrl.match(/^data:([^;,]+)(?:;[^,]*)?;base64,(.+)$/i);
  if (!match) return null;
  return { mimeType: match[1].trim().toLowerCase(), base64: match[2].trim() };
}

/** Downscales large camera photos in the browser so uploads stay fast and compact offline. */
export async function compressImageDataUrl(dataUrl: string, maxDim = 1280, quality = 0.82): Promise<string> {
  if (!dataUrl.startsWith('data:image/') || typeof Image === 'undefined') return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        if (scale >= 1 && dataUrl.length < 900_000) {
          resolve(dataUrl);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function testAIKey(settings: AISettings): Promise<{ ok: boolean; message: string }> {
  try {
    if (!settings.apiKey.trim()) {
      return { ok: false, message: 'Add your API key first' };
    }
    if (settings.provider === 'gemini') {
      const preset = getProviderPreset('gemini');
      return testGeminiDirect(settings.apiKey.trim(), (settings.model || preset.defaultModel).trim());
    }
    const preset = getProviderPreset(settings.provider);
    if (!settings.apiKey.trim()) {
      return { ok: false, message: 'Missing API key' };
    }
    const endpoint = settings.endpointUrl.trim() || preset.defaultEndpoint;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: (settings.model || preset.defaultModel).trim(),
        messages: [{ role: 'user', content: 'Reply OK' }],
        max_tokens: 5,
      }),
    });
    if (!res.ok) return { ok: false, message: `HTTP ${res.status}` };
    return { ok: true, message: 'OK' };
  } catch {
    return { ok: false, message: 'Network error' };
  }
}

export interface CaptureAIResult {
  entries: DraftEntry[];
  entry: DraftEntry | null;
  reply: string;
  transcript?: string;
  sawImage?: boolean;
  sawAudio?: boolean;
  failed?: boolean;
  aborted?: boolean;
  timedOut?: boolean;
  error?: string;
  usedProvider?: string;
}

function dataUrlToBlob(dataUrl: string, fallbackMime = 'audio/webm'): Blob | null {
  const split = splitDataUrl(dataUrl);
  if (!split) return null;
  try {
    const bin = atob(split.base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new Blob([bytes], { type: split.mimeType || fallbackMime });
  } catch {
    return null;
  }
}

function deriveAudioTranscriptionsUrl(chatEndpoint: string): string {
  const trimmed = chatEndpoint.trim().replace(/\/+$/, '');
  if (/\/chat\/completions$/i.test(trimmed)) {
    return trimmed.replace(/\/chat\/completions$/i, '/audio/transcriptions');
  }
  return `${trimmed}/audio/transcriptions`;
}

export async function parseCaptureWithAI(params: {
  kind: 'camera' | 'upload' | 'voice';
  dataUrl?: string;
  text?: string;
  lang: 'ne' | 'hi' | 'en';
  entryLang?: 'ne' | 'hi' | 'en';
  currencyCode?: string;
  currencySymbol?: string;
  availableBooks?: Array<{ id: string; name: string }>;
  defaultScope?: string;
  contextSummary?: string;
  aiSettings?: AISettings;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<CaptureAIResult> {
  const split = params.dataUrl ? splitDataUrl(params.dataUrl) : null;
  const aiSettings = params.aiSettings;
  if (!aiSettings || !aiSettings.enabled) {
    return { entries: [], entry: null, reply: '', failed: true, error: 'AI is turned off' };
  }
  const chain = buildProviderChain(aiSettings);
  if (chain.length === 0) {
    return { entries: [], entry: null, reply: '', failed: true, error: 'Add your AI API key in Settings' };
  }

  const timed = createTimedAbortSignal(params.timeoutMs ?? 35_000, params.signal);
  const langLabel = params.lang === 'hi' ? 'Hindi' : params.lang === 'en' ? 'English' : 'Nepali';
  const entryLangLabel = params.entryLang === 'hi' ? 'Hindi' : params.entryLang === 'en' ? 'English' : 'Nepali';
  const booksList = params.availableBooks && params.availableBooks.length > 0
    ? params.availableBooks
    : [{ id: 'shop', name: 'Shop' }, { id: 'home', name: 'Home' }];
  const allowedScopes = booksList.map((b) => b.id);
  const fallbackScope = params.defaultScope && allowedScopes.includes(params.defaultScope)
    ? params.defaultScope
    : allowedScopes[0] || 'shop';
  const isAudio = params.kind === 'voice' && Boolean(split?.mimeType?.startsWith('audio/'));
  const isImage = !isAudio && Boolean(split?.mimeType?.startsWith('image/'));
  let lastError = '';
  let transcriptSoFar = (params.text || '').trim();

  try {
    for (const target of chain) {
      if (timed.signal.aborted) {
        return {
          entries: [],
          entry: null,
          reply: '',
          failed: !params.signal?.aborted,
          aborted: Boolean(params.signal?.aborted),
          timedOut: timed.didTimeout(),
          error: timed.didTimeout() ? 'Request timed out' : undefined,
        };
      }

      if (target.provider === 'gemini') {
        const selectedModel = isAudio ? target.audioModel : isImage ? target.photoModel : target.model;
        const data = await parseCaptureGeminiDirect({
          apiKey: target.apiKey,
          model: selectedModel,
          kind: params.kind,
          mimeType: split?.mimeType,
          dataBase64: split?.base64,
          text: transcriptSoFar,
          lang: params.lang,
          entryLang: params.entryLang || 'ne',
          currencyCode: params.currencyCode,
          currencySymbol: params.currencySymbol,
          availableBooks: booksList,
          defaultScope: fallbackScope,
          contextSummary: params.contextSummary || '',
          signal: timed.signal,
        });
        if (data.aborted) {
          return {
            entries: [],
            entry: null,
            reply: '',
            failed: !params.signal?.aborted,
            aborted: Boolean(params.signal?.aborted),
            timedOut: timed.didTimeout(),
            error: timed.didTimeout() ? 'Request timed out' : undefined,
          };
        }
        if (data.ok) {
          const validEntries = data.entries
            .filter((e) => typeof e?.amount === 'number' && e.amount > 0)
            .map((e, idx) => ({ ...e, draftId: `d_${Date.now()}_${idx}` }));
          return {
            entries: validEntries,
            entry: validEntries[0] || null,
            reply: data.reply || '',
            transcript: data.transcript || transcriptSoFar || undefined,
            sawImage: Boolean(data.sawImage),
            sawAudio: Boolean(data.sawAudio),
            usedProvider: target.label,
          };
        }
        lastError = data.error || `${target.label} failed`;
        continue;
      }

      // OpenAI-compatible path (OpenAI, Groq, OpenRouter, DeepSeek, Custom)
      try {
        let localTranscript = transcriptSoFar;
        let sawAudio = false;

        if (isAudio && params.dataUrl) {
          const canWhisper = target.provider === 'openai' || target.provider === 'groq';
          if (canWhisper) {
            const norm = normalizeAudioMimeForUpload(split?.mimeType);
            const blob = dataUrlToBlob(params.dataUrl, norm.mimeType);
            if (!blob) {
              lastError = 'Invalid audio clip';
              continue;
            }
            const whisperModel =
              /whisper/i.test(target.audioModel)
                ? target.audioModel
                : target.provider === 'groq'
                ? 'whisper-large-v3-turbo'
                : 'whisper-1';
            const fd = new FormData();
            fd.append('file', blob, `voice.${norm.extension}`);
            fd.append('model', whisperModel);
            fd.append('language', params.lang === 'hi' ? 'hi' : params.lang === 'en' ? 'en' : 'ne');
            const trRes = await fetch(deriveAudioTranscriptionsUrl(target.endpointUrl), {
              method: 'POST',
              headers: { Authorization: `Bearer ${target.apiKey}` },
              signal: timed.signal,
              body: fd,
            });
            if (!trRes.ok) {
              lastError = `${target.label} audio HTTP ${trRes.status}`;
              continue;
            }
            const trPayload = (await trRes.json().catch(() => ({}))) as { text?: string };
            const spoken = (trPayload.text || '').trim();
            if (spoken) {
              localTranscript = localTranscript ? `${localTranscript} ${spoken}` : spoken;
              transcriptSoFar = localTranscript;
              sawAudio = true;
            } else {
              return {
                entries: [],
                entry: null,
                reply: '',
                transcript: localTranscript || undefined,
                sawAudio: true,
                usedProvider: target.label,
              };
            }
          } else if (!localTranscript) {
            lastError = `${target.label} audio needs Gemini or Groq/OpenAI`;
            continue;
          }
        }

        const scopePipe = allowedScopes.join('|');
        const booksDesc = booksList.map((b) => `"${b.id}" (${b.name})`).join(', ');
        const currencyLabel = `${params.currencyCode || 'NPR'} (${params.currencySymbol || 'रु'})`;
        const sysPrompt = [
          `You are a simple everyday expense ledger helper inside Dukaan Khata. Keep "reply" in ${langLabel} (max 1 tiny sentence).`,
          `Write every entry's "note" and "personName" strictly in ${entryLangLabel} (2-4 plain words).`,
          `Currency: ${currencyLabel}. Books: ${booksDesc}. Default book: "${fallbackScope}".`,
          `Return STRICT JSON only: {"entries":[{"amount":number,"type":"income|expense|udhari_given|udhari_taken|udhari_repaid_in|udhari_repaid_out","scope":"${scopePipe}","category":"sales|stock|rent|utilities|transport|food|salary|packing|other|tailoring|commission|other_in","note":"...","personName":"","confidence":0.9}],"reply":"..."}`,
        ].join('\n');

        const userContent =
          isImage && params.dataUrl
            ? [
                {
                  type: 'text',
                  text: localTranscript
                    ? `Extra note: "${localTranscript}". Read all items from this bill photo into entries[].`
                    : 'Read every transaction clearly visible in this bill photo into entries[].',
                },
                { type: 'image_url', image_url: { url: params.dataUrl } },
              ]
            : localTranscript || 'No text provided.';

        const res = await fetch(target.endpointUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${target.apiKey}`,
          },
          signal: timed.signal,
          body: JSON.stringify({
            model: isImage ? target.photoModel : target.model,
            messages: [
              { role: 'system', content: sysPrompt },
              { role: 'user', content: userContent },
            ],
            temperature: 0.2,
            max_tokens: 700,
          }),
        });
        if (!res.ok) {
          lastError = `${target.label} HTTP ${res.status}`;
          continue;
        }
        const payload = (await res.json().catch(() => ({}))) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = payload?.choices?.[0]?.message?.content?.trim() || '';
        const parsed = extractJsonObject(raw);
        const validEntries = sanitizeEntriesList(parsed?.entries, {
          allowedScopes,
          defaultScope: fallbackScope,
        }).map((e, idx) => ({
          ...e,
          draftId: `d_${Date.now()}_${idx}`,
        }));
        const reply = keepShortReply(
          parsed?.reply,
          validEntries.length > 0 ? `Found ${validEntries.length}.` : ''
        );
        return {
          entries: validEntries,
          entry: validEntries[0] || null,
          reply,
          transcript: localTranscript || undefined,
          sawImage: isImage,
          sawAudio,
          usedProvider: target.label,
        };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return {
            entries: [],
            entry: null,
            reply: '',
            failed: !params.signal?.aborted,
            aborted: Boolean(params.signal?.aborted),
            timedOut: timed.didTimeout(),
            error: timed.didTimeout() ? 'Request timed out' : undefined,
          };
        }
        lastError = err instanceof Error ? err.message.slice(0, 120) : `${target.label} error`;
      }
    }

    return {
      entries: [],
      entry: null,
      reply: '',
      transcript: transcriptSoFar || undefined,
      failed: true,
      error: lastError || 'AI could not read this item',
    };
  } finally {
    timed.cleanup();
  }
}

export async function editDraftsWithAI(params: {
  drafts: DraftEntry[];
  instruction: string;
  lang: 'ne' | 'hi' | 'en';
  entryLang?: 'ne' | 'hi' | 'en';
  aiSettings?: AISettings;
}): Promise<{ ok: boolean; entries: DraftEntry[]; reply: string }> {
  const usingPrimaryGemini = params.aiSettings?.provider === 'gemini';
  const usingBackupGemini =
    !usingPrimaryGemini &&
    Boolean(params.aiSettings?.backupEnabled && params.aiSettings?.backupProvider === 'gemini');
  const geminiKey = usingPrimaryGemini
    ? params.aiSettings!.apiKey.trim()
    : usingBackupGemini
    ? (params.aiSettings?.backupApiKey || '').trim()
    : '';
  const model = usingPrimaryGemini
    ? params.aiSettings?.model || 'gemini-2.5-flash'
    : params.aiSettings?.backupModel || 'gemini-2.5-flash';
  if (!geminiKey) {
    return { ok: false, entries: params.drafts, reply: '' };
  }
  const data = await editDraftsGeminiDirect({
    apiKey: geminiKey,
    model,
    drafts: params.drafts.map((d) => ({
      type: d.type || 'expense',
      scope: d.scope || 'shop',
      amount: d.amount || 0,
      category: d.category || 'other',
      note: d.note || '',
      personName: d.personName || '',
      costPrice: d.costPrice || 0,
      quantity: d.quantity || 0,
      confidence: d.confidence ?? 0.9,
    })),
    instruction: params.instruction.trim(),
    lang: params.lang,
    entryLang: params.entryLang || 'ne',
  });
  if (!data.ok) {
    return { ok: false, entries: params.drafts, reply: '' };
  }
  const receiptId = params.drafts.find((d) => d.receiptId)?.receiptId;
  const next = data.entries.map((e, idx) => ({
    ...e,
    draftId: `d_${Date.now()}_${idx}`,
    receiptId: e.receiptId || receiptId,
  }));
  return { ok: true, entries: next, reply: data.reply || '' };
}

export interface KhataAIResult {
  reply: string;
  transcript?: string;
  usedLocal: boolean;
  usedProvider?: string;
  usedBackup?: boolean;
  aborted?: boolean;
  pendingEntries?: DraftEntry[];
  pendingEntry?: DraftEntry;
  action?: AIAction;
  forecast?: {
    monthsUsed: number;
    avgIncome: number;
    avgExpense: number;
    avgNet: number;
    basisMonths: string[];
  };
  whatIf?: {
    itemName: string;
    quantity: number;
    unitPrice: number;
    addedAmount: number;
    baseIncome: number;
    newTotal: number;
  };
}

export function buildContextSummary(state: AppStateData): string {
  const todayBs = getTodayBS();
  const books = getBooks(state.settings, state.settings.language);
  const currency = getCurrencyPreset(state.settings.currencyCode);
  const curSym = state.settings.currencySymbol || currency.symbol;
  const primaryBookId = books[0]?.id || 'shop';
  const bookTotalsLines = books.map((b) => {
    const t = getMonthTotals(state.entries, todayBs.year, todayBs.month, b.id);
    return `${b.id}(${b.name}): in=${t.income}, out=${t.expense}, net=${t.net}`;
  });
  const cash = getCashInHand(state.entries, state.settings.openingBalance);
  const udhari = getUdhariSummaries(state.entries).map(
    (u) => `${u.personName}: ${u.netOwedToMe}`
  );
  const expCats = getCategoryBreakdown(
    state.entries,
    todayBs.year,
    todayBs.month,
    primaryBookId,
    'expense'
  ).map((c) => `${c.category}=${c.amount} (${c.pct}%)`);
  const profit = getProfitInsights(state.entries, todayBs.year, todayBs.month, primaryBookId);
  const recentLines = [...state.entries]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 30)
    .map(
      (e) =>
        `[id=${e.id}] ${e.bsYear}-${e.bsMonth}-${e.bsDay} ${e.scope} ${e.type} ${curSym}${e.amount} "${e.note}"${
          e.personName ? ` person="${e.personName}"` : ''
        }`
    );
  const reportLines = (state.monthlyReports || [])
    .slice(0, 12)
    .map((r) => `${r.bsKey}: in=${r.shopIncome} out=${r.shopExpense} net=${r.shopNet} (${r.entryCount} entries)`);
  const binLines = (state.recycleBin || [])
    .slice(0, 15)
    .map((b) => `[id=${b.id}] ${b.entry.type} ${curSym}${b.entry.amount} "${b.entry.note}" (${b.reason || 'manual'})`);
  const queueLines = (state.queue || [])
    .slice(0, 10)
    .map((q) => `[id=${q.id}] ${q.kind} status=${q.status} "${q.label}"`);
  const recLines = (state.recurring || [])
    .map((r) => `[id=${r.id}] "${r.title}" ${curSym}${r.amount} ${r.category} day=${r.dayOfMonth} active=${r.active}`);
  const goalLines = (state.goals || [])
    .map((g) => `[id=${g.id}] "${g.title}" ${g.saved}/${g.target}`);
  const tplLines = (state.templates || [])
    .map((t) => `[id=${t.id}] "${t.label}" ${t.type} ${curSym}${t.amount}`);
  const actLines = (state.activityLog || [])
    .slice(0, 8)
    .map((a) => `${a.category}:${a.action} "${a.title}"${a.amount ? ` ${curSym}${a.amount}` : ''}`);

  return [
    `Date: ${todayBs.year}-${todayBs.month}-${todayBs.day} (${formatBsMonthYear(todayBs.year, todayBs.month, 'en')})`,
    `Currency: ${currency.code} (${curSym})`,
    `Books: ${books.map((b) => `${b.id}="${b.name}"`).join(', ')}`,
    `App Settings: theme=${state.settings.theme}, language=${state.settings.language}, khataEntryLanguage=${state.settings.khataEntryLanguage || 'ne'}, largeText=${Boolean(state.settings.largeText)}, pinLock=${state.settings.pinEnabled}, autoAcceptChat=${Boolean(state.settings.ai.autoAccept)}, autoAcceptVoice=${Boolean(state.settings.ai.autoAcceptVoice)}, autoAcceptCamera=${Boolean(state.settings.ai.autoAcceptCamera)}, autoAcceptUpload=${Boolean(state.settings.ai.autoAcceptUpload)}`,
    `AI Config: provider=${state.settings.ai.provider}, model=${state.settings.ai.model}, backup=${Boolean(state.settings.ai.backupEnabled)}`,
    `Profile: name="${state.settings.shopName}", owner="${state.settings.ownerName}", phone="${state.settings.shopPhone}", address="${state.settings.shopAddress}", openingBalance=${state.settings.openingBalance}, dailyReminder=${state.settings.reminders.dailyEnabled ? state.settings.reminders.dailyTime : 'off'}, udhariReminder=${state.settings.reminders.udhariEnabled ? state.settings.reminders.udhariTime : 'off'}`,
    `Book Totals (${formatBsMonthYear(todayBs.year, todayBs.month, 'en')}): ${bookTotalsLines.join(' | ')} | cashInHand=${cash}, profit=${profit.totalProfit} (${profit.marginPct}%), totalEntries=${state.entries.length}`,
    `Top Expenses (${primaryBookId}): ${expCats.join(', ') || 'none'}`,
    `Credit/Udhari Balances (positive=owes user): ${udhari.join(', ') || 'none'}`,
    `Budgets: ${state.budgets.map((b) => `${b.category}=${b.limit}`).join(', ') || 'none'}`,
    `Goals: ${goalLines.join(', ') || 'none'}`,
    `Recurring Bills: ${recLines.join(', ') || 'none'}`,
    `Quick Templates: ${tplLines.join(', ') || 'none'}`,
    `Saved Monthly Reports: ${reportLines.join(' | ') || 'none'}`,
    `Queue (${state.queue.length}): ${queueLines.join(' | ') || 'none'}`,
    `Recycle Bin (${(state.recycleBin || []).length}): ${binLines.join(' | ') || 'none'}`,
    `Recent Activity (${(state.activityLog || []).length}): ${actLines.join(' | ') || 'none'}`,
    `Recent Entries (use id for edit_entry / delete_entry):\n${recentLines.join('\n') || 'none'}`,
  ].join('\n');
}

export async function runKhataAssistant(
  userText: string,
  state: AppStateData,
  media?: {
    imageDataUrl?: string;
    receiptId?: string;
    audioDataUrl?: string;
    audioMediaKey?: string;
    audioMimeType?: string;
  },
  history?: Array<{ role: 'user' | 'assistant'; text: string }>,
  signal?: AbortSignal,
  defaultScope?: string
): Promise<KhataAIResult> {
  if (signal?.aborted) {
    return { reply: getStrings(state.settings.language).aiStopped, usedLocal: true, aborted: true };
  }
  const lang = state.settings.language;
  const s = getStrings(lang);
  const todayBs = getTodayBS();
  const books = getBooks(state.settings, lang);
  const allowedScopes = books.map((b) => b.id);
  const activeScope =
    defaultScope && allowedScopes.includes(defaultScope)
      ? defaultScope
      : allowedScopes[0] || 'shop';
  const currency = getCurrencyPreset(state.settings.currencyCode);
  const currencySymbol = state.settings.currencySymbol || currency.symbol;
  const lower = userText.toLowerCase().trim();
  const activeTotals = getMonthTotals(state.entries, todayBs.year, todayBs.month, activeScope);
  const hasImage = Boolean(media?.imageDataUrl);
  const hasAudio = Boolean(media?.audioDataUrl);
  const imageParts = media?.imageDataUrl ? splitDataUrl(media.imageDataUrl) : null;
  const audioParts = media?.audioDataUrl ? splitDataUrl(media.audioDataUrl) : null;

  // Instant deterministic local app commands (only when no photo or audio clip is attached!)
  if (!hasImage && !hasAudio) {
    if (/^(undo|undo last|फिर्ता|अघिल्लो फिर्ता|पीछे जाओ)$/.test(lower)) {
      return { reply: s.undoneToast, usedLocal: true, action: { kind: 'undo' } };
    }
    if (/^(redo|redo last|फेरि लागू|दोहोर्याउ)$/.test(lower)) {
      return { reply: s.redoneToast, usedLocal: true, action: { kind: 'redo' } };
    }
    // Theme control
    if (/(dark mode|dark theme|night mode|turn on dark|switch to dark|डार्क मोड|अँध्यारो मोड|डार्क थीम)/.test(lower)) {
      return { reply: s.themeSwitchedToast, usedLocal: true, action: { kind: 'set_theme', theme: 'dark' } };
    }
    if (/(light mode|light theme|day mode|turn on light|switch to light|लाइट मोड|उज्यालो मोड|लाइट थीम)/.test(lower)) {
      return { reply: s.themeSwitchedToast, usedLocal: true, action: { kind: 'set_theme', theme: 'light' } };
    }
    if (/(system mode|system theme|auto theme)/.test(lower)) {
      return { reply: s.themeSwitchedToast, usedLocal: true, action: { kind: 'set_theme', theme: 'system' } };
    }
    // Language control
    if (/(switch to english|english language|english mode|अंग्रेजी भाषा|अंग्रेजी राख)/.test(lower)) {
      return { reply: 'Language changed to English.', usedLocal: true, action: { kind: 'set_language', language: 'en' } };
    }
    if (/(switch to nepali|nepali language|नेपाली भाषा|नेपाली राख)/.test(lower)) {
      return { reply: 'भाषा नेपालीमा बदलियो।', usedLocal: true, action: { kind: 'set_language', language: 'ne' } };
    }
    if (/(switch to hindi|hindi language|हिंदी भाषा|हिन्दी भाषा|हिंदी करो)/.test(lower)) {
      return { reply: 'भाषा हिन्दी में बदल दी गई।', usedLocal: true, action: { kind: 'set_language', language: 'hi' } };
    }
    // Large text accessibility control
    if (/(large text|big text|bigger font|ठूलो अक्षर|बड़ा अक्षर)/.test(lower)) {
      const turnOff = /off|disable|small|हटाउ|बन्द|बंद/.test(lower);
      return {
        reply: turnOff ? s.settingsTitle : s.largeText,
        usedLocal: true,
        action: { kind: 'set_large_text', enabled: !turnOff },
      };
    }
    // New chat / Clear chat commands
    if (/^(new chat|start new chat|reset chat|नयाँ कुराकानी|नई बातचीत)$/.test(lower)) {
      return { reply: s.newChatStarted, usedLocal: true, action: { kind: 'new_chat' } };
    }
    if (/^(clear chat|delete chat|delete this chat|कुराकानी मेट|चैट मिटाओ)$/.test(lower)) {
      return { reply: s.newChatStarted, usedLocal: true, action: { kind: 'clear_chat' } };
    }
    // Khata entry language control (separate from UI language!)
    if (/(khata|entry|register|खाता)\s+(language|भाषा).*(english|अंग्रेजी)/.test(lower) || /write khata in english/.test(lower)) {
      return { reply: s.khataEntryLangSwitchedToast, usedLocal: true, action: { kind: 'set_khata_language', language: 'en' } };
    }
    if (/(khata|entry|register|खाता)\s+(language|भाषा).*(hindi|हिन्दी|हिंदी)/.test(lower) || /write khata in hindi/.test(lower)) {
      return { reply: s.khataEntryLangSwitchedToast, usedLocal: true, action: { kind: 'set_khata_language', language: 'hi' } };
    }
    if (/(khata|entry|register|खाता)\s+(language|भाषा).*(nepali|नेपाली)/.test(lower) || /write khata in nepali/.test(lower)) {
      return { reply: s.khataEntryLangSwitchedToast, usedLocal: true, action: { kind: 'set_khata_language', language: 'ne' } };
    }
    // Auto-accept controls
    if (/(auto[\s-]*accept|auto[\s-]*save|आफैं सेभ|आफैँ सेभ)/.test(lower)) {
      const turnOff = /off|disable|stop|बन्द|बंद|हटाउ/.test(lower);
      const source = /voice|audio|आवाज/.test(lower)
        ? 'voice'
        : /camera|photo|फोटो|क्यामेरा/.test(lower)
        ? 'camera'
        : /upload|gallery|फाइल/.test(lower)
        ? 'upload'
        : 'all';
      return {
        reply: s.aiAutoAccept,
        usedLocal: true,
        action: { kind: 'set_ai_auto_accept', enabled: !turnOff, autoAcceptSource: source },
      };
    }
    // Restore latest deleted entry
    if (/(restore|recover|bring back).*(deleted|entry|last)|फिर्ता ल्याउ|हटाएको फिर्ता/.test(lower)) {
      return { reply: s.entryRestored, usedLocal: true, action: { kind: 'restore_entry' } };
    }
    // Close day / Remove demo
    if (/(close|end)\s+(today|day|register)|आजको हिसाब बन्द/.test(lower)) {
      return { reply: s.dayClosedToast, usedLocal: true, action: { kind: 'close_day' } };
    }
    if (/(remove|delete|clear)\s+(demo|sample)|डेमो हटाउ/.test(lower)) {
      return { reply: s.demoRemoved, usedLocal: true, action: { kind: 'remove_demo' } };
    }
    // Capture shortcuts
    if (/^((open|start)\s+)?(voice|mic|record|आवाज|बोल)(\s+खोल)?$/.test(lower)) {
      return { reply: s.voice, usedLocal: true, action: { kind: 'open_capture', captureKind: 'voice' } };
    }
    if (/^((open|start)\s+)?(camera|scan\s*bill|photo\s*scan|क्यामेरा)(\s+खोल)?$/.test(lower)) {
      return { reply: s.camera, usedLocal: true, action: { kind: 'open_capture', captureKind: 'camera' } };
    }
    if (/^((open|start)\s+)?(upload|gallery|bill\s*upload|अपलोड)(\s+खोल)?$/.test(lower)) {
      return { reply: s.upload, usedLocal: true, action: { kind: 'open_capture', captureKind: 'upload' } };
    }
    // Instant full-app navigation commands (both bare short names and open/show/go to phrases)
    if (/^((open|show|go to)\s+)?(activity\s*log|activity|audit\s*log|audit|कामको इतिहास|गतिविधि इतिहास|गतिविधि)(\s+खोल)?$/.test(lower)) {
      return { reply: s.activityLogTitle, usedLocal: true, action: { kind: 'navigate', targetRoute: 'activity_log' } };
    }
    if (/^((open|show|go to)\s+)?(recycle\s*bin|recycle|bin|trash|deleted\s*entries|deleted|रिसाइकल बिन|रीसाइकल बिन|मेटिएका हिसाब)(\s+खोल)?$/.test(lower)) {
      return { reply: s.recycleBinTitle, usedLocal: true, action: { kind: 'navigate', targetRoute: 'recycle_bin' } };
    }
    if (/^((open|show|go to)\s+)?(khata\s*copy|khata\s*book|khata|copy|book|register|खाता कपी|खाता बुक|कपी)(\s+खोल)?$/.test(lower)) {
      return { reply: s.khataBookTitle, usedLocal: true, action: { kind: 'navigate', targetRoute: 'khata_book' } };
    }
    if (/^((open|show|go to)\s+)?(udhari|credit|उधारी)(\s+खोल)?$/.test(lower)) {
      return { reply: s.udhariTitle, usedLocal: true, action: { kind: 'navigate', targetRoute: 'udhari' } };
    }
    if (/^((open|show|go to)\s+)?(overall|summary|समग्र|कुल सार)(\s+(insights|charts|tab))?$/.test(lower)) {
      return { reply: s.tabOverall, usedLocal: true, action: { kind: 'navigate', targetRoute: 'insights', insightsTab: 'overall' } };
    }
    if (/^((open|show|go to)\s+)?(profit|margin|नाफा|लाभ)(\s+(insights|tab|charts))?$/.test(lower)) {
      return { reply: s.tabProfit, usedLocal: true, action: { kind: 'navigate', targetRoute: 'insights', insightsTab: 'profit' } };
    }
    if (/^((open|show|go to)\s+)?(goals|savings\s*goals|लक्ष्य)(\s+(insights|tab))?$/.test(lower)) {
      return { reply: s.tabGoals, usedLocal: true, action: { kind: 'navigate', targetRoute: 'insights', insightsTab: 'goals' } };
    }
    if (/^((open|show|go to)\s+)?(insights|charts|graphs|analysis|विश्लेषण)(\s+खोल)?$/.test(lower)) {
      return { reply: s.insightsTitle, usedLocal: true, action: { kind: 'navigate', targetRoute: 'insights', insightsTab: 'overall' } };
    }
    if (/^((open|show|go to)\s+)?(cash\s*tally|tally|count\s*cash|नोट गन्न|नगद हिसाब)(\s+खोल)?$/.test(lower)) {
      return { reply: s.cashTally, usedLocal: true, action: { kind: 'navigate', targetRoute: 'cash_tally' } };
    }
    if (/^((open|show|go to)\s+)?(history|all\s*entries|इतिहास|हिसाब इतिहास)(\s+खोल)?$/.test(lower)) {
      return { reply: s.historyTitle, usedLocal: true, action: { kind: 'navigate', targetRoute: 'history' } };
    }
    if (/^((open|show|go to)\s+)?(queue|saved\s*drafts|pending\s*reviews|pending|लाइन|जाँच्न बाँकी)(\s+खोल)?$/.test(lower)) {
      return { reply: s.queueTitle, usedLocal: true, action: { kind: 'navigate', targetRoute: 'queue' } };
    }
    if (/^((open|show|go to)\s+)?(reminders|notifications|अलार्म|सम्झना)(\s+खोल)?$/.test(lower)) {
      return {
        reply: s.notifications,
        usedLocal: true,
        action: { kind: 'navigate', targetRoute: 'settings', settingsSection: 'reminders' },
      };
    }
    if (/^((open|show|go to)\s+)?(settings|सेटिङ|सेटिंग)(\s+खोल)?$/.test(lower)) {
      return { reply: s.settingsTitle, usedLocal: true, action: { kind: 'navigate', targetRoute: 'settings' } };
    }
    if (/^(add entry|new entry|नयाँ हिसाब|हिसाब थप्न|हिसाब थप्नुहोस्)$/.test(lower)) {
      return { reply: s.addEntry, usedLocal: true, action: { kind: 'open_add_entry' } };
    }

    // What-If calculation
    const whatIf = parseWhatIfQuery(userText, activeTotals.income);
    if (whatIf) {
      const reply =
        lang === 'ne'
          ? `${formatRupees(whatIf.addedAmount, lang)} थपिँदा जम्मा ${formatRupees(whatIf.newTotal, lang)} हुन्छ।`
          : lang === 'hi'
          ? `${formatRupees(whatIf.addedAmount, lang)} जुड़ने पर कुल ${formatRupees(whatIf.newTotal, lang)} होगा।`
          : `New total would be ${formatRupees(whatIf.newTotal, lang)}.`;
      return { reply, usedLocal: true, whatIf };
    }

    // Forecast query
    if (/forecast|predict|अनुमान|भविष्य|अगले महीने|अर्को महिना/.test(lower)) {
      const forecast = calculateForecast(state.entries, todayBs.year, todayBs.month, activeScope);
      if (!forecast) return { reply: s.aiNotEnoughForecast, usedLocal: true };
      const reply =
        lang === 'ne'
          ? `अर्को महिनाको अनुमानित आय ${formatRupees(forecast.avgIncome, lang)} र खर्च ${formatRupees(forecast.avgExpense, lang)}।`
          : lang === 'hi'
          ? `अगले महीने अनुमानित आय ${formatRupees(forecast.avgIncome, lang)} और खर्च ${formatRupees(forecast.avgExpense, lang)}।`
          : `Estimated next month: ${formatRupees(forecast.avgIncome, lang)} in, ${formatRupees(forecast.avgExpense, lang)} out.`;
      return { reply, usedLocal: true, forecast };
    }

    // Quick data questions (only when the user actually asks a question!)
    const isQuestion = /\?|कति|कितना|how\s+much|how\s+many|what\s+is|tell\s+me|check\b|total\b|जम्मा|कुल|बचेको|देखाऊ|बताऊ|भन्नुहोस्/.test(lower);
    if (isQuestion) {
      if (/profit|नाफा|लाभ/.test(lower)) {
        const p = getProfitInsights(state.entries, todayBs.year, todayBs.month, activeScope);
        const reply =
          lang === 'ne'
            ? `यो महिनाको नाफा ${formatRupees(p.totalProfit, lang)} छ।`
            : lang === 'hi'
            ? `इस महीने का लाभ ${formatRupees(p.totalProfit, lang)} है।`
            : `Profit this month: ${formatRupees(p.totalProfit, lang)}.`;
        return { reply, usedLocal: true };
      }
      if (/udhari|उधारी|उधार/.test(lower)) {
        const list = getUdhariSummaries(state.entries, s.unnamedCredit);
        const owed = list.filter((u) => u.netOwedToMe > 0).reduce((sum, u) => sum + u.netOwedToMe, 0);
        const owe = list.filter((u) => u.netOwedToMe < 0).reduce((sum, u) => sum + Math.abs(u.netOwedToMe), 0);
        const reply =
          lang === 'ne'
            ? `लिन बाँकी ${formatRupees(owed, lang)}, दिन बाँकी ${formatRupees(owe, lang)}।`
            : lang === 'hi'
            ? `लेना बाकी ${formatRupees(owed, lang)}, देना बाकी ${formatRupees(owe, lang)}।`
            : `To receive: ${formatRupees(owed, lang)}. To pay: ${formatRupees(owe, lang)}.`;
        return { reply, usedLocal: true };
      }
      if (/cash|नगद|हात/.test(lower)) {
        const cash = getCashInHand(state.entries, state.settings.openingBalance);
        const reply =
          lang === 'ne'
            ? `हातमा नगद ${formatRupees(cash, lang)} छ।`
            : lang === 'hi'
            ? `हाथ में नकद ${formatRupees(cash, lang)} है।`
            : `Cash in hand: ${formatRupees(cash, lang)}.`;
        return { reply, usedLocal: true };
      }
      const reply =
        lang === 'ne'
          ? `${formatBsMonthYear(todayBs.year, todayBs.month, lang)}: आय ${formatRupees(activeTotals.income, lang)}, खर्च ${formatRupees(activeTotals.expense, lang)}।`
          : lang === 'hi'
          ? `${formatBsMonthYear(todayBs.year, todayBs.month, lang)}: आय ${formatRupees(activeTotals.income, lang)}, खर्च ${formatRupees(activeTotals.expense, lang)}।`
          : `${formatBsMonthYear(todayBs.year, todayBs.month, lang)}: ${formatRupees(activeTotals.income, lang)} in, ${formatRupees(activeTotals.expense, lang)} out.`;
      return { reply, usedLocal: true };
    }
  }

  // Ordered multi-provider AI failover chain: Primary -> Backup AI -> Local offline parser
  if (state.settings.ai.enabled) {
    const chain = buildProviderChain(state.settings.ai);
    const contextSummary = buildContextSummary(state);
    // Keep the FULL running conversation of the active chat (never truncate to 8-12 messages!)
    // When user clicks "New Chat", history is [] so memory starts completely fresh.
    const fullHistory = (history || state.aiMessages)
      .slice(-60)
      .map((m) => ({ role: m.role, text: m.text }));
    const entryLang = state.settings.khataEntryLanguage || 'ne';
    const scopePipe = allowedScopes.join('|');
    const booksDesc = books.map((b) => `"${b.id}" (${b.name})`).join(', ');
    let transcriptFromAudio = '';

    for (const target of chain) {
      if (signal?.aborted) {
        return { reply: s.aiStopped, usedLocal: true, aborted: true };
      }

      if (target.provider === 'gemini') {
        const geminiModel = hasAudio ? target.audioModel : imageParts ? target.photoModel : target.model;
        const data = await chatGeminiDirect({
          apiKey: target.apiKey,
          model: geminiModel,
          userText: userText || transcriptFromAudio,
          lang,
          entryLang,
          currencyCode: currency.code,
          currencySymbol,
          availableBooks: books,
          defaultScope: activeScope,
          contextSummary,
          history: fullHistory,
          imageMimeType: imageParts?.mimeType,
          imageBase64: imageParts?.base64,
          audioMimeType: audioParts?.mimeType || media?.audioMimeType,
          audioBase64: audioParts?.base64,
          signal,
        });
        if (data.aborted) {
          return { reply: s.aiStopped, usedLocal: true, aborted: true };
        }
        if (data.ok) {
          const entries = data.entries
            .filter((e) => typeof e?.amount === 'number' && e.amount > 0)
            .map((e, idx) => ({
              ...e,
              scope: e.scope || activeScope,
              draftId: `d_${Date.now()}_${idx}`,
              receiptId: e.receiptId || media?.receiptId || media?.audioMediaKey,
            }));
          return {
            reply: data.reply || (entries.length > 0 ? s.foundEntries.replace('{n}', String(entries.length)) : 'OK'),
            transcript: data.transcript || transcriptFromAudio || undefined,
            usedLocal: false,
            usedProvider: target.label,
            usedBackup: target.isBackup,
            pendingEntries: entries.length > 0 ? entries : undefined,
            pendingEntry: entries.length === 1 ? entries[0] : undefined,
            action: data.action,
          };
        }
      } else {
        try {
          let effectiveText = (userText || transcriptFromAudio).trim();
          if (hasAudio && media?.audioDataUrl && !transcriptFromAudio) {
            const canWhisper = target.provider === 'openai' || target.provider === 'groq';
            if (canWhisper) {
              const norm = normalizeAudioMimeForUpload(audioParts?.mimeType || media.audioMimeType);
              const blob = dataUrlToBlob(media.audioDataUrl, norm.mimeType);
              if (blob) {
                const whisperModel = /whisper/i.test(target.audioModel)
                  ? target.audioModel
                  : target.provider === 'groq'
                  ? 'whisper-large-v3-turbo'
                  : 'whisper-1';
                const fd = new FormData();
                fd.append('file', blob, `voice.${norm.extension}`);
                fd.append('model', whisperModel);
                fd.append('language', lang === 'hi' ? 'hi' : lang === 'en' ? 'en' : 'ne');
                const trRes = await fetch(deriveAudioTranscriptionsUrl(target.endpointUrl), {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${target.apiKey}` },
                  signal,
                  body: fd,
                });
                if (trRes.ok) {
                  const trPayload = (await trRes.json().catch(() => ({}))) as { text?: string };
                  const spoken = (trPayload.text || '').trim();
                  if (spoken) {
                    transcriptFromAudio = spoken;
                    effectiveText = effectiveText ? `${effectiveText} ${spoken}` : spoken;
                  }
                } else {
                  continue;
                }
              }
            } else if (!effectiveText) {
              continue;
            }
          }

          const sysPrompt = [
            `You are a concise everyday expense & ledger assistant with FULL app control inside Dukaan Khata. Reply in ${lang === 'hi' ? 'Hindi' : lang === 'en' ? 'English' : 'Nepali'} with 1 to 2 short plain sentences. Never use em-dashes or hyphens to join sentences.`,
            `Write entry notes and personName in ${entryLang === 'hi' ? 'Hindi' : entryLang === 'en' ? 'English' : 'Nepali'} (2 to 4 plain words).`,
            `Currency: ${currency.code} (${currencySymbol}). Books: ${booksDesc}.`,
            `Smart book rule: Decide the right book using common sense from the message, photo, audio, and chat history (groceries/milk/home bills/family -> home or personal; sales/stock/customer/shop rent -> shop or business; seeds/fertilizer -> farm; trip/hotel -> travel). If there are 2+ books and it is genuinely unclear which book an entry belongs to, return "entries": [] and "action": {"kind":"none"} and briefly ask the user which book to put it in (listing the likely names). When the user replies with the book in the next turn, recall the entry from chat history and create it right away! Only default to "${activeScope}" when there is just 1 book.`,
            `You have the full conversation history of this active chat below. Use it for follow-up questions.`,
            `Return STRICT JSON only: {"reply":"...","entries":[{"amount":number,"type":"income|expense|udhari_given|udhari_taken|udhari_repaid_in|udhari_repaid_out","scope":"${scopePipe}","category":"sales|stock|rent|utilities|transport|food|salary|packing|other|tailoring|commission|other_in","note":"...","personName":"","confidence":0.9}],"action":{"kind":"none|add_entries|edit_entry|delete_entry|restore_entry|empty_recycle_bin|record_repayment|navigate|set_theme|set_language|set_khata_language|set_large_text|set_ai_auto_accept|set_shop_details|set_opening_balance|set_daily_reminder|set_budget|add_goal|delete_goal|add_recurring|toggle_recurring|delete_recurring|post_due_recurring|add_template|delete_template|close_day|open_add_entry|open_capture|new_chat|clear_chat|undo|redo"}}`,
            `Live state:\n${contextSummary}`,
          ].join('\n');

          const messages: Array<{ role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }> = [
            { role: 'system', content: sysPrompt },
            ...fullHistory.slice(-30).map((m) => ({ role: m.role, content: m.text })),
          ];
          if (hasImage && media?.imageDataUrl) {
            messages.push({
              role: 'user',
              content: [
                { type: 'text', text: effectiveText || 'Read this bill photo and extract entries.' },
                { type: 'image_url', image_url: { url: media.imageDataUrl } },
              ],
            });
          } else {
            messages.push({ role: 'user', content: effectiveText || 'Listen and respond.' });
          }

          const res = await fetch(target.endpointUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${target.apiKey}`,
            },
            signal,
            body: JSON.stringify({
              model: hasImage ? target.photoModel : target.model,
              messages,
              temperature: 0.2,
              max_tokens: 600,
            }),
          });
          if (res.ok) {
            const payload = (await res.json()) as {
              choices?: Array<{ message?: { content?: string } }>;
            };
            const raw = payload?.choices?.[0]?.message?.content?.trim() || '';
            const parsed = extractJsonObject(raw) || { reply: raw.slice(0, 180) };
            const entries = sanitizeEntriesList(parsed.entries, {
              allowedScopes,
              defaultScope: activeScope,
            }).map((e, idx) => ({
              ...e,
              draftId: `d_${Date.now()}_${idx}`,
              receiptId: e.receiptId || media?.receiptId || media?.audioMediaKey,
            }));
            const replyText = keepShortReply(
              parsed.reply,
              entries.length > 0 ? s.foundEntries.replace('{n}', String(entries.length)) : 'OK'
            );
            return {
              reply: replyText,
              transcript: transcriptFromAudio || undefined,
              usedLocal: false,
              usedProvider: target.label,
              usedBackup: target.isBackup,
              pendingEntries: entries.length > 0 ? entries : undefined,
              pendingEntry: entries.length === 1 ? entries[0] : undefined,
              action: parsed.action as AIAction | undefined,
            };
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return { reply: s.aiStopped, usedLocal: true, aborted: true };
          }
          // Try next provider in failover chain
        }
      }
    }
  }

  // Local deterministic entry parser fallback (100% offline, supports multiple items)
  const localParsed = parseMultipleNaturalEntries(userText).filter(
    (p) => p.amount && verifyAmountInUserText(p.amount, userText)
  );
  if (localParsed.length > 0) {
    const drafts: DraftEntry[] = localParsed.map((p, idx) => ({
      ...p,
      scope: p.scope || activeScope,
      draftId: `d_${Date.now()}_${idx}`,
      receiptId: media?.receiptId || media?.audioMediaKey,
    }));
    const firstAmt = drafts[0].amount || 0;
    const reply =
      drafts.length === 1
        ? lang === 'ne'
          ? `${formatRupees(firstAmt, lang)} को हिसाब तयार छ। सेभ गर्ने?`
          : lang === 'hi'
          ? `${formatRupees(firstAmt, lang)} का हिसाब तैयार है। सहेजें?`
          : `Ready to save ${formatRupees(firstAmt, lang)}?`
        : s.foundEntries.replace('{n}', formatNumber(drafts.length, lang));
    return {
      reply,
      usedLocal: true,
      pendingEntries: drafts,
      pendingEntry: drafts.length === 1 ? drafts[0] : undefined,
      action: { kind: 'add_entries' },
    };
  }

  return {
    reply: hasImage || hasAudio
      ? s.aiReadFailed
      : lang === 'ne'
      ? 'रकमसहित लेख्नुहोस्, बोल्नुहोस्, वा बिल फोटो पठाउनुहोस्।'
      : lang === 'hi'
      ? 'रकम लिखें, बोलें, या बिल की फोटो भेजें।'
      : 'Type an entry, record audio, or attach a bill photo.',
    usedLocal: true,
  };
}
