import React, { useState } from 'react';
import type { Language } from '../types';
import { BS_MONTH_SHORT, formatNumber, formatPercent, formatRupees } from '../utils/bsCalendar';

// Smooth green area curve chart matching the Home reference card
export function IncomeAreaChart({
  data,
  isLoss = false,
}: {
  data: { day: number; amount: number }[];
  isLoss?: boolean;
}) {
  const width = 220;
  const height = 74;
  const padY = 8;
  const values = data.length > 0 ? data.map((d) => d.amount) : [0, 0, 0];
  const max = Math.max(...values, 100);
  const stepX = values.length > 1 ? width / (values.length - 1) : width;

  const pts = values.map((v, i) => ({
    x: i * stepX,
    y: height - padY - (v / max) * (height - padY * 2),
  }));

  let linePath = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i += 1) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const cpx = (prev.x + curr.x) / 2;
    linePath += ` C ${cpx} ${prev.y}, ${cpx} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${height} L ${pts[0].x} ${height} Z`;
  const last = pts[pts.length - 1];
  const strokeColor = isLoss ? 'var(--accent-red)' : 'var(--accent-green)';
  const gradId = isLoss ? 'incomeLossGrad' : 'incomeProfitGrad';

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[68px] overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.18" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="3.2" fill={strokeColor} />
    </svg>
  );
}

// Distinct editorial data-viz palette for Spending (Stripe / FT inspired)
export const DONUT_PALETTE = [
  '#D97706', // Amber
  '#E11D48', // Rose
  '#4F46E5', // Indigo
  '#0D9488', // Teal
  '#2563EB', // Royal Blue
  '#64748B', // Slate
];

export const DONUT_PALETTE_DARK = [
  '#FBBF24', // Warm Amber
  '#FB7185', // Soft Rose
  '#818CF8', // Soft Indigo
  '#2DD4BF', // Clear Teal
  '#3B82F6', // Bright Cobalt
  '#94A3B8', // Light Slate
];

// Dedicated green palette for Income / Gain breakdown (zero blue)
export const INCOME_DONUT_PALETTE = [
  '#15803D', // Financial Green
  '#0D9488', // Deep Teal
  '#65A30D', // Olive Green
  '#0F766E', // Sea Teal
  '#16A34A', // Leaf Green
  '#64748B', // Slate
];

export const INCOME_DONUT_PALETTE_DARK = [
  '#22C55E', // Crisp Green
  '#2DD4BF', // Clear Teal
  '#A3E635', // Fresh Lime
  '#34D399', // Mint Emerald
  '#4ADE80', // Soft Green
  '#94A3B8', // Light Slate
];

