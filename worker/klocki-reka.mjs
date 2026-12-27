// Jedna ręka przez ścianę między oknami (27 XII 2026, Opus Code; kampania edytorów, etap 6).
// Jozz, 19 XII: „nardzedzia, okna, kture emergentnie współpracują z innymi narzedziami i oknami w taki sposub że nie musimy projektować każdego
// narzedzia z myslą o kazdym innym narzedziu”. Dlatego nie ma tu nowego języka: narzędzie mówi zwykłym przeciąganiem z sieci, które zna każdy i które
// działa też poza Jaskinią, a ten kawałek przenosi te same zdarzenia z okna do okna. Do sąsiada w piaskownicy przeglądarka ich nie podaje.
//   Wynieść:  element draggable="true" i zwykłe dragstart: e.dataTransfer.setData('kafel/1', tekst), e.dataTransfer.items.add(new File([…], 'trawa.png', { type: 'image/png' })).
//             Plik, który trzeba dopiero zrobić: włóż pusty o tej nazwie, a gotowe podaj w e.jkPliki = obietnica z listą plików; dom poczeka z oddaniem.
//             Obrazek <img> da się wynieść bez niczego. Nazwa przy kursorze: data-jk-nazwa, aria-label, title albo nazwa pliku.
//   Przyjąć:  zwykłe dragover z preventDefault() i drop. Okno, które dziś bierze plik z dysku, bierze więc też rzecz z innego okna, bez żadnej zmiany.
//             W drop stoi też e.jkZ = { rzecz, format }, gdy praca, z której to przyszło, leży w domu: kto umie, bierze ją na żywo (jk.praca({ scena })) zamiast kopii.
//             Kto umie więcej niż plik, patrzy na e.dataTransfer.types ('kafel/1'). e.jkMowi = 'położy tu trawę' staje przy kursorze, zanim człowiek puści; e.jkNie = 'powód' odmawia.
// Rękę prowadzi twarz (twarz/jaskinia/58e-z-okna.js): duch przy kursorze, które okno stoi pod ręką, co się stanie po puszczeniu. Treść rzeczy wychodzi stąd dopiero przy puszczeniu.
// Status: tymczasowe (TYMCZASOWE.md, wiersz „Jedna ręka przez ścianę między oknami”). Palcem jeszcze nie: telefon i tak pokazuje jedno okno naraz.

