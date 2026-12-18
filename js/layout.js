// 한 줄(재료 칸) 높이와 스크롤 여부를 정한다.
// 최소 높이 이상으로 한 달이 들어가면 한 화면에 맞추고, 아니면 최소 높이로 고정해 스크롤한다.

export const MIN_LINE_PX = 16; // 아이패드 미니에서 약 2.5mm
export const MAX_LINE_PX = 30;
// 주 한 줄에서 재료 칸이 아닌 높이: 위아래 여백 3+3, 날짜 15, 끼니 머리글 12, 아래 테두리 1.
// css/app.css의 .day, .date-num, .meal-head 값과 일치해야 한다.
export const OVERHEAD_PX = 34;

export function computeLayout({ available, weeks, slots, overhead = OVERHEAD_PX }) {
  const fit = (available / weeks - overhead) / slots;
  let lineHeight;
  let scroll;
  if (Number.isFinite(fit) && fit >= MIN_LINE_PX) {
    lineHeight = Math.min(Math.floor(fit * 10) / 10, MAX_LINE_PX);
    scroll = false;
  } else {
    lineHeight = MIN_LINE_PX;
    scroll = true;
  }
  const fontSize = Math.min(16, Math.max(12, Math.round(lineHeight * 0.7)));
  return { lineHeight, fontSize, scroll };
}
