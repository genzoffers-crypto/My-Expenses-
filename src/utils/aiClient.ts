import type { AIAction, AISettings, AppStateData, DraftEntry } from '../types';
import { buildProviderChain, getProviderPreset } from './aiProviders';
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
      const res = await fetch('/api/gemini/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': settings.apiKey.trim(),
        },
        body: JSON.stringify({ model: (settings.model || preset.defaultModel).trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        return { ok: false, message: data.message || `HTTP ${res.status}` };
      }
      return { ok: true, message: data.message || 'OK' };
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
}

export async function parseCaptureWithAI(params: {
  kind: 'camera' | 'upload' | 'voice';
  dataUrl?: string;
  text?: string;
  lang: 'ne' | 'hi' | 'en';
  entryLang?: 'ne' | 'hi' | 'en';
  contextSummary?: string;
  aiSettings?: AISettings;
  signal?: AbortSignal;
}): Promise<CaptureAIResult> {
  const split = params.dataUrl ? splitDataUrl(params.dataUrl) : null;
  const geminiKey = params.aiSettings?.provider === 'gemini'
    ? params.aiSettings.apiKey.trim()
    : params.aiSettings?.backupEnabled && params.aiSettings?.backupProvider === 'gemini'
    ? (params.aiSettings.backupApiKey || '').trim()
    : '';
  const selectedModel =
    params.kind === 'voice'
      ? params.aiSettings?.audioModel || params.aiSettings?.model || 'gemini-2.5-flash'
      : params.aiSettings?.photoModel || params.aiSettings?.model || 'gemini-2.5-flash';
  if (!geminiKey) {
    return { entries: [], entry: null, reply: '', failed: true };
  }
  try {
    const res = await fetch('/api/gemini/parse-capture', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-gemini-api-key': geminiKey,
      },
      signal: params.signal,
      body: JSON.stringify({
        kind: params.kind,
        model: selectedModel,
        mimeType: split?.mimeType,
        dataBase64: split?.base64,
        text: params.text?.trim() || '',
        lang: params.lang,
        entryLang: params.entryLang || 'ne',
        contextSummary: params.contextSummary || '',
      }),
    });
    if (!res.ok) {
      return { entries: [], entry: null, reply: '', failed: true };
    }
    const data = (await res.json()) as {
      entries?: DraftEntry[];
      entry?: DraftEntry | null;
      reply?: string;
      transcript?: string;
      sawImage?: boolean;
      sawAudio?: boolean;
    };
    const rawList = Array.isArray(data.entries)
      ? data.entries
      : data.entry
      ? [data.entry]
      : [];
    const validEntries = rawList
      .filter((e) => typeof e?.amount === 'number' && e.amount > 0)
      .map((e, idx) => ({ ...e, draftId: `d_${Date.now()}_${idx}` }));
    return {
      entries: validEntries,
      entry: validEntries[0] || null,
      reply: data.reply || '',
      transcript: data.transcript,
      sawImage: Boolean(data.sawImage),
      sawAudio: Boolean(data.sawAudio),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { entries: [], entry: null, reply: '', aborted: true };
    }
    return { entries: [], entry: null, reply: '', failed: true };
  }
}

export async function editDraftsWithAI(params: {
  drafts: DraftEntry[];
  instruction: string;
  lang: 'ne' | 'hi' | 'en';
  entryLang?: 'ne' | 'hi' | 'en';
  aiSettings?: AISettings;
}): Promise<{ ok: boolean; entries: DraftEntry[]; reply: string }> {
  const geminiKey = params.aiSettings?.provider === 'gemini'
    ? params.aiSettings.apiKey.trim()
    : params.aiSettings?.backupEnabled && params.aiSettings?.backupProvider === 'gemini'
    ? (params.aiSettings.backupApiKey || '').trim()
    : '';
  if (!geminiKey) {
    return { ok: false, entries: params.drafts, reply: '' };
  }
  try {
    const res = await fetch('/api/gemini/edit-drafts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-gemini-api-key': geminiKey,
      },
      body: JSON.stringify({
        model: params.aiSettings?.model || 'gemini-2.5-flash',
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
      }),
    });
    if (!res.ok) {
      return { ok: false, entries: params.drafts, reply: '' };
    }
    const data = (await res.json()) as { entries?: DraftEntry[]; reply?: string };
    const receiptId = params.drafts.find((d) => d.receiptId)?.receiptId;
    const next = (Array.isArray(data.entries) ? data.entries : []).map((e, idx) => ({
      ...e,
      draftId: `d_${Date.now()}_${idx}`,
      receiptId: e.receiptId || receiptId,
    }));
    return { ok: true, entries: next, reply: data.reply || '' };
  } catch {
    return { ok: false, entries: params.drafts, reply: '' };
  }
}

