// jk.praca: żywa praca po stronie narzędzia (22 XII 2026, Opus Code). Dom dokłada tę wstawkę tylko do kodu, który mówi jk.praca(.
// Autor pisze dwa słowa: na (pokaż stan) i zmien (zmień stan). Cofanie, pamięć po odświeżeniu, drugie okno na tę samą pracę,
// panel „Pod ręką”, kroki i połączenia z innym narzędziem przychodzą z tego, że stan leży w Jaskini, nie tutaj.
// Granica kroku: Jaskinia patrzy na rękę. Wszystko od naciśnięcia do puszczenia to jeden krok, a zmiany z klawiszy i kółka łączą się,
// póki idą jedna za drugą. Zmiana, przy której nie było ręki (animacja, zegar), nie jest krokiem człowieka i Ctrl+Z jej nie liczy.
// Zgodność: strona Jaskini jest jedynym miejscem, które układa kolejność. Narzędzie zmienia u siebie od razu; gdy w tej samej chwili
// ktoś inny ruszył pracę, bierze stan od nowa i powtarza na nim swoje funkcje.
import { silnikPracy } from '../public/praca-zywa.mjs';

export function klientPracy(S) {
  var jk = window.jk; if (!jk || jk.praca) return;
  var gest = 1, trzyma = false, ost = 0, ostN = null, reka = 0, prace = [];
  function dotyk() { reka = Date.now(); }
  // „ręka jest u mnie”: przejścia z ramki do ramki strona nad nimi nie widzi, a od niego zależy, na co patrzy „Pod ręką” i co cofa Ctrl+Z
  addEventListener('pointerdown', function () { gest++; trzyma = true; dotyk(); jk.mow('praca', { co: 'dotyk' }); }, true);
  function puszcza() { dotyk(); if (trzyma) setTimeout(function () { trzyma = false; gest++; }, 0); }
  ['pointerup', 'pointercancel', 'blur'].forEach(function (n) { addEventListener(n, puszcza, true); });
  ['keydown', 'wheel', 'input', 'change', 'drop', 'paste'].forEach(function (n) { addEventListener(n, dotyk, { capture: true, passive: true }); });
  function ciag(n) { var t = Date.now(); if (!trzyma && (t - ost > 700 || n !== ostN)) gest++; ost = t; ostN = n; return 'g' + gest; }
  function zamroz(x) { if (x !== null && typeof x === 'object' && !Object.isFrozen(x) && /^\[object (Object|Array)\]$/.test(Object.prototype.toString.call(x))) { Object.freeze(x); for (var k in x) zamroz(x[k]); } return x; }
  function kopia(x) { return typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x)); }
  // „jestem gotowy, można mnie pokazać”: zaraz po pierwszym rysowaniu; podmiana wersji w otwartym oknie czeka właśnie na to
  var witam = false; function witaj(o) { if (witam) return; witam = true; jk.mow('hello', { name: (o && o.nazwa) || document.title || 'Okno', version: '1' }); }
  function blad(x) { jk.mow('blad', { tekst: String((x && x.message) || x).slice(0, 300) }); }

  jk.praca = function (o) {
    o = typeof o === 'string' ? { ktora: o } : o || {};
    var P = { klucz: null, stan: null, nazwa: null, opis: {}, laczy: [], krokow: 0, cofnietych: 0 }, sl = [], w = 0, lot = 0, brudne = false, odnawia = false, powtorz = [];
    function mow(i) { sl.slice().forEach(function (f) { try { f(P.stan, i); } catch (x) { blad(x); } }); }
    function wez(d) { P.klucz = d.klucz; P.stan = zamroz(d.stan === undefined ? null : d.stan); P.nazwa = d.nazwa || null; P.opis = d.opis || {}; P.laczy = d.laczy || []; P.krokow = d.krokow || 0; P.cofnietych = d.cofnietych || 0; w = d.w || 0; }
    function pyt(co, d) { var m = { co: co, klucz: P.klucz }; for (var k in d || {}) m[k] = d[k]; return jk.pytaj('praca', m); }
    // Stan od nowa. Póki idzie, nic stąd nie wychodzi: zmiana wysłana w tej chwili weszłaby w Jaskini, a tutaj znikłaby pod stanem, który
    // jej jeszcze nie zna (złapał to test zderzeń). Czeka więc w `powtorz` i idzie zaraz po nim.
    function odNowa() {
      if (odnawia) return; odnawia = true;
      return pyt('stan').then(function (d) {
        var p = powtorz; powtorz = []; wez(d); brudne = odnawia = false; p.forEach(function (x) { if (x.klucz === P.klucz) zrob(x); }); mow({ moja: false, calosc: true });
      }, function () { odnawia = false; setTimeout(odNowa, 1000); });
    }
    function zrob(x) {
      var n; if (typeof x.f === 'function') { n = kopia(P.stan); x.f(n); } else n = kopia(x.f);
      var l = S.roznica(P.stan, n); if (!l.length) return false;
      P.stan = zamroz(S.zastosuj(P.stan, l)); x.klucz = P.klucz;
      if (odnawia) { powtorz.push(x); return true; }
      lot++;
      pyt('zmien', { latka: l, w: w, nazwa: x.nazwa, ciag: x.ciag, samo: x.samo }).then(function (r) {
        if (x.klucz !== P.klucz) return; // panel patrzy już na inną pracę
        if (r.nieaktualne) { powtorz.push(x); brudne = true; } else { w = Math.max(w, r.w); P.krokow = r.krokow; P.cofnietych = r.cofnietych; }
      }, function (e) { brudne = true; blad('praca: ' + e.message); }).then(function () { lot--; if (!lot && brudne) return odNowa(); });
      return true;
    }
    P.zmien = function (a, b, c) { // zmien('nazwa kroku', s => { s.moc = 2 }) | zmien(s => { … }) | zmien('nazwa', nowyStan)
      var bez = typeof a === 'function' || (a !== null && typeof a === 'object'), nazwa = typeof a === 'string' ? a : null, f = bez ? a : b, op = (bez ? b : c) || {};
      if (typeof f !== 'function' && (f === null || typeof f !== 'object')) { blad('p.zmien: podaj funkcję, która zmienia stan, albo cały nowy stan'); return false; }
      if (!P.klucz) return false;
      var x = { nazwa: nazwa, f: f, ciag: op.krok ? 'k' + op.krok : ciag(nazwa), samo: !trzyma && Date.now() - reka > 1500 };
      var tak = zrob(x); if (tak) mow({ moja: true }); return tak;
    };
    P.na = function (f) { sl.push(f); if (P.klucz) { try { f(P.stan, { start: true }); } catch (x) { blad(x); } setTimeout(function () { witaj(o); }, 0); } return P; };
    P.cofnij = function (d) { return pyt('cofnij', d); };
    P.ponow = function () { return pyt('ponow'); };
    P.kroki = function () { return pyt('kroki'); };
    P.adres = function (s) { return S.adres(P.stan, s); };
    P.znajdz = function (a) { return S.znajdz(P.stan, a); };
    P.polacz = function (od, adres) { return pyt('polacz', { od: od, adres: adres }); };
    P.rozlacz = function (adres) { return pyt('rozlacz', { adres: adres }); };
    P._zmiana = function (d) {
      if (d.klucz !== P.klucz || odnawia) return; // co przyszło przed stanem, jest już w nim
      if (lot || d.w !== w + 1) { brudne = true; if (!lot) odNowa(); return; }
      P.stan = zamroz(S.zastosuj(P.stan, d.latka)); w = d.w; P.krokow = d.krokow; P.cofnietych = d.cofnietych;
      mow({ moja: false, kto: d.kto, krok: d.krok, cofa: !!d.cofa });
    };
    P._inna = function (d) { if (o.ktora === 'pod-reka') { powtorz = []; brudne = false; wez(d); mow({ moja: false, inna: true }); } };
    P._calosc = function (d) { if (d.klucz === P.klucz && !lot && !odnawia) { wez(d); mow({ moja: false, calosc: true }); } };
    prace.push(P);
    return pyt('otworz', { ktora: o.ktora || null, nazwa: o.nazwa, poczatek: o.poczatek, opis: o.opis }).then(function (d) { wez(d); mow({ start: true }); setTimeout(function () { witaj(o); }, 600); return P; });
  };
  [['praca-zmiana', '_zmiana'], ['praca-inna', '_inna'], ['praca-calosc', '_calosc']].forEach(function (x) { jk.na(x[0], function (d) { prace.forEach(function (p) { p[x[1]](d); }); }); });
}

// __name dokłada pakowacz Workera do nazwanych funkcji; w ramce narzędzia go nie ma
export const SKRYPT_PRACY = `(function(){var __name=function(f){return f};(${klientPracy})((${silnikPracy})())})();`;
export const WSTAWKA_PRACY = `<script id="jaskinia-praca">${SKRYPT_PRACY.replace(/<\/script/gi, '<\\/script')}</script>`;
export const maPrace = (html) => /\bjk\.praca\(/.test(html);
