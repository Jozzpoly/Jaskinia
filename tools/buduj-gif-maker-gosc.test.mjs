import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGuestHtml } from './buduj-gif-maker-gosc.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const guestPath = path.join(root, 'public/narzedzia/gif-maker/guest.html');

test('guest generator emits a self-contained single-file app', () => {
  const html = buildGuestHtml(root);
  assert.doesNotMatch(html, /^\s*import\s/m);
  assert.doesNotMatch(html, /new Worker\s*\(/);
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.doesNotMatch(html, /<link[^>]+stylesheet/i);
  assert.match(html, /worker-src 'none'/);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /type: 'export_file'/);
  assert.match(html, /GIF89a/);
  assert.match(html, /hostExportAcknowledged/);
});

test('checked-in guest artifact preserves its required host protocol and isolation', () => {
  const html = readFileSync(guestPath, 'utf8');
  assert.match(html, /sandbox is supplied by the Miejsce response/i);
  assert.match(html, /worker-src 'none'/);
  assert.match(html, /type: 'export_file'/);
  assert.match(html, /hostExportAcknowledged/);
});
