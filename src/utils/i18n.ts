import type { CategoryId, Language } from '../types';

export interface Translations {
  appName: string;
  shop: string;
  homeScope: string;
  greetingMorning: string;
  greetingWelcome: string;
  thisMonthIncome: string;
  thisMonth: string;
  todayTotal: string;
  todayIncome: string;
  todayExpense: string;
  cashInHand: string;
  mostExpenses: string;
  yourIncome: string;
  recentActivity: string;
  seeAll: string;
  camera: string;
  voice: string;
  upload: string;
  manualAdd: string;
  addEntry: string;
  editEntry: string;
  moneyIn: string;
  moneyOut: string;
  udhariGiven: string;
  udhariTaken: string;
  udhariRepaidIn: string;
  udhariRepaidOut: string;
  amount: string;
  costPrice: string;
  costPriceHint: string;
  quantity: string;
  note: string;
  notePlaceholder: string;
  category: string;
  personName: string;
  personOptional: string;
  dateBs: string;
  receiptPhoto: string;
  attachPhoto: string;
  viewPhoto: string;
  removePhoto: string;
  repeatLast: string;
  duplicate: string;
  quickAmounts: string;
  save: string;
  cancel: string;
  edit: string;
  delete: string;
  undo: string;
  redo: string;
  undoneToast: string;
  redoneToast: string;
  saveAll: string;
  editManual: string;
  editWithAI: string;
  aiEditPlaceholder: string;
  aiEditFailed: string;
  foundEntries: string;
  removeItem: string;
  unnamedCredit: string;
  simpleView: string;
  accountView: string;
  cloudBackup: string;
  cloudSignedOutHint: string;
  signInGoogle: string;
  signOut: string;
  syncNow: string;
  syncingNow: string;
  syncedJustNow: string;
  syncError: string;
  syncProtected: string;
  profitLabel: string;
  lossLabel: string;
  evenLabel: string;
  phoneNotifsTitle: string;
  phoneNotifsHint: string;
  enablePhoneNotifs: string;
  phoneNotifsOn: string;
  phoneNotifsBlocked: string;
  phoneNotifsUnsupported: string;
  sendTestNotif: string;
  testNotifSent: string;
  testNotifTitle: string;
  testNotifBody: string;
  dailyReminderBanner: string;
  autoReadingHint: string;
  reReadWithAI: string;
  confirmDeleteTitle: string;
  confirmDeletePermanentTitle: string;
  confirmDeleteHint: string;
  confirmDeletePermanentHint: string;
  typeDeletePlaceholder: string;
  movedToRecycleBin: string;
  recycleBinTitle: string;
  recycleBinEmpty: string;
  recycleBinRetentionNote: string;
  daysLeftLabel: string;
  restoreEntry: string;
  entryRestored: string;
  deleteForever: string;
  emptyRecycleBin: string;
  permanentDeletedToast: string;
  newChat: string;
  newChatStarted: string;
  pastChats: string;
  noPastChats: string;
  savedDraftInQueue: string;
  pendingReviewsLabel: string;
  openPendingReviews: string;
  keepForLater: string;
  themeSwitchedToast: string;
  langSwitchedToast: string;
  entrySaved: string;
  entryDeleted: string;
  entryUpdated: string;
  invalidAmount: string;
  personRequired: string;
  confirmEntry: string;
  aiFilledNote: string;
  registerDate: string;
  registerParticular: string;
  registerDr: string;
  registerCr: string;
  registerBalance: string;
  demoBanner: string;
  removeDemo: string;
  demoRemoved: string;
  queueWaitingBanner: string;
  queueTitle: string;
  queueEmpty: string;
  queueWaiting: string;
  queueSending: string;
  queueRetrying: string;
  queueFailed: string;
  retryNow: string;
  reviewAndSave: string;
  holdToSpeak: string;
  listening: string;
  voiceNotSupported: string;
  voiceFallbackLabel: string;
  voiceFallbackPlaceholder: string;
  parseEntry: string;
  offlineNote: string;
  onlineNote: string;
  insightsTitle: string;
  tabSpending: string;
  tabIncome: string;
  tabUdhari: string;
  tabGoals: string;
  tabProfit: string;
  totalSpent: string;
  totalIncome: string;
  totalProfit: string;
  profitMargin: string;
  bestProfitItem: string;
  bestDay: string;
  bestCategory: string;
  spendingTrend: string;
  incomeTrend: string;
  underBudgetTitle: string;
  nearBudgetTitle: string;
  overBudgetTitle: string;
  noInsightData: string;
  noEntriesYet: string;
  noEntriesHint: string;
  noUdhariYet: string;
  noProfitYet: string;
  udhariTitle: string;
  youWillGet: string;
  youWillGive: string;
  settled: string;
  recordRepayment: string;
  repaymentAmount: string;
  shareKhata: string;
  sendReminder: string;
  reminderCopied: string;
  historyTitle: string;
  searchPlaceholder: string;
  filterAll: string;
  sortNewest: string;
  sortOldest: string;
  sortHigh: string;
  sortLow: string;
  daySubtotal: string;
  searchTotal: string;
  monthReportTitle: string;
  report30Title: string;
  report30Ready: string;
  exportText: string;
  exportCsv: string;
  exportPdf: string;
  exportPng: string;
  netBalance: string;
  aiTitle: string;
  aiSubtitle: string;
  aiOffTitle: string;
  aiOffDesc: string;
  aiOpenSettings: string;
  aiLocalNote: string;
  aiPlaceholder: string;
  aiAutoAccept: string;
  aiAutoAcceptGroup: string;
  aiAutoAcceptHint: string;
  aiAutoAcceptChat: string;
  aiAutoAcceptVoice: string;
  aiAutoAcceptCamera: string;
  aiAutoAcceptUpload: string;
  aiReadingImage: string;
  aiReadingAudio: string;
  aiReadFailed: string;
  aiAttachPhoto: string;
  aiPhotoAttached: string;
  aiRecordVoice: string;
  aiStopVoice: string;
  aiVoiceRecorded: string;
  aiWelcomeTitle: string;
  aiWelcomeSubtitle: string;
  aiThinking: string;
  aiForecastTitle: string;
  aiEstimateLabel: string;
  aiBasisMonths: string;
  aiNotEnoughForecast: string;
  aiWhatIfTitle: string;
  aiCurrentBase: string;
  aiAddedAmount: string;
  aiNewTotal: string;
  aiConfirmSave: string;
  aiSavedToast: string;
  aiSuggestions: string[];
  settingsTitle: string;
  groupGeneral: string;
  groupSecurity: string;
  groupAssistant: string;
  groupMoney: string;
  groupData: string;
  groupSupport: string;
  shopDetails: string;
  shopName: string;
  ownerName: string;
  shopPhone: string;
  shopAddress: string;
  language: string;
  khataEntryLang: string;
  khataEntryLangHint: string;
  appearance: string;
  aiStop: string;
  aiStopped: string;
  aiRepliedToast: string;
  aiInterruptedNotice: string;
  aiRetryLast: string;
  aiModel: string;
  aiBackupModel: string;
  aiBackupProvider: string;
  aiBackupHint: string;
  aiServerKeyNote: string;
  aiEndpointLabel: string;
  queueReadyLabel: string;
  queueProcessAll: string;
  queueFilterWaiting: string;
  queueFilterReady: string;
  queueFilterFailed: string;
  queueNeedsAttention: string;
  khataFullscreen: string;
  khataExitFullscreen: string;
  khataRotate: string;
  khataScrollHint: string;
  insightsMargin: string;
  insightsTopCategories: string;
  insightsAttention: string;
  insightsOpenQueue: string;
  // Capability model labels
  aiPhotoModel: string;
  aiAudioModel: string;
  aiCapText: string;
  aiCapPhoto: string;
  aiCapAudio: string;
  aiKeyOwnHint: string;
  // Confirmation dialogs
  confirmLogoutTitle: string;
  confirmLogoutMsg: string;
  confirmLogoutBtn: string;
  confirmDeleteItemTitle: string;
  confirmDeleteItemMsg: string;
  confirmCloseAppTitle: string;
  confirmCloseAppMsg: string;
  stayBtn: string;
  closeAppBtn: string;
  // Monthly rollover & Khata month filter
  monthCompletedTitle: string;
  monthCompletedBody: string;
  viewReportBtn: string;
  allMonths: string;
  // Insights Overall reference cards
  insightsTotalSpentMonth: string;
  insightsTotalEarnedMonth: string;
  insightsLessThanPrev: string;
  insightsMoreThanPrev: string;
  insightsByCategory: string;
  insightsAvgPerDay: string;
  insightsEntriesCount: string;
  insightsToday: string;
  insightsMonthShort: string;
  // Onboarding v2
  onbWelcomeTitle: string;
  onbWelcomeSub: string;
  onbShopStepTitle: string;
  onbShopStepSub: string;
  onbBalanceStepTitle: string;
  onbBalanceStepSub: string;
  onbAccountStepTitle: string;
  onbAccountStepSub: string;
  onbStartOffline: string;
  onbContinue: string;
  onbSkip: string;
  onbShopNamePlaceholder: string;
  onbOwnerNamePlaceholder: string;
  onbBalanceHint: string;
  defaultShopLabel: string;
  insightsNoCategories: string;
  savedOfflineVoice: string;
  savedOfflinePhoto: string;
  offlineSaveHint: string;
  khataPreviewTitle: string;
  khataSaveBtn: string;
  khataLaterBtn: string;
  tabOverall: string;
  activityLogTitle: string;
  activityLogSubtitle: string;
  activityEmpty: string;
  activityClear: string;
  activityFilterAdded: string;
  activityFilterEdited: string;
  activityFilterDeleted: string;
  activityFilterSettings: string;
  activityFilterAi: string;
  summaryOverviewTitle: string;
  incomeVsExpenseTitle: string;
  moneyOverviewTitle: string;
  quickJumpTitle: string;
  khataEntryLangSwitchedToast: string;
  budgetUpdatedToast: string;
  goalAddedToast: string;
  recurringAddedToast: string;
  openingBalanceUpdatedToast: string;
  shopUpdatedToast: string;
  reminderUpdatedToast: string;
  activityAddedEntry: string;
  activityEditedEntry: string;
  activityDeletedEntry: string;
  activityRestoredEntry: string;
  activityPermDeletedEntry: string;
  activityEmptiedBin: string;
  activityBatchSaved: string;
  activityQueueDeleted: string;
  activitySettingsChanged: string;
  activityAiAction: string;
  activityBackup: string;
  activityDayClosed: string;
  activityClearedToast: string;
  draftsSavedNotice: string;
  largeText: string;
  favorites: string;
  markAllRead: string;
  clearAll: string;
  noNotifications: string;
  calcHint: string;
  khataBook: string;
  khataBookTitle: string;
  pageLabel: string;
  pageView: string;
  scrollView: string;
  sheetTotal: string;
  colDescription: string;
  prevPage: string;
  nextPage: string;
  broughtForward: string;
  carriedForward: string;
  pageTotal: string;
  simpleWhat: string;
  simpleAmount: string;
  simpleMoneyIn: string;
  simpleMoneyOut: string;
  simpleCashLeft: string;
  simpleOnCredit: string;
  simpleNotePreview: string;
  viewInCopy: string;
  voiceCaptured: string;
  billCaptured: string;
  uploadCaptured: string;
  profilePhoto: string;
  changePhoto: string;
  removeProfilePhoto: string;
  photoUpdated: string;
  cashTally: string;
  cashTallyHint: string;
  countedCash: string;
  ledgerCash: string;
  cashExact: string;
  cashShort: string;
  cashOver: string;
  coinsOther: string;
  resetCount: string;
  addFavorite: string;
  favoriteName: string;
  noFavoritesYet: string;
  tapBarHint: string;
  tapSliceHint: string;
  allCategories: string;
  themeDark: string;
  themeLight: string;
  themeSystem: string;
  notifications: string;
  pinLock: string;
  enterPin: string;
  setPin: string;
  pinMismatch: string;
  pinIncorrect: string;
  removePin: string;
  privacyNote: string;
  aiSettings: string;
  aiEnable: string;
  aiProvider: string;
  aiApiKey: string;
  aiTestKey: string;
  aiTesting: string;
  aiKeySuccess: string;
  aiKeyFailed: string;
  queueSettings: string;
  autoSendOnline: string;
  scheduleTimer: string;
  autoSaveClear: string;
  moneyHelpers: string;
  openingBalance: string;
  dayClose: string;
  closeDayNow: string;
  dayClosedToast: string;
  budgets: string;
  goals: string;
  addGoal: string;
  goalTitle: string;
  goalTarget: string;
  goalSaved: string;
  recurring: string;
  addRecurring: string;
  recurringTitle: string;
  recurringDay: string;
  postDueNow: string;
  reminders: string;
  dailyReminder: string;
  udhariReminder: string;
  monthEndReminder: string;
  backupReminder: string;
  backupRestore: string;
  downloadBackup: string;
  restoreReplace: string;
  restoreMerge: string;
  backupDone: string;
  restoreDone: string;
  restoreError: string;
  autoBackupNote: string;
  helpTips: string;
  about: string;
  installApp: string;
  langPickTitle: string;
  langPickSubtitle: string;
  continueBtn: string;
  skipBtn: string;
  startBtn: string;
  backBtn: string;
  welcomeSlides: { title: string; body: string }[];
  tips: string[];
  closeBtn: string;
  clearBtn: string;
  doneBtn: string;
  confirmDelete: string;
  paymentModeLabel: string;
  modeCash: string;
  modeQr: string;
  modeWallet: string;
  modeBank: string;
  digitalBalances: string;
  phoneOptional: string;
  dueDateOptional: string;
  overdueLabel: string;
  callCustomer: string;
  smsReminder: string;
  whatsappReminder: string;
  continueWithGoogle: string;
  useOfflineGuest: string;
  accountIsolatedNote: string;
  importGuestTitle: string;
  importGuestHint: string;
  importGuestBtn: string;
  switchAccount: string;
  storageFullWarning: string;
  filterType: string;
  filterPayment: string;
  filterFrom: string;
  filterTo: string;
  clearFilters: string;
  forgotPinGoogle: string;
  pinLockedCooldown: string;
  pinResetDone: string;
  pinAutoLockNote: string;
  unsavedChangesConfirm: string;
  discardBtn: string;
  keepEditingBtn: string;
  khataSearchPlaceholder: string;
  noMatchingRows: string;
  pauseBtn: string;
  resumeBtn: string;
  recordingPaused: string;
  recordingLive: string;
  queuePauseBtn: string;
  queueResumeBtn: string;
  queuePausedNotice: string;
  savedClipOnBack: string;
  aiTimedOutMsg: string;
  aiNoEntriesFound: string;
  keepInQueueBtn: string;
  openManualBtn: string;
  booksTitle: string;
  booksHint: string;
  addBookBtn: string;
  newBookPlaceholder: string;
  currencyLabel: string;
  whichBookLabel: string;
  bookAddedToast: string;
  bookRemovedToast: string;
  minOneBookToast: string;
  categories: Record<CategoryId, string>;
}

