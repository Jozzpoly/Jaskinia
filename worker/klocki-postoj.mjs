// Gra czeka, gdy on pisze (24 XII 2026, Opus Code). Na nagraniu Jozza z 24 XII postać w Coopege zginęła, zanim skończył zdanie w pasie rozmowy pod grą:
// pas zabrał grze klawisze, a gra biegła dalej. Teraz twarz mówi stronie gry „postoj”, gdy jego litery idą do pola Jaskini (twarz/jaskinia/52n-postoj.js),
// a ten kawałek zatrzymuje ją od środka. Gra nie pisze o tym ani linijki: dostaje to każda, która leży w domu i ma klatki albo zegar, i każda, która bierze jk.js.
// Co stoi: klatki (także setAnimationLoop z three.js), performance.now i czas podawany klatce, setTimeout i setInterval, animacje strony i dźwięk z AudioContext.
// Po postoju gra rusza od tej samej chwili: jej zegar nie wie, że ktoś pisał. Zmierzone na Coopege, „Aucie z części” i laboratorium postaci: wszystkie trzy liczą
// ruch z klatek, więc bez przesunięcia czasu pierwsza klatka po postoju była skokiem (Coopege 200 ms naraz), a z samych klatek nie widać budzików (Tysiąc, karty).
// Date.now zostaje prawdziwe: niesie godzinę zapisu i wspólną chwilę świata (p.teraz), a ruchu żadna z nich nim nie liczy.
// Czego stąd nie zatrzymamy: Workera, gniazda z serwerem i zegarów założonych, zanim wczytał się jk.js. Taka gra słucha zdarzenia jk-postoj.

