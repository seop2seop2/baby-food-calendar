// 날짜와 달력 격자를 다루는 순수 함수. 월은 1~12로 다룬다.

const pad = (n) => String(n).padStart(2, '0');

export function monthKey(year, month) {
  return `${year}-${pad(month)}`;
}

export function dateKey(year, month, day) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function parseMonthKey(key) {
  const [year, month] = key.split('-').map(Number);
  return { year, month };
}

export function addMonths(year, month, delta) {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

// 일요일 시작의 주 배열. 각 칸은 dateKey 또는 null(그 달이 아닌 칸).
export function buildMonthGrid(year, month) {
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const weeks = [];
  let week = new Array(firstWeekday).fill(null);
  for (let day = 1; day <= daysInMonth; day++) {
    week.push(dateKey(year, month, day));
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }
  return weeks;
}

export function todayKey(now) {
  return dateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
