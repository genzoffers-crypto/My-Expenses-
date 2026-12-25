import React, { useMemo, useState } from 'react';
import {
  Camera,
  CloudUpload,
  History,
  Mic,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ActivityLogItem, Language } from '../types';
import { filterActivities, groupActivitiesByDay, type ActivityFilter } from '../utils/activityLog';
import { adToBs, formatBsShort, formatNumber, formatRupees } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { EmptyState, TopHeader } from './UI';

function ActivityIcon({ item }: { item: ActivityLogItem }) {
  if (item.action === 'entry_restored') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[#0E7A4A]/12 text-[#0E7A4A] dark:text-[#2EB872] flex items-center justify-center shrink-0">
        <RotateCcw className="w-4 h-4" strokeWidth={2} />
      </span>
    );
  }
  if (item.category === 'deleted') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[#C0322B]/12 text-[#C0322B] dark:text-[#EE6C68] flex items-center justify-center shrink-0">
        <Trash2 className="w-4 h-4" strokeWidth={2} />
      </span>
    );
  }
  if (item.category === 'edited') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[#D97706]/12 text-[#B45309] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
        <Pencil className="w-4 h-4" strokeWidth={2} />
      </span>
    );
  }
  if (item.category === 'ai' || item.source === 'ai') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[var(--bg-tile)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
        <Sparkles className="w-4 h-4" strokeWidth={2} />
      </span>
    );
  }
  if (item.category === 'settings') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[var(--bg-tile)] text-[var(--text-secondary)] flex items-center justify-center shrink-0">
        <Settings className="w-4 h-4" strokeWidth={2} />
      </span>
    );
  }
  if (item.category === 'backup') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[var(--bg-tile)] text-[var(--text-secondary)] flex items-center justify-center shrink-0">
        <CloudUpload className="w-4 h-4" strokeWidth={2} />
      </span>
    );
  }
  if (item.source === 'voice') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[#0E7A4A]/12 text-[#0E7A4A] dark:text-[#2EB872] flex items-center justify-center shrink-0">
        <Mic className="w-4 h-4" strokeWidth={2} />
      </span>
    );
  }
  if (item.source === 'camera' || item.source === 'upload') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[#0E7A4A]/12 text-[#0E7A4A] dark:text-[#2EB872] flex items-center justify-center shrink-0">
        <Camera className="w-4 h-4" strokeWidth={2} />
      </span>
    );
  }
  return (
    <span className="w-9 h-9 rounded-lg bg-[#0E7A4A]/12 text-[#0E7A4A] dark:text-[#2EB872] flex items-center justify-center shrink-0">
      <Plus className="w-4 h-4" strokeWidth={2.2} />
    </span>
  );
}

function formatClockTime(ts: number, lang: Language): string {
  const dt = new Date(ts);
  const zero = lang === 'en' ? '0' : '०';
  const hh = formatNumber(dt.getHours(), lang).padStart(2, zero);
  const mm = formatNumber(dt.getMinutes(), lang).padStart(2, zero);
  return `${hh}:${mm}`;
}

const SETTING_LABELS: Record<string, { ne: string; hi: string; en: string }> = {
  language: { ne: 'भाषा', hi: 'भाषा', en: 'Language' },
  khataEntryLanguage: { ne: 'खाता लेख्ने भाषा', hi: 'खाता भाषा', en: 'Khata Language' },
  theme: { ne: 'थिम र रंग', hi: 'थीम', en: 'Theme' },
  largeText: { ne: 'ठूलो अक्षर', hi: 'बड़े अक्षर', en: 'Large Text' },
  shopName: { ne: 'पसलको नाम', hi: 'दुकान का नाम', en: 'Shop Name' },
  ownerName: { ne: 'धनीको नाम', hi: 'मालिक का नाम', en: 'Owner Name' },
  shopPhone: { ne: 'फोन नम्बर', hi: 'फ़ोन नंबर', en: 'Phone' },
  shopAddress: { ne: 'ठेगाना', hi: 'पता', en: 'Address' },
  avatarDataUrl: { ne: 'प्रोफाइल फोटो', hi: 'प्रोफ़ाइल फ़ोटो', en: 'Profile Photo' },
  openingBalance: { ne: 'सुरुको नगद', hi: 'शुरुआती नकद', en: 'Opening Balance' },
  ai: { ne: 'एआई सेटिङ', hi: 'एआई सेटिंग', en: 'AI Settings' },
  queue: { ne: 'आवाज र फोटो नियम', hi: 'आवाज़ और फ़ोटो नियम', en: 'Queue Settings' },
  reminders: { ne: 'सम्झना समय', hi: 'रिमाइंडर', en: 'Reminders' },
  pinEnabled: { ne: 'सुरक्षा ताल्चा', hi: 'सुरक्षा ताला', en: 'PIN Lock' },
  pinCode: { ne: 'ताल्चा अंक', hi: 'पिन', en: 'PIN' },
  pinHash: { ne: 'ताल्चा अंक', hi: 'पिन', en: 'PIN' },
  pinSalt: { ne: 'ताल्चा अंक', hi: 'पिन', en: 'PIN' },
};

