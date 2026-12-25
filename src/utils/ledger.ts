import type {
  AppNotification,
  AppStateData,
  BookScope,
  CategoryId,
  EntryType,
  ExpenseCategory,
  Language,
  LedgerEntry,
  MonthlyReportRecord,
  PaymentMode,
  QueueItem,
} from '../types';
import { EXPENSE_CATEGORIES } from '../types';
import { neutralizeCsvCell } from './security';
import {
  bsKey,
  formatBsMonthYear,
  formatNumber,
  formatPercent,
  formatRupees,
  fromDevanagariDigits,
  getAccountingAdDate,
  getRecentBsMonths,
  getTodayBS,
  shiftBsMonth,
} from './bsCalendar';

// Returns signed cash effect of an entry.
// Rule 4.3: Udhari given/taken does NOT count in balance until it is repaid.
export function getCashEffect(entry: Pick<LedgerEntry, 'type' | 'amount'>): number {
  switch (entry.type) {
    case 'income':
    case 'udhari_repaid_in':
      return entry.amount;
    case 'expense':
    case 'udhari_repaid_out':
      return -entry.amount;
    case 'udhari_given':
    case 'udhari_taken':
      return 0;
  }
}

export function isCashIncome(entry: Pick<LedgerEntry, 'type'>): boolean {
  return entry.type === 'income' || entry.type === 'udhari_repaid_in';
}

export function isCashExpense(entry: Pick<LedgerEntry, 'type'>): boolean {
  return entry.type === 'expense' || entry.type === 'udhari_repaid_out';
}

export function isUdhariType(type: EntryType): boolean {
  return (
    type === 'udhari_given' ||
    type === 'udhari_taken' ||
    type === 'udhari_repaid_in' ||
    type === 'udhari_repaid_out'
  );
}

// Strict integer rupee validation (paisa is off)
export function validateRupeeAmount(raw: string | number): { valid: boolean; amount: number } {
  const trimmed = fromDevanagariDigits(String(raw)).trim();
  if (!trimmed || trimmed.startsWith('-')) return { valid: false, amount: 0 };
  const normalized = trimmed.replace(/[^\d.]/g, '');
  if (!normalized) return { valid: false, amount: 0 };
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) return { valid: false, amount: 0 };
  const whole = Math.round(parsed);
  if (whole < 1 || whole > 100000000) return { valid: false, amount: 0 };
  return { valid: true, amount: whole };
}

export function sanitizeEntry(input: Omit<LedgerEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: number }): LedgerEntry {
  const { valid, amount } = validateRupeeAmount(input.amount);
  if (!valid) {
    throw new Error('INVALID_AMOUNT');
  }
  const costValid = input.costPrice !== undefined && input.costPrice >= 0 ? Math.round(input.costPrice) : undefined;
  const now = Date.now();
  return {
    ...input,
    id: input.id || `e_${now}_${Math.random().toString(36).slice(2, 7)}`,
    amount,
    costPrice: costValid,
    note: (input.note || '').trim(),
    personName: input.personName ? input.personName.trim() : undefined,
    createdAt: input.createdAt || now,
    updatedAt: now,
  };
}

export function getMonthTotals(entries: LedgerEntry[], year: number, month: number, scope: BookScope) {
  let income = 0;
  let expense = 0;
  let udhariGiven = 0;
  let udhariTaken = 0;
  let profit = 0;
  let costedSales = 0;
  let count = 0;

  for (const e of entries) {
    if (e.scope !== scope || e.bsYear !== year || e.bsMonth !== month) continue;
    count += 1;
    if (isCashIncome(e)) {
      income += e.amount;
      if (e.type === 'income' && typeof e.costPrice === 'number' && e.costPrice >= 0) {
        const qty = e.quantity && e.quantity > 0 ? e.quantity : 1;
        profit += e.amount - e.costPrice * qty;
        costedSales += e.amount;
      }
    } else if (isCashExpense(e)) {
      expense += e.amount;
    } else if (e.type === 'udhari_given') {
      udhariGiven += e.amount;
    } else if (e.type === 'udhari_taken') {
      udhariTaken += e.amount;
    }
  }

  return {
    income,
    expense,
    net: income - expense,
    udhariGiven,
    udhariTaken,
    profit,
    marginPct: costedSales > 0 ? Math.round((profit / costedSales) * 100) : 0,
    count,
  };
}

export function getTodayTotal(entries: LedgerEntry[], adDate: string, scope: BookScope) {
  let income = 0;
  let expense = 0;
  let count = 0;
  for (const e of entries) {
    if (e.scope !== scope || e.adDate !== adDate) continue;
    count += 1;
    if (isCashIncome(e)) income += e.amount;
    if (isCashExpense(e)) expense += e.amount;
  }
  return { income, expense, net: income - expense, count };
}

export function getCashInHand(entries: LedgerEntry[], openingBalance: number): number {
  let balance = Math.round(openingBalance || 0);
  for (const e of entries) {
    if (e.scope !== 'shop') continue;
    // Digital payments (QR / eSewa / Khalti / Bank) live outside the physical cash drawer
    if (e.paymentMode && e.paymentMode !== 'cash') continue;
    balance += getCashEffect(e);
  }
  return balance;
}

export function getDigitalTotals(
  entries: LedgerEntry[],
  scope: BookScope = 'shop'
): { qr: number; wallet: number; bank: number; total: number } {
  let qr = 0;
  let wallet = 0;
  let bank = 0;
  for (const e of entries) {
    if (e.scope !== scope) continue;
    if (!e.paymentMode || e.paymentMode === 'cash') continue;
    const effect = getCashEffect(e);
    if (effect === 0) continue;
    if (e.paymentMode === 'qr') qr += effect;
    else if (e.paymentMode === 'wallet') wallet += effect;
    else if (e.paymentMode === 'bank') bank += effect;
  }
  return { qr, wallet, bank, total: qr + wallet + bank };
}

