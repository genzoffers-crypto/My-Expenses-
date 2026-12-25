import test from 'node:test';
import assert from 'node:assert/strict';
import { adToBs, bsToAd, formatRupees, toDevanagariDigits } from './bsCalendar';
import {
  buildKhataPages,
  buildMonthReportSnapshot,
  buildRegisterRows,
  calculateForecast,
  computeCashTally,
  computeNextQueueState,
  formatSimpleRegisterLine,
  getAvailableBsMonths,
  getCashEffect,
  getCashInHand,
  getCategoryBreakdown,
  getCategoryEntryCounts,
  getDailyBars,
  getMonthTotals,
  getProfitInsights,
  getProfitLossSummary,
  getUdhariSummaries,
  parseMultipleNaturalEntries,
  parseNaturalEntry,
  parseWhatIfQuery,
  validateRupeeAmount,
  verifyAmountInUserText,
} from './ledger';
import { shouldFireDailyReminderNow } from './notifications';
import type { LedgerEntry } from '../types';

test('Bikram Sambat converter maps Dec 19, 2026 to Poush 4, 2083 accurately', () => {
  const bs = adToBs('2026-12-19');
  assert.deepEqual(bs, { year: 2083, month: 9, day: 4 });
  assert.equal(bsToAd(bs), '2026-12-19');
  assert.deepEqual(adToBs('2026-12-16'), { year: 2083, month: 9, day: 1 });
  assert.equal(bsToAd({ year: 2083, month: 1, day: 1 }), '2026-04-14');
});

test('Nepali rupee formatting strictly uses रु and whole Nepali digits without Rs or double symbol', () => {
  assert.equal(formatRupees(1000, 'ne'), 'रु १,०००');
  assert.equal(formatRupees(123456, 'ne'), 'रु १,२३,४५६');
  assert.equal(formatRupees(500.4, 'ne'), 'रु ५००');
  assert.equal(toDevanagariDigits(2083), '२०८३');
  assert.equal(formatRupees(1000, 'en').includes('Rs'), false);
});

test('validateRupeeAmount enforces positive whole rupees and Devanagari digits', () => {
  assert.deepEqual(validateRupeeAmount('१,२००'), { valid: true, amount: 1200 });
  assert.deepEqual(validateRupeeAmount('0'), { valid: false, amount: 0 });
  assert.deepEqual(validateRupeeAmount('-50'), { valid: false, amount: 0 });
  assert.deepEqual(validateRupeeAmount(''), { valid: false, amount: 0 });
});

const mk = (overrides: Partial<LedgerEntry>): LedgerEntry => ({
  id: 'e1',
  type: 'income',
  scope: 'shop',
  amount: 1000,
  category: 'sales',
  note: 'Suit',
  adDate: '2026-12-19',
  bsYear: 2083,
  bsMonth: 9,
  bsDay: 4,
  source: 'manual',
  createdAt: 1000,
  updatedAt: 1000,
  ...overrides,
});

test('udhari given/taken does not affect cash balance until repaid', () => {
  assert.equal(getCashEffect(mk({ type: 'udhari_given', amount: 2500 })), 0);
  assert.equal(getCashEffect(mk({ type: 'udhari_taken', amount: 5000 })), 0);
  assert.equal(getCashEffect(mk({ type: 'udhari_repaid_in', amount: 1000 })), 1000);
  assert.equal(getCashEffect(mk({ type: 'udhari_repaid_out', amount: 500 })), -500);

  const entries: LedgerEntry[] = [
    mk({ id: '1', type: 'income', amount: 2000, createdAt: 1 }),
    mk({ id: '2', type: 'udhari_given', amount: 1500, personName: 'Sita', createdAt: 2 }),
    mk({ id: '3', type: 'udhari_repaid_in', amount: 600, personName: 'Sita', createdAt: 3 }),
    mk({ id: '4', type: 'expense', amount: 400, category: 'food', createdAt: 4 }),
  ];

  assert.equal(getCashInHand(entries, 1000), 1000 + 2000 + 600 - 400);
  const rows = buildRegisterRows(entries, 1000);
  assert.equal(rows[0].runningBalance, 3200);

  const udhari = getUdhariSummaries(entries);
  assert.equal(udhari[0].netOwedToMe, 900);
});