const ne: Translations = {
  appName: 'दुकान खाता',
  shop: 'दुकान',
  homeScope: 'घर',
  greetingMorning: 'नमस्ते',
  greetingWelcome: 'तपाईंको खातामा स्वागत छ',
  thisMonthIncome: 'यो महिनाको आय',
  thisMonth: 'यो महिना',
  todayTotal: 'आजको जम्मा',
  todayIncome: 'आज आय',
  todayExpense: 'आज खर्च',
  cashInHand: 'हातमा नगद',
  mostExpenses: 'धेरै खर्च',
  yourIncome: 'तपाईंको आय',
  recentActivity: 'पछिल्ला हिसाब',
  seeAll: 'सबै हेर्नुहोस्',
  camera: 'क्यामेरा',
  voice: 'आवाज',
  upload: 'फाइल',
  manualAdd: 'नयाँ हिसाब लेख्नुहोस्',
  addEntry: 'हिसाब थप्नुहोस्',
  editEntry: 'हिसाब सच्याउनुहोस्',
  moneyIn: 'पायो',
  moneyOut: 'दियो',
  udhariGiven: 'उधारी दिएको',
  udhariTaken: 'उधारी लिएको',
  udhariRepaidIn: 'उधारी फिर्ता आयो',
  udhariRepaidOut: 'उधारी फिर्ता दियो',
  amount: 'रकम',
  costPrice: 'किनेको मूल्य',
  costPriceHint: 'नाफा निकाल्न (ऐच्छिक)',
  quantity: 'संख्या',
  note: 'विवरण',
  notePlaceholder: 'जस्तै: सुट बिक्री, चिया खर्च',
  category: 'वर्ग',
  personName: 'व्यक्तिको नाम',
  personOptional: 'नाम (ऐच्छिक)',
  dateBs: 'मिति',
  receiptPhoto: 'रसिदको फोटो',
  attachPhoto: 'फोटो जोड्नुहोस्',
  viewPhoto: 'फोटो हेर्नुहोस्',
  removePhoto: 'फोटो हटाउनुहोस्',
  repeatLast: 'पछिल्लो दोहोर्याउनुहोस्',
  duplicate: 'नक्कल गर्नुहोस्',
  quickAmounts: 'छिटो रकम',
  save: 'सेभ गर्नुहोस्',
  cancel: 'रद्द',
  edit: 'सच्याउनुहोस्',
  delete: 'मेटाउनुहोस्',
  undo: 'फिर्ता ल्याउनुहोस्',
  redo: 'फेरि लागू गर्नुहोस्',
  undoneToast: 'अघिल्लो परिवर्तन फिर्ता गरियो',
  redoneToast: 'फेरि लागू गरियो',
  saveAll: 'सबै सेभ गर्नुहोस्',
  editManual: 'हातले सच्याउनुहोस्',
  editWithAI: 'सहायकबाट सच्याउनुहोस्',
  aiEditPlaceholder: 'जस्तै: पेन्सिलको रकम ९००० बनाऊ वा दोस्रो हटाऊ',
  aiEditFailed: 'सच्याउन सकिएन, हातले सच्याउनुहोस्।',
  foundEntries: '{n} वटा हिसाब भेटियो',
  removeItem: 'हटाउनुहोस्',
  unnamedCredit: 'नाम नभएको उधारी',
  simpleView: 'सरल कपी',
  accountView: 'लेखा खाता',
  cloudBackup: 'क्लाउड सुरक्षा',
  cloudSignedOutHint: 'फोन हराए पनि हिसाब सुरक्षित राख्न गुगलबाट जोडिनुहोस्।',
  signInGoogle: 'गुगलबाट जोडिनुहोस्',
  signOut: 'बाहिर निस्कनुहोस्',
  syncNow: 'अहिले सुरक्षित गर्नुहोस्',
  syncingNow: 'सुरक्षित हुँदैछ...',
  syncedJustNow: 'भर्खरै सुरक्षित भयो',
  syncError: 'इन्टरनेट जाँच गर्नुहोस्',
  syncProtected: 'क्लाउडमा सुरक्षित छ',
  profitLabel: 'नाफा',
  lossLabel: 'घाटा',
  evenLabel: 'बराबर',
  phoneNotifsTitle: 'फोनमा सूचना',
  phoneNotifsHint: 'दैनिक हिसाब र उधारी सम्झना फोनको सूचनामा पाउनुहोस्।',
  enablePhoneNotifs: 'सूचना चालू गर्नुहोस्',
  phoneNotifsOn: 'फोन सूचना चालू छ',
  phoneNotifsBlocked: 'ब्राउजर सेटिङबाट सूचना अनुमति दिनुहोस्।',
  phoneNotifsUnsupported: 'यो ब्राउजरमा फोन सूचना उपलब्ध छैन।',
  sendTestNotif: 'परीक्षण सूचना पठाउनुहोस्',
  testNotifSent: 'परीक्षण सूचना पठाइयो',
  testNotifTitle: 'दुकान खाता सम्झना',
  testNotifBody: 'आजको हिसाब राख्न नबिर्सनुहोस् है।',
  dailyReminderBanner: 'आजको हिसाब अझै राखिएको छैन।',
  autoReadingHint: 'बोलेपछि वा फोटो छान्दा आफैँ पढिन्छ...',
  reReadWithAI: 'फेरि पढ्नुहोस्',
  confirmDeleteTitle: 'हिसाब मेटाउने हो?',
  confirmDeletePermanentTitle: 'सधैँका लागि मेटाउने हो?',
  confirmDeleteHint: 'पक्का गर्न तल अंग्रेजीमा Delete लेख्नुहोस्। यो ३० दिनसम्म रिसाइकल बिनमा सुरक्षित रहन्छ।',
  confirmDeletePermanentHint: 'पक्का गर्न तल अंग्रेजीमा Delete लेख्नुहोस्। यो पछि फिर्ता आउँदैन।',
  typeDeletePlaceholder: 'Delete लेख्नुहोस्',
  movedToRecycleBin: 'हिसाब रिसाइकल बिनमा राखियो (३० दिन)',
  recycleBinTitle: 'रिसाइकल बिन',
  recycleBinEmpty: 'रिसाइकल बिन खाली छ',
  recycleBinRetentionNote: 'मेटिएका हिसाब ३० दिनसम्म सुरक्षित रहन्छन् र त्यसपछि आफैँ हट्छन्।',
  daysLeftLabel: '{n} दिन बाँकी',
  restoreEntry: 'फिर्ता राख्नुहोस्',
  entryRestored: 'हिसाब फिर्ता राखियो',
  deleteForever: 'सधैँका लागि मेटाउनुहोस्',
  emptyRecycleBin: 'बिन खाली गर्नुहोस्',
  permanentDeletedToast: 'सधैँका लागि मेटियो',
  newChat: 'नयाँ कुराकानी',
  newChatStarted: 'नयाँ कुराकानी सुरु भयो',
  pastChats: 'अघिल्ला कुराकानी',
  noPastChats: 'अघिल्ला कुराकानी छैनन्',
  savedDraftInQueue: 'यो हिसाब लाइनमा सुरक्षित राखियो',
  pendingReviewsLabel: '{n} वटा जाँच्न बाँकी हिसाब',
  openPendingReviews: 'हेर्नुहोस्',
  keepForLater: 'पछि हेर्ने',
  themeSwitchedToast: 'रङ शैली बदलियो',
  langSwitchedToast: 'भाषा बदलियो',
  entrySaved: 'हिसाब सेभ भयो',
  entryDeleted: 'हिसाब मेटियो',
  entryUpdated: 'हिसाब सच्याइयो',
  invalidAmount: 'कृपया सही रकम लेख्नुहोस्',
  personRequired: 'उधारीका लागि व्यक्तिको नाम लेख्नुहोस्',
  confirmEntry: 'जाँच र पुष्टि',
  aiFilledNote: 'छानिएको विवरण सच्याउन मिल्छ',
  registerDate: 'मिति',
  registerParticular: 'विवरण',
  registerDr: 'दियो',
  registerCr: 'पायो',
  registerBalance: 'बाँकी',
  demoBanner: 'उदाहरणका हिसाब देखाइएका छन्',
  removeDemo: 'उदाहरण हटाउनुहोस्',
  demoRemoved: 'उदाहरण हिसाब हटाइयो',
  queueWaitingBanner: 'पठाउन बाँकी हिसाब',
  queueTitle: 'पठाउन बाँकी सूची',
  queueEmpty: 'अहिले कुनै बाँकी हिसाब छैन',
  queueWaiting: 'पर्खिरहेको',
  queueSending: 'पठाउँदै',
  queueRetrying: 'फेरि प्रयास',
  queueFailed: 'असफल',
  retryNow: 'फेरि प्रयास गर्नुहोस्',
  reviewAndSave: 'जाँचेर सेभ गर्नुहोस्',
  holdToSpeak: 'बोल्न थिच्नुहोस्',
  listening: 'सुन्दै छु...',
  voiceNotSupported: 'यो फोनमा आवाज पहिचान छैन, तल लेख्नुहोस्',
  voiceFallbackLabel: 'वा यहाँ लेख्नुहोस्',
  voiceFallbackPlaceholder: 'जस्तै: आज सुट बेचेर २०० रुपैयाँ आयो',
  parseEntry: 'हिसाब बनाउनुहोस्',
  offlineNote: 'इन्टरनेट छैन। हिसाब फोनमै सुरक्षित छ',
  onlineNote: 'इन्टरनेट जोडिएको छ',
  insightsTitle: 'विश्लेषण',
  tabSpending: 'खर्च',
  tabIncome: 'आय',
  tabUdhari: 'उधारी',
  tabGoals: 'लक्ष्य',
  tabProfit: 'नाफा',
  totalSpent: 'कुल खर्च',
  totalIncome: 'कुल आय',
  totalProfit: 'कुल नाफा',
  profitMargin: 'नाफा दर',
  bestProfitItem: 'धेरै नाफा भएको सामान',
  bestDay: 'सबैभन्दा राम्रो दिन',
  bestCategory: 'धेरै नाफा भएको वर्ग',
  spendingTrend: '६ महिनाको खर्च',
  incomeTrend: '६ महिनाको आय',
  underBudgetTitle: 'राम्रो बचत भइरहेको छ',
  nearBudgetTitle: 'बजेटको नजिक पुग्यो',
  overBudgetTitle: 'बजेटभन्दा बढी खर्च भयो',
  noInsightData: 'यो महिना अझै हिसाब छैन',
  noEntriesYet: 'अहिलेसम्म कुनै हिसाब छैन',
  noEntriesHint: 'तलको बटन थिचेर आजको पहिलो हिसाब लेख्नुहोस्',
  noUdhariYet: 'कुनै उधारी बाँकी छैन',
  noProfitYet: 'नाफा हेर्न बिक्रीमा किनेको मूल्य लेख्नुहोस्',
  udhariTitle: 'उधारी खाता',
  youWillGet: 'लिन बाँकी',
  youWillGive: 'दिन बाँकी',
  settled: 'चुकता',
  recordRepayment: 'फिर्ता रकम लेख्नुहोस्',
  repaymentAmount: 'फिर्ता रकम',
  shareKhata: 'खाता पठाउनुहोस्',
  sendReminder: 'सम्झना पठाउनुहोस्',
  reminderCopied: 'सन्देश कपी भयो',
  historyTitle: 'हिसाब इतिहास',
  searchPlaceholder: 'नाम, विवरण वा रकम खोज्नुहोस्',
  filterAll: 'सबै',
  sortNewest: 'नयाँ पहिले',
  sortOldest: 'पुरानो पहिले',
  sortHigh: 'धेरै रकम',
  sortLow: 'थोरै रकम',
  daySubtotal: 'दिनको जम्मा',
  searchTotal: 'खोजको जम्मा',
  monthReportTitle: 'महिनाको रिपोर्ट',
  report30Title: '३० दिने रिपोर्ट',
  report30Ready: 'तपाईंको ३० दिने रिपोर्ट तयार छ',
  exportText: 'सन्देशमा पठाउनुहोस्',
  exportCsv: 'तालीका फाइल',
  exportPdf: 'छाप्नुहोस्',
  exportPng: 'फोटो बनाउनुहोस्',
  netBalance: 'बचेको रकम',
  aiTitle: 'सहायक',
  aiSubtitle: 'तपाईंको खाताबाट सिधै जवाफ',
  aiOffTitle: 'निजी सहायक कुञ्जी बन्द छ',
  aiOffDesc: 'सेटिङमा गएर आफ्नै कुञ्जी राख्नुहोस्। कुञ्जी बिना पनि तलबाट सिधै हिसाब सोध्न र थप्न मिल्छ।',
  aiOpenSettings: 'सेटिङ खोल्नुहोस्',
  aiLocalNote: 'फोनभित्रकै हिसाबबाट जवाफ दिइयो',
  aiPlaceholder: 'हिसाब सोध्नुहोस्...',
  aiAutoAccept: 'सिधै सेभ गर्ने',
  aiAutoAcceptGroup: 'नसोधेर सिधै सेभ गर्ने',
  aiAutoAcceptHint: 'खोलेपछि सहायकले स्पष्ट रकम भेट्टाउँदा सिधै खातामा राख्नेछ। बन्द भए पहिले जाँच गर्न देखाउँछ।',
  aiAutoAcceptChat: 'कुराकानी (च्याट)',
  aiAutoAcceptVoice: 'आवाज (अडियो)',
  aiAutoAcceptCamera: 'क्यामेराको बिल फोटो',
  aiAutoAcceptUpload: 'अपलोड गरेको फोटो / फाइल',
  aiReadingImage: 'बिल फोटो पढ्दै छु...',
  aiReadingAudio: 'आवाज सुन्दै छु...',
  aiReadFailed: 'रकम स्पष्ट भेटिएन, जाँच गरेर लेख्नुहोस्।',
  aiAttachPhoto: 'फोटो जोड्नुहोस्',
  aiPhotoAttached: 'बिल फोटो जोडियो',
  aiRecordVoice: 'रेकर्ड गर्नुहोस्',
  aiStopVoice: 'रोक्नुहोस्',
  aiVoiceRecorded: 'आवाज रेकर्ड भयो',
  aiWelcomeTitle: 'तपाईंको खाता सहायक',
  aiWelcomeSubtitle: 'बिलको फोटो पठाउनुहोस्, बोल्नुहोस्, वा हिसाबबारे सिधै सोध्नुहोस्।',
  aiThinking: 'हेर्दै छु...',
  aiForecastTitle: 'अर्को महिनाको अनुमान',
  aiEstimateLabel: 'अनुमान मात्र',
  aiBasisMonths: 'पछिल्ला पूरा महिनाको औसत',
  aiNotEnoughForecast: 'अनुमान निकाल्न कम्तीमा २ महिनाको हिसाब चाहिन्छ।',
  aiWhatIfTitle: 'यदि यसो भएमा',
  aiCurrentBase: 'अहिलेको आधार',
  aiAddedAmount: 'थपिने रकम',
  aiNewTotal: 'नयाँ जम्मा',
  aiConfirmSave: 'हिसाब सेभ गर्नुहोस्',
  aiSavedToast: 'सहायकबाट हिसाब सेभ भयो',
  aiSuggestions: [
    'यो महिना खानामा कति खर्च भयो?',
    'अर्को महिनाको अनुमान देखाऊ',
    'यदि १० सुट ४०० मा बेचे कति हुन्छ?',
    'आज सुट बेचेर २०० रुपैयाँ आयो',
  ],
  settingsTitle: 'सेटिङ',
  groupGeneral: 'सामान्य',
  groupSecurity: 'सुरक्षा',
  groupAssistant: 'सहायक र आवाज',
  groupMoney: 'रकम व्यवस्थापन',
  groupData: 'सुरक्षित र रिपोर्ट',
  groupSupport: 'सहायता',
  shopDetails: 'पसलको विवरण',
  shopName: 'पसलको नाम',
  ownerName: 'नाम',
  shopPhone: 'फोन नम्बर',
  shopAddress: 'ठेगाना',
  language: 'भाषा',
  khataEntryLang: 'खाता भाषा',
  khataEntryLangHint: '',
  appearance: 'थिम र रंग',
  aiStop: 'रोक्नुहोस्',
  aiStopped: 'रोकियो',
  aiRepliedToast: 'सहायकले जवाफ पठायो',
  aiInterruptedNotice: 'अघिल्लो प्रश्न बीचमै रोकियो',
  aiRetryLast: 'फेरि पठाउनुहोस्',
  aiModel: 'मोडेल',
  aiBackupModel: 'ब्याकअप एआई',
  aiBackupProvider: 'ब्याकअप सेवा',
  aiBackupHint: 'मुख्य सेवा असफल हुँदा ब्याकअप आफैँ चल्छ',
  aiServerKeyNote: 'गूगल जेमिनी तयार छ। कुनै कुञ्जी चाहिँदैन।',
  aiEndpointLabel: 'एपीआई ठेगाना',
  queueReadyLabel: 'जाँच्न तयार',
  queueProcessAll: 'सबै जाँच्नुहोस्',
  queueFilterWaiting: 'बाँकी',
  queueFilterReady: 'तयार',
  queueFilterFailed: 'असफल',
  queueNeedsAttention: 'ध्यान दिनुपर्ने',
  khataFullscreen: 'पूरा स्क्रिन',
  khataExitFullscreen: 'बाहिर निस्कनुहोस्',
  khataRotate: 'घुमाउनुहोस्',
  khataScrollHint: 'दायाँ-बायाँ सार्नुहोस्',
  insightsMargin: 'बचत दर',
  insightsTopCategories: 'प्रमुख शीर्षक',
  insightsAttention: 'बाँकी काम',
  insightsOpenQueue: 'सूची हेर्नुहोस्',
  aiPhotoModel: 'फोटो मोडेल',
  aiAudioModel: 'आवाज मोडेल',
  aiCapText: 'लेखाइ',
  aiCapPhoto: 'फोटो',
  aiCapAudio: 'आवाज',
  aiKeyOwnHint: 'आफ्नै API कि हाल्नुहोस्। फोनमै सुरक्षित रहन्छ',
  confirmLogoutTitle: 'लगआउट गर्ने?',
  confirmLogoutMsg: 'तपाईंको खाताबाट बाहिर निस्कने हो?',
  confirmLogoutBtn: 'लगआउट',
  confirmDeleteItemTitle: 'हटाउने?',
  confirmDeleteItemMsg: 'यो हटाउने पक्का हो?',
  confirmCloseAppTitle: 'एप बन्द गर्ने?',
  confirmCloseAppMsg: 'दुकान खाता बन्द गर्न चाहनुहुन्छ?',
  stayBtn: 'बस्नुहोस्',
  closeAppBtn: 'बन्द गर्नुहोस्',
  monthCompletedTitle: '{m} को हिसाब सकियो',
  monthCompletedBody: 'रिपोर्ट सुरक्षित गरियो। अब {cur} को नयाँ खाता सुरु भयो।',
  viewReportBtn: 'रिपोर्ट हेर्नुहोस्',
  allMonths: 'सबै महिना',
  insightsTotalSpentMonth: 'यो महिनाको खर्च',
  insightsTotalEarnedMonth: 'यो महिनाको आम्दानी',
  insightsLessThanPrev: '{prev} भन्दा {p} कम',
  insightsMoreThanPrev: '{prev} भन्दा {p} बढी',
  insightsByCategory: 'शीर्षक अनुसार',
  insightsAvgPerDay: 'औसत {a}/दिन',
  insightsEntriesCount: '{n} हिसाब',
  insightsToday: 'आज',
  insightsMonthShort: 'महिना',
  onbWelcomeTitle: 'भाषा छान्नुहोस्',
  onbWelcomeSub: 'सरल दुकान र घरको हिसाब किताब',
  onbShopStepTitle: 'पसलको विवरण',
  onbShopStepSub: 'खरिद बिक्री र खाता कपीमा देखिने नाम',
  onbBalanceStepTitle: 'सुरुको नगद र भाषा',
  onbBalanceStepSub: 'अहिले गल्लामा कति पैसा छ?',
  onbAccountStepTitle: 'ब्याकअप छान्नुहोस्',
  onbAccountStepSub: 'सिधै सुरु गर्नुहोस् वा गुगलबाट सुरक्षित राख्नुहोस्',
  onbStartOffline: 'अफलाइन सुरु गर्नुहोस्',
  onbContinue: 'अगाडि बढ्नुहोस्',
  onbSkip: 'पछि राख्ने',
  onbShopNamePlaceholder: 'जस्तै: रामा स्टोर',
  onbOwnerNamePlaceholder: 'तपाईंको नाम',
  onbBalanceHint: 'थाहा नभए ० नै छोड्नुहोस्',
  defaultShopLabel: 'मेरो पसल',
  insightsNoCategories: 'यो महिनामा कुनै शीर्षक छैन',
  savedOfflineVoice: 'आवाज सुरक्षित भयो। नेट आउँदा आफैँ जाँचिन्छ',
  savedOfflinePhoto: 'फोटो सुरक्षित भयो। नेट आउँदा आफैँ स्क्यान हुन्छ',
  offlineSaveHint: 'नेट नभए पनि बोल्नुहोस् वा फोटो खिच्नुहोस्। फोनमै सुरक्षित रहन्छ।',
  khataPreviewTitle: 'खाता जाँच',
  khataSaveBtn: 'खातामा राख्नुहोस्',
  khataLaterBtn: 'पछि हेरौं',
  tabOverall: 'समग्र',
  activityLogTitle: 'कामको इतिहास',
  activityLogSubtitle: 'थपेको, सच्याएको, हटाएको र सेटिङको पूरा रेकर्ड',
  activityEmpty: 'अहिलेसम्म कुनै काम रेकर्ड भएको छैन।',
  activityClear: 'इतिहास सफा',
  activityFilterAdded: 'थपेको',
  activityFilterEdited: 'सच्याएको',
  activityFilterDeleted: 'हटाएको',
  activityFilterSettings: 'सेटिङ',
  activityFilterAi: 'एआई',
  summaryOverviewTitle: 'पूरा हिसाब सार',
  incomeVsExpenseTitle: '६ महिनाको आय र खर्च',
  moneyOverviewTitle: 'पसलको मुख्य चित्र',
  quickJumpTitle: 'विस्तारमा हेर्नुहोस्',
  khataEntryLangSwitchedToast: 'खाता लेख्ने भाषा बदलियो',
  budgetUpdatedToast: 'बजेट सीमा अपडेट भयो',
  goalAddedToast: 'नयाँ बचत लक्ष्य थपियो',
  recurringAddedToast: 'मासिक खर्च थपियो',
  openingBalanceUpdatedToast: 'सुरुको मौज्दात अपडेट भयो',
  shopUpdatedToast: 'पसलको विवरण अपडेट भयो',
  reminderUpdatedToast: 'दैनिक सम्झाउनी अपडेट भयो',
  activityAddedEntry: 'खातामा थपियो',
  activityEditedEntry: 'खाता सच्याइयो',
  activityDeletedEntry: 'हटाएर रद्दीमा राखियो',
  activityRestoredEntry: 'फेरि फिर्ता ल्याइयो',
  activityPermDeletedEntry: 'सधैंको लागि हटाइयो',
  activityEmptiedBin: 'रद्दी टोकरी खाली गरियो',
  activityBatchSaved: 'एकैसाथ खातामा राखियो',
  activityQueueDeleted: 'बाँकी सूचीबाट हटाइयो',
  activitySettingsChanged: 'सेटिङ बदलियो',
  activityAiAction: 'एआईले काम गर्यो',
  activityBackup: 'ब्याकअप काम',
  activityDayClosed: 'आजको हिसाब बन्द',
  activityClearedToast: 'इतिहास सफा गरियो',
  draftsSavedNotice: 'बाँकी सूचीमा सुरक्षित छ। नहटाएसम्म हराउँदैन',
  largeText: 'ठूलो अक्षर',
  favorites: 'छिटो टिप्ने',
  markAllRead: 'सबै पढियो',
  clearAll: 'सबै हटाउनुहोस्',
  noNotifications: 'अहिले कुनै नयाँ सूचना छैन',
  calcHint: 'जोड वा गुणन लेख्न मिल्छ (जस्तै: २००+३५०)',
  khataBook: 'खाता कपी',
  khataBookTitle: 'हिसाब कपी',
  pageLabel: 'पाना',
  pageView: 'पाना',
  scrollView: 'स्क्रोल',
  sheetTotal: 'जम्मा',
  colDescription: 'विवरण',
  prevPage: 'अघिल्लो',
  nextPage: 'अर्को',
  broughtForward: 'अघिल्लो बाँकी',
  carriedForward: 'अर्को पानामा',
  pageTotal: 'जम्मा',
  simpleWhat: 'हिसाब',
  simpleAmount: 'रकम',
  simpleMoneyIn: 'आय',
  simpleMoneyOut: 'खर्च',
  simpleCashLeft: 'बाँकी',
  simpleOnCredit: 'उधारी',
  simpleNotePreview: 'कपीमा देखिने रूप',
  viewInCopy: 'कपीमा हेर्नुहोस्',
  voiceCaptured: 'आवाजबाट टिपियो',
  billCaptured: 'बिल फोटोबाट',
  uploadCaptured: 'फाइलबाट',
  profilePhoto: 'प्रोफाइल फोटो',
  changePhoto: 'फोटो फेर्नुहोस्',
  removeProfilePhoto: 'फोटो हटाउनुहोस्',
  photoUpdated: 'फोटो सुरक्षित भयो',
  cashTally: 'नोट गन्ने हिसाब',
  cashTallyHint: 'गल्लाको नोट र खाताको नगद मिलान गर्नुहोस्',
  countedCash: 'गनेको नगद',
  ledgerCash: 'खाता अनुसार नगद',
  cashExact: 'हिसाब ठ्याक्कै मिल्यो',
  cashShort: 'नगद कम छ',
  cashOver: 'नगद बढी छ',
  coinsOther: 'सिक्का / अन्य',
  resetCount: 'फेरि गन्नुहोस्',
  addFavorite: 'नयाँ छिटो टिप्ने थप्नुहोस्',
  favoriteName: 'सामानको नाम',
  noFavoritesYet: 'कुनै छिटो टिप्ने बटन छैन',
  tapBarHint: 'विवरण हेर्न कुनै महिनामा थिच्नुहोस्',
  tapSliceHint: 'रकम हेर्न वर्गमा थिच्नुहोस्',
  allCategories: 'सबै वर्ग',
  themeDark: 'गाढा',
  themeLight: 'उज्यालो',
  themeSystem: 'फोन अनुसार',
  notifications: 'सम्झना र सूचना',
  pinLock: 'सुरक्षा ताल्चा',
  enterPin: 'चार अंकको गोप्य अंक थिच्नुहोस्',
  setPin: 'ताल्चा लगाउनुहोस्',
  pinMismatch: 'अंक मिलेन',
  pinIncorrect: 'गलत अंक, फेरि प्रयास गर्नुहोस्',
  removePin: 'ताल्चा हटाउनुहोस्',
  privacyNote: 'तपाईंको सबै हिसाब यही फोनमै रहन्छ। कुनै खाता वा लगइन चाहिँदैन।',
  aiSettings: 'सहायक सेटिङ',
  aiEnable: 'सहायक खोल्ने',
  aiProvider: 'सेवा छान्नुहोस्',
  aiApiKey: 'गोप्य कुञ्जी',
  aiTestKey: 'कुञ्जी जाँच्नुहोस्',
  aiTesting: 'जाँच्दै छु...',
  aiKeySuccess: 'कुञ्जी ठीक छ',
  aiKeyFailed: 'कुञ्जी मिलेन वा इन्टरनेट छैन',
  queueSettings: 'आवाज र फोटो नियम',
  autoSendOnline: 'इन्टरनेट आएपछि आफैं पठाउने',
  scheduleTimer: 'कति समयमा पठाउने',
  autoSaveClear: 'स्पष्ट हुँदा सिधै सेभ गर्ने',
  moneyHelpers: 'नगद, बजेट र लक्ष्य',
  openingBalance: 'सुरुको नगद',
  dayClose: 'दिनको हिसाब बन्द',
  closeDayNow: 'आजको हिसाब बन्द गर्नुहोस्',
  dayClosedToast: 'आजको हिसाब बन्द भयो',
  budgets: 'खर्च सीमा',
  goals: 'बचत लक्ष्य',
  addGoal: 'नयाँ लक्ष्य थप्नुहोस्',
  goalTitle: 'लक्ष्यको नाम',
  goalTarget: 'लक्ष्य रकम',
  goalSaved: 'अहिलेसम्म बचत',
  recurring: 'नियमित खर्च',
  addRecurring: 'नियमित खर्च थप्नुहोस्',
  recurringTitle: 'खर्चको नाम',
  recurringDay: 'महिनाको गते',
  postDueNow: 'आजको नियमित खर्च लेख्नुहोस्',
  reminders: 'सम्झना समय',
  dailyReminder: 'दैनिक हिसाब सम्झना',
  udhariReminder: 'उधारी सम्झना',
  monthEndReminder: 'महिनाको अन्त्य सम्झना',
  backupReminder: 'जगेडा सम्झना',
  backupRestore: 'जगेडा र रिपोर्ट',
  downloadBackup: 'जगेडा फाइल राख्नुहोस्',
  restoreReplace: 'बदल्नुहोस्',
  restoreMerge: 'जोड्नुहोस्',
  backupDone: 'जगेडा फाइल सुरक्षित भयो',
  restoreDone: 'हिसाब फिर्ता आयो',
  restoreError: 'फाइल मिलेन',
  autoBackupNote: 'हप्तामा एक पटक जगेडा फाइल राख्नु सुरक्षित हुन्छ।',
  helpTips: 'सहायता र सुझाव',
  about: 'एपको बारेमा',
  installApp: 'फोनमा राख्नुहोस्',
  langPickTitle: 'भाषा छान्नुहोस्',
  langPickSubtitle: 'तपाईंलाई सजिलो हुने भाषा रोज्नुहोस्',
  continueBtn: 'अगाडि बढ्नुहोस्',
  skipBtn: 'छोड्नुहोस्',
  startBtn: 'सुरु गर्नुहोस्',
  backBtn: 'पछाडि',
  welcomeSlides: [
    { title: 'दैनिक हिसाब सजिलै लेख्नुहोस्', body: 'पायो र दियो दुवै हिसाब कागजको खाता जस्तै सफासँग फोनमै राख्नुहोस्।' },
    { title: 'आवाज वा फोटोबाट तुरुन्त टिप्नुहोस्', body: 'लेख्न गाह्रो भए बोल्नुहोस् वा बिलको फोटो खिच्नुहोस्। इन्टरनेट नभए पनि सुरक्षित रहन्छ।' },
    { title: 'उधारी र नाफा तुरुन्त थाहा पाउनुहोस्', body: 'कसले कति दिन बाँकी छ र यो महिना कति नाफा भयो भन्ने एकै नजरमा हेर्नुहोस्।' },
  ],
  tips: [
    'बिक्री लेख्दा किनेको मूल्य राखे नाफा आफैं हिसाब हुन्छ।',
    'उधारीमा दिएको रकम फिर्ता आएपछि मात्र हातको नगदमा जोडिन्छ।',
    'हप्तामा एक पटक जगेडा फाइल राख्नुहोस्, हिसाब कहिल्यै हराउँदैन।',
  ],
  closeBtn: 'बन्द गर्नुहोस्',
  clearBtn: 'सफा गर्नुहोस्',
  doneBtn: 'सकियो',
  confirmDelete: 'के तपाईं साँच्चै मेटाउन चाहनुहुन्छ?',
  paymentModeLabel: 'भुक्तानी माध्यम',
  modeCash: 'नगद',
  modeQr: 'फोनपे / क्यूआर',
  modeWallet: 'इसेवा / खल्ती',
  modeBank: 'बैंक',
  digitalBalances: 'डिजिटल बाँकी',
  phoneOptional: 'फोन नम्बर (ऐच्छिक)',
  dueDateOptional: 'तिर्ने मिति (ऐच्छिक)',
  overdueLabel: 'भाका नाघ्यो',
  callCustomer: 'फोन',
  smsReminder: 'एसएमएस',
  whatsappReminder: 'ह्वाट्सएप',
  continueWithGoogle: 'गुगलबाट अगाडि बढ्नुहोस्',
  useOfflineGuest: 'यही फोनमा अफलाइन चलाउनुहोस्',
  accountIsolatedNote: 'हरेक गुगल खाताको हिसाब छुट्टै र सुरक्षित रहन्छ।',
  importGuestTitle: 'अघिल्ला अफलाइन हिसाब भेटिए',
  importGuestHint: 'के यी {n} वटा हिसाब यो गुगल खातामा सार्ने हो?',
  importGuestBtn: 'खातामा सार्नुहोस्',
  switchAccount: 'खाता बदल्नुहोस्',
  storageFullWarning: 'फोनको भण्डारण भरिँदैछ। कृपया जगेडा फाइल राख्नुहोस्।',
  filterType: 'प्रकार',
  filterPayment: 'माध्यम',
  filterFrom: 'देखि',
  filterTo: 'सम्म',
  clearFilters: 'फिल्टर हटाउनुहोस्',
  forgotPinGoogle: 'ताल्चा बिर्सनुभयो? गुगलबाट खोल्नुहोस्',
  pinLockedCooldown: '{n} सेकेन्ड पर्खनुहोस्',
  pinResetDone: 'सुरक्षा ताल्चा हटाइयो',
  pinAutoLockNote: '२ मिनेट बाहिर रहेपछि एप आफैँ लक हुन्छ।',
  unsavedChangesConfirm: 'लेखेको हिसाब सेभ नगरी बन्द गर्ने हो?',
  discardBtn: 'बन्द गर्नुहोस्',
  keepEditingBtn: 'सेभ गर्न फर्कनुहोस्',
  khataSearchPlaceholder: 'कपीभित्र खोज्नुहोस्...',
  noMatchingRows: 'मिल्ने हिसाब भेटिएन',
  pauseBtn: 'रोक्नुहोस्',
  resumeBtn: 'जारी',
  recordingPaused: 'रेकर्ड रोकिएको छ',
  recordingLive: 'रेकर्ड हुँदैछ',
  queuePauseBtn: 'पज',
  queueResumeBtn: 'सुरु',
  queuePausedNotice: 'लाइनको जाँच रोकिएको छ। "सुरु" थिच्दा फेरि चल्छ।',
  savedClipOnBack: 'लाइनमा सुरक्षित राखियो',
  aiTimedOutMsg: 'AI ले धेरै समय लियो। फेरि प्रयास गर्नुहोस्।',
  aiNoEntriesFound: 'स्पष्ट रकम भेटिएन। फेरि प्रयास वा आफैँ लेख्नुहोस्।',
  keepInQueueBtn: 'लाइनमा राख्नुहोस्',
  openManualBtn: 'आफैँ लेख्नुहोस्',
  booksTitle: 'मेरा खाताहरू',
  booksHint: 'दुकान, घर, व्यक्तिगत वा खेती जस्ता जति पनि खाता थप्नुहोस्',
  addBookBtn: 'थप्नुहोस्',
  newBookPlaceholder: 'जस्तै: खेती, व्यक्तिगत, भाडा',
  currencyLabel: 'मुद्रा',
  whichBookLabel: 'कुन खातामा?',
  bookAddedToast: 'नयाँ खाता थपियो',
  bookRemovedToast: 'खाता हटाइयो',
  minOneBookToast: 'कम्तीमा एउटा खाता हुनुपर्छ',
  categories: {
    stock: 'सामान खरिद',
    rent: 'घर/भाडा',
    utilities: 'बिजुली/पानी',
    transport: 'यातायात',
    food: 'खाना',
    salary: 'तलब',
    packing: 'प्याकिङ',
    other: 'अन्य',
    sales: 'बिक्री',
    tailoring: 'सिलाई',
    commission: 'कमिसन',
    other_in: 'अन्य आय',
  },
};

