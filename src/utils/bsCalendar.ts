import type { Language } from '../types';

export interface BSDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..32
}

// Official Bikram Sambat month lengths (Baisakh..Chaitra)
// Verified for 2080-2085 BS; anchor: 2082-01-01 BS === 2025-04-14 AD
// Verified: 2083-01-01 BS === 2026-04-14 AD, 2083-09-01 BS === 2026-12-16 AD, 2083-09-04 BS === 2026-12-19 AD
export const BS_MONTH_DAYS: Record<number, number[]> = {
  2079: [31, 31, 32, 31, 31, 30, 30, 29, 30, 29, 30, 30],
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 29, 30],
  2085: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
};

// Anchor point: 2083-01-01 BS = 2026-04-14 AD (UTC day number)
const ANCHOR_BS_YEAR = 2083;
const ANCHOR_AD_UTC = Date.UTC(2026, 3, 14);
const MS_PER_DAY = 86400000;

export const BS_MONTH_NAMES: Record<Language, string[]> = {
  ne: ['वैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज', 'कार्तिक', 'मंसिर', 'पुस', 'माघ', 'फागुन', 'चैत'],
  hi: ['वैशाख', 'जेठ', 'असार', 'सावन', 'भाद्र', 'आश्विन', 'कार्तिक', 'मार्गशीर्ष', 'पौष', 'माघ', 'फाल्गुन', 'चैत्र'],
  en: ['Baisakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'],
};

export const BS_MONTH_SHORT: Record<Language, string[]> = {
  ne: ['वै', 'जे', 'अ', 'सा', 'भ', 'अस', 'का', 'मं', 'पु', 'मा', 'फा', 'चै'],
  hi: ['वै', 'जे', 'अ', 'सा', 'भा', 'आ', 'का', 'मा', 'पौ', 'मा', 'फा', 'चै'],
  en: ['Bai', 'Jes', 'Ash', 'Shr', 'Bha', 'Asw', 'Kar', 'Man', 'Pou', 'Mag', 'Fal', 'Cha'],
};

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export function toDevanagariDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => DEVANAGARI_DIGITS[Number(d)]);
}

export function fromDevanagariDigits(value: string): string {
  return value.replace(/[०-९]/g, (ch) => String(DEVANAGARI_DIGITS.indexOf(ch)));
}

export function formatNumber(n: number, lang: Language): string {
  const rounded = Math.round(n);
  const abs = Math.abs(rounded);
  // South Asian / Nepali grouping: 1,00,000
  const s = String(abs);
  let grouped = s;
  if (s.length > 3) {
    const last3 = s.slice(-3);
    const rest = s.slice(0, -3);
    grouped = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
  }
  const signed = rounded < 0 ? '-' + grouped : grouped;
  return lang === 'en' ? signed : toDevanagariDigits(signed);
}

let activeCurrencyCode = 'NPR';
let activeCurrencySymbol = 'रु';

export function setActiveCurrency(code?: string, symbol?: string): void {
  activeCurrencyCode = (code || 'NPR').trim() || 'NPR';
  activeCurrencySymbol = (symbol || 'रु').trim() || 'रु';
}

export function getActiveCurrencyCode(): string {
  return activeCurrencyCode;
}

export function getActiveCurrencySymbol(): string {
  return activeCurrencySymbol;
}

// Strict default currency rule: "रु १,०००" for NPR — or selected global currency symbol ($, ₹, €, etc.)
export function formatRupees(amount: number, lang: Language, showSign = false): string {
  const rounded = Math.round(amount);
  const absStr = formatNumber(Math.abs(rounded), lang);
  const prefix = activeCurrencySymbol.length <= 2 && /^[रु₹$€£¥]/.test(activeCurrencySymbol)
    ? activeCurrencySymbol === 'रु'
      ? 'रु '
      : activeCurrencySymbol
    : `${activeCurrencySymbol} `;
  if (showSign && rounded > 0) return `+${prefix}${absStr}`;
  if (rounded < 0) return `-${prefix}${absStr}`;
  return `${prefix}${absStr}`;
}

export function formatPercent(value: number, lang: Language): string {
  const clamped = Math.round(value);
  return `${lang === 'en' ? clamped : toDevanagariDigits(clamped)}%`;
}

export function getMonthDays(year: number, month: number): number {
  const arr = BS_MONTH_DAYS[year] || BS_MONTH_DAYS[2083];
  return arr[Math.max(0, Math.min(11, month - 1))];
}

function getYearDays(year: number): number {
  const arr = BS_MONTH_DAYS[year] || BS_MONTH_DAYS[2083];
  return arr.reduce((sum, d) => sum + d, 0);
}

