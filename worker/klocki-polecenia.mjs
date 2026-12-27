// Jeden spis poleceń każdego narzędzia (27 XII 2026, Opus czatu; kampania edytorów, etap 6). Ctrl+K wciśnięte w narzędziu otwiera „Skocz do…”, a na górze stoi wszystko, co to narzędzie umie: „ziar”, Enter i masz Ziarno w ręce;
// „średnica 4” ustawia suwak. Przy nazwie stoi skrót, więc lista uczy klawiszy, zamiast ich wymagać. Jozz, 26 X, o skrótach: „to też będzie aspekt wykuwany w ogniu (…) to jest niemożliwe przewidzieć i zaprojektować go od razu”.
// Narzędzie niczego nie zgłasza: spis powstaje w chwili pytania z guzików i suwaków, które właśnie w nim stoją, więc nigdy się nie starzeje i nie obiecuje tego, czego teraz nie da się zrobić.
//   Nazwa:   napis na guziku albo aria-label, albo pierwszy wiersz title. Reszta title jest opisem, a „(B)” albo aria-keyshortcuts skrótem.
//   Grupa:   data-jk-nazwa panelu albo aria-label najbliższego role="toolbar"/"group".
//   Schować: data-jk-bez-polecen na elemencie albo nad nim (np. sto próbek, które wybiera się okiem).
// Guzik w zwiniętym panelu też jest na liście; schowany (hidden) nie. Listę rysuje twarz (twarz/jaskinia/59d-skocz.js), a klika to okno: tym samym kliknięciem, które zrobiłaby ręka, z błyskiem, żeby było widać, gdzie ta rzecz mieszka.
// Status: tymczasowe (TYMCZASOWE.md, wiersz „Spis poleceń narzędzia”).