export function RoundedDonutChart({
  slices,
  totalAmount,
  centerLabel,
  lang,
  isDark,
  variant = 'expense',
}: {
  slices: { label: string; amount: number; pct: number }[];
  totalAmount: number;
  centerLabel: string;
  lang: Language;
  isDark: boolean;
  variant?: 'expense' | 'income';
}) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const size = 224;
  const stroke = 20;
  const radius = (size - stroke - 10) / 2;
  const circumference = 2 * Math.PI * radius;
  const palette =
    variant === 'income'
      ? isDark
        ? INCOME_DONUT_PALETTE_DARK
        : INCOME_DONUT_PALETTE
      : isDark
      ? DONUT_PALETTE_DARK
      : DONUT_PALETTE;
  const airGap = 8; // Visible white gap between rounded caps
  const totalGap = slices.length > 1 ? stroke + airGap : 0; // stroke accounts for both half-round endcaps

  // Allocate a subtle minimum visual angle for tiny slices (<7%) so every rounded cap stays separated with zero overlap.
  // True percentages are always shown in the legend and center label.
  const minVisualPct = slices.length > 1 ? 8.5 : 100;
  const visualWeights = slices.map((s) => Math.max(s.pct, minVisualPct));
  const weightSum = visualWeights.reduce((acc, w) => acc + w, 0) || 100;

  let cumulative = 0;
  const segments = slices.map((slice, idx) => {
    const rawLen = (visualWeights[idx] / weightSum) * circumference;
    const drawLen = slices.length === 1 ? circumference : Math.max(0.5, rawLen - totalGap);
    const offset = slices.length === 1 ? 0 : -(cumulative + totalGap / 2);
    cumulative += rawLen;
    return { ...slice, idx, color: palette[idx % palette.length], drawLen, offset };
  });

  const activeSeg = selectedIdx !== null && segments[selectedIdx] ? segments[selectedIdx] : null;

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-[224px] h-[224px] flex items-center justify-center">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90" role="img" aria-label={centerLabel}>
          {segments.map((seg) => {
            const isSelected = activeSeg?.idx === seg.idx;
            const dimmed = activeSeg !== null && !isSelected;
            return (
              <circle
                key={seg.idx}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isSelected ? stroke + 4 : stroke}
                strokeDasharray={`${seg.drawLen} ${circumference}`}
                strokeDashoffset={seg.offset}
                strokeLinecap={slices.length > 1 ? 'round' : 'butt'}
                opacity={dimmed ? 0.25 : 1}
                onClick={() => setSelectedIdx((prev) => (prev === seg.idx ? null : seg.idx))}
                className="cursor-pointer transition-all duration-200"
              />
            );
          })}
        </svg>

        <button
          type="button"
          onClick={() => setSelectedIdx(null)}
          className="absolute inset-8 rounded-full flex flex-col items-center justify-center text-center px-3 focus-visible:outline-2"
        >
          <span className="text-[26px] font-bold tracking-tight text-[var(--text-primary)] tabular-nums leading-tight">
            {formatRupees(activeSeg ? activeSeg.amount : totalAmount, lang)}
          </span>
          <span className="text-[12.5px] font-medium text-[var(--text-secondary)] mt-1 truncate max-w-full">
            {activeSeg ? `${activeSeg.label} · ${formatPercent(activeSeg.pct, lang)}` : centerLabel}
          </span>
        </button>
      </div>

      {segments.length > 0 && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 w-full mt-5">
          {segments.map((seg) => {
            const isSelected = activeSeg?.idx === seg.idx;
            return (
              <button
                key={seg.idx}
                type="button"
                onClick={() => setSelectedIdx((prev) => (prev === seg.idx ? null : seg.idx))}
                className={`flex items-center justify-between gap-2 min-w-0 px-2.5 py-2 rounded-xl transition-colors text-left ${
                  isSelected ? 'bg-[var(--bg-tile)] ring-1 ring-[var(--border-hairline)]' : 'hover:bg-[var(--bg-tile)]/60'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                    aria-hidden="true"
                  />
                  <span className="text-[13px] text-[var(--text-secondary)] truncate">{seg.label}</span>
                </div>
                <span className="text-[13px] font-bold text-[var(--text-primary)] tabular-nums shrink-0">
                  {formatPercent(seg.pct, lang)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// 6-month rounded bar trend matching Insights reference (interactive: tap any month!)
export function SixMonthBarChart({
  months,
  kind,
  lang,
  isDark,
  hintText,
}: {
  months: { month: number; year: number; key: string; income: number; expense: number }[];
  kind: 'expense' | 'income';
  lang: Language;
  isDark: boolean;
  hintText?: string;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number>(Math.max(0, months.length - 1));
  const vals = months.map((m) => (kind === 'expense' ? m.expense : m.income));
  const maxVal = Math.max(...vals, 1000);
  // Pick a clean round Y-axis step (e.g., 1K, 2K, 5K, 10K, 15K, 20K...) for readable ticks
  const roughStep = maxVal / 3;
  const stepUnit =
    roughStep >= 20000 ? 10000 : roughStep >= 5000 ? 5000 : roughStep >= 2000 ? 2000 : 1000;
  const step = Math.max(stepUnit, Math.ceil(roughStep / stepUnit) * stepUnit);
  const ceiling = step * 3;
  const activeIdx = Math.min(selectedIdx, Math.max(0, months.length - 1));

  const formatAxis = (v: number) => {
    if (v === 0) return formatNumber(0, lang);
    if (v >= 1000) return `${formatNumber(Math.round(v / 1000), lang)}${lang === 'en' ? 'K' : 'ह'}`;
    return formatNumber(v, lang);
  };

  return (
    <div>
      <div className="flex items-end gap-2 pt-11 pb-1">
        <div className="flex-1 grid grid-cols-6 gap-1.5 items-end h-[146px]">
          {months.map((m, idx) => {
            const val = vals[idx];
            const pct = Math.max(val > 0 ? 12 : 4, Math.round((val / ceiling) * 100));
            const isActive = idx === activeIdx;
            const alignClass =
              idx === 0
                ? 'left-0 translate-x-0'
                : idx === months.length - 1
                ? 'right-0 translate-x-0'
                : 'left-1/2 -translate-x-1/2';
            const arrowClass =
              idx === 0
                ? 'left-[9px]'
                : idx === months.length - 1
                ? 'right-[9px]'
                : 'left-1/2 -translate-x-1/2';

            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className="relative flex flex-col items-center justify-end h-full focus-visible:outline-2 rounded-lg"
                aria-label={`${BS_MONTH_SHORT[lang][m.month - 1]} ${formatRupees(val, lang)}`}
              >
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    style={{ height: `${pct}%` }}
                    className={`relative w-full max-w-[26px] rounded-t-[8px] rounded-b-[4px] animate-bar-grow transition-colors duration-200 ${
                      isActive
                        ? kind === 'income'
                          ? isDark
                            ? 'bg-[#22C55E]'
                            : 'bg-[#15803D]'
                          : isDark
                          ? 'bg-[#3B82F6]'
                          : 'bg-[#2563EB]'
                        : isDark
                        ? 'bg-[#27272A]'
                        : 'bg-[#E4E4E7]'
                    }`}
                  >
                    {isActive && (
                      <div
                        className={`absolute -top-9 ${alignClass} px-2.5 py-1 rounded-md text-[11px] font-semibold tabular-nums whitespace-nowrap shadow-md z-10 pointer-events-none ${
                          kind === 'income'
                            ? isDark
                              ? 'bg-[#22C55E] text-[#09090B]'
                              : 'bg-[#15803D] text-white'
                            : isDark
                            ? 'bg-[#3B82F6] text-white'
                            : 'bg-[#09090B] text-white'
                        }`}
                      >
                        {formatRupees(val, lang)}
                        <span
                          className={`absolute -bottom-1 ${arrowClass} w-2 h-2 rotate-45 ${
                            kind === 'income'
                              ? isDark
                                ? 'bg-[#22C55E]'
                                : 'bg-[#15803D]'
                              : isDark
                              ? 'bg-[#3B82F6]'
                              : 'bg-[#09090B]'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                    )}
                  </div>
                </div>
                <span
                  className={`mt-2 text-[12px] whitespace-nowrap ${
                    isActive ? 'font-bold text-[var(--text-primary)]' : 'font-medium text-[var(--text-muted)]'
                  }`}
                >
                  {BS_MONTH_SHORT[lang][m.month - 1]}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-col justify-between h-[120px] mb-6 text-right text-[11px] text-[var(--text-muted)] tabular-nums shrink-0 min-w-[30px]">
          <span>{formatAxis(ceiling)}</span>
          <span>{formatAxis(step * 2)}</span>
          <span>{formatAxis(step)}</span>
          <span>{formatAxis(0)}</span>
        </div>
      </div>
      {hintText && (
        <p className="text-[11.5px] text-[var(--text-muted)] mt-2 text-center">{hintText}</p>
      )}
    </div>
  );
}

// Progress Ring for Savings Goals
export function ProgressRing({
  progressPct,
  size = 64,
  stroke = 7,
  isDark = true,
}: {
  progressPct: number;
  size?: number;
  stroke?: number;
  isDark?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(progressPct)));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border-hairline)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--accent-green)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-300"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[12px] font-bold text-[var(--text-primary)] tabular-nums">{clamped}%</span>
      </div>
    </div>
  );
}