export function getKnownCustomers(entries: LedgerEntry[]): Array<{ name: string; phone?: string }> {
  const map = new Map<string, { name: string; phone?: string; updatedAt: number }>();
  for (const e of entries) {
    const cleanName = (e.personName || '').trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    const prev = map.get(key);
    const nextPhone = e.personPhone?.trim() || prev?.phone;
    if (!prev || e.updatedAt >= prev.updatedAt) {
      map.set(key, { name: cleanName, phone: nextPhone, updatedAt: e.updatedAt });
    } else if (!prev.phone && nextPhone) {
      map.set(key, { ...prev, phone: nextPhone });
    }
  }
  return [...map.values()]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map(({ name, phone }) => ({ name, phone }));
}

export interface RegisterRow {
  entry: LedgerEntry;
  dr: number; // Cash out / Debit
  cr: number; // Cash in / Credit
  runningBalance: number;
}

export function buildRegisterRows(entries: LedgerEntry[], openingBalance = 0): RegisterRow[] {
  // Oldest first for exact running balance
  const sorted = [...entries].sort((a, b) => {
    if (a.adDate !== b.adDate) return a.adDate.localeCompare(b.adDate);
    return a.createdAt - b.createdAt;
  });

  let bal = Math.round(openingBalance);
  const rows: RegisterRow[] = sorted.map((entry) => {
    const effect = getCashEffect(entry);
    bal += effect;
    return {
      entry,
      dr: isCashExpense(entry) ? entry.amount : entry.type === 'udhari_given' ? entry.amount : 0,
      cr: isCashIncome(entry) ? entry.amount : entry.type === 'udhari_taken' ? entry.amount : 0,
      runningBalance: bal,
    };
  });

  return rows.reverse(); // Newest first for display
}

export interface CategorySlice {
  category: CategoryId;
  amount: number;
  pct: number;
}

export function getCategoryBreakdown(
  entries: LedgerEntry[],
  year: number,
  month: number,
  scope: BookScope,
  kind: 'expense' | 'income'
): CategorySlice[] {
  const map = new Map<CategoryId, number>();
  let total = 0;

  for (const e of entries) {
    if (e.scope !== scope || e.bsYear !== year || e.bsMonth !== month) continue;
    if (kind === 'expense' && isCashExpense(e)) {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
      total += e.amount;
    } else if (kind === 'income' && isCashIncome(e)) {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
      total += e.amount;
    }
  }

  if (total === 0) return [];
  const sorted = [...map.entries()]
    .map(([category, amount]) => ({ category, amount, pct: Math.round((amount / total) * 100) }))
    .sort((a, b) => b.amount - a.amount);

  // Ensure displayed percentages sum to 100 cleanly
  const pctSum = sorted.reduce((acc, s) => acc + s.pct, 0);
  if (sorted.length > 0 && pctSum !== 100) {
    sorted[0].pct += 100 - pctSum;
  }
  return sorted;
}

export function getSixMonthTrend(
  entries: LedgerEntry[],
  year: number,
  month: number,
  scope: BookScope
) {
  const months = getRecentBsMonths(year, month, 6);
  return months.map((m) => {
    const totals = getMonthTotals(entries, m.year, m.month, scope);
    return { ...m, ...totals };
  });
}

export function getDailyIncomeCurve(entries: LedgerEntry[], year: number, month: number, scope: BookScope): { day: number; amount: number }[] {
  const map = new Map<number, number>();
  let minDay = 32;
  let maxDay = 0;
  for (const e of entries) {
    if (e.scope !== scope || e.bsYear !== year || e.bsMonth !== month) continue;
    if (isCashIncome(e)) {
      map.set(e.bsDay, (map.get(e.bsDay) || 0) + e.amount);
      if (e.bsDay < minDay) minDay = e.bsDay;
      if (e.bsDay > maxDay) maxDay = e.bsDay;
    }
  }
  if (maxDay === 0) return [{ day: 1, amount: 0 }, { day: 2, amount: 0 }];
  const points: { day: number; amount: number }[] = [];
  for (let d = minDay; d <= maxDay; d += 1) {
    points.push({ day: d, amount: map.get(d) || 0 });
  }
  if (points.length === 1) {
    points.unshift({ day: Math.max(1, points[0].day - 1), amount: 0 });
  }
  return points;
}

export interface UdhariPersonSummary {
  personName: string;
  phone?: string;
  earliestDueDate?: string;
  given: number; // They owe shop (उधारी दिएको)
  repaidIn: number; // They paid back
  taken: number; // Shop owes them (उधारी लिएको)
  repaidOut: number; // Shop paid back
  netOwedToMe: number; // positive = they owe shop, negative = shop owes them
  lastAdDate: string;
  lastBs: { year: number; month: number; day: number };
  entries: { entry: LedgerEntry; balanceAfter: number }[];
}

export function getUdhariSummaries(entries: LedgerEntry[], unnamedLabel = 'Credit (No Name)'): UdhariPersonSummary[] {
  const byPerson = new Map<string, LedgerEntry[]>();
  for (const e of entries) {
    if (!isUdhariType(e.type)) continue;
    const key = (e.personName || '').trim() || unnamedLabel;
    const list = byPerson.get(key) || [];
    list.push(e);
    byPerson.set(key, list);
  }

  const summaries: UdhariPersonSummary[] = [];
  for (const [personName, list] of byPerson.entries()) {
    const sorted = [...list].sort((a, b) => {
      if (a.adDate !== b.adDate) return a.adDate.localeCompare(b.adDate);
      return a.createdAt - b.createdAt;
    });

    let given = 0;
    let repaidIn = 0;
    let taken = 0;
    let repaidOut = 0;
    let running = 0;
    const ledger: { entry: LedgerEntry; balanceAfter: number }[] = [];

    for (const e of sorted) {
      if (e.type === 'udhari_given') {
        given += e.amount;
        running += e.amount;
      } else if (e.type === 'udhari_repaid_in') {
        repaidIn += e.amount;
        running -= e.amount;
      } else if (e.type === 'udhari_taken') {
        taken += e.amount;
        running -= e.amount;
      } else if (e.type === 'udhari_repaid_out') {
        repaidOut += e.amount;
        running += e.amount;
      }
      ledger.push({ entry: e, balanceAfter: running });
    }

    const latest = sorted[sorted.length - 1];
    let phone: string | undefined;
    let earliestDueDate: string | undefined;
    for (let i = sorted.length - 1; i >= 0; i -= 1) {
      if (!phone && sorted[i].personPhone?.trim()) phone = sorted[i].personPhone!.trim();
    }
    if (running > 0) {
      for (const e of sorted) {
        if (e.type === 'udhari_given' && e.dueDate && (!earliestDueDate || e.dueDate < earliestDueDate)) {
          earliestDueDate = e.dueDate;
        }
      }
    }
    summaries.push({
      personName,
      phone,
      earliestDueDate,
      given,
      repaidIn,
      taken,
      repaidOut,
      netOwedToMe: running,
      lastAdDate: latest.adDate,
      lastBs: { year: latest.bsYear, month: latest.bsMonth, day: latest.bsDay },
      entries: ledger.reverse(),
    });
  }

  return summaries.sort((a, b) => Math.abs(b.netOwedToMe) - Math.abs(a.netOwedToMe));
}

