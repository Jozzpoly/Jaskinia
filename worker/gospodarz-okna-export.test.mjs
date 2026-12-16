import test from 'node:test';
import assert from 'node:assert/strict';
import { utworzGospodarzaOkna } from '../public/gospodarz-okna.mjs';

function makeHost({
  naEksportPliku = async () => ({ ok: true }),
  limitEksportu = 64 * 1024 * 1024,
} = {}) {
  const przyjete = [];
  const host = utworzGospodarzaOkna({
    pokolenie: 2,
    umie: ['look', 'export_file'],
    wolnoSiedlisko: false,
    czytania: [],
    czytajSciezke: async () => ({ ok: true, rzeczy: [] }),
    zapiszRuch: async () => ({ ok: false }),
    naEksportPliku: async (okno, plik) => {
      przyjete.push({ okno, plik });
      return naEksportPliku(okno, plik);
    },
    limitEksportu,
  });
  const okno = {
    id: 'gif-maker-window',
    ramka: { contentWindow: { postMessage() {} } },
    url: 'https://jaskinia.test/gosc/' + 'a'.repeat(64),
    gosc: { id: 'a'.repeat(26), nazwa: 'GIF Maker', umowa: 'okno/2' },
  };
  return { host, okno, przyjete };
}

async function send(host, okno, message) {
  const replies = [];
  await host.obsluzWiadomosc(
    okno,
    { jaskinia: 1, type: 'export_file', id: 7, ...message },
    reply => replies.push(reply),
  );
  return replies.at(-1) || null;
}

test('announces export_file only as a host capability for a guest window', () => {
  const { host, okno } = makeHost();
  const hi = host.powitaj(okno);
  assert.deepEqual(hi.umie, ['look', 'export_file']);
  assert.ok(hi.umowy.includes('okno/2'));
});

test('accepts a local GIF Blob and normalizes its filename before the callback', async () => {
  const { host, okno, przyjete } = makeHost();
  const blob = new Blob(['GIF89a;'], { type: 'image/gif' });
  const reply = await send(host, okno, { nazwa: '../renders\\animacja.gif', blob });

  assert.equal(reply?.type, 'result');
  assert.equal(reply?.id, 7);
  assert.equal(reply?.ok, true);
  assert.deepEqual(reply?.data, {
    nazwa: 'animacja.gif',
    typ: 'image/gif',
    rozmiar: blob.size,
  });
  assert.equal(przyjete.length, 1);
  assert.equal(przyjete[0].plik.blob, blob);
  assert.equal(przyjete[0].plik.nazwa, 'animacja.gif');
});

test('rejects file export from a window that is not a registered guest', async () => {
  const { host, okno, przyjete } = makeHost();
  const reply = await send(host, { ...okno, gosc: null }, {
    nazwa: 'animacja.gif',
    blob: new Blob(['GIF89a'], { type: 'image/gif' }),
  });
  assert.equal(reply?.ok, false);
  assert.match(reply?.error || '', /uprawnienia/);
  assert.equal(przyjete.length, 0);
});

test('rejects empty blobs and files above the configured limit', async () => {
  const { host, okno, przyjete } = makeHost({ limitEksportu: 4 });
  const empty = await send(host, okno, {
    nazwa: 'empty.gif',
    blob: new Blob([], { type: 'image/gif' }),
  });
  const large = await send(host, okno, {
    nazwa: 'large.gif',
    blob: new Blob(['12345'], { type: 'image/gif' }),
  });
  assert.equal(empty?.ok, false);
  assert.match(empty?.error || '', /pusty/);
  assert.equal(large?.ok, false);
  assert.match(large?.error || '', /limit gospodarza/);
  assert.equal(przyjete.length, 0);
});

