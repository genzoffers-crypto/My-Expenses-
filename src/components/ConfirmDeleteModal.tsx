import React, { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { Language, LedgerEntry } from '../types';
import { formatBsShort, formatRupees } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { localizeText } from '../utils/localizeText';
import { matchesDeleteConfirmation } from '../utils/recycleBin';

export function ConfirmDeleteModal({
  entry,
  permanent = false,
  customTitle,
  lang,
  onConfirm,
  onClose,
}: {
  entry?: LedgerEntry | null;
  permanent?: boolean;
  customTitle?: string;
  lang: Language;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const s = getStrings(lang);
  const [typed, setTyped] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const unlocked = matchesDeleteConfirmation(typed);

  return (
    <div className="fixed inset-0 z-[80] bg-black/65 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={permanent ? s.confirmDeletePermanentTitle : s.confirmDeleteTitle}
        className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-hairline)] overflow-hidden"
      >
        <div className="px-5 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-red-500/15 text-[var(--accent-red)] flex items-center justify-center shrink-0">
              <Trash2 className="w-4.5 h-4.5" />
            </span>
            <h2 className="text-[17.5px] font-bold truncate">
              {customTitle || (permanent ? s.confirmDeletePermanentTitle : s.confirmDeleteTitle)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={s.closeBtn}
            className="w-9 h-9 rounded-full bg-[var(--bg-tile)] flex items-center justify-center shrink-0"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!unlocked) return;
            onConfirm();
          }}
          className="p-5 pb-safe space-y-4"
        >
          {entry && (
            <div className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[14.5px] font-semibold truncate">
                  {localizeText(entry.note, lang) || s.categories[entry.category]}
                </p>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                  {formatBsShort({ year: entry.bsYear, month: entry.bsMonth, day: entry.bsDay }, lang)}
                  {entry.personName ? ` · ${localizeText(entry.personName, lang)}` : ''}
                </p>
              </div>
              <span className="text-[15px] font-bold tabular-nums shrink-0 text-[var(--text-primary)]">
                {formatRupees(entry.amount, lang)}
              </span>
            </div>
          )}

          <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
            {permanent ? s.confirmDeletePermanentHint : s.confirmDeleteHint}
          </p>

          <input
            ref={inputRef}
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={s.typeDeletePlaceholder}
            aria-label={s.typeDeletePlaceholder}
            className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[15px] font-semibold tracking-wide focus:outline-none focus:ring-2 focus:ring-[var(--accent-red)]/50"
          />

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-5 rounded-2xl bg-[var(--bg-tile)] text-[var(--text-secondary)] text-[14.5px] font-semibold"
            >
              {s.cancel}
            </button>
            <button
              type="submit"
              disabled={!unlocked}
              className="flex-1 min-h-[48px] rounded-2xl bg-[var(--accent-red)] text-white text-[15px] font-bold disabled:opacity-35 transition-opacity"
            >
              {permanent ? s.deleteForever : s.delete}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
