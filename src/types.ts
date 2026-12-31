export type Language = 'ne' | 'hi' | 'en';
export type ThemeMode = 'dark' | 'light' | 'system';
export type BookScope = string;

export interface CustomBook {
  id: string;
  name: string;
  isDefault?: boolean;
}
export type EntryType = 'income' | 'expense' | 'udhari_given' | 'udhari_taken' | 'udhari_repaid_in' | 'udhari_repaid_out';
export type ExpenseCategory = 'stock' | 'rent' | 'utilities' | 'transport' | 'food' | 'salary' | 'packing' | 'other';
export type IncomeCategory = 'sales' | 'tailoring' | 'commission' | 'other_in';
export type CategoryId = ExpenseCategory | IncomeCategory;
export type EntrySource = 'manual' | 'voice' | 'camera' | 'upload' | 'ai' | 'recurring';
export type PaymentMode = 'cash' | 'qr' | 'wallet' | 'bank';

export interface LedgerEntry {
  id: string;
  type: EntryType;
  scope: BookScope;
  amount: number; // Whole rupees only (integer >= 1)
  costPrice?: number; // Optional cost price for item profit tracking (on sales)
  quantity?: number;
  note: string;
  category: CategoryId;
  personName?: string;
  personPhone?: string; // Optional customer/supplier phone for WhatsApp/SMS/Call
  dueDate?: string; // Optional YYYY-MM-DD promised repayment date for udhari
  paymentMode?: PaymentMode; // Defaults to 'cash' for backward compatibility
  adDate: string; // YYYY-MM-DD (accounting date)
  bsYear: number;
  bsMonth: number; // 1..12
  bsDay: number; // 1..32
  receiptId?: string; // IndexedDB key for attached photo
  source: EntrySource;
  createdAt: number;
  updatedAt: number;
  isDemo?: boolean;
  linkedUdhariId?: string;
}

export interface RecurringItem {
  id: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  scope: BookScope;
  dayOfMonth: number; // BS day 1..28
  active: boolean;
  lastPostedBsKey?: string; // e.g. "2083-09"
}

export interface CategoryBudget {
  category: ExpenseCategory;
  limit: number;
}

export interface SavingsGoal {
  id: string;
  title: string;
  target: number;
  saved: number;
  targetBsKey: string; // e.g. "2083-12"
}

export type QueueStatus = 'waiting' | 'sending' | 'retrying' | 'failed';

export interface QueueItem {
  id: string;
  kind: 'voice' | 'camera' | 'upload';
  label: string;
  transcript?: string;
  mediaKey?: string; // IndexedDB blob key
  mediaPreview?: string; // Small thumbnail data URL
  mimeType?: string;
  status: QueueStatus;
  attempts: number;
  nextRetryAt?: number;
  lastError?: string;
  createdAt: number;
  scope?: BookScope;
  parsedDraft?: Partial<LedgerEntry> & { confidence?: number; aiFields?: string[] };
  /** Saved multi-entry AI review batch so pressing Back never loses parsed entries */
  savedDrafts?: DraftEntry[];
  reviewReply?: string;
  aiMsgId?: string;
}

export interface ReminderSettings {
  dailyEnabled: boolean;
  dailyTime: string; // HH:MM
  udhariEnabled: boolean;
  udhariDay: number; // 1..7 (1=Sun)
  udhariTime: string;
  monthEndEnabled: boolean;
  monthEndTime: string;
  backupReminderEnabled: boolean;
  backupIntervalDays: number;
  lastBackupAt?: number;
  lastThirtyDayReportAt?: number;
}

export type AIProviderId = 'gemini' | 'openai' | 'groq' | 'openrouter' | 'deepseek' | 'custom';

export interface AISettings {
  enabled: boolean;
  provider: AIProviderId;
  apiKey: string;
  model: string;
  photoModel?: string;
  audioModel?: string;
  endpointUrl: string; // For OpenAI-compatible providers
  backupEnabled?: boolean;
  backupProvider?: AIProviderId;
  backupModel?: string;
  backupPhotoModel?: string;
  backupAudioModel?: string;
  backupApiKey?: string;
  backupEndpointUrl?: string;
  autoAccept: boolean;
  autoAcceptVoice?: boolean;
  autoAcceptCamera?: boolean;
  autoAcceptUpload?: boolean;
}