test('profit, category breakdown percentages, and month totals add up exactly', () => {
  const entries: LedgerEntry[] = [
    mk({ id: '1', type: 'income', amount: 1000, costPrice: 200, quantity: 1, note: 'Suit' }),
    mk({ id: '2', type: 'expense', amount: 300, category: 'food' }),
    mk({ id: '3', type: 'expense', amount: 700, category: 'stock' }),
  ];
  const m = getMonthTotals(entries, 2083, 9, 'shop');
  assert.equal(m.income, 1000);
  assert.equal(m.expense, 1000);
  assert.equal(m.profit, 800);
  assert.equal(m.marginPct, 80);

  const p = getProfitInsights(entries, 2083, 9, 'shop');
  assert.equal(p.bestItem?.name, 'Suit');
  assert.equal(p.totalProfit, 800);

  const cats = getCategoryBreakdown(entries, 2083, 9, 'shop', 'expense');
  assert.equal(cats.reduce((s, c) => s + c.pct, 0), 100);
});

test('forecast, what-if, number guard, natural parser, and retry backoff work strictly', () => {
  const entries: LedgerEntry[] = [
    mk({ id: '1', bsYear: 2083, bsMonth: 8, type: 'income', amount: 10000 }),
    mk({ id: '2', bsYear: 2083, bsMonth: 7, type: 'income', amount: 20000 }),
    mk({ id: '3', bsYear: 2083, bsMonth: 6, type: 'expense', amount: 6000 }),
  ];
  const f = calculateForecast(entries, 2083, 9, 'shop');
  assert.ok(f);
  assert.equal(f.monthsUsed, 3);
  assert.equal(f.avgIncome, 10000);

  const wi = parseWhatIfQuery('if I sell 10 suits at 400 next month', 5000);
  assert.ok(wi);
  assert.equal(wi.addedAmount, 4000);
  assert.equal(wi.newTotal, 9000);
  const wiNe = parseWhatIfQuery('यदि १० सुट ४०० मा बेचे कति हुन्छ?', 5000);
  assert.ok(wiNe);
  assert.equal(wiNe.addedAmount, 4000);
  assert.equal(
    parseWhatIfQuery('आज १ किताब १००० मा बेचें, १ कपी १०० मा बेचें, १००० पेन्सिल १०००० मा किनें', 5000),
    null
  );

  assert.equal(verifyAmountInUserText(200, 'आज सुट बेचेर २०० रुपैयाँ आयो'), true);
  assert.equal(verifyAmountInUserText(999, 'आज सुट बेचेर २०० रुपैयाँ आयो'), false);

  const parsed = parseNaturalEntry('आज सुट बेचेर २०० रुपैयाँ आयो');
  assert.ok(parsed);
  assert.equal(parsed.amount, 200);
  assert.equal(parsed.type, 'income');
  assert.equal(parseNaturalEntry('सुट बेचेर आयो'), null); // Never guesses amount!

  const multi = parseMultipleNaturalEntries(
    'आज १ किताब १००० मा बेचें, १ कपी १०० मा बेचें, १००० पेन्सिल १०००० मा किनें, १०० पेन्सिल १००० मा उधारी दिएँ'
  );
  assert.equal(multi.length, 4);
  assert.deepEqual(
    multi.map((m) => ({ type: m.type, amount: m.amount })),
    [
      { type: 'income', amount: 1000 },
      { type: 'income', amount: 100 },
      { type: 'expense', amount: 10000 },
      { type: 'udhari_given', amount: 1000 },
    ]
  );

  const q1 = computeNextQueueState(
    { id: 'q', kind: 'voice', label: 'v', status: 'waiting', attempts: 0, createdAt: 0 },
    true,
    'net'
  );
  assert.equal(q1.status, 'retrying');
  assert.equal(q1.attempts, 1);

  const qFail = computeNextQueueState({ ...q1, attempts: 3 }, true, 'net');
  assert.equal(qFail.status, 'failed');
});

