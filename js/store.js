// 상태 모델, 월별 설정 규칙, 저장. 모든 함수는 입력 상태를 바꾸지 않고 새 객체를 돌려준다.
//
// State = { version: 1,
//           months: { 'YYYY-MM': { meals, slots } },
//           days:   { 'YYYY-MM-DD': { '<끼니>-<칸>': { name, amount, unit } } } }

export const STORAGE_KEY = 'ifood.v1';
export const DEFAULT_SETTINGS = Object.freeze({ meals: 2, slots: 5 });

const MEAL_CHOICES = [2, 3];
const SLOT_CHOICES = [5, 6, 7];

export function createEmptyState() {
  return { version: 1, months: {}, days: {} };
}

// 자기 설정이 없는 달은 가장 가까운 이전 달의 설정을, 그것도 없으면 기본값을 따른다.
export function getMonthSettings(state, monthKey) {
  let source = state.months[monthKey];
  if (!source) {
    let nearest = null;
    for (const key of Object.keys(state.months)) {
      if (key < monthKey && (nearest === null || key > nearest)) nearest = key;
    }
    source = nearest === null ? DEFAULT_SETTINGS : state.months[nearest];
  }
  return { meals: source.meals, slots: source.slots };
}

export function setMonthSettings(state, monthKey, patch) {
  const next = { ...getMonthSettings(state, monthKey), ...patch };
  if (!MEAL_CHOICES.includes(next.meals) || !SLOT_CHOICES.includes(next.slots)) {
    throw new RangeError(`invalid month settings: meals=${next.meals}, slots=${next.slots}`);
  }
  return {
    ...state,
    months: { ...state.months, [monthKey]: { meals: next.meals, slots: next.slots } },
  };
}

const slotKey = (meal, slot) => `${meal}-${slot}`;

export function getItem(state, dateKey, meal, slot) {
  return state.days[dateKey]?.[slotKey(meal, slot)] ?? null;
}

// 재료를 넣을 때 그 달의 설정이 아직 없으면, 지금 적용되는 설정을 그 달 설정으로 고정한다.
export function setItem(state, dateKey, meal, slot, item) {
  const key = slotKey(meal, slot);
  const day = { ...(state.days[dateKey] ?? {}) };
  let months = state.months;
  if (item) {
    day[key] = { name: item.name, amount: item.amount, unit: item.unit };
    const month = dateKey.slice(0, 7);
    if (!(month in months)) months = { ...months, [month]: getMonthSettings(state, month) };
  } else {
    delete day[key];
  }
  const days = { ...state.days };
  if (Object.keys(day).length > 0) days[dateKey] = day;
  else delete days[dateKey];
  return { ...state, months, days };
}

// 그 달에서 settings 밖(끼니 번호 > meals 또는 칸 번호 > slots)에 있는 재료의 수.
export function countHidden(state, monthKey, settings) {
  let count = 0;
  for (const [dateKey, day] of Object.entries(state.days)) {
    if (!dateKey.startsWith(`${monthKey}-`)) continue;
    for (const key of Object.keys(day)) {
      const [meal, slot] = key.split('-').map(Number);
      if (meal > settings.meals || slot > settings.slots) count++;
    }
  }
  return count;
}

// 저장값이 깨져 있으면 지우지 않고 별도 키로 옮겨 둔 뒤 빈 상태로 시작한다.
export function loadState(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return createEmptyState();
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.version === 1 && isObject(parsed.months) && isObject(parsed.days)) {
      return parsed;
    }
  } catch {
    // 아래에서 깨진 값으로 처리한다.
  }
  storage.setItem(`${STORAGE_KEY}.corrupt-${Date.now()}`, raw);
  storage.removeItem(STORAGE_KEY);
  return createEmptyState();
}

export function saveState(storage, state) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
