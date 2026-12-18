// 백업 파일 만들기·검증·내보내기. 백업은 상태 전체를 담은 JSON 파일 하나이다.

import { todayKey } from './dates.js';

const INVALID_BACKUP = '백업 파일이 아니거나 손상되었습니다';

export function backupFilename(now) {
  return `이유식달력_백업_${todayKey(now)}.json`;
}

export function serializeBackup(state) {
  return JSON.stringify(state);
}

// 형식이 하나라도 어긋나면 예외를 던진다. 호출한 쪽은 현재 데이터를 그대로 둔다.
export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(INVALID_BACKUP);
  }
  if (!isValidState(data)) throw new Error(INVALID_BACKUP);
  return data;
}

// 공유 시트(아이패드에서는 '파일에 저장' 등)를 먼저 쓰고, 안 되면 내려받기 링크로 저장한다.
// 공유는 누른 순간의 사용자 동작이 있어야 하므로 그 앞에서 await하지 않는다.
export async function exportBackup(state, { navigator, document, URL, now }) {
  const filename = backupFilename(now);
  const file = new File([serializeBackup(state)], filename, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error?.name === 'AbortError') return; // 사용자가 공유 시트를 닫았다.
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFileText(file) {
  return file.text();
}

function isValidState(data) {
  if (!isPlainObject(data) || data.version !== 1) return false;
  if (!isPlainObject(data.months) || !isPlainObject(data.days)) return false;
  for (const [key, settings] of Object.entries(data.months)) {
    if (!/^\d{4}-\d{2}$/.test(key) || !isPlainObject(settings)) return false;
    if (![2, 3].includes(settings.meals) || ![5, 6, 7].includes(settings.slots)) return false;
  }
  for (const [key, day] of Object.entries(data.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !isPlainObject(day)) return false;
    for (const [slotKey, item] of Object.entries(day)) {
      if (!/^[1-3]-[1-7]$/.test(slotKey) || !isValidItem(item)) return false;
    }
  }
  return true;
}

function isValidItem(item) {
  return isPlainObject(item)
    && typeof item.name === 'string' && item.name.trim() !== ''
    && (item.amount === null || (typeof item.amount === 'number' && Number.isFinite(item.amount)))
    && (item.unit === 'g' || item.unit === 'ml');
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