export function getProfitInsights(entries: LedgerEntry[], year: number, month: number, scope: BookScope) {
  let totalProfit = 0;
  let totalRevenue = 0;
  let totalCost = 0;
  const byItem = new Map<string, { revenue: number; cost: number; profit: number; qty: number }>();
  const byDay = new Map<number, number>();
  const byCategory = new Map<CategoryId, number>();

  for (const e of entries) {
    if (e.scope !== scope || e.bsYear !== year || e.bsMonth !== month) continue;
    if (e.type !== 'income' || typeof e.costPrice !== 'number') continue;
    const qty = e.quantity && e.quantity > 0 ? e.quantity : 1;
    const cost = e.costPrice * qty;
    const profit = e.amount - cost;

    totalProfit += profit;
    totalRevenue += e.amount;
    totalCost += cost;

    const itemName = e.note || e.category;
    const prev = byItem.get(itemName) || { revenue: 0, cost: 0, profit: 0, qty: 0 };
    byItem.set(itemName, {
      revenue: prev.revenue + e.amount,
      cost: prev.cost + cost,
      profit: prev.profit + profit,
      qty: prev.qty + qty,
    });

    byDay.set(e.bsDay, (byDay.get(e.bsDay) || 0) + profit);
    byCategory.set(e.category, (byCategory.get(e.category) || 0) + profit);
  }

  const items = [...byItem.entries()]
    .map(([name, val]) => ({
      name,
      ...val,
      marginPct: val.revenue > 0 ? Math.round((val.profit / val.revenue) * 100) : 0,
    }))
    .sort((a, b) => b.profit - a.profit);

  const bestDayEntry = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0];
  const bestCategoryEntry = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0];

  return {
    totalProfit,
    totalRevenue,
    totalCost,
    marginPct: totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0,
    items,
    bestItem: items[0] || null,
    bestDay: bestDayEntry ? { day: bestDayEntry[0], profit: bestDayEntry[1] } : null,
    bestCategory: bestCategoryEntry ? { category: bestCategoryEntry[0], profit: bestCategoryEntry[1] } : null,
  };
}

export function getMonthDeltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return current > 0 ? 100 : null;
  return Math.round(((current - previous) / previous) * 100);
}

export interface ProfitLossSummary {
  status: 'profit' | 'loss' | 'even' | 'none';
  net: number;
  /** Positive for profit, negative for loss, 0 for even, null when no transactions */
  pct: number | null;
}

/** Computes real monthly profit or loss percentage clearly bounded to -100%..+100%. */
export function getProfitLossSummary(income: number, expense: number): ProfitLossSummary {
  const safeIn = Math.max(0, Math.round(income));
  const safeOut = Math.max(0, Math.round(expense));
  const net = safeIn - safeOut;
  if (safeIn === 0 && safeOut === 0) {
    return { status: 'none', net: 0, pct: null };
  }
  if (net === 0) {
    return { status: 'even', net: 0, pct: 0 };
  }
  if (net > 0) {
    return { status: 'profit', net, pct: Math.min(100, Math.round((net / safeIn) * 100)) };
  }
  const base = Math.max(safeOut, safeIn);
  return { status: 'loss', net, pct: -Math.min(100, Math.round((Math.abs(net) / base) * 100)) };
}

// Forecast from real past completed months (up to last 3 full months)
export function calculateForecast(entries: LedgerEntry[], currentYear: number, currentMonth: number, scope: BookScope) {
  const pastMonths: { key: string; income: number; expense: number }[] = [];
  for (let i = 1; i <= 3; i += 1) {
    const pm = shiftBsMonth(currentYear, currentMonth, -i);
    const t = getMonthTotals(entries, pm.year, pm.month, scope);
    if (t.count > 0) {
      pastMonths.push({ key: bsKey(pm.year, pm.month), income: t.income, expense: t.expense });
    }
  }
  if (pastMonths.length < 2) return null;

  const avgIncome = Math.round(pastMonths.reduce((s, m) => s + m.income, 0) / pastMonths.length);
  const avgExpense = Math.round(pastMonths.reduce((s, m) => s + m.expense, 0) / pastMonths.length);
  return {
    monthsUsed: pastMonths.length,
    avgIncome,
    avgExpense,
    avgNet: avgIncome - avgExpense,
    basisMonths: pastMonths.map((m) => m.key).reverse(),
  };
}

// What-if parser: "if I sell 10 suits at 400 next month" or "१० वटा सुट ४०० मा बेचे"
export function parseWhatIfQuery(text: string, baseIncome: number): {
  itemName: string;
  quantity: number;
  unitPrice: number;
  addedAmount: number;
  baseIncome: number;
  newTotal: number;
} | null {
  const normalized = fromDevanagariDigits(text.toLowerCase());
  const isWhatIf =
    /\bif\b|what\s*if|suppose|यदि|मानौं|अगर|बेचेमा|बेच्दा\s*कति|मा\s*बेचे\s*कति|बेचूँ\s*तो/.test(normalized);
  if (!isWhatIf) return null;

  const enMatch = normalized.match(/(?:sell|selling)\s+(\d+)\s+([a-z\u0900-\u097f]+(?:\s+[a-z\u0900-\u097f]+)?)\s+(?:at|for|@)\s+(?:rs\.?|rupees?|रु)?\s*(\d+)/i);
  if (enMatch) {
    const quantity = Number(enMatch[1]);
    const itemName = enMatch[2].trim();
    const unitPrice = Number(enMatch[3]);
    if (quantity > 0 && unitPrice > 0) {
      const addedAmount = quantity * unitPrice;
      return { itemName, quantity, unitPrice, addedAmount, baseIncome, newTotal: baseIncome + addedAmount };
    }
  }

  const nums = normalized.match(/\d+/g);
  if (nums && nums.length >= 2) {
    const quantity = Number(nums[0]);
    const unitPrice = Number(nums[1]);
    if (quantity > 0 && unitPrice > 0) {
      const addedAmount = quantity * unitPrice;
      return { itemName: 'item', quantity, unitPrice, addedAmount, baseIncome, newTotal: baseIncome + addedAmount };
    }
  }

  return null;
}

