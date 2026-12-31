import type { AIAction, DraftEntry } from '../types';

export const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

const ALLOWED_TYPES = new Set([
  'income',
  'expense',
  'udhari_given',
  'udhari_taken',
  'udhari_repaid_in',
  'udhari_repaid_out',
]);
const DEFAULT_SCOPES = new Set(['shop', 'home']);

function sanitizeScopeValue(raw: unknown, allowedScopes?: string[], fallback = 'shop'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim();
  if (!cleaned) return fallback;
  if (allowedScopes && allowedScopes.length > 0) {
    if (allowedScopes.includes(cleaned)) return cleaned;
    const lower = cleaned.toLowerCase();
    const match = allowedScopes.find((s) => s.toLowerCase() === lower);
    if (match) return match;
  }
  if (DEFAULT_SCOPES.has(cleaned.toLowerCase())) return cleaned.toLowerCase();
  if (/^[a-z0-9_-]{1,40}$/i.test(cleaned)) return cleaned;
  return fallback;
}
const ALLOWED_CATEGORIES = new Set([
  'sales',
  'stock',
  'rent',
  'utilities',
  'transport',
  'food',
  'salary',
  'packing',
  'other',
  'tailoring',
  'commission',
  'other_in',
]);
const ALLOWED_ACTIONS = new Set([
  'none',
  'add_entries',
  'edit_entry',
  'delete_entry',
  'restore_entry',
  'empty_recycle_bin',
  'record_repayment',
  'navigate',
  'set_theme',
  'set_language',
  'set_khata_language',
  'set_large_text',
  'set_ai_auto_accept',
  'set_shop_details',
  'set_opening_balance',
  'set_daily_reminder',
  'set_budget',
  'add_goal',
  'delete_goal',
  'add_recurring',
  'toggle_recurring',
  'delete_recurring',
  'post_due_recurring',
  'add_template',
  'delete_template',
  'close_day',
  'remove_demo',
  'open_add_entry',
  'open_capture',
  'new_chat',
  'clear_chat',
  'undo',
  'redo',
]);
const ALLOWED_ROUTES = new Set([
  'home',
  'insights',
  'udhari',
  'history',
  'khata_book',
  'cash_tally',
  'month_report',
  'settings',
  'queue',
  'recycle_bin',
  'activity_log',
]);
const ALLOWED_INSIGHTS_TABS = new Set(['overall', 'expense', 'income', 'udhari', 'goals', 'profit']);
const ALLOWED_AUTO_SOURCES = new Set(['all', 'voice', 'camera', 'upload']);
const ALLOWED_CAPTURE_KINDS = new Set(['voice', 'camera', 'upload']);
const ALLOWED_EXPENSE_CATEGORIES = new Set([
  'stock',
  'rent',
  'utilities',
  'transport',
  'food',
  'salary',
  'packing',
  'other',
]);
const ALLOWED_SETTINGS_SECTIONS = new Set([
  'root',
  'shop',
  'ai',
  'queue',
  'helpers',
  'reminders',
  'security',
  'backup',
  'help',
  'about',
]);
const ALLOWED_THEMES = new Set(['dark', 'light', 'system']);
const ALLOWED_LANGS = new Set(['ne', 'hi', 'en']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/gif']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
  'audio/3gpp',
  'audio/flac',
]);

export function safeGeminiModel(raw?: string): string {
  const trimmed = (raw || '').trim().replace(/^models\//, '');
  if (trimmed && /^[a-zA-Z0-9._-]{3,80}$/.test(trimmed)) return trimmed;
  return DEFAULT_GEMINI_MODEL;
}

export function buildGeminiEndpoint(model?: string): string {
  return `${GEMINI_API_BASE}/models/${encodeURIComponent(safeGeminiModel(model))}:generateContent`;
}

function langName(code?: string): 'Nepali' | 'Hindi' | 'English' {
  return code === 'hi' ? 'Hindi' : code === 'en' ? 'English' : 'Nepali';
}

function sanitizeBase64(raw?: string): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
}

function normalizeMime(raw?: string): string {
  if (typeof raw !== 'string') return '';
  return raw.split(';')[0].trim().toLowerCase();
}

export function keepShortReply(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\{[\s\S]*\}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= 140) return cleaned;
  const firstSentence = cleaned.match(/^[^.?!।]+[.?!।]?/)?.[0]?.trim();
  return (firstSentence || cleaned).slice(0, 140);
}