export function klientReki() {
  if (window.__jkReka || parent === window) return;
  window.__jkReka = 1;
  var D = document, N = null, C = null, wskaz = 0, czeka = 0, oddana = null;
  function mow(co, d) { var m = { jaskinia: 1, type: 'rzecz', co: co }; for (var k in d) m[k] = d[k]; parent.postMessage(m, '*'); }

  // ---------- stąd ----------
  function obrazZ(el) {
    var o = /^(IMG|CANVAS)$/.test(el.tagName) ? el : el.querySelector('canvas,img'), tlo, c, k;
    try {
      if (o) { var w = o.naturalWidth || o.width, h = o.naturalHeight || o.height; if (!w || !h) return ''; k = Math.min(1, 128 / Math.max(w, h)); c = D.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(o, 0, 0, c.width, c.height); return c.toDataURL('image/png'); }
      tlo = [el].concat([].slice.call(el.querySelectorAll('*'), 0, 12)).map(function (x) { return (/url\("?(data:image\/[^")]+)/.exec(getComputedStyle(x).backgroundImage) || [])[1]; }).filter(Boolean)[0];
    } catch (x) { /* płótno z obcym obrazem */ }
    return tlo && tlo.length < 300000 ? tlo : '';
  }
  function plikZ(img) { try { var c = D.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); var b = atob(c.toDataURL('image/png').split(',')[1]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new File([u], (img.alt || 'obraz').slice(0, 60) + '.png', { type: 'image/png' }); } catch (x) { return null; } }
  function nazwaZ(el, pliki) { var n = el.closest('[data-jk-nazwa]:not([data-jk-panel])'); return ((n && n.getAttribute('data-jk-nazwa')) || el.getAttribute('aria-label') || String(el.title || '').split('\n')[0] || (pliki[0] && pliki[0].name.replace(/\.[^.]+$/, '')) || el.alt || String(el.textContent || '').trim()).replace(/\s+/g, ' ').slice(0, 80); }
  addEventListener('pointerdown', function (e) { wskaz = e.pointerType === 'touch' ? 0 : e.pointerId; }, true);
  function chwyt(e) { // ostatni w kolejce: narzędzie włożyło już do ręki wszystko, co miało
    if (N || !e.isTrusted || e.defaultPrevented || !wskaz) return;
    var t = e.target.nodeType === 1 ? e.target : e.target.parentElement, el = t && t.closest('[draggable="true"],img'), dt = e.dataTransfer, dane = {}, pliki = [].slice.call(dt.files);
    if (!el || (el.tagName !== 'IMG' && !dt.types.length)) return;
    [].forEach.call(dt.types, function (x) { if (x !== 'Files' && x !== 'text/html') dane[x] = dt.getData(x); });
    if (el.tagName === 'IMG' && !pliki.length) { var p = plikZ(el); if (p) pliki.push(p); }
    if (!pliki.length && !Object.keys(dane).length) return;
    e.preventDefault(); // własne przeciąganie przeglądarki skończyłoby się na krawędzi tego okna
    N = { el: el, pid: wskaz, dane: dane, pliki: pliki, potem: e.jkPliki && e.jkPliki.then ? e.jkPliki : null, x: e.clientX, y: e.clientY };
    try { el.setPointerCapture(wskaz); } catch (x) { /* wskaźnik już puszczony */ }
    try { getSelection().removeAllRanges(); } catch (x) { /* nic nie zaznaczone */ }
    mow('niose', { nazwa: nazwaZ(el, pliki), obraz: obrazZ(el), typy: Object.keys(dane), pliki: pliki.map(function (f) { return { nazwa: f.name, typ: f.type }; }), x: N.x, y: N.y });
  }
  // ten skrypt stoi w stronie pierwszy, a chce usłyszeć ostatni: dopisuje się na koniec kolejki dopiero w chwili chwytu
  addEventListener('dragstart', function () { removeEventListener('dragstart', chwyt); addEventListener('dragstart', chwyt); }, true);
  function koniec(co, e) {
    var n = N; if (!n) return; N = null; cancelAnimationFrame(czeka); czeka = 0;
    var gdzie = co === 'pusc' && { x: e.clientX, y: e.clientY }, oddaj = function (l) { mow('pusc', { x: gdzie.x, y: gdzie.y, dane: n.dane, pliki: l }); };
    if (!gdzie) mow(co, {}); else if (!n.potem) oddaj(n.pliki); else { mow('czekaj', gdzie); n.potem.then(function (l) { oddaj([].concat(l || [])); }, function (x) { console.error(x); mow('odloz', {}); }); }
    try { n.el.releasePointerCapture(n.pid); } catch (x) { /* już puszczony */ }
    if (co === 'pusc') { var f = function (x) { x.preventDefault(); x.stopImmediatePropagation(); }; addEventListener('click', f, { capture: true, once: true }); setTimeout(function () { removeEventListener('click', f, true); }, 60); } // koniec niesienia to nie klik
    if (co === 'pusc') { konczy(); oddana = n.el; setTimeout(function () { if (oddana === n.el) konczy(); }, n.potem ? 25000 : 5000); } else n.el.dispatchEvent(new DragEvent('dragend', { bubbles: true })); // po „puść”: najpierw drop, potem dragend, jak w przeglądarce
  }
  function konczy() { var el = oddana; oddana = null; if (el) el.dispatchEvent(new DragEvent('dragend', { bubbles: true })); }
  addEventListener('pointermove', function (e) { if (!N || e.pointerId !== N.pid) return; if (!(e.buttons & 1)) return koniec('odloz'); if (e.buttons & 2) return koniec('odloz'); N.x = e.clientX; N.y = e.clientY; N.alt = e.altKey; if (!czeka) czeka = requestAnimationFrame(function () { czeka = 0; if (N) mow('rusz', { x: N.x, y: N.y, alt: N.alt }); }); }, true);
  addEventListener('pointerup', function (e) { if (N && e.pointerId === N.pid) koniec('pusc', e); }, true);
  addEventListener('pointercancel', function (e) { if (N && e.pointerId === N.pid) koniec('odloz'); }, true);
  addEventListener('keydown', function (e) { if (N && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); koniec('odloz'); } }, true);
  addEventListener('contextmenu', function (e) { if (N) { e.preventDefault(); e.stopImmediatePropagation(); koniec('odloz'); } }, true);
  addEventListener('selectstart', function (e) { if (N) e.preventDefault(); }, true);

  // ---------- tutaj ----------
  function paczka(d) {
    var dt = new DataTransfer(), k;
    if (d.dane) for (k in d.dane) dt.setData(k, String(d.dane[k])); else (d.typy || []).forEach(function (x) { dt.setData(x, ''); });
    (d.pliki || []).forEach(function (f) { try { dt.items.add(f instanceof File ? f : f instanceof Blob ? new File([f], f.name || 'plik', { type: f.type }) : new File([], String(f.nazwa || 'plik'), { type: String(f.typ || '') })); } catch (x) { /* dwa razy to samo */ } });
    return dt;
  }
  function wyslij(typ, el, dt, d, obok) { var e = new DragEvent(typ, { bubbles: true, cancelable: true, composed: true, dataTransfer: dt, clientX: d.x, clientY: d.y, altKey: !!d.alt, relatedTarget: obok || null }); if (typ === 'drop' && d.z) e.jkZ = d.z; el.dispatchEvent(e); return e; }
  function nad(d, dt) { var el = D.elementFromPoint(d.x, d.y) || D.body || D.documentElement; if (!C || C !== el) { var byl = C; C = el; wyslij('dragenter', el, dt, d, byl); if (byl && byl.isConnected) wyslij('dragleave', byl, dt, d, el); } return el; }
  function poza(d) { if (!C) return; var el = C; C = null; if (el.isConnected) wyslij('dragleave', el, paczka(d || {}), d && typeof d.x === 'number' ? d : { x: -1, y: -1 }); }
  addEventListener('message', function (e) {
    var d = e.data; if (e.source !== parent || !d || d.jaskinia !== 1 || d.type !== 'rzecz') return;
    if (d.co === 'koniec') return konczy(); // rzecz stąd już leży, gdzie ją puścił, albo nikt jej nie wziął
    if (d.co === 'poza') return poza(d);
    if (d.co !== 'nad' && d.co !== 'pusc') return;
    var dt = paczka(d), el = nad(d, dt), o = wyslij('dragover', el, dt, d), tak = o.defaultPrevented && !o.jkNie;
    if (d.co === 'nad') return mow('bierze', { nr: d.nr, tak: tak, mowi: String((o.jkNie || o.jkMowi || '')).slice(0, 120) });
    if (!tak) { poza(d); return mow('wziete', { nr: d.nr, tak: false }); }
    C = null; mow('wziete', { nr: d.nr, tak: wyslij('drop', el, dt, d).defaultPrevented });
  });
}

export const WSTAWKA_REKI = `<script id="jaskinia-reka">(function(){var __name=function(f){return f};(${klientReki})();})();</script>`;
// Idzie do kodu, który przeciąganie zna; reszta narzędzi nie dostaje ani bajtu więcej.
export const maReke = (html) => /draggable|dragstart|dragover|dataTransfer/.test(html);
