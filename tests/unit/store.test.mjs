import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyState, getMonthSettings, setMonthSettings, getItem, setItem,
  countHidden, loadState, saveState,
} from '../../js/store.js';
import { MemoryStorage } from './helpers/memory-storage.mjs';

const item = (name) => ({ name, amount: null, unit: 'g' });

test('empty state uses defaults', () => {
  assert.deepEqual(getMonthSettings(createEmptyState(), '2027-01'), { meals: 2, slots: 5 });
});

test('months inherit the nearest earlier saved month', () => {
  const s = setMonthSettings(createEmptyState(), '2027-01', { meals: 3, slots: 7 });
  assert.deepEqual(getMonthSettings(s, '2027-03'), { meals: 3, slots: 7 });
  assert.deepEqual(getMonthSettings(s, '2026-12'), { meals: 2, slots: 5 });
});

test('setMonthSettings merges with the effective settings', () => {
  const s = setMonthSettings(createEmptyState(), '2027-01', { meals: 3 });
  assert.deepEqual(s.months['2027-01'], { meals: 3, slots: 5 });
});

test('first item freezes the month; later edits to earlier months do not leak (Review Focus 5)', () => {
  let s = setMonthSettings(createEmptyState(), '2027-01', { meals: 3, slots: 7 });
  s = setItem(s, '2027-02-03', 3, 7, item('쌀'));
  assert.deepEqual(s.months['2027-02'], { meals: 3, slots: 7 });
  s = setMonthSettings(s, '2027-01', { meals: 2, slots: 5 });
  assert.deepEqual(getMonthSettings(s, '2027-02'), { meals: 3, slots: 7 });
});

test('invalid settings are rejected', () => {
  assert.throws(() => setMonthSettings(createEmptyState(), '2027-01', { slots: 4 }), RangeError);
  assert.throws(() => setMonthSettings(createEmptyState(), '2027-01', { meals: 1 }), RangeError);
});

test('setItem null clears the slot and drops empty days', () => {
  let s = setItem(createEmptyState(), '2027-01-07', 1, 1, { name: '쌀', amount: 15, unit: 'g' });
  assert.deepEqual(getItem(s, '2027-01-07', 1, 1), { name: '쌀', amount: 15, unit: 'g' });
  s = setItem(s, '2027-01-07', 1, 1, null);
  assert.equal(getItem(s, '2027-01-07', 1, 1), null);
  assert.equal('2027-01-07' in s.days, false);
});

test('setItem does not mutate its input', () => {
  const a = createEmptyState();
  setItem(a, '2027-01-07', 1, 1, item('쌀'));
  assert.deepEqual(a, createEmptyState());
});

test('countHidden counts items outside the next settings, in that month only', () => {
  let s = setItem(createEmptyState(), '2027-01-07', 3, 1, item('무'));
  s = setItem(s, '2027-01-08', 1, 7, item('두부'));
  s = setItem(s, '2027-02-01', 3, 1, item('쌀'));
  assert.equal(countHidden(s, '2027-01', { meals: 2, slots: 5 }), 2);
  assert.equal(countHidden(s, '2027-01', { meals: 3, slots: 7 }), 0);
});

test('save and load round-trip; missing storage gives an empty state', () => {
  const st = new MemoryStorage();
  assert.deepEqual(loadState(st), createEmptyState());
  const s = setItem(createEmptyState(), '2027-01-07', 1, 1, item('쌀'));
  saveState(st, s);
  assert.deepEqual(loadState(st), s);
});

test('corrupt storage is set aside, not lost (Review Focus 3)', () => {
  const st = new MemoryStorage();
  st.setItem('ifood.v1', '{broken');
  assert.deepEqual(loadState(st), createEmptyState());
  const kept = st.keys().find((k) => k.startsWith('ifood.v1.corrupt-'));
  assert.equal(st.getItem(kept), '{broken');
});