// Number guard: ensures AI never invents or alters a money amount the user did not state.
export function verifyAmountInUserText(amount: number, userText: string): boolean {
  const normalized = fromDevanagariDigits(userText);
  const matches = normalized.match(/\d+(?:,\d+)*/g) || [];
  const cleanNums = matches.map((m) => Number(m.replace(/,/g, '')));
  return cleanNums.some((n) => n === Math.round(amount));
}

// Local deterministic entry parser for voice / text fallback when AI key is off
export function parseNaturalEntry(text: string): (Partial<LedgerEntry> & { confidence: number; aiFields: string[] }) | null {
  const cleaned = fromDevanagariDigits(text.trim());
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();

  // Extract explicit numbers — prefer rupee-tagged amounts over leading item quantities
  const numMatches = cleaned.match(/\d+(?:,\d+)*/g);
  if (!numMatches || numMatches.length === 0) return null;
  const currencyMatch =
    cleaned.match(/(?:rs\.?|rupees?|npr|रु|रुपैयाँ|रुपये)\s*(\d+(?:,\d+)*)/i) ||
    cleaned.match(/(\d+(?:,\d+)*)\s*(?:rs\.?|rupees?|npr|रु|रुपैयाँ|रुपये|मा|को|माँ|में)(?=$|\s|[,;।])/i);
  const chosenNumRaw = currencyMatch
    ? currencyMatch[1]
    : numMatches.length > 1
    ? numMatches[numMatches.length - 1]
    : numMatches[0];
  const amount = Math.round(Number(chosenNumRaw.replace(/,/g, '')));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const aiFields: string[] = ['amount', 'type', 'category', 'scope'];

  // Determine type
  let type: EntryType = 'income';
  if (/उधारी.*दिए|उधार.*दिया|gave.*credit|credit.*to|udhari.*given|बाँकी/.test(lower)) {
    type = 'udhari_given';
  } else if (/उधारी.*लिए|उधार.*लिया|borrowed|udhari.*taken/.test(lower)) {
    type = 'udhari_taken';
  } else if (/तिर्यो|फिर्ता|repaid|paid back|चुकता/.test(lower)) {
    type = 'udhari_repaid_in';
  } else if (/खर्च|दियो|तिरे|किनें|किने|खरिद|bought|spent|paid|rent|भाडा|बिजुली|पानी|तलब|खाना|गाडी|salary|expense|cost/.test(lower)) {
    type = 'expense';
  } else if (/आयो|पायो|बेचेर|बेचे|बेचें|बेचा|बिक्री|sold|selling|income|earned|sale/.test(lower)) {
    type = 'income';
  }

  // Scope
  const scope: BookScope = /घर|home|house|personal|घरायसी/.test(lower) ? 'home' : 'shop';

  // Category
  let category: CategoryId = type === 'expense' ? 'other' : 'sales';
  if (type === 'expense') {
    if (/सामान|stock|wholesale|थोक|कपडा|सुट|पेन्सिल|कापी|कपी|किताब|pencil|book|copy/.test(lower)) category = 'stock';
    else if (/भाडा|rent|कोठा|घर/.test(lower)) category = 'rent';
    else if (/बिजुली|पानी|electric|water|bill|बिल|बत्ती/.test(lower)) category = 'utilities';
    else if (/गाडी|यातायात|bus|taxi|fuel|पेट्रोल|transport|भाडा/.test(lower)) category = 'transport';
    else if (/खाना|खाजा|चिया|food|tea|lunch|grocery|तरकारी/.test(lower)) category = 'food';
    else if (/तलब|salary|staff|कामदार/.test(lower)) category = 'salary';
    else if (/प्याक|झोला|packing|bag|box|कार्टुन/.test(lower)) category = 'packing';
  } else if (type === 'income') {
    if (/सिलाई|stitch|tailor|दर्जी/.test(lower)) category = 'tailoring';
    else if (/कमिसन|commission/.test(lower)) category = 'commission';
  }

  // Note extraction: strip numbers and common filler
  let note = cleaned
    .replace(/\b(my|income|is|after|selling|expense|spent|paid|rs\.?|rupees?|npr)\b/gi, '')
    .replace(/(रुपैयाँ|रुपये|रुपैया|रु|आयो|पायो|खर्च|भयो|आज|मैले|दियो|मा|बेचेर|बेचें|बेचे|किनें|किने|उधारी|दिएँ)/g, '')
    .replace(/\d+(?:,\d+)*/g, '')
    .replace(/[,;।]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!note) note = category === 'sales' ? 'बिक्री' : 'प्रविष्टि';
  aiFields.push('note');

  // Optional cost price if mentioned
  let costPrice: number | undefined;
  if (numMatches.length >= 2 && /cost|किनेको|परल/.test(lower)) {
    const second = Math.round(Number(numMatches[1].replace(/,/g, '')));
    if (second > 0 && second <= amount) {
      costPrice = second;
      aiFields.push('costPrice');
    }
  }

  return {
    type,
    scope,
    amount,
    costPrice,
    category,
    note: note.slice(0, 80),
    confidence: 0.85,
    aiFields,
  };
}

export function parseMultipleNaturalEntries(
  text: string
): Array<Partial<LedgerEntry> & { confidence: number; aiFields: string[] }> {
  const parts = text
    .split(/[\n;]+|,(?!\d)/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    const single = parseNaturalEntry(text);
    return single ? [single] : [];
  }
  const results: Array<Partial<LedgerEntry> & { confidence: number; aiFields: string[] }> = [];
  for (const part of parts) {
    const parsed = parseNaturalEntry(part);
    if (parsed && parsed.amount) results.push(parsed);
  }
  return results;
}

