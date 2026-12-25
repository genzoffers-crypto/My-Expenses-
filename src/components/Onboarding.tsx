import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Check, Cloud, Store, Wallet } from 'lucide-react';
import type { AppSettings, Language } from '../types';
import { fromDevanagariDigits } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { useFirebase } from './FirebaseProvider';

const LANG_OPTIONS: { code: Language; native: string; sub: string }[] = [
  { code: 'ne', native: 'नेपाली', sub: 'Nepali' },
  { code: 'hi', native: 'हिन्दी', sub: 'Hindi' },
  { code: 'en', native: 'English', sub: 'English' },
];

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
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [openingRaw, setOpeningRaw] = useState('');
  const [khataLang, setKhataLang] = useState<Language>('ne');
  const [signingIn, setSigningIn] = useState(false);

  const s = getStrings(lang);

  const handleLangPick = (next: Language) => {
    setLang(next);
    setKhataLang(next);
    onSelectLang(next);
  };

  const buildPatch = (): Partial<AppSettings> => {
    const cleanNum = Number(fromDevanagariDigits(openingRaw).replace(/[^\d]/g, '')) || 0;
    return {
      language: lang,
      khataEntryLanguage: khataLang,
      shopName: shopName.trim(),
      ownerName: ownerName.trim(),
      openingBalance: Math.max(0, Math.round(cleanNum)),
    };
  };

  const handleFinishOffline = () => {
    onComplete(buildPatch());
  };

  const handleFinishGoogle = async () => {
    setSigningIn(true);
    try {
      await signIn();
      onComplete(buildPatch());
    } finally {
      setSigningIn(false);
    }
  };

  const totalSteps = 4;

  return (
    <div className="min-h-dvh bg-[#FFFFFF] dark:bg-[#0D0D10] text-[#111113] dark:text-[#F4F4F6] flex flex-col">
      {/* Top Minimal Progress Bar */}
      <div className="w-full max-w-md mx-auto px-5 pt-5 pb-2 flex items-center justify-between gap-3">
        <div className="w-10 shrink-0">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((prev) => Math.max(0, prev - 1))}
              aria-label={s.backBtn}
              className="w-10 h-10 rounded-xl bg-[#F4F4F5] dark:bg-[#1C1C21] flex items-center justify-center text-[#111113] dark:text-[#F4F4F6]"
            >
              <ArrowLeft className="w-5 h-5" strokeWidth={2} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-1 justify-center" aria-label={`Step ${step + 1} of ${totalSteps}`}>
          {Array.from({ length: totalSteps }).map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all ${
                idx === step
                  ? 'w-7 bg-[#111113] dark:bg-[#F4F4F6]'
                  : idx < step
                  ? 'w-3 bg-[#15803D]'
                  : 'w-3 bg-[#E4E4E7] dark:bg-[#2A2A32]'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={handleFinishOffline}
          className="text-[13px] font-semibold text-[#5E5E66] dark:text-[#A1A1AA] px-2 py-2 min-h-[40px] whitespace-nowrap"
        >
          {s.onbSkip}
        </button>
      </div>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-md mx-auto px-6 pt-6 pb-8 flex flex-col justify-between">
        <div>
          {step === 0 && (
            <div className="space-y-7">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#111113] dark:bg-[#F4F4F6] text-white dark:text-[#111113] flex items-center justify-center">
                  <BookOpen className="w-6 h-6" strokeWidth={2} />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-[#15803D] dark:text-[#22C55E] tracking-tight">
                    {s.appName}
                  </p>
                  <h1 className="text-[28px] font-extrabold tracking-tight leading-tight mt-1">
                    {s.onbWelcomeTitle}
                  </h1>
                  <p className="text-[15px] text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed mt-1.5">
                    {s.onbWelcomeSub}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {LANG_OPTIONS.map((opt) => {
                  const active = lang === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => handleLangPick(opt.code)}
                      className={`w-full min-h-[62px] px-4 rounded-2xl border flex items-center justify-between text-left transition-colors ${
                        active
                          ? 'border-[#111113] dark:border-[#F4F4F6] bg-[#FAFAFB] dark:bg-[#17171B]'
                          : 'border-[#E5E5E9] dark:border-[#26262E] bg-transparent hover:bg-[#FAFAFB] dark:hover:bg-[#141418]'
                      }`}
                    >
                      <div>
                        <p className="text-[17px] font-bold leading-tight">{opt.native}</p>
                        <p className="text-[12.5px] text-[#5E5E66] dark:text-[#A1A1AA] mt-0.5">{opt.sub}</p>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                          active
                            ? 'bg-[#111113] dark:bg-[#F4F4F6] border-transparent text-white dark:text-[#111113]'
                            : 'border-[#D4D4D8] dark:border-[#3F3F46]'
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
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#F4F4F5] dark:bg-[#1C1C21] text-[#111113] dark:text-[#F4F4F6] flex items-center justify-center">
                  <Store className="w-6 h-6" strokeWidth={2} />
                </div>
                <div>
                  <h1 className="text-[28px] font-extrabold tracking-tight leading-tight">
                    {s.onbShopStepTitle}
                  </h1>
                  <p className="text-[15px] text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed mt-1.5">
                    {s.onbShopStepSub}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <label className="block">
                  <span className="text-[13px] font-semibold text-[#3F3F46] dark:text-[#D4D4D8] block mb-1.5">
                    {s.shopName}
                  </span>
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder={s.onbShopNamePlaceholder}
                    className="w-full min-h-[52px] px-4 rounded-xl border border-[#E5E5E9] dark:border-[#2A2A32] bg-[#FAFAFB] dark:bg-[#16161A] text-[16px] font-medium focus:outline-none focus:border-[#111113] dark:focus:border-[#F4F4F6]"
                  />
                </label>

                <label className="block">
                  <span className="text-[13px] font-semibold text-[#3F3F46] dark:text-[#D4D4D8] block mb-1.5">
                    {s.ownerName}
                  </span>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder={s.onbOwnerNamePlaceholder}
                    className="w-full min-h-[52px] px-4 rounded-xl border border-[#E5E5E9] dark:border-[#2A2A32] bg-[#FAFAFB] dark:bg-[#16161A] text-[16px] font-medium focus:outline-none focus:border-[#111113] dark:focus:border-[#F4F4F6]"
                  />
                </label>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-7">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#F4F4F5] dark:bg-[#1C1C21] text-[#111113] dark:text-[#F4F4F6] flex items-center justify-center">
                  <Wallet className="w-6 h-6" strokeWidth={2} />
                </div>
                <div>
                  <h1 className="text-[28px] font-extrabold tracking-tight leading-tight">
                    {s.onbBalanceStepTitle}
                  </h1>
                  <p className="text-[15px] text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed mt-1.5">
                    {s.onbBalanceStepSub}
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                <label className="block">
                  <span className="text-[13px] font-semibold text-[#3F3F46] dark:text-[#D4D4D8] block mb-1.5">
                    {s.openingBalance}
                  </span>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[19px] font-bold text-[#5E5E66] dark:text-[#A1A1AA]">
                      रु
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={openingRaw}
                      onChange={(e) => setOpeningRaw(e.target.value)}
                      placeholder="0"
                      className="w-full min-h-[56px] pl-12 pr-4 rounded-xl border border-[#E5E5E9] dark:border-[#2A2A32] bg-[#FAFAFB] dark:bg-[#16161A] text-[22px] font-bold tabular-nums focus:outline-none focus:border-[#111113] dark:focus:border-[#F4F4F6]"
                    />
                  </div>
                  <span className="text-[12.5px] text-[#5E5E66] dark:text-[#A1A1AA] block mt-1.5">
                    {s.onbBalanceHint}
                  </span>
                </label>

                <div className="space-y-2">
                  <span className="text-[13px] font-semibold text-[#3F3F46] dark:text-[#D4D4D8] block">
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
                          className={`min-h-[46px] rounded-xl border text-[14px] font-semibold transition-colors ${
                            active
                              ? 'bg-[#111113] dark:bg-[#F4F4F6] text-white dark:text-[#111113] border-transparent'
                              : 'bg-[#FAFAFB] dark:bg-[#16161A] border-[#E5E5E9] dark:border-[#2A2A32] text-[#3F3F46] dark:text-[#D4D4D8]'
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
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#F4F4F5] dark:bg-[#1C1C21] text-[#111113] dark:text-[#F4F4F6] flex items-center justify-center">
                  <Cloud className="w-6 h-6" strokeWidth={2} />
                </div>
                <div>
                  <h1 className="text-[28px] font-extrabold tracking-tight leading-tight">
                    {s.onbAccountStepTitle}
                  </h1>
                  <p className="text-[15px] text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed mt-1.5">
                    {s.onbAccountStepSub}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5E5E9] dark:border-[#26262E] divide-y divide-[#E5E5E9] dark:divide-[#26262E]">
                <div className="px-4 py-3.5 flex items-center justify-between text-[14px]">
                  <span className="text-[#5E5E66] dark:text-[#A1A1AA]">{s.shopName}</span>
                  <span className="font-semibold">{shopName.trim() || s.defaultShopLabel}</span>
                </div>
                <div className="px-4 py-3.5 flex items-center justify-between text-[14px]">
                  <span className="text-[#5E5E66] dark:text-[#A1A1AA]">{s.openingBalance}</span>
                  <span className="font-semibold tabular-nums">
                    रु {Math.max(0, Math.round(Number(fromDevanagariDigits(openingRaw).replace(/[^\d]/g, '')) || 0)).toLocaleString()}
                  </span>
                </div>
                <div className="px-4 py-3.5 flex items-center justify-between text-[14px]">
                  <span className="text-[#5E5E66] dark:text-[#A1A1AA]">{s.khataEntryLang}</span>
                  <span className="font-semibold">
                    {LANG_OPTIONS.find((o) => o.code === khataLang)?.native || 'नेपाली'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Primary CTA */}
        <div className="pt-8 space-y-2.5">
          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => prev + 1)}
              className="w-full min-h-[54px] rounded-2xl bg-[#111113] dark:bg-[#F4F4F6] text-white dark:text-[#111113] text-[16px] font-bold active:scale-[0.99] transition-transform"
            >
              {s.onbContinue}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleFinishOffline}
                className="w-full min-h-[54px] rounded-2xl bg-[#111113] dark:bg-[#F4F4F6] text-white dark:text-[#111113] text-[16px] font-bold active:scale-[0.99] transition-transform"
              >
                {s.onbStartOffline}
              </button>
              {!user && (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={handleFinishGoogle}
                  className="w-full min-h-[50px] rounded-2xl border border-[#E5E5E9] dark:border-[#2A2A32] bg-transparent text-[#111113] dark:text-[#F4F4F6] text-[14.5px] font-semibold disabled:opacity-50"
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
