import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backupFilename, serializeBackup, parseBackup, exportBackup } from '../../js/backup.js';
import { createEmptyState, setItem } from '../../js/store.js';
import { makeDocument } from './helpers/dom.mjs';

const NOW = new Date(2026, 11, 14);
const FILENAME = '이유식달력_백업_2026-12-14.json';
const noDownloadURL = {
  createObjectURL() { throw new Error('a download was not expected'); },
  revokeObjectURL() {},
};

// jsdom 문서에서 a.click()을 가로채 내려받기 시도를 기록한다.
function downloadRecorder() {
  const { window, document } = makeDocument();
  const clicks = [];
  window.HTMLAnchorElement.prototype.click = function click() {
    clicks.push({ download: this.download, href: this.href });
  };
  const URL = { createObjectURL: () => 'blob:backup', revokeObjectURL() {} };
  return { document, URL, clicks };
}

test('filename uses the local date', () => {
  assert.equal(backupFilename(NOW), FILENAME);
});

test('round trip', () => {
  const s = setItem(createEmptyState(), '2027-01-07', 1, 1, { name: '쌀', amount: 15, unit: 'g' });
  assert.deepEqual(parseBackup(serializeBackup(s)), s);
});

test('broken or foreign files are rejected (Review Focus 3)', () => {
  const bad = [
    '{',
    '[]',
    '{"version":2,"months":{},"days":{}}',
    JSON.stringify({ version: 1, months: { '2027-01': { meals: 4, slots: 5 } }, days: {} }),
    JSON.stringify({ version: 1, months: {}, days: { '2027-01-07': { '1-1': { name: 3, amount: null, unit: 'g' } } } }),
  ];
  for (const text of bad) {
    assert.throws(() => parseBackup(text), { message: '백업 파일이 아니거나 손상되었습니다' }, text);
  }
});

test('exportBackup opens the share sheet when files can be shared', async () => {
  let shared;
  const navigator = {
    canShare: ({ files }) => files.length === 1,
    share: async (data) => { shared = data; },
  };
  const { document } = makeDocument();
  await exportBackup(createEmptyState(), { navigator, document, URL: noDownloadURL, now: NOW });
  assert.equal(shared.files[0].name, FILENAME);
  assert.equal(await shared.files[0].text(), JSON.stringify(createEmptyState()));
});

test('exportBackup falls back to a download link', async () => {
  const { document, URL, clicks } = downloadRecorder();
  await exportBackup(createEmptyState(), { navigator: {}, document, URL, now: NOW });
  assert.deepEqual(clicks, [{ download: FILENAME, href: 'blob:backup' }]);
});

test('a cancelled share is not an error and downloads nothing', async () => {
  const navigator = {
    canShare: () => true,
    share: async () => { throw new DOMException('cancelled', 'AbortError'); },
  };
  const { document } = makeDocument();
  await assert.doesNotReject(exportBackup(createEmptyState(), { navigator, document, URL: noDownloadURL, now: NOW }));
});

test('a refused share falls back to a download link', async () => {
  const navigator = {
    canShare: () => true,
    share: async () => { throw new DOMException('blocked', 'NotAllowedError'); },
  };
  const { document, URL, clicks } = downloadRecorder();
  await exportBackup(createEmptyState(), { navigator, document, URL, now: NOW });
  assert.deepEqual(clicks, [{ download: FILENAME, href: 'blob:backup' }]);
});