export function getNextRetryDelayMs(attempts: number): number {
  // Requirement 4.5: backoff 30 sec, 2 min, 10 min, then mark failed
  if (attempts <= 1) return 30_000;
  if (attempts === 2) return 120_000;
  if (attempts === 3) return 600_000;
  return -1;
}

export function computeNextQueueState(item: QueueItem, failed: boolean, error?: string): QueueItem {
  if (!failed) return item;
  const attempts = item.attempts + 1;
  const delay = getNextRetryDelayMs(attempts);
  if (delay < 0) {
    return {
      ...item,
      attempts,
      status: 'failed',
      nextRetryAt: undefined,
      lastError: error || 'Failed after retries',
    };
  }
  return {
    ...item,
    attempts,
    status: 'retrying',
    nextRetryAt: Date.now() + delay,
    lastError: error,
  };
}

export function buildCsvFromEntries(entries: LedgerEntry[]): string {
  const header = [
    'AD_Date',
    'BS_Date',
    'Scope',
    'Type',
    'PaymentMode',
    'Category',
    'Note',
    'Person',
    'Phone',
    'DueDate',
    'Amount_NPR',
    'CostPrice_NPR',
    'Source',
  ];
  const rows = entries.map((e) => [
    e.adDate,
    `${e.bsYear}-${String(e.bsMonth).padStart(2, '0')}-${String(e.bsDay).padStart(2, '0')}`,
    e.scope,
    e.type,
    (e.paymentMode || 'cash') as PaymentMode,
    e.category,
    neutralizeCsvCell(e.note || ''),
    neutralizeCsvCell(e.personName || ''),
    neutralizeCsvCell(e.personPhone || ''),
    e.dueDate || '',
    String(e.amount),
    e.costPrice !== undefined ? String(e.costPrice) : '',
    e.source,
  ]);
  return '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function getAllExpenseCategories(): ExpenseCategory[] {
  return [...EXPENSE_CATEGORIES];
}

// Inline calculator for shopkeepers: allows typing "200+350" or "3*400" or "१००+२००"
export function evaluateAmountExpression(raw: string): { valid: boolean; amount: number; isExpression: boolean } {
  const normalized = fromDevanagariDigits(String(raw)).replace(/,/g, '').replace(/×/g, '*').replace(/÷/g, '/').trim();
  if (!normalized || normalized.startsWith('-')) {
    return { valid: false, amount: 0, isExpression: false };
  }
  const hasOp = /[+\-*/]/.test(normalized);
  if (!hasOp) {
    const single = validateRupeeAmount(normalized);
    return { ...single, isExpression: false };
  }
  // Safe arithmetic tokenizer: digits, decimal, +, -, *, / only
  if (!/^[\d+\-*/.\s]+$/.test(normalized)) {
    return { valid: false, amount: 0, isExpression: true };
  }
  try {
    // Parse strictly + - * / using shunting-yard to avoid eval
    const tokens = normalized.match(/\d+(?:\.\d+)?|[+\-*/]/g);
    if (!tokens || tokens.length === 0) return { valid: false, amount: 0, isExpression: true };
    const values: number[] = [];
    const ops: string[] = [];
    const prec = (op: string) => (op === '*' || op === '/' ? 2 : 1);
    const apply = () => {
      const op = ops.pop();
      const b = values.pop();
      const a = values.pop();
      if (op === undefined || a === undefined || b === undefined) return false;
      if (op === '+') values.push(a + b);
      else if (op === '-') values.push(a - b);
      else if (op === '*') values.push(a * b);
      else if (op === '/') {
        if (b === 0) return false;
        values.push(a / b);
      }
      return true;
    };
    for (const tok of tokens) {
      if (/^[+\-*/]$/.test(tok)) {
        while (ops.length > 0 && prec(ops[ops.length - 1]) >= prec(tok)) {
          if (!apply()) return { valid: false, amount: 0, isExpression: true };
        }
        ops.push(tok);
      } else {
        values.push(Number(tok));
      }
    }
    while (ops.length > 0) {
      if (!apply()) return { valid: false, amount: 0, isExpression: true };
    }
    const result = Math.round(values[0] || 0);
    if (!Number.isFinite(result) || result < 1 || result > 100000000) {
      return { valid: false, amount: 0, isExpression: true };
    }
    return { valid: true, amount: result, isExpression: true };
  } catch {
    return { valid: false, amount: 0, isExpression: true };
  }
}

