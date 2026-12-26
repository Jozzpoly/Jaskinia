/* ---------- what a tool can work out again but would rather not (26 Dec 2026, Opus Code) ----------
   A grown world, a mesh, an atlas. The window of a tool has no storage of its own, so „Równina” grew its forest from the bare clay each time it was opened: seventeen seconds to the year he had left it in.
   jk.skrytka.poloz(name, thing) leaves a thing here and jk.skrytka.daj(name) gives it back, to the same tool only. It is a convenience and nothing more: it lives in this browser, never goes to the house or to
   another device, the browser may throw it away at any time, and a tool has to do without it. The oldest goes out first. */
const SKR_JEDEN = 48e6, SKR_NARZ = 96e6, SKR_RAZEM = 320e6, SKR_ILE = 200;
/* about how many bytes a thing takes: buffers as they are, the rest roughly */
function skrWaga(rzecz) {
  let waga = 0, n = 0; const stos = [rzecz], byly = new Set();
  while (stos.length) {
    const x = stos.pop(); if (++n > 2e6) return Infinity;
    if (typeof x === 'string') waga += x.length * 2; else if (x instanceof ArrayBuffer || ArrayBuffer.isView(x)) { const b = x.buffer || x; if (!byly.has(b)) { byly.add(b); waga += b.byteLength; } } else if (typeof ImageBitmap === 'function' && x instanceof ImageBitmap) waga += x.width * x.height * 4; else if (typeof Blob === 'function' && x instanceof Blob) waga += x.size;
    else if (x && typeof x === 'object') { if (byly.has(x)) continue; byly.add(x); waga += 16; for (const y of x instanceof Map || x instanceof Set ? x : Object.values(x)) stos.push(y); }
    else waga += 8;
  }
  return waga;
}
/* which of the things there must go so that a new one fits: first the tool's own, the oldest one first, then anybody's */
function skrUstapia(spis, narz, klucz, waga) {
  const l = spis.filter(x => x.klucz !== klucz).sort((a, b) => a.kiedy - b.kiedy), precz = [], ile = kto => l.filter(x => !precz.includes(x) && (!kto || x.narz === kto)), suma = kto => ile(kto).reduce((a, x) => a + x.waga, waga);
  while (suma(narz) > SKR_NARZ || ile(narz).length >= SKR_ILE) precz.push(ile(narz)[0]);
  while (suma(null) > SKR_RAZEM) precz.push(ile(null)[0]);
  return precz.map(x => x.klucz);
}
let skrBaza = null, skrKolej = Promise.resolve();
const skrOtworz = () => (skrBaza ||= new Promise((ok, zle) => {
  const r = indexedDB.open('jaskinia-skrytka', 1); r.onupgradeneeded = () => { r.result.createObjectStore('spis', { keyPath: 'klucz' }); r.result.createObjectStore('tresc', { keyPath: 'klucz' }); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); skrBaza = null; }; r.result.onclose = () => { skrBaza = null; }; ok(r.result); }; r.onerror = () => zle(r.error); r.onblocked = () => zle(new Error('zajęta'));
}).catch(err => { skrBaza = null; throw err; }));
const skrRuch = (tryb, f) => skrOtworz().then(b => new Promise((ok, zle) => { const tx = b.transaction(['spis', 'tresc'], tryb); let w; f(tx.objectStore('spis'), tx.objectStore('tresc'), x => { w = x; }); tx.oncomplete = () => ok(w); tx.onerror = tx.onabort = () => zle(tx.error || new Error('skrytka')); }));
async function skrDaj(narz, nazwa) {
  const klucz = narz + '|' + nazwa, x = await skrRuch('readonly', (_, tresc, daj) => { const r = tresc.get(klucz); r.onsuccess = () => daj(r.result); });
  if (x) skrRuch('readwrite', spis => { const r = spis.get(klucz); r.onsuccess = () => { if (r.result) spis.put({ ...r.result, kiedy: Date.now() }); }; }).catch(() => {}); // used today, so it is not the oldest one any more
  return x ? x.wartosc : null;
}
function skrPoloz(narz, nazwa, wartosc) { // nothing in place of a thing takes it away; false: it did not fit, or this browser keeps nothing
  const klucz = narz + '|' + nazwa, nic = wartosc === undefined || wartosc === null, waga = nic ? 0 : skrWaga(wartosc); if (waga > SKR_JEDEN) return Promise.resolve(false);
  return (skrKolej = skrKolej.then(() => skrRuch('readwrite', (spis, tresc, daj) => {
    if (nic) { spis.delete(klucz); tresc.delete(klucz); daj(true); return; }
    const r = spis.getAll(); r.onsuccess = () => { try { for (const k of skrUstapia(r.result, narz, klucz, waga)) { spis.delete(k); tresc.delete(k); } spis.put({ klucz, narz, waga, kiedy: Date.now() }); tresc.put({ klucz, wartosc }); daj(true); } catch { r.transaction.abort(); } }; // a thing that cannot lie in the browser (a compiled WebAssembly module): nothing changes there
  })).catch(() => false));
}
function skrytkaOkna(e, d) {
  const ramka = e.frame, odp = x => { if (e.frame === ramka && d.id !== undefined) liveTalk(e, { type: 'result', id: d.id, ...x }); }, narz = e.gosc && e.gosc.id; // a newer version that came in meanwhile asked for nothing
  if (!narz || typeof d.klucz !== 'string' || !d.klucz || d.klucz.length > 160) { odp({ ok: false, error: t('skrytka: podaj nazwę, do 160 znaków') }); return; }
  (d.co === 'poloz' ? skrPoloz(narz, d.klucz, d.wartosc).then(jest => ({ jest })) : skrDaj(narz, d.klucz).then(wartosc => ({ wartosc }))).then(data => odp({ ok: true, data }), err => odp({ ok: false, error: String(err && err.message || err).slice(0, 120) }));
}
