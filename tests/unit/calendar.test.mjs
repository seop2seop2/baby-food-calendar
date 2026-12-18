import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { renderCalendar, replaceSlot } from '../../js/calendar.js';
import { createEmptyState, setItem } from '../../js/store.js';
import { makeDocument } from './helpers/dom.mjs';

let window;
let document;
let root;

beforeEach(() => {
  ({ window, document } = makeDocument());
  root = document.createElement('main');
  document.body.append(root);
});

const noop = { onInput() {}, onCommit() {}, onOpenItem() {} };
const view = (over = {}) => ({
  year: 2027,
  month: 1,
  settings: { meals: 2, slots: 5 },
  state: createEmptyState(),
  todayKey: '2027-01-07',
  layout: { lineHeight: 20, fontSize: 14, scroll: false },
  ...over,
});

test('January 2027: 6 weeks, 42 days, 11 blanks, Sunday and today marked', () => {
  renderCalendar(root, view(), noop);
  assert.equal(root.querySelectorAll('.week').length, 6);
  assert.equal(root.querySelectorAll('.day').length, 42);
  assert.equal(root.querySelectorAll('.day.outside').length, 11);
  assert.ok(root.querySelector('.day[data-date="2027-01-03"]').classList.contains('sunday'));
  assert.ok(root.querySelector('.day[data-date="2027-01-07"]').classList.contains('today'));
});

test('each day has meals × slots slots', () => {
  renderCalendar(root, view({ settings: { meals: 3, slots: 7 } }), noop);
  const day = root.querySelector('.day[data-date="2027-01-07"]');
  assert.equal(day.querySelectorAll('.meal').length, 3);
  assert.equal(day.querySelectorAll('.slot-input, .slot-item').length, 21);
});

test('items render as name-only buttons; items outside the settings are hidden', () => {
  let s = setItem(createEmptyState(), '2027-01-07', 1, 1, { name: '쌀', amount: 15, unit: 'g' });
  s = setItem(s, '2027-01-07', 3, 1, { name: '무', amount: null, unit: 'g' });
  renderCalendar(root, view({ state: s }), noop);
  assert.equal(root.querySelector('.slot-item[data-date="2027-01-07"][data-meal="1"][data-slot="1"]').textContent, '쌀');
  assert.equal(root.querySelector('[data-meal="3"]'), null);
});

test('layout becomes CSS variables and a scroll class', () => {
  renderCalendar(root, view({ layout: { lineHeight: 16, fontSize: 12, scroll: true } }), noop);
  assert.equal(root.style.getPropertyValue('--line'), '16px');
  assert.ok(root.classList.contains('scroll'));
});

test('input, blur and Enter reach the handlers once, even after re-rendering', () => {
  const calls = [];
  const h = {
    onInput: (...a) => calls.push(['input', ...a]),
    onCommit: (...a) => calls.push(['commit', ...a]),
    onOpenItem() {},
  };
  renderCalendar(root, view(), h);
  renderCalendar(root, view(), h);
  const input = root.querySelector('.slot-input[data-date="2027-01-07"][data-meal="2"][data-slot="3"]');
  input.focus();
  input.value = '쌀';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.deepEqual(calls, [['input', '2027-01-07', 2, 3, '쌀'], ['commit', '2027-01-07', 2, 3]]);
});

test('clicking an item opens it', () => {
  const calls = [];
  const s = setItem(createEmptyState(), '2027-01-07', 1, 1, { name: '쌀', amount: null, unit: 'g' });
  renderCalendar(root, view({ state: s }), { ...noop, onOpenItem: (...a) => calls.push(a) });
  root.querySelector('.slot-item[data-date="2027-01-07"][data-meal="1"][data-slot="1"]').click();
  assert.deepEqual(calls, [['2027-01-07', 1, 1]]);
});

test('replaceSlot swaps one slot and keeps focus on the slot being written (Review Focus 1)', () => {
  renderCalendar(root, view(), noop);
  const next = root.querySelector('.slot-input[data-date="2027-01-07"][data-meal="1"][data-slot="2"]');
  next.focus();
  replaceSlot(root, '2027-01-07', 1, 1, { name: '쌀', amount: null, unit: 'g' });
  assert.equal(document.activeElement, next);
  assert.ok(root.querySelector('.slot-item[data-date="2027-01-07"][data-meal="1"][data-slot="1"]'));
  replaceSlot(root, '2027-01-07', 1, 1, null);
  assert.ok(root.querySelector('.slot-input[data-date="2027-01-07"][data-meal="1"][data-slot="1"]'));
});
