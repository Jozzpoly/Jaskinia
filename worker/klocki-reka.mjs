// Jedna ręka przez ścianę między oknami (27 XII 2026, Opus Code; kampania edytorów, etap 6).
// Jozz, 19 XII: „nardzedzia, okna, kture emergentnie współpracują z innymi narzedziami i oknami w taki sposub że nie musimy projektować każdego
// narzedzia z myslą o kazdym innym narzedziu”. Dlatego nie ma tu nowego języka: narzędzie mówi zwykłym przeciąganiem z sieci, które zna każdy i które
// działa też poza Jaskinią, a ten kawałek przenosi te same zdarzenia z okna do okna. Do sąsiada w piaskownicy przeglądarka ich nie podaje.
//   Wynieść:  element draggable="true" i zwykłe dragstart: e.dataTransfer.setData('kafel/1', tekst), e.dataTransfer.items.add(new File([…], 'trawa.png', { type: 'image/png' })).
//             Plik, który trzeba dopiero zrobić: włóż pusty o tej nazwie, a gotowe podaj w e.jkPliki = obietnica z listą plików; dom poczeka z oddaniem.
//             Pole na plik z accept="image/*" mówi, co narzędzie umie: dom odmówi reszty, zanim człowiek puści.
//             Obrazek <img> da się wynieść bez niczego. Nazwa przy kursorze: data-jk-nazwa, aria-label, title albo nazwa pliku.
//   Przyjąć:  zwykłe dragover z preventDefault() i drop. Okno, które dziś bierze plik z dysku, bierze więc też rzecz z innego okna, bez żadnej zmiany.
//             Kto umie więcej niż plik, patrzy na e.dataTransfer.types ('kafel/1'). e.jkMowi = 'położy tu trawę' staje przy kursorze, zanim człowiek puści; e.jkNie = 'powód' odmawia.
//             e.jkZnowu w drop: ten sam plik co kiedyś, w nowszej wersji, bo człowiek zapisał go właśnie w swoim programie (twarz/jaskinia/57f-zywy-dysk.js). Dostaje je tylko narzędzie, które o jkZnowu wspomina; poznaje swoją rzecz po nazwie pliku.
//             W drop stoi też e.jkZ = { rzecz, format }, gdy praca, z której to przyszło, leży w domu: kto umie, bierze ją na żywo (jk.praca({ scena })) zamiast kopii (Opus czatu).
// Rękę prowadzi twarz (twarz/jaskinia/58e-z-okna.js): duch przy kursorze, które okno stoi pod ręką, co się stanie po puszczeniu. Treść rzeczy wychodzi stąd dopiero przy puszczeniu.
// Status: tymczasowe (TYMCZASOWE.md, wiersz „Jedna ręka przez ścianę między oknami”). Palcem jeszcze nie: telefon i tak pokazuje jedno okno naraz.

