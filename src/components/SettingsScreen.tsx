import React, { useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Bot,
  Calculator,
  Camera,
  ChevronRight,
  Cloud,
  CloudOff,
  Database,
  RefreshCw,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  HelpCircle,
  History,
  Info,
  KeyRound,
  Lock,
  Mic,
  Printer,
  Repeat,
  Shield,
  Store,
  SunMoon,
  Target,
  Trash2,
  Type,
  Upload,
  Wallet,
} from 'lucide-react';
import type {
  AIProviderId,
  AppRoute,
  AppSettings,
  AppStateData,
  CategoryBudget,
  CategoryId,
  ExpenseCategory,
  Language,
  QuickTemplate,
  RecurringItem,
  SavingsGoal,
  SettingsSection,
  ThemeMode,
} from '../types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../types';
import { usePWAInstall } from '../hooks/usePWA';
import { testAIKey } from '../utils/aiClient';
import { AI_PROVIDER_PRESETS, formatModelCapabilities, getModelsByCapability, getProviderPreset } from '../utils/aiProviders';
import { addCustomBook, CURRENCY_PRESETS, getBooks, getCurrencyPreset, removeBook, renameBook } from '../utils/books';
import { formatNumber, formatRupees, getAccountingAdDate, getTodayBS, setActiveCurrency } from '../utils/bsCalendar';
import { getStrings } from '../utils/i18n';
import { buildCsvFromEntries, getCashInHand, getTodayTotal } from '../utils/ledger';
import { getDisplayShopName, localizeText } from '../utils/localizeText';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendPhoneNotification,
  type NotificationPermState,
} from '../utils/notifications';
import { generatePinSalt, hashPin } from '../utils/security';
import { triggerDownload } from '../utils/shareImage';
import { ConfirmActionModal } from './ConfirmActionModal';
import { useFirebase } from './FirebaseProvider';
import { InstallAppPopup } from './InstallAppPopup';
import { ShopAvatar, ToggleSwitch, TopHeader } from './UI';

