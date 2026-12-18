import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, popupTitle, openItemPopup } from '../../js/popup.js';
import { loadIndex } from './helpers/dom.mjs';

let document;
let dialog;
let calls;
const $ = (id) => document.getElementById(id);

beforeEach(() => {
  ({ document } = loadIndex());
  dialog = $('item-dialog');
  calls = [];
});

const open = (item = { name: '애호박', amount: 5, unit: 'g' }) =>
  openItemPopup(dialog, { title: '1월 7일 · 2번째 끼 · 애호박', item }, {
    onSave: (saved) => calls.push(['save', saved]),
    onDelete: () => calls.push(['delete']),
  });

test('parseAmount understands handwriting-style amounts (Review Focus 2)', () => {
  assert.deepEqual(parseAmount(''), { value: null, unit: null, error: null });
  assert.deepEqual(parseAmount(' 2.5 '), { value: 2.5, unit: null, error: null });
  assert.deepEqual(parseAmount('5g'), { value: 5, unit: 'g', error: null });
  assert.deepEqual(parseAmount('10 mL'), { value: 10, unit: 'ml', error: null });
  assert.deepEqual(parseAmount('다섯'), { value: null, unit: null, error: '숫자로 적어 주세요' });
  assert.deepEqual(parseAmount('-3'), { value: null, unit: null, error: '숫자로 적어 주세요' });
});

test('popupTitle', () => {
  assert.equal(popupTitle('2027-01-07', 2, '애호박'), '1월 7일 · 2번째 끼 · 애호박');
});

test('opening fills the fields', () => {
  open();
  assert.equal($('item-name').value, '애호박');
  assert.equal($('item-amount').value, '5');
  assert.equal($('item-unit').value, 'g');
  assert.equal($('item-title').textContent, '1월 7일 · 2번째 끼 · 애호박');
  assert.ok(dialog.hasAttribute('open'));
  open({ name: '분유', amount: null, unit: 'ml' });
  assert.equal($('item-amount').value, '');
  assert.equal($('item-unit').value, 'ml');
});

test('closing saves the parsed amount and unit', () => {
  open();
  open();
  $('item-amount').value = '7ml';
  $('item-close').click();
  assert.deepEqual(calls, [['save', { name: '애호박', amount: 7, unit: 'ml' }]]);
  assert.equal(dialog.hasAttribute('open'), false);
});

test('a plain number uses the selected unit', () => {
  open();
  $('item-amount').value = '30';
  $('item-unit').value = 'ml';
  $('item-close').click();
  assert.deepEqual(calls, [['save', { name: '애호박', amount: 30, unit: 'ml' }]]);
});

test('an unreadable amount keeps the popup open with a message (Review Focus 2)', () => {
  open();
  $('item-amount').value = '다섯';
  $('item-close').click();
  assert.equal($('item-error').textContent, '숫자로 적어 주세요');
  assert.deepEqual(calls, []);
  assert.ok(dialog.hasAttribute('open'));
});

test('an emptied name deletes the item (Review Focus 4)', () => {
  open();
  $('item-name').value = '  ';
  $('item-close').click();
  assert.deepEqual(calls, [['delete']]);
});

test('the delete button deletes', () => {
  open();
  $('item-delete').click();
  assert.deepEqual(calls, [['delete']]);
  assert.equal(dialog.hasAttribute('open'), false);
});
