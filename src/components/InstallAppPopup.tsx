import React, { useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import type { Language } from '../types';
import { usePWAInstall } from '../hooks/usePWA';
import { BrandLogo } from './UI';

const DISMISS_KEY = 'dukaan_khata_install_dismissed_at';

const COPY = {
  ne: {
    title: 'दुकान खाता फोनमा राख्नुहोस्',
    subtitle: 'मोबाइल एप जस्तै पूरा स्क्रिनमा खुल्छ र इन्टरनेट बिना पनि चल्छ।',
    installNow: 'एप इन्स्टल गर्नुहोस्',
    later: 'अहिले होइन',
    gotIt: 'बुझें',
    close: 'बन्द गर्नुहोस्',
    iosStep1: 'तलको Share (साझा) बटन थिच्नुहोस्।',
    iosStep2: 'Add to Home Screen छान्नुहोस्।',
    androidStep1: 'ब्राउजरको माथिल्लो ⋮ मेनु थिच्नुहोस्।',
    androidStep2: 'Install app वा Add to Home screen छान्नुहोस्।',
  },
  hi: {
    title: 'दुकान खाता फोन में रखें',
    subtitle: 'मोबाइल ऐप की तरह फुल स्क्रीन में खुलेगा और बिना इंटरनेट के भी चलेगा।',
    installNow: 'ऐप इंस्टॉल करें',
    later: 'अभी नहीं',
    gotIt: 'समझ गया',
    close: 'बंद करें',
    iosStep1: 'नीचे Share बटन दबाएं।',
    iosStep2: 'Add to Home Screen चुनें।',
    androidStep1: 'ब्राउज़र के ऊपर ⋮ मेनू दबाएं।',
    androidStep2: 'Install app या Add to Home screen चुनें।',
  },
  en: {
    title: 'Install Dukaan Khata',
    subtitle: 'Opens full-screen like a phone app and works completely offline.',
    installNow: 'Install App',
    later: 'Not now',
    gotIt: 'Got it',
    close: 'Close',
    iosStep1: 'Tap the Share button in your Safari toolbar.',
    iosStep2: 'Scroll down and tap Add to Home Screen.',
    androidStep1: 'Tap the ⋮ menu in the top corner of Chrome.',
    androidStep2: 'Choose Install app or Add to Home screen.',
  },
} as const;

export function InstallAppPopup({
  lang,
  readyToPrompt,
  forceOpen,
  onCloseForce,
}: {
  lang: Language;
  readyToPrompt: boolean;
  forceOpen?: boolean;
  onCloseForce?: () => void;
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [installing, setInstalling] = useState(false);

  const t = COPY[lang];

  const isOpen = !isInstalled && Boolean(forceOpen);
  if (!isOpen) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore
    }
    onCloseForce?.();
  };

  const handleInstall = async () => {
    if (!isInstallable) return;
    setInstalling(true);
    const accepted = await install();
    setInstalling(false);
    if (accepted) {
      onCloseForce?.();
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/55 p-4 pb-6 animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.title}
        className="w-full max-w-sm rounded-[28px] bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] shadow-2xl p-5 space-y-4 animate-sheet-up"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <BrandLogo size={54} />
            <div className="min-w-0">
              <h2 className="text-[18px] font-bold leading-tight text-[var(--text-primary)]">
                {t.title}
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1 leading-snug">
                {t.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label={t.close}
            className="w-9 h-9 rounded-full bg-[var(--bg-tile)] flex items-center justify-center shrink-0 text-[var(--text-secondary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isInstallable ? (
          <div className="space-y-2 pt-1">
            <button
              type="button"
              disabled={installing}
              onClick={handleInstall}
              className="w-full min-h-[52px] rounded-2xl bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] text-[15px] font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <Download className="w-5 h-5" />
              <span>{t.installNow}</span>
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="w-full min-h-[44px] rounded-2xl text-[14px] font-semibold text-[var(--text-secondary)]"
            >
              {t.later}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] p-3.5 space-y-2.5 text-[13.5px] text-[var(--text-primary)]">
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0 mt-0.5">
                  {isIOS ? (
                    <Share className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                  ) : (
                    <MoreVertical className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                  )}
                </span>
                <span className="leading-snug">{isIOS ? t.iosStep1 : t.androidStep1}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0 mt-0.5">
                  <Smartphone className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                </span>
                <span className="leading-snug">{isIOS ? t.iosStep2 : t.androidStep2}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={dismiss}
              className="w-full min-h-[48px] rounded-2xl bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] text-[15px] font-bold active:scale-[0.98] transition-transform"
            >
              {t.gotIt}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