export function buildSmartNotifications(state: AppStateData, lang: Language): AppNotification[] {
  const dismissed = new Set(state.settings.dismissedNotifIds || []);
  const todayAd = getAccountingAdDate();
  const todayBs = getTodayBS();
  const list: AppNotification[] = [];
  const monthTotals = getMonthTotals(state.entries, todayBs.year, todayBs.month, 'shop');
  const todayTotals = getTodayTotal(state.entries, todayAd, 'shop');
  const monthLabel = formatBsMonthYear(todayBs.year, todayBs.month, lang);

  // 1. Monthly Summary Notification (always helpful & actionable!)
  const monthId = `monthly_${todayBs.year}_${todayBs.month}`;
  if (!dismissed.has(monthId) && state.settings.reminders.monthEndEnabled) {
    list.push({
      id: monthId,
      type: 'month_end',
      title: lang === 'en' ? `${monthLabel} Summary` : lang === 'hi' ? `${monthLabel} मासिक सारांश` : `${monthLabel} को सारांश`,
      body:
        lang === 'en'
          ? `Income ${formatRupees(monthTotals.income, lang)}, Expense ${formatRupees(monthTotals.expense, lang)}, Net ${formatRupees(monthTotals.net, lang)}.`
          : lang === 'hi'
          ? `आय ${formatRupees(monthTotals.income, lang)}, खर्च ${formatRupees(monthTotals.expense, lang)}, शेष ${formatRupees(monthTotals.net, lang)}।`
          : `आय ${formatRupees(monthTotals.income, lang)}, खर्च ${formatRupees(monthTotals.expense, lang)}, बाँकी ${formatRupees(monthTotals.net, lang)}।`,
      targetRoute: { name: 'month_report', bsKey: bsKey(todayBs.year, todayBs.month) },
      createdAt: Date.now() - 600_000,
      read: false,
    });
  }

  // 2. Daily Entry Reminder
  const dailyId = `daily_${todayAd}`;
  if (!dismissed.has(dailyId) && state.settings.reminders.dailyEnabled) {
    const hasToday = todayTotals.count > 0;
    list.push({
      id: dailyId,
      type: 'daily',
      title: lang === 'en' ? 'Daily Khata Reminder' : lang === 'hi' ? 'दैनिक हिसाब याद' : 'दैनिक सम्झना',
      body: hasToday
        ? lang === 'en'
          ? `${formatNumber(todayTotals.count, lang)} entries recorded today. Net: ${formatRupees(todayTotals.net, lang)}.`
          : lang === 'hi'
          ? `आज ${formatNumber(todayTotals.count, lang)} हिसाब दर्ज हुए। कुल: ${formatRupees(todayTotals.net, lang)}।`
          : `आज ${formatNumber(todayTotals.count, lang)} वटा हिसाब लेखिए। जम्मा: ${formatRupees(todayTotals.net, lang)}।`
        : lang === 'en'
        ? 'No entries recorded today yet. Tap to add your first entry.'
        : lang === 'hi'
        ? 'आज अभी तक कोई हिसाब नहीं लिखा गया। एक बार जांच लें।'
        : 'आजको हिसाब लेख्नुभयो? एक पटक जाँच्नुहोस्।',
      targetRoute: { name: 'home' },
      createdAt: Date.now() - 1_800_000,
      read: false,
    });
  }

  // 3. Udhari Repayment Reminder
  const udhariOwedList = getUdhariSummaries(state.entries).filter((u) => u.netOwedToMe > 0);
  const udhariId = `udhari_${todayAd}`;
  if (!dismissed.has(udhariId) && udhariOwedList.length > 0 && state.settings.reminders.udhariEnabled) {
    const sum = udhariOwedList.reduce((acc, u) => acc + u.netOwedToMe, 0);
    list.push({
      id: udhariId,
      type: 'udhari',
      title: lang === 'en' ? 'Credit Due Reminder' : lang === 'hi' ? 'उधारी वसूली याद' : 'उधारी सम्झना',
      body:
        lang === 'en'
          ? `${formatNumber(udhariOwedList.length, lang)} customers owe ${formatRupees(sum, lang)}.`
          : lang === 'hi'
          ? `${formatNumber(udhariOwedList.length, lang)} ग्राहकों से ${formatRupees(sum, lang)} लेना बाकी है।`
          : `${formatNumber(udhariOwedList.length, lang)} जना ग्राहकको ${formatRupees(sum, lang)} उधारी बाँकी छ।`,
      targetRoute: { name: 'udhari' },
      createdAt: Date.now() - 3_600_000,
      read: false,
    });
  }

  // 4. Budget Warning Notification
  for (const b of state.budgets) {
    const spent = state.entries
      .filter((e) => e.scope === 'shop' && e.bsYear === todayBs.year && e.bsMonth === todayBs.month && e.category === b.category && isCashExpense(e))
      .reduce((acc, e) => acc + e.amount, 0);
    if (b.limit > 0 && spent >= b.limit * 0.8) {
      const pct = Math.round((spent / b.limit) * 100);
      const bId = `budget_${b.category}_${todayBs.year}_${todayBs.month}`;
      if (!dismissed.has(bId)) {
        list.push({
          id: bId,
          type: 'budget',
          title: lang === 'en' ? 'Budget Alert' : lang === 'hi' ? 'बजट चेतावनी' : 'बजेट सूचना',
          body:
            lang === 'en'
              ? `${formatPercent(pct, lang)} of your ${b.category} budget is used (${formatRupees(spent, lang)}).`
              : lang === 'hi'
              ? `इस श्रेणी का ${formatPercent(pct, lang)} बजट उपयोग हो गया (${formatRupees(spent, lang)})।`
              : `यो वर्गको बजेट ${formatPercent(pct, lang)} खर्च भयो (${formatRupees(spent, lang)})।`,
          targetRoute: { name: 'insights', tab: 'expense' },
          createdAt: Date.now() - 5_400_000,
          read: false,
        });
      }
    }
  }

  // 5. Offline Queue Pending Alert
  const pendingQ = state.queue.filter((q) => q.status === 'waiting' || q.status === 'retrying' || q.status === 'failed');
  if (pendingQ.length > 0 && !dismissed.has('queue_pending')) {
    list.push({
      id: 'queue_pending',
      type: 'queue',
      title: lang === 'en' ? 'Offline Queue Waiting' : lang === 'hi' ? 'कतार में बाकी हिसाब' : 'पठाउन बाँकी हिसाब',
      body:
        lang === 'en'
          ? `${formatNumber(pendingQ.length, lang)} captured item(s) ready to review and save.`
          : lang === 'hi'
          ? `${formatNumber(pendingQ.length, lang)} हिसाब समीक्षा के लिए तैयार हैं।`
          : `${formatNumber(pendingQ.length, lang)} वटा हिसाब जाँचेर सेभ गर्न बाँकी छन्।`,
      targetRoute: { name: 'queue' },
      createdAt: Date.now() - 120_000,
      read: false,
    });
  }

  // 6. 30-Day Report Ready Notification
  const repId = `report30_${todayBs.year}_${todayBs.month}`;
  if (!dismissed.has(repId)) {
    list.push({
      id: repId,
      type: 'report_30',
      title: lang === 'en' ? '30-Day Report Ready' : lang === 'hi' ? '३० दिन की रिपोर्ट तैयार' : '३० दिने रिपोर्ट तयार छ',
      body:
        lang === 'en'
          ? 'Open your rolling 30-day profit, expense, and credit snapshot.'
          : lang === 'hi'
          ? 'पिछले ३० दिनों के लाभ, खर्च और उधारी का पूरा विवरण देखें।'
          : 'पछिल्ला ३० दिनको आय, खर्च, उधारी र नाफाको रिपोर्ट हेर्नुहोस्।',
      targetRoute: { name: 'report_30' },
      createdAt: Date.now() - 7_200_000,
      read: false,
    });
  }

  // 7. Backup Reminder Notification
  const lastBackup = state.settings.reminders.lastBackupAt || 0;
  const daysSinceBackup = lastBackup ? (Date.now() - lastBackup) / 86400000 : 99;
  const backupId = `backup_${todayAd}`;
  if (!dismissed.has(backupId) && state.settings.reminders.backupReminderEnabled && daysSinceBackup >= state.settings.reminders.backupIntervalDays) {
    list.push({
      id: backupId,
      type: 'backup',
      title: lang === 'en' ? 'Weekly Backup Reminder' : lang === 'hi' ? 'साप्ताहिक बैकअप याद' : 'साप्ताहिक जगेडा सम्झना',
      body:
        lang === 'en'
          ? 'Download a backup file so your ledger is always safe.'
          : lang === 'hi'
          ? 'अपना खाता सुरक्षित रखने के लिए बैकअप फाइल सेव करें।'
          : 'हिसाब सुरक्षित राख्न जगेडा फाइल डाउनलोड गर्नुहोस्।',
      targetRoute: { name: 'settings', section: 'backup' },
      createdAt: Date.now() - 9_000_000,
      read: false,
    });
  }

  return list;
}

