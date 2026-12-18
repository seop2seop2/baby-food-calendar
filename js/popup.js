// 재료를 눌렀을 때 여는 용량 창과, 손글씨로 쓴 용량을 해석하는 함수.

const AMOUNT_ERROR = '숫자로 적어 주세요';
const AMOUNT_PATTERN = /^(\d+(?:\.\d+)?)\s*(g|ml)?$/i;

// '15', '2.5', '5g', '10 mL'처럼 쓴 용량을 숫자와 단위로 나눈다.
export function parseAmount(text) {
  const trimmed = String(text ?? '').trim();
  if (trimmed === '') return { value: null, unit: null, error: null };
  const match = AMOUNT_PATTERN.exec(trimmed);
  if (!match) return { value: null, unit: null, error: AMOUNT_ERROR };
  return { value: Number(match[1]), unit: match[2] ? match[2].toLowerCase() : null, error: null };
}

export function popupTitle(dateKey, meal, name) {
  const month = Number(dateKey.slice(5, 7));
  const day = Number(dateKey.slice(8, 10));
  return `${month}월 ${day}일 · ${meal}번째 끼 · ${name}`;
}

export function openItemPopup(dialog, { title, item }, { onSave, onDelete }) {
  const doc = dialog.ownerDocument;
  const $ = (id) => doc.getElementById(id);
  const nameInput = $('item-name');
  const amountInput = $('item-amount');
  const unitSelect = $('item-unit');
  const error = $('item-error');

  $('item-title').textContent = title;
  nameInput.value = item.name;
  amountInput.value = item.amount === null || item.amount === undefined ? '' : String(item.amount);
  unitSelect.value = item.unit === 'ml' ? 'ml' : 'g';
  error.textContent = '';

  const close = () => {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  };

  // 닫기·Esc·바깥 누르기는 모두 같은 마무리를 거친다.
  const finish = () => {
    const name = nameInput.value.trim();
    if (name === '') {
      close();
      onDelete();
      return;
    }
    const amount = parseAmount(amountInput.value);
    if (amount.error) {
      error.textContent = amount.error;
      return;
    }
    close();
    onSave({ name, amount: amount.value, unit: amount.unit ?? unitSelect.value });
  };

  // 속성 대입으로 걸어 두어, 창을 다시 열어도 처리기가 쌓이지 않는다.
  $('item-close').onclick = finish;
  $('item-delete').onclick = () => {
    close();
    onDelete();
  };
  dialog.oncancel = (event) => {
    event.preventDefault();
    finish();
  };
  dialog.onclick = (event) => {
    if (event.target === dialog) finish();
  };

  if (!dialog.hasAttribute('open')) {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }
}