export function klientPostoju() {
  var W = window, P = W.performance; if (parent === W || W.__jkPostoj || !P || !P.now || !W.requestAnimationFrame || !W.cancelAnimationFrame || !W.setInterval) return; W.__jkPostoj = 1;
  var teraz = P.now.bind(P), raf = W.requestAnimationFrame.bind(W), caf = W.cancelAnimationFrame.bind(W), st = W.setTimeout.bind(W), ct = W.clearTimeout.bind(W), si = W.setInterval.bind(W);
  var stoi = false, od = 0, ile = 0, wolne = 0, zywe = new Set(), kolej = [], budziki = new Map(), trzyma = {}, glosy = [], uspione = [], ruchy = [];
  function zegar() { return (stoi ? od : teraz()) - ile; } // ile: ms wszystkich postojów razem
  P.now = zegar;

  W.requestAnimationFrame = function (f) {
    if (typeof f !== 'function') return raf(f);
    function bij(t) { if (!zywe.has(id)) return; if (stoi && wolne < 1) { kolej.push(bij); return; } zywe.delete(id); f((stoi ? od += 1 : t) - ile); } // klatka przepuszczona w postoju to 1 ms: przez zero gry czasem dzielą
    var id = raf(bij); zywe.add(id); return id;
  };
  W.cancelAnimationFrame = function (id) { zywe.delete(id); caf(id); };

  // budzik dzwoni wtedy, gdy minie tyle czasu gry, ile gra podała
  W.setTimeout = function (f, ms) {
    if (typeof f !== 'function') return st.apply(W, arguments);
    var a = [].slice.call(arguments, 2), b = { kiedy: zegar() + (+ms || 0), ile: ile, czeka: false }, id = st(bij, ms);
    function bij() { if (stoi) { b.czeka = true; return; } var z = b.ile === ile ? 0 : b.kiedy - zegar(); if (z > 1) { b.ile = ile; b.id = st(bij, z); return; } budziki.delete(id); f.apply(W, a); }
    b.id = id; b.bij = bij; budziki.set(id, b); return id;
  };
  function zdejmij(id) { var b = budziki.get(id); if (!b) return ct(id); budziki.delete(id); b.czeka = false; ct(b.id); }
  W.clearTimeout = zdejmij; W.clearInterval = zdejmij; // przeglądarka ma na jedno i drugie wspólne numery
  W.setInterval = function (f, ms) { if (typeof f !== 'function') return si.apply(W, arguments); var a = [].slice.call(arguments, 2); return si(function () { if (!stoi) f.apply(W, a); }, ms); };

  ['AudioContext', 'webkitAudioContext'].forEach(function (n) { var A = W[n]; if (typeof A === 'function') W[n] = class extends A { constructor() { super(...arguments); glosy.push(this); } }; });

  // co trzymał, gdy poszedł pisać: puszczenie klawisza trafiło już do pola, więc gra jechałaby dalej na gazie
  addEventListener('keydown', function (e) { if (e.isTrusted) trzyma[e.code] = e; }, true);
  addEventListener('keyup', function (e) { delete trzyma[e.code]; }, true);
  function pusc() {
    Object.keys(trzyma).forEach(function (k) {
      var d = trzyma[k], v = new KeyboardEvent('keyup', { key: d.key, code: d.code, bubbles: true, cancelable: true }); delete trzyma[k];
      try { Object.defineProperty(v, 'keyCode', { value: d.keyCode }); Object.defineProperty(v, 'which', { value: d.keyCode }); } catch (x) { /* zostaje bez numeru */ }
      (document.activeElement || document.body || document).dispatchEvent(v);
    });
  }

  function stan(tak) {
    if (tak === stoi) return;
    if (tak) {
      pusc(); od = teraz(); stoi = true; wolne = 0;
      glosy = glosy.filter(function (c) { return c.state !== 'closed'; }); uspione = glosy.filter(function (c) { return c.state === 'running'; }); uspione.forEach(function (c) { c.suspend().catch(function () {}); });
      ruchy = document.getAnimations ? document.getAnimations().filter(function (r) { return r.playState === 'running'; }) : []; ruchy.forEach(function (r) { r.pause(); }); przepusc(); // pas, w którym pisze, właśnie zmienił wymiar okna
    } else {
      ile += teraz() - od; stoi = false;
      uspione.splice(0).forEach(function (c) { c.resume().catch(function () {}); }); ruchy.splice(0).forEach(function (r) { try { r.play(); } catch (x) { /* element zniknął */ } });
      kolej.splice(0).forEach(function (b) { raf(b); });
      budziki.forEach(function (b) { if (b.czeka) { b.czeka = false; b.ile = ile; b.id = st(b.bij, Math.max(0, b.kiedy - zegar())); } });
    }
    W.dispatchEvent(new CustomEvent('jk-postoj', { detail: { stoi: stoi } }));
  }
  function powiedz() { parent.postMessage({ jaskinia: 1, type: 'postoj', stoi: stoi }, '*'); }
  // Obraz stoi, ale nie znika: pas rozmowy zmienia wymiar okna, a płótno po zmianie wymiaru jest puste. Dwie klatki, bo gra bywa mierzona dopiero po układzie strony
  function przepusc() { if (!stoi) return; var juz = wolne > 0; wolne = 2; kolej.splice(0).forEach(function (b) { raf(b); }); if (!juz) raf(function licz() { if (--wolne > 0) raf(licz); }); }

  addEventListener('message', function (e) {
    var d = e.data; if (e.source !== parent || !d || d.jaskinia !== 1) return;
    if (d.type === 'postoj') { stan(d.stoi === true && W.jkCzeka !== false && (d.gra === true || W.jkCzeka === true)); powiedz(); }
    else if (d.type === 'portret?' || d.type === 'praca-zmiana' || d.type === 'praca-calosc') przepusc(); // obraz do pracy i cudza zmiana w scenie: widać je od razu, choć gra stoi
  });
  addEventListener('resize', przepusc);
  addEventListener('pointerdown', function (e) { if (stoi && e.isTrusted) { stan(false); powiedz(); } }, true); // klik w grę rusza ją zawsze, nie czekając na nikogo
}

export const SKRYPT_POSTOJU = `(function(){var __name=function(f){return f};(${klientPostoju})();})();`;
export const WSTAWKA_POSTOJU = `<script id="jaskinia-postoj">${SKRYPT_POSTOJU.replace(/<\/script/gi, '<\\/script')}</script>`;
export const maZegar = (html) => /\b(?:requestAnimationFrame|setAnimationLoop|setInterval)\b/.test(html);