const AI_ACTION_LABELS: Record<string, { ne: string; hi: string; en: string }> = {
  undo: { ne: 'फिर्ता गरियो', hi: 'वापस किया', en: 'Undo' },
  redo: { ne: 'फेरि राखियो', hi: 'दोबारा किया', en: 'Redo' },
  new_chat: { ne: 'नयाँ कुराकानी सुरु', hi: 'नई बातचीत शुरू', en: 'New chat' },
  open_add_entry: { ne: 'हिसाब थप्ने खोलियो', hi: 'नई प्रविष्टि खोली', en: 'Opened Add Entry' },
  open_capture: { ne: 'क्यामेरा वा आवाज खोलियो', hi: 'कैमरा या आवाज़ खोली', en: 'Opened capture' },
  set_theme: { ne: 'थिम बदलियो', hi: 'थीम बदली गई', en: 'Changed theme' },
  set_language: { ne: 'भाषा बदलियो', hi: 'भाषा बदली गई', en: 'Changed language' },
  set_khata_language: { ne: 'खाता लेख्ने भाषा बदलियो', hi: 'खाता भाषा बदली गई', en: 'Changed khata language' },
  set_large_text: { ne: 'अक्षरको साइज बदलियो', hi: 'अक्षर आकार बदला', en: 'Changed text size' },
  set_ai_auto_accept: { ne: 'स्वत: सेभ नियम बदलियो', hi: 'ऑटो-सेव नियम बदला', en: 'Updated auto-save' },
  set_shop_details: { ne: 'पसलको विवरण अपडेट', hi: 'दुकान विवरण अपडेट', en: 'Updated shop details' },
  set_opening_balance: { ne: 'सुरुको नगद अपडेट', hi: 'शुरुआती नकद अपडेट', en: 'Updated opening balance' },
  set_daily_reminder: { ne: 'दैनिक सम्झना अपडेट', hi: 'दैनिक रिमाइंडर अपडेट', en: 'Updated daily reminder' },
  set_budget: { ne: 'खर्च सीमा अपडेट', hi: 'बजट सीमा अपडेट', en: 'Updated budget' },
  add_goal: { ne: 'नयाँ बचत लक्ष्य थपियो', hi: 'बचत लक्ष्य जोड़ा', en: 'Added savings goal' },
  add_recurring: { ne: 'नियमित खर्च थपियो', hi: 'नियमित खर्च जोड़ा', en: 'Added recurring expense' },
  close_day: { ne: 'दिनको हिसाब बन्द', hi: 'दिन का हिसाब बंद', en: 'Closed today' },
  remove_demo: { ne: 'उदाहरण हटाइयो', hi: 'उदाहरण हटाए गए', en: 'Removed sample entries' },
  restore_entry: { ne: 'रद्दीबाट फिर्ता ल्याइयो', hi: 'रीसायकल बिन से वापस', en: 'Restored entry' },
  navigate: { ne: 'पेज खोलियो', hi: 'पेज खोला गया', en: 'Opened screen' },
  delete_entry: { ne: 'हटाउने पुष्टि मागियो', hi: 'हटाने की पुष्टि मांगी', en: 'Requested delete' },
  edit_entry: { ne: 'हिसाब सच्याइयो', hi: 'हिसाब बदला गया', en: 'Edited entry' },
  record_repayment: { ne: 'उधारी तिरेको टिपियो', hi: 'उधार भुगतान जोड़ा', en: 'Recorded repayment' },
};