const hi: Translations = {
  appName: 'दुकान खाता',
  shop: 'दुकान',
  homeScope: 'घर',
  greetingMorning: 'नमस्ते',
  greetingWelcome: 'आपके खाते में स्वागत है',
  thisMonthIncome: 'इस महीने की आय',
  thisMonth: 'इस महीने',
  todayTotal: 'आज का कुल',
  todayIncome: 'आज आय',
  todayExpense: 'आज खर्च',
  cashInHand: 'हाथ में नकद',
  mostExpenses: 'मुख्य खर्च',
  yourIncome: 'आपकी आय',
  recentActivity: 'हाल के हिसाब',
  seeAll: 'सब देखें',
  camera: 'कैमरा',
  voice: 'आवाज',
  upload: 'फाइल',
  manualAdd: 'नया हिसाब लिखें',
  addEntry: 'हिसाब जोड़ें',
  editEntry: 'हिसाब सुधारें',
  moneyIn: 'मिला',
  moneyOut: 'दिया',
  udhariGiven: 'उधार दिया',
  udhariTaken: 'उधार लिया',
  udhariRepaidIn: 'उधार वापस आया',
  udhariRepaidOut: 'उधार चुकाया',
  amount: 'रकम',
  costPrice: 'खरीद मूल्य',
  costPriceHint: 'लाभ निकालने के लिए',
  quantity: 'संख्या',
  note: 'विवरण',
  notePlaceholder: 'जैसे: सूट बिक्री, चाय खर्च',
  category: 'श्रेणी',
  personName: 'व्यक्ति का नाम',
  personOptional: 'नाम (वैकल्पिक)',
  dateBs: 'तिथि',
  receiptPhoto: 'रसीद की फोटो',
  attachPhoto: 'फोटो जोड़ें',
  viewPhoto: 'फोटो देखें',
  removePhoto: 'फोटो हटाएं',
  repeatLast: 'पिछला दोहराएं',
  duplicate: 'नकल करें',
  quickAmounts: 'तेज रकम',
  save: 'सहेजें',
  cancel: 'रद्द',
  edit: 'सुधारें',
  delete: 'हटाएं',
  undo: 'वापस लाएं',
  redo: 'फिर से लागू करें',
  undoneToast: 'पिछला बदलाव वापस लिया गया',
  redoneToast: 'फिर से लागू किया गया',
  saveAll: 'सभी सहेजें',
  editManual: 'हाथ से सुधारें',
  editWithAI: 'सहायक से सुधारें',
  aiEditPlaceholder: 'जैसे: पेंसिल की रकम ९००० करो या दूसरा हटाओ',
  aiEditFailed: 'बदलाव नहीं हो सका, हाथ से सुधारें।',
  foundEntries: '{n} हिसाब मिले',
  removeItem: 'हटाएं',
  unnamedCredit: 'बिना नाम उधार',
  simpleView: 'सरल कॉपी',
  accountView: 'लेखा बही',
  cloudBackup: 'क्लाउड सुरक्षा',
  cloudSignedOutHint: 'फोन खोने पर भी हिसाब सुरक्षित रखने के लिए गूगल से जुड़ें।',
  signInGoogle: 'गूगल से जुड़ें',
  signOut: 'लॉग आउट करें',
  syncNow: 'अभी सुरक्षित करें',
  syncingNow: 'सुरक्षित हो रहा है...',
  syncedJustNow: 'अभी सुरक्षित हुआ',
  syncError: 'इंटरनेट जांचें',
  syncProtected: 'क्लाउड में सुरक्षित है',
  profitLabel: 'लाभ',
  lossLabel: 'हानि',
  evenLabel: 'बराबर',
  phoneNotifsTitle: 'फोन सूचनाएं',
  phoneNotifsHint: 'दैनिक हिसाब और उधारी की याद फोन पर पाएं।',
  enablePhoneNotifs: 'सूचना चालू करें',
  phoneNotifsOn: 'फोन सूचना चालू है',
  phoneNotifsBlocked: 'ब्राउज़र सेटिंग में सूचना की अनुमति दें।',
  phoneNotifsUnsupported: 'इस ब्राउज़र में फोन सूचना उपलब्ध नहीं है।',
  sendTestNotif: 'टेस्ट सूचना भेजें',
  testNotifSent: 'टेस्ट सूचना भेजी गई',
  testNotifTitle: 'दुकान खाता याद',
  testNotifBody: 'आज का हिसाब लिखना न भूलें।',
  dailyReminderBanner: 'आज अभी कोई हिसाब नहीं लिखा गया है।',
  autoReadingHint: 'बोलने या फोटो चुनते ही अपने-आप पढ़ लिया जाएगा...',
  reReadWithAI: 'फिर से पढ़ें',
  confirmDeleteTitle: 'हिसाब हटाएं?',
  confirmDeletePermanentTitle: 'हमेशा के लिए हटाएं?',
  confirmDeleteHint: 'पुष्टि के लिए नीचे Delete लिखें। यह ३० दिन तक रीसाइकल बिन में सुरक्षित रहेगा।',
  confirmDeletePermanentHint: 'पुष्टि के लिए नीचे Delete लिखें। यह वापस नहीं आएगा।',
  typeDeletePlaceholder: 'Delete लिखें',
  movedToRecycleBin: 'रीसाइकल बिन में भेजा गया (३० दिन)',
  recycleBinTitle: 'रीसाइकल बिन',
  recycleBinEmpty: 'रीसाइकल बिन खाली है',
  recycleBinRetentionNote: 'हटाए गए हिसाब ३० दिन तक सुरक्षित रहते हैं, फिर अपने-आप हट जाते हैं।',
  daysLeftLabel: '{n} दिन बाकी',
  restoreEntry: 'वापस लाएं',
  entryRestored: 'हिसाब वापस आ गया',
  deleteForever: 'हमेशा के लिए हटाएं',
  emptyRecycleBin: 'बिन खाली करें',
  permanentDeletedToast: 'हमेशा के लिए हटाया गया',
  newChat: 'नई बातचीत',
  newChatStarted: 'नई बातचीत शुरू हुई',
  pastChats: 'पुरानी बातचीत',
  noPastChats: 'कोई पुरानी बातचीत नहीं है',
  savedDraftInQueue: 'हिसाब कतार में सुरक्षित रखा गया',
  pendingReviewsLabel: '{n} जाँचने बाकी हिसाब',
  openPendingReviews: 'देखें',
  keepForLater: 'बाद में देखें',
  themeSwitchedToast: 'थीम बदल दी गई',
  langSwitchedToast: 'भाषा बदल दी गई',
  entrySaved: 'हिसाब सहेजा गया',
  entryDeleted: 'हिसाब हटाया गया',
  entryUpdated: 'हिसाब सुधारा गया',
  invalidAmount: 'कृपया सही रकम लिखें',
  personRequired: 'उधार के लिए नाम लिखें',
  confirmEntry: 'जांच और पुष्टि',
  aiFilledNote: 'चुने हुए विवरण बदल सकते हैं',
  registerDate: 'तिथि',
  registerParticular: 'विवरण',
  registerDr: 'दिया',
  registerCr: 'मिला',
  registerBalance: 'शेष',
  demoBanner: 'उदाहरण के हिसाब दिख रहे हैं',
  removeDemo: 'उदाहरण हटाएं',
  demoRemoved: 'उदाहरण हिसाब हटाए गए',
  queueWaitingBanner: 'भेजने बाकी हिसाब',
  queueTitle: 'कतार सूची',
  queueEmpty: 'अभी कोई बाकी हिसाब नहीं है',
  queueWaiting: 'प्रतीक्षा में',
  queueSending: 'भेजा जा रहा है',
  queueRetrying: 'फिर प्रयास',
  queueFailed: 'असफल',
  retryNow: 'अभी प्रयास करें',
  reviewAndSave: 'जांचकर सहेजें',
  holdToSpeak: 'बोलने के लिए दबाएं',
  listening: 'सुन रहा हूं...',
  voiceNotSupported: 'इस फोन में आवाज पहचान नहीं है, नीचे लिखें',
  voiceFallbackLabel: 'या यहां लिखें',
  voiceFallbackPlaceholder: 'जैसे: आज सूट बेचकर २०० रुपये आए',
  parseEntry: 'हिसाब बनाएं',
  offlineNote: 'इंटरनेट नहीं है। हिसाब फोन में सुरक्षित है',
  onlineNote: 'इंटरनेट जुड़ा है',
  insightsTitle: 'विश्लेषण',
  tabSpending: 'खर्च',
  tabIncome: 'आय',
  tabUdhari: 'उधारी',
  tabGoals: 'लक्ष्य',
  tabProfit: 'लाभ',
  totalSpent: 'कुल खर्च',
  totalIncome: 'कुल आय',
  totalProfit: 'कुल लाभ',
  profitMargin: 'लाभ दर',
  bestProfitItem: 'सबसे ज्यादा लाभ वाली वस्तु',
  bestDay: 'सबसे अच्छा दिन',
  bestCategory: 'सबसे ज्यादा लाभ श्रेणी',
  spendingTrend: '६ महीने का खर्च',
  incomeTrend: '६ महीने की आय',
  underBudgetTitle: 'अच्छी बचत हो रही है',
  nearBudgetTitle: 'बजट के करीब पहुंच गए',
  overBudgetTitle: 'बजट से अधिक खर्च हुआ',
  noInsightData: 'इस महीने अभी हिसाब नहीं है',
  noEntriesYet: 'अभी तक कोई हिसाब नहीं है',
  noEntriesHint: 'नीचे बटन दबाकर पहला हिसाब लिखें',
  noUdhariYet: 'कोई उधारी बाकी नहीं है',
  noProfitYet: 'लाभ के लिए बिक्री में खरीद मूल्य लिखें',
  udhariTitle: 'उधारी खाता',
  youWillGet: 'लेना बाकी',
  youWillGive: 'देना बाकी',
  settled: 'चुकता',
  recordRepayment: 'वापसी लिखें',
  repaymentAmount: 'वापसी रकम',
  shareKhata: 'खाता भेजें',
  sendReminder: 'याद दिलाएं',
  reminderCopied: 'संदेश कॉपी हो गया',
  historyTitle: 'हिसाब इतिहास',
  searchPlaceholder: 'नाम, विवरण या रकम खोजें',
  filterAll: 'सभी',
  sortNewest: 'नया पहले',
  sortOldest: 'पुराना पहले',
  sortHigh: 'ज्यादा रकम',
  sortLow: 'कम रकम',
  daySubtotal: 'दिन का कुल',
  searchTotal: 'खोज का कुल',
  monthReportTitle: 'मासिक रिपोर्ट',
  report30Title: '३० दिन की रिपोर्ट',
  report30Ready: 'आपकी ३० दिन की रिपोर्ट तैयार है',
  exportText: 'संदेश भेजें',
  exportCsv: 'तालिका फाइल',
  exportPdf: 'प्रिंट करें',
  exportPng: 'फोटो बनाएं',
  netBalance: 'बची रकम',
  aiTitle: 'सहायक',
  aiSubtitle: 'आपके खाते से सीधे जवाब',
  aiOffTitle: 'निजी सहायक कुंजी बंद है',
  aiOffDesc: 'सेटिंग में जाकर अपनी कुंजी जोड़ें। बिना कुंजी भी नीचे से हिसाब पूछ सकते हैं।',
  aiOpenSettings: 'सेटिंग खोलें',
  aiLocalNote: 'फोन के हिसाब से जवाब दिया गया',
  aiPlaceholder: 'हिसाब पूछें...',
  aiAutoAccept: 'सीधे सहेजें',
  aiAutoAcceptGroup: 'बिना पूछे सीधे सहेजें',
  aiAutoAcceptHint: 'चालू होने पर स्पष्ट रकम मिलने पर हिसाब सीधे खाते में जुड़ जाएगा। बंद होने पर पहले जांचने का मौका मिलेगा।',
  aiAutoAcceptChat: 'बातचीत (चैट)',
  aiAutoAcceptVoice: 'आवाज़ (ऑडियो)',
  aiAutoAcceptCamera: 'कैमरे की बिल फोटो',
  aiAutoAcceptUpload: 'अपलोड की गई फोटो / फाइल',
  aiReadingImage: 'बिल की फोटो पढ़ी जा रही है...',
  aiReadingAudio: 'आवाज़ सुनी जा रही है...',
  aiReadFailed: 'रकम स्पष्ट नहीं मिली, कृपया जांचकर लिखें।',
  aiAttachPhoto: 'फोटो जोड़ें',
  aiPhotoAttached: 'बिल फोटो जोड़ी गई',
  aiRecordVoice: 'रिकॉर्ड करें',
  aiStopVoice: 'रोकें',
  aiVoiceRecorded: 'आवाज़ रिकॉर्ड हो गई',
  aiWelcomeTitle: 'आपका खाता सहायक',
  aiWelcomeSubtitle: 'बिल की फोटो भेजें, बोलें, या अपने खाते से जुड़ा सवाल पूछें।',
  aiThinking: 'देख रहा हूं...',
  aiForecastTitle: 'अगले महीने का अनुमान',
  aiEstimateLabel: 'केवल अनुमान',
  aiBasisMonths: 'पिछले पूरे महीनों का औसत',
  aiNotEnoughForecast: 'अनुमान के लिए कम से कम २ महीने का हिसाब चाहिए।',
  aiWhatIfTitle: 'अगर ऐसा हो',
  aiCurrentBase: 'अभी का आधार',
  aiAddedAmount: 'जुड़ने वाली रकम',
  aiNewTotal: 'नया कुल',
  aiConfirmSave: 'हिसाब सहेजें',
  aiSavedToast: 'सहायक से हिसाब सहेजा गया',
  aiSuggestions: [
    'इस महीने खाने पर कितना खर्च हुआ?',
    'अगले महीने का अनुमान दिखाओ',
    'अगर १० सूट ४०० में बेचूं तो कितना होगा?',
    'आज सूट बेचकर २०० रुपये आए',
  ],
  settingsTitle: 'सेटिंग',
  groupGeneral: 'सामान्य',
  groupSecurity: 'सुरक्षा',
  groupAssistant: 'सहायक और आवाज',
  groupMoney: 'रकम प्रबंधन',
  groupData: 'सुरक्षा और रिपोर्ट',
  groupSupport: 'सहायता',
  shopDetails: 'दुकान का विवरण',
  shopName: 'दुकान का नाम',
  ownerName: 'नाम',
  shopPhone: 'फोन नंबर',
  shopAddress: 'पता',
  language: 'भाषा',
  khataEntryLang: 'खाता भाषा',
  khataEntryLangHint: '',
  appearance: 'रंग और थीम',
  aiStop: 'रोकें',
  aiStopped: 'रोका गया',
  aiRepliedToast: 'सहायक ने जवाब भेजा',
  aiInterruptedNotice: 'पिछला सवाल बीच में रुक गया',
  aiRetryLast: 'फिर से भेजें',
  aiModel: 'मॉडल',
  aiBackupModel: 'बैकअप एआई',
  aiBackupProvider: 'बैकअप सेवा',
  aiBackupHint: 'मुख्य सेवा विफल होने पर बैकअप अपने आप चलेगा',
  aiServerKeyNote: 'गूगल जेमिनी तैयार है। कोई कुंजी नहीं चाहिए।',
  aiEndpointLabel: 'एपीआई पता',
  queueReadyLabel: 'जांच के लिए तैयार',
  queueProcessAll: 'सब जांचें',
  queueFilterWaiting: 'प्रतीक्षा',
  queueFilterReady: 'तैयार',
  queueFilterFailed: 'विफल',
  queueNeedsAttention: 'ध्यान दें',
  khataFullscreen: 'फुल स्क्रीन',
  khataExitFullscreen: 'बाहर निकलें',
  khataRotate: 'घुमाएं',
  khataScrollHint: 'दाएं-बाएं स्क्रॉल करें',
  insightsMargin: 'बचत दर',
  insightsTopCategories: 'मुख्य श्रेणियां',
  insightsAttention: 'बाकी काम',
  insightsOpenQueue: 'कतार खोलें',
  aiPhotoModel: 'फोटो मॉडल',
  aiAudioModel: 'आवाज मॉडल',
  aiCapText: 'टेक्स्ट',
  aiCapPhoto: 'फोटो',
  aiCapAudio: 'आवाज',
  aiKeyOwnHint: 'अपनी API कुंजी डालें। फोन में सुरक्षित रहती है',
  confirmLogoutTitle: 'लॉगआउट करें?',
  confirmLogoutMsg: 'क्या आप अपने खाते से बाहर निकलना चाहते हैं?',
  confirmLogoutBtn: 'लॉगआउट',
  confirmDeleteItemTitle: 'हटाएं?',
  confirmDeleteItemMsg: 'क्या आप इसे वाकई हटाना चाहते हैं?',
  confirmCloseAppTitle: 'ऐप बंद करें?',
  confirmCloseAppMsg: 'क्या आप दुकान खाता बंद करना चाहते हैं?',
  stayBtn: 'रुकें',
  closeAppBtn: 'बंद करें',
  monthCompletedTitle: '{m} का हिसाब पूरा हुआ',
  monthCompletedBody: 'रिपोर्ट सेव हो गई। अब {cur} का नया खाता शुरू हुआ।',
  viewReportBtn: 'रिपोर्ट देखें',
  allMonths: 'सभी महीने',
  insightsTotalSpentMonth: 'इस महीने का खर्च',
  insightsTotalEarnedMonth: 'इस महीने की कमाई',
  insightsLessThanPrev: '{prev} से {p} कम',
  insightsMoreThanPrev: '{prev} से {p} ज्यादा',
  insightsByCategory: 'श्रेणी अनुसार',
  insightsAvgPerDay: 'औसत {a}/दिन',
  insightsEntriesCount: '{n} एंट्री',
  insightsToday: 'आज',
  insightsMonthShort: 'महीना',
  onbWelcomeTitle: 'भाषा चुनें',
  onbWelcomeSub: 'दुकान और घर का आसान हिसाब किताब',
  onbShopStepTitle: 'दुकान का विवरण',
  onbShopStepSub: 'खाता कॉपी और रिपोर्ट में दिखने वाला नाम',
  onbBalanceStepTitle: 'शुरुआती नकद और भाषा',
  onbBalanceStepSub: 'अभी गल्ले में कितने रुपये हैं?',
  onbAccountStepTitle: 'बैकअप चुनें',
  onbAccountStepSub: 'सीधे शुरू करें या गूगल से सुरक्षित रखें',
  onbStartOffline: 'ऑफलाइन शुरू करें',
  onbContinue: 'आगे बढ़ें',
  onbSkip: 'बाद में',
  onbShopNamePlaceholder: 'जैसे: रामा स्टोर',
  onbOwnerNamePlaceholder: 'आपका नाम',
  onbBalanceHint: 'पता न हो तो ० ही छोड़ें',
  defaultShopLabel: 'मेरी दुकान',
  insightsNoCategories: 'इस महीने कोई डेटा नहीं',
  savedOfflineVoice: 'आवाज सुरक्षित है। नेट आने पर जांची जाएगी',
  savedOfflinePhoto: 'फोटो सुरक्षित है। नेट आने पर स्कैन होगी',
  offlineSaveHint: 'बिना नेट के भी बोलें या फोटो लें। फोन में सुरक्षित रहेगा।',
  khataPreviewTitle: 'खाता जांच',
  khataSaveBtn: 'खाते में रखें',
  khataLaterBtn: 'बाद में',
  tabOverall: 'कुल सार',
  activityLogTitle: 'गतिविधि इतिहास',
  activityLogSubtitle: 'जोड़ी, बदली, हटाई गई और सेटिंग्स का पूरा रिकॉर्ड',
  activityEmpty: 'अभी तक कोई गतिविधि रिकॉर्ड नहीं हुई है।',
  activityClear: 'साफ करें',
  activityFilterAdded: 'जोड़ा गया',
  activityFilterEdited: 'बदला गया',
  activityFilterDeleted: 'हटाया गया',
  activityFilterSettings: 'सेटिंग्स',
  activityFilterAi: 'एआई',
  summaryOverviewTitle: 'पूरा हिसाब सार',
  incomeVsExpenseTitle: '6 महीने की आय और खर्च',
  moneyOverviewTitle: 'मुख्य झलक',
  quickJumpTitle: 'विस्तार से देखें',
  khataEntryLangSwitchedToast: 'खाता लिखने की भाषा बदल गई',
  budgetUpdatedToast: 'बजेट सीमा अपडेट हो गई',
  goalAddedToast: 'नया बचत लक्ष्य जुड़ गया',
  recurringAddedToast: 'मासिक खर्च जुड़ गया',
  openingBalanceUpdatedToast: 'शुरुआती शेष अपडेट हुआ',
  shopUpdatedToast: 'दुकान विवरण अपडेट हुआ',
  reminderUpdatedToast: 'दैनिक रिमाइंडर अपडेट हुआ',
  activityAddedEntry: 'खाते में जोड़ा गया',
  activityEditedEntry: 'खाते में बदलाव',
  activityDeletedEntry: 'हटाकर रीसायकल बिन में भेजा',
  activityRestoredEntry: 'फिर से वापस लाया गया',
  activityPermDeletedEntry: 'हमेशा के लिए हटाया गया',
  activityEmptiedBin: 'रीसायकल बिन खाली किया गया',
  activityBatchSaved: 'एक साथ खाते में जोड़ा गया',
  activityQueueDeleted: 'कतार से हटाया गया',
  activitySettingsChanged: 'सेटिंग बदली गई',
  activityAiAction: 'एआई द्वारा किया गया',
  activityBackup: 'बैकअप कार्य',
  activityDayClosed: 'दिन का हिसाब बंद',
  activityClearedToast: 'इतिहास साफ हो गया',
  draftsSavedNotice: 'कतार में सुरक्षित है। हटाने या सेव करने तक नहीं गायब होगा',
  largeText: 'बड़े अक्षर',
  favorites: 'त्वरित प्रविष्टि',
  markAllRead: 'सब पढ़ा हुआ',
  clearAll: 'सब साफ करें',
  noNotifications: 'अभी कोई नई सूचना नहीं है',
  calcHint: 'जोड़ या गुणा लिख सकते हैं (जैसे: २००+३५०)',
  khataBook: 'खाता कॉपी',
  khataBookTitle: 'मेरी हिसाब कॉपी',
  pageLabel: 'पन्ना',
  pageView: 'पन्ने',
  scrollView: 'स्क्रॉल',
  sheetTotal: 'कुल',
  colDescription: 'विवरण',
  prevPage: 'पिछला पन्ना',
  nextPage: 'अगला पन्ना',
  broughtForward: 'पिछला शेष',
  carriedForward: 'अगले पन्ने पर',
  pageTotal: 'पन्ने का योग',
  simpleWhat: 'हिसाब',
  simpleAmount: 'रकम',
  simpleMoneyIn: 'आया',
  simpleMoneyOut: 'गया',
  simpleCashLeft: 'बचा नकद',
  simpleOnCredit: 'उधार',
  simpleNotePreview: 'कॉपी में ऐसे दिखेगा',
  viewInCopy: 'कॉपी में देखें',
  voiceCaptured: 'आवाज़ से दर्ज',
  billCaptured: 'बिल फोटो से',
  uploadCaptured: 'फाइल से',
  profilePhoto: 'प्रोफाइल फोटो',
  changePhoto: 'फोटो बदलें',
  removeProfilePhoto: 'फोटो हटाएं',
  photoUpdated: 'फोटो सहेजी गई',
  cashTally: 'नोट गिनती मिलान',
  cashTallyHint: 'गल्ले के नोट और खाते की नकद का मिलान करें',
  countedCash: 'गिनी गई नकद',
  ledgerCash: 'खाते के अनुसार नकद',
  cashExact: 'हिसाब बिल्कुल सही मिला',
  cashShort: 'नकद कम है',
  cashOver: 'नकद अधिक है',
  coinsOther: 'सिक्के / अन्य',
  resetCount: 'फिर से गिनें',
  addFavorite: 'त्वरित प्रविष्टि जोड़ें',
  favoriteName: 'वस्तु का नाम',
  noFavoritesYet: 'कोई त्वरित बटन नहीं है',
  tapBarHint: 'विवरण के लिए किसी भी महीने पर टैप करें',
  tapSliceHint: 'रकम देखने के लिए किसी हिस्से पर टैप करें',
  allCategories: 'सभी श्रेणियां',
  themeDark: 'गहरा',
  themeLight: 'हल्का',
  themeSystem: 'फोन अनुसार',
  notifications: 'सूचना और याद',
  pinLock: 'सुरक्षा ताला',
  enterPin: 'चार अंकों का गुप्त नंबर दबाएं',
  setPin: 'ताला लगाएं',
  pinMismatch: 'अंक मेल नहीं खाए',
  pinIncorrect: 'गलत अंक, फिर प्रयास करें',
  removePin: 'ताला हटाएं',
  privacyNote: 'आपका सारा हिसाब इसी फोन में रहता है। कोई खाता या लॉगिन जरूरी नहीं।',
  aiSettings: 'सहायक सेटिंग',
  aiEnable: 'सहायक चालू करें',
  aiProvider: 'सेवा चुनें',
  aiApiKey: 'गुप्त कुंजी',
  aiTestKey: 'कुंजी जांचें',
  aiTesting: 'जांच हो रही है...',
  aiKeySuccess: 'कुंजी सही है',
  aiKeyFailed: 'कुंजी गलत है या इंटरनेट नहीं है',
  queueSettings: 'आवाज और फोटो नियम',
  autoSendOnline: 'इंटरनेट आते ही भेजें',
  scheduleTimer: 'कितने समय में भेजें',
  autoSaveClear: 'स्पष्ट होने पर सीधे सहेजें',
  moneyHelpers: 'नकद, बजट और लक्ष्य',
  openingBalance: 'शुरुआती नकद',
  dayClose: 'दिन का हिसाब बंद',
  closeDayNow: 'आज का हिसाब बंद करें',
  dayClosedToast: 'आज का हिसाब बंद हो गया',
  budgets: 'खर्च सीमा',
  goals: 'बचत लक्ष्य',
  addGoal: 'नया लक्ष्य जोड़ें',
  goalTitle: 'लक्ष्य का नाम',
  goalTarget: 'लक्ष्य रकम',
  goalSaved: 'अभी तक बचत',
  recurring: 'नियमित खर्च',
  addRecurring: 'नियमित खर्च जोड़ें',
  recurringTitle: 'खर्च का नाम',
  recurringDay: 'महीने की तिथि',
  postDueNow: 'नियमित खर्च दर्ज करें',
  reminders: 'याद दिलाने का समय',
  dailyReminder: 'दैनिक हिसाब याद',
  udhariReminder: 'उधारी याद',
  monthEndReminder: 'माह अंत याद',
  backupReminder: 'बैकअप याद',
  backupRestore: 'बैकअप और रिपोर्ट',
  downloadBackup: 'बैकअप फाइल रखें',
  restoreReplace: 'बदलें',
  restoreMerge: 'जोड़ें',
  backupDone: 'बैकअप सुरक्षित हुआ',
  restoreDone: 'हिसाब वापस आ गया',
  restoreError: 'फाइल सही नहीं है',
  autoBackupNote: 'हफ्ते में एक बार बैकअप रखना सुरक्षित है।',
  helpTips: 'सहायता और सुझाव',
  about: 'ऐप के बारे में',
  installApp: 'फोन में जोड़ें',
  langPickTitle: 'भाषा चुनें',
  langPickSubtitle: 'अपनी पसंदीदा भाषा चुनें',
  continueBtn: 'आगे बढ़ें',
  skipBtn: 'छोड़ें',
  startBtn: 'शुरू करें',
  backBtn: 'पीछे',
  welcomeSlides: [
    { title: 'रोज का हिसाब आसानी से लिखें', body: 'मिला और दिया दोनों हिसाब कागज की बही की तरह साफ रखें।' },
    { title: 'आवाज या फोटो से तुरंत दर्ज करें', body: 'लिखना मुश्किल हो तो बोलें या बिल की फोटो लें। बिना इंटरनेट भी सुरक्षित रहता है।' },
    { title: 'उधारी और लाभ तुरंत देखें', body: 'किससे कितना लेना है और कितना लाभ हुआ एक नजर में जानें।' },
  ],
  tips: [
    'बिक्री में खरीद मूल्य लिखने से लाभ अपने आप निकलता है।',
    'उधार की रकम वापसी होने पर ही नकद में जुड़ती है।',
    'हफ्ते में एक बार बैकअप फाइल जरूर रखें।',
  ],
  closeBtn: 'बंद करें',
  clearBtn: 'साफ करें',
  doneBtn: 'हो गया',
  confirmDelete: 'क्या आप वाकई हटाना चाहते हैं?',
  paymentModeLabel: 'भुगतान माध्यम',
  modeCash: 'नकद',
  modeQr: 'क्यूआर',
  modeWallet: 'वॉलेट',
  modeBank: 'बैंक',
  digitalBalances: 'डिजिटल शेष',
  phoneOptional: 'फोन नंबर (वैकल्पिक)',
  dueDateOptional: 'भुगतान तिथि (वैकल्पिक)',
  overdueLabel: 'समय समाप्त',
  callCustomer: 'कॉल',
  smsReminder: 'एसएमएस',
  whatsappReminder: 'व्हाट्सऐप',
  continueWithGoogle: 'गूगल से आगे बढ़ें',
  useOfflineGuest: 'इस फोन पर ऑफलाइन चलाएं',
  accountIsolatedNote: 'हर गूगल खाते का हिसाब अलग और सुरक्षित रहता है।',
  importGuestTitle: 'पिछले ऑफलाइन हिसाब मिले',
  importGuestHint: 'क्या इन {n} हिसाब को इस खाते में जोड़ें?',
  importGuestBtn: 'खाते में जोड़ें',
  switchAccount: 'खाता बदलें',
  storageFullWarning: 'फोन स्टोरेज भर रहा है। कृपया बैकअप रखें।',
  filterType: 'प्रकार',
  filterPayment: 'माध्यम',
  filterFrom: 'से',
  filterTo: 'तक',
  clearFilters: 'फिल्टर हटाएं',
  forgotPinGoogle: 'ताला भूल गए? गूगल से खोलें',
  pinLockedCooldown: '{n} सेकंड प्रतीक्षा करें',
  pinResetDone: 'सुरक्षा ताला हटाया गया',
  pinAutoLockNote: '२ मिनट बाहर रहने पर ऐप अपने-आप लॉक होता है।',
  unsavedChangesConfirm: 'बिना सहेजे बंद करें?',
  discardBtn: 'बंद करें',
  keepEditingBtn: 'वापस जाएं',
  khataSearchPlaceholder: 'कॉपी में खोजें...',
  noMatchingRows: 'कोई मिलता हिसाब नहीं मिला',
  pauseBtn: 'रोकें',
  resumeBtn: 'जारी',
  recordingPaused: 'रिकॉर्डिंग रुकी है',
  recordingLive: 'रिकॉर्ड हो रहा है',
  queuePauseBtn: 'पॉज़',
  queueResumeBtn: 'चालू',
  queuePausedNotice: 'लाइन की जांच रुकी है। "चालू" दबाएं।',
  savedClipOnBack: 'लाइन में सुरक्षित रखा गया',
  aiTimedOutMsg: 'AI ने ज़्यादा समय लिया। फिर प्रयास करें।',
  aiNoEntriesFound: 'स्पष्ट रकम नहीं मिली। फिर प्रयास करें या खुद लिखें।',
  keepInQueueBtn: 'लाइन में रखें',
  openManualBtn: 'खुद लिखें',
  booksTitle: 'मेरे खाते',
  booksHint: 'दुकान, घर, निजी या खेती जैसे जितने चाहें खाते जोड़ें',
  addBookBtn: 'जोड़ें',
  newBookPlaceholder: 'जैसे: खेती, निजी, किराया',
  currencyLabel: 'मुद्रा',
  whichBookLabel: 'किस खाते में?',
  bookAddedToast: 'नया खाता जुड़ गया',
  bookRemovedToast: 'खाता हटाया गया',
  minOneBookToast: 'कम से कम एक खाता जरूरी है',
  categories: {
    stock: 'सामान खरीद',
    rent: 'घर/किराया',
    utilities: 'बिजली/पानी',
    transport: 'यातायात',
    food: 'खाना',
    salary: 'वेतन',
    packing: 'पैकिंग',
    other: 'अन्य',
    sales: 'बिक्री',
    tailoring: 'सिलाई',
    commission: 'कमीशन',
    other_in: 'अन्य आय',
  },
};

