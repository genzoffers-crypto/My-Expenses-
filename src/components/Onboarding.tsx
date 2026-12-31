import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Plus, X } from 'lucide-react';
import type { AppSettings, CustomBook, Language } from '../types';
import { addCustomBook, CURRENCY_PRESETS, getCurrencyPreset } from '../utils/books';
import { formatNumber, formatRupees, fromDevanagariDigits, setActiveCurrency } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { useFirebase } from './FirebaseProvider';

const LANG_OPTIONS: { code: Language; native: string; latin: string }[] = [
  { code: 'ne', native: 'नेपाली', latin: 'Nepali' },
  { code: 'hi', native: 'हिन्दी', latin: 'Hindi' },
  { code: 'en', native: 'English', latin: 'English' },
];

const QUICK_OPENING_AMOUNTS = [0, 1000, 5000, 10000];

const BOOK_SUGGESTIONS: Record<Language, Array<{ id: string; label: string }>> = {
  ne: [
    { id: 'shop', label: 'पसल' },
    { id: 'home', label: 'घर' },
    { id: 'personal', label: 'व्यक्तिगत' },
    { id: 'business', label: 'व्यवसाय' },
    { id: 'farm', label: 'खेती' },
    { id: 'rental', label: 'भाडा' },
  ],
  hi: [
    { id: 'shop', label: 'दुकान' },
    { id: 'home', label: 'घर' },
    { id: 'personal', label: 'व्यक्तिगत' },
    { id: 'business', label: 'व्यापार' },
    { id: 'farm', label: 'खेती' },
    { id: 'rental', label: 'किराया' },
  ],
  en: [
    { id: 'shop', label: 'Shop' },
    { id: 'home', label: 'Home' },
    { id: 'personal', label: 'Personal' },
    { id: 'business', label: 'Business' },
    { id: 'farm', label: 'Farm' },
    { id: 'rental', label: 'Rental' },
  ],
};