import { evaluateAmountExpression } from './ledger';
import { localizeText } from './localizeText';

test('inline amount calculator evaluates Devanagari and arithmetic safely', () => {
  assert.deepEqual(evaluateAmountExpression('200+350'), { valid: true, amount: 550, isExpression: true });
  assert.deepEqual(evaluateAmountExpression('३*४००'), { valid: true, amount: 1200, isExpression: true });
  assert.deepEqual(evaluateAmountExpression('1000-250'), { valid: true, amount: 750, isExpression: true });
  assert.deepEqual(evaluateAmountExpression('500'), { valid: true, amount: 500, isExpression: false });
  assert.equal(evaluateAmountExpression('100/0').valid, false);
});

test('localizeText translates default Nepali phrases cleanly to English and preserves custom names', () => {
  assert.equal(localizeText('आमा', 'en'), 'Owner');
  assert.equal(localizeText('आमाको पसल', 'en'), 'My Shop');
  assert.equal(localizeText('कपासको सुट बिक्री', 'en'), 'Cotton suit sale');
  assert.equal(localizeText('Sita Boutique', 'en'), 'Sita Boutique');
});

test('buildKhataPages paginates chronologically and carries B/F and C/F balances accurately', () => {
  const entries: LedgerEntry[] = Array.from({ length: 10 }, (_, idx) =>
    mk({
      id: `p${idx + 1}`,
      type: idx % 3 === 0 ? 'expense' : 'income',
      amount: idx % 3 === 0 ? 100 : 500,
      note: `Row ${idx + 1}`,
      adDate: `2026-12-${String(10 + idx).padStart(2, '0')}`,
      createdAt: (idx + 1) * 1000,
    })
  );
  const pages = buildKhataPages(entries, 1000, 4);
  assert.equal(pages.length, 3);
  assert.equal(pages[0].openingBalance, 1000);
  assert.equal(pages[0].rows.length, 4);
  assert.equal(pages[1].openingBalance, pages[0].closingBalance);
  assert.equal(pages[2].openingBalance, pages[1].closingBalance);
  assert.equal(pages[2].rows.length, 2);
  // Check overall arithmetic: 1000 + (6 * 500) - (4 * 100) = 3600
  assert.equal(pages[2].closingBalance, 3600);
});

test('computeCashTally computes NPR note totals and exact/short/over differences', () => {
  const exact = computeCashTally({ 1000: 2, 500: 1, 100: 3 }, 50, 2850);
  assert.equal(exact.counted, 2850);
  assert.equal(exact.diff, 0);
  assert.equal(exact.status, 'exact');

  const short = computeCashTally({ 1000: 2 }, 0, 2500);
  assert.equal(short.counted, 2000);
  assert.equal(short.diff, -500);
  assert.equal(short.status, 'short');

  const over = computeCashTally({ 1000: 3 }, 20, 2850);
  assert.equal(over.counted, 3020);
  assert.equal(over.diff, 170);
  assert.equal(over.status, 'over');
});

test('formatSimpleRegisterLine produces plain everyday sentences without accounting jargon', () => {
  const neExp = formatSimpleRegisterLine(
    { type: 'expense', amount: 500, note: 'रामलाई दिएको', personName: 'राम', category: 'other' },
    'ne',
    'रामलाई दिएको',
    'राम'
  );
  assert.equal(neExp, 'राम लाई रु ५०० दिएको');

  const enCredit = formatSimpleRegisterLine(
    { type: 'udhari_given', amount: 500, note: 'Ram credit', personName: 'Ram', category: 'sales' },
    'en',
    'Ram credit',
    'Ram'
  );
  assert.equal(enCredit, 'Gave रु 500 on credit to Ram');

  const enIncome = formatSimpleRegisterLine(
    { type: 'income', amount: 6400, note: 'Cotton suit sale', category: 'sales' },
    'en',
    'Cotton suit sale'
  );
  assert.equal(enIncome, 'Got रु 6,400 — Cotton suit sale');
});

