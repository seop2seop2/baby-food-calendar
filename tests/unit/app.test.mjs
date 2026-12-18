import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { initApp } from '../../js/app.js';
import { loadIndex } from './helpers/dom.mjs';
import { MemoryStorage } from './helpers/memory-storage.mjs';

let window;
let document;
let storage;
let dialogs;

beforeEach(() => {
  ({ window, document } = loadIndex());
  storage = new MemoryStorage();
  dialogs = { confirms: [], alerts: [], answer: true };
  window.confirm = (message) => {
    dialogs.confirms.push(message);
    return dialogs.answer;
  };
  window.alert = (message) => {
    dialogs.alerts.push(message);
  };
  initApp({ window, document, storage, clock: () => new Date(2027, 0, 7) });
});

// 시계를 바꿔 가며 쓰는 테스트용: 새 문서에서 앱을 다시 띄운다.
function restart({ clock, standalone } = {}) {
  ({ window, document } = loadIndex());
  storage = new MemoryStorage();
  if (standalone !== undefined) {
    Object.defineProperty(window.navigator, 'standalone', { value: standalone, configurable: true });
  }
  initApp({ window, document, storage, clock: clock ?? (() => new Date(2027, 0, 7)) });
}

const $ = (selector) => document.querySelector(selector);
const slot = (d, m, s) => $(`[data-date="${d}"][data-meal="${m}"][data-slot="${s}"]`);
const saved = () => JSON.parse(storage.getItem('ifood.v1'));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const write = (el, text) => {
  el.focus();
  el.value = text;
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
};
const chooseBackupFile = async (text) => {
  const input = $('#backup-file');
  const file = new window.File([text], 'backup.json', { type: 'application/json' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new window.Event('change'));
  await wait(30);
};

test('opens on the current month with default settings', () => {
  assert.equal($('#month-title').textContent, '2027년 1월');
  assert.equal($('#meals-seg [data-value="2"]').getAttribute('aria-pressed'), 'true');
  assert.equal($('#meals-seg [data-value="3"]').getAttribute('aria-pressed'), 'false');
  assert.equal($('#slots-seg [data-value="5"]').getAttribute('aria-pressed'), 'true');
  assert.equal(document.querySelectorAll('#calendar .week').length, 6);
});

test('navigates across the year boundary', () => {
  $('#prev-month').click();
  assert.equal($('#month-title').textContent, '2026년 12월');
  $('#next-month').click();
  $('#next-month').click();
  assert.equal($('#month-title').textContent, '2027년 2월');
  assert.equal(document.querySelectorAll('#calendar .week').length, 5);
});

test('typing saves at once; leaving the slot turns it into an item', () => {
  const input = slot('2027-01-07', 1, 1);
  write(input, ' 쌀 ');
  assert.deepEqual(saved().days['2027-01-07']['1-1'], { name: '쌀', amount: null, unit: 'g' });
  input.blur();
  assert.equal(slot('2027-01-07', 1, 1).className, 'slot-item');
  assert.equal(slot('2027-01-07', 1, 1).textContent, '쌀');
});

test('whitespace-only writing leaves an empty slot (Review Focus 4)', () => {
  const input = slot('2027-01-07', 1, 1);
  write(input, '쌀');
  write(input, '   ');
  input.blur();
  assert.equal(saved().days['2027-01-07'], undefined);
  assert.equal(slot('2027-01-07', 1, 1).className, 'slot-input');
});

test('moving on to the next slot keeps it focused (Review Focus 1)', () => {
  write(slot('2027-01-07', 1, 1), '쌀');
  const second = slot('2027-01-07', 1, 2);
  second.focus();
  assert.equal(document.activeElement, second);
  assert.equal(slot('2027-01-07', 1, 1).className, 'slot-item');
});

test('a resize while writing re-lays out without taking the slot away (Review Focus 1)', async () => {
  const input = slot('2027-01-07', 1, 1);
  write(input, '쌀');
  Object.defineProperty(window, 'innerHeight', { value: 300, configurable: true });
  window.dispatchEvent(new window.Event('resize'));
  await wait(50);
  assert.equal(document.activeElement, input);
  assert.ok(input.isConnected);
  assert.ok($('#calendar').classList.contains('scroll'), 'the smaller screen switched to scrolling');
  assert.equal($('#calendar').style.getPropertyValue('--line'), '16px');
});

// iOS에서는 두 손가락으로 확대하면 innerHeight(보이는 영역)가 줄어든다. 칸 높이는 페이지 크기를 따라야 한다.
test('pinch zoom does not shrink the slots', async () => {
  Object.defineProperty(document.documentElement, 'clientHeight', { value: 1000, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 300, configurable: true });
  window.dispatchEvent(new window.Event('resize'));
  await wait(50);
  assert.equal($('#calendar').classList.contains('scroll'), false);
});

test('leaving an empty slot keeps the same element for handwriting', () => {
  const first = slot('2027-01-07', 1, 1);
  first.focus();
  slot('2027-01-07', 1, 2).focus();
  assert.equal(slot('2027-01-07', 1, 1), first);
});

test('coming back on a new day moves today and the month being viewed', () => {
  let current = new Date(2027, 0, 31, 23, 59);
  restart({ clock: () => current });
  assert.equal($('#month-title').textContent, '2027년 1월');
  current = new Date(2027, 1, 1, 8, 0);
  document.dispatchEvent(new window.Event('visibilitychange'));
  assert.equal($('#month-title').textContent, '2027년 2월');
  assert.ok($('.day[data-date="2027-02-01"]').classList.contains('today'));
});

test('coming back on a new day keeps another month the user was planning', () => {
  let current = new Date(2027, 0, 31, 23, 59);
  restart({ clock: () => current });
  $('#next-month').click();
  $('#next-month').click();
  current = new Date(2027, 1, 1, 8, 0);
  document.dispatchEvent(new window.Event('visibilitychange'));
  assert.equal($('#month-title').textContent, '2027년 3월');
});

test('in a Safari tab, a notice asks to use the home-screen app', () => {
  restart({ standalone: false });
  assert.equal($('#install-hint').hidden, false);
});

test('the notice stays hidden in the home-screen app and other browsers', () => {
  assert.equal($('#install-hint').hidden, true);
  restart({ standalone: true });
  assert.equal($('#install-hint').hidden, true);
});

test('switching to 3 meals saves and redraws', () => {
  $('#meals-seg [data-value="3"]').click();
  assert.deepEqual(saved().months['2027-01'], { meals: 3, slots: 5 });
  assert.equal(document.querySelectorAll('.day[data-date="2027-01-07"] .meal').length, 3);
  assert.equal($('#meals-seg [data-value="3"]').getAttribute('aria-pressed'), 'true');
});

test('reducing with hidden items asks first and can be cancelled', () => {
  $('#meals-seg [data-value="3"]').click();
  const input = slot('2027-01-07', 3, 1);
  write(input, '무');
  input.blur();

  dialogs.answer = false;
  $('#meals-seg [data-value="2"]').click();
  assert.equal(dialogs.confirms.length, 1);
  assert.match(dialogs.confirms[0], /1개/);
  assert.equal(saved().months['2027-01'].meals, 3);
  assert.ok($('[data-meal="3"]'));

  dialogs.answer = true;
  $('#meals-seg [data-value="2"]').click();
  assert.equal($('[data-meal="3"]'), null);
  assert.equal(saved().days['2027-01-07']['3-1'].name, '무');

  $('#meals-seg [data-value="3"]').click();
  assert.equal(slot('2027-01-07', 3, 1).textContent, '무');
});

test('tapping an item edits its amount and name', () => {
  const input = slot('2027-01-07', 1, 1);
  write(input, '쌀');
  input.blur();
  slot('2027-01-07', 1, 1).click();
  assert.equal($('#item-title').textContent, '1월 7일 · 1번째 끼 · 쌀');
  $('#item-amount').value = '15g';
  $('#item-close').click();
  assert.deepEqual(saved().days['2027-01-07']['1-1'], { name: '쌀', amount: 15, unit: 'g' });

  slot('2027-01-07', 1, 1).click();
  $('#item-name').value = '현미';
  $('#item-close').click();
  assert.equal(slot('2027-01-07', 1, 1).textContent, '현미');
  assert.deepEqual(saved().days['2027-01-07']['1-1'], { name: '현미', amount: 15, unit: 'g' });
});

test('an invalid backup file shows an error and keeps the data (Review Focus 3)', async () => {
  write(slot('2027-01-07', 1, 1), '쌀');
  await chooseBackupFile('{');
  assert.deepEqual(dialogs.alerts, ['백업 파일이 아니거나 손상되었습니다']);
  assert.equal(dialogs.confirms.length, 0);
  assert.equal(saved().days['2027-01-07']['1-1'].name, '쌀');
});

test('a valid backup replaces the data after confirmation', async () => {
  write(slot('2027-01-07', 1, 1), '쌀');
  slot('2027-01-07', 1, 1).blur();
  await chooseBackupFile(JSON.stringify({
    version: 1,
    months: { '2027-01': { meals: 3, slots: 5 } },
    days: { '2027-01-08': { '2-1': { name: '감자', amount: 10, unit: 'g' } } },
  }));
  assert.equal(dialogs.confirms.length, 1);
  assert.equal(saved().days['2027-01-07'], undefined);
  assert.equal(slot('2027-01-08', 2, 1).textContent, '감자');
  assert.equal(document.querySelectorAll('.day[data-date="2027-01-08"] .meal').length, 3);
});
