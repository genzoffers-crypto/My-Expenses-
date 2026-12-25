import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-2.5-flash';

const ALLOWED_TYPES = new Set([
  'income',
  'expense',
  'udhari_given',
  'udhari_taken',
  'udhari_repaid_in',
  'udhari_repaid_out',
]);
const ALLOWED_SCOPES = new Set(['shop', 'home']);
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
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
]);

const ENTRY_SCHEMA = {
  type: 'object',
  properties: {
    amount: { type: 'number', description: 'Whole rupee integer total (>=1).' },
    type: {
      type: 'string',
      enum: ['income', 'expense', 'udhari_given', 'udhari_taken', 'udhari_repaid_in', 'udhari_repaid_out'],
    },
    scope: { type: 'string', enum: ['shop', 'home'] },
    category: {
      type: 'string',
      enum: [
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
      ],
    },
    note: { type: 'string', description: 'Ultra-short plain everyday label in the Khata entry language (2-4 simple words max, e.g. "कपी बेचेको", "किताब किनेको", "Notebook sold").' },
    personName: { type: 'string', description: 'Short customer or supplier name if written/spoken, else empty string.' },
    costPrice: { type: 'number', description: 'Optional unit cost price integer if explicitly stated, else 0.' },
    quantity: { type: 'number', description: 'Optional integer quantity if explicitly stated, else 0.' },
    confidence: { type: 'number', description: '0.0 to 1.0 confidence.' },
  },
  required: ['amount', 'type', 'scope', 'category', 'note', 'confidence'],
};

function getGeminiClient(req?: express.Request): GoogleGenAI | null {
  const headerKey = typeof req?.headers['x-gemini-api-key'] === 'string' ? req.headers['x-gemini-api-key'].trim() : '';
  const bodyKey = typeof (req?.body as { apiKey?: unknown } | undefined)?.apiKey === 'string'
    ? String((req?.body as { apiKey?: unknown }).apiKey).trim()
    : '';
  const apiKey = headerKey || bodyKey;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getGeminiModel(req?: express.Request): string {
  const raw = typeof (req?.body as { model?: unknown } | undefined)?.model === 'string'
    ? String((req?.body as { model?: unknown }).model).trim()
    : '';
  if (raw && /^[a-zA-Z0-9._-]{3,80}$/.test(raw)) return raw;
  return GEMINI_MODEL;
}

function normalizeGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Upstream error');
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|502|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;
  return { status, message: raw.slice(0, 240) };
}

function langName(code: unknown): 'Nepali' | 'Hindi' | 'English' {
  return code === 'hi' ? 'Hindi' : code === 'en' ? 'English' : 'Nepali';
}

function sanitizeBase64(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
}

function normalizeMime(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.split(';')[0].trim().toLowerCase();
}

function keepShortReply(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\{[\s\S]*\}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  // Cap reply to a friendly concise message so Mom never faces a wall of text
  if (cleaned.length <= 140) return cleaned;
  const firstSentence = cleaned.match(/^[^.?!।]+[.?!।]?/)?.[0]?.trim();
  return (firstSentence || cleaned).slice(0, 140);
}

