import type { Language } from '../types';

/**
 * Generates a salted SHA-256 hash for the local 4-digit PIN lock.
 * Keeps the user's PIN from being stored in plain text in localStorage.
 */
export function generatePinSalt(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const input = `dk_v1:${salt}:${pin.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback hash only if WebCrypto is unavailable (e.g. non-secure test env)
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function verifyPin(
  entered: string,
  expected: { pinHash?: string; pinSalt?: string; pinCode?: string }
): Promise<boolean> {
  const clean = entered.trim();
  if (!/^\d{4}$/.test(clean)) return false;
  if (expected.pinHash && expected.pinSalt) {
    const computed = await hashPin(clean, expected.pinSalt);
    return computed === expected.pinHash;
  }
  if (expected.pinCode && /^\d{4}$/.test(expected.pinCode)) {
    return clean === expected.pinCode;
  }
  return false;
}

/**
 * Normalizes a phone number for safe wa.me / sms: / tel: links.
 * Strips all characters except digits (and leading +), defaulting 10-digit Nepal numbers to +977 for WhatsApp.
 */
export function sanitizePhoneDigits(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '').slice(0, 16);
}

export function buildSafeReminderLinks(rawPhone: string | undefined, message: string): {
  whatsappUrl: string;
  smsUrl: string;
  telUrl: string;
} | null {
  const cleaned = sanitizePhoneDigits(rawPhone);
  const digitsOnly = cleaned.replace(/\D/g, '');
  if (digitsOnly.length < 7) {
    return null;
  }
  // Auto-prepend Nepal country code 977 if user typed a local 10-digit mobile number (e.g. 98XXXXXXXX)
  const waDigits =
    digitsOnly.length === 10 && digitsOnly.startsWith('9') ? `977${digitsOnly}` : digitsOnly;
  const encoded = encodeURIComponent(message.slice(0, 1000));
  return {
    whatsappUrl: `https://wa.me/${waDigits}?text=${encoded}`,
    smsUrl: `sms:+${waDigits}?body=${encoded}`,
    telUrl: `tel:+${waDigits}`,
  };
}

/**
 * Prevents spreadsheet formula injection when exporting CSV cells to Excel/Sheets.
 */
export function neutralizeCsvCell(value: string): string {
  const str = String(value ?? '');
  const trimmedLeading = str.replace(/^[ \t]+/, '');
  const safe = /^[=+\-@\t\r]/.test(trimmedLeading) || /^[\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function getPaymentModeLabel(mode: 'cash' | 'qr' | 'wallet' | 'bank' | undefined, lang: Language): string {
  const m = mode || 'cash';
  if (lang === 'en') {
    return m === 'qr' ? 'Fonepay / QR' : m === 'wallet' ? 'eSewa / Khalti' : m === 'bank' ? 'Bank' : 'Cash';
  }
  if (lang === 'hi') {
    return m === 'qr' ? 'QR / फोनपे' : m === 'wallet' ? 'वॉलेट' : m === 'bank' ? 'बैंक' : 'नकद';
  }
  return m === 'qr' ? 'फोनपे / QR' : m === 'wallet' ? 'इसेवा / खल्ती' : m === 'bank' ? 'बैंक' : 'नगद';
}
