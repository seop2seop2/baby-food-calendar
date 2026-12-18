// 화면 조립: 상단 막대, 달력, 용량 창, 백업을 상태와 연결한다.

import { addMonths, buildMonthGrid, monthKey, todayKey } from './dates.js';
import {
  loadState, saveState, getMonthSettings, setMonthSettings, getItem, setItem, countHidden,
} from './store.js';
import { computeLayout } from './layout.js';
import { renderCalendar, replaceSlot, applyLayout } from './calendar.js';
import { openItemPopup, popupTitle } from './popup.js';
import { exportBackup, parseBackup, readFileText } from './backup.js';

const SAVE_FAILED = '저장하지 못했습니다. 백업 저장을 눌러 내용을 보관해 주세요.';
const EXPORT_FAILED = '백업 파일을 만들지 못했습니다.';
const REPLACE_CONFIRM = '지금 내용을 백업 파일 내용으로 바꿀까요? 지금 내용은 사라집니다.';
const hiddenConfirm = (count) =>
  `숨겨질 재료가 ${count}개 있습니다. 지워지지는 않으며, 설정을 다시 늘리면 다시 보입니다. 바꿀까요?`;

// clock은 지금 시각을 돌려주는 함수이다. 앱을 다시 열 때 오늘 날짜를 다시 확인하는 데 쓴다.
export function initApp({ window, document, storage, clock = () => new Date() }) {
  const $ = (id) => document.getElementById(id);
  const calendar = $('calendar');
  const dialog = $('item-dialog');
  const start = clock();
  let state = loadState(storage);
  let today = todayKey(start);
  let year = start.getFullYear();
  let month = start.getMonth() + 1;

  // 사파리 탭에서 쓰면 홈 화면 앱과 저장 공간이 달라 내용이 따로 놀고, 오래 안 열면 지워질 수 있다.
  if (window.navigator.standalone === false) $('install-hint').hidden = false;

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
    // 빈칸으로 남은 칸은 요소를 그대로 둔다(손글씨 입력이 그 요소를 대상으로 삼기 때문).
    onCommit(date, meal, slot) {
      const item = getItem(state, date, meal, slot);
      if (item) replaceSlot(calendar, date, meal, slot, item);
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

  function measure(settings) {
    const weeks = buildMonthGrid(year, month).length;
    const bottomInset = parseFloat(window.getComputedStyle(document.body).paddingBottom) || 0;
    // 두 손가락 확대 중에는 innerHeight(보이는 영역)가 줄어든다. 칸 높이는 페이지 높이를 기준으로 정한다.
    const pageHeight = document.documentElement.clientHeight || window.innerHeight;
    const available = pageHeight - calendar.getBoundingClientRect().top - bottomInset - 2;
    return { available, layout: computeLayout({ available, weeks, slots: settings.slots }) };
  }

  // 달·설정·데이터가 바뀌었을 때: 달력을 새로 그린다.
  function render() {
    const settings = getMonthSettings(state, monthKey(year, month));
    $('month-title').textContent = `${year}년 ${month}월`;
    setPressed($('meals-seg'), settings.meals);
    setPressed($('slots-seg'), settings.slots);

    const { available, layout } = measure(settings);
    renderCalendar(calendar, { year, month, settings, state, todayKey: today, layout }, handlers);
    calendar.style.height = layout.scroll ? `${available}px` : '';
    // 넘겨 보기일 때 이번 달을 열면 오늘이 있는 주부터 보여 준다.
    const todayCell = layout.scroll ? calendar.querySelector('.day.today') : null;
    calendar.scrollTop = todayCell ? todayCell.parentElement.offsetTop : 0;
  }

  // 화면 크기만 바뀌었을 때: 칸을 새로 만들지 않고 높이만 맞춘다(쓰고 있는 칸과 스크롤 위치 유지).
  function relayout() {
    const { available, layout } = measure(getMonthSettings(state, monthKey(year, month)));
    applyLayout(calendar, layout);
    calendar.style.height = layout.scroll ? `${available}px` : '';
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
    exportBackup(state, { navigator: window.navigator, document, URL: window.URL, now: clock() })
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

  let scheduled = false;
  const scheduleRelayout = () => {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(() => {
      scheduled = false;
      relayout();
    });
  };
  window.addEventListener('resize', scheduleRelayout);
  window.addEventListener('orientationchange', scheduleRelayout);

  // 홈 화면 앱은 다시 열 때 새로 불러오지 않을 수 있으므로, 돌아올 때 오늘 날짜를 다시 확인한다.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const now = clock();
    const next = todayKey(now);
    if (next === today) return;
    const viewingToday = monthKey(year, month) === today.slice(0, 7);
    today = next;
    if (viewingToday) {
      year = now.getFullYear();
      month = now.getMonth() + 1;
    }
    if (calendar.contains(document.activeElement)) document.activeElement.blur();
    render();
  });

  render();
  return { getState: () => state };
}

function setPressed(group, value) {
  for (const button of group.querySelectorAll('button[data-value]')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.value) === value));
  }
}