test('rejects active extensions and active MIME types before accepting a Blob', async () => {
  const { host, okno, przyjete } = makeHost();
  const ext = await send(host, okno, {
    nazwa: 'payload.html',
    blob: new Blob(['not executable'], { type: 'image/gif' }),
  });
  const mime = await send(host, okno, {
    nazwa: 'page.gif',
    blob: new Blob(['not executable'], { type: 'text/html' }),
  });
  const svg = await send(host, okno, {
    nazwa: 'drawing.svg',
    blob: new Blob(['<svg/>'], { type: 'image/svg+xml' }),
  });
  assert.equal(ext?.ok, false);
  assert.match(ext?.error || '', /nazwa pliku/);
  assert.equal(mime?.ok, false);
  assert.match(mime?.error || '', /aktywną treść/);
  assert.equal(svg?.ok, false);
  assert.equal(przyjete.length, 0);
});

test('ucina typ po średniku i odrzuca ogromne nazwy, zanim zaczną zajmować stronę', async () => {
  const { host, okno, przyjete } = makeHost();
  for (const typ of ['text/html ;charset=utf-8', 'text/html ; x', ' TEXT/HTML']) {
    const w = await send(host, okno, { nazwa: 'raport', blob: new Blob(['<b>x</b>'], { type: typ }) });
    assert.equal(w.ok, false, typ);
  }
  const t0 = Date.now();
  const dluga = await send(host, okno, { nazwa: 'a'.repeat(60_000_000), blob: new Blob(['x'], { type: 'image/gif' }) });
  assert.equal(dluga.ok, false);
  assert.match(dluga.error, /za długa/);
  assert.ok(Date.now() - t0 < 1000, 'nazwa 60 MB nie zatrzymuje strony');
  assert.equal(przyjete.length, 0);
});

test('rejects malformed, missing, or empty filenames', async () => {
  const { host, okno, przyjete } = makeHost();
  const blob = new Blob(['GIF89a'], { type: 'image/gif' });
  const empty = await send(host, okno, { nazwa: '   ', blob });
  const missing = await send(host, okno, { blob });
  const device = await send(host, okno, { nazwa: 'CON.gif', blob });
  assert.equal(empty?.ok, false);
  assert.equal(missing?.ok, false);
  assert.equal(device?.ok, false);
  assert.equal(przyjete.length, 0);
});

test('returns a clear refusal when the owning Jaskinia face cannot accept the file', async () => {
  const { host, okno, przyjete } = makeHost({
    naEksportPliku: async () => ({ ok: false, error: 'najpierw pobierz poprzedni plik' }),
  });
  const reply = await send(host, okno, {
    nazwa: 'animacja.gif',
    blob: new Blob(['GIF89a'], { type: 'image/gif' }),
  });
  assert.equal(reply?.ok, false);
  assert.match(reply?.error || '', /poprzedni plik/);
  assert.equal(przyjete.length, 1);
});

test('turns an exception in the owning face into a protocol refusal', async () => {
  const { host, okno } = makeHost({
    naEksportPliku: async () => { throw new Error('host offline'); },
  });
  const reply = await send(host, okno, {
    nazwa: 'animacja.gif',
    blob: new Blob(['GIF89a'], { type: 'image/gif' }),
  });
  assert.equal(reply?.ok, false);
  assert.match(reply?.error || '', /host offline/);
});

test('ignores malformed messages and export requests without a request id', async () => {
  const { host, okno, przyjete } = makeHost();
  const missingIdReplies = [];
  await host.obsluzWiadomosc(
    okno,
    { jaskinia: 1, type: 'export_file', nazwa: 'animacja.gif', blob: new Blob(['GIF89a'], { type: 'image/gif' }) },
    reply => missingIdReplies.push(reply),
  );
  const invalid = await host.obsluzWiadomosc(okno, { jaskinia: 1, type: 'export_file', id: 8, blob: 'not a Blob' }, () => {});
  assert.equal(invalid, true);
  assert.equal(missingIdReplies.length, 0);
  assert.equal(przyjete.length, 0);
});