export interface KhataPageRow {
  entry: LedgerEntry;
  dr: number; // Out / Credit given
  cr: number; // In / Repaid in
  balanceAfter: number;
}

export interface KhataPage {
  pageNumber: number;
  openingBalance: number;
  rows: KhataPageRow[];
  totalDr: number;
  totalCr: number;
  closingBalance: number;
}

// Chronologically paginates ledger entries into paper accounting copy pages with carried-forward balances
export function buildKhataPages(
  entries: LedgerEntry[],
  openingBalance: number,
  pageSize = 8
): KhataPage[] {
  const sorted = [...entries].sort((a, b) => {
    if (a.adDate !== b.adDate) return a.adDate.localeCompare(b.adDate);
    return a.createdAt - b.createdAt;
  });

  const rows: KhataPageRow[] = [];
  let running = Math.round(openingBalance);
  for (const entry of sorted) {
    const isOut = entry.type === 'expense' || entry.type === 'udhari_repaid_out';
    const isIn = entry.type === 'income' || entry.type === 'udhari_repaid_in';
    const dr = isOut || entry.type === 'udhari_given' ? entry.amount : 0;
    const cr = isIn || entry.type === 'udhari_taken' ? entry.amount : 0;
    if (entry.scope === 'shop') {
      running += getCashEffect(entry);
    }
    rows.push({ entry, dr, cr, balanceAfter: running });
  }

  if (rows.length === 0) {
    return [
      {
        pageNumber: 1,
        openingBalance: Math.round(openingBalance),
        rows: [],
        totalDr: 0,
        totalCr: 0,
        closingBalance: Math.round(openingBalance),
      },
    ];
  }

  const pages: KhataPage[] = [];
  let pageOpening = Math.round(openingBalance);
  for (let i = 0; i < rows.length; i += pageSize) {
    const slice = rows.slice(i, i + pageSize);
    const totalDr = slice.reduce((acc, r) => acc + r.dr, 0);
    const totalCr = slice.reduce((acc, r) => acc + r.cr, 0);
    const closingBalance = slice[slice.length - 1].balanceAfter;
    pages.push({
      pageNumber: pages.length + 1,
      openingBalance: pageOpening,
      rows: slice,
      totalDr,
      totalCr,
      closingBalance,
    });
    pageOpening = closingBalance;
  }
  return pages;
}

export const NPR_DENOMINATIONS = [1000, 500, 100, 50, 20, 10, 5] as const;

export function computeCashTally(
  counts: Partial<Record<number, number>>,
  coinsExtra: number,
  ledgerCash: number
): { counted: number; diff: number; status: 'exact' | 'short' | 'over' } {
  const notesSum = NPR_DENOMINATIONS.reduce(
    (sum, denom) => sum + denom * Math.max(0, Math.round(counts[denom] || 0)),
    0
  );
  const counted = notesSum + Math.max(0, Math.round(coinsExtra || 0));
  const diff = counted - Math.round(ledgerCash);
  const status = diff === 0 ? 'exact' : diff < 0 ? 'short' : 'over';
  return { counted, diff, status };
}

// Plain, warm everyday sentence for paper register copy so anyone can read an entry at a glance
export function formatSimpleRegisterLine(
  entry: Pick<LedgerEntry, 'type' | 'amount' | 'note' | 'personName' | 'category'>,
  lang: Language,
  displayNote: string,
  displayPerson?: string
): string {
  const amt = formatRupees(entry.amount, lang);
  const who = (displayPerson || '').trim();
  const what = (displayNote || '').trim();

  if (lang === 'ne') {
    if (entry.type === 'udhari_given') {
      return who ? `${who} लाई ${amt} उधारी दिएको` : `${what || 'उधारी'} — ${amt} दिएको`;
    }
    if (entry.type === 'udhari_taken') {
      return who ? `${who} बाट ${amt} उधारी लिएको` : `${what || 'उधारी'} — ${amt} लिएको`;
    }
    if (entry.type === 'udhari_repaid_in') {
      return who ? `${who} ले ${amt} तिर्नुभयो` : `${what || 'उधारी'} — ${amt} फिर्ता आयो`;
    }
    if (entry.type === 'udhari_repaid_out') {
      return who ? `${who} लाई ${amt} तिरेको` : `${what || 'उधारी'} — ${amt} तिरेको`;
    }
    if (entry.type === 'expense') {
      return who ? `${who} लाई ${amt} दिएको` : `${what || 'खर्च'} मा ${amt} गएको`;
    }
    return who ? `${who} बाट ${amt} आयो` : `${what || 'बिक्री'} बाट ${amt} आयो`;
  }

  if (lang === 'hi') {
    if (entry.type === 'udhari_given') {
      return who ? `${who} को ${amt} उधार दिया` : `${what || 'उधार'} — ${amt} दिया`;
    }
    if (entry.type === 'udhari_taken') {
      return who ? `${who} से ${amt} उधार लिया` : `${what || 'उधार'} — ${amt} लिया`;
    }
    if (entry.type === 'udhari_repaid_in') {
      return who ? `${who} ने ${amt} लौटाया` : `${what || 'उधार'} — ${amt} वापस आया`;
    }
    if (entry.type === 'udhari_repaid_out') {
      return who ? `${who} को ${amt} चुकाया` : `${what || 'उधार'} — ${amt} चुकाया`;
    }
    if (entry.type === 'expense') {
      return who ? `${who} को ${amt} दिया` : `${what || 'खर्च'} पर ${amt} गया`;
    }
    return who ? `${who} से ${amt} आया` : `${what || 'बिक्री'} से ${amt} आया`;
  }

  // English
  if (entry.type === 'udhari_given') {
    return who ? `Gave ${amt} on credit to ${who}` : `Gave ${amt} on credit (${what || 'credit'})`;
  }
  if (entry.type === 'udhari_taken') {
    return who ? `Took ${amt} on credit from ${who}` : `Took ${amt} on credit (${what || 'credit'})`;
  }
  if (entry.type === 'udhari_repaid_in') {
    return who ? `${who} paid back ${amt}` : `Received ${amt} credit payback`;
  }
  if (entry.type === 'udhari_repaid_out') {
    return who ? `Paid back ${amt} to ${who}` : `Paid back ${amt} credit`;
  }
  if (entry.type === 'expense') {
    return who ? `Gave ${amt} to ${who}` : `Paid ${amt} for ${what || 'expense'}`;
  }
  return who ? `Received ${amt} from ${who}` : `Got ${amt} — ${what || 'sale'}`;
}

