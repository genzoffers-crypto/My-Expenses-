import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addCustomBook,
  getBookName,
  getBooks,
  getCurrencyPreset,
  removeBook,
  renameBook,
} from './books';

test('getBooks returns default Shop and Home books when none are saved', () => {
  const books = getBooks({ shopName: '' }, 'en');
  assert.equal(books.length, 2);
  assert.equal(books[0].id, 'shop');
  assert.equal(books[1].id, 'home');
});

test('addCustomBook adds unlimited unique books and prevents empty or duplicate names', () => {
  const start = getBooks({ shopName: '' }, 'en');
  const empty = addCustomBook(start, '   ');
  assert.equal(empty.books.length, 2);
  assert.equal(empty.created, undefined);

  const first = addCustomBook(start, 'Farm');
  assert.equal(first.books.length, 3);
  assert.equal(first.created?.name, 'Farm');

  const dup = addCustomBook(first.books, 'farm');
  assert.equal(dup.books.length, 3);

  const second = addCustomBook(first.books, 'Rental House');
  assert.equal(second.books.length, 4);
  assert.equal(getBookName(second.created!.id, { shopName: '', books: second.books }, 'en'), 'Rental House');
});

test('renameBook and removeBook keep at least one book safely', () => {
  const start = getBooks({ shopName: '' }, 'en');
  const renamed = renameBook(start, 'shop', 'Bakery');
  assert.equal(renamed[0].name, 'Bakery');

  const rem1 = removeBook(renamed, 'home');
  assert.equal(rem1.ok, true);
  assert.equal(rem1.books.length, 1);
  assert.equal(rem1.fallbackId, 'shop');

  const remLast = removeBook(rem1.books, 'shop');
  assert.equal(remLast.ok, false);
  assert.equal(remLast.books.length, 1);
});

test('getCurrencyPreset defaults to NPR and supports global currencies', () => {
  assert.equal(getCurrencyPreset(undefined).code, 'NPR');
  assert.equal(getCurrencyPreset(undefined).symbol, 'रु');
  assert.equal(getCurrencyPreset('USD').symbol, '$');
  assert.equal(getCurrencyPreset('INR').symbol, '₹');
  assert.equal(getCurrencyPreset('EUR').symbol, '€');
});
