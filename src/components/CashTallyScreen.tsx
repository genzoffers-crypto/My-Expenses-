import React, { useState } from 'react';
import { CheckCircle2, Minus, Plus, RotateCcw } from 'lucide-react';
import type { Language } from '../types';
import { formatNumber, formatRupees } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { computeCashTally, NPR_DENOMINATIONS } from '../utils/ledger';
import { TopHeader } from './UI';

export function CashTallyScreen({
  ledgerCash,
  lang,
  onBack,
}: {
  ledgerCash: number;
  lang: Language;
  onBack: () => void;
}) {
  const s = getStrings(lang);
  const [counts, setCounts] = useState<Partial<Record<number, number>>>({});
  const [coinsExtra, setCoinsExtra] = useState<number>(0);

  const tally = computeCashTally(counts, coinsExtra, ledgerCash);

  const bump = (denom: number, delta: number) => {
    setCounts((prev) => {
      const next = Math.max(0, (prev[denom] || 0) + delta);
      return { ...prev, [denom]: next };
    });
  };

  return (
    <div className="min-h-dvh pb-[118px] bg-[var(--bg-canvas)] text-[var(--text-primary)] animate-fade-in">
      <div className="max-w-lg lg:max-w-2xl mx-auto">
        <TopHeader
          title={s.cashTally}
          onBack={onBack}
          backLabel={s.backBtn}
          rightAction={
            <button
              type="button"
              onClick={() => {
                setCounts({});
                setCoinsExtra(0);
              }}
              aria-label={s.resetCount}
              className="w-11 h-11 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center active:scale-95 transition-transform"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          }
        />

        <div className="px-4 space-y-4">
          {/* Summary Comparison Card */}
          <div className="rounded-3xl card-clean p-5 space-y-4">
            <p className="text-[13px] text-[var(--text-secondary)]">{s.cashTallyHint}</p>
            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-2xl bg-[var(--bg-tile)] p-3.5">
                <p className="text-[12px] text-[var(--text-secondary)]">{s.countedCash}</p>
                <p className="text-[22px] font-bold text-[var(--text-primary)] mt-1">
                  {formatRupees(tally.counted, lang)}
                </p>
              </div>
              <div className="rounded-2xl bg-[var(--bg-tile)] p-3.5">
                <p className="text-[12px] text-[var(--text-secondary)]">{s.ledgerCash}</p>
                <p className="text-[22px] font-bold text-[var(--text-primary)] mt-1">
                  {formatRupees(ledgerCash, lang)}
                </p>
              </div>
            </div>

            <div
              className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-2 text-[14px] font-bold ${
                tally.status === 'exact'
                  ? 'bg-[var(--accent-green-soft)] text-[var(--accent-green)]'
                  : tally.status === 'short'
                  ? 'bg-red-500/12 text-[var(--accent-red)]'
                  : 'bg-amber-500/15 text-[var(--accent-amber)]'
              }`}
            >
              <span className="flex items-center gap-2">
                {tally.status === 'exact' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span>
                  {tally.status === 'exact'
                    ? s.cashExact
                    : tally.status === 'short'
                    ? s.cashShort
                    : s.cashOver}
                </span>
              </span>
              {tally.status !== 'exact' && (
                <span className="tabular-nums">{formatRupees(Math.abs(tally.diff), lang)}</span>
              )}
            </div>
          </div>

          {/* Denomination Rows */}
          <div className="rounded-3xl card-clean divide-y divide-[var(--border-hairline)] overflow-hidden">
            {NPR_DENOMINATIONS.map((denom) => {
              const qty = counts[denom] || 0;
              const subtotal = denom * qty;
              return (
                <div key={denom} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-[82px]">
                    <p className="text-[16px] font-bold tabular-nums">{formatRupees(denom, lang)}</p>
                    <p className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
                      = {formatRupees(subtotal, lang)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => bump(denom, -1)}
                      aria-label={`Remove ${denom}`}
                      className="w-10 h-10 rounded-xl bg-[var(--bg-tile)] flex items-center justify-center active:scale-95 transition-transform"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      aria-label={`${formatRupees(denom, lang)} count`}
                      value={qty === 0 ? '' : qty}
                      placeholder={formatNumber(0, lang)}
                      onChange={(e) => {
                        const n = Math.max(0, Math.round(Number(e.target.value) || 0));
                        setCounts((prev) => ({ ...prev, [denom]: n }));
                      }}
                      className="w-14 h-10 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-center text-[15px] font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => bump(denom, 1)}
                      aria-label={`Add ${denom}`}
                      className="w-10 h-10 rounded-xl bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] flex items-center justify-center active:scale-95 transition-transform"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Coins / Other row */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <span className="text-[15px] font-semibold">{s.coinsOther}</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={coinsExtra === 0 ? '' : coinsExtra}
                placeholder="0"
                onChange={(e) => setCoinsExtra(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                className="w-28 h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-right text-[15px] font-bold tabular-nums"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