function sanitizeParsedEntry(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const amtNum = typeof obj.amount === 'number' ? Math.round(obj.amount) : Math.round(Number(obj.amount));
  if (!Number.isFinite(amtNum) || amtNum < 1 || amtNum > 100_000_000) return null;

  const type = typeof obj.type === 'string' && ALLOWED_TYPES.has(obj.type) ? obj.type : 'expense';
  const scope = typeof obj.scope === 'string' && ALLOWED_SCOPES.has(obj.scope) ? obj.scope : 'shop';
  const defaultCat = type === 'income' || type === 'udhari_repaid_in' ? 'sales' : 'stock';
  const category =
    typeof obj.category === 'string' && ALLOWED_CATEGORIES.has(obj.category) ? obj.category : defaultCat;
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

function sanitizeEntriesList(raw: unknown): ReturnType<typeof sanitizeParsedEntry>[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 25)
    .map((item) => sanitizeParsedEntry(item))
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

function sanitizeAction(raw: unknown) {
  if (!raw || typeof raw !== 'object') return { kind: 'none' };
  const obj = raw as Record<string, unknown>;
  const kind = typeof obj.kind === 'string' && ALLOWED_ACTIONS.has(obj.kind) ? obj.kind : 'none';
  if (kind === 'none') return { kind: 'none' };
  const targetEntryId =
    typeof obj.targetEntryId === 'string' && obj.targetEntryId.trim()
      ? obj.targetEntryId.trim().slice(0, 128)
      : undefined;
  const targetRoute =
    typeof obj.targetRoute === 'string' && ALLOWED_ROUTES.has(obj.targetRoute)
      ? obj.targetRoute
      : undefined;
  const settingsSection =
    typeof obj.settingsSection === 'string' && ALLOWED_SETTINGS_SECTIONS.has(obj.settingsSection)
      ? obj.settingsSection
      : undefined;
  const theme =
    typeof obj.theme === 'string' && ALLOWED_THEMES.has(obj.theme) ? obj.theme : undefined;
  const language =
    typeof obj.language === 'string' && ALLOWED_LANGS.has(obj.language) ? obj.language : undefined;
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : undefined;
  const defaultEntryType =
    typeof obj.defaultEntryType === 'string' && ALLOWED_TYPES.has(obj.defaultEntryType)
      ? obj.defaultEntryType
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
      ? obj.insightsTab
      : undefined;
  const autoAcceptSource =
    typeof obj.autoAcceptSource === 'string' && ALLOWED_AUTO_SOURCES.has(obj.autoAcceptSource)
      ? obj.autoAcceptSource
      : undefined;
  const captureKind =
    typeof obj.captureKind === 'string' && ALLOWED_CAPTURE_KINDS.has(obj.captureKind)
      ? obj.captureKind
      : undefined;
  const budgetCategory =
    typeof obj.budgetCategory === 'string' && ALLOWED_EXPENSE_CATEGORIES.has(obj.budgetCategory)
      ? obj.budgetCategory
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
  const scope = typeof obj.scope === 'string' && ALLOWED_SCOPES.has(obj.scope) ? obj.scope : undefined;

  let patch: Record<string, unknown> | undefined;
  if (obj.patch && typeof obj.patch === 'object') {
    const p = obj.patch as Record<string, unknown>;
    const cleanPatch: Record<string, unknown> = {};
    if (typeof p.type === 'string' && ALLOWED_TYPES.has(p.type)) cleanPatch.type = p.type;
    if (typeof p.scope === 'string' && ALLOWED_SCOPES.has(p.scope)) cleanPatch.scope = p.scope;
    if (typeof p.category === 'string' && ALLOWED_CATEGORIES.has(p.category)) cleanPatch.category = p.category;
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

function extractJsonObject(text: string): Record<string, unknown> | null {
  if (!text) return null;
  const fenced = text.match(/```json\s*([\s\S]*?)\s*```/);
  const candidate = fenced ? fenced[1] : text.match(/\{[\s\S]*\}/)?.[0];
  if (!candidate) return null;
  try {
    const parsed = JSON.parse(candidate);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // Lightweight per-IP sliding-window rate limiter on AI proxy routes (40 req / 60s)
  const aiRateWindowMs = 60_000;
  const aiRateMax = 40;
  const aiHitsByIp = new Map<string, number[]>();
  app.use('/api/gemini', (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (aiHitsByIp.get(ip) || []).filter((ts) => now - ts < aiRateWindowMs);
    if (recent.length >= aiRateMax) {
      res.status(429).json({ ok: false, message: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    recent.push(now);
    aiHitsByIp.set(ip, recent);
    // Bound map size to avoid unbounded memory growth
    if (aiHitsByIp.size > 500) {
      const oldestKey = aiHitsByIp.keys().next().value;
      if (oldestKey) aiHitsByIp.delete(oldestKey);
    }
    next();
  });

  app.use(express.json({ limit: '10mb' }));

  // Server-side health check for Gemini connectivity using user's own API key
  app.post('/api/gemini/test', async (req, res) => {
    const ai = getGeminiClient(req);
    if (!ai) {
      res.status(401).json({ ok: false, message: 'Add your Gemini API key in Settings.' });
      return;
    }
    try {
      const interaction = await ai.interactions.create({
        model: getGeminiModel(req),
        input: 'Reply with OK',
        store: false,
      });
      res.json({
        ok: true,
        message: 'OK',
        text: (interaction.output_text ?? 'OK').trim(),
      });
    } catch (err) {
      const info = normalizeGeminiError(err);
      res.status(info.status).json({ ok: false, message: info.message });
    }
  });

  // Server-side multimodal receipt image / audio / text parser — supports MULTIPLE entries per note!
  app.post('/api/gemini/parse-capture', async (req, res) => {
    const ai = getGeminiClient(req);
    if (!ai) {
      res.status(401).json({ error: 'Add your Gemini API key in Settings.' });
      return;
    }

    const body = req.body as {
      kind?: unknown;
      mimeType?: unknown;
      dataBase64?: unknown;
      text?: unknown;
      lang?: unknown;
      entryLang?: unknown;
      contextSummary?: unknown;
    };

    const kind = body?.kind === 'camera' || body?.kind === 'upload' || body?.kind === 'voice' ? body.kind : 'upload';
    const lang = langName(body?.lang);
    const entryLang = langName(body?.entryLang || 'ne');
    const mimeType = normalizeMime(body?.mimeType);
    const dataBase64 = sanitizeBase64(body?.dataBase64);
    const noteText = typeof body?.text === 'string' ? body.text.trim().slice(0, 1200) : '';
    const contextSummary = typeof body?.contextSummary === 'string' ? body.contextSummary.slice(0, 2000) : '';

    const hasImage = Boolean(dataBase64 && ALLOWED_IMAGE_MIMES.has(mimeType));
    const hasAudio = Boolean(dataBase64 && ALLOWED_AUDIO_MIMES.has(mimeType));

    if (!hasImage && !hasAudio && !noteText) {
      res.status(400).json({ error: 'Please provide an image, audio clip, or text note.' });
      return;
    }

    const systemInstruction = `You are a warm, simple Nepali shop helper for a mother and older shopkeepers running a small shop.
Carefully ${hasImage ? 'scan the bill, receipt, or handwritten note image' : hasAudio ? 'listen to the spoken voice clip' : 'read the note'} — the user may speak or write in Nepali, Hindi, or English.
Keep "reply" in ${lang}.
Write EVERY entry's "note" and "personName" strictly in ${entryLang}, regardless of what language was spoken or written!

CRITICAL RULES:
1. Extract EVERY separate transaction into the "entries" array (1 item if single bill, or multiple items if a note/recording lists several sales, expenses, or credits).
2. Whole Nepalese rupees only (integers). NEVER invent numbers not clearly visible/heard.
3. Keep "note" VERY SHORT, SIMPLE, and EASY for elderly people to read (2–4 plain everyday words max, no formal or complex words). Examples in Nepali: "कपी बेचेको", "किताब किनेको", "चिया खर्च", "भाडा तिरेको". Examples in Hindi: "कॉपी बेची", "किताब खरीदी", "चाय खर्च". Examples in English: "Notebook sold", "Books bought", "Tea".
4. For credit/udhari lines with NO customer name, STILL include them in "entries" with type="udhari_given" (or udhari_taken), personName="", and a clear short note. NEVER complain about missing customer names!
5. Keep "reply" ULTRA-SHORT (max 1 tiny sentence, e.g. "Found 4 entries. Save?" / "४ वटा हिसाब भेटियो। सेभ गर्ने?").
6. Shop context: ${contextSummary || 'General retail shop.'}`;

    const contentParts: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'audio'; mime_type: string; data: string }
    > = [];

    if (hasImage) {
      contentParts.push({ type: 'image', mime_type: mimeType, data: dataBase64 });
    } else if (hasAudio) {
      contentParts.push({ type: 'audio', mime_type: mimeType, data: dataBase64 });
    }

    const promptText = noteText
      ? `Extra note: "${noteText}". Extract every transaction cleanly into entries[] and give a tiny 1-line reply.`
      : hasImage
      ? 'Read every line carefully. Extract each transaction into entries[] and give a tiny 1-line reply.'
      : 'Listen carefully. Extract each transaction into entries[] and give a tiny 1-line reply.';
    contentParts.push({ type: 'text', text: promptText });

    try {
      const interaction = await ai.interactions.create({
        model: getGeminiModel(req),
        system_instruction: systemInstruction,
        input: contentParts,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              entries: {
                type: 'array',
                items: ENTRY_SCHEMA,
                description: 'All extracted transactions (empty array if none clearly readable).',
              },
              transcript: { type: 'string', description: 'Short transcript if audio.' },
              reply: {
                type: 'string',
                description: 'ONE ultra-short friendly sentence only (max 10 words). No jargon, no item recap.',
              },
            },
            required: ['entries', 'reply'],
          },
        },
        store: false,
      });

      const rawText = (interaction.output_text ?? '').trim();
      const parsed = extractJsonObject(rawText);
      const entries = sanitizeEntriesList(parsed?.entries);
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

      res.json({
        entries,
        entry: entries[0] || null,
        reply,
        transcript,
        kind,
        sawImage: hasImage,
        sawAudio: hasAudio,
      });
    } catch (err) {
      const info = normalizeGeminiError(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // Server-side Khata Assistant proxy — full app access + multi-entry + ultra-short Mom-friendly replies!
  app.post('/api/gemini/chat', async (req, res) => {
    const ai = getGeminiClient(req);
    if (!ai) {
      res.status(401).json({ error: 'Add your Gemini API key in Settings.' });
      return;
    }

    const body = req.body as {
      userText?: unknown;
      lang?: unknown;
      entryLang?: unknown;
      contextSummary?: unknown;
      history?: unknown;
      imageMimeType?: unknown;
      imageBase64?: unknown;
    };

    const userText = typeof body?.userText === 'string' ? body.userText.trim() : '';
    const imageMimeType = normalizeMime(body?.imageMimeType);
    const imageBase64 = sanitizeBase64(body?.imageBase64);
    const hasImage = Boolean(imageBase64 && ALLOWED_IMAGE_MIMES.has(imageMimeType));

    if ((!userText && !hasImage) || userText.length > 2000) {
      res.status(400).json({ error: 'Please provide a valid message or image.' });
      return;
    }

    const lang = langName(body?.lang);
    const entryLang = langName(body?.entryLang || 'ne');
    const contextSummary =
      typeof body?.contextSummary === 'string' ? body.contextSummary.slice(0, 6000) : '';
    const rawHistory = Array.isArray(body?.history) ? body.history.slice(-14) : [];
    const historyLines = rawHistory
      .map((item) => {
        if (!item || typeof item !== 'object') return '';
        const h = item as { role?: unknown; text?: unknown };
        const roleLabel = h.role === 'assistant' ? 'Assistant' : 'User';
        const txt = typeof h.text === 'string' ? h.text.trim().slice(0, 320) : '';
        return txt ? `${roleLabel}: ${txt}` : '';
      })
      .filter(Boolean);
    const historyBlock = historyLines.length > 0 ? historyLines.join('\n') : '(No earlier messages yet.)';

    const systemInstruction = `You are a warm, ultra-simple helper inside Dukaan Khata (a Nepali mom's shop ledger).
Keep "reply" strictly in ${lang} (unless the user explicitly asks to switch language, then reply in the NEW language!).
Whenever creating or editing entries[], write EVERY entry's "note" and "personName" strictly in ${entryLang} using 2–4 plain everyday words (easy for elderly users to read, e.g. "कपी बेचेको", "चिया खर्च", "Notebook sold").

CRITICAL STYLE:
- "reply" MUST be 1 SHORT plain sentence (max 12-15 words). Mom must understand instantly!
- Remember and use the Previous Conversation below so follow-ups ("what did I just say?", "change that to 500", "open it") make complete sense!
- NEVER write long paragraphs, NEVER repeat every transaction in prose, NEVER lecture about missing customer names!
- Whole Nepalese rupees only. NEVER invent numbers.

LIVE APP STATE:
${contextSummary || 'No summary provided.'}

PREVIOUS CONVERSATION (remember this!):
${historyBlock}

FULL APP CONTROL — you have full access to every screen and setting! Choose the right "action.kind":
- "add_entries": user sends a bill/note photo OR states 1+ new transactions (put ALL in "entries"!). For credit with no name, keep personName="" and note clear.
- "edit_entry": fix an existing entry in Recent Entries (set action.targetEntryId and action.patch).
- "delete_entry": user asks to delete a specific recent entry (set action.targetEntryId — the app will safely ask user to type Delete and keep it in Recycle Bin for 30 days).
- "restore_entry": restore a deleted entry or unsaved AI scan from Recycle Bin (set action.targetEntryId or leave blank to restore latest).
- "empty_recycle_bin": empty the Recycle Bin (app will ask user to confirm Delete first).
- "record_repayment": customer paid back udhari or shop paid back (set action.personName, action.amount, action.isReceiving).
- "navigate": open any screen (set action.targetRoute to: home, insights, udhari, history, khata_book, cash_tally, month_report, settings, queue, recycle_bin, activity_log; optionally set action.insightsTab to overall/expense/income/udhari/goals/profit, or action.settingsSection for settings).
- "set_theme": switch appearance (set action.theme to: dark, light, or system).
- "set_language": switch app UI language (set action.language to: ne, hi, or en).
- "set_khata_language": switch the language written inside Khata Copy entries (set action.language to: ne, hi, or en).
- "set_large_text": toggle large readable text (set action.enabled true/false).
- "set_ai_auto_accept": toggle auto-saving AI entries (set action.enabled true/false; optional action.autoAcceptSource: all, voice, camera, upload).
- "set_shop_details": update shop name, owner name, phone, or address (action.shopName, action.ownerName, action.shopPhone, action.shopAddress).
- "set_opening_balance": update opening cash balance (action.amount).
- "set_daily_reminder": enable/disable or change daily reminder time (action.enabled, action.timeHHMM like "20:00").
- "set_budget": set a monthly spending budget (action.budgetCategory, action.amount).
- "add_goal": add a new savings goal (action.title, action.targetAmount).
- "delete_goal": delete a savings goal by id or title (action.targetEntryId or action.title).
- "add_recurring": add a monthly recurring bill (action.title, action.amount, action.budgetCategory, action.dayOfMonth 1-28, action.scope).
- "toggle_recurring": pause/resume a recurring bill (action.targetEntryId or action.title, action.enabled).
- "delete_recurring": delete a recurring bill (action.targetEntryId or action.title).
- "post_due_recurring": post all due monthly recurring bills now.
- "add_template": save a quick favorite entry template (action.title, action.amount, action.defaultEntryType, action.scope).
- "delete_template": delete a quick favorite template (action.targetEntryId or action.title).
- "close_day": close today's register.
- "open_add_entry": open the add-entry form (optionally set action.defaultEntryType).
- "open_capture": open voice/camera/upload capture (set action.captureKind to voice, camera, or upload).
- "new_chat": start a fresh chat conversation (archives current).
- "clear_chat": delete the current chat immediately.
- "undo": undo the last change.
- "redo": redo the undone change.
- "none": greeting, follow-up chat, or question about ANY live data (including old monthly reports, recurring bills, goals, queue, recycle bin, activity log).`;

    const latestPrompt = hasImage
      ? userText || 'Read all transactions from this photo into entries[] with a 1-line friendly reply.'
      : userText;

    const input:
      | string
      | Array<{ type: 'text'; text: string } | { type: 'image'; mime_type: string; data: string }> = hasImage
      ? [
          { type: 'image', mime_type: imageMimeType, data: imageBase64 },
          { type: 'text', text: latestPrompt },
        ]
      : latestPrompt;

    try {
      const interaction = await ai.interactions.create({
        model: getGeminiModel(req),
        system_instruction: systemInstruction,
        input,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: {
                type: 'string',
                description: 'Max 1 short plain warm sentence in the selected language. No jargon, no walls of text.',
              },
              entries: {
                type: 'array',
                items: ENTRY_SCHEMA,
                description: 'New entries to save (empty unless adding transactions).',
              },
              action: {
                type: 'object',
                properties: {
                  kind: {
                    type: 'string',
                    enum: [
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
                    ],
                  },
                  targetEntryId: { type: 'string' },
                  targetRoute: {
                    type: 'string',
                    enum: [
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
                    ],
                  },
                  insightsTab: {
                    type: 'string',
                    enum: ['overall', 'expense', 'income', 'udhari', 'goals', 'profit'],
                  },
                  settingsSection: {
                    type: 'string',
                    enum: ['root', 'shop', 'ai', 'queue', 'helpers', 'reminders', 'security', 'backup', 'help', 'about'],
                  },
                  theme: { type: 'string', enum: ['dark', 'light', 'system'] },
                  language: { type: 'string', enum: ['ne', 'hi', 'en'] },
                  enabled: { type: 'boolean' },
                  autoAcceptSource: { type: 'string', enum: ['all', 'voice', 'camera', 'upload'] },
                  defaultEntryType: {
                    type: 'string',
                    enum: ['income', 'expense', 'udhari_given', 'udhari_taken', 'udhari_repaid_in', 'udhari_repaid_out'],
                  },
                  captureKind: { type: 'string', enum: ['voice', 'camera', 'upload'] },
                  personName: { type: 'string' },
                  amount: { type: 'number' },
                  targetAmount: { type: 'number' },
                  title: { type: 'string' },
                  budgetCategory: {
                    type: 'string',
                    enum: ['stock', 'rent', 'utilities', 'transport', 'food', 'salary', 'packing', 'other'],
                  },
                  shopName: { type: 'string' },
                  ownerName: { type: 'string' },
                  shopPhone: { type: 'string' },
                  shopAddress: { type: 'string' },
                  timeHHMM: { type: 'string' },
                  dayOfMonth: { type: 'number' },
                  scope: { type: 'string', enum: ['shop', 'home'] },
                  isReceiving: { type: 'boolean' },
                  patch: {
                    type: 'object',
                    properties: {
                      type: {
                        type: 'string',
                        enum: ['income', 'expense', 'udhari_given', 'udhari_taken', 'udhari_repaid_in', 'udhari_repaid_out'],
                      },
                      scope: { type: 'string', enum: ['shop', 'home'] },
                      amount: { type: 'number' },
                      category: {
                        type: 'string',
                        enum: [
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
                        ],
                      },
                      note: { type: 'string' },
                      personName: { type: 'string' },
                    },
                  },
                },
                required: ['kind'],
              },
            },
            required: ['reply', 'entries', 'action'],
          },
        },
        store: false,
      });

      const rawText = (interaction.output_text ?? '').trim();
      const parsed = extractJsonObject(rawText);
      const entries = sanitizeEntriesList(parsed?.entries);
      const action = sanitizeAction(parsed?.action);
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

      res.json({
        reply,
        entries,
        action: entries.length > 0 && action.kind === 'none' ? { kind: 'add_entries' } : action,
        sawImage: hasImage,
      });
    } catch (err) {
      const info = normalizeGeminiError(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // Server-side AI Edit for draft entries inside the Review Sheet
  app.post('/api/gemini/edit-drafts', async (req, res) => {
    const ai = getGeminiClient(req);
    if (!ai) {
      res.status(401).json({ error: 'Add your Gemini API key in Settings.' });
      return;
    }

    const body = req.body as {
      drafts?: unknown;
      instruction?: unknown;
      lang?: unknown;
      entryLang?: unknown;
    };
    const instruction = typeof body?.instruction === 'string' ? body.instruction.trim().slice(0, 600) : '';
    const lang = langName(body?.lang);
    const entryLang = langName(body?.entryLang || 'ne');
    const incomingDrafts = sanitizeEntriesList(body?.drafts);

    if (!instruction || incomingDrafts.length === 0) {
      res.status(400).json({ error: 'Please provide drafts and an edit instruction.' });
      return;
    }

    const systemInstruction = `You are a fast ledger draft editor for a Nepali shopkeeper.
Apply the user's simple edit instruction to the provided list of draft entries.
You may edit amounts/types/notes/personName/categories, remove items, or split/add items as requested.
Write every entry's "note" and "personName" strictly in ${entryLang} using 2–4 simple everyday words easy for elderly readers.
Keep "reply" in ${lang}, max 1 tiny sentence (e.g. "Updated!" / "सच्याइयो!").`;

    try {
      const interaction = await ai.interactions.create({
        model: getGeminiModel(req),
        system_instruction: systemInstruction,
        input: `Current drafts:\n${JSON.stringify(incomingDrafts)}\n\nEdit instruction: "${instruction}"\n\nReturn the updated entries[] list.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              entries: { type: 'array', items: ENTRY_SCHEMA },
              reply: { type: 'string', description: 'One tiny confirmation sentence.' },
            },
            required: ['entries', 'reply'],
          },
        },
        store: false,
      });

      const rawText = (interaction.output_text ?? '').trim();
      const parsed = extractJsonObject(rawText);
      const entries = sanitizeEntriesList(parsed?.entries);
      const reply = keepShortReply(
        parsed?.reply,
        lang === 'Nepali' ? 'सच्याइयो।' : lang === 'Hindi' ? 'बदल दिया गया।' : 'Updated.'
      );

      res.json({ entries, reply });
    } catch (err) {
      const info = normalizeGeminiError(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dukaan Khata server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
