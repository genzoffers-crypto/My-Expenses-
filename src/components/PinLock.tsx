import React, { useEffect, useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import type { Language } from '../types';
import { formatNumber, toDevanagariDigits } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { verifyPin } from '../utils/security';

const MAX_ATTEMPTS = 5;
const COOLDOWN_SECONDS = 30;

export function PinLockOverlay({
  expectedPin,
  pinHash,
  pinSalt,
  lang,
  onUnlock,
  onForgotPinGoogle,
}: {
  expectedPin: string;
  pinHash?: string;
  pinSalt?: string;
  lang: Language;
  onUnlock: () => void;
  onForgotPinGoogle?: () => Promise<boolean>;
}) {
  const s = getStrings(lang);
  const [entered, setEntered] = useState('');
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const handleDigit = async (d: string) => {
    if (cooldown > 0 || checking) return;
    setError('');
    if (entered.length >= 4) return;
    const next = entered + d;
    setEntered(next);
    if (next.length === 4) {
      setChecking(true);
      const ok = await verifyPin(next, { pinHash, pinSalt, pinCode: expectedPin });
      setChecking(false);
      if (ok) {
        setAttempts(0);
        onUnlock();
      } else {
        const nextAttempts = attempts + 1;
        setAttempts(nextAttempts);
        if (nextAttempts >= MAX_ATTEMPTS) {
          setCooldown(COOLDOWN_SECONDS);
          setAttempts(0);
          setError(s.pinLockedCooldown.replace('{n}', formatNumber(COOLDOWN_SECONDS, lang)));
        } else {
          setError(s.pinIncorrect);
        }
        window.setTimeout(() => setEntered(''), 220);
      }
    }
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between px-6 py-12 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="flex flex-col items-center pt-8 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center mb-5">
          <Lock className="w-7 h-7 text-[var(--text-primary)]" strokeWidth={1.8} />
        </div>
        <h1 className="text-xl font-bold">{s.appName}</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-2">{s.enterPin}</p>

        <div className="flex items-center gap-4 mt-8" aria-label={`Entered ${entered.length} of 4 digits`}>
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`w-4 h-4 rounded-full transition-colors ${
                i < entered.length ? 'bg-[var(--text-primary)]' : 'bg-[var(--border-hairline)]'
              }`}
            />
          ))}
        </div>
        {cooldown > 0 ? (
          <p className="text-sm font-semibold text-[var(--accent-amber)] mt-4 tabular-nums">
            {s.pinLockedCooldown.replace('{n}', formatNumber(cooldown, lang))}
          </p>
        ) : (
          error && <p className="text-sm font-medium text-[var(--accent-red)] mt-4">{error}</p>
        )}
      </div>

      <div className="w-full max-w-[290px] space-y-5">
        <div className="grid grid-cols-3 gap-4">
          {keys.map((k, idx) => {
            if (k === '') return <div key={idx} />;
            if (k === 'del') {
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={cooldown > 0 || checking}
                  aria-label={s.delete}
                  onClick={() => setEntered((p) => p.slice(0, -1))}
                  className="h-16 rounded-2xl flex items-center justify-center text-[var(--text-secondary)] active:bg-[var(--bg-surface)] transition-colors disabled:opacity-40"
                >
                  <Delete className="w-6 h-6" strokeWidth={1.8} />
                </button>
              );
            }
            return (
              <button
                key={idx}
                type="button"
                disabled={cooldown > 0 || checking}
                onClick={() => void handleDigit(k)}
                className="h-16 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-2xl font-semibold tabular-nums active:scale-95 transition-transform disabled:opacity-40"
              >
                {lang === 'en' ? k : toDevanagariDigits(k)}
              </button>
            );
          })}
        </div>

        {onForgotPinGoogle && (
          <button
            type="button"
            onClick={() => {
              void onForgotPinGoogle();
            }}
            className="w-full min-h-[42px] text-[13px] font-semibold text-[var(--accent-blue)] underline underline-offset-4"
          >
            {s.forgotPinGoogle}
          </button>
        )}
      </div>
    </div>
  );
}