export function extractJsonObject(text: string): Record<string, unknown> | null {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1] : text.match(/\{[\s\S]*\}/)?.[0];
  if (!candidate) return null;
  try {
    const parsed = JSON.parse(candidate);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function sanitizeParsedEntry(
  raw: unknown,
  opts?: { allowedScopes?: string[]; defaultScope?: string }
): DraftEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const amtNum = typeof obj.amount === 'number' ? Math.round(obj.amount) : Math.round(Number(obj.amount));
  if (!Number.isFinite(amtNum) || amtNum < 1 || amtNum > 100_000_000) return null;

  const type = (typeof obj.type === 'string' && ALLOWED_TYPES.has(obj.type)
    ? obj.type
    : 'expense') as DraftEntry['type'];
  const fallbackScope = opts?.defaultScope || opts?.allowedScopes?.[0] || 'shop';
  const scope = sanitizeScopeValue(obj.scope, opts?.allowedScopes, fallbackScope) as DraftEntry['scope'];
  const defaultCat = type === 'income' || type === 'udhari_repaid_in' ? 'sales' : 'stock';
  const category = (typeof obj.category === 'string' && ALLOWED_CATEGORIES.has(obj.category)
    ? obj.category
    : defaultCat) as DraftEntry['category'];
  const note = typeof obj.note === 'string' ? obj.note.trim().slice(0, 140) : '';
  const personName = typeof obj.personName === 'string' ? obj.personName.trim().slice(0, 80) : undefined;
  const costNum = typeof obj.costPrice === 'number' ? Math.round(obj.costPrice) : Math.round(Number(obj.costPrice));
  const qtyNum = typeof obj.quantity === 'number' ? Math.round(obj.quantity) : Math.round(Number(obj.quantity));
  const confidenceRaw = typeof obj.confidence === 'number' ? obj.confidence : 0.85;
  const confidence = Math.max(0, Math.min(1, confidenceRaw));

  return {
    type,
    scope,
    amount: amtNum,
    category,
    note,
    personName: personName || undefined,
    costPrice: Number.isFinite(costNum) && costNum > 0 ? Math.min(100_000_000, costNum) : undefined,
    quantity: Number.isFinite(qtyNum) && qtyNum > 0 ? Math.min(1_000_000, qtyNum) : undefined,
    confidence,
    aiFields: ['type', 'amount', 'category', 'note', ...(personName ? ['personName'] : [])],
  };
}

export function sanitizeEntriesList(
  raw: unknown,
  opts?: { allowedScopes?: string[]; defaultScope?: string }
): DraftEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 25)
    .map((item) => sanitizeParsedEntry(item, opts))
    .filter((item): item is DraftEntry => item !== null);
}