export function klientPolecen() {
  if (window.__jkPolecenia || parent === window) return;
  window.__jkPolecenia = 1;
  var D = document, spis = [], KLAW = /^(?:(?:Ctrl|Shift|Alt|Cmd)\+)*(?:[A-Z0-9]|F\d{1,2}|Esc|Enter|Delete|Home|End|Tab|Spacja|przecinek|kropka)$/;
  function czysty(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  function widac(el) { // stoi na ekranie albo czeka w zwiniętym panelu
    if (el.closest('[hidden],[data-jk-bez-polecen],[inert]')) return false; if (el.getClientRects().length) return true; var p = el.closest('[data-jk-panel]'); return !!p && !p.hidden && !p.getClientRects().length;
  }
  function napis(el) { var k = el.cloneNode(true); [].forEach.call(k.querySelectorAll('kbd,svg,canvas,img,output,[aria-hidden="true"]'), function (x) { x.remove(); }); return czysty(k.textContent); }
  function skrot(el, tytul) { var a = el.getAttribute('aria-keyshortcuts'), k = el.querySelector('kbd'), m; if (a) return a.replace('Control', 'Ctrl').split(' ')[0].slice(0, 20); m = (tytul.match(/\(([^()]{1,20})\)| klawisz (\S{1,20})/g) || []).map(function (q) { return q.replace(/^\(|\)$|^ klawisz /g, ''); }).filter(function (q) { return KLAW.test(q); })[0]; if (m) return m; return k && KLAW.test(czysty(k.textContent)) ? czysty(k.textContent) : ''; }
  function wyjscie(el) { var l = el.closest('label') || el.parentElement, o = l && l.querySelector('output'); return o ? czysty(o.textContent) : ''; } // „12 m” obok suwaka: tą miarą mówi człowiek, a nie krokami suwaka
  function liczba(t) { var h = /(\d{1,2}):(\d\d)/.exec(t), m; if (h) return +h[1] + h[2] / 60; m = /-?\d+(?:[.,]\d+)?/.exec(String(t).replace(/(\d)\s(?=\d{3})/g, '$1')); return m ? parseFloat(m[0].replace(',', '.')) : NaN; }
  function grupa(el) { var p = el.closest('[data-jk-panel][data-jk-nazwa]'), g = el.closest('[role="toolbar"][aria-label],[role="group"][aria-label]'); return czysty(p ? p.getAttribute('data-jk-nazwa') : g ? g.getAttribute('aria-label') : '').slice(0, 40); }
  function etykieta(el) { var l = el.labels && el.labels[0]; return czysty(el.getAttribute('aria-label') || (l && napis(l)) || String(el.title || '').split('\n')[0]); }
  function zbierz() {
    var l = [], byly = {}; spis = [];
    [].forEach.call(D.querySelectorAll('button,[role="button"],input[type="range"],input[type="number"],input[type="checkbox"]'), function (el) {
      if (spis.length >= 400 || el.disabled || el.getAttribute('aria-disabled') === 'true' || !widac(el)) return;
      var suwak = /^(range|number)$/.test(el.type) && el.tagName === 'INPUT', tytul = String(el.title || '').replace(/\\n/g, '\n') /* w HTML nowy wiersz dymku bywa zapisany jako \\n */, w1 = czysty(tytul.split('\n')[0]), s = skrot(el, w1), n, o, g = grupa(el);
      if (el.tagName === 'INPUT') { n = etykieta(el); o = ''; } else {
        n = napis(el); if (s && n.slice(-s.length - 1) === ' ' + s) n = n.slice(0, -s.length - 1); if (n.replace(/[^\p{L}\p{N}]/gu, '').length < 2) n = czysty(el.getAttribute('aria-label')) || w1.replace(/\s*(\([^()]*\)|,? klawisz \S+).*$/, '');
        o = w1.replace(/\s*\([^()]*\)|,? klawisz \S+/g, '').replace(/^:\s*/, ''); if (o.slice(0, n.length) === n) o = o.slice(n.length).replace(/^\s*[:.]\s*/, ''); if (!o) o = czysty(tytul.split('\n')[1]);
      }
      if (!n || n.replace(/[^\p{L}\p{N}]/gu, '').length < 2) return; n = n.replace(/^[^\p{L}\p{N}]+/u, ''); var klucz = n + '|' + g; if (byly[klucz]) return; byly[klucz] = 1;
      var x = { nr: spis.length, n: n.slice(0, 60), o: o.slice(0, 120), k: s, g: g }, p = el.getAttribute('aria-pressed') || el.getAttribute('aria-checked'); if (suwak) x.s = (wyjscie(el) || String(el.value)).slice(0, 20); else if (p === 'true' || (el.type === 'checkbox' && el.checked)) x.w = 1;
      spis.push(el); l.push(x);
    });
    return l;
  }
  function blysk(el) { try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (el.animate) el.animate([{ outline: '3px solid var(--jk-akcent,#f0a840)', outlineOffset: '2px' }, { outline: '3px solid transparent', outlineOffset: '7px' }], { duration: 700, easing: 'ease-out' }); } catch (x) { /* element zniknął od kliknięcia */ } }
  // Suwak dostaje liczbę tak, jak czyta ją człowiek. Między krokiem suwaka a „4 m” bywa potęga albo logarytm, więc okno szuka połowieniem: przesuwa, czyta napis obok, przesuwa. Bez napisu wpisuje liczbę wprost
  function ustaw(el, cel) {
    function daj(v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); return liczba(wyjscie(el)); }
    var f0 = el.type === 'range' ? liczba(wyjscie(el)) : NaN, v0 = +el.value, a = +el.min || 0, b = el.max === '' ? 100 : +el.max, naj = v0, bl = Math.abs(f0 - cel), rosnie = true;
    if (isNaN(f0)) daj(cel); else { for (var i = 0; i < 18 && bl > 0; i++) { var m = (a + b) / 2, f = daj(m); if (isNaN(f)) break; if (!i && m !== v0 && f !== f0) rosnie = (m > v0) === (f > f0); if (Math.abs(f - cel) < bl) { bl = Math.abs(f - cel); naj = m; } if ((f < cel) === rosnie) a = m; else b = m; } daj(naj); }
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function zrob(d) {
    var el = spis[d.nr]; if (!el || !el.isConnected || el.disabled) return parent.postMessage({ jaskinia: 1, type: 'polecenia', co: 'nie', nr: d.nr }, '*');
    if (el.tagName === 'INPUT' && el.type !== 'checkbox') { blysk(el.getClientRects().length ? el : el.parentElement); if (typeof d.liczba !== 'number' || !isFinite(d.liczba)) return el.focus(); return ustaw(el, d.liczba); }
    blysk(el); el.click();
  }
  parent.postMessage({ jaskinia: 1, type: 'polecenia', co: 'umiem' }, '*');
  addEventListener('message', function (e) {
    var d = e.data; if (e.source !== parent || !d || d.jaskinia !== 1 || d.type !== 'polecenia') return;
    if (d.co === 'jakie') parent.postMessage({ jaskinia: 1, type: 'polecenia', co: 'sa', pyta: d.pyta, l: zbierz() }, '*'); else if (d.co === 'zrob') zrob(d);
  });
}

export const WSTAWKA_POLECEN = `<script id="jaskinia-polecenia">(function(){var __name=function(f){return f};(${klientPolecen})();})();</script>`;
// Idzie do narzędzia w wyglądzie domu, które ma guziki; gra z własnym ekranem i narzędzie bez nich nie dostają ani bajtu więcej.
export const maPolecenia = (html) => /class=["']?[^"'>]*\bjk\b/.test(html) && /<button|['"`]button['"`]/.test(html);
