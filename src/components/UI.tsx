import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgePercent,
  BookOpen,
  Car,
  Home,
  Package,
  Plus,
  Scissors,
  ShoppingBag,
  Store,
  Tag,
  UtensilsCrossed,
  Wallet,
  Users,
  Zap,
} from 'lucide-react';
import type { CategoryId, Language } from '../types';
import { formatRupees } from '../utils/bsCalendar';

export function BrandLogo({ size = 48, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      role="img"
      aria-label="Dukaan Khata logo"
      className={`rounded-[26%] shrink-0 shadow-[0_8px_22px_rgba(0,0,0,0.16)] ${className}`}
    >
      <rect width="512" height="512" fill="#18181B" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M126 146 L256 190 L386 146 L386 352 L256 396 L126 352 Z" stroke="#F4F4F6" strokeWidth="26" />
        <path d="M256 190 L256 396" stroke="#F4F4F6" strokeWidth="22" />
        <path d="M170 226 L218 242" stroke="#F4F4F6" strokeWidth="18" strokeOpacity="0.72" />
        <path d="M170 278 L218 294" stroke="#F4F4F6" strokeWidth="18" strokeOpacity="0.72" />
        <path d="M294 276 L320 302 L362 246" stroke="#3B82F6" strokeWidth="24" />
      </g>
    </svg>
  );
}

export function CategoryIcon({ category, className = 'w-5 h-5' }: { category: CategoryId; className?: string }) {
  switch (category) {
    case 'stock':
      return <ShoppingBag className={className} strokeWidth={1.75} />;
    case 'rent':
      return <Home className={className} strokeWidth={1.75} />;
    case 'utilities':
      return <Zap className={className} strokeWidth={1.75} />;
    case 'transport':
      return <Car className={className} strokeWidth={1.75} />;
    case 'food':
      return <UtensilsCrossed className={className} strokeWidth={1.75} />;
    case 'salary':
      return <Users className={className} strokeWidth={1.75} />;
    case 'packing':
      return <Package className={className} strokeWidth={1.75} />;
    case 'sales':
      return <Tag className={className} strokeWidth={1.75} />;
    case 'tailoring':
      return <Scissors className={className} strokeWidth={1.75} />;
    case 'commission':
      return <BadgePercent className={className} strokeWidth={1.75} />;
    case 'other_in':
      return <Wallet className={className} strokeWidth={1.75} />;
    case 'other':
    default:
      return <Plus className={className} strokeWidth={1.75} />;
  }
}

export function ShopAvatar({
  name,
  avatarUrl,
  size = 'md',
}: {
  name: string;
  avatarUrl?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const [failed, setFailed] = useState(false);
  const src = avatarUrl?.trim() || '';
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const dim =
    size === 'sm'
      ? 'w-10 h-10 text-sm'
      : size === 'lg'
      ? 'w-14 h-14 text-lg'
      : size === 'xl'
      ? 'w-20 h-20 text-2xl'
      : 'w-12 h-12 text-base';
  const trimmedName = (name || '').trim();
  const initial = trimmedName ? trimmedName.charAt(0).toUpperCase() : '';
  const iconDim = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-6 h-6' : size === 'xl' ? 'w-8 h-8' : 'w-5 h-5';

  if (!src || failed) {
    return (
      <div
        className={`${dim} rounded-full flex items-center justify-center font-semibold shrink-0 bg-[var(--bg-tile)] text-[var(--text-primary)] border border-[var(--border-hairline)]`}
        aria-hidden="true"
      >
        {initial || <Store className={iconDim} strokeWidth={1.8} />}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={trimmedName || 'Shop'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dim} rounded-full object-cover object-top shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-tile)]`}
    />
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-8 w-[52px] shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-2 ${
        checked ? 'bg-[#2563EB] dark:bg-[#3B82F6]' : 'bg-[#D4D4D8] dark:bg-[#3F3F46]'
      }`}
    >
      <span
        className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-[24px]' : 'translate-x-[4px]'
        }`}
      />
    </button>
  );
}

export function TopHeader({
  title,
  onBack,
  rightAction,
  backLabel = 'Back',
}: {
  title: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  backLabel?: string;
}) {
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-2 px-4 py-3 bg-[var(--bg-canvas)]">
      <div className="shrink-0 min-w-[44px] flex items-center justify-start">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={backLabel}
            className="w-10 h-10 rounded-xl flex items-center justify-center bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] active:scale-95 transition-transform"
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={1.9} />
          </button>
        )}
      </div>
      <h1
        className={`text-[18px] sm:text-[19px] font-bold tracking-tight text-[var(--text-primary)] truncate flex-1 min-w-0 px-1 ${
          rightAction ? 'text-left' : 'text-center'
        }`}
      >
        {title}
      </h1>
      <div className="shrink-0 min-w-[44px] flex items-center justify-end">{rightAction}</div>
    </header>
  );
}

export function CountUpRupees({
  amount,
  lang,
  className = '',
}: {
  amount: number;
  lang: Language;
  className?: string;
}) {
  const [display, setDisplay] = useState(amount);
  const prevRef = useRef(amount);

  useEffect(() => {
    const start = prevRef.current;
    const end = amount;
    if (start === end) return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(end);
      prevRef.current = end;
      return;
    }
    const duration = 260;
    const startTime = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + (end - start) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = end;
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [amount]);

  return <span className={`tabular-nums ${className}`}>{formatRupees(display, lang)}</span>;
}

export function EmptyState({
  title,
  hint,
  actionLabel,
  onAction,
  icon = <BookOpen className="w-6 h-6" strokeWidth={1.7} />,
}: {
  title: string;
  hint?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-10 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-[var(--bg-tile)] text-[var(--text-secondary)] mb-4">
        {icon}
      </div>
      <p className="text-base font-semibold text-[var(--text-primary)]">{title}</p>
      {hint && <p className="text-sm text-[var(--text-secondary)] mt-1.5 max-w-xs leading-relaxed">{hint}</p>}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 min-h-[48px] px-6 rounded-xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-sm font-semibold active:scale-[0.98] transition-transform whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