export function SettingsScreen({
  state,
  section,
  onSetSection,
  onBack,
  onUpdateSettings,
  onUpdateBudgets,
  onAddGoal,
  onDeleteGoal,
  onAddRecurring,
  onToggleRecurring,
  onPostDueRecurring,
  onAddTemplate,
  onDeleteTemplate,
  onRestoreBackup,
  onSyncCloudNow,
  onNavigate,
  onToast,
}: {
  state: AppStateData;
  section: SettingsSection;
  onSetSection: (sec: SettingsSection) => void;
  onBack: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateBudgets: (budgets: CategoryBudget[]) => void;
  onAddGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  onDeleteGoal: (id: string) => void;
  onAddRecurring: (item: Omit<RecurringItem, 'id'>) => void;
  onToggleRecurring: (id: string) => void;
  onPostDueRecurring: () => number;
  onAddTemplate: (tpl: Omit<QuickTemplate, 'id'>) => void;
  onDeleteTemplate: (id: string) => void;
  onRestoreBackup: (json: unknown, mode: 'replace' | 'merge') => boolean;
  onSyncCloudNow?: () => Promise<boolean | void>;
  onNavigate: (route: AppRoute) => void;
  onToast: (msg: string) => void;
}) {
  const s = getStrings(state.settings.language);
  const lang = state.settings.language;
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { user, syncStatus, signIn, signOut } = useFirebase();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermState>(() => getNotificationPermission());

  // AI key test state
  const [testingKey, setTestingKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<string>('');

  // In-app confirmation dialog state
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [pendingGoalDelete, setPendingGoalDelete] = useState<{ id: string; title: string } | null>(null);

  // PIN setup state
  const [pinDraft, setPinDraft] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinErr, setPinErr] = useState('');

  // Money helpers forms
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [newRecTitle, setNewRecTitle] = useState('');
  const [newRecAmount, setNewRecAmount] = useState('');
  const [newRecCat, setNewRecCat] = useState<ExpenseCategory>('rent');
  const [newRecDay, setNewRecDay] = useState('1');
  const [newTplLabel, setNewTplLabel] = useState('');
  const [newTplAmount, setNewTplAmount] = useState('');
  const [newTplType, setNewTplType] = useState<'income' | 'expense'>('income');
  const [newBookName, setNewBookName] = useState('');
  const currentBooks = getBooks(state.settings, lang);
  const currentCurrency = getCurrencyPreset(state.settings.currencyCode);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const restoreModeRef = useRef<'replace' | 'merge'>('merge');

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        // Center-crop square
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        onUpdateSettings({ avatarDataUrl: dataUrl });
        onToast(s.photoUpdated);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const rowClass =
    'w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-tile)] transition-colors';
  const iconBoxClass =
    'w-10 h-10 rounded-xl bg-[var(--bg-tile)] text-[var(--text-primary)] flex items-center justify-center shrink-0';

  if (section !== 'root') {
    const subTitleMap: Record<Exclude<SettingsSection, 'root'>, string> = {
      shop: s.shopDetails,
      ai: s.aiSettings,
      queue: s.queueSettings,
      helpers: s.moneyHelpers,
      reminders: s.reminders,
      security: s.pinLock,
      backup: s.backupRestore,
      help: s.helpTips,
      about: s.about,
    };

    return (
      <div className="min-h-dvh pb-[112px] bg-[var(--bg-canvas)] text-[var(--text-primary)] animate-fade-in">
        <div className="max-w-lg lg:max-w-3xl mx-auto">
          <TopHeader title={subTitleMap[section]} onBack={() => onSetSection('root')} backLabel={s.backBtn} />

          <div className="px-4 space-y-4">
            {section === 'shop' && (
              <div className="space-y-4">
                {/* Custom Profile Photo Card */}
                <div className="rounded-3xl card-clean p-5 flex items-center gap-4">
                  <ShopAvatar
                    name={localizeText(state.settings.ownerName, lang) || s.appName}
                    avatarUrl={state.settings.avatarDataUrl}
                    size="xl"
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <p className="text-[15px] font-bold text-[var(--text-primary)]">{s.profilePhoto}</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-transform"
                      >
                        <Camera className="w-4 h-4 shrink-0" />
                        <span>{s.changePhoto}</span>
                      </button>
                      {state.settings.avatarDataUrl && (
                        <button
                          type="button"
                          onClick={() => onUpdateSettings({ avatarDataUrl: undefined })}
                          className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-tile)] text-[var(--accent-red)] text-[13px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{s.removeProfilePhoto}</span>
                        </button>
                      )}
                    </div>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </div>
                </div>

                <div className="rounded-3xl card-clean p-5 space-y-4">
                  {[
                    { key: 'shopName', label: s.shopName, value: state.settings.shopName },
                    { key: 'ownerName', label: s.ownerName, value: state.settings.ownerName },
                    { key: 'shopPhone', label: s.shopPhone, value: state.settings.shopPhone },
                    { key: 'shopAddress', label: s.shopAddress, value: state.settings.shopAddress },
                  ].map((f) => (
                    <label key={f.key} className="block">
                      <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">{f.label}</span>
                      <input
                        type="text"
                        value={f.value}
                        onChange={(e) => onUpdateSettings({ [f.key]: e.target.value } as Partial<AppSettings>)}
                        className="w-full min-h-[48px] px-4 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
                      />
                    </label>
                  ))}
                </div>

                {/* Global Currency Selector */}
                <div className="rounded-3xl card-clean p-5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-[var(--bg-tile)] flex items-center justify-center shrink-0">
                        <Globe className="w-4.5 h-4.5" strokeWidth={1.85} />
                      </span>
                      <span className="text-[15px] font-bold truncate">{s.currencyLabel}</span>
                    </div>
                    <select
                      aria-label={s.currencyLabel}
                      value={currentCurrency.code}
                      onChange={(e) => {
                        const preset = getCurrencyPreset(e.target.value);
                        setActiveCurrency(preset.code, preset.symbol);
                        onUpdateSettings({ currencyCode: preset.code, currencySymbol: preset.symbol });
                      }}
                      className="min-h-[42px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px] font-semibold text-[var(--text-primary)] cursor-pointer shrink-0"
                    >
                      {CURRENCY_PRESETS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* My Books / Accounts Manager (Unlimited customizable books) */}
                <div className="rounded-3xl card-clean p-5 space-y-3.5">
                  <div>
                    <h3 className="text-[15.5px] font-bold text-[var(--text-primary)]">{s.booksTitle}</h3>
                    <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">{s.booksHint}</p>
                  </div>

                  <div className="space-y-2">
                    {currentBooks.map((book) => (
                      <div key={book.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={book.name}
                          aria-label={book.name}
                          onChange={(e) => {
                            const updated = renameBook(currentBooks, book.id, e.target.value);
                            onUpdateSettings({ books: updated });
                          }}
                          className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14.5px] font-medium text-[var(--text-primary)]"
                        />
                        {currentBooks.length > 1 && (
                          <button
                            type="button"
                            aria-label={`${s.delete} ${book.name}`}
                            onClick={() => {
                              const res = removeBook(currentBooks, book.id);
                              if (!res.ok) {
                                onToast(s.minOneBookToast);
                                return;
                              }
                              onUpdateSettings({ books: res.books });
                              onToast(s.bookRemovedToast);
                            }}
                            className="w-11 h-11 rounded-xl bg-red-500/10 text-[var(--accent-red)] flex items-center justify-center shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={newBookName}
                      onChange={(e) => setNewBookName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter') return;
                        e.preventDefault();
                        const res = addCustomBook(currentBooks, newBookName);
                        if (!res.created) return;
                        onUpdateSettings({ books: res.books });
                        setNewBookName('');
                        onToast(s.bookAddedToast);
                      }}
                      placeholder={s.newBookPlaceholder}
                      className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14.5px] text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      disabled={!newBookName.trim()}
                      onClick={() => {
                        const res = addCustomBook(currentBooks, newBookName);
                        if (!res.created) return;
                        onUpdateSettings({ books: res.books });
                        setNewBookName('');
                        onToast(s.bookAddedToast);
                      }}
                      className="min-h-[44px] px-4 rounded-xl bg-[#18181B] dark:bg-[#F4F4F6] text-white dark:text-[#111113] text-[13.5px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-35"
                    >
                      {s.addBookBtn}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {section === 'ai' && (
              <div className="space-y-4">
                <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
                  <div className="px-4 py-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold">{s.aiEnable}</p>
                      <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                        {lang === 'en'
                          ? 'Reads bill photos, audio clips, and chat questions'
                          : lang === 'hi'
                          ? 'बिल फोटो, आवाज़ और चैट सवाल पढ़ता है'
                          : 'बिल फोटो, आवाज र कुराकानी बुझ्छ'}
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={state.settings.ai.enabled}
                      label={s.aiEnable}
                      onChange={(enabled) => onUpdateSettings({ ai: { ...state.settings.ai, enabled } })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="px-1">
                    <p className="text-[13px] font-bold text-[var(--text-secondary)] uppercase tracking-wide">
                      {s.aiAutoAcceptGroup}
                    </p>
                    <p className="text-[12.5px] text-[var(--text-muted)] mt-1 leading-snug">
                      {s.aiAutoAcceptHint}
                    </p>
                  </div>
                  <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                      <span className="text-[15px] font-medium">{s.aiAutoAcceptChat}</span>
                      <ToggleSwitch
                        checked={Boolean(state.settings.ai.autoAccept)}
                        label={s.aiAutoAcceptChat}
                        onChange={(autoAccept) => onUpdateSettings({ ai: { ...state.settings.ai, autoAccept } })}
                      />
                    </div>
                    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                      <span className="text-[15px] font-medium">{s.aiAutoAcceptVoice}</span>
                      <ToggleSwitch
                        checked={Boolean(state.settings.ai.autoAcceptVoice)}
                        label={s.aiAutoAcceptVoice}
                        onChange={(autoAcceptVoice) =>
                          onUpdateSettings({ ai: { ...state.settings.ai, autoAcceptVoice } })
                        }
                      />
                    </div>
                    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                      <span className="text-[15px] font-medium">{s.aiAutoAcceptCamera}</span>
                      <ToggleSwitch
                        checked={Boolean(state.settings.ai.autoAcceptCamera)}
                        label={s.aiAutoAcceptCamera}
                        onChange={(autoAcceptCamera) =>
                          onUpdateSettings({ ai: { ...state.settings.ai, autoAcceptCamera } })
                        }
                      />
                    </div>
                    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                      <span className="text-[15px] font-medium">{s.aiAutoAcceptUpload}</span>
                      <ToggleSwitch
                        checked={Boolean(state.settings.ai.autoAcceptUpload)}
                        label={s.aiAutoAcceptUpload}
                        onChange={(autoAcceptUpload) =>
                          onUpdateSettings({ ai: { ...state.settings.ai, autoAcceptUpload } })
                        }
                      />
                    </div>
                  </div>
                </div>

                {(() => {
                  const aiCfg = state.settings.ai;
                  const primaryPreset = getProviderPreset(aiCfg.provider);
                  const backupPreset = getProviderPreset(aiCfg.backupProvider || 'openai');
                  return (
                    <>
                      <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                        <div className="px-4 py-3 flex items-center justify-between gap-3 min-h-[58px]">
                          <span className="text-[15px] font-medium whitespace-nowrap">{s.aiProvider}</span>
                          <select
                            aria-label={s.aiProvider}
                            value={aiCfg.provider}
                            onChange={(e) => {
                              const nextId = e.target.value as AIProviderId;
                              const nextPreset = getProviderPreset(nextId);
                              onUpdateSettings({
                                ai: {
                                  ...aiCfg,
                                  provider: nextId,
                                  model: nextPreset.defaultModel,
                                  photoModel: nextPreset.defaultPhotoModel || '',
                                  audioModel: nextPreset.defaultAudioModel || '',
                                  endpointUrl: nextPreset.defaultEndpoint,
                                },
                              });
                              setKeyStatus('');
                            }}
                            className="min-w-[148px] bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-lg px-3 py-2 text-[14px] font-semibold text-[var(--text-primary)] min-h-[40px] cursor-pointer"
                          >
                            {AI_PROVIDER_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="px-4 py-3 flex items-center justify-between gap-3 min-h-[58px]">
                          <span className="text-[15px] font-medium whitespace-nowrap">{s.aiModel}</span>
                          {primaryPreset.modelCatalog.length > 0 ? (
                            <select
                              aria-label={s.aiModel}
                              value={aiCfg.model || primaryPreset.defaultModel}
                              onChange={(e) => onUpdateSettings({ ai: { ...aiCfg, model: e.target.value } })}
                              className="max-w-[232px] min-w-0 bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-lg px-2.5 py-2 text-[13px] font-semibold text-[var(--text-primary)] min-h-[40px] cursor-pointer"
                            >
                              {getModelsByCapability(primaryPreset, 'text').length > 0 && (
                                <optgroup label={s.aiCapText}>
                                  {getModelsByCapability(primaryPreset, 'text').map((m) => (
                                    <option key={`t-${m.id}`} value={m.id}>
                                      {m.label} ({formatModelCapabilities(m.capabilities)})
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                              {getModelsByCapability(primaryPreset, 'photo').some((m) => !m.capabilities.includes('text')) && (
                                <optgroup label={s.aiCapPhoto}>
                                  {getModelsByCapability(primaryPreset, 'photo')
                                    .filter((m) => !m.capabilities.includes('text'))
                                    .map((m) => (
                                      <option key={`p-${m.id}`} value={m.id}>
                                        {m.label}
                                      </option>
                                    ))}
                                </optgroup>
                              )}
                              {getModelsByCapability(primaryPreset, 'audio').some((m) => !m.capabilities.includes('text')) && (
                                <optgroup label={s.aiCapAudio}>
                                  {getModelsByCapability(primaryPreset, 'audio')
                                    .filter((m) => !m.capabilities.includes('text'))
                                    .map((m) => (
                                      <option key={`a-${m.id}`} value={m.id}>
                                        {m.label}
                                      </option>
                                    ))}
                                </optgroup>
                              )}
                            </select>
                          ) : (
                            <input
                              type="text"
                              aria-label={s.aiModel}
                              value={aiCfg.model || primaryPreset.defaultModel}
                              onChange={(e) => onUpdateSettings({ ai: { ...aiCfg, model: e.target.value } })}
                              className="max-w-[232px] w-full bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-lg px-3 py-2 text-[13px] font-medium text-[var(--text-primary)] min-h-[40px]"
                            />
                          )}
                        </div>

                        {getModelsByCapability(primaryPreset, 'photo').length > 0 && (
                          <div className="px-4 py-3 flex items-center justify-between gap-3 min-h-[56px]">
                            <span className="text-[14.5px] font-medium whitespace-nowrap">{s.aiPhotoModel}</span>
                            <select
                              aria-label={s.aiPhotoModel}
                              value={aiCfg.photoModel || primaryPreset.defaultPhotoModel || primaryPreset.defaultModel}
                              onChange={(e) => onUpdateSettings({ ai: { ...aiCfg, photoModel: e.target.value } })}
                              className="max-w-[232px] min-w-0 bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-lg px-2.5 py-2 text-[13px] font-semibold text-[var(--text-primary)] min-h-[40px] cursor-pointer"
                            >
                              {getModelsByCapability(primaryPreset, 'photo').map((m) => (
                                <option key={`ph-${m.id}`} value={m.id}>
                                  {m.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {getModelsByCapability(primaryPreset, 'audio').length > 0 && (
                          <div className="px-4 py-3 flex items-center justify-between gap-3 min-h-[56px]">
                            <span className="text-[14.5px] font-medium whitespace-nowrap">{s.aiAudioModel}</span>
                            <select
                              aria-label={s.aiAudioModel}
                              value={aiCfg.audioModel || primaryPreset.defaultAudioModel || primaryPreset.defaultModel}
                              onChange={(e) => onUpdateSettings({ ai: { ...aiCfg, audioModel: e.target.value } })}
                              className="max-w-[232px] min-w-0 bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-lg px-2.5 py-2 text-[13px] font-semibold text-[var(--text-primary)] min-h-[40px] cursor-pointer"
                            >
                              {getModelsByCapability(primaryPreset, 'audio').map((m) => (
                                <option key={`au-${m.id}`} value={m.id}>
                                  {m.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="p-4 space-y-3">
                          <label className="block">
                            <span className="text-[12.5px] font-medium text-[var(--text-secondary)] block mb-1">
                              {s.aiApiKey}
                            </span>
                            <input
                              type="password"
                              autoComplete="off"
                              value={aiCfg.apiKey}
                              onChange={(e) => onUpdateSettings({ ai: { ...aiCfg, apiKey: e.target.value } })}
                              placeholder="••••••••"
                              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px]"
                            />
                            <span className="text-[11.5px] text-[var(--text-muted)] block mt-1">{s.aiKeyOwnHint}</span>
                          </label>
                          {aiCfg.provider !== 'gemini' && (
                            <label className="block">
                              <span className="text-[12.5px] font-medium text-[var(--text-secondary)] block mb-1">
                                {s.aiEndpointLabel}
                              </span>
                              <input
                                type="url"
                                value={aiCfg.endpointUrl || primaryPreset.defaultEndpoint}
                                onChange={(e) => onUpdateSettings({ ai: { ...aiCfg, endpointUrl: e.target.value } })}
                                className="w-full min-h-[44px] px-3.5 rounded-lg bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[13.5px]"
                              />
                            </label>
                          )}
                        </div>

                        <div className="p-4 space-y-2.5">
                          <button
                            type="button"
                            disabled={testingKey}
                            onClick={async () => {
                              setTestingKey(true);
                              setKeyStatus(s.aiTesting);
                              const res = await testAIKey(aiCfg);
                              setTestingKey(false);
                              setKeyStatus(res.ok ? s.aiKeySuccess : `${s.aiKeyFailed} (${res.message})`);
                            }}
                            className="w-full min-h-[44px] rounded-xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[14.5px] font-semibold disabled:opacity-50"
                          >
                            {testingKey ? s.aiTesting : s.aiTestKey}
                          </button>
                          {keyStatus && (
                            <p className="text-[12.5px] font-medium text-center text-[var(--text-secondary)]">
                              {keyStatus}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-[13px] font-semibold text-[var(--text-secondary)] px-1">{s.aiBackupModel}</h3>
                        <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                          <div className="px-4 py-3 flex items-center justify-between gap-3 min-h-[58px]">
                            <div className="min-w-0">
                              <span className="text-[15px] font-medium block">{s.aiBackupModel}</span>
                              <span className="text-[12px] text-[var(--text-muted)] block">{s.aiBackupHint}</span>
                            </div>
                            <ToggleSwitch
                              checked={Boolean(aiCfg.backupEnabled)}
                              label={s.aiBackupModel}
                              onChange={(backupEnabled) =>
                                onUpdateSettings({
                                  ai: {
                                    ...aiCfg,
                                    backupEnabled,
                                    backupProvider: aiCfg.backupProvider || (aiCfg.provider === 'gemini' ? 'openai' : 'gemini'),
                                    backupModel:
                                      aiCfg.backupModel ||
                                      getProviderPreset(aiCfg.backupProvider || (aiCfg.provider === 'gemini' ? 'openai' : 'gemini')).defaultModel,
                                  },
                                })
                              }
                            />
                          </div>

                          {aiCfg.backupEnabled && (
                            <>
                              <div className="px-4 py-3 flex items-center justify-between gap-3 min-h-[58px]">
                                <span className="text-[15px] font-medium whitespace-nowrap">{s.aiBackupProvider}</span>
                                <select
                                  aria-label={s.aiBackupProvider}
                                  value={backupPreset.id}
                                  onChange={(e) => {
                                    const nextId = e.target.value as AIProviderId;
                                    const nextPreset = getProviderPreset(nextId);
                                    onUpdateSettings({
                                      ai: {
                                        ...aiCfg,
                                        backupProvider: nextId,
                                        backupModel: nextPreset.defaultModel,
                                        backupEndpointUrl: nextPreset.defaultEndpoint,
                                      },
                                    });
                                  }}
                                  className="min-w-[148px] bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-lg px-3 py-2 text-[14px] font-semibold text-[var(--text-primary)] min-h-[40px] cursor-pointer"
                                >
                                  {AI_PROVIDER_PRESETS.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.label}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="px-4 py-3 flex items-center justify-between gap-3 min-h-[58px]">
                                <span className="text-[15px] font-medium whitespace-nowrap">{s.aiModel}</span>
                                {backupPreset.modelCatalog.length > 0 ? (
                                  <select
                                    aria-label={`${s.aiBackupModel} ${s.aiModel}`}
                                    value={aiCfg.backupModel || backupPreset.defaultModel}
                                    onChange={(e) => onUpdateSettings({ ai: { ...aiCfg, backupModel: e.target.value } })}
                                    className="max-w-[232px] min-w-0 bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-lg px-2.5 py-2 text-[13px] font-semibold text-[var(--text-primary)] min-h-[40px] cursor-pointer"
                                  >
                                    {backupPreset.modelCatalog.map((m) => (
                                      <option key={`bk-${m.id}`} value={m.id}>
                                        {m.label} ({formatModelCapabilities(m.capabilities)})
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <input
                                    type="text"
                                    aria-label={`${s.aiBackupModel} ${s.aiModel}`}
                                    value={aiCfg.backupModel || backupPreset.defaultModel}
                                    onChange={(e) => onUpdateSettings({ ai: { ...aiCfg, backupModel: e.target.value } })}
                                    className="max-w-[232px] w-full bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-lg px-3 py-2 text-[13px] font-medium text-[var(--text-primary)] min-h-[40px]"
                                  />
                                )}
                              </div>

                              <div className="p-4 space-y-3">
                                <label className="block">
                                  <span className="text-[12.5px] font-medium text-[var(--text-secondary)] block mb-1">
                                    {s.aiApiKey}
                                  </span>
                                  <input
                                    type="password"
                                    autoComplete="off"
                                    value={aiCfg.backupApiKey || ''}
                                    onChange={(e) => onUpdateSettings({ ai: { ...aiCfg, backupApiKey: e.target.value } })}
                                    placeholder="••••••••"
                                    className="w-full min-h-[44px] px-3.5 rounded-lg bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px]"
                                  />
                                </label>
                                {backupPreset.id !== 'gemini' && (
                                  <label className="block">
                                    <span className="text-[12.5px] font-medium text-[var(--text-secondary)] block mb-1">
                                      {s.aiEndpointLabel}
                                    </span>
                                    <input
                                      type="url"
                                      value={aiCfg.backupEndpointUrl || backupPreset.defaultEndpoint}
                                      onChange={(e) =>
                                        onUpdateSettings({ ai: { ...aiCfg, backupEndpointUrl: e.target.value } })
                                      }
                                      className="w-full min-h-[44px] px-3.5 rounded-lg bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[13.5px]"
                                    />
                                  </label>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {section === 'queue' && (
              <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <span className="text-[15px] font-medium">{s.autoSendOnline}</span>
                  <ToggleSwitch
                    checked={state.settings.queue.autoSendOnline}
                    label={s.autoSendOnline}
                    onChange={(autoSendOnline) => onUpdateSettings({ queue: { ...state.settings.queue, autoSendOnline } })}
                  />
                </div>
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <span className="text-[15px] font-medium">{s.autoSaveClear}</span>
                  <ToggleSwitch
                    checked={state.settings.queue.autoSaveClear}
                    label={s.autoSaveClear}
                    onChange={(autoSaveClear) => onUpdateSettings({ queue: { ...state.settings.queue, autoSaveClear } })}
                  />
                </div>
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <span className="text-[15px] font-medium">{s.scheduleTimer}</span>
                  <select
                    aria-label={s.scheduleTimer}
                    value={state.settings.queue.timerMinutes}
                    onChange={(e) =>
                      onUpdateSettings({ queue: { ...state.settings.queue, timerMinutes: Number(e.target.value) } })
                    }
                    className="bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-xl px-3 py-2 text-[14px] font-semibold min-h-[42px]"
                  >
                    <option value={0}>—</option>
                    <option value={5}>{formatNumber(5, lang)} min</option>
                    <option value={15}>{formatNumber(15, lang)} min</option>
                    <option value={30}>{formatNumber(30, lang)} min</option>
                  </select>
                </div>
              </div>
            )}

            {section === 'helpers' && (
              <div className="space-y-4">
                {/* Opening Balance & Day Close */}
                <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-4">
                  <label className="block">
                    <span className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
                      {s.openingBalance}
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={state.settings.openingBalance}
                      onChange={(e) => onUpdateSettings({ openingBalance: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                      className="w-full min-h-[48px] px-4 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[16px] font-bold tabular-nums"
                    />
                  </label>
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-hairline)]">
                    <div>
                      <p className="text-[13px] text-[var(--text-secondary)]">{s.cashInHand}</p>
                      <p className="text-[20px] font-bold tabular-nums">
                        {formatRupees(getCashInHand(state.entries, state.settings.openingBalance), lang)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const t = getTodayTotal(state.entries, getAccountingAdDate(), 'shop');
                        const bs = getTodayBS();
                        onUpdateSettings({
                          lastClosedBsDate: `${bs.year}-${bs.month}-${bs.day}`,
                          lastClosedTotal: t.net,
                        });
                        onToast(`${s.dayClosedToast}: ${formatRupees(t.net, lang)}`);
                      }}
                      className="min-h-[46px] px-4 rounded-xl bg-[var(--accent-forest)] text-white text-[14px] font-semibold"
                    >
                      {s.closeDayNow}
                    </button>
                  </div>
                </div>

                {/* Category Budgets */}
                <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-3">
                  <h3 className="text-[16px] font-bold">{s.budgets}</h3>
                  {EXPENSE_CATEGORIES.map((cat) => {
                    const current = state.budgets.find((b) => b.category === cat)?.limit || 0;
                    return (
                      <div key={cat} className="flex items-center justify-between gap-3">
                        <span className="text-[14px] text-[var(--text-primary)]">{s.categories[cat]}</span>
                        <input
                          type="number"
                          min="0"
                          aria-label={s.categories[cat]}
                          value={current || ''}
                          placeholder="0"
                          onChange={(e) => {
                            const lim = Math.max(0, Math.round(Number(e.target.value) || 0));
                            const next = state.budgets.filter((b) => b.category !== cat);
                            if (lim > 0) next.push({ category: cat, limit: lim });
                            onUpdateBudgets(next);
                          }}
                          className="w-28 min-h-[42px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-right text-[14px] font-semibold tabular-nums"
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Savings Goals */}
                <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-3">
                  <h3 className="text-[16px] font-bold">{s.goals}</h3>
                  {state.goals.map((g) => (
                    <div key={g.id} className="flex items-center justify-between gap-2 py-2 border-b border-[var(--border-hairline)] last:border-b-0">
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold truncate">{localizeText(g.title, lang)}</p>
                        <p className="text-[12px] text-[var(--text-muted)] tabular-nums">
                          {formatRupees(g.saved, lang)} / {formatRupees(g.target, lang)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingGoalDelete({ id: g.id, title: localizeText(g.title, lang) })}
                        className="text-[12px] font-semibold text-[var(--accent-red)] px-2 py-1"
                      >
                        {s.delete}
                      </button>
                    </div>
                  ))}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                    <input
                      type="text"
                      value={newGoalTitle}
                      onChange={(e) => setNewGoalTitle(e.target.value)}
                      placeholder={s.goalTitle}
                      className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px]"
                    />
                    <input
                      type="number"
                      value={newGoalTarget}
                      onChange={(e) => setNewGoalTarget(e.target.value)}
                      placeholder={s.goalTarget}
                      className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px] tabular-nums"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const target = Math.round(Number(newGoalTarget) || 0);
                      if (!newGoalTitle.trim() || target <= 0) return;
                      onAddGoal({ title: newGoalTitle.trim(), target, saved: 0, targetBsKey: '2083-12' });
                      setNewGoalTitle('');
                      setNewGoalTarget('');
                    }}
                    className="w-full min-h-[46px] rounded-xl bg-[var(--accent-forest)] text-white text-[14px] font-semibold"
                  >
                    {s.addGoal}
                  </button>
                </div>

                {/* Recurring Expenses */}
                <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[16px] font-bold">{s.recurring}</h3>
                    <button
                      type="button"
                      onClick={() => {
                        const count = onPostDueRecurring();
                        onToast(`${count} ${s.entrySaved}`);
                      }}
                      className="text-[13px] font-semibold text-[var(--accent-blue)]"
                    >
                      {s.postDueNow}
                    </button>
                  </div>
                  {state.recurring.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-3 py-1">
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold truncate">{localizeText(r.title, lang)}</p>
                        <p className="text-[12px] text-[var(--text-muted)] tabular-nums">
                          {formatRupees(r.amount, lang)} · {s.recurringDay} {formatNumber(r.dayOfMonth, lang)}
                        </p>
                      </div>
                      <ToggleSwitch checked={r.active} label={localizeText(r.title, lang)} onChange={() => onToggleRecurring(r.id)} />
                    </div>
                  ))}
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <input
                      type="text"
                      value={newRecTitle}
                      onChange={(e) => setNewRecTitle(e.target.value)}
                      placeholder={s.recurringTitle}
                      className="col-span-2 min-h-[44px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px]"
                    />
                    <input
                      type="number"
                      value={newRecAmount}
                      onChange={(e) => setNewRecAmount(e.target.value)}
                      placeholder={s.amount}
                      className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px] tabular-nums"
                    />
                    <input
                      type="number"
                      min="1"
                      max="28"
                      value={newRecDay}
                      onChange={(e) => setNewRecDay(e.target.value)}
                      placeholder={s.recurringDay}
                      className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px] tabular-nums"
                    />
                    <select
                      value={newRecCat}
                      onChange={(e) => setNewRecCat(e.target.value as ExpenseCategory)}
                      className="col-span-2 min-h-[44px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px]"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {s.categories[c]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const amt = Math.round(Number(newRecAmount) || 0);
                      if (!newRecTitle.trim() || amt <= 0) return;
                      onAddRecurring({
                        title: newRecTitle.trim(),
                        amount: amt,
                        category: newRecCat,
                        scope: 'shop',
                        dayOfMonth: Math.min(28, Math.max(1, Number(newRecDay) || 1)),
                        active: true,
                      });
                      setNewRecTitle('');
                      setNewRecAmount('');
                    }}
                    className="w-full min-h-[46px] rounded-xl bg-[var(--accent-forest)] text-white text-[14px] font-semibold"
                  >
                    {s.addRecurring}
                  </button>
                </div>

                {/* Quick Favorites Manager */}
                <div className="rounded-3xl card-clean p-5 space-y-3">
                  <h3 className="text-[16px] font-bold">{s.favorites}</h3>
                  {state.templates.length === 0 ? (
                    <p className="text-[13px] text-[var(--text-muted)]">{s.noFavoritesYet}</p>
                  ) : (
                    state.templates.map((tpl) => (
                      <div key={tpl.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-[var(--border-hairline)] last:border-b-0">
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold truncate">{localizeText(tpl.label, lang)}</p>
                          <p className="text-[12px] text-[var(--text-muted)] tabular-nums">
                            {tpl.type === 'expense' ? s.moneyOut : s.moneyIn} · {formatRupees(tpl.amount, lang)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteTemplate(tpl.id)}
                          aria-label={s.delete}
                          className="text-[12px] font-semibold text-[var(--accent-red)] px-2 py-1"
                        >
                          {s.delete}
                        </button>
                      </div>
                    ))
                  )}
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <input
                      type="text"
                      value={newTplLabel}
                      onChange={(e) => setNewTplLabel(e.target.value)}
                      placeholder={s.favoriteName}
                      className="col-span-2 min-h-[44px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px]"
                    />
                    <input
                      type="number"
                      value={newTplAmount}
                      onChange={(e) => setNewTplAmount(e.target.value)}
                      placeholder={s.amount}
                      className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px] tabular-nums"
                    />
                    <select
                      value={newTplType}
                      onChange={(e) => setNewTplType(e.target.value as 'income' | 'expense')}
                      className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px]"
                    >
                      <option value="income">{s.moneyIn}</option>
                      <option value="expense">{s.moneyOut}</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const amt = Math.round(Number(newTplAmount) || 0);
                      if (!newTplLabel.trim() || amt <= 0) return;
                      const cat: CategoryId = newTplType === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0];
                      onAddTemplate({
                        label: newTplLabel.trim(),
                        amount: amt,
                        type: newTplType,
                        scope: 'shop',
                        category: cat,
                      });
                      setNewTplLabel('');
                      setNewTplAmount('');
                    }}
                    className="w-full min-h-[46px] rounded-xl bg-[var(--accent-forest)] text-white text-[14px] font-semibold"
                  >
                    {s.addFavorite}
                  </button>
                </div>
              </div>
            )}

            {section === 'reminders' && (
              <div className="space-y-4">
                <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-lg bg-[var(--bg-tile)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                      <Bell className="w-5 h-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-bold">{s.phoneNotifsTitle}</p>
                      <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed mt-0.5">
                        {s.phoneNotifsHint}
                      </p>
                    </div>
                  </div>

                  {notifPerm === 'granted' && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <span className="text-[13px] font-semibold text-[var(--accent-blue)] flex-1">
                        {s.phoneNotifsOn}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          const sent = await sendPhoneNotification({
                            title: s.testNotifTitle,
                            body: s.testNotifBody,
                            tag: 'dukaan-khata-test',
                          });
                          onToast(sent ? s.testNotifSent : s.phoneNotifsBlocked);
                        }}
                        className="min-h-[42px] px-4 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[13.5px] font-semibold"
                      >
                        {s.sendTestNotif}
                      </button>
                    </div>
                  )}

                  {notifPerm === 'default' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await requestNotificationPermission();
                        setNotifPerm(res);
                        if (res === 'granted') {
                          await sendPhoneNotification({
                            title: s.testNotifTitle,
                            body: s.testNotifBody,
                            tag: 'dukaan-khata-welcome',
                          });
                          onToast(s.phoneNotifsOn);
                        } else if (res === 'denied') {
                          onToast(s.phoneNotifsBlocked);
                        }
                      }}
                      className="w-full min-h-[46px] rounded-xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[14px] font-semibold"
                    >
                      {s.enablePhoneNotifs}
                    </button>
                  )}

                  {notifPerm === 'denied' && (
                    <p className="text-[12.5px] text-[var(--accent-amber)] leading-relaxed">
                      {s.phoneNotifsBlocked}
                    </p>
                  )}

                  {notifPerm === 'unsupported' && (
                    <p className="text-[12.5px] text-[var(--text-muted)] leading-relaxed">
                      {s.phoneNotifsUnsupported}
                    </p>
                  )}
                </div>

                <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                {[
                  {
                    title: s.dailyReminder,
                    enabled: state.settings.reminders.dailyEnabled,
                    time: state.settings.reminders.dailyTime,
                    onToggle: (v: boolean) =>
                      onUpdateSettings({ reminders: { ...state.settings.reminders, dailyEnabled: v } }),
                    onTime: (t: string) =>
                      onUpdateSettings({ reminders: { ...state.settings.reminders, dailyTime: t } }),
                  },
                  {
                    title: s.udhariReminder,
                    enabled: state.settings.reminders.udhariEnabled,
                    time: state.settings.reminders.udhariTime,
                    onToggle: (v: boolean) =>
                      onUpdateSettings({ reminders: { ...state.settings.reminders, udhariEnabled: v } }),
                    onTime: (t: string) =>
                      onUpdateSettings({ reminders: { ...state.settings.reminders, udhariTime: t } }),
                  },
                  {
                    title: s.monthEndReminder,
                    enabled: state.settings.reminders.monthEndEnabled,
                    time: state.settings.reminders.monthEndTime,
                    onToggle: (v: boolean) =>
                      onUpdateSettings({ reminders: { ...state.settings.reminders, monthEndEnabled: v } }),
                    onTime: (t: string) =>
                      onUpdateSettings({ reminders: { ...state.settings.reminders, monthEndTime: t } }),
                  },
                ].map((rem) => (
                  <div key={rem.title} className="px-4 py-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[15px] font-semibold">{rem.title}</span>
                      <ToggleSwitch checked={rem.enabled} label={rem.title} onChange={rem.onToggle} />
                    </div>
                    {rem.enabled && (
                      <input
                        type="time"
                        value={rem.time}
                        aria-label={rem.title}
                        onChange={(e) => rem.onTime(e.target.value)}
                        className="min-h-[42px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[14px] tabular-nums"
                      />
                    )}
                  </div>
                ))}
                <div className="px-4 py-4 flex items-center justify-between gap-3">
                  <span className="text-[15px] font-semibold">{s.backupReminder}</span>
                  <ToggleSwitch
                    checked={state.settings.reminders.backupReminderEnabled}
                    label={s.backupReminder}
                    onChange={(v) =>
                      onUpdateSettings({ reminders: { ...state.settings.reminders, backupReminderEnabled: v } })
                    }
                  />
                </div>
                </div>
              </div>
            )}

            {section === 'security' && (
              <div className="space-y-4">
                <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-4">
                  <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">{s.privacyNote}</p>
                  <p className="text-[12.5px] font-medium text-[var(--text-muted)]">{s.pinAutoLockNote}</p>
                  {state.settings.pinEnabled ? (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ pinEnabled: false, pinCode: '', pinHash: undefined, pinSalt: undefined });
                        onToast(s.removePin);
                      }}
                      className="w-full min-h-[48px] rounded-2xl bg-red-500/15 text-[var(--accent-red)] font-semibold"
                    >
                      {s.removePin}
                    </button>
                  ) : (
                    <div className="space-y-3">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinDraft}
                        onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="••••"
                        className="w-full min-h-[48px] px-4 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-center text-xl tracking-[0.4em]"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinConfirm}
                        onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="••••"
                        className="w-full min-h-[48px] px-4 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-center text-xl tracking-[0.4em]"
                      />
                      {pinErr && <p className="text-[13px] text-[var(--accent-red)]">{pinErr}</p>}
                      <button
                        type="button"
                        onClick={async () => {
                          if (pinDraft.length !== 4 || pinDraft !== pinConfirm) {
                            setPinErr(s.pinMismatch);
                            return;
                          }
                          setPinErr('');
                          const salt = generatePinSalt();
                          const hash = await hashPin(pinDraft, salt);
                          onUpdateSettings({ pinEnabled: true, pinCode: '', pinHash: hash, pinSalt: salt });
                          setPinDraft('');
                          setPinConfirm('');
                          onToast(s.setPin);
                        }}
                        className="w-full min-h-[48px] rounded-2xl bg-[var(--accent-forest)] text-white font-semibold"
                      >
                        {s.setPin}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {section === 'backup' && (
              <div className="space-y-4">
                {/* Google Cloud Backup Card */}
                <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-lg bg-[var(--bg-tile)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                      {user ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-bold">{s.cloudBackup}</p>
                      <p className="text-[12.5px] text-[var(--text-secondary)] truncate">
                        {user
                          ? user.email || user.displayName || s.syncProtected
                          : s.cloudSignedOutHint}
                      </p>
                    </div>
                  </div>
                  {user ? (
                    <div className="space-y-2.5">
                      <p
                        className={`text-[12.5px] font-semibold ${
                          syncStatus === 'error'
                            ? 'text-[var(--accent-red)]'
                            : syncStatus === 'synced'
                            ? 'text-[var(--accent-green)]'
                            : syncStatus === 'syncing'
                            ? 'text-[var(--accent-blue)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {syncStatus === 'syncing'
                          ? s.syncingNow
                          : syncStatus === 'error'
                          ? s.syncError
                          : syncStatus === 'synced'
                          ? s.syncedJustNow
                          : s.syncProtected}
                      </p>
                      <p className="text-[12px] text-[var(--text-muted)]">{s.accountIsolatedNote}</p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={syncStatus === 'syncing'}
                          onClick={async () => {
                            if (onSyncCloudNow) {
                              const ok = await onSyncCloudNow();
                              onToast(ok === false ? s.syncError : s.syncedJustNow);
                            }
                          }}
                          className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[13.5px] font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                        >
                          <RefreshCw className={`w-4 h-4 shrink-0 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                          <span>{s.syncNow}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmLogout(true)}
                          className="flex-1 min-h-[46px] px-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[13.5px] font-semibold whitespace-nowrap"
                        >
                          {s.switchAccount}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        const signed = await signIn();
                        if (signed) onToast(s.syncProtected);
                      }}
                      className="w-full min-h-[48px] rounded-2xl bg-[var(--accent-forest)] text-white text-[14.5px] font-semibold"
                    >
                      {s.signInGoogle}
                    </button>
                  )}
                </div>

                <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-3">
                  <p className="text-[13px] text-[var(--text-secondary)]">{s.autoBackupNote}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
                      triggerDownload(blob, `dukaan-khata-backup-${getAccountingAdDate()}.json`);
                      onUpdateSettings({ reminders: { ...state.settings.reminders, lastBackupAt: Date.now() } });
                      onToast(s.backupDone);
                    }}
                    className="w-full min-h-[50px] px-4 rounded-2xl bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[14.5px] font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Download className="w-4.5 h-4.5 shrink-0" />
                    <span>{s.downloadBackup}</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        restoreModeRef.current = 'merge';
                        fileInputRef.current?.click();
                      }}
                      className="min-h-[48px] px-3 rounded-2xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[13.5px] font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Upload className="w-4 h-4 shrink-0" />
                      <span>{s.restoreMerge}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        restoreModeRef.current = 'replace';
                        fileInputRef.current?.click();
                      }}
                      className="min-h-[48px] px-3 rounded-2xl bg-[var(--bg-tile)] border border-[var(--border-hairline)] text-[13.5px] font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Database className="w-4 h-4 shrink-0" />
                      <span>{s.restoreReplace}</span>
                    </button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        try {
                          const parsed = JSON.parse(String(reader.result));
                          const ok = onRestoreBackup(parsed, restoreModeRef.current);
                          onToast(ok ? s.restoreDone : s.restoreError);
                        } catch {
                          onToast(s.restoreError);
                        }
                      };
                      reader.readAsText(file);
                      e.target.value = '';
                    }}
                  />
                </div>

                <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => {
                      const csv = buildCsvFromEntries(state.entries);
                      triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `dukaan-khata-${getAccountingAdDate()}.csv`);
                      onToast(s.backupDone);
                    }}
                    className={rowClass}
                  >
                    <div className="flex items-center gap-3">
                      <span className={iconBoxClass}>
                        <FileSpreadsheet className="w-5 h-5" />
                      </span>
                      <span className="text-[15px] font-medium">{s.exportCsv}</span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[var(--text-muted)]" />
                  </button>
                  <button type="button" onClick={() => window.print()} className={rowClass}>
                    <div className="flex items-center gap-3">
                      <span className={iconBoxClass}>
                        <Printer className="w-5 h-5" />
                      </span>
                      <span className="text-[15px] font-medium">{s.exportPdf}</span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[var(--text-muted)]" />
                  </button>
                </div>
              </div>
            )}

            {section === 'help' && (
              <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-4">
                {s.tips.map((tip, i) => (
                  <div key={i} className="pb-4 border-b last:border-b-0 last:pb-0 border-[var(--border-hairline)]">
                    <p className="text-[15px] leading-relaxed text-[var(--text-primary)]">
                      {formatNumber(i + 1, lang)}. {tip}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {section === 'about' && (
              <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 space-y-3 text-center">
                <h2 className="text-[22px] font-bold">{s.appName}</h2>
                <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">{s.privacyNote}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Root Settings Screen (Close clone of settings.jpg reference!)
  return (
    <div className="min-h-dvh pb-[112px] bg-[var(--bg-canvas)] text-[var(--text-primary)] animate-fade-in">
      <div className="max-w-lg lg:max-w-3xl mx-auto">
        <TopHeader title={s.settingsTitle} onBack={onBack} backLabel={s.backBtn} />

        <div className="px-4 space-y-6 pb-4">
          {/* Cloud Backup Status Card */}
          <div className="rounded-3xl card-clean p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || s.cloudBackup}
                  className="w-11 h-11 rounded-full object-cover border border-[var(--border-hairline)] shrink-0"
                />
              ) : (
                <span className="w-11 h-11 rounded-xl bg-[var(--bg-tile)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                  {user ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold truncate">
                  {user ? user.displayName || s.cloudBackup : s.cloudBackup}
                </p>
                <p className="text-[12.5px] text-[var(--text-secondary)] leading-snug">
                  {user
                    ? syncStatus === 'syncing'
                      ? s.syncingNow
                      : s.syncProtected
                    : s.cloudSignedOutHint}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (user) {
                  onSetSection('backup');
                } else {
                  const signed = await signIn();
                  if (signed) onToast(s.syncProtected);
                }
              }}
              className="min-h-[40px] px-4 rounded-lg bg-[#09090B] dark:bg-[#F4F4F5] text-white dark:text-[#09090B] text-[13px] font-semibold whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              {user ? s.syncNow : s.signInGoogle}
            </button>
          </div>

          {/* General Group */}
          <section>
            <h2 className="text-[13px] font-semibold text-[var(--text-secondary)] px-2 mb-2">{s.groupGeneral}</h2>
            <div className="rounded-3xl card-clean divide-y divide-[var(--border-hairline)] overflow-hidden">
              <button type="button" onClick={() => onSetSection('shop')} className={rowClass}>
                <div className="flex items-center gap-3.5 min-w-0">
                  <ShopAvatar
                    name={localizeText(state.settings.ownerName, lang) || s.appName}
                    avatarUrl={state.settings.avatarDataUrl}
                    size="sm"
                  />
                  <span className="text-[16px] font-medium truncate">{s.booksTitle}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[13px] text-[var(--text-muted)] max-w-[120px] truncate whitespace-nowrap">
                    {currentCurrency.code} · {getDisplayShopName(state.settings)}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                </div>
              </button>

              <button type="button" onClick={() => onSetSection('reminders')} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Bell className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.notifications}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>

              {/* Inline Appearance Selector */}
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <SunMoon className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.appearance}</span>
                </div>
                <select
                  aria-label={s.appearance}
                  value={state.settings.theme}
                  onChange={(e) => onUpdateSettings({ theme: e.target.value as ThemeMode })}
                  className="min-w-[124px] bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-xl px-3.5 py-2 text-[14px] font-semibold text-[var(--text-primary)] min-h-[42px] cursor-pointer"
                >
                  <option value="dark">{s.themeDark}</option>
                  <option value="light">{s.themeLight}</option>
                  <option value="system">{s.themeSystem}</option>
                </select>
              </div>

              {/* Inline Language Selector (Instant app-wide switch!) */}
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Globe className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.language}</span>
                </div>
                <select
                  aria-label={s.language}
                  value={state.settings.language}
                  onChange={(e) => onUpdateSettings({ language: e.target.value as Language })}
                  className="min-w-[124px] bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-xl px-3.5 py-2 text-[14px] font-semibold text-[var(--text-primary)] min-h-[42px] cursor-pointer"
                >
                  <option value="ne">नेपाली</option>
                  <option value="hi">हिन्दी</option>
                  <option value="en">English</option>
                </select>
              </div>

              {/* Separate Khata Language Selector (Single line matching siblings) */}
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className={iconBoxClass}>
                    <BookOpen className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium whitespace-nowrap truncate">{s.khataEntryLang}</span>
                </div>
                <select
                  aria-label={s.khataEntryLang}
                  value={state.settings.khataEntryLanguage || 'ne'}
                  onChange={(e) => onUpdateSettings({ khataEntryLanguage: e.target.value as Language })}
                  className="min-w-[124px] shrink-0 bg-[var(--bg-tile)] border border-[var(--border-hairline)] rounded-xl px-3.5 py-2 text-[14px] font-semibold text-[var(--text-primary)] min-h-[42px] cursor-pointer"
                >
                  <option value="ne">नेपाली</option>
                  <option value="hi">हिन्दी</option>
                  <option value="en">English</option>
                </select>
              </div>

              {/* Large Text Accessibility Toggle */}
              <div className="px-4 py-3 flex items-center justify-between gap-3 min-h-[60px]">
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Type className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.largeText}</span>
                </div>
                <ToggleSwitch
                  checked={Boolean(state.settings.largeText)}
                  label={s.largeText}
                  onChange={(largeText) => onUpdateSettings({ largeText })}
                />
              </div>
            </div>
          </section>

          {/* Security Group (matches Settings reference with toggle switch!) */}
          <section>
            <h2 className="text-[13px] font-semibold text-[var(--text-secondary)] px-2 mb-2">{s.groupSecurity}</h2>
            <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3 min-h-[60px]">
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Lock className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.pinLock}</span>
                </div>
                <ToggleSwitch
                  checked={state.settings.pinEnabled}
                  label={s.pinLock}
                  onChange={() => onSetSection('security')}
                />
              </div>

              <button type="button" onClick={() => onSetSection('security')} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Shield className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.setPin}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate({ name: 'recycle_bin' })}
                className={rowClass}
              >
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Trash2 className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.recycleBinTitle}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {(state.recycleBin || []).length > 0 && (
                    <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-500/15 text-[var(--accent-red)] text-[12px] font-bold tabular-nums flex items-center justify-center">
                      {formatNumber((state.recycleBin || []).length, lang)}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate({ name: 'activity_log' })}
                className={rowClass}
              >
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <History className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.activityLogTitle}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {(state.activityLog || []).length > 0 && (
                    <span className="min-w-[22px] h-[22px] px-1.5 rounded-md bg-[var(--bg-tile)] text-[var(--text-secondary)] text-[12px] font-semibold tabular-nums flex items-center justify-center">
                      {formatNumber((state.activityLog || []).length, lang)}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                </div>
              </button>
            </div>
          </section>

          {/* Assistant & Voice Group */}
          <section>
            <h2 className="text-[13px] font-semibold text-[var(--text-secondary)] px-2 mb-2">{s.groupAssistant}</h2>
            <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
              <button type="button" onClick={() => onSetSection('ai')} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <KeyRound className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.aiSettings}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>

              <div className="px-4 py-3 flex items-center justify-between gap-3 min-h-[60px]">
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Bot className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.aiAutoAccept}</span>
                </div>
                <ToggleSwitch
                  checked={state.settings.ai.autoAccept}
                  label={s.aiAutoAccept}
                  onChange={(autoAccept) => onUpdateSettings({ ai: { ...state.settings.ai, autoAccept } })}
                />
              </div>

              <button type="button" onClick={() => onSetSection('queue')} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Mic className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.queueSettings}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
            </div>
          </section>

          {/* Money Helpers Group */}
          <section>
            <h2 className="text-[13px] font-semibold text-[var(--text-secondary)] px-2 mb-2">{s.groupMoney}</h2>
            <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
              <button type="button" onClick={() => onNavigate({ name: 'cash_tally' })} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Calculator className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.cashTally}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
              <button type="button" onClick={() => onSetSection('helpers')} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Wallet className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.moneyHelpers}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
              <button type="button" onClick={() => onNavigate({ name: 'insights', tab: 'goals' })} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Target className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.goals}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
              <button type="button" onClick={() => onSetSection('helpers')} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Repeat className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.recurring}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
            </div>
          </section>

          {/* Data & Reports Group */}
          <section>
            <h2 className="text-[13px] font-semibold text-[var(--text-secondary)] px-2 mb-2">{s.groupData}</h2>
            <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
              <button type="button" onClick={() => onNavigate({ name: 'khata_book' })} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <BookOpen className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.khataBook}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
              <button type="button" onClick={() => onNavigate({ name: 'report_30' })} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <FileText className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.report30Title}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
              <button type="button" onClick={() => onSetSection('backup')} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Database className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.backupRestore}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
            </div>
          </section>

          {/* Support Group */}
          <section>
            <h2 className="text-[13px] font-semibold text-[var(--text-secondary)] px-2 mb-2">{s.groupSupport}</h2>
            <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
              {!isInstalled && (
                <button
                  type="button"
                  onClick={() => (isInstallable ? install() : setShowIOSGuide(true))}
                  className={rowClass}
                >
                  <div className="flex items-center gap-3.5">
                    <span className={iconBoxClass}>
                      <Download className="w-5 h-5" strokeWidth={1.8} />
                    </span>
                    <span className="text-[16px] font-medium">{s.installApp}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                </button>
              )}
              <button type="button" onClick={() => onSetSection('help')} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <HelpCircle className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.helpTips}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
              <button type="button" onClick={() => onSetSection('about')} className={rowClass}>
                <div className="flex items-center gap-3.5">
                  <span className={iconBoxClass}>
                    <Info className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-medium">{s.about}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
            </div>
          </section>
        </div>
      </div>

      {showIOSGuide && (
        <InstallAppPopup
          lang={lang}
          readyToPrompt={false}
          forceOpen={true}
          onCloseForce={() => setShowIOSGuide(false)}
        />
      )}

      {confirmLogout && (
        <ConfirmActionModal
          title={s.confirmLogoutTitle}
          message={s.confirmLogoutMsg}
          confirmLabel={s.confirmLogoutBtn}
          cancelLabel={s.cancel}
          tone="danger"
          icon="logout"
          lang={lang}
          onConfirm={() => signOut()}
          onClose={() => setConfirmLogout(false)}
        />
      )}

      {pendingGoalDelete && (
        <ConfirmActionModal
          title={s.confirmDeleteItemTitle}
          message={`${s.confirmDeleteItemMsg} (${pendingGoalDelete.title})`}
          confirmLabel={s.delete}
          cancelLabel={s.cancel}
          tone="danger"
          icon="trash"
          lang={lang}
          onConfirm={() => onDeleteGoal(pendingGoalDelete.id)}
          onClose={() => setPendingGoalDelete(null)}
        />
      )}
    </div>
  );
}