export function adToBs(adDateStr: string): BSDate {
  const [y, m, d] = adDateStr.split('-').map(Number);
  const targetUtc = Date.UTC(y, (m || 1) - 1, d || 1);
  let diffDays = Math.round((targetUtc - ANCHOR_AD_UTC) / MS_PER_DAY);

  let bsYear = ANCHOR_BS_YEAR;
  if (diffDays >= 0) {
    while (diffDays >= getYearDays(bsYear)) {
      diffDays -= getYearDays(bsYear);
      bsYear += 1;
    }
  } else {
    while (diffDays < 0) {
      bsYear -= 1;
      diffDays += getYearDays(bsYear);
    }
  }

  let bsMonth = 1;
  while (bsMonth <= 12) {
    const dim = getMonthDays(bsYear, bsMonth);
    if (diffDays < dim) break;
    diffDays -= dim;
    bsMonth += 1;
  }

  return { year: bsYear, month: bsMonth, day: diffDays + 1 };
}

export function bsToAd(bs: BSDate): string {
  let diffDays = 0;
  if (bs.year >= ANCHOR_BS_YEAR) {
    for (let y = ANCHOR_BS_YEAR; y < bs.year; y += 1) {
      diffDays += getYearDays(y);
    }
  } else {
    for (let y = bs.year; y < ANCHOR_BS_YEAR; y += 1) {
      diffDays -= getYearDays(y);
    }
  }
  for (let m = 1; m < bs.month; m += 1) {
    diffDays += getMonthDays(bs.year, m);
  }
  diffDays += bs.day - 1;

  const dt = new Date(ANCHOR_AD_UTC + diffDays * MS_PER_DAY);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getAccountingAdDate(now: Date = new Date()): string {
  // Requirement 3: The accounting day starts at 12 (local date roll handled cleanly)
  const local = new Date(now.getTime());
  const y = local.getFullYear();
  const m = String(local.getMonth() + 1).padStart(2, '0');
  const d = String(local.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayBS(now: Date = new Date()): BSDate {
  return adToBs(getAccountingAdDate(now));
}

export function bsKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function parseBsKey(key: string): { year: number; month: number } {
  const [y, m] = key.split('-').map(Number);
  return { year: y || 2083, month: m || 9 };
}

export function shiftBsMonth(year: number, month: number, delta: number): { year: number; month: number } {
  let y = year;
  let m = month + delta;
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  return { year: y, month: m };
}

export function formatBsMonthYear(year: number, month: number, lang: Language): string {
  const monthName = BS_MONTH_NAMES[lang][month - 1] || BS_MONTH_NAMES.ne[0];
  const yr = lang === 'en' ? String(year) : toDevanagariDigits(year);
  return `${monthName} ${yr}`;
}

export function formatBsDate(bs: BSDate, lang: Language): string {
  const monthName = BS_MONTH_NAMES[lang][bs.month - 1] || BS_MONTH_NAMES.ne[0];
  const day = lang === 'en' ? String(bs.day) : toDevanagariDigits(bs.day);
  const yr = lang === 'en' ? String(bs.year) : toDevanagariDigits(bs.year);
  return lang === 'en' ? `${monthName} ${day}, ${yr}` : `${day} ${monthName} ${yr}`;
}

export function formatBsShort(bs: BSDate, lang: Language): string {
  const monthName = BS_MONTH_NAMES[lang][bs.month - 1] || BS_MONTH_NAMES.ne[0];
  const day = lang === 'en' ? String(bs.day) : toDevanagariDigits(bs.day);
  return lang === 'en' ? `${monthName} ${day}` : `${day} ${monthName}`;
}

export function formatRelativeBsDate(adDate: string, bs: BSDate, lang: Language, todayAd: string): string {
  if (adDate === todayAd) {
    return lang === 'ne' ? 'आज' : lang === 'hi' ? 'आज' : 'Today';
  }
  const [ty, tm, td] = todayAd.split('-').map(Number);
  const [ay, am, ad] = adDate.split('-').map(Number);
  const diff = Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(ay, am - 1, ad)) / MS_PER_DAY);
  if (diff === 1) {
    return lang === 'ne' ? 'हिजो' : lang === 'hi' ? 'कल' : 'Yesterday';
  }
  return formatBsShort(bs, lang);
}

export function getRecentBsMonths(year: number, month: number, count: number): { year: number; month: number; key: string }[] {
  const result: { year: number; month: number; key: string }[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const shifted = shiftBsMonth(year, month, -i);
    result.push({ ...shifted, key: bsKey(shifted.year, shifted.month) });
  }
  return result;
}
