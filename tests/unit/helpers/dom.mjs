import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

export function makeDocument() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
  return { window: dom.window, document: dom.window.document };
}

// 저장소의 index.html을 읽는다. 스크립트는 실행하지 않는다.
export function loadIndex() {
  const html = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html, { pretendToBeVisual: true });
  return { window: dom.window, document: dom.window.document };
}