function formatActivityDetail(item: ActivityLogItem, lang: Language): string {
  const raw = (item.detail || '').trim();
  if (!raw) return '';
  if (item.action === 'settings_changed') {
    const labels = raw
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((key) => SETTING_LABELS[key]?.[lang] || key);
    return Array.from(new Set(labels)).join(', ');
  }
  if (item.action.startsWith('ai_') && AI_ACTION_LABELS[raw]) {
    return AI_ACTION_LABELS[raw][lang];
  }
  return raw;
}

export function ActivityLogScreen({
  items,
  lang,
  onClear,
  onBack,
}: {
  items: ActivityLogItem[];
  lang: Language;
  onClear: () => void;
  onBack: () => void;
}) {
  const s = getStrings(lang);
  const [filter, setFilter] = useState<ActivityFilter>('all');

  const filters: { id: ActivityFilter; label: string }[] = [
    { id: 'all', label: s.filterAll },
    { id: 'added', label: s.activityFilterAdded },
    { id: 'edited', label: s.activityFilterEdited },
    { id: 'deleted', label: s.activityFilterDeleted },
    { id: 'settings', label: s.activityFilterSettings },
    { id: 'ai', label: s.activityFilterAi },
  ];

  const filtered = useMemo(() => filterActivities(items, filter), [items, filter]);
  const grouped = useMemo(() => groupActivitiesByDay(filtered), [filtered]);

  return (
    <div className="min-h-dvh pb-[120px] bg-[var(--bg-canvas)] text-[var(--text-primary)] animate-fade-in">
      <div className="max-w-lg lg:max-w-3xl mx-auto">
        <TopHeader
          title={s.activityLogTitle}
          onBack={onBack}
          backLabel={s.backBtn}
          rightAction={
            items.length > 0 ? (
              <button
                type="button"
                onClick={onClear}
                className="min-h-[38px] px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] font-semibold text-[var(--accent-red)] whitespace-nowrap"
              >
                {s.activityClear}
              </button>
            ) : undefined
          }
        />

        <div className="px-4 space-y-4">
          <p className="text-[13px] text-[var(--text-secondary)] px-0.5">{s.activityLogSubtitle}</p>

          {/* Rectangular filter tabs */}
          <div className="-mx-4 px-4 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5 pb-1">
              {filters.map((f) => {
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={`min-h-[36px] px-3.5 rounded-lg text-[12.5px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      active
                        ? 'bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] border-transparent'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {grouped.length === 0 ? (
            <EmptyState
              title={s.activityEmpty}
              icon={<History className="w-6 h-6" />}
            />
          ) : (
            <div className="space-y-4">
              {grouped.map((g) => {
                const bs = adToBs(g.dayKey);
                return (
                  <section key={g.dayKey} className="space-y-2">
                    <h2 className="text-[12.5px] font-bold text-[var(--text-secondary)] px-1">
                      {formatBsShort(bs, lang)}
                    </h2>
                    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                      {g.items.map((item) => (
                        <div key={item.id} className="px-3.5 py-3 flex items-start gap-3">
                          <ActivityIcon item={item} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                                {item.title}
                              </p>
                              {typeof item.amount === 'number' && (
                                <span
                                  className={`text-[13.5px] font-bold tabular-nums shrink-0 ${
                                    item.category === 'deleted'
                                      ? 'text-[var(--accent-red)]'
                                      : 'text-[var(--text-primary)]'
                                  }`}
                                >
                                  {formatRupees(item.amount, lang)}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-0.5">
                              <p className="text-[12px] text-[var(--text-secondary)] truncate">
                                {formatActivityDetail(item, lang)}
                              </p>
                              <span className="text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                                {formatClockTime(item.createdAt, lang)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