import { createHistoryStack, pushHistory, redoHistory, undoHistory } from './history';

test('HistoryStack supports multi-step undo, redo, branch clearing, and limit capping', () => {
  let stack = createHistoryStack(3);
  const s0: LedgerEntry[] = [];
  const s1: LedgerEntry[] = [mk({ id: 'a', amount: 100 })];
  const s2: LedgerEntry[] = [...s1, mk({ id: 'b', amount: 200 })];
  const s3: LedgerEntry[] = [...s2, mk({ id: 'c', amount: 300 })];
  const s4: LedgerEntry[] = [...s3, mk({ id: 'd', amount: 400 })];

  stack = pushHistory(stack, s0);
  stack = pushHistory(stack, s1);
  stack = pushHistory(stack, s2);
  stack = pushHistory(stack, s3); // limit=3 drops s0
  assert.equal(stack.past.length, 3);

  const u1 = undoHistory(stack, s4);
  assert.ok(u1);
  assert.equal(u1.entries.length, 3);
  assert.equal(u1.stack.future.length, 1);

  const u2 = undoHistory(u1.stack, u1.entries);
  assert.ok(u2);
  assert.equal(u2.entries.length, 2);

  const r1 = redoHistory(u2.stack, u2.entries);
  assert.ok(r1);
  assert.equal(r1.entries.length, 3);

  const branched = pushHistory(r1.stack, r1.entries);
  assert.equal(branched.future.length, 0);
});

test('getUdhariSummaries groups unnamed credit entries cleanly instead of dropping them', () => {
  const entries: LedgerEntry[] = [
    mk({ id: 'u1', type: 'udhari_given', amount: 1000, note: '100 pencils', personName: undefined }),
    mk({ id: 'u2', type: 'udhari_given', amount: 500, note: 'Sugar', personName: 'Ram' }),
  ];
  const summaries = getUdhariSummaries(entries, 'Credit (No Name)');
  assert.equal(summaries.length, 2);
  assert.equal(summaries[0].personName, 'Credit (No Name)');
  assert.equal(summaries[0].netOwedToMe, 1000);
  assert.equal(summaries[1].personName, 'Ram');
  assert.equal(summaries[1].netOwedToMe, 500);
});

test('getProfitLossSummary calculates real profit and loss percentages cleanly', () => {
  assert.deepEqual(getProfitLossSummary(1000, 270), { status: 'profit', net: 730, pct: 73 });
  assert.deepEqual(getProfitLossSummary(800, 1000), { status: 'loss', net: -200, pct: -20 });
  assert.deepEqual(getProfitLossSummary(500, 500), { status: 'even', net: 0, pct: 0 });
  assert.deepEqual(getProfitLossSummary(0, 0), { status: 'none', net: 0, pct: null });
  assert.deepEqual(getProfitLossSummary(0, 400), { status: 'loss', net: -400, pct: -100 });
});

test('shouldFireDailyReminderNow triggers once per day at or after target time', () => {
  assert.equal(shouldFireDailyReminderNow('19:59', '20:00', null, '2026-12-20'), false);
  assert.equal(shouldFireDailyReminderNow('20:00', '20:00', null, '2026-12-20'), true);
  assert.equal(shouldFireDailyReminderNow('21:30', '20:00', '2026-12-19', '2026-12-20'), true);
  assert.equal(shouldFireDailyReminderNow('21:30', '20:00', '2026-12-20', '2026-12-20'), false);
  assert.equal(shouldFireDailyReminderNow('21:30', 'bad', null, '2026-12-20'), false);
});

import {
  RECYCLE_RETENTION_DAYS,
  createDeletedRecord,
  getDaysLeft,
  matchesDeleteConfirmation,
  pruneExpiredDeleted,
} from './recycleBin';