export interface QueueSettings {
  autoSendOnline: boolean;
  timerMinutes: number; // 0 = manual/online only, 5, 15, 30, 60
  autoSaveClear: boolean;
  paused?: boolean;
}

export interface QuickTemplate {
  id: string;
  labelKey?: string;
  label: string;
  type: EntryType;
  scope: BookScope;
  category: CategoryId;
  amount: number;
  costPrice?: number;
}

export interface AppSettings {
  shopName: string;
  ownerName: string;
  shopPhone: string;
  shopAddress: string;
  avatarDataUrl?: string;
  language: Language;
  /** Separate language for entries written into the Khata copy (defaults to 'ne') */
  khataEntryLanguage?: Language;
  /** Global currency preference (defaults to NPR / रु for existing Nepali ledgers) */
  currencyCode?: string;
  currencySymbol?: string;
  /** Customizable books/trackers (e.g. Shop, Home, Personal, Farm, Rental) */
  books?: CustomBook[];
  theme: ThemeMode;
  largeText: boolean;
  openingBalance: number;
  pinEnabled: boolean;
  pinCode: string; // Legacy plain 4-digit PIN (auto-migrated to pinHash/pinSalt)
  pinHash?: string; // Salted SHA-256 hash of PIN
  pinSalt?: string;
  onboardingDone: boolean;
  ai: AISettings;
  queue: QueueSettings;
  reminders: ReminderSettings;
  lastClosedBsDate?: string;
  lastClosedTotal?: number;
  lastReportDismissedAt?: number;
  dismissedNotifIds?: string[];
}

export type AIActionKind =
  | 'none'
  | 'add_entries'
  | 'edit_entry'
  | 'delete_entry'
  | 'restore_entry'
  | 'empty_recycle_bin'
  | 'record_repayment'
  | 'navigate'
  | 'set_theme'
  | 'set_language'
  | 'set_khata_language'
  | 'set_large_text'
  | 'set_ai_auto_accept'
  | 'set_shop_details'
  | 'set_opening_balance'
  | 'set_daily_reminder'
  | 'set_budget'
  | 'add_goal'
  | 'delete_goal'
  | 'add_recurring'
  | 'toggle_recurring'
  | 'delete_recurring'
  | 'post_due_recurring'
  | 'add_template'
  | 'delete_template'
  | 'close_day'
  | 'remove_demo'
  | 'open_add_entry'
  | 'open_capture'
  | 'new_chat'
  | 'clear_chat'
  | 'undo'
  | 'redo';

export type InsightsTab = 'overall' | 'expense' | 'income' | 'udhari' | 'goals' | 'profit';

export interface AIAction {
  kind: AIActionKind;
  targetEntryId?: string;
  patch?: Partial<Pick<LedgerEntry, 'type' | 'scope' | 'amount' | 'costPrice' | 'quantity' | 'category' | 'note' | 'personName'>>;
  targetRoute?:
    | 'home'
    | 'insights'
    | 'udhari'
    | 'history'
    | 'khata_book'
    | 'cash_tally'
    | 'month_report'
    | 'settings'
    | 'queue'
    | 'recycle_bin'
    | 'activity_log';
  insightsTab?: InsightsTab;
  settingsSection?: SettingsSection;
  theme?: ThemeMode;
  language?: Language;
  enabled?: boolean;
  autoAcceptSource?: 'all' | 'voice' | 'camera' | 'upload';
  defaultEntryType?: EntryType;
  captureKind?: 'voice' | 'camera' | 'upload';
  personName?: string;
  amount?: number;
  targetAmount?: number;
  title?: string;
  budgetCategory?: ExpenseCategory;
  shopName?: string;
  ownerName?: string;
  shopPhone?: string;
  shopAddress?: string;
  timeHHMM?: string;
  dayOfMonth?: number;
  scope?: BookScope;
  isReceiving?: boolean;
}