// Grouped 6-month Income (green) vs Spending (red) comparison chart for Insights Overall tab
export function SixMonthComparisonChart({
  months,
  incomeLabel,
  expenseLabel,
  netLabel,
  lang,
  isDark,
}: {
  months: { month: number; year: number; key: string; income: number; expense: number }[];
  incomeLabel: string;
  expenseLabel: string;
  netLabel: string;
  lang: Language;
  isDark: boolean;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number>(Math.max(0, months.length - 1));
  const maxVal = Math.max(
    ...months.flatMap((m) => [m.income, m.expense]),
    1000
  );
  const roughStep = maxVal / 3;
  const stepUnit =
    roughStep >= 20000 ? 10000 : roughStep >= 5000 ? 5000 : roughStep >= 2000 ? 2000 : 1000;
  const step = Math.max(stepUnit, Math.ceil(roughStep / stepUnit) * stepUnit);
  const ceiling = step * 3;
  const activeIdx = Math.min(selectedIdx, Math.max(0, months.length - 1));
  const active = months[activeIdx];
  const activeNet = active ? active.income - active.expense : 0;

  const incActive = isDark ? 'bg-[#22C55E]' : 'bg-[#15803D]';
  const incMuted = isDark ? 'bg-[#3F3F46]' : 'bg-[#D4D4D8]';
  const expActive = isDark ? 'bg-[#F87171]' : 'bg-[#DC2626]';
  const expMuted = isDark ? 'bg-[#27272A]' : 'bg-[#E4E4E7]';

  const formatAxis = (v: number) => {
    if (v === 0) return formatNumber(0, lang);
    if (v >= 1000) return `${formatNumber(Math.round(v / 1000), lang)}${lang === 'en' ? 'K' : 'ह'}`;
    return formatNumber(v, lang);
  };

  return (
    <div className="space-y-4">
      {/* Compact active month readout on flat hairline baseline */}
      <div className="flex items-end justify-between gap-3 flex-wrap pb-3 border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-4 tabular-nums">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--text-muted)]">
              <span className={`w-2 h-2 rounded-[1px] ${incActive}`} aria-hidden="true" />
              <span>{incomeLabel}</span>
            </span>
            <p className="text-[15px] font-bold text-[var(--text-primary)] mt-0.5 whitespace-nowrap">
              {formatRupees(active?.income || 0, lang)}
            </p>
          </div>
          <div className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--text-muted)]">
              <span className={`w-2 h-2 rounded-[1px] ${expActive}`} aria-hidden="true" />
              <span>{expenseLabel}</span>
            </span>
            <p className="text-[15px] font-bold text-[var(--text-primary)] mt-0.5 whitespace-nowrap">
              {formatRupees(active?.expense || 0, lang)}
            </p>
          </div>
        </div>

        {active && (
          <div className="text-right tabular-nums">
            <span className="text-[11px] font-medium text-[var(--text-muted)] block">
              {BS_MONTH_SHORT[lang][active.month - 1]} · {netLabel}
            </span>
            <span
              className={`text-[14px] font-bold whitespace-nowrap ${
                activeNet >= 0 ? 'text-[var(--accent-green)]' : 'text-[var(--accent-red)]'
              }`}
            >
              {activeNet >= 0 ? '+' : '-'}
              {formatRupees(Math.abs(activeNet), lang)}
            </span>
          </div>
        )}
      </div>

      {/* Thin sharp bars with subtle horizontal hairline gridlines */}
      <div className="relative pt-1">
        <div className="flex items-end gap-2">
          <div className="relative flex-1 h-[148px]">
            {/* Horizontal hairline gridlines */}
            <div className="pointer-events-none absolute inset-x-0 top-0 bottom-7 flex flex-col justify-between" aria-hidden="true">
              <div className="border-t border-[var(--border-hairline)]" />
              <div className="border-t border-[var(--border-hairline)]" />
              <div className="border-t border-[var(--border-hairline)]" />
              <div className="border-t border-[var(--border-hairline)]" />
            </div>

            <div className="relative z-10 grid grid-cols-6 gap-1 items-end h-full">
              {months.map((m, idx) => {
                const isActive = idx === activeIdx;
                const incPct = Math.max(m.income > 0 ? 5 : 2, Math.round((m.income / ceiling) * 100));
                const expPct = Math.max(m.expense > 0 ? 5 : 2, Math.round((m.expense / ceiling) * 100));
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className="flex flex-col items-center justify-end h-full px-0.5 focus-visible:outline-none group"
                    aria-label={`${BS_MONTH_SHORT[lang][m.month - 1]} ${incomeLabel} ${formatRupees(m.income, lang)} ${expenseLabel} ${formatRupees(m.expense, lang)}`}
                  >
                    <div className="w-full flex-1 flex items-end justify-center gap-[3px] mb-0">
                      <div
                        style={{ height: `${incPct}%` }}
                        className={`w-[8px] sm:w-[10px] rounded-t-[2px] transition-colors ${
                          isActive ? incActive : incMuted
                        }`}
                      />
                      <div
                        style={{ height: `${expPct}%` }}
                        className={`w-[8px] sm:w-[10px] rounded-t-[2px] transition-colors ${
                          isActive ? expActive : expMuted
                        }`}
                      />
                    </div>
                    <span
                      className={`h-7 flex items-center text-[11px] leading-none whitespace-nowrap border-b-2 transition-colors ${
                        isActive
                          ? 'font-bold text-[var(--text-primary)] border-[var(--text-primary)]'
                          : 'font-medium text-[var(--text-muted)] border-transparent group-hover:text-[var(--text-secondary)]'
                      }`}
                    >
                      {BS_MONTH_SHORT[lang][m.month - 1]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col justify-between h-[120px] mb-7 text-right text-[10.5px] text-[var(--text-muted)] tabular-nums shrink-0 min-w-[28px]">
            <span>{formatAxis(ceiling)}</span>
            <span>{formatAxis(step * 2)}</span>
            <span>{formatAxis(step)}</span>
            <span>{formatAxis(0)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Clean horizontal summary bar list for Overall breakdown
export function SummaryBreakdownBars({
  rows,
  lang,
}: {
  rows: { label: string; amount: number; pct: number; color: string }[];
  lang: Language;
}) {
  if (rows.length === 0) return null;
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.label} className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <span className="font-medium text-[var(--text-primary)] truncate">{row.label}</span>
            <span className="font-bold text-[var(--text-primary)] tabular-nums shrink-0">
              {formatRupees(row.amount, lang)}{' '}
              <span className="text-[11.5px] font-medium text-[var(--text-muted)]">
                ({formatPercent(row.pct, lang)})
              </span>
            </span>
          </div>
          <div className="w-full h-2 rounded-[3px] bg-[var(--bg-tile)] overflow-hidden">
            <div
              className="h-full rounded-[3px] transition-all duration-300"
              style={{
                width: `${Math.max(row.pct > 0 ? 4 : 0, Math.min(100, row.pct))}%`,
                backgroundColor: row.color,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// Reference-matched crisp multi-color category palette (blue, green, amber, coral red, violet, cyan)
export const CATEGORY_RING_COLORS = [
  '#2563EB', // Blue
  '#16A34A', // Green
  '#F59E0B', // Amber
  '#DC2626', // Coral Red
  '#7C3AED', // Violet
  '#0891B2', // Cyan
];

// Reference 2: Thin daily bar chart with horizontal dashed average line & active day highlight
export function DailyBarsWithAvgChart({
  bars,
  avgPerDay,
  startLabel,
  avgLabel,
  endLabel,
  accent = 'blue',
  lang,
}: {
  bars: Array<{ day: number; amount: number; isToday: boolean }>;
  avgPerDay: number;
  startLabel: string;
  avgLabel: string;
  endLabel: string;
  accent?: 'blue' | 'green';
  lang: Language;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const maxVal = Math.max(...bars.map((b) => b.amount), avgPerDay, 100);
  const avgPct = Math.max(8, Math.min(92, (avgPerDay / maxVal) * 100));
  const softBar = accent === 'green' ? 'bg-[#DCFCE7] dark:bg-[#143321]' : 'bg-[#DBEAFE] dark:bg-[#172554]';
  const activeBar = accent === 'green' ? 'bg-[#16A34A] dark:bg-[#22C55E]' : 'bg-[#2563EB] dark:bg-[#3B82F6]';
  const endColor = accent === 'green' ? 'text-[#16A34A] dark:text-[#22C55E]' : 'text-[#2563EB] dark:text-[#3B82F6]';
  const pickedBar = picked !== null ? bars[picked] : null;

  return (
    <div className="space-y-2">
      {pickedBar && (
        <div className="flex items-center justify-end text-[12px] font-semibold tabular-nums text-[var(--text-primary)]">
          <span>
            {formatNumber(pickedBar.day, lang)}: {formatRupees(pickedBar.amount, lang)}
          </span>
        </div>
      )}
      <div className="relative h-[108px] pt-2">
        {avgPerDay > 0 && (
          <div
            className="absolute inset-x-0 border-t border-dashed border-[#CBD5E1] dark:border-[#3F3F46] pointer-events-none"
            style={{ bottom: `${avgPct}%` }}
            aria-hidden="true"
          />
        )}
        <div className="relative h-full flex items-end justify-between gap-1.5">
          {bars.map((b, idx) => {
            const pct = b.amount > 0 ? Math.max(12, Math.round((b.amount / maxVal) * 100)) : 8;
            const isHighlighted = picked !== null ? picked === idx : b.isToday;
            return (
              <button
                key={b.day}
                type="button"
                onClick={() => setPicked((prev) => (prev === idx ? null : idx))}
                aria-label={`${formatNumber(b.day, lang)}: ${formatRupees(b.amount, lang)}`}
                className="flex-1 h-full flex items-end justify-center group focus:outline-none"
              >
                <span
                  className={`w-full max-w-[14px] rounded-t-[5px] rounded-b-[2px] transition-all duration-200 ${
                    isHighlighted ? activeBar : softBar
                  }`}
                  style={{ height: `${pct}%` }}
                />
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 text-[11.5px] font-medium text-[var(--text-muted)] tabular-nums pt-0.5">
        <span className="truncate">{startLabel}</span>
        <span className="truncate">— {avgLabel}</span>
        <span className={`font-semibold shrink-0 ${endColor}`}>{endLabel}</span>
      </div>
    </div>
  );
}

// Reference 2 side-by-side compact multi-color ring donut with clean white segment separators
export function CompactCategoryDonut({
  slices,
  totalAmount,
  centerLabel,
  lang,
  size = 118,
  stroke = 15,
}: {
  slices: Array<{ label: string; amount: number; color: string }>;
  totalAmount: number;
  centerLabel: string;
  lang: Language;
  size?: number;
  stroke?: number;
}) {
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const c = 2 * Math.PI * r;
  const sum = slices.reduce((acc, s) => acc + Math.max(0, s.amount), 0) || 1;
  const gapPx = slices.length > 1 ? 2.5 : 0;

  let offset = 0;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90" aria-hidden="true">
        {totalAmount <= 0 || slices.length === 0 ? (
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="var(--bg-tile)"
            strokeWidth={stroke}
          />
        ) : (
          slices.map((sl, idx) => {
            const frac = Math.max(0, sl.amount) / sum;
            const rawLen = frac * c;
            const segLen = Math.max(0, rawLen - gapPx);
            const dashOffset = -offset;
            offset += rawLen;
            return (
              <circle
                key={`${sl.label}-${idx}`}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={sl.color}
                strokeWidth={stroke}
                strokeDasharray={`${segLen} ${c}`}
                strokeDashoffset={dashOffset}
              />
            );
          })
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 pointer-events-none">
        <span className="text-[13px] font-bold text-[var(--text-primary)] tabular-nums leading-tight truncate max-w-full">
          {formatRupees(totalAmount, lang)}
        </span>
        <span className="text-[10px] font-medium text-[var(--text-muted)] leading-tight mt-0.5 truncate max-w-full">
          {centerLabel}
        </span>
      </div>
    </div>
  );
}
