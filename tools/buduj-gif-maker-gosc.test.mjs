import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGuestHtml } from './buduj-gif-maker-gosc.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const guestPath = path.join(root, 'public/narzedzia/gif-maker/guest.html');

test('guest generator emits a self-contained ES-module app', () => {
  const html = buildGuestHtml(root);
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1, 'guest must contain exactly one inline script');
  assert.match(scripts[0][1], /\btype=["']module["']/i, 'top-level await requires a module script');
  assert.doesNotMatch(scripts[0][2], /^\s*import\s/m, 'all source imports must be bundled');
  assert.doesNotMatch(scripts[0][2], /^\s*export\s/m, 'all source exports must be bundled');
  assert.doesNotMatch(scripts[0][2], /new Worker\s*\(/, 'guest CSP intentionally forbids workers');
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.doesNotMatch(html, /<link[^>]+stylesheet/i);
  assert.match(html, /worker-src 'none'/);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /type\s*:\s*["']export_file["']/);
  assert.match(html, /GIF89a/);
  assert.match(html, /hostExportAcknowledged/);
  assert.match(html, /mimeAndExtensionAgnostic/);
});

test('checked-in guest artifact is exactly reproducible from current F1 sources', () => {
  const generated = buildGuestHtml(root);
  const checkedIn = readFileSync(guestPath, 'utf8').replace(/\r\n/g, '\n'); // klon na Windows ma CRLF
  assert.equal(checkedIn, generated, 'run node tools/buduj-gif-maker-gosc.mjs and commit the regenerated guest.html');
});
