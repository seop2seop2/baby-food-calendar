// 화면 조립: 상단 막대, 달력, 용량 창, 백업을 상태와 연결한다.

import { addMonths, buildMonthGrid, monthKey, todayKey } from './dates.js';
import {
  loadState, saveState, getMonthSettings, setMonthSettings, getItem, setItem, countHidden,
} from './store.js';
import { computeLayout } from './layout.js';
import { renderCalendar, replaceSlot } from './calendar.js';
import { openItemPopup, popupTitle } from './popup.js';
import { exportBackup, parseBackup, readFileText } from './backup.js';

const SAVE_FAILED = '저장하지 못했습니다. 백업 저장을 눌러 내용을 보관해 주세요.';
const EXPORT_FAILED = '백업 파일을 만들지 못했습니다.';
const REPLACE_CONFIRM = '지금 내용을 백업 파일 내용으로 바꿀까요? 지금 내용은 사라집니다.';
const hiddenConfirm = (count) =>
  `숨겨질 재료가 ${count}개 있습니다. 지워지지는 않으며, 설정을 다시 늘리면 다시 보입니다. 바꿀까요?`;

export function initApp({ window, document, storage, now }) {
  const $ = (id) => document.getElementById(id);
  const calendar = $('calendar');
  const dialog = $('item-dialog');
  const today = todayKey(now);
  let state = loadState(storage);
  let year = now.getFullYear();
  let month = now.getMonth() + 1;

  const persist = () => {
    try {
      saveState(storage, state);
    } catch {
      window.alert(SAVE_FAILED);
    }
  };

  const handlers = {
    // 쓰는 동안 바로 저장하고, 화면은 다시 그리지 않는다(펜슬 입력이 끊기지 않도록).
    onInput(date, meal, slot, text) {
      const name = text.trim();
      const previous = getItem(state, date, meal, slot);
      const item = name === '' ? null : { amount: null, unit: 'g', ...previous, name };
      state = setItem(state, date, meal, slot, item);
      persist();
    },
    onCommit(date, meal, slot) {
      replaceSlot(calendar, date, meal, slot, getItem(state, date, meal, slot));
    },
    onOpenItem(date, meal, slot) {
      const item = getItem(state, date, meal, slot);
      if (!item) return;
      openItemPopup(dialog, { title: popupTitle(date, meal, item.name), item }, {
        onSave(next) {
          state = setItem(state, date, meal, slot, next);
          persist();
          replaceSlot(calendar, date, meal, slot, next);
        },
        onDelete() {
          state = setItem(state, date, meal, slot, null);
          persist();
          replaceSlot(calendar, date, meal, slot, null);
        },
      });
    },
  };

  function render() {
    const settings = getMonthSettings(state, monthKey(year, month));
    $('month-title').textContent = `${year}년 ${month}월`;
    setPressed($('meals-seg'), settings.meals);
    setPressed($('slots-seg'), settings.slots);

    const weeks = buildMonthGrid(year, month).length;
    const bottomInset = parseFloat(window.getComputedStyle(document.body).paddingBottom) || 0;
    const available = window.innerHeight - calendar.getBoundingClientRect().top - bottomInset - 2;
    const layout = computeLayout({ available, weeks, slots: settings.slots });
    renderCalendar(calendar, { year, month, settings, state, todayKey: today, layout }, handlers);

    if (layout.scroll) {
      // 넘겨 보기일 때 이번 달을 열면 오늘이 있는 주부터 보여 준다.
      calendar.style.height = `${available}px`;
      const todayCell = calendar.querySelector('.day.today');
      calendar.scrollTop = todayCell ? todayCell.parentElement.offsetTop : 0;
    } else {
      calendar.style.height = '';
      calendar.scrollTop = 0;
    }
  }

  function changeSetting(key, value) {
    const shown = monthKey(year, month);
    const current = getMonthSettings(state, shown);
    if (current[key] === value) return;
    const hidden = countHidden(state, shown, { ...current, [key]: value });
    if (hidden > 0 && !window.confirm(hiddenConfirm(hidden))) return;
    state = setMonthSettings(state, shown, { [key]: value });
    persist();
    render();
  }

  const onSegment = (key) => (event) => {
    const button = event.target.closest('button[data-value]');
    if (button) changeSetting(key, Number(button.dataset.value));
  };
  $('meals-seg').addEventListener('click', onSegment('meals'));
  $('slots-seg').addEventListener('click', onSegment('slots'));

  const move = (delta) => () => {
    ({ year, month } = addMonths(year, month, delta));
    render();
  };
  $('prev-month').addEventListener('click', move(-1));
  $('next-month').addEventListener('click', move(1));

  $('backup-save').addEventListener('click', () => {
    exportBackup(state, { navigator: window.navigator, document, URL: window.URL, now: new Date() })
      .catch(() => window.alert(EXPORT_FAILED));
  });
  $('backup-load').addEventListener('click', () => $('backup-file').click());
  $('backup-file').addEventListener('change', async (event) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const next = parseBackup(await readFileText(file));
      if (window.confirm(REPLACE_CONFIRM)) {
        state = next;
        persist();
        render();
      }
    } catch (error) {
      window.alert(error.message);
    } finally {
      input.value = '';
    }
  });

  // 화면 크기가 바뀌면 다시 배치한다. 칸에 쓰는 중이면 다 쓰고 칸을 벗어날 때까지 미룬다.
  let scheduled = false;
  let deferred = false;
  const relayout = () => {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(() => {
      scheduled = false;
      if (calendar.contains(document.activeElement)) {
        deferred = true;
        return;
      }
      render();
    });
  };
  calendar.addEventListener('focusout', () => {
    if (!deferred) return;
    deferred = false;
    relayout();
  });
  window.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', relayout);

  render();
  return { getState: () => state };
}

function setPressed(group, value) {
  for (const button of group.querySelectorAll('button[data-value]')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.value) === value));
  }
}