test('matchesDeleteConfirmation accepts Delete case-insensitively with trimmed spaces', () => {
  assert.equal(matchesDeleteConfirmation('Delete'), true);
  assert.equal(matchesDeleteConfirmation(' delete '), true);
  assert.equal(matchesDeleteConfirmation('DELETE'), true);
  assert.equal(matchesDeleteConfirmation('del'), false);
  assert.equal(matchesDeleteConfirmation(''), false);
});

test('30-day recycle bin prunes expired records and computes days left accurately', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const now = 100 * dayMs;
  const fresh = createDeletedRecord(mk({ id: 'fresh' }), 'manual', now - 2 * dayMs);
  const oldKeep = createDeletedRecord(mk({ id: 'keep29' }), 'ai', now - 29 * dayMs);
  const expired = createDeletedRecord(mk({ id: 'drop31' }), 'manual', now - 31 * dayMs);

  const pruned = pruneExpiredDeleted([fresh, oldKeep, expired], now);
  assert.deepEqual(
    pruned.map((r) => r.entry.id),
    ['fresh', 'keep29']
  );

  assert.equal(getDaysLeft(now, now), RECYCLE_RETENTION_DAYS);
  assert.equal(getDaysLeft(now - 2 * dayMs, now), 28);
  assert.equal(getDaysLeft(now - 35 * dayMs, now), 0);
});

import { buildCsvFromEntries, getDigitalTotals, getKnownCustomers } from './ledger';
import { buildSafeReminderLinks, generatePinSalt, hashPin, verifyPin } from './security';
import { getStorageKeyForUser } from './storage';

test('getStorageKeyForUser strictly isolates guest and per-UID local databases', () => {
  const guest = getStorageKeyForUser(null);
  const userA = getStorageKeyForUser('uid_alice');
  const userB = getStorageKeyForUser('uid_bob');
  assert.notEqual(guest, userA);
  assert.notEqual(userA, userB);
  assert.ok(userA.endsWith('uid_alice'));
  assert.ok(userB.endsWith('uid_bob'));
});

test('buildCsvFromEntries prepends UTF-8 BOM and neutralizes formula injection cells', () => {
  const csv = buildCsvFromEntries([
    mk({ id: 'c1', note: '=SUM(A1:A5)', personName: '+cmd|test', paymentMode: 'qr', personPhone: '9841000000' }),
    mk({ id: 'c2', note: '@alert(1)', personName: '-100' }),
  ]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('PaymentMode'));
  assert.ok(csv.includes('"\'=SUM(A1:A5)"'));
  assert.ok(csv.includes('"\'+cmd|test"'));
  assert.ok(csv.includes('"\'@alert(1)"'));
  assert.ok(csv.includes('"\'-100"'));
});

test('getCashInHand excludes digital modes while getDigitalTotals tracks qr/wallet/bank accurately', () => {
  const entries: LedgerEntry[] = [
    mk({ id: '1', type: 'income', amount: 1000, paymentMode: 'cash' }),
    mk({ id: '2', type: 'income', amount: 500 }), // legacy undefined => cash
    mk({ id: '3', type: 'income', amount: 1200, paymentMode: 'qr' }),
    mk({ id: '4', type: 'income', amount: 800, paymentMode: 'wallet' }),
    mk({ id: '5', type: 'expense', amount: 300, paymentMode: 'bank' }),
  ];
  assert.equal(getCashInHand(entries, 200), 1700);
  assert.deepEqual(getDigitalTotals(entries, 'shop'), {
    qr: 1200,
    wallet: 800,
    bank: -300,
    total: 1700,
  });

  const known = getKnownCustomers([
    mk({ id: 'k1', personName: 'Sita', personPhone: '9841222333', updatedAt: 20 }),
    mk({ id: 'k2', personName: 'sita', updatedAt: 10 }),
    mk({ id: 'k3', personName: 'Ram', updatedAt: 15 }),
  ]);
  assert.equal(known.length, 2);
  assert.equal(known[0].name, 'Sita');
  assert.equal(known[0].phone, '9841222333');
});