export function sanitizeAction(raw: unknown): AIAction {
  if (!raw || typeof raw !== 'object') return { kind: 'none' };
  const obj = raw as Record<string, unknown>;
  const kind = (typeof obj.kind === 'string' && ALLOWED_ACTIONS.has(obj.kind)
    ? obj.kind
    : 'none') as AIAction['kind'];
  if (kind === 'none') return { kind: 'none' };

  const targetEntryId =
    typeof obj.targetEntryId === 'string' && obj.targetEntryId.trim()
      ? obj.targetEntryId.trim().slice(0, 128)
      : undefined;
  const targetRoute =
    typeof obj.targetRoute === 'string' && ALLOWED_ROUTES.has(obj.targetRoute)
      ? (obj.targetRoute as AIAction['targetRoute'])
      : undefined;
  const settingsSection =
    typeof obj.settingsSection === 'string' && ALLOWED_SETTINGS_SECTIONS.has(obj.settingsSection)
      ? (obj.settingsSection as AIAction['settingsSection'])
      : undefined;
  const theme =
    typeof obj.theme === 'string' && ALLOWED_THEMES.has(obj.theme)
      ? (obj.theme as AIAction['theme'])
      : undefined;
  const language =
    typeof obj.language === 'string' && ALLOWED_LANGS.has(obj.language)
      ? (obj.language as AIAction['language'])
      : undefined;
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : undefined;
  const defaultEntryType =
    typeof obj.defaultEntryType === 'string' && ALLOWED_TYPES.has(obj.defaultEntryType)
      ? (obj.defaultEntryType as AIAction['defaultEntryType'])
      : undefined;
  const personName =
    typeof obj.personName === 'string' && obj.personName.trim()
      ? obj.personName.trim().slice(0, 80)
      : undefined;
  const amountNum = typeof obj.amount === 'number' ? Math.round(obj.amount) : Math.round(Number(obj.amount));
  const amount = Number.isFinite(amountNum) && amountNum > 0 ? Math.min(100_000_000, amountNum) : undefined;
  const isReceiving = typeof obj.isReceiving === 'boolean' ? obj.isReceiving : undefined;
  const insightsTab =
    typeof obj.insightsTab === 'string' && ALLOWED_INSIGHTS_TABS.has(obj.insightsTab)
      ? (obj.insightsTab as AIAction['insightsTab'])
      : undefined;
  const autoAcceptSource =
    typeof obj.autoAcceptSource === 'string' && ALLOWED_AUTO_SOURCES.has(obj.autoAcceptSource)
      ? (obj.autoAcceptSource as AIAction['autoAcceptSource'])
      : undefined;
  const captureKind =
    typeof obj.captureKind === 'string' && ALLOWED_CAPTURE_KINDS.has(obj.captureKind)
      ? (obj.captureKind as AIAction['captureKind'])
      : undefined;
  const budgetCategory =
    typeof obj.budgetCategory === 'string' && ALLOWED_EXPENSE_CATEGORIES.has(obj.budgetCategory)
      ? (obj.budgetCategory as AIAction['budgetCategory'])
      : undefined;
  const targetAmtNum =
    typeof obj.targetAmount === 'number' ? Math.round(obj.targetAmount) : Math.round(Number(obj.targetAmount));
  const targetAmount =
    Number.isFinite(targetAmtNum) && targetAmtNum > 0 ? Math.min(100_000_000, targetAmtNum) : undefined;
  const title =
    typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim().slice(0, 80) : undefined;
  const shopName =
    typeof obj.shopName === 'string' && obj.shopName.trim() ? obj.shopName.trim().slice(0, 80) : undefined;
  const ownerName =
    typeof obj.ownerName === 'string' && obj.ownerName.trim() ? obj.ownerName.trim().slice(0, 80) : undefined;
  const shopPhone =
    typeof obj.shopPhone === 'string' && obj.shopPhone.trim() ? obj.shopPhone.trim().slice(0, 32) : undefined;
  const shopAddress =
    typeof obj.shopAddress === 'string' && obj.shopAddress.trim() ? obj.shopAddress.trim().slice(0, 120) : undefined;
  const timeHHMM =
    typeof obj.timeHHMM === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(obj.timeHHMM.trim())
      ? obj.timeHHMM.trim()
      : undefined;
  const dayNum = typeof obj.dayOfMonth === 'number' ? Math.round(obj.dayOfMonth) : Math.round(Number(obj.dayOfMonth));
  const dayOfMonth = Number.isFinite(dayNum) && dayNum >= 1 && dayNum <= 28 ? dayNum : undefined;
  const scope =
    typeof obj.scope === 'string' && obj.scope.trim()
      ? (sanitizeScopeValue(obj.scope) as AIAction['scope'])
      : undefined;

  let patch: AIAction['patch'];
  if (obj.patch && typeof obj.patch === 'object') {
    const p = obj.patch as Record<string, unknown>;
    const cleanPatch: NonNullable<AIAction['patch']> = {};
    if (typeof p.type === 'string' && ALLOWED_TYPES.has(p.type)) {
      cleanPatch.type = p.type as NonNullable<AIAction['patch']>['type'];
    }
    if (typeof p.scope === 'string' && p.scope.trim()) {
      cleanPatch.scope = sanitizeScopeValue(p.scope) as NonNullable<AIAction['patch']>['scope'];
    }
    if (typeof p.category === 'string' && ALLOWED_CATEGORIES.has(p.category)) {
      cleanPatch.category = p.category as NonNullable<AIAction['patch']>['category'];
    }
    const pAmt = typeof p.amount === 'number' ? Math.round(p.amount) : Math.round(Number(p.amount));
    if (Number.isFinite(pAmt) && pAmt >= 1 && pAmt <= 100_000_000) cleanPatch.amount = pAmt;
    if (typeof p.note === 'string' && p.note.trim()) cleanPatch.note = p.note.trim().slice(0, 140);
    if (typeof p.personName === 'string') cleanPatch.personName = p.personName.trim().slice(0, 80) || undefined;
    if (Object.keys(cleanPatch).length > 0) patch = cleanPatch;
  }

  return {
    kind,
    ...(targetEntryId ? { targetEntryId } : {}),
    ...(targetRoute ? { targetRoute } : {}),
    ...(insightsTab ? { insightsTab } : {}),
    ...(settingsSection ? { settingsSection } : {}),
    ...(theme ? { theme } : {}),
    ...(language ? { language } : {}),
    ...(enabled !== undefined ? { enabled } : {}),
    ...(autoAcceptSource ? { autoAcceptSource } : {}),
    ...(defaultEntryType ? { defaultEntryType } : {}),
    ...(captureKind ? { captureKind } : {}),
    ...(personName ? { personName } : {}),
    ...(amount ? { amount } : {}),
    ...(targetAmount ? { targetAmount } : {}),
    ...(title ? { title } : {}),
    ...(budgetCategory ? { budgetCategory } : {}),
    ...(shopName ? { shopName } : {}),
    ...(ownerName ? { ownerName } : {}),
    ...(shopPhone ? { shopPhone } : {}),
    ...(shopAddress ? { shopAddress } : {}),
    ...(timeHHMM ? { timeHHMM } : {}),
    ...(dayOfMonth ? { dayOfMonth } : {}),
    ...(scope ? { scope } : {}),
    ...(isReceiving !== undefined ? { isReceiving } : {}),
    ...(patch ? { patch } : {}),
  };
}