const en: Translations = {
  appName: 'Dukaan Khata',
  shop: 'Shop',
  homeScope: 'Home',
  greetingMorning: 'Hi',
  greetingWelcome: 'Welcome to your shop',
  thisMonthIncome: 'This Month Income',
  thisMonth: 'This Month',
  todayTotal: "Today's Total",
  todayIncome: 'Today In',
  todayExpense: 'Today Out',
  cashInHand: 'Cash in Hand',
  mostExpenses: 'Most Expenses',
  yourIncome: 'Your Income',
  recentActivity: 'Recent Activity',
  seeAll: 'See all',
  camera: 'Camera',
  voice: 'Voice',
  upload: 'Upload',
  manualAdd: 'Add Entry',
  addEntry: 'Add Entry',
  editEntry: 'Edit Entry',
  moneyIn: 'Money In',
  moneyOut: 'Money Out',
  udhariGiven: 'Udhari Given',
  udhariTaken: 'Udhari Taken',
  udhariRepaidIn: 'Udhari Repaid In',
  udhariRepaidOut: 'Udhari Repaid Out',
  amount: 'Amount',
  costPrice: 'Cost Price',
  costPriceHint: 'For profit tracking (optional)',
  quantity: 'Quantity',
  note: 'Particular',
  notePlaceholder: 'e.g. Suit sale, tea expense',
  category: 'Category',
  personName: 'Person Name',
  personOptional: 'Person (optional)',
  dateBs: 'BS Date',
  receiptPhoto: 'Receipt Photo',
  attachPhoto: 'Attach photo',
  viewPhoto: 'View photo',
  removePhoto: 'Remove photo',
  repeatLast: 'Repeat last',
  duplicate: 'Duplicate',
  quickAmounts: 'Quick amounts',
  save: 'Save',
  cancel: 'Cancel',
  edit: 'Edit',
  delete: 'Delete',
  undo: 'Undo',
  redo: 'Redo',
  undoneToast: 'Undid last change',
  redoneToast: 'Redid change',
  saveAll: 'Save All',
  editManual: 'Edit Manually',
  editWithAI: 'AI Edit',
  aiEditPlaceholder: 'e.g. change pencil to 9000 or remove item 2',
  aiEditFailed: 'Could not apply AI edit. Try editing manually.',
  foundEntries: 'Found {n} entries',
  removeItem: 'Remove',
  unnamedCredit: 'Credit (No Name)',
  simpleView: 'Simple Copy',
  accountView: 'Register',
  cloudBackup: 'Cloud Sync',
  cloudSignedOutHint: 'Sign in with Google so your khata is backed up safely across phones.',
  signInGoogle: 'Sign in with Google',
  signOut: 'Sign Out',
  syncNow: 'Sync Now',
  syncingNow: 'Syncing...',
  syncedJustNow: 'Synced just now',
  syncError: 'Could not sync. Check internet.',
  syncProtected: 'Cloud backup active',
  profitLabel: 'Profit',
  lossLabel: 'Loss',
  evenLabel: 'Even',
  phoneNotifsTitle: 'Phone Notifications',
  phoneNotifsHint: 'Get daily khata and udhari reminders on your phone.',
  enablePhoneNotifs: 'Enable Notifications',
  phoneNotifsOn: 'Notifications enabled',
  phoneNotifsBlocked: 'Please allow notifications in your browser settings.',
  phoneNotifsUnsupported: 'Phone notifications are not supported here.',
  sendTestNotif: 'Send Test Alert',
  testNotifSent: 'Test alert sent',
  testNotifTitle: 'Dukaan Khata Reminder',
  testNotifBody: 'Remember to add today’s shop entries.',
  dailyReminderBanner: 'No entries added today yet.',
  autoReadingHint: 'Auto-reads right after speaking or choosing a photo...',
  reReadWithAI: 'Read again',
  confirmDeleteTitle: 'Delete this entry?',
  confirmDeletePermanentTitle: 'Delete forever?',
  confirmDeleteHint: 'Type Delete below to confirm. It stays safe in the Recycle Bin for 30 days.',
  confirmDeletePermanentHint: 'Type Delete below to confirm. This cannot be undone.',
  typeDeletePlaceholder: 'Type Delete',
  movedToRecycleBin: 'Moved to Recycle Bin (30 days)',
  recycleBinTitle: 'Recycle Bin',
  recycleBinEmpty: 'Recycle Bin is empty',
  recycleBinRetentionNote: 'Deleted entries stay safe for 30 days before clearing automatically.',
  daysLeftLabel: '{n} days left',
  restoreEntry: 'Restore',
  entryRestored: 'Entry restored',
  deleteForever: 'Delete forever',
  emptyRecycleBin: 'Empty bin',
  permanentDeletedToast: 'Deleted permanently',
  newChat: 'New Chat',
  newChatStarted: 'Started a new chat',
  pastChats: 'Past Chats',
  noPastChats: 'No past chats yet',
  savedDraftInQueue: 'Saved to queue so you can review anytime',
  pendingReviewsLabel: '{n} saved to review',
  openPendingReviews: 'Review',
  keepForLater: 'Save for later',
  themeSwitchedToast: 'Theme updated',
  langSwitchedToast: 'Language updated',
  entrySaved: 'Entry saved',
  entryDeleted: 'Entry deleted',
  entryUpdated: 'Entry updated',
  invalidAmount: 'Please enter a valid whole rupee amount',
  personRequired: 'Person name is required for udhari',
  confirmEntry: 'Check & Confirm',
  aiFilledNote: 'Highlighted fields can be edited',
  registerDate: 'Date',
  registerParticular: 'Particular',
  registerDr: 'Dr',
  registerCr: 'Cr',
  registerBalance: 'Balance',
  demoBanner: 'Sample entries are shown',
  removeDemo: 'Remove sample',
  demoRemoved: 'Sample entries removed',
  queueWaitingBanner: 'Entries waiting in queue',
  queueTitle: 'Offline Queue',
  queueEmpty: 'No items waiting in queue',
  queueWaiting: 'Waiting',
  queueSending: 'Sending',
  queueRetrying: 'Retrying',
  queueFailed: 'Failed',
  retryNow: 'Retry now',
  reviewAndSave: 'Review & save',
  holdToSpeak: 'Tap to speak',
  listening: 'Listening...',
  voiceNotSupported: 'Voice recognition unavailable here. Type below.',
  voiceFallbackLabel: 'Or type your entry',
  voiceFallbackPlaceholder: 'e.g. my income is 200 after selling suit',
  parseEntry: 'Create Draft',
  offlineNote: 'Offline. Your khata stays safe on this device',
  onlineNote: 'Online',
  insightsTitle: 'Insights',
  tabSpending: 'Spending',
  tabIncome: 'Income',
  tabUdhari: 'Udhari',
  tabGoals: 'Goals',
  tabProfit: 'Profit',
  totalSpent: 'Total Spent',
  totalIncome: 'Total Income',
  totalProfit: 'Total Profit',
  profitMargin: 'Margin',
  bestProfitItem: 'Best Profit Item',
  bestDay: 'Best Day',
  bestCategory: 'Best Category',
  spendingTrend: 'Spending Trend',
  incomeTrend: 'Income Trend',
  underBudgetTitle: 'Under budget this month',
  nearBudgetTitle: 'Approaching budget limit',
  overBudgetTitle: 'Above budget limit',
  noInsightData: 'No entries for this month yet',
  noEntriesYet: 'No entries yet',
  noEntriesHint: 'Tap below to record your first entry',
  noUdhariYet: 'No udhari balances yet',
  noProfitYet: 'Add cost price on sales to see profit',
  udhariTitle: 'Udhari Customers',
  youWillGet: 'To Receive',
  youWillGive: 'To Pay',
  settled: 'Settled',
  recordRepayment: 'Record Repayment',
  repaymentAmount: 'Repayment Amount',
  shareKhata: 'Share Khata',
  sendReminder: 'Send Reminder',
  reminderCopied: 'Reminder message copied',
  historyTitle: 'History & Search',
  searchPlaceholder: 'Search name, note, or amount',
  filterAll: 'All',
  sortNewest: 'Newest',
  sortOldest: 'Oldest',
  sortHigh: 'Highest',
  sortLow: 'Lowest',
  daySubtotal: 'Day subtotal',
  searchTotal: 'Search total',
  monthReportTitle: 'Month Report',
  report30Title: '30-Day Report',
  report30Ready: 'Your 30-day report is ready',
  exportText: 'Share Text',
  exportCsv: 'Export CSV',
  exportPdf: 'Print / PDF',
  exportPng: 'Share Image',
  netBalance: 'Net Balance',
  aiTitle: 'Assistant',
  aiSubtitle: 'Answers directly from your khata',
  aiOffTitle: 'API key is turned off',
  aiOffDesc: 'Add your own Gemini or OpenAI-compatible key in Settings. You can still query and add entries locally below.',
  aiOpenSettings: 'Open Settings',
  aiLocalNote: 'Answered locally from your khata',
  aiPlaceholder: 'Ask or add an entry...',
  aiAutoAccept: 'Auto accept',
  aiAutoAcceptGroup: 'Auto-save without asking',
  aiAutoAcceptHint: 'When on, clear entries are saved straight to your khata. When off, you review before saving.',
  aiAutoAcceptChat: 'AI Chat',
  aiAutoAcceptVoice: 'Voice / Audio',
  aiAutoAcceptCamera: 'Camera Bill Photo',
  aiAutoAcceptUpload: 'Uploaded Image / File',
  aiReadingImage: 'Reading bill photo...',
  aiReadingAudio: 'Listening to audio...',
  aiReadFailed: 'Could not read a clear amount. Please review and enter.',
  aiAttachPhoto: 'Attach bill photo',
  aiPhotoAttached: 'Bill photo attached',
  aiRecordVoice: 'Record audio',
  aiStopVoice: 'Stop recording',
  aiVoiceRecorded: 'Audio recorded',
  aiWelcomeTitle: 'Your Khata Assistant',
  aiWelcomeSubtitle: 'Send a bill photo, speak an entry, or ask about your monthly totals.',
  aiThinking: 'Reading...',
  aiForecastTitle: 'Next Month Forecast',
  aiEstimateLabel: 'Estimate',
  aiBasisMonths: 'Average of past full months',
  aiNotEnoughForecast: 'Add at least 2 months of entries to generate a forecast.',
  aiWhatIfTitle: 'What-If Projection',
  aiCurrentBase: 'Current base',
  aiAddedAmount: 'Added amount',
  aiNewTotal: 'New total',
  aiConfirmSave: 'Confirm & Save',
  aiSavedToast: 'Entry saved via assistant',
  aiSuggestions: [
    'How much did I spend on food this month?',
    'Show next month forecast',
    'If I sell 10 suits at 400 next month',
    'my income is 200 after selling suit',
  ],
  settingsTitle: 'Settings',
  groupGeneral: 'General',
  groupSecurity: 'Security',
  groupAssistant: 'Assistant & Capture',
  groupMoney: 'Money Helpers',
  groupData: 'Data & Reports',
  groupSupport: 'Support',
  shopDetails: 'Shop Details',
  shopName: 'Shop Name',
  ownerName: 'Owner Name',
  shopPhone: 'Phone Number',
  shopAddress: 'Address',
  language: 'Language',
  khataEntryLang: 'Khata Language',
  khataEntryLangHint: '',
  appearance: 'Appearance',
  aiStop: 'Stop',
  aiStopped: 'Stopped',
  aiRepliedToast: 'Assistant replied',
  aiInterruptedNotice: 'Previous request was interrupted',
  aiRetryLast: 'Retry',
  aiModel: 'Model',
  aiBackupModel: 'Backup AI',
  aiBackupProvider: 'Backup Provider',
  aiBackupHint: 'Used automatically if primary fails',
  aiServerKeyNote: 'Google Gemini is ready to use with no key needed.',
  aiEndpointLabel: 'Endpoint URL',
  queueReadyLabel: 'Ready to review',
  queueProcessAll: 'Process all',
  queueFilterWaiting: 'Waiting',
  queueFilterReady: 'Ready',
  queueFilterFailed: 'Failed',
  queueNeedsAttention: 'Needs attention',
  khataFullscreen: 'Full screen',
  khataExitFullscreen: 'Exit',
  khataRotate: 'Rotate',
  khataScrollHint: 'Swipe sideways',
  insightsMargin: 'margin',
  insightsTopCategories: 'Top categories',
  insightsAttention: 'Needs attention',
  insightsOpenQueue: 'Open queue',
  aiPhotoModel: 'Photo Model',
  aiAudioModel: 'Audio Model',
  aiCapText: 'Text',
  aiCapPhoto: 'Photo',
  aiCapAudio: 'Audio',
  aiKeyOwnHint: 'Enter your own API key. It stays on your device',
  confirmLogoutTitle: 'Log out?',
  confirmLogoutMsg: 'Do you want to log out of your account?',
  confirmLogoutBtn: 'Log out',
  confirmDeleteItemTitle: 'Delete this?',
  confirmDeleteItemMsg: 'Are you sure you want to delete this item?',
  confirmCloseAppTitle: 'Close app?',
  confirmCloseAppMsg: 'Are you sure you want to close Dukaan Khata?',
  stayBtn: 'Stay',
  closeAppBtn: 'Close',
  monthCompletedTitle: '{m} completed',
  monthCompletedBody: 'Report saved. Starting {cur} fresh. Old months stay viewable anytime.',
  viewReportBtn: 'View report',
  allMonths: 'All months',
  insightsTotalSpentMonth: 'Total spent this month',
  insightsTotalEarnedMonth: 'Total earned this month',
  insightsLessThanPrev: '{p} less than {prev}',
  insightsMoreThanPrev: '{p} more than {prev}',
  insightsByCategory: 'By category',
  insightsAvgPerDay: 'Avg {a}/day',
  insightsEntriesCount: '{n} entries',
  insightsToday: 'Today',
  insightsMonthShort: 'Month',
  onbWelcomeTitle: 'Choose language',
  onbWelcomeSub: 'Simple ledger for your shop and home',
  onbShopStepTitle: 'Your shop details',
  onbShopStepSub: 'Shown on your Khata copy and monthly reports',
  onbBalanceStepTitle: 'Opening cash & ledger',
  onbBalanceStepSub: 'How much cash is in the drawer right now?',
  onbAccountStepTitle: 'Backup & start',
  onbAccountStepSub: 'Start offline right away or sign in for cloud sync',
  onbStartOffline: 'Start offline',
  onbContinue: 'Continue',
  onbSkip: 'Skip for now',
  onbShopNamePlaceholder: 'e.g. Rama Store',
  onbOwnerNamePlaceholder: 'Your name',
  onbBalanceHint: 'Leave as 0 if unsure',
  defaultShopLabel: 'My Shop',
  insightsNoCategories: 'No entries recorded this month',
  savedOfflineVoice: 'Voice saved offline. Will review when online',
  savedOfflinePhoto: 'Photo saved offline. Will scan when online',
  offlineSaveHint: 'No internet needed. Record or snap now, saved safely on this phone.',
  khataPreviewTitle: 'Khata Preview',
  khataSaveBtn: 'Save to Khata',
  khataLaterBtn: 'Keep for later',
  tabOverall: 'Overall',
  activityLogTitle: 'Activity Log',
  activityLogSubtitle: 'Every added, edited, deleted, and settings change',
  activityEmpty: 'No activity recorded yet.',
  activityClear: 'Clear log',
  activityFilterAdded: 'Added',
  activityFilterEdited: 'Edited',
  activityFilterDeleted: 'Deleted',
  activityFilterSettings: 'Settings',
  activityFilterAi: 'AI',
  summaryOverviewTitle: 'Overall Summary',
  incomeVsExpenseTitle: '6-Month Income vs Spending',
  moneyOverviewTitle: 'Key Totals Breakdown',
  quickJumpTitle: 'Explore Details',
  khataEntryLangSwitchedToast: 'Khata entry language updated',
  budgetUpdatedToast: 'Budget limit updated',
  goalAddedToast: 'Savings goal added',
  recurringAddedToast: 'Recurring expense added',
  openingBalanceUpdatedToast: 'Opening balance updated',
  shopUpdatedToast: 'Shop details updated',
  reminderUpdatedToast: 'Daily reminder updated',
  activityAddedEntry: 'Added to khata',
  activityEditedEntry: 'Edited entry',
  activityDeletedEntry: 'Moved to Recycle Bin',
  activityRestoredEntry: 'Restored entry',
  activityPermDeletedEntry: 'Deleted forever',
  activityEmptiedBin: 'Emptied Recycle Bin',
  activityBatchSaved: 'Saved batch to khata',
  activityQueueDeleted: 'Removed from queue',
  activitySettingsChanged: 'Changed setting',
  activityAiAction: 'AI assistant action',
  activityBackup: 'Backup action',
  activityDayClosed: 'Closed day register',
  activityClearedToast: 'Activity log cleared',
  draftsSavedNotice: 'Saved in queue. Stays until saved or deleted',
  largeText: 'Large Text',
  favorites: 'Quick Favorites',
  markAllRead: 'Mark all read',
  clearAll: 'Clear all',
  noNotifications: 'You are all caught up',
  calcHint: 'Type math like 200+350 or 3*400',
  khataBook: 'Khata Copy',
  khataBookTitle: 'Khata Copy',
  pageLabel: 'Page',
  pageView: 'Pages',
  scrollView: 'Scroll',
  sheetTotal: 'Total',
  colDescription: 'Description',
  prevPage: 'Prev',
  nextPage: 'Next',
  broughtForward: 'Balance B/F',
  carriedForward: 'Balance C/F',
  pageTotal: 'Page Total',
  simpleWhat: 'Entry',
  simpleAmount: 'Amount',
  simpleMoneyIn: 'Came In',
  simpleMoneyOut: 'Paid Out',
  simpleCashLeft: 'Cash Left',
  simpleOnCredit: 'Credit',
  simpleNotePreview: 'How it looks in your notebook',
  viewInCopy: 'Open in Copy',
  voiceCaptured: 'From Voice',
  billCaptured: 'From Bill Photo',
  uploadCaptured: 'From Upload',
  profilePhoto: 'Profile Photo',
  changePhoto: 'Change Photo',
  removeProfilePhoto: 'Remove',
  photoUpdated: 'Profile photo saved',
  cashTally: 'Cash Tally',
  cashTallyHint: 'Count drawer notes and compare with your ledger cash',
  countedCash: 'Counted Cash',
  ledgerCash: 'Ledger Cash',
  cashExact: 'Cash matches ledger exactly',
  cashShort: 'Cash is short by',
  cashOver: 'Cash is over by',
  coinsOther: 'Coins / Other',
  resetCount: 'Reset Count',
  addFavorite: 'Add Quick Favorite',
  favoriteName: 'Item name',
  noFavoritesYet: 'No quick favorites saved yet',
  tapBarHint: 'Tap any month bar to inspect',
  tapSliceHint: 'Tap a slice or row to inspect',
  allCategories: 'Total',
  themeDark: 'Dark',
  themeLight: 'Light',
  themeSystem: 'Follow Phone',
  notifications: 'Reminders',
  pinLock: 'PIN Lock',
  enterPin: 'Enter 4-digit PIN',
  setPin: 'Enable PIN',
  pinMismatch: 'PINs do not match',
  pinIncorrect: 'Incorrect PIN, try again',
  removePin: 'Disable PIN',
  privacyNote: 'All data stays on this device. No account, no login, no tracking.',
  aiSettings: 'AI Assistant',
  aiEnable: 'Enable AI',
  aiProvider: 'Provider',
  aiApiKey: 'API Key',
  aiTestKey: 'Test Key',
  aiTesting: 'Testing...',
  aiKeySuccess: 'Key verified successfully',
  aiKeyFailed: 'Key check failed or offline',
  queueSettings: 'Voice & Photo Queue',
  autoSendOnline: 'Auto-send when online',
  scheduleTimer: 'Retry timer',
  autoSaveClear: 'Auto-save when clear',
  moneyHelpers: 'Cash, Budgets & Goals',
  openingBalance: 'Opening Balance',
  dayClose: 'End-of-Day Close',
  closeDayNow: 'Close Today',
  dayClosedToast: "Today's khata closed",
  budgets: 'Category Budgets',
  goals: 'Savings Goals',
  addGoal: 'Add Goal',
  goalTitle: 'Goal Title',
  goalTarget: 'Target Amount',
  goalSaved: 'Saved So Far',
  recurring: 'Recurring Expenses',
  addRecurring: 'Add Recurring',
  recurringTitle: 'Title',
  recurringDay: 'Day of BS Month',
  postDueNow: 'Post due recurring items',
  reminders: 'Reminder Schedule',
  dailyReminder: 'Daily entry reminder',
  udhariReminder: 'Udhari reminder',
  monthEndReminder: 'Month-end reminder',
  backupReminder: 'Backup reminder',
  backupRestore: 'Backup & Restore',
  downloadBackup: 'Download Backup',
  restoreReplace: 'Replace All',
  restoreMerge: 'Merge File',
  backupDone: 'Backup downloaded',
  restoreDone: 'Backup restored',
  restoreError: 'Invalid backup file',
  autoBackupNote: 'Save a weekly backup file so your ledger is never lost.',
  helpTips: 'Help & Tips',
  about: 'About',
  installApp: 'Install App',
  langPickTitle: 'Choose Language',
  langPickSubtitle: 'Pick the language you read most easily',
  continueBtn: 'Continue',
  skipBtn: 'Skip',
  startBtn: 'Get Started',
  backBtn: 'Back',
  welcomeSlides: [
    { title: 'Record daily money simply', body: 'Track money in and money out in a clean khata register that feels like paper.' },
    { title: 'Capture by voice or photo', body: 'Speak in Nepali, Hindi, or English, or snap a bill. Saved offline until online.' },
    { title: 'See udhari and real profit', body: 'Know who owes you and how much profit your shop earned each month.' },
  ],
  tips: [
    'Enter cost price on a sale to track exact profit and margin automatically.',
    'Udhari counts in your cash balance only after it is repaid.',
    'Keep a weekly backup file so your khata stays safe across phone changes.',
  ],
  closeBtn: 'Close',
  clearBtn: 'Clear',
  doneBtn: 'Done',
  confirmDelete: 'Are you sure you want to delete this?',
  paymentModeLabel: 'Payment Mode',
  modeCash: 'Cash',
  modeQr: 'Fonepay / QR',
  modeWallet: 'eSewa / Khalti',
  modeBank: 'Bank',
  digitalBalances: 'Digital Balance',
  phoneOptional: 'Phone (optional)',
  dueDateOptional: 'Due date (optional)',
  overdueLabel: 'Overdue',
  callCustomer: 'Call',
  smsReminder: 'SMS',
  whatsappReminder: 'WhatsApp',
  continueWithGoogle: 'Continue with Google',
  useOfflineGuest: 'Use Offline on This Phone',
  accountIsolatedNote: 'Each Google account keeps its own private, separate khata.',
  importGuestTitle: 'Offline entries found on this phone',
  importGuestHint: 'Import {n} offline entries into your Google account?',
  importGuestBtn: 'Import entries',
  switchAccount: 'Switch Account',
  storageFullWarning: 'Device storage is nearly full. Please download a backup.',
  filterType: 'Type',
  filterPayment: 'Payment',
  filterFrom: 'From',
  filterTo: 'To',
  clearFilters: 'Clear filters',
  forgotPinGoogle: 'Forgot PIN? Reset with Google',
  pinLockedCooldown: 'Try again in {n}s',
  pinResetDone: 'PIN lock removed',
  pinAutoLockNote: 'Auto-locks after 2 minutes in the background.',
  unsavedChangesConfirm: 'Discard this unsaved entry?',
  discardBtn: 'Discard',
  keepEditingBtn: 'Keep editing',
  khataSearchPlaceholder: 'Search in register...',
  noMatchingRows: 'No matching entries found',
  pauseBtn: 'Pause',
  resumeBtn: 'Resume',
  recordingPaused: 'Recording paused',
  recordingLive: 'Recording',
  queuePauseBtn: 'Pause',
  queueResumeBtn: 'Resume',
  queuePausedNotice: 'Queue processing is paused. Tap Resume to continue.',
  savedClipOnBack: 'Saved to Queue',
  aiTimedOutMsg: 'AI took too long. Please retry.',
  aiNoEntriesFound: 'No clear amount found. Retry or enter manually.',
  keepInQueueBtn: 'Keep in Queue',
  openManualBtn: 'Add Manually',
  booksTitle: 'My Books',
  booksHint: 'Add as many trackers as you need: shop, home, farm, personal, or more',
  addBookBtn: 'Add',
  newBookPlaceholder: 'e.g. Farm, Personal, Rental',
  currencyLabel: 'Currency',
  whichBookLabel: 'Which book?',
  bookAddedToast: 'New book added',
  bookRemovedToast: 'Book removed',
  minOneBookToast: 'Keep at least one book',
  categories: {
    stock: 'Stock',
    rent: 'Rent',
    utilities: 'Utilities',
    transport: 'Transport',
    food: 'Food',
    salary: 'Salary',
    packing: 'Packing',
    other: 'Other',
    sales: 'Sales',
    tailoring: 'Tailoring',
    commission: 'Commission',
    other_in: 'Other Income',
  },
};

export const TRANSLATIONS: Record<Language, Translations> = { ne, hi, en };

export function getStrings(lang: Language): Translations {
  return TRANSLATIONS[lang] || ne;
}
