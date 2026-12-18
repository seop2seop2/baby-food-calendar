// 달력 DOM 그리기와 칸 하나 교체.
// 이벤트는 root에 한 번만 위임해 걸고, 다시 그릴 때는 자식 요소만 바꾼다.

import { buildMonthGrid } from './dates.js';
import { getItem } from './store.js';

const HANDLERS = Symbol('calendarHandlers');
const BOUND = Symbol('calendarBound');

const INPUT_ATTRS = {
  autocomplete: 'off',
  autocapitalize: 'off',
  autocorrect: 'off',
  spellcheck: 'false',
  enterkeyhint: 'done',
};

export function renderCalendar(root, view, handlers) {
  const { year, month, settings, state, todayKey, layout } = view;
  const doc = root.ownerDocument;
  root[HANDLERS] = handlers;
  bindOnce(root);
  applyLayout(root, layout);

  const rows = buildMonthGrid(year, month).map((week) => {
    const row = doc.createElement('div');
    row.className = 'week';
    week.forEach((date, column) => {
      row.append(date ? dayCell(doc, date, column, settings, state, todayKey) : blankCell(doc));
    });
    return row;
  });
  root.replaceChildren(...rows);
}

// 줄 높이·글자 크기·스크롤 여부만 바꾼다. 칸 요소는 그대로 두므로 쓰고 있는 칸이 유지된다.
export function applyLayout(root, layout) {
  root.classList.add('calendar');
  root.classList.toggle('scroll', layout.scroll);
  root.style.setProperty('--line', `${layout.lineHeight}px`);
  root.style.setProperty('--font', `${layout.fontSize}px`);
}

// 펜슬로 이웃 칸에 쓰는 중에도 초점이 흔들리지 않도록, 바뀐 칸 하나만 갈아 끼운다.
export function replaceSlot(root, dateKey, meal, slot, item) {
  const where = `[data-date="${dateKey}"][data-meal="${meal}"][data-slot="${slot}"]`;
  const current = root.querySelector(`.slot-input${where}, .slot-item${where}`);
  if (current) current.replaceWith(slotElement(root.ownerDocument, dateKey, meal, slot, item));
}

function dayCell(doc, date, column, settings, state, todayKey) {
  const cell = doc.createElement('div');
  cell.className = 'day';
  if (column === 0) cell.classList.add('sunday');
  if (date === todayKey) cell.classList.add('today');
  cell.dataset.date = date;

  const number = doc.createElement('div');
  number.className = 'date-num';
  number.textContent = String(Number(date.slice(8)));

  const head = doc.createElement('div');
  head.className = 'meal-head';
  const meals = doc.createElement('div');
  meals.className = 'meals';
  for (let m = 1; m <= settings.meals; m++) {
    const label = doc.createElement('span');
    label.textContent = String(m);
    head.append(label);

    const meal = doc.createElement('div');
    meal.className = 'meal';
    meal.dataset.meal = String(m);
    for (let s = 1; s <= settings.slots; s++) {
      meal.append(slotElement(doc, date, m, s, getItem(state, date, m, s)));
    }
    meals.append(meal);
  }

  cell.append(number, head, meals);
  return cell;
}

function blankCell(doc) {
  const cell = doc.createElement('div');
  cell.className = 'day outside';
  return cell;
}

function slotElement(doc, date, meal, slot, item) {
  let el;
  if (item) {
    el = doc.createElement('button');
    el.type = 'button';
    el.className = 'slot-item';
    el.textContent = item.name;
    el.title = item.name;
  } else {
    el = doc.createElement('input');
    el.type = 'text';
    el.className = 'slot-input';
    for (const [name, value] of Object.entries(INPUT_ATTRS)) el.setAttribute(name, value);
  }
  el.dataset.date = date;
  el.dataset.meal = String(meal);
  el.dataset.slot = String(slot);
  return el;
}

function position(el) {
  return [el.dataset.date, Number(el.dataset.meal), Number(el.dataset.slot)];
}

function bindOnce(root) {
  if (root[BOUND]) return;
  root[BOUND] = true;
  const isSlotInput = (el) => el?.classList?.contains('slot-input');

  root.addEventListener('input', (event) => {
    if (isSlotInput(event.target)) root[HANDLERS].onInput(...position(event.target), event.target.value);
  });
  root.addEventListener('focusout', (event) => {
    if (isSlotInput(event.target)) root[HANDLERS].onCommit(...position(event.target));
  });
  root.addEventListener('keydown', (event) => {
    // 한글 조합 중의 Enter는 조합을 끝내는 키이므로 건드리지 않는다.
    if (event.key === 'Enter' && !event.isComposing && isSlotInput(event.target)) {
      event.preventDefault();
      event.target.blur();
    }
  });
  root.addEventListener('click', (event) => {
    const item = event.target.closest?.('.slot-item');
    if (item && root.contains(item)) root[HANDLERS].onOpenItem(...position(item));
  });
}