test('buildSafeReminderLinks prepends 977 for 10-digit Nepal mobile numbers and rejects invalid ones', () => {
  const links = buildSafeReminderLinks('9841234567', 'Hello Sita');
  assert.ok(links);
  assert.equal(links.telUrl, 'tel:+9779841234567');
  assert.ok(links.whatsappUrl.startsWith('https://wa.me/9779841234567?text='));
  assert.ok(links.smsUrl.startsWith('sms:+9779841234567?body='));
  assert.equal(buildSafeReminderLinks('123', 'Hi'), null);
  assert.equal(buildSafeReminderLinks('javascript:alert(1)', 'Hi'), null);
});

test('hashPin and verifyPin support salted SHA-256 hashes and legacy plain migration check', async () => {
  const salt = generatePinSalt();
  const hash = await hashPin('4829', salt);
  assert.notEqual(hash, '4829');
  assert.equal(await verifyPin('4829', { pinHash: hash, pinSalt: salt, pinCode: '' }), true);
  assert.equal(await verifyPin('1111', { pinHash: hash, pinSalt: salt, pinCode: '' }), false);
  // Legacy plain-text fallback still verifies until migrated
  assert.equal(await verifyPin('1234', { pinCode: '1234' }), true);
  assert.equal(await verifyPin('9999', { pinCode: '1234' }), false);
});

test('getDailyBars and getCategoryEntryCounts compute accurate daily averages and entry counts', () => {
  const entries: LedgerEntry[] = [
    mk({ id: 'd1', type: 'expense', amount: 1000, category: 'stock', bsYear: 2083, bsMonth: 9, bsDay: 2 }),
    mk({ id: 'd2', type: 'expense', amount: 500, category: 'stock', bsYear: 2083, bsMonth: 9, bsDay: 5 }),
    mk({ id: 'd3', type: 'expense', amount: 500, category: 'food', bsYear: 2083, bsMonth: 9, bsDay: 5 }),
  ];
  const res = getDailyBars(entries, 2083, 9, 'shop', 'expense', { year: 2083, month: 9, day: 10 }, 14);
  assert.equal(res.total, 2000);
  assert.equal(res.avgPerDay, 200);
  assert.equal(res.bars.length, 10);
  assert.equal(res.bars[9].isToday, true);

  const counts = getCategoryEntryCounts(entries, 2083, 9, 'shop', 'expense');
  assert.equal(counts.stock, 2);
  assert.equal(counts.food, 1);
});

test('getAvailableBsMonths and buildMonthReportSnapshot preserve completed old months cleanly', () => {
  const entries: LedgerEntry[] = [
    mk({ id: 'm1', type: 'income', scope: 'shop', amount: 5000, bsYear: 2083, bsMonth: 8, bsDay: 10 }),
    mk({ id: 'm2', type: 'expense', scope: 'shop', amount: 2000, category: 'rent', bsYear: 2083, bsMonth: 8, bsDay: 12 }),
    mk({ id: 'm3', type: 'expense', scope: 'home', amount: 800, category: 'food', bsYear: 2083, bsMonth: 8, bsDay: 15 }),
    mk({ id: 'm4', type: 'udhari_given', scope: 'shop', amount: 1200, personName: 'Hari', bsYear: 2083, bsMonth: 8, bsDay: 18 }),
  ];
  const months = getAvailableBsMonths(entries, { year: 2083, month: 9 });
  assert.deepEqual(
    months.map((m) => m.key),
    ['2083-09', '2083-08']
  );

  const snap = buildMonthReportSnapshot(entries, 2083, 8);
  assert.equal(snap.bsKey, '2083-08');
  assert.equal(snap.shopIncome, 5000);
  assert.equal(snap.shopExpense, 2000);
  assert.equal(snap.shopNet, 3000);
  assert.equal(snap.homeExpense, 800);
  assert.equal(snap.udhariToGet, 1200);
  assert.equal(snap.entryCount, 4);
});