export function Onboarding({
  initialLang,
  onSelectLang,
  onComplete,
}: {
  initialLang: Language;
  onSelectLang: (lang: Language) => void;
  onComplete: (patch?: Partial<AppSettings>) => void;
}) {
  const { signIn, user } = useFirebase();
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState<Language>(initialLang);
  const [currencyCode, setCurrencyCode] = useState<string>(initialLang === 'en' ? 'USD' : initialLang === 'hi' ? 'INR' : 'NPR');
  const [selectedBooks, setSelectedBooks] = useState<CustomBook[]>(() => {
    const sInit = getStrings(initialLang);
    return [
      { id: 'shop', name: sInit.shop, isDefault: true },
      { id: 'home', name: sInit.homeScope, isDefault: true },
    ];
  });
  const [customBookInput, setCustomBookInput] = useState('');
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [openingRaw, setOpeningRaw] = useState('');
  const [khataLang, setKhataLang] = useState<Language>(initialLang);
  const [signingIn, setSigningIn] = useState(false);

  const s = getStrings(lang);
  const ks = getStrings(khataLang);
  const activeCurrency = getCurrencyPreset(currencyCode);
  const totalSteps = 4;
  const parsedOpening = Math.max(0, Math.round(Number(fromDevanagariDigits(openingRaw).replace(/[^\d]/g, '')) || 0));

  const handleLangPick = (next: Language) => {
    setLang(next);
    setKhataLang(next);
    setActiveCurrency(currencyCode, getCurrencyPreset(currencyCode).symbol);
    // Refresh default unedited book names when switching onboarding language
    const nextStrings = getStrings(next);
    const allDefaults = BOOK_SUGGESTIONS[next];
    setSelectedBooks((prev) =>
      prev.map((b) => {
        if (b.id === 'shop') return { ...b, name: nextStrings.shop };
        if (b.id === 'home') return { ...b, name: nextStrings.homeScope };
        const matched = allDefaults.find((d) => d.id === b.id);
        return matched ? { ...b, name: matched.label } : b;
      })
    );
    onSelectLang(next);
  };

  const handleCurrencyPick = (code: string) => {
    setCurrencyCode(code);
    const preset = getCurrencyPreset(code);
    setActiveCurrency(preset.code, preset.symbol);
  };

  const toggleSuggestedBook = (id: string, label: string) => {
    setSelectedBooks((prev) => {
      const exists = prev.some((b) => b.id === id);
      if (exists) {
        if (prev.length <= 1) return prev;
        return prev.filter((b) => b.id !== id);
      }
      return [...prev, { id, name: label, isDefault: id === 'shop' || id === 'home' }];
    });
  };

  const handleAddCustomBook = () => {
    const res = addCustomBook(selectedBooks, customBookInput);
    if (!res.created) return;
    setSelectedBooks(res.books);
    setCustomBookInput('');
  };

  const buildPatch = (): Partial<AppSettings> => ({
    language: lang,
    khataEntryLanguage: khataLang,
    currencyCode: activeCurrency.code,
    currencySymbol: activeCurrency.symbol,
    books: selectedBooks,
    shopName: shopName.trim(),
    ownerName: ownerName.trim(),
    openingBalance: parsedOpening,
  });

  const handleFinishOffline = () => {
    setActiveCurrency(activeCurrency.code, activeCurrency.symbol);
    onComplete(buildPatch());
  };

  const handleFinishGoogle = async () => {
    setSigningIn(true);
    try {
      await signIn();
      setActiveCurrency(activeCurrency.code, activeCurrency.symbol);
      onComplete(buildPatch());
    } finally {
      setSigningIn(false);
    }
  };

  const progressPct = ((step + 1) / totalSteps) * 100;

  return (
    <div className="min-h-dvh bg-[#F6F7F9] dark:bg-[#0C0C0E] text-[#09090B] dark:text-[#F4F4F5] flex flex-col">
      {/* Razor-thin top progress line */}
      <div className="w-full h-[3px] bg-[#E4E4E7] dark:bg-[#222227]">
        <div
          className="h-full bg-[#09090B] dark:bg-[#F4F4F5] transition-all duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Minimal Header */}
      <header className="w-full max-w-md mx-auto px-5 pt-4 pb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => Math.max(0, prev - 1))}
              aria-label={s.backBtn}
              className="w-9 h-9 -ml-1.5 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" strokeWidth={2} />
            </button>
          ) : (
            <span className="text-[14px] font-bold tracking-tight truncate">{s.appName}</span>
          )}
        </div>

        <span className="text-[12px] font-semibold tabular-nums text-[#71717A] tracking-wider">
          {formatNumber(step + 1, lang)} / {formatNumber(totalSteps, lang)}
        </span>

        <button
          type="button"
          onClick={handleFinishOffline}
          className="text-[13px] font-semibold text-[#52525B] dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-white px-1 py-1.5 whitespace-nowrap"
        >
          {s.onbSkip}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-md mx-auto px-6 pt-6 pb-safe flex flex-col justify-between">
        <div className="animate-fade-in" key={step}>
          {step === 0 && (
            <div className="space-y-8">
              <div className="space-y-2.5">
                <h1 className="text-[34px] font-extrabold tracking-[-0.03em] leading-[1.08]">
                  {s.onbWelcomeTitle}
                </h1>
                <p className="text-[15.5px] text-[#52525B] dark:text-[#A1A1AA] leading-relaxed max-w-[30ch]">
                  {s.onbWelcomeSub}
                </p>
              </div>

              {/* Clean ledger-style hairline rows */}
              <div className="border-y border-[#DCDCE1] dark:border-[#26262C] divide-y divide-[#DCDCE1] dark:divide-[#26262C]">
                {LANG_OPTIONS.map((opt) => {
                  const active = lang === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => handleLangPick(opt.code)}
                      className="w-full py-4.5 px-1 flex items-center justify-between text-left active:opacity-70 transition-opacity"
                    >
                      <div className="flex items-baseline gap-2.5 min-w-0">
                        <span
                          className={`text-[21px] font-bold tracking-tight ${
                            active ? 'text-[#09090B] dark:text-white' : 'text-[#52525B] dark:text-[#A1A1AA]'
                          }`}
                        >
                          {opt.native}
                        </span>
                        {opt.latin !== opt.native && (
                          <span className="text-[13px] font-medium text-[#71717A]">{opt.latin}</span>
                        )}
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                          active
                            ? 'bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B]'
                            : 'border border-[#C7C7CE] dark:border-[#3F3F46]'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-7">
              <div className="space-y-2">
                <h1 className="text-[30px] font-extrabold tracking-[-0.03em] leading-[1.1]">
                  {lang === 'ne'
                    ? 'के-के को हिसाब राख्ने?'
                    : lang === 'hi'
                    ? 'क्या-क्या हिसाब रखना है?'
                    : 'What do you want to track?'}
                </h1>
                <p className="text-[14.5px] text-[#52525B] dark:text-[#A1A1AA] leading-relaxed">
                  {s.booksHint}
                </p>
              </div>

              {/* Currency */}
              <div className="space-y-2">
                <span className="text-[12.5px] font-semibold text-[#52525B] dark:text-[#A1A1AA] block">
                  {s.currencyLabel}
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {CURRENCY_PRESETS.map((c) => {
                    const active = c.code === currencyCode;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => handleCurrencyPick(c.code)}
                        className={`min-h-[38px] px-3.5 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                          active
                            ? 'bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] border-transparent'
                            : 'bg-white dark:bg-[#18181B] border-[#E4E4E7] dark:border-[#27272A] text-[#52525B] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Suggested Books */}
              <div className="space-y-2.5">
                <span className="text-[12.5px] font-semibold text-[#52525B] dark:text-[#A1A1AA] block">
                  {s.booksTitle}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {BOOK_SUGGESTIONS[lang].map((opt) => {
                    const selected = selectedBooks.some((b) => b.id === opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleSuggestedBook(opt.id, opt.label)}
                        className={`min-h-[44px] px-3.5 rounded-xl text-[14px] font-semibold flex items-center justify-between border transition-colors ${
                          selected
                            ? 'bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] border-transparent'
                            : 'bg-white dark:bg-[#18181B] border-[#E4E4E7] dark:border-[#27272A] text-[#52525B] dark:text-[#A1A1AA]'
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {selected && <Check className="w-4 h-4 shrink-0" strokeWidth={2.6} />}
                      </button>
                    );
                  })}
                </div>

                {/* Custom books added by user */}
                {selectedBooks.some((b) => !BOOK_SUGGESTIONS[lang].some((sOpt) => sOpt.id === b.id)) && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedBooks
                      .filter((b) => !BOOK_SUGGESTIONS[lang].some((sOpt) => sOpt.id === b.id))
                      .map((b) => (
                        <span
                          key={b.id}
                          className="inline-flex items-center gap-1.5 min-h-[32px] px-3 rounded-lg bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[13px] font-semibold"
                        >
                          <span>{b.name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedBooks((prev) => (prev.length > 1 ? prev.filter((x) => x.id !== b.id) : prev))
                            }
                            aria-label={s.delete}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={customBookInput}
                    onChange={(e) => setCustomBookInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomBook();
                      }
                    }}
                    placeholder={s.newBookPlaceholder}
                    className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#18181B] border border-[#E4E4E7] dark:border-[#27272A] text-[14px]"
                  />
                  <button
                    type="button"
                    disabled={!customBookInput.trim()}
                    onClick={handleAddCustomBook}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[13.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-35"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{s.addBookBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div className="space-y-2">
                <h1 className="text-[30px] font-extrabold tracking-[-0.03em] leading-[1.1]">
                  {s.onbBalanceStepTitle}
                </h1>
                <p className="text-[14.5px] text-[#52525B] dark:text-[#A1A1AA] leading-relaxed">
                  {s.onbBalanceStepSub}
                </p>
              </div>

              <div className="space-y-5">
                <label className="block">
                  <span className="text-[12.5px] font-semibold text-[#52525B] dark:text-[#A1A1AA] block mb-1">
                    {s.ownerName}
                  </span>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder={s.onbOwnerNamePlaceholder}
                    className="w-full py-2.5 bg-transparent border-b-2 border-[#D4D4D8] dark:border-[#32323A] text-[19px] font-bold text-[#09090B] dark:text-white placeholder:text-[#A1A1AA] dark:placeholder:text-[#52525B] focus:outline-none focus:border-[#09090B] dark:focus:border-[#F4F4F5] transition-colors"
                  />
                </label>

                <label className="block">
                  <span className="text-[12.5px] font-semibold text-[#52525B] dark:text-[#A1A1AA] block mb-1">
                    {s.shopName}
                  </span>
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder={s.onbShopNamePlaceholder}
                    className="w-full py-2.5 bg-transparent border-b-2 border-[#D4D4D8] dark:border-[#32323A] text-[19px] font-bold text-[#09090B] dark:text-white placeholder:text-[#A1A1AA] dark:placeholder:text-[#52525B] focus:outline-none focus:border-[#09090B] dark:focus:border-[#F4F4F5] transition-colors"
                  />
                </label>

                <div>
                  <span className="text-[12.5px] font-semibold text-[#52525B] dark:text-[#A1A1AA] block mb-1">
                    {s.openingBalance}
                  </span>
                  <div className="flex items-baseline gap-2 border-b-2 border-[#09090B] dark:border-[#F4F4F5] pb-1.5">
                    <span className="text-[20px] font-bold text-[#71717A]">{activeCurrency.code}</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={openingRaw}
                      onChange={(e) => setOpeningRaw(e.target.value)}
                      placeholder="0"
                      className="w-full bg-transparent text-[32px] font-extrabold tabular-nums tracking-tight text-[#09090B] dark:text-white placeholder:text-[#C4C4CC] dark:placeholder:text-[#3F3F46] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 mt-2.5 overflow-x-auto no-scrollbar">
                    {QUICK_OPENING_AMOUNTS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setOpeningRaw(amt === 0 ? '' : String(amt))}
                        className={`min-h-[34px] px-3 rounded-lg text-[12.5px] font-semibold tabular-nums whitespace-nowrap border transition-colors ${
                          parsedOpening === amt
                            ? 'bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] border-transparent'
                            : 'bg-white dark:bg-[#18181B] border-[#E4E4E7] dark:border-[#27272A] text-[#52525B] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {formatRupees(amt, lang)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <span className="text-[12.5px] font-semibold text-[#52525B] dark:text-[#A1A1AA] block">
                    {s.khataEntryLang}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {LANG_OPTIONS.map((opt) => {
                      const active = khataLang === opt.code;
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => setKhataLang(opt.code)}
                          className={`min-h-[42px] rounded-xl text-[13.5px] font-semibold border whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] border-transparent'
                              : 'bg-white dark:bg-[#18181B] border-[#E4E4E7] dark:border-[#27272A] text-[#52525B] dark:text-[#A1A1AA]'
                          }`}
                        >
                          {opt.native}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-7">
              <div className="space-y-2.5">
                <h1 className="text-[32px] font-extrabold tracking-[-0.03em] leading-[1.1]">
                  {s.onbAccountStepTitle}
                </h1>
                <p className="text-[15.5px] text-[#52525B] dark:text-[#A1A1AA] leading-relaxed">
                  {s.onbAccountStepSub}
                </p>
              </div>

              {/* Authentic mini Khata Copy preview reflecting user's own global setup */}
              <div className="khata-paper rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-black/15 dark:border-white/15 bg-[#FAFAFB] dark:bg-white/[0.03] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[16px] font-extrabold tracking-tight truncate">
                      {shopName.trim() || selectedBooks[0]?.name || s.defaultShopLabel}
                    </p>
                    {ownerName.trim() && (
                      <p className="text-[12px] text-[#52525B] dark:text-[#A1A1AA] truncate">{ownerName.trim()}</p>
                    )}
                  </div>
                  <span className="text-[12px] font-semibold text-[#15803D] dark:text-[#22C55E] whitespace-nowrap">
                    {activeCurrency.code}
                  </span>
                </div>
                <div className="divide-y divide-black/10 dark:divide-white/10 text-[13.5px]">
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="text-[#52525B] dark:text-[#A1A1AA]">{s.booksTitle}</span>
                    <span className="font-semibold text-right truncate max-w-[180px]">
                      {selectedBooks.map((b) => b.name).join(', ')}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="text-[#52525B] dark:text-[#A1A1AA]">{ks.openingBalance}</span>
                    <span className="font-bold tabular-nums">{formatRupees(parsedOpening, khataLang)}</span>
                  </div>
                  <div className="px-4 py-2.5 grid grid-cols-[1fr_auto] items-center text-[12px] text-[#71717A] bg-[#F7F7F8] dark:bg-white/[0.02]">
                    <span>{ks.note}</span>
                    <span>{ks.amount}</span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between text-[#A1A1AA]">
                    <span>{ks.simpleCashLeft}</span>
                    <span className="font-semibold tabular-nums text-[#09090B] dark:text-[#F4F4F5]">
                      {formatRupees(parsedOpening, khataLang)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Primary CTA */}
        <div className="pt-8 pb-4 space-y-2.5">
          {step < totalSteps - 1 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => prev + 1)}
              className="w-full min-h-[54px] rounded-2xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[16px] font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform whitespace-nowrap"
            >
              <span>{s.onbContinue}</span>
              <ArrowRight className="w-4.5 h-4.5 shrink-0" strokeWidth={2.2} />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleFinishOffline}
                className="w-full min-h-[54px] rounded-2xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[16px] font-bold active:scale-[0.99] transition-transform whitespace-nowrap"
              >
                {s.onbStartOffline}
              </button>
              {!user && (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={handleFinishGoogle}
                  className="w-full min-h-[48px] rounded-2xl border border-[#D4D4D8] dark:border-[#32323A] bg-transparent text-[#09090B] dark:text-[#F4F4F5] text-[14.5px] font-semibold disabled:opacity-50 whitespace-nowrap"
                >
                  {s.signInGoogle}
                </button>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