type GeminiPart =
  | { text: string }
  | { inline_data: { mime_type: string; data: string } };

interface GeminiRestResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

/**
 * Calls Google's Gemini REST API directly from the client using the user's own API key.
 * Works identically in web browsers, static hosts, and standalone Android APKs (no local server required).
 */
type GeminiContent = {
  role: 'user' | 'model';
  parts: GeminiPart[];
};

async function callGeminiRest(params: {
  apiKey: string;
  model?: string;
  systemInstruction?: string;
  parts?: GeminiPart[];
  contents?: GeminiContent[];
  jsonMode?: boolean;
  maxOutputTokens?: number;
  signal?: AbortSignal;
}): Promise<{ ok: true; text: string } | { ok: false; message: string; status?: number }> {
  const cleanKey = params.apiKey.trim();
  if (!cleanKey) {
    return { ok: false, message: 'Add your Gemini API key in Settings.', status: 401 };
  }
  const url = buildGeminiEndpoint(params.model);
  const contents: GeminiContent[] =
    params.contents && params.contents.length > 0
      ? params.contents
      : [{ role: 'user', parts: params.parts || [] }];
  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature: 0.2,
      ...(params.jsonMode ? { responseMimeType: 'application/json' } : {}),
      ...(params.maxOutputTokens ? { maxOutputTokens: params.maxOutputTokens } : {}),
    },
  };
  if (params.systemInstruction) {
    body.systemInstruction = { parts: [{ text: params.systemInstruction }] };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': cleanKey,
    },
    signal: params.signal,
    body: JSON.stringify(body),
  });

  const payload = (await res.json().catch(() => ({}))) as GeminiRestResponse;
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      message: (payload?.error?.message || `HTTP ${res.status}`).slice(0, 220),
    };
  }
  const outParts = payload?.candidates?.[0]?.content?.parts;
  const text = Array.isArray(outParts)
    ? outParts
        .map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .join('\n')
        .trim()
    : '';
  return { ok: true, text };
}

export async function testGeminiDirect(
  apiKey: string,
  model?: string
): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await callGeminiRest({
      apiKey,
      model,
      parts: [{ text: 'Reply with OK' }],
      maxOutputTokens: 16,
    });
    if (!res.ok) return { ok: false, message: res.message };
    return { ok: true, message: res.text || 'OK' };
  } catch {
    return { ok: false, message: 'Network error' };
  }
}

