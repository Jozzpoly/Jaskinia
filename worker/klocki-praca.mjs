// jk.praca: żywa praca po stronie narzędzia (22 XII 2026, Opus Code). Dom dokłada tę wstawkę tylko do kodu, który mówi jk.praca(.
// Autor pisze dwa słowa: na (pokaż stan) i zmien (zmień stan). Cofanie, pamięć po odświeżeniu, drugie okno na tę samą pracę,
// panel „Pod ręką”, kroki i połączenia z innym narzędziem przychodzą z tego, że stan leży w Jaskini, nie tutaj.
// Granica kroku: Jaskinia patrzy na rękę. Wszystko od naciśnięcia do puszczenia to jeden krok, a zmiany z klawiszy i kółka łączą się,
// póki idą jedna za drugą. Co przyszło po geście bez ręki (rozpęd, wynik liczony w tle), należy do tego gestu.
// Maszyna (zegar, symulacja) mówi p.samo i nie robi kroków: Ctrl+Z jej nie widzi. Gdy autor o tym zapomni i pisze zegar przez p.zmien,
// zwykle poznajemy go sami (maszyna niżej).
// Zgodność: strona Jaskini jest jedynym miejscem, które układa kolejność. Narzędzie zmienia u siebie od razu; gdy w tej samej chwili
// ktoś inny ruszył pracę, bierze stan od nowa i powtarza na nim swoje funkcje.
import { silnikPracy } from '../public/praca-zywa.mjs';

