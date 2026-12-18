import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

// npm 스크립트로 실행하므로 작업 디렉터리는 저장소 루트이다.

test('manifest describes a standalone app', () => {
  const m = JSON.parse(readFileSync('manifest.webmanifest', 'utf8'));
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  assert.deepEqual(m.icons.map((i) => i.sizes), ['192x192', '512x512']);
});

test('icons have the declared pixel sizes', () => {
  for (const [file, size] of [['icons/icon-180.png', 180], ['icons/icon-192.png', 192], ['icons/icon-512.png', 512]]) {
    const bytes = readFileSync(file);
    assert.equal(bytes.readUInt32BE(16), size, `${file} width`);
    assert.equal(bytes.readUInt32BE(20), size, `${file} height`);
  }
});

test('every file the service worker caches exists', () => {
  const list = JSON.parse(readFileSync('sw.js', 'utf8').match(/const ASSETS = (\[[\s\S]*?\]);/)[1]);
  for (const asset of list.filter((a) => a !== './')) assert.ok(existsSync(asset), asset);
});