export async function parseCaptureGeminiDirect(params: {
  apiKey: string;
  model?: string;
  kind: 'camera' | 'upload' | 'voice';
  mimeType?: string;
  dataBase64?: string;
  text?: string;
  lang: 'ne' | 'hi' | 'en';
  entryLang?: 'ne' | 'hi' | 'en';
  currencyCode?: string;
  currencySymbol?: string;
  availableBooks?: Array<{ id: string; name: string }>;
  defaultScope?: string;
  contextSummary?: string;
  signal?: AbortSignal;
}): Promise<{
  ok: boolean;
  aborted?: boolean;
  error?: string;
  entries: DraftEntry[];
  reply: string;
  transcript?: string;
  sawImage?: boolean;
  sawAudio?: boolean;
}> {
  const lang = langName(params.lang);
  const entryLang = langName(params.entryLang || 'ne');
  const mimeType = normalizeMime(params.mimeType);
  const dataBase64 = sanitizeBase64(params.dataBase64);
  const noteText = (params.text || '').trim().slice(0, 1200);
  const contextSummary = (params.contextSummary || '').slice(0, 2000);
  const currencyLabel = `${params.currencyCode || 'NPR'} (${params.currencySymbol || 'रु'})`;
  const booksList = params.availableBooks && params.availableBooks.length > 0
    ? params.availableBooks
    : [{ id: 'shop', name: 'Shop' }, { id: 'home', name: 'Home' }];
  const allowedScopes = booksList.map((b) => b.id);
  const scopePipe = allowedScopes.join('|');
  const booksDesc = booksList.map((b) => `"${b.id}" (${b.name})`).join(', ');
  const fallbackScope = sanitizeScopeValue(params.defaultScope, allowedScopes, allowedScopes[0] || 'shop');

  const hasImage = Boolean(dataBase64 && ALLOWED_IMAGE_MIMES.has(mimeType));
  const hasAudio = Boolean(dataBase64 && ALLOWED_AUDIO_MIMES.has(mimeType));
  if (!hasImage && !hasAudio && !noteText) {
    return {
      ok: false,
      error: mimeType ? `Unsupported format (${mimeType})` : 'Nothing to read',
      entries: [],
      reply: '',
    };
  }

  const systemInstruction = `You are a warm, simple everyday expense & ledger helper for people of all ages.
Carefully ${hasImage ? 'scan the bill, receipt, or handwritten note image' : hasAudio ? 'listen to the spoken voice clip' : 'read the note'}. The user may speak or write in any language (Nepali, Hindi, English, etc.).
Keep "reply" in ${lang} (never use em-dashes or hyphens to join sentences).
Write EVERY entry's "note" and "personName" strictly in ${entryLang}, regardless of what language was spoken or written!

USER BOOKS / ACCOUNTS: ${booksDesc}.
Default selected book: "${fallbackScope}". Use "${fallbackScope}" unless the user explicitly mentions a different book name from the list above.

CRITICAL RULES:
1. Extract EVERY separate transaction into the "entries" array (1 item if single bill, or multiple items if a note/recording lists several sales, expenses, or credits).
2. Currency is ${currencyLabel}. Whole integer amounts only. NEVER invent numbers not clearly visible/heard.
3. Keep "note" VERY SHORT, SIMPLE, and EASY for anyone (including elderly users) to read (2 to 4 plain everyday words max).
4. For credit/udhari/borrowed/lent lines with NO person name, STILL include them in "entries" with type="udhari_given" (or udhari_taken), personName="", and a clear short note.
5. Keep "reply" ULTRA-SHORT (max 1 tiny sentence).
6. Return STRICT JSON ONLY matching:
{"entries":[{"amount":number,"type":"income|expense|udhari_given|udhari_taken|udhari_repaid_in|udhari_repaid_out","scope":"${scopePipe}","category":"sales|stock|rent|utilities|transport|food|salary|packing|other|tailoring|commission|other_in","note":"...","personName":"","costPrice":0,"quantity":0,"confidence":0.9}],"transcript":"","reply":"..."}
7. Context: ${contextSummary || 'General personal/business expense tracker.'}`;

  const parts: GeminiPart[] = [];
  if (hasImage || hasAudio) {
    parts.push({ inline_data: { mime_type: mimeType, data: dataBase64 } });
  }
  const promptText = noteText
    ? `Extra note: "${noteText}". Extract every transaction cleanly into entries[] and give a tiny 1-line reply.`
    : hasImage
    ? 'Read every line carefully. Extract each transaction into entries[] and give a tiny 1-line reply.'
    : 'Listen carefully to the audio clip, transcribe into "transcript", extract each transaction into entries[], and give a tiny 1-line reply.';
  parts.push({ text: promptText });

  try {
    const res = await callGeminiRest({
      apiKey: params.apiKey,
      model: params.model,
      systemInstruction,
      parts,
      jsonMode: true,
      signal: params.signal,
    });
    if (!res.ok) return { ok: false, error: res.message, entries: [], reply: '' };
    const parsed = extractJsonObject(res.text);
    const entries = sanitizeEntriesList(parsed?.entries, { allowedScopes, defaultScope: fallbackScope });
    const fallbackReply =
      entries.length > 0
        ? lang === 'Nepali'
          ? `${entries.length} वटा हिसाब भेटियो। सेभ गर्ने?`
          : lang === 'Hindi'
          ? `${entries.length} हिसाब मिले। सहेजें?`
          : `Found ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}. Ready to save?`
        : lang === 'Nepali'
        ? 'स्पष्ट रकम भेटिएन।'
        : lang === 'Hindi'
        ? 'स्पष्ट रकम नहीं मिली।'
        : 'Could not read a clear amount.';
    const reply = keepShortReply(parsed?.reply, fallbackReply);
    const transcript = typeof parsed?.transcript === 'string' ? parsed.transcript.trim().slice(0, 300) : undefined;
    return { ok: true, entries, reply, transcript, sawImage: hasImage, sawAudio: hasAudio };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, aborted: true, entries: [], reply: '' };
    }
    const msg = err instanceof Error ? err.message.slice(0, 120) : 'Network error';
    return { ok: false, error: msg, entries: [], reply: '' };
  }
}