export interface DailyBarPoint {
  day: number;
  amount: number;
  isToday: boolean;
}

/** Daily bar chart data for the Insights Overall hero card (up to 14 visible bars ending at today or month-end). */
export function getDailyBars(
  entries: LedgerEntry[],
  year: number,
  month: number,
  scope: BookScope,
  kind: 'expense' | 'income',
  todayBs: { year: number; month: number; day: number } = getTodayBS(),
  maxBars = 14
): { bars: DailyBarPoint[]; total: number; avgPerDay: number; startDay: number; endDay: number } {
  const dayTotals = new Map<number, number>();
  let highestEntryDay = 1;
  let monthTotal = 0;

  for (const e of entries) {
    if (e.scope !== scope || e.bsYear !== year || e.bsMonth !== month) continue;
    const match = kind === 'expense' ? isCashExpense(e) : isCashIncome(e);
    if (!match) continue;
    dayTotals.set(e.bsDay, (dayTotals.get(e.bsDay) || 0) + e.amount);
    if (e.bsDay > highestEntryDay) highestEntryDay = e.bsDay;
    monthTotal += e.amount;
  }

  const isCurrentMonth = year === todayBs.year && month === todayBs.month;
  const endDay = isCurrentMonth ? Math.max(1, todayBs.day) : Math.max(1, highestEntryDay);
  const startDay = Math.max(1, endDay - maxBars + 1);

  const bars: DailyBarPoint[] = [];
  for (let d = startDay; d <= endDay; d += 1) {
    bars.push({
      day: d,
      amount: dayTotals.get(d) || 0,
      isToday: isCurrentMonth && d === todayBs.day,
    });
  }

  const elapsedDays = Math.max(1, endDay);
  const avgPerDay = Math.round(monthTotal / elapsedDays);

  return { bars, total: monthTotal, avgPerDay, startDay, endDay };
}

/** Count of entries per category in a given BS month and scope (used in Top Categories list). */
export function getCategoryEntryCounts(
  entries: LedgerEntry[],
  year: number,
  month: number,
  scope: BookScope,
  kind: 'expense' | 'income'
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const e of entries) {
    if (e.scope !== scope || e.bsYear !== year || e.bsMonth !== month) continue;
    const match = kind === 'expense' ? isCashExpense(e) : isCashIncome(e);
    if (!match) continue;
    counts[e.category] = (counts[e.category] || 0) + 1;
  }
  return counts;
}

/** Sorted newest-first BS months present in entries or saved reports (always includes current month). */
export function getAvailableBsMonths(
  entries: LedgerEntry[],
  todayBs: { year: number; month: number } = getTodayBS(),
  reportKeys: string[] = []
): Array<{ year: number; month: number; key: string }> {
  const map = new Map<string, { year: number; month: number; key: string }>();
  const add = (y: number, m: number) => {
    if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return;
    const k = bsKey(y, m);
    if (!map.has(k)) map.set(k, { year: y, month: m, key: k });
  };
  add(todayBs.year, todayBs.month);
  for (const e of entries) add(e.bsYear, e.bsMonth);
  for (const rk of reportKeys) {
    const parts = rk.split('-');
    if (parts.length === 2) add(Number(parts[0]), Number(parts[1]));
  }
  return Array.from(map.values()).sort((a, b) => (a.year !== b.year ? b.year - a.year : b.month - a.month));
}

/** Creates an immutable monthly archive snapshot when a BS month completes. */
export function buildMonthReportSnapshot(
  entries: LedgerEntry[],
  year: number,
  month: number
): MonthlyReportRecord {
  const shop = getMonthTotals(entries, year, month, 'shop');
  const home = getMonthTotals(entries, year, month, 'home');
  const monthEntries = entries.filter((e) => e.bsYear === year && e.bsMonth === month);
  const udhari = getUdhariSummaries(
    entries.filter((e) => e.bsYear < year || (e.bsYear === year && e.bsMonth <= month))
  );
  const udhariToGet = udhari.filter((u) => u.netOwedToMe > 0).reduce((acc, u) => acc + u.netOwedToMe, 0);
  const udhariToGive = udhari.filter((u) => u.netOwedToMe < 0).reduce((acc, u) => acc + Math.abs(u.netOwedToMe), 0);

  return {
    bsKey: bsKey(year, month),
    shopIncome: shop.income,
    shopExpense: shop.expense,
    shopNet: shop.net,
    homeIncome: home.income,
    homeExpense: home.expense,
    udhariToGet,
    udhariToGive,
    entryCount: monthEntries.length,
    closedAt: Date.now(),
  };
}



