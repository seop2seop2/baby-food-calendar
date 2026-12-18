import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launchBrowser, openApp, PORTRAIT, LANDSCAPE, SHOTS } from './helpers.mjs';
import { OVERHEAD_PX } from '../../js/layout.js';

let server;
let browser;

before(async () => {
  server = await startServer();
  browser = await launchBrowser();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

const stateWith = (settings, days = {}) => ({ version: 1, months: { '2027-01': settings }, days });

async function withApp(viewport, state, shot, measure) {
  const { page, context } = await openApp(browser, server.url, { viewport, state });
  try {
    await page.screenshot({ path: `${SHOTS}${shot}` });
    return await page.evaluate(measure);
  } finally {
    await context.close();
  }
}

function calendarMetrics() {
  const calendar = document.getElementById('calendar');
  const weeks = calendar.querySelectorAll('.week');
  return {
    scroll: calendar.classList.contains('scroll'),
    line: calendar.querySelector('.slot-input').getBoundingClientRect().height,
    lastBottom: weeks[weeks.length - 1].getBoundingClientRect().bottom,
    innerHeight: window.innerHeight,
    documentHeight: document.scrollingElement.scrollHeight,
    scrollHeight: calendar.scrollHeight,
    clientHeight: calendar.clientHeight,
  };
}

test('portrait, 2 meals × 7 slots: the whole month fits without scrolling', async () => {
  const m = await withApp(PORTRAIT, stateWith({ meals: 2, slots: 7 }), 'portrait-2x7.png', calendarMetrics);
  assert.equal(m.scroll, false);
  assert.ok(m.line >= 16, `line height ${m.line}`);
  assert.ok(m.lastBottom <= m.innerHeight, `last week ends at ${m.lastBottom}, screen is ${m.innerHeight}`);
  assert.ok(m.documentHeight <= m.innerHeight, `page is ${m.documentHeight} tall, screen is ${m.innerHeight}`);
});

test('landscape, 3 meals × 7 slots: 16px lines inside a scrolling calendar', async () => {
  const m = await withApp(LANDSCAPE, stateWith({ meals: 3, slots: 7 }), 'landscape-3x7.png', calendarMetrics);
  assert.equal(m.scroll, true);
  assert.ok(Math.abs(m.line - 16) <= 0.5, `line height ${m.line}`);
  assert.ok(m.scrollHeight > m.clientHeight, 'the calendar itself scrolls');
  assert.ok(m.documentHeight <= m.innerHeight, `page is ${m.documentHeight} tall, screen is ${m.innerHeight}`);
});

test('landscape scroll mode starts at the week containing today', async () => {
  const v = await withApp(LANDSCAPE, stateWith({ meals: 3, slots: 7 }), 'landscape-today.png', () => {
    const calendar = document.getElementById('calendar');
    const week = calendar.querySelector('.day.today').parentElement.getBoundingClientRect();
    const box = calendar.getBoundingClientRect();
    return { scrollTop: calendar.scrollTop, weekTop: week.top, weekBottom: week.bottom, boxTop: box.top, boxBottom: box.bottom };
  });
  assert.ok(v.scrollTop > 0, 'scrolled away from the first week');
  assert.ok(v.weekTop >= v.boxTop - 1 && v.weekBottom <= v.boxBottom + 1, JSON.stringify(v));
});

test('a day cell is OVERHEAD_PX plus its slots tall', async () => {
  const h = await withApp(PORTRAIT, stateWith({ meals: 2, slots: 5 }), 'portrait-2x5.png', () => ({
    cell: document.querySelector('.day[data-date="2027-01-07"]').getBoundingClientRect().height,
    line: document.querySelector('.slot-input').getBoundingClientRect().height,
  }));
  assert.ok(Math.abs(h.cell - (OVERHEAD_PX + 5 * h.line)) <= 1, JSON.stringify(h));
});

test('three-syllable names fit in a slot (portrait 2 meals, landscape 3 meals)', async () => {
  const days = { '2027-01-27': { '1-1': { name: '애호박', amount: null, unit: 'g' } } };
  const cases = [
    [PORTRAIT, { meals: 2, slots: 5 }, 'portrait-name.png'],
    [LANDSCAPE, { meals: 3, slots: 7 }, 'landscape-name.png'],
  ];
  for (const [viewport, settings, shot] of cases) {
    const e = await withApp(viewport, stateWith(settings, days), shot, () => {
      const item = document.querySelector('.slot-item');
      return { scrollWidth: item.scrollWidth, clientWidth: item.clientWidth, font: getComputedStyle(item).fontSize };
    });
    assert.ok(e.scrollWidth <= e.clientWidth, `${shot}: ${JSON.stringify(e)}`);
  }
});

test('long names are cut with an ellipsis, not wrapped', async () => {
  const days = { '2027-01-07': { '1-1': { name: '소고기안심다짐육', amount: null, unit: 'g' } } };
  const e = await withApp(LANDSCAPE, stateWith({ meals: 3, slots: 7 }, days), 'landscape-long-name.png', () => {
    const item = document.querySelector('.slot-item');
    return {
      height: item.getBoundingClientRect().height,
      line: document.querySelector('.slot-input').getBoundingClientRect().height,
      scrollWidth: item.scrollWidth,
      clientWidth: item.clientWidth,
    };
  });
  assert.ok(Math.abs(e.height - e.line) <= 0.5, JSON.stringify(e));
  assert.ok(e.scrollWidth > e.clientWidth, JSON.stringify(e));
});
