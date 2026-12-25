import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GEMINI_API_BASE,
  buildGeminiEndpoint,
  extractJsonObject,
  keepShortReply,
  safeGeminiModel,
  sanitizeAction,
  sanitizeEntriesList,
} from './geminiDirect';

test('safeGeminiModel and buildGeminiEndpoint produce direct Google HTTPS URLs', () => {
  assert.equal(safeGeminiModel('models/gemini-2.5-flash'), 'gemini-2.5-flash');
  assert.equal(safeGeminiModel('bad model/../../x'), 'gemini-2.5-flash');
  assert.equal(
    buildGeminiEndpoint('gemini-2.5-pro'),
    `${GEMINI_API_BASE}/models/gemini-2.5-pro:generateContent`
  );
});

test('extractJsonObject parses fenced and raw JSON payloads safely', () => {
  const fenced = extractJsonObject('```json\n{"reply":"OK","entries":[]}\n```');
  assert.equal(fenced?.reply, 'OK');
  const raw = extractJsonObject('Sure! {"reply":"Done","action":{"kind":"undo"}}');
  assert.equal(raw?.reply, 'Done');
  assert.equal(extractJsonObject('no json here'), null);
});

test('keepShortReply strips code fences and trims long replies', () => {
  assert.equal(keepShortReply('```json\n{}\n``` Saved!', 'Fallback'), 'Saved!');
  assert.equal(keepShortReply('', 'Fallback'), 'Fallback');
  const long = 'First sentence here. ' + 'x'.repeat(200);
  assert.equal(keepShortReply(long, 'Fallback'), 'First sentence here.');
});

test('sanitizeEntriesList and sanitizeAction validate enums, bounds, and app controls', () => {
  const entries = sanitizeEntriesList([
    { amount: 250.4, type: 'income', scope: 'shop', category: 'sales', note: 'Sold pen', confidence: 1.5 },
    { amount: 0, type: 'expense', note: 'Invalid zero' },
    { amount: 120, type: 'bogus_type', scope: 'shop', category: 'bogus_cat', note: 'Tea' },
  ]);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].amount, 250);
  assert.equal(entries[0].confidence, 1);
  assert.equal(entries[1].type, 'expense');
  assert.equal(entries[1].category, 'stock');

  const act = sanitizeAction({
    kind: 'navigate',
    targetRoute: 'khata_book',
    insightsTab: 'overall',
    amount: 500,
    timeHHMM: '20:30',
  });
  assert.equal(act.kind, 'navigate');
  assert.equal(act.targetRoute, 'khata_book');
  assert.equal(act.timeHHMM, '20:30');
  assert.equal(sanitizeAction({ kind: 'unknown_action' }).kind, 'none');
});