export interface DraftEntry extends Partial<LedgerEntry> {
  draftId?: string;
  confidence?: number;
  aiFields?: string[];
  receiptId?: string;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
  imagePreview?: string; // In-memory preview only (stripped from localStorage)
  imageMediaKey?: string; // IndexedDB key so chat photos survive reload without bloating localStorage
  audioPreview?: string; // In-memory audio preview data URL
  audioMediaKey?: string; // IndexedDB key for voice clips sent in AI chat
  audioMimeType?: string;
  receiptId?: string;
  pendingEntry?: Partial<LedgerEntry> & { confidence?: number; confirmed?: boolean; cancelled?: boolean };
  pendingEntries?: DraftEntry[];
  entriesStatus?: 'pending' | 'saved' | 'cancelled';
  pendingAction?: AIAction;
  forecast?: {
    monthsUsed: number;
    avgIncome: number;
    avgExpense: number;
    avgNet: number;
    basisMonths: string[];
  };
  whatIf?: {
    itemName: string;
    quantity: number;
    unitPrice: number;
    addedAmount: number;
    baseIncome: number;
    newTotal: number;
  };
}

export interface AppNotification {
  id: string;
  type: 'daily' | 'udhari' | 'month_end' | 'queue' | 'report_30' | 'budget' | 'backup';
  title: string;
  body: string;
  targetRoute: AppRoute;
  createdAt: number;
  read: boolean;
}

export interface DeletedEntryRecord {
  id: string;
  entry: LedgerEntry;
  deletedAt: number;
  reason?: 'manual' | 'ai' | 'demo' | 'ai_discarded' | 'queue_deleted';
  /** Original queue item snapshot so unparsed deleted scans restore straight back into the Queue */
  queueSnapshot?: QueueItem;
}

export type ActivityLogCategory = 'added' | 'edited' | 'deleted' | 'settings' | 'ai' | 'backup' | 'queue';

export interface ActivityLogItem {
  id: string;
  category: ActivityLogCategory;
  action: string; // Short machine key e.g. 'entry_added', 'entry_deleted', 'theme_changed'
  title: string;
  detail?: string;
  amount?: number;
  source?: EntrySource | 'system';
  createdAt: number;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: AIMessage[];
  updatedAt: number;
}

export interface MonthlyReportRecord {
  bsKey: string; // e.g. "2083-09"
  shopIncome: number;
  shopExpense: number;
  shopNet: number;
  homeIncome: number;
  homeExpense: number;
  udhariToGet: number;
  udhariToGive: number;
  entryCount: number;
  closedAt: number;
}

export interface AppStateData {
  schemaVersion: number;
  entries: LedgerEntry[];
  recycleBin: DeletedEntryRecord[];
  activityLog: ActivityLogItem[];
  recurring: RecurringItem[];
  budgets: CategoryBudget[];
  goals: SavingsGoal[];
  templates: QuickTemplate[];
  queue: QueueItem[];
  aiMessages: AIMessage[];
  chatSessions: ChatSession[];
  activeChatSessionId?: string;
  notifications: AppNotification[];
  monthlyReports: MonthlyReportRecord[];
  lastRolloverBsKey?: string;
  dismissedRolloverKey?: string;
  settings: AppSettings;
}

export type MainTab = 'home' | 'insights' | 'ai' | 'settings';

export type AppRoute =
  | { name: 'home' }
  | { name: 'insights'; tab?: InsightsTab }
  | { name: 'ai' }
  | { name: 'settings'; section?: SettingsSection }
  | { name: 'history' }
  | { name: 'udhari'; person?: string }
  | { name: 'month_report'; bsKey?: string }
  | { name: 'queue' }
  | { name: 'report_30' }
  | { name: 'khata_book'; highlightId?: string }
  | { name: 'cash_tally' }
  | { name: 'recycle_bin' }
  | { name: 'activity_log' };

export type SettingsSection =
  | 'root'
  | 'shop'
  | 'ai'
  | 'queue'
  | 'helpers'
  | 'reminders'
  | 'security'
  | 'backup'
  | 'help'
  | 'about';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'stock',
  'rent',
  'utilities',
  'transport',
  'food',
  'salary',
  'packing',
  'other',
];

export const INCOME_CATEGORIES: IncomeCategory[] = [
  'sales',
  'tailoring',
  'commission',
  'other_in',
];