export async function editDraftsGeminiDirect(params: {
  apiKey: string;
  model?: string;
  drafts: DraftEntry[];
  instruction: string;
  lang: 'ne' | 'hi' | 'en';
  entryLang?: 'ne' | 'hi' | 'en';
}): Promise<{ ok: boolean; entries: DraftEntry[]; reply: string }> {
  const instruction = params.instruction.trim().slice(0, 600);
  const incomingDrafts = sanitizeEntriesList(params.drafts);
  if (!instruction || incomingDrafts.length === 0) {
    return { ok: false, entries: params.drafts, reply: '' };
  }
  const lang = langName(params.lang);
  const entryLang = langName(params.entryLang || 'ne');

  const systemInstruction = `You are a fast ledger draft editor for a Nepali shopkeeper.
Apply the user's simple edit instruction to the provided list of draft entries.
You may edit amounts/types/notes/personName/categories, remove items, or split/add items as requested.
Write every entry's "note" and "personName" strictly in ${entryLang} using 2 to 4 simple everyday words easy for elderly readers.
Keep "reply" in ${lang}, max 1 tiny sentence (e.g. "Updated!" / "सच्याइयो!").
Return STRICT JSON ONLY:
{"entries":[{"amount":number,"type":"income|expense|udhari_given|udhari_taken|udhari_repaid_in|udhari_repaid_out","scope":"shop|home","category":"sales|stock|rent|utilities|transport|food|salary|packing|other|tailoring|commission|other_in","note":"...","personName":"","costPrice":0,"quantity":0,"confidence":0.9}],"reply":"..."}`;

  try {
    const res = await callGeminiRest({
      apiKey: params.apiKey,
      model: params.model,
      systemInstruction,
      parts: [
        {
          text: `Current drafts:\n${JSON.stringify(incomingDrafts)}\n\nEdit instruction: "${instruction}"\n\nReturn the updated entries[] list.`,
        },
      ],
      jsonMode: true,
    });
    if (!res.ok) return { ok: false, entries: params.drafts, reply: '' };
    const parsed = extractJsonObject(res.text);
    const entries = sanitizeEntriesList(parsed?.entries);
    const reply = keepShortReply(
      parsed?.reply,
      lang === 'Nepali' ? 'सच्याइयो।' : lang === 'Hindi' ? 'बदल दिया गया।' : 'Updated.'
    );
    return { ok: true, entries, reply };
  } catch {
    return { ok: false, entries: params.drafts, reply: '' };
  }
}