export function klientPracy(S) {
  var jk = window.jk; if (!jk || jk.praca) return;
  var gest = Date.now(), trzyma = false, ost = 0, ostN = null, reka = 0, klawisze = false, bezRekiOd = 0, maszynowe = {}, odpowiada = false, rozkaz = false, skad = null, ciagnie = false, pisze = false, prace = [];
  function dotyk() { reka = Date.now(); bezRekiOd = 0; }
  // czy właśnie teraz obsługujemy ruch człowieka: przeglądarka sama mówi, w jakim zdarzeniu jesteśmy. Tyknięcie zegara w środku pociągnięcia nie
  // jest w żadnym, a najechanie bez wciśniętego guzika nie jest ruchem
  function wReku() { if (rozkaz) return true; var e = window.event; return !!e && e.isTrusted !== false && /^(pointer|mouse|touch|key|click|dblclick|auxclick|contextmenu|wheel|input|beforeinput|change|drag|drop|paste|cut|submit)/.test(e.type) && !(/^(pointer|mouse)(move|over|enter|out|leave)$/.test(e.type) && !e.buttons); }
  // „ręka jest u mnie”: przejścia z ramki do ramki strona nad nimi nie widzi, a od niego zależy, na co patrzy „Pod ręką” i co cofa Ctrl+Z
  addEventListener('pointerdown', function (e) { gest++; trzyma = true; skad = e; ciagnie = pisze = false; klawisze = false; dotyk(); jk.mow('praca', { co: 'dotyk' }); }, true);
  function puszcza() { dotyk(); if (trzyma) setTimeout(function () { trzyma = false; }, 0); }
  ['pointerup', 'pointercancel'].forEach(function (n) { addEventListener(n, puszcza, true); });
  // puszczenie poza oknem przeglądarki tu nie dochodzi: poznajemy je po ruchu bez wciśniętego guzika. Nie po „blur”: klawiatura potrafi przejść
  // z ramki do ramki w środku pociągnięcia i jeden gest stawał się dwoma krokami (ręka, 22 XII)
  addEventListener('pointermove', function (e) { if (trzyma) { if (e.buttons) { if (!(Math.hypot(e.clientX - skad.clientX, e.clientY - skad.clientY) < 3)) ciagnie = true; dotyk(); } else puszcza(); } }, true);
  // Ctrl+Z i inne skróty nie są gestem w tym narzędziu: po nich dalej trwa to, co było (echo cofniętego nie może wyglądać jak nowy ruch)
  // Rzecz z sąsiedniego okna przychodzi bez pointerdown w tym oknie. Dwa takie
  // puszczenia są dwoma gestami, nawet gdy strona przekazuje oba przez dispatchEvent.
  addEventListener('drop', function () { dotyk(); gest++; klawisze = false; }, { capture: true, passive: true });
  ['keydown', 'wheel', 'input', 'change', 'paste'].forEach(function (n) { addEventListener(n, function (e) { if (n === 'keydown' && (e.ctrlKey || e.metaKey)) return; dotyk(); if (!trzyma && !klawisze) { klawisze = true; gest++; } }, { capture: true, passive: true }); });
  function ciag(n) { if (wReku()) { var t = Date.now(); if (!trzyma && (t - ost > 700 || n !== ostN)) gest++; ost = t; ostN = n; } return 'g' + gest; }
  // guzik w nagłówku okna, pozycja menu i odpowiedź na pytanie to też ręka, tylko przychodzi wiadomością od Jaskini
  function polecenie() { gest++; klawisze = false; dotyk(); rozkaz = true; setTimeout(function () { rozkaz = false; }, 0); }
  jk.na('narzedzie', polecenie);
  // Kliknął w sąsiednim oknie, a ono otworzyło to („Maluj” przy modelu na wyspie, 27 XII): co to okno zrobi w odpowiedzi, dalej jest jego klikiem. Bez tego wczytany model był krokiem maszyny, a dom go nie wziął i zniknął po ćwierć sekundy
  jk.na('otwarte-z', function (d) { if (d && d.reka) polecenie(); });
  var pytaj = jk.pytaj; jk.pytaj = function (t) { var q = pytaj.apply(jk, arguments); return t === 'menu' || t === 'ask' ? q.then(function (x) { polecenie(); return x; }) : q; };
  function miejsce(o) { return o.s.map(function (k) { return typeof k === 'number' ? '*' : k; }).join('.') + ('i' in o ? '[]' : ''); }
  // Czy tę zmianę zrobiła maszyna, choć autor napisał p.zmien. Mylimy się na korzyść ręki: krok, w którym utknęło parę tyknięć, dalej się cofa, a
  // miasto, które rośnie po kliknięciu przez kilkanaście sekund, musi zniknąć całe. Maszyną jest więc to, co pisze, zanim ktokolwiek tu coś ruszył;
  // co przyszło w odpowiedzi na cudzą zmianę (przeliczona suma); co idzie bez ręki dłużej niż 20 s; i każde miejsce już tak poznane, póki tyka dalej.
  function maszyna(l) {
    if (wReku()) { pisze = true; l.forEach(function (o) { delete maszynowe[miejsce(o)]; }); return false; }
    var t = Date.now(), m = l.map(function (o) { var k = miejsce(o), x = maszynowe[k] || (maszynowe[k] = { n: 0, t: t }); if (t - x.t > 3000) x.n = 0; return x; });
    var znane = m.every(function (x) { return x.n > 2; }); if (trzyma && !znane) pisze = true;
    // ciągnie, a w tym geście nikt nie pisze z ręki osobno: pewnie jedna pętla rusza i fizykę, i to, co on trzyma. Wtedy to jego ruch
    var tak = odpowiada || (znane && (!trzyma || pisze || !ciagnie));
    if (!tak && !trzyma) { if (!reka) tak = true; else if (!bezRekiOd) bezRekiOd = t; else tak = t - bezRekiOd > 20000; }
    m.forEach(function (x) { if (tak && !odpowiada) x.n++; x.t = t; });
    return tak;
  }
  function zamroz(x) { if (x !== null && typeof x === 'object' && !Object.isFrozen(x) && /^\[object (Object|Array)\]$/.test(Object.prototype.toString.call(x))) { Object.freeze(x); if (Array.isArray(x)) for (var i = 0; i < x.length; i++) { var e = x[i]; if (e !== null && typeof e === 'object' && !Object.isFrozen(e)) zamroz(e); } else for (var k in x) zamroz(x[k]); } return x; }
  function kopia(x) { return typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x)); }
  // „jestem gotowy, można mnie pokazać”: zaraz po pierwszym rysowaniu; podmiana wersji w otwartym oknie czeka właśnie na to
  var witam = false; function witaj(o, zeSceny) { if (witam === true || (zeSceny && witam)) return; witam = zeSceny ? 'scena' : true; jk.mow('hello', { name: (o && o.nazwa) || document.title || 'Okno', version: '1', umie: (o && o.umie) || [], programy: (o && o.programy) || [] }); }
  // stan to zwykły JSON: funkcja, data, Map albo liczba bez końca nie przejdzie przez granicę okna i nie wróci z pamięci, więc mówimy to od razu
  function sprawdz(k) {
    var v = this[k]; // nie drugi argument: data przychodzi w nim już jako napis
    if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint') throw new Error('w stanie jest ' + typeof v + ' („' + k + '”); stan to zwykły JSON');
    if (typeof v === 'number' && !isFinite(v)) throw new Error('w stanie jest ' + v + ' („' + k + '”); stan to zwykły JSON');
    if (v !== null && typeof v === 'object' && !/^\[object (Object|Array)\]$/.test(Object.prototype.toString.call(v))) throw new Error('w stanie jest ' + Object.prototype.toString.call(v).slice(8, -1) + ' („' + k + '”); stan to zwykły JSON');
    return v;
  }
  // rzecz ze stanu wzięta w p.zmien jest szkicem, nie zwykłym obiektem, a structuredClone szkiców nie zna; kto tak kopiuje, dostaje zwykłą kopię
  function zwykla(x) { return Array.isArray(x) ? x.map(zwykla) : x !== null && typeof x === 'object' && Object.prototype.toString.call(x) === '[object Object]' ? Object.keys(x).reduce(function (y, k) { y[k] = zwykla(x[k]); return y; }, {}) : x; }
  if (typeof structuredClone === 'function') { var prawdziwe = structuredClone; window.structuredClone = function (x, o) { try { return prawdziwe(x, o); } catch (e) { if (!e || e.name !== 'DataCloneError') throw e; return prawdziwe(zwykla(x), o); } }; }
  function blad(x) { jk.mow('blad', { tekst: String((x && x.message) || x).slice(0, 300) }); }

  jk.praca = function (o) {
    o = typeof o === 'string' ? { ktora: o } : o || {};
    // literówka w polu („poczatki”) inaczej przechodzi cicho i narzędzie startuje puste
    var znam = ['nazwa', 'poczatek', 'opis', 'format', 'czyta', 'widok', 'ktora', 'umie', 'programy', 'scena', 'zmieniam'], obce = Object.keys(o).filter(function (k) { return znam.indexOf(k) < 0; });
    if ('scena' in o && !(typeof o.scena === 'string' && /^[0-9a-z]{26}$/.test(o.scena))) return Promise.reject(new Error('jk.praca: scena to id pracy z domu (26 znaków), a przyszło: ' + JSON.stringify(o.scena))); // inaczej gra, która mapy jeszcze nie wybrała, dostałaby własną pracę i pisała po niej jak po mapie
    if (obce.length) blad('jk.praca: nie znam pól: ' + obce.join(', ') + '; znam: ' + znam.join(', '));
    var P = { klucz: null, stan: null, nazwa: null, opis: {}, laczy: [], krokow: 0, cofnietych: 0 }, zgoda = false, sl = [], w = 0, lot = 0, brudne = false, odnawia = false, powtorz = [], ktora = 0, wolno = true, spytam = 0, pytam = false, roznica = 0, od = {};
    P.teraz = function () { return Date.now() + roznica; }; // ta sama chwila dla wszystkich, którzy patrzą na scenę, choćby telefon się spieszył
    // od kiedy ta część jest taka, jaka jest (ms; null, gdy nie wiadomo): z tego i z p.teraz() świat liczy się u każdego tak samo i żyje, gdy nikt nie patrzy
    P.odKiedy = function (cz) { var t = null; cz = String(cz); for (var k in od) if ((k === cz || k.indexOf(cz + '/') === 0 || cz.indexOf(k + '/') === 0) && !(t >= od[k])) t = od[k]; return t; };
    P._kiedy = function (d) { if (d.klucz === P.klucz && d.kiedy) d.kiedy.forEach(function (k) { od[k] = d.chwila; }); };
    function mow(i) { var przed = odpowiada; odpowiada = !i.moja; sl.slice().forEach(function (f) { try { f(P.stan, i); } catch (x) { blad(x); } }); odpowiada = przed; }
    // maszyna (zegar, symulacja) rusza pracę z jednego okna naraz: dwa okna na jeden świat nie puszczają go dwa razy szybciej. Komu Jaskinia
    // odmówiła, ten patrzy i co sekundę pyta, czy tamto okno jeszcze żyje
    function moge() {
      if (!wolno && !pytam && Date.now() > spytam) { pytam = true; pyt('silnik').then(function (r) { wolno = r === true; }, function () {}).then(function () { pytam = false; spytam = Date.now() + 1000; }); }
      return wolno;
    }
    function wez(d) { if (o.ktora === 'pod-reka' && 'reka' in d) P.reka = d.reka || null; /* gra pod ręką, która nie ma suwaków: { nazwa, otwarta } */ if (d.klucz !== P.klucz) wolno = true; P.klucz = d.klucz; P.stan = zamroz(d.stan === undefined ? null : d.stan); P.nazwa = d.nazwa || null; P.opis = d.opis || {}; P.laczy = d.laczy || []; P.krokow = d.krokow || 0; P.cofnietych = d.cofnietych || 0; P.patrze = !!d.patrze || !!o.scena; if (o.scena) P.zmieniam = zgoda && !d.patrze; P.gosc = !!d.gosc; P.imie = d.imie || null; P.czekaNa = d.czekaNa || null; roznica = d.czas || 0; if (d.kiedy) od = d.kiedy; P.format = d.format || null; if (o.ktora === 'pod-reka' && 'widok' in d) P.widok = d.widok || {}; w = d.w || 0; }
    function pyt(co, d) { var m = { co: co, klucz: P.klucz }; for (var k in d || {}) m[k] = d[k]; return jk.pytaj('praca', m); }
    // Stan od nowa. Póki idzie, nic stąd nie wychodzi: zmiana wysłana w tej chwili weszłaby w Jaskini, a tutaj znikłaby pod stanem, który
    // jej jeszcze nie zna (złapał to test zderzeń). Czeka więc w `powtorz` i idzie zaraz po nim.
    function odNowa() {
      if (odnawia) return; odnawia = true;
      return pyt('stan').then(function (d) {
        var p = powtorz.sort(function (a, b) { return a.n - b.n; }); powtorz = []; wez(d); brudne = odnawia = false; p.forEach(function (x) { if (x.klucz === P.klucz) zrob(x); }); mow({ moja: false, calosc: true });
      }, function () { odnawia = false; setTimeout(odNowa, 1000); });
    }
    // stan po zmianie. Funkcja zmienia kopię wprost; kto woli oddać nowy stan (s => ({ ...s, moc: 2 })), też jest zrozumiany, ale tylko gdy
    // kopii nie ruszył i oddał całość: s => s.lista.splice(0, 1) też coś oddaje i nie może to stać się stanem.
    function poZmianie(f) {
      if (typeof f !== 'function') return kopia(f);
      var s = P.stan, w = S.szkic(s, f), n = w.nowy, r = w.oddane;
      if (r && typeof r.then === 'function') throw new Error('funkcja jest async, a stan zmienia się od razu; policz wszystko przed p.zmien, a w środku tylko wpisz wynik');
      if (r && typeof r === 'object' && !w.ten && s && typeof s === 'object' && Array.isArray(r) === Array.isArray(s) && !Array.isArray(s) && Object.keys(s).every(function (k) { return k in r; }) && !S.roznica(s, n).length) return kopia(r);
      return n;
    }
    function zrob(x) {
      var l; try { l = S.roznica(P.stan, poZmianie(x.f)); l.forEach(function (q) { var h = {}; h[q.s.length ? q.s[q.s.length - 1] : 'stan'] = 'i' in q ? q.w : q.j; JSON.stringify(h, sprawdz); }); } catch (e) { blad('p.zmien: ' + (e && e.message || e)); return false; }
      if (!l.length) return false;
      if (x.samo === null) { x.samo = maszyna(l); x.po = !x.samo && !wReku() && !trzyma; }
      if (x.samo && o.scena) { blad('p.zmien: cudzą scenę zmienia ręka, nie zegar gry'); return false; }
      if (x.samo && !moge()) return false;
      P.stan = zamroz(S.zastosuj(P.stan, l)); x.klucz = P.klucz; if (!x.n) x.n = ++ktora;
      if (odnawia || brudne) { powtorz.push(x); return true; } // wiadomo już, że stan stąd jest nieaktualny: ta zmiana wejdzie po tamtych, w swojej kolejności
      lot++;
      pyt('zmien', { latka: l, w: w, nazwa: x.nazwa, ciag: x.ciag, samo: x.samo, po: x.po }).then(function (r) {
        if (x.klucz !== P.klucz) return; // panel patrzy już na inną pracę
        if (r.nieSilnik) { wolno = false; spytam = Date.now() + 1000; brudne = true; } else if (r.nieaktualne) { powtorz.push(x); brudne = true; } else {
          w = Math.max(w, r.w); P.krokow = r.krokow; P.cofnietych = r.cofnietych;
          prace.forEach(function (q) { if (q !== P) q._zmiana({ klucz: P.klucz, latka: l, w: r.w, krokow: r.krokow, cofnietych: r.cofnietych, kto: 'ja', krok: x.nazwa }); }); // druga praca w tym samym oknie: strona Jaskini nie odsyła zmiany oknu, z którego przyszła
        }
      }, function (e) { brudne = true; blad('praca: ' + e.message); }).then(function () { lot--; if (!lot && brudne) return odNowa(); });
      return true;
    }
    P.wolno = function () { return !!P.zmieniam && Date.now() - reka < 9000; }; // czy cudzą scenę wolno zmienić w tej chwili: ręka była tu niedawno. Jaskinia liczy to sama (10 s), a gra pyta najpierw, żeby nie zdjąć klocka, którego mapa nie odda
    // Druga scena jest do czytania. Z zmieniam: true ręka w tym oknie może ją zmieniać (hak bierze klocek z mapy), a zegar gry nigdy; zgodę daje Jaskinia i mówi o niej P.zmieniam
    function tylkoCzytam(co) { if (!o.scena || (P.zmieniam && co === 'p.zmien')) return false; blad(co + ': tę scenę to okno tylko czyta; zmienia się ją tam, gdzie się ją buduje'); return true; }
    P.zmien = function (a, b, c) { // zmien('nazwa kroku', s => { s.moc = 2 }) | zmien(s => { … }) | zmien('nazwa', nowyStan)
      if (tylkoCzytam('p.zmien')) return false;
      // „tak” na zmianę, której Jaskinia na pewno nie weźmie, zostawiało grę z klockiem na haku i tym samym klockiem na mapie. O czym okno wie samo, to mówi od razu
      if (o.scena && !P.wolno()) { blad('p.zmien: cudzą scenę zmienia tylko to, co właśnie kliknięto albo naciśnięto w tym oknie'); return false; }
      var bez = typeof a === 'function' || (a !== null && typeof a === 'object'), nazwa = typeof a === 'string' ? a : null, f = bez ? a : b, op = (bez ? b : c) || {};
      if (typeof f !== 'function' && (f === null || typeof f !== 'object')) { blad('p.zmien: podaj funkcję, która zmienia stan, albo cały nowy stan'); return false; }
      if (!P.klucz) return false;
      var x = { nazwa: nazwa, f: f, ciag: op.krok ? 'k' + op.krok : ciag(nazwa), samo: null, po: false };
      var tak = zrob(x); if (tak) mow({ moja: true }); return tak;
    };
    P.samo = function (f) { // zegar, symulacja, dane z zewnątrz: zmiana, której nie zrobiła ręka, więc i nie krok
      if (tylkoCzytam('p.samo')) return false;
      if (typeof f !== 'function' && (f === null || typeof f !== 'object')) { blad('p.samo: podaj funkcję, która zmienia stan, albo cały nowy stan'); return false; }
      if (!P.klucz || !moge()) return false;
      var tak = zrob({ nazwa: null, f: f, ciag: null, samo: true, po: false }); if (tak) mow({ moja: true, samo: true }); return tak;
    };
    P.na = function (f) { sl.push(f); if (P.klucz) { try { f(P.stan, { start: true }); } catch (x) { blad(x); } if (!o.scena) setTimeout(function () { witaj(o); }, 0); } return P; };
    P.zamknij = function () { if (!o.scena) return Promise.resolve(false); var i = prace.indexOf(P); if (i >= 0) prace.splice(i, 1); sl = []; nasl = []; return pyt('zamknij'); }; // druga scena, której okno już nie potrzebuje
    P._klucz = function (d) { if (!o.scena || d.z !== P.klucz) return; powtorz = []; brudne = odnawia = false; wez(d); mow({ moja: false, calosc: true }); }; // ta sama scena pod nowym kluczem: ktoś otworzył ją obok, żeby budować
    P.cofnij = function (d) { return pyt('cofnij', d); };
    P.ponow = function () { return pyt('ponow'); };
    P.kroki = function () { return pyt('kroki'); };
    // Widok należy do okna, nie do pracy: kamera, zbliżenie, zaznaczenie. Drugie okno na tę samą pracę ma swój, wraca po odświeżeniu i nie jest krokiem.
    var zegarW = 0; P.widok = o.widok && typeof o.widok === 'object' ? kopia(o.widok) : {};
    P.patrz = function (x) { P.widok = Object.assign({}, P.widok, x); if (!zegarW) zegarW = setTimeout(function () { zegarW = 0; pyt('widok', { widok: P.widok }).catch(function () {}); }, 300); return P.widok; };
    // Drugie okno na tę samą scenę, z innym spojrzeniem: oczami klikniętego mieszkańca, z podnośnika na drogę. Tylko zaraz po kliknięciu w tym oknie.
    P.zostaw = function () { return pyt('zostaw'); }; // po kliknięciu: praca idzie do domu jak spod guzika w nagłówku, więc inne narzędzie może ją wziąć
    P.drugieOkno = function (widok, nazwa) { return pyt('drugie', { widok: widok || null, nazwa: nazwa || null }); };
    // Gdzie teraz jestem w tej pracy (kursor, postać): ulotne. Widzą to inne okna, urządzenia i ludzie, nic się nie zapisuje i nie robi kroków.
    var nasl = [], zegarT = 0, moje = null; P.obecni = [];
    function obecni() { nasl.slice().forEach(function (f) { try { f(P.obecni); } catch (x) { blad(x); } }); }
    P.tu = function (x) { moje = x; if (!zegarT && P.klucz) { zegarT = setTimeout(function () { zegarT = 0; if (moje !== undefined) { var m = moje; moje = undefined; P.tu(m); } }, 50); var m = moje; moje = undefined; jk.mow('praca', { co: 'gdzie', klucz: P.klucz, gdzie: m }); } };
    P.naObecnych = function (f) { nasl.push(f); pyt('obecni').then(function (l) { P.obecni = l || []; obecni(); }, function () {}); return P; };
    P._obecni = function (d) { if (d.klucz !== P.klucz) return; P.obecni = P.obecni.filter(function (q) { return q.o !== d.kto; }); if (d.gdzie) P.obecni.push(d.gdzie); obecni(); };
    // Tylko dla panelu, który patrzy na cudze prace („Pod ręką”): ta druga, porównywana (P.obok: { nazwa, stan } albo null), wartości na los i cztery wersje obok
    var obokN = []; P.obok = null; P.naObok = function (f) { obokN.push(f); pyt('obok').catch(function () {}); return P; };
    P._obok = function (d) { P.obok = d.obok || null; obokN.slice().forEach(function (f) { try { f(P.obok); } catch (x) { blad(x); } }); };
    P.wObok = function (s) { var z = P.obok ? S.znajdz(P.obok.stan, S.adres(P.stan, s)) : null; return z ? z.wartosc : undefined; };
    P.losuj = function (d) { return pyt('losuj', d); }; P.warianty = function (d) { return pyt('warianty', d); }; P.zestaw = function (nr, odloz) { return pyt('zestaw', { nr: nr, odloz: !!odloz }); };
    // nowa liczba w środku jazdy: ktoś dopisał ją do modułu z nastawami, a scena i suwaki mają ją bez wczytywania gry. Co już stoi, zostaje, jakie jest.
    // W p.stan jest od razu, bo następna klatka już z niej liczy; do sceny idzie, gdy wiadomo, że nowy moduł zostaje (okno umie go cofnąć, worker/moduly.mjs)
    function grupa(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
    function nowePola(s, x, dawne) { // czego scena nie ma, choć gra to już znała, tego ktoś się pozbył: nie wraca
      if (!grupa(s) || !grupa(x)) return s; var n = s, daj = function (k, v) { if (n === s) n = Object.assign({}, s); n[k] = v; };
      Object.keys(x).forEach(function (k) { var v; if (!(k in s)) { if (!(grupa(dawne) && k in dawne)) daj(k, kopia(zwykla(x[k]))); } else if ((v = nowePola(s[k], x[k], grupa(dawne) ? dawne[k] : undefined)) !== s[k]) daj(k, v); });
      return n;
    }
    P.dopisz = function (d) {
      var x = d || {}, obce = Object.keys(x).filter(function (k) { return k !== 'poczatek' && k !== 'opis'; }); if (o.scena || o.ktora === 'pod-reka') return Promise.reject(new Error('p.dopisz: to okno tylko patrzy na cudzą pracę'));
      if (obce.length) blad('p.dopisz: nie znam pól: ' + obce.join(', ') + '; znam: poczatek, opis');
      try { JSON.stringify(x.poczatek === undefined ? null : x.poczatek, sprawdz); } catch (e) { blad('p.dopisz, poczatek: ' + e.message); return Promise.reject(e); }
      var przed = P.stan, moj = P.stan = zamroz(nowePola(przed, x.poczatek, o.poczatek));
      return Promise.resolve(window.__jkModuly && window.__jkModuly.proba).then(function (zostaje) {
        if (zostaje === false) { if (P.stan === moj) P.stan = przed; return P; }
        o.opis = Object.assign({}, o.opis, x.opis); o.poczatek = nowePola(o.poczatek || {}, x.poczatek || {});
        return pyt('dopisz', { poczatek: zwykla(x.poczatek || {}), opis: zwykla(o.opis) }).then(function (r) { P.opis = r.opis || P.opis; return P; });
      });
    };
    // na co gra jeszcze czeka (wybór postaci, koniec wczytywania): panel mówi to nad suwakami, dopóki gra nie odda null. Tu i teraz, nie w scenie: zamknięta gra na nic nie czeka
    P.zaWczesnie = function (t) { return pyt('czeka', { na: t ? String(t).slice(0, 140) : null }); };
    P.adres = function (s) { return S.adres(P.stan, s); };
    P.znajdz = function (a) { return S.znajdz(P.stan, a); };
    P.polacz = function (od, adres) { return pyt('polacz', { od: od, adres: adres }); };
    P.rozlacz = function (adres) { return pyt('rozlacz', { adres: adres }); };
    P._zmiana = function (d) {
      P._kiedy(d);
      if (d.klucz !== P.klucz || odnawia) return; // co przyszło przed stanem, jest już w nim
      if (lot || d.w !== w + 1) { brudne = true; if (!lot) odNowa(); return; }
      P.stan = zamroz(S.zastosuj(P.stan, d.latka)); w = d.w; P.krokow = d.krokow; P.cofnietych = d.cofnietych;
      mow({ moja: false, kto: d.kto, krok: d.krok, cofa: !!d.cofa });
    };
    P._inna = function (d) { if (o.ktora === 'pod-reka' && (lot || odnawia) && d.klucz === P.klucz) { if ('reka' in d) P.reka = d.reka || null; brudne = true; return; } if (o.ktora === 'pod-reka') { powtorz = []; brudne = false; wez(d); mow({ moja: false, inna: true }); } };
    P._calosc = function (d) { if (d.klucz === P.klucz && !lot && !odnawia) { wez(d); mow({ moja: false, calosc: true }); } };
    prace.push(P);
    try { JSON.stringify(o.poczatek === undefined ? null : o.poczatek, sprawdz); } catch (e) { blad('jk.praca, poczatek: ' + e.message); return Promise.reject(e); }
    return pyt('otworz', { v: 1, ktora: o.ktora || null, nazwa: o.nazwa, poczatek: o.poczatek, opis: o.opis, format: o.format, czyta: o.czyta, scena: o.scena || null, zmieniam: o.zmieniam === true }).then(function (d) { zgoda = d.zmieniam === true; if (d.widok) P.widok = Object.assign({}, P.widok, d.widok); wez(d); mow({ start: true }); setTimeout(function () { witaj(o, !!o.scena); }, 600); return P; });
  };
  [['praca-zmiana', '_zmiana'], ['praca-inna', '_inna'], ['praca-calosc', '_calosc'], ['praca-obecni', '_obecni'], ['praca-kiedy', '_kiedy'], ['praca-obok', '_obok'], ['praca-klucz', '_klucz']].forEach(function (x) { jk.na(x[0], function (d) { prace.forEach(function (p) { p[x[1]](d); }); }); });
}

// __name dokłada pakowacz Workera do nazwanych funkcji; w ramce narzędzia go nie ma
export const SKRYPT_PRACY = `(function(){var __name=function(f){return f};(${klientPracy})((${silnikPracy})())})();`;
export const WSTAWKA_PRACY = `<script id="jaskinia-praca">${SKRYPT_PRACY.replace(/<\/script/gi, '<\\/script')}</script>`;
export const maPrace = (html) => /\bjk\.praca\(/.test(html);
