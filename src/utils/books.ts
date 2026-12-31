import type { AppSettings, BookScope, CustomBook, Language } from '../types';
import { getStrings } from './i18n';

export interface CurrencyPreset {
  code: string;
  symbol: string;
  label: string;
  useDevanagariDigits?: boolean;
}

export const CURRENCY_PRESETS: CurrencyPreset[] = [
  { code: 'NPR', symbol: 'रु', label: 'NPR (रु)', useDevanagariDigits: true },
  { code: 'INR', symbol: '₹', label: 'INR (₹)', useDevanagariDigits: true },
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
  { code: 'CAD', symbol: 'C$', label: 'CAD (C$)' },
  { code: 'AED', symbol: 'AED', label: 'AED' },
  { code: 'SAR', symbol: 'SAR', label: 'SAR' },
  { code: 'JPY', symbol: '¥', label: 'JPY (¥)' },
];

export function getCurrencyPreset(code?: string): CurrencyPreset {
  return CURRENCY_PRESETS.find((c) => c.code === code) || CURRENCY_PRESETS[0];
}

export function getBooks(
  settings: Pick<AppSettings, 'books' | 'shopName'>,
  lang: Language
): CustomBook[] {
  const s = getStrings(lang);
  const defaults: CustomBook[] = [
    { id: 'shop', name: s.shop, isDefault: true },
    { id: 'home', name: s.homeScope, isDefault: true },
  ];
  const saved = Array.isArray(settings.books)
    ? settings.books
        .filter((b) => b && typeof b.id === 'string' && b.id.trim() && typeof b.name === 'string' && b.name.trim())
        .map((b) => ({
          id: b.id.trim(),
          name: b.name.trim().slice(0, 40),
          isDefault: b.isDefault || b.id === 'shop' || b.id === 'home',
        }))
    : [];

  if (saved.length === 0) return defaults;
  return saved;
}

export function getBookName(
  scope: BookScope | undefined,
  settings: Pick<AppSettings, 'books' | 'shopName'>,
  lang: Language
): string {
  const books = getBooks(settings, lang);
  const targetId = scope || books[0]?.id || 'shop';
  const match = books.find((b) => b.id === targetId);
  if (match) return match.name;
  const s = getStrings(lang);
  if (targetId === 'home') return s.homeScope;
  if (targetId === 'shop') return s.shop;
  return targetId;
}

export function addCustomBook(
  existing: CustomBook[],
  rawName: string
): { books: CustomBook[]; created?: CustomBook } {
  const clean = rawName.trim().slice(0, 40);
  if (!clean) return { books: existing };
  const duplicate = existing.find((b) => b.name.toLowerCase() === clean.toLowerCase());
  if (duplicate) return { books: existing };

  const slugBase = clean
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  let id = slugBase ? `book_${slugBase}` : `book_${Date.now().toString(36)}`;
  let suffix = 2;
  while (existing.some((b) => b.id === id)) {
    id = `${slugBase ? `book_${slugBase}` : 'book'}_${suffix}`;
    suffix += 1;
  }

  const created: CustomBook = { id, name: clean, isDefault: false };
  return { books: [...existing, created], created };
}

export function renameBook(existing: CustomBook[], id: string, rawName: string): CustomBook[] {
  const clean = rawName.trim().slice(0, 40);
  if (!clean) return existing;
  return existing.map((b) => (b.id === id ? { ...b, name: clean } : b));
}

export function removeBook(
  existing: CustomBook[],
  id: string
): { ok: boolean; books: CustomBook[]; fallbackId: string } {
  if (existing.length <= 1) {
    return { ok: false, books: existing, fallbackId: existing[0]?.id || 'shop' };
  }
  const next = existing.filter((b) => b.id !== id);
  return {
    ok: true,
    books: next,
    fallbackId: next[0]?.id || 'shop',
  };
}