export function klientReki() {
  if (window.__jkReka || parent === window) return;
  window.__jkReka = 1;
  var D = document, N = null, C = null, wskaz = 0, czeka = 0, oddana = null, ile = 0;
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
    N = { nr: ++ile, el: el, pid: wskaz, dane: dane, pliki: pliki, potem: e.jkPliki && e.jkPliki.then ? e.jkPliki : null, nazwa: nazwaZ(el, pliki), obraz: obrazZ(el), x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, niesie: false };
  }
  // ten skrypt stoi w stronie pierwszy, a chce usłyszeć ostatni: dopisuje się na koniec kolejki dopiero w chwili chwytu. Poprzednie niesienie, na którego koniec jeszcze czeka, kończy się przed nowym
  addEventListener('dragstart', function () { konczy(oddana && oddana.nr); removeEventListener('dragstart', chwyt); addEventListener('dragstart', chwyt); }, true);
  // Do 12 pikseli to jeszcze klik z drgnięciem ręki, zwłaszcza pióra: nic się nie pokazuje, a klik zostaje klikiem (atak z 27 XII: 5 pikseli wystarczyło, żeby kafel się nie otworzył)
  function ruszyl() {
    if (N.niesie || Math.hypot(N.x - N.x0, N.y - N.y0) < 12) return N.niesie; N.niesie = true;
    try { D.documentElement.setPointerCapture(N.pid); } catch (x) { /* wskaźnik już puszczony */ } // na stronie, a nie na kaflu: półka może się w tym czasie przerysować
    try { getSelection().removeAllRanges(); } catch (x) { /* nic nie zaznaczone */ }
    mow('niose', { nr: N.nr, nazwa: N.nazwa, obraz: N.obraz, typy: Object.keys(N.dane), pliki: N.pliki.map(function (f) { return { nazwa: f.name, typ: f.type }; }), x: N.x, y: N.y }); return true;
  }
  function bezKliku() { var f = function (x) { x.preventDefault(); x.stopImmediatePropagation(); }, juz = function () { removeEventListener('click', f, true); }, zdejmij = function () { setTimeout(juz, 60); }; addEventListener('click', f, true); addEventListener('pointerdown', juz, { capture: true, once: true }); if (N) addEventListener('pointerup', zdejmij, { capture: true, once: true }); else zdejmij(); } // koniec niesienia to nie klik; odłożona Escapem, a jeszcze wciśnięta, też nie
  function koniecZdarzenie(el) { (el.isConnected ? el : D.body || D.documentElement).dispatchEvent(new DragEvent('dragend', { bubbles: true })); } // półka przerysowana w czasie niesienia nie ma już tego kafla, a narzędzie i tak ma usłyszeć koniec
  function koniec(co, e) {
    var n = N; if (!n) return; cancelAnimationFrame(czeka); czeka = 0;
    if (!n.niesie) { N = null; koniecZdarzenie(n.el); return; }
    if (co === 'pusc') N = null; // przycisk już puszczony
    bezKliku(); N = null;
    var gdzie = co === 'pusc' && { x: e.clientX, y: e.clientY }, oddaj = function (l) { mow('pusc', { nr: n.nr, x: gdzie.x, y: gdzie.y, dane: n.dane, pliki: l }); };
    try { D.documentElement.releasePointerCapture(n.pid); } catch (x) { /* już puszczony */ }
    if (!gdzie) { mow('odloz', { nr: n.nr }); koniecZdarzenie(n.el); return; }
    oddana = n; setTimeout(function () { konczy(n.nr); }, n.potem ? 25000 : 6000); // najpierw drop, potem dragend, jak w przeglądarce: czeka na słowo domu
    if (!n.potem) oddaj(n.pliki); else { mow('czekaj', { nr: n.nr, x: gdzie.x, y: gdzie.y }); n.potem.then(function (l) { oddaj([].concat(l || [])); }, function (x) { console.error(x); mow('odloz', { nr: n.nr }); konczy(n.nr); }); }
  }
  function konczy(nr) { var o = oddana; if (!o || o.nr !== nr) return; oddana = null; koniecZdarzenie(o.el); }
  addEventListener('pointermove', function (e) { if (!N || e.pointerId !== N.pid) return; if (!(e.buttons & 1) || e.buttons & 2) return koniec('odloz'); N.x = e.clientX; N.y = e.clientY; N.alt = e.altKey; if (ruszyl() && !czeka) czeka = requestAnimationFrame(function () { czeka = 0; if (N) mow('rusz', { nr: N.nr, x: N.x, y: N.y, alt: N.alt }); }); }, true);
  addEventListener('pointerup', function (e) { if (!N || e.pointerId !== N.pid) return; N.x = e.clientX; N.y = e.clientY; N.alt = e.altKey; ruszyl(); koniec('pusc', e); }, true); // okno, które stało zajęte, dostaje cały rzut naraz, bez ani jednego ruchu po drodze: liczy się miejsce puszczenia (Opus czatu, 27 XII)
  addEventListener('pointercancel', function (e) { if (N && e.pointerId === N.pid) koniec('odloz'); }, true);
  addEventListener('keydown', function (e) { if (N && N.niesie && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); koniec('odloz'); } }, true);
  addEventListener('contextmenu', function (e) { if (N && N.niesie) { e.preventDefault(); e.stopImmediatePropagation(); koniec('odloz'); } }, true);
  addEventListener('selectstart', function (e) { if (N) e.preventDefault(); }, true);

  // ---------- tutaj ----------
  function wspomina(t) { return [].some.call(D.scripts, function (s) { return !/^jaskinia-(?!moduly$)/.test(s.id) && s.textContent.indexOf(t) >= 0; }); }
  mow('umiem'); if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () { if (wspomina('jkZnowu')) mow('umiem', { znowu: true }); }); else if (wspomina('jkZnowu')) mow('umiem', { znowu: true }); // dom odróżnia okno, które myśli, od okna, które przeciągania nie zna
  function paczka(d) {
    var dt = new DataTransfer(), k;
    if (d.dane) for (k in d.dane) dt.setData(k, String(d.dane[k])); else (d.typy || []).forEach(function (x) { dt.setData(x, ''); });
    (d.pliki || []).forEach(function (f) { try { dt.items.add(f instanceof File ? f : f instanceof Blob ? new File([f], f.name || 'plik', { type: f.type }) : new File([], String(f.nazwa || 'plik'), { type: String(f.typ || '') })); } catch (x) { /* dwa razy to samo */ } });
    return dt;
  }
  function wyslij(typ, el, dt, d, obok) { var e = new DragEvent(typ, { bubbles: true, cancelable: true, composed: true, dataTransfer: dt, clientX: d.x, clientY: d.y, altKey: !!d.alt, relatedTarget: obok || null }); if (typ === 'drop' && d.z) e.jkZ = d.z; if (typ === 'drop' && d.znowu) e.jkZnowu = true; el.dispatchEvent(e); return e; }
  function nad(d, dt) { var el = D.elementFromPoint(d.x, d.y) || D.body || D.documentElement; if (!C || C !== el) { var byl = C; C = el; wyslij('dragenter', el, dt, d, byl); if (byl && byl.isConnected) wyslij('dragleave', byl, dt, d, el); } return el; }
  function poza(d) { if (!C) return; var el = C; C = null; if (el.isConnected) wyslij('dragleave', el, paczka(d || {}), d && typeof d.x === 'number' ? d : { x: -1, y: -1 }); }
  // Kto bierze plik, zwykle bierze w dragover każdy, a dopiero potem mówi, że tego nie umie. Swoje pole na plik ma jednak opisane (accept="image/*"): z niego wiadomo wcześniej, bez zmiany w narzędziu
  // Rodzaj, o którym kod narzędzia nie wspomina ani słowem („tekstury/1” nad autem), nic mu nie mówi: wtedy liczy się sam plik
  var slyszal = {}; function zna(t) { if (t === 'Files') return false; if (/^text\//.test(t)) return true; if (!(t in slyszal)) slyszal[t] = [].some.call(D.scripts, function (s) { return !/^jaskinia-(?!moduly$)/.test(s.id) && (s.src ? true : s.textContent.indexOf(t) >= 0); }); return slyszal[t]; }
  function umie(l) { // „nie znam rodzaju” i „znam, ale nie pasuje” nie mogą kończyć tak samo (Krzemień): odmowa tylko wtedy, gdy wiadomo. Fałszywe „nie” jest gorsze: przy „tak” narzędzie samo powie, że nie umie
    var pola = [].slice.call(D.querySelectorAll('input[type=file]')), zn, konc, ZNANE = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif', svg: 'image/svg+xml', wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg', flac: 'audio/flac', mp4: 'video/mp4', webm: 'video/webm', json: 'application/json', txt: 'text/plain', glb: 'model/gltf-binary', gltf: 'model/gltf+json', obj: 'model/obj', bbmodel: 'model/bbmodel' };
    if (!l.length || !pola.length || pola.some(function (i) { return !i.accept; })) return true;
    zn = pola.map(function (i) { return i.accept; }).join(',').toLowerCase().split(',').map(function (z) { return z.trim(); }).filter(Boolean); konc = zn.some(function (z) { return z[0] === '.'; }); if (!zn.length || zn.some(function (z) { return /^\*(\/\*)?$/.test(z); })) return true;
    return [].some.call(l, function (f) {
      var n = f.name.toLowerCase(), k = (/\.([a-z0-9]+)$/.exec(n) || [])[1], t = String(f.type || '').toLowerCase().split(';')[0] || ZNANE[k] || ''; if (!t && !(k && konc)) return true;
      return zn.some(function (z) { return z[0] === '.' ? n.slice(-z.length) === z : /\/\*$/.test(z) ? t.indexOf(z.slice(0, -1)) === 0 : t === z; });
    });
  }
  addEventListener('message', function (e) { if (e.source === parent) przyjmij(e.data); });
  function przyjmij(d) {
    if (!d || d.jaskinia !== 1 || d.type !== 'rzecz') return;
    if (d.co === 'koniec') return konczy(d.nr); // rzecz stąd już leży, gdzie ją puścił, albo nikt jej nie wziął
    if (d.co === 'nie') { if (N && N.nr === d.nr) { bezKliku(); koniecZdarzenie(N.el); N = null; } return; } // dom teraz nie niesie
    if (d.co === 'poza') return poza(d);
    if (d.co !== 'nad' && d.co !== 'pusc') return;
    if (d.znowu) return mow('wziete', { nr: d.nr, tak: wyslij('drop', D.body || D.documentElement, paczka(d), d).defaultPrevented }); // nowsza wersja pliku, który już tu jest: ręka niczego nie niesie, więc nie ma duchów ani podświetlenia
    var dt = paczka(d), el = nad(d, dt), o = wyslij('dragover', el, dt, d), bierze = o.defaultPrevented && !o.jkNie, tak = bierze && (!!o.jkMowi || [].some.call(dt.types, zna) || umie(dt.files)), wstaje = !bierze && !o.jkNie && performance.now() < 4000; // okno otwarte przed chwilą jeszcze nie słucha: to nie jest „nie”
    if (d.co === 'nad') return mow('bierze', { nr: d.nr, tak: wstaje ? null : tak, mowi: String((o.jkNie || o.jkMowi || '')).slice(0, 120) });
    if (wstaje) return setTimeout(function () { przyjmij(d); }, 150);
    if (!tak) { poza(d); return mow('wziete', { nr: d.nr, tak: false }); }
    C = null; mow('wziete', { nr: d.nr, tak: wyslij('drop', el, dt, d).defaultPrevented });
  }
}

export const WSTAWKA_REKI = `<script id="jaskinia-reka">(function(){var __name=function(f){return f};(${klientReki})();})();</script>`;
// Idzie do kodu, który przeciąganie zna; reszta narzędzi nie dostaje ani bajtu więcej.
export const maReke = (html) => /draggable|dragstart|dragover|dataTransfer/.test(html);
