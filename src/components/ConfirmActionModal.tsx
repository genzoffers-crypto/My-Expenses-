import React, { useEffect } from 'react';
import { AlertTriangle, LogOut, Trash2, X } from 'lucide-react';
import type { Language } from '../types';
import { getStrings } from '../utils/i18n';

export type ConfirmTone = 'danger' | 'warning' | 'neutral';

export function ConfirmActionModal({
  title,
  message,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  icon = 'alert',
  lang,
  onConfirm,
  onClose,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  icon?: 'trash' | 'logout' | 'alert';
  lang: Language;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const s = getStrings(lang);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const confirmClass =
    tone === 'danger'
      ? 'bg-[#C0322B] hover:bg-[#A62822] text-white'
      : tone === 'warning'
      ? 'bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113]'
      : 'bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113]';

  const iconWrapClass =
    tone === 'danger'
      ? 'bg-red-500/12 text-[#C0322B] dark:text-[#EE6C68]'
      : 'bg-[var(--bg-tile)] text-[var(--text-primary)]';

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-t-[24px] sm:rounded-[20px] bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] overflow-hidden"
      >
        <div className="px-5 pt-5 pb-3 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconWrapClass}`}>
              {icon === 'trash' ? (
                <Trash2 className="w-5 h-5" strokeWidth={1.9} />
              ) : icon === 'logout' ? (
                <LogOut className="w-5 h-5" strokeWidth={1.9} />
              ) : (
                <AlertTriangle className="w-5 h-5" strokeWidth={1.9} />
              )}
            </span>
            <div className="min-w-0">
              <h2 className="text-[16.5px] font-bold leading-snug text-[var(--text-primary)]">{title}</h2>
              <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed mt-1">{message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={s.closeBtn}
            className="w-8 h-8 rounded-lg bg-[var(--bg-tile)] flex items-center justify-center shrink-0 text-[var(--text-secondary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pb-5 pt-2 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[46px] px-4 rounded-xl bg-[var(--bg-tile)] text-[var(--text-primary)] text-[14.5px] font-semibold"
          >
            {cancelLabel || s.cancel}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onConfirm();
            }}
            className={`flex-1 min-h-[46px] px-4 rounded-xl text-[14.5px] font-semibold transition-colors ${confirmClass}`}
          >
            {confirmLabel || s.delete}
          </button>
        </div>
      </div>
    </div>
  );
}