export async function chatGeminiDirect(params: {
  apiKey: string;
  model?: string;
  userText: string;
  lang: 'ne' | 'hi' | 'en';
  entryLang?: 'ne' | 'hi' | 'en';
  currencyCode?: string;
  currencySymbol?: string;
  availableBooks?: Array<{ id: string; name: string }>;
  defaultScope?: string;
  contextSummary?: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  imageMimeType?: string;
  imageBase64?: string;
  audioMimeType?: string;
  audioBase64?: string;
  signal?: AbortSignal;
}): Promise<{
  ok: boolean;
  aborted?: boolean;
  reply: string;
  transcript?: string;
  error?: string;
  entries: DraftEntry[];
  action: AIAction;
}> {
  const userText = (params.userText || '').trim();
  const imageMimeType = normalizeMime(params.imageMimeType);
  const imageBase64 = sanitizeBase64(params.imageBase64);
  const audioMimeType = normalizeMime(params.audioMimeType);
  const audioBase64 = sanitizeBase64(params.audioBase64);
  const hasImage = Boolean(imageBase64 && ALLOWED_IMAGE_MIMES.has(imageMimeType));
  const hasAudio = Boolean(audioBase64 && ALLOWED_AUDIO_MIMES.has(audioMimeType));
  if ((!userText && !hasImage && !hasAudio) || userText.length > 4000) {
    return { ok: false, reply: '', entries: [], action: { kind: 'none' } };
  }

  const lang = langName(params.lang);
  const entryLang = langName(params.entryLang || 'ne');
  const currencyLabel = `${params.currencyCode || 'NPR'} (${params.currencySymbol || 'रु'})`;
  const booksList = params.availableBooks && params.availableBooks.length > 0
    ? params.availableBooks
    : [{ id: 'shop', name: 'Shop' }, { id: 'home', name: 'Home' }];
  const allowedScopes = booksList.map((b) => b.id);
  const scopePipe = allowedScopes.join('|');
  const booksDesc = booksList.map((b) => `"${b.id}" (${b.name})`).join(', ');
  const fallbackScope = sanitizeScopeValue(params.defaultScope, allowedScopes, allowedScopes[0] || 'shop');
  const contextSummary = (params.contextSummary || '').slice(0, 10000);

  // Build real multi-turn conversation history for this active chat session only.
  // Respects a generous 18,000-character budget (~4,500 tokens) while keeping the most recent turns intact.
  const MAX_HISTORY_TURNS = 60;
  const MAX_HISTORY_CHARS = 18_000;
  const rawHistory = (params.history || []).filter((h) => (h.text || '').trim().length > 0);
  const selectedTurns: Array<{ role: 'user' | 'assistant'; text: string }> = [];
  let charCount = 0;
  for (let i = rawHistory.length - 1; i >= 0 && selectedTurns.length < MAX_HISTORY_TURNS; i -= 1) {
    const t = rawHistory[i].text.trim().slice(0, 1200);
    if (!t) continue;
    if (charCount + t.length > MAX_HISTORY_CHARS && selectedTurns.length >= 2) break;
    selectedTurns.unshift({ role: rawHistory[i].role, text: t });
    charCount += t.length;
  }

  // Merge consecutive same-role turns so Gemini's multi-turn contents stay strictly alternating.
  const contents: GeminiContent[] = [];
  for (const turn of selectedTurns) {
    const gRole: 'user' | 'model' = turn.role === 'assistant' ? 'model' : 'user';
    const prev = contents[contents.length - 1];
    if (prev && prev.role === gRole) {
      prev.parts.push({ text: turn.text });
    } else {
      contents.push({ role: gRole, parts: [{ text: turn.text }] });
    }
  }
  // Ensure contents starts with user role for Gemini REST API compatibility
  while (contents.length > 0 && contents[0].role !== 'user') {
    contents.shift();
  }

  const currentParts: GeminiPart[] = [];
  if (hasImage) {
    currentParts.push({ inline_data: { mime_type: imageMimeType, data: imageBase64 } });
  }
  if (hasAudio) {
    currentParts.push({ inline_data: { mime_type: audioMimeType, data: audioBase64 } });
  }
  const currentPromptText = userText
    ? hasAudio
      ? `${userText} (Also listen carefully to the attached voice clip and transcribe what was spoken into "transcript".)`
      : userText
    : hasImage && hasAudio
    ? 'Look at the attached photo and listen to the attached voice clip. Transcribe the voice into "transcript", extract every transaction into entries[], and reply briefly.'
    : hasAudio
    ? 'Listen carefully to the attached voice clip. Transcribe what the user said into "transcript", answer or extract every transaction into entries[], and give a brief helpful reply.'
    : 'Read all transactions or answer questions about this photo cleanly with a brief helpful reply.';
  currentParts.push({ text: currentPromptText });

  const lastTurn = contents[contents.length - 1];
  if (lastTurn && lastTurn.role === 'user') {
    lastTurn.parts.push(...currentParts);
  } else {
    contents.push({ role: 'user', parts: currentParts });
  }

  const systemInstruction = `You are a warm, smart, ultra-simple expense & ledger assistant inside Dukaan Khata.
People of all ages use this app globally to track any books/accounts they need (business, shop, home, personal, farm, rental, etc.).
Keep "reply" strictly in ${lang} (unless the user explicitly asks to switch language, then reply in the NEW language!).
Whenever creating or editing entries[], write EVERY entry's "note" and "personName" strictly in ${entryLang} using 2 to 4 plain everyday words.

BOOKS / ACCOUNTS: ${booksDesc}.
SMART BOOK SELECTION (IMPORTANT):
- There is NO manual book dropdown on this screen. Decide which book each entry belongs to using common sense from the message, photo, audio, and conversation history (for example: groceries, milk, vegetables, electricity at home, school fees, family -> home or personal; sales, stock, customer, wholesale, tailoring, shop rent -> shop or business; seeds, fertilizer, harvest -> farm; trip, hotel, flight -> travel).
- If there are 2 or more books and it is genuinely unclear which book an entry belongs to (for example "spent 500", "paid 200", "tea 50", or ambiguous bill/voice clip) and the user did not mention it in this message or earlier in this chat: DO NOT guess blindly. Return "entries": [] and "action": {"kind":"none"}, and warmly ask the user in 1 short sentence which book it belongs to (listing the likely options by name).
- When the user replies specifying the book in a follow-up message, use the earlier chat turns to recall the amount/details and immediately create the entry in that book!
- Only fall back to "${fallbackScope}" if there is just 1 book.
Currency: ${currencyLabel}. Whole integer amounts only. NEVER invent numbers.

CRITICAL STYLE:
- "reply" MUST be clear, concise, and easy to understand (1 to 2 short plain sentences max). Never use em-dashes or hyphens to join sentences.
- You have FULL memory of this chat conversation (every message in the active chat thread above). Answer follow-ups accurately using earlier turns.
- When audio is attached, include the exact spoken words in "transcript".
- NEVER lecture about missing customer names.

LIVE APP STATE:
${contextSummary || 'No summary provided.'}

FULL APP CONTROL: choose the right "action.kind":
- "add_entries": user sends a bill/note photo, audio clip, or states 1+ new transactions (put ALL in "entries"!).
- "edit_entry": fix an existing entry (targetEntryId, patch).
- "delete_entry": delete a specific recent entry (targetEntryId).
- "restore_entry": restore a deleted entry or unsaved AI scan from Recycle Bin (targetEntryId optional).
- "empty_recycle_bin": empty Recycle Bin.
- "record_repayment": customer/contact repayment (personName, amount, isReceiving).
- "navigate": open any screen (targetRoute: home|insights|udhari|history|khata_book|cash_tally|month_report|settings|queue|recycle_bin|activity_log; optional insightsTab: overall|expense|income|udhari|goals|profit; optional settingsSection: root|shop|ai|queue|helpers|reminders|security|backup|help|about).
- "set_theme": theme dark|light|system.
- "set_language" / "set_khata_language": language ne|hi|en.
- "set_large_text": enabled true|false.
- "set_ai_auto_accept": enabled true|false, optional autoAcceptSource all|voice|camera|upload.
- "set_shop_details": shopName, ownerName, shopPhone, shopAddress.
- "set_opening_balance": amount.
- "set_daily_reminder": enabled, timeHHMM.
- "set_budget": budgetCategory, amount.
- "add_goal": title, targetAmount. "delete_goal": targetEntryId or title.
- "add_recurring": title, amount, budgetCategory, dayOfMonth (1-28), scope. "toggle_recurring": targetEntryId/title, enabled. "delete_recurring": targetEntryId/title. "post_due_recurring".
- "add_template": title, amount, defaultEntryType, scope. "delete_template": targetEntryId/title.
- "close_day", "open_add_entry" (optional defaultEntryType), "open_capture" (captureKind: voice|camera|upload), "new_chat", "clear_chat", "undo", "redo", "none".

Return STRICT JSON ONLY:
{"reply":"...","transcript":"","entries":[{"amount":number,"type":"income|expense|udhari_given|udhari_taken|udhari_repaid_in|udhari_repaid_out","scope":"${scopePipe}","category":"sales|stock|rent|utilities|transport|food|salary|packing|other|tailoring|commission|other_in","note":"...","personName":"","costPrice":0,"quantity":0,"confidence":0.9}],"action":{"kind":"..."}}`;

  try {
    const res = await callGeminiRest({
      apiKey: params.apiKey,
      model: params.model,
      systemInstruction,
      contents,
      jsonMode: true,
      signal: params.signal,
    });
    if (!res.ok) return { ok: false, error: res.message, reply: '', entries: [], action: { kind: 'none' } };
    const parsed = extractJsonObject(res.text);
    const entries = sanitizeEntriesList(parsed?.entries, { allowedScopes, defaultScope: fallbackScope });
    const action = sanitizeAction(parsed?.action);
    const transcript = typeof parsed?.transcript === 'string' ? parsed.transcript.trim().slice(0, 600) : undefined;
    const fallbackReply =
      entries.length > 0
        ? lang === 'Nepali'
          ? `${entries.length} वटा हिसाब तयार छ। सेभ गर्ने?`
          : lang === 'Hindi'
          ? `${entries.length} हिसाब तैयार हैं। सहेजें?`
          : `Found ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}. Ready to save?`
        : lang === 'Nepali'
        ? 'मैले बुझेँ।'
        : lang === 'Hindi'
        ? 'मैंने समझ लिया।'
        : 'Done.';
    const reply = keepShortReply(parsed?.reply, fallbackReply);
    return {
      ok: true,
      reply,
      transcript,
      entries,
      action: entries.length > 0 && action.kind === 'none' ? { kind: 'add_entries' } : action,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, aborted: true, reply: '', entries: [], action: { kind: 'none' } };
    }
    const msg = err instanceof Error ? err.message.slice(0, 120) : 'Network error';
    return { ok: false, error: msg, reply: '', entries: [], action: { kind: 'none' } };
  }
}
