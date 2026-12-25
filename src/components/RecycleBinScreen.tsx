import React, { useMemo } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import type { DeletedEntryRecord, Language } from '../types';
import { formatBsShort, formatNumber, formatRupees } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { localizeText } from '../utils/localizeText';
import { getDaysLeft } from '../utils/recycleBin';
import { EmptyState, TopHeader } from './UI';

export function RecycleBinScreen({
  items,
  lang,
  onBack,
  onRestore,
  onRequestDeleteForever,
  onRequestEmptyBin,
}: {
  items: DeletedEntryRecord[];
  lang: Language;
  onBack: () => void;
  onRestore: (recordId: string) => void;
  onRequestDeleteForever: (record: DeletedEntryRecord) => void;
  onRequestEmptyBin: () => void;
}) {
  const s = getStrings(lang);

  const sorted = useMemo(
    () => [...items].sort((a, b) => b.deletedAt - a.deletedAt),
    [items]
  );

  return (
    <div className="min-h-dvh pb-[128px] bg-[var(--bg-canvas)] text-[var(--text-primary)] animate-fade-in">
      <div className="max-w-lg lg:max-w-3xl mx-auto">
        <TopHeader
          title={s.recycleBinTitle}
          onBack={onBack}
          backLabel={s.backBtn}
          rightAction={
            sorted.length > 0 ? (
              <button
                type="button"
                onClick={onRequestEmptyBin}
                className="min-h-[38px] px-3 rounded-full bg-red-500/12 text-[var(--accent-red)] text-[12.5px] font-semibold whitespace-nowrap shrink-0"
              >
                {s.emptyRecycleBin}
              </button>
            ) : undefined
          }
        />

        <div className="px-4 space-y-3">
          <p className="text-[13px] text-[var(--text-secondary)] px-1 leading-relaxed">
            {s.recycleBinRetentionNote}
          </p>

          {sorted.length === 0 ? (
            <EmptyState title={s.recycleBinEmpty} icon={<Trash2 className="w-6 h-6" />} />
          ) : (
            sorted.map((rec) => {
              const e = rec.entry;
              const daysLeft = getDaysLeft(rec.deletedAt);
              const isIn = e.type === 'income' || e.type === 'udhari_repaid_in';
              const isOut = e.type === 'expense' || e.type === 'udhari_repaid_out';
              const isAiDraft = rec.reason === 'ai_discarded';
              const isQueueScan = rec.reason === 'queue_deleted';
              const badgeText = isAiDraft
                ? lang === 'ne'
                  ? 'सेभ नभएको AI'
                  : lang === 'hi'
                  ? 'असहेजा AI'
                  : 'Unsaved AI'
                : isQueueScan
                ? lang === 'ne'
                  ? 'हटाइएको स्क्यान'
                  : lang === 'hi'
                  ? 'हटाया स्कैन'
                  : 'Deleted scan'
                : null;
              return (
                <div
                  key={rec.id}
                  className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-[15px] font-semibold leading-snug break-words">
                          {localizeText(e.note, lang) || s.categories[e.category]}
                        </p>
                        {badgeText && (
                          <span className="px-2 py-0.5 rounded-md bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[11px] font-semibold text-[var(--text-secondary)] whitespace-nowrap shrink-0">
                            {badgeText}
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                        {formatBsShort({ year: e.bsYear, month: e.bsMonth, day: e.bsDay }, lang)}
                        {e.personName ? ` · ${localizeText(e.personName, lang)}` : ''}
                        {' · '}
                        <span className={daysLeft <= 5 ? 'text-[var(--accent-amber)] font-semibold' : ''}>
                          {s.daysLeftLabel.replace('{n}', formatNumber(daysLeft, lang))}
                        </span>
                      </p>
                    </div>
                    {e.amount > 0 && (
                      <span
                        className={`text-[15px] font-bold tabular-nums shrink-0 whitespace-nowrap ${
                          isIn
                            ? 'text-[var(--accent-green)]'
                            : isOut
                            ? 'text-[var(--accent-red)]'
                            : 'text-[var(--accent-amber)]'
                        }`}
                      >
                        {isIn ? '+' : isOut ? '-' : ''}
                        {formatRupees(e.amount, lang)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRestore(rec.id)}
                      className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" />
                      <span>{s.restoreEntry}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteForever(rec)}
                      aria-label={s.deleteForever}
                      className="min-h-[44px] px-3.5 rounded-xl bg-red-500/12 text-[var(--accent-red)] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>{s.delete}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