export interface KhataAIResult {
  reply: string;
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
  const shop = getMonthTotals(state.entries, todayBs.year, todayBs.month, 'shop');
  const home = getMonthTotals(state.entries, todayBs.year, todayBs.month, 'home');
  const cash = getCashInHand(state.entries, state.settings.openingBalance);
  const udhari = getUdhariSummaries(state.entries).map(
    (u) => `${u.personName}: ${u.netOwedToMe}`
  );
  const expCats = getCategoryBreakdown(
    state.entries,
    todayBs.year,
    todayBs.month,
    'shop',
    'expense'
  ).map((c) => `${c.category}=${c.amount} (${c.pct}%)`);
  const profit = getProfitInsights(state.entries, todayBs.year, todayBs.month, 'shop');
  const recentLines = [...state.entries]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 25)
    .map(
      (e) =>
        `[id=${e.id}] ${e.bsYear}-${e.bsMonth}-${e.bsDay} ${e.scope} ${e.type} Rs.${e.amount} "${e.note}"${
          e.personName ? ` person="${e.personName}"` : ''
        }`
    );
  const reportLines = (state.monthlyReports || [])
    .slice(0, 12)
    .map((r) => `${r.bsKey}: in=${r.shopIncome} out=${r.shopExpense} net=${r.shopNet} (${r.entryCount} entries)`);
  const binLines = (state.recycleBin || [])
    .slice(0, 15)
    .map((b) => `[id=${b.id}] ${b.entry.type} Rs.${b.entry.amount} "${b.entry.note}" (${b.reason || 'manual'})`);
  const queueLines = (state.queue || [])
    .slice(0, 10)
    .map((q) => `[id=${q.id}] ${q.kind} status=${q.status} "${q.label}"`);
  const recLines = (state.recurring || [])
    .map((r) => `[id=${r.id}] "${r.title}" Rs.${r.amount} ${r.category} day=${r.dayOfMonth} active=${r.active}`);
  const goalLines = (state.goals || [])
    .map((g) => `[id=${g.id}] "${g.title}" ${g.saved}/${g.target}`);
  const tplLines = (state.templates || [])
    .map((t) => `[id=${t.id}] "${t.label}" ${t.type} Rs.${t.amount}`);
  const actLines = (state.activityLog || [])
    .slice(0, 8)
    .map((a) => `${a.category}:${a.action} "${a.title}"${a.amount ? ` Rs.${a.amount}` : ''}`);

  return [
    `BS Date: ${todayBs.year}-${todayBs.month}-${todayBs.day} (${formatBsMonthYear(todayBs.year, todayBs.month, 'en')})`,
    `App Settings: theme=${state.settings.theme}, language=${state.settings.language}, khataEntryLanguage=${state.settings.khataEntryLanguage || 'ne'}, largeText=${Boolean(state.settings.largeText)}, pinLock=${state.settings.pinEnabled}, autoAcceptChat=${Boolean(state.settings.ai.autoAccept)}, autoAcceptVoice=${Boolean(state.settings.ai.autoAcceptVoice)}, autoAcceptCamera=${Boolean(state.settings.ai.autoAcceptCamera)}, autoAcceptUpload=${Boolean(state.settings.ai.autoAcceptUpload)}`,
    `AI Config: provider=${state.settings.ai.provider}, model=${state.settings.ai.model}, backup=${Boolean(state.settings.ai.backupEnabled)}`,
    `Shop: name="${state.settings.shopName}", owner="${state.settings.ownerName}", phone="${state.settings.shopPhone}", address="${state.settings.shopAddress}", openingBalance=${state.settings.openingBalance}, dailyReminder=${state.settings.reminders.dailyEnabled ? state.settings.reminders.dailyTime : 'off'}, udhariReminder=${state.settings.reminders.udhariEnabled ? state.settings.reminders.udhariTime : 'off'}`,
    `Totals (${formatBsMonthYear(todayBs.year, todayBs.month, 'en')}): shopIn=${shop.income}, shopOut=${shop.expense}, shopNet=${shop.net}, profit=${profit.totalProfit} (${profit.marginPct}%), homeIn=${home.income}, homeOut=${home.expense}, cashInHand=${cash}, totalEntries=${state.entries.length}`,
    `Top Shop Expenses: ${expCats.join(', ') || 'none'}`,
    `Udhari Balances (positive=owes shop): ${udhari.join(', ') || 'none'}`,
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
  media?: { imageDataUrl?: string; receiptId?: string },
  history?: Array<{ role: 'user' | 'assistant'; text: string }>,
  signal?: AbortSignal
): Promise<KhataAIResult> {
  if (signal?.aborted) {
    return { reply: getStrings(state.settings.language).aiStopped, usedLocal: true, aborted: true };
  }
  const lang = state.settings.language;
  const s = getStrings(lang);
  const todayBs = getTodayBS();
  const lower = userText.toLowerCase().trim();
  const shopTotals = getMonthTotals(state.entries, todayBs.year, todayBs.month, 'shop');
  const hasImage = Boolean(media?.imageDataUrl);
  const imageParts = media?.imageDataUrl ? splitDataUrl(media.imageDataUrl) : null;

  // Instant deterministic local app commands (works even offline!)
  if (!hasImage) {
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
    const whatIf = parseWhatIfQuery(userText, shopTotals.income);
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
      const forecast = calculateForecast(state.entries, todayBs.year, todayBs.month, 'shop');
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
        const p = getProfitInsights(state.entries, todayBs.year, todayBs.month, 'shop');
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
          ? `${formatBsMonthYear(todayBs.year, todayBs.month, lang)}: आय ${formatRupees(shopTotals.income, lang)}, खर्च ${formatRupees(shopTotals.expense, lang)}।`
          : lang === 'hi'
          ? `${formatBsMonthYear(todayBs.year, todayBs.month, lang)}: आय ${formatRupees(shopTotals.income, lang)}, खर्च ${formatRupees(shopTotals.expense, lang)}।`
          : `${formatBsMonthYear(todayBs.year, todayBs.month, lang)}: ${formatRupees(shopTotals.income, lang)} in, ${formatRupees(shopTotals.expense, lang)} out.`;
      return { reply, usedLocal: true };
    }
  }

  // Ordered multi-provider AI failover chain: Primary -> Backup AI -> Local offline parser
  if (state.settings.ai.enabled) {
    const chain = buildProviderChain(state.settings.ai);
    const contextSummary = buildContextSummary(state);
    const recentHistory = (history || state.aiMessages)
      .slice(-12)
      .map((m) => ({ role: m.role, text: m.text }));
    const entryLang = state.settings.khataEntryLanguage || 'ne';

    for (const target of chain) {
      if (signal?.aborted) {
        return { reply: s.aiStopped, usedLocal: true, aborted: true };
      }

      if (target.provider === 'gemini') {
        try {
          const geminiModel = imageParts ? target.photoModel : target.model;
          const res = await fetch('/api/gemini/chat', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-gemini-api-key': target.apiKey,
            },
            signal,
            body: JSON.stringify({
              model: geminiModel,
              userText,
              lang,
              entryLang,
              contextSummary,
              history: recentHistory,
              imageMimeType: imageParts?.mimeType,
              imageBase64: imageParts?.base64,
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              reply?: string;
              entries?: DraftEntry[];
              action?: AIAction;
            };
            const entries = (Array.isArray(data.entries) ? data.entries : [])
              .filter((e) => typeof e?.amount === 'number' && e.amount > 0)
              .map((e, idx) => ({
                ...e,
                draftId: `d_${Date.now()}_${idx}`,
                receiptId: e.receiptId || media?.receiptId,
              }));
            return {
              reply: data.reply || (entries.length > 0 ? s.foundEntries.replace('{n}', String(entries.length)) : 'OK'),
              usedLocal: false,
              usedProvider: target.label,
              usedBackup: target.isBackup,
              pendingEntries: entries.length > 0 ? entries : undefined,
              pendingEntry: entries.length === 1 ? entries[0] : undefined,
              action: data.action,
            };
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return { reply: s.aiStopped, usedLocal: true, aborted: true };
          }
          // Try next provider in failover chain
        }
      } else {
        try {
          const sysPrompt = [
            `You are a concise shop ledger assistant with FULL app control inside Dukaan Khata. Reply in ${lang === 'hi' ? 'Hindi' : lang === 'en' ? 'English' : 'Nepali'} with 1 short plain sentence (max 15 words).`,
            `Write entry notes and personName in ${entryLang === 'hi' ? 'Hindi' : entryLang === 'en' ? 'English' : 'Nepali'} (2-4 plain words).`,
            `Return STRICT JSON only: {"reply":"...","entries":[{"amount":number,"type":"income|expense|udhari_given|udhari_taken|udhari_repaid_in|udhari_repaid_out","scope":"shop|home","category":"sales|stock|rent|utilities|transport|food|salary|packing|other|tailoring|commission|other_in","note":"...","personName":"","confidence":0.9}],"action":{"kind":"none|add_entries|edit_entry|delete_entry|restore_entry|empty_recycle_bin|record_repayment|navigate|set_theme|set_language|set_khata_language|set_large_text|set_ai_auto_accept|set_shop_details|set_opening_balance|set_daily_reminder|set_budget|add_goal|delete_goal|add_recurring|toggle_recurring|delete_recurring|post_due_recurring|add_template|delete_template|close_day|open_add_entry|open_capture|new_chat|clear_chat|undo|redo"}}`,
            `Live state:\n${contextSummary}`,
          ].join('\n');

          const messages: Array<{ role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }> = [
            { role: 'system', content: sysPrompt },
            ...recentHistory.slice(-8).map((m) => ({ role: m.role, content: m.text })),
          ];
          if (hasImage && media?.imageDataUrl) {
            messages.push({
              role: 'user',
              content: [
                { type: 'text', text: userText || 'Read this bill photo and extract entries.' },
                { type: 'image_url', image_url: { url: media.imageDataUrl } },
              ],
            });
          } else {
            messages.push({ role: 'user', content: userText });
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
              max_tokens: 500,
            }),
          });
          if (res.ok) {
            const payload = (await res.json()) as {
              choices?: Array<{ message?: { content?: string } }>;
            };
            const raw = payload?.choices?.[0]?.message?.content?.trim() || '';
            const jsonMatch = raw.match(/\{[\s\S]*\}/);
            let parsed: { reply?: string; entries?: DraftEntry[]; action?: AIAction } = {};
            if (jsonMatch) {
              try {
                parsed = JSON.parse(jsonMatch[0]);
              } catch {
                parsed = { reply: raw.slice(0, 140) };
              }
            } else {
              parsed = { reply: raw.slice(0, 140) };
            }
            const entries = (Array.isArray(parsed.entries) ? parsed.entries : [])
              .filter((e) => typeof e?.amount === 'number' && e.amount > 0)
              .map((e, idx) => ({
                ...e,
                draftId: `d_${Date.now()}_${idx}`,
                receiptId: e.receiptId || media?.receiptId,
              }));
            return {
              reply: parsed.reply || (entries.length > 0 ? s.foundEntries.replace('{n}', String(entries.length)) : 'OK'),
              usedLocal: false,
              usedProvider: target.label,
              usedBackup: target.isBackup,
              pendingEntries: entries.length > 0 ? entries : undefined,
              pendingEntry: entries.length === 1 ? entries[0] : undefined,
              action: parsed.action,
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
      draftId: `d_${Date.now()}_${idx}`,
      receiptId: media?.receiptId,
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
    reply: hasImage
      ? s.aiReadFailed
      : lang === 'ne'
      ? 'रकमसहित लेख्नुहोस्, वा बिल फोटो पठाउनुहोस्।'
      : lang === 'hi'
      ? 'रकम लिखें, या बिल की फोटो भेजें।'
      : 'Type an entry with an amount, or attach a bill photo.',
    usedLocal: true,
  };
}
