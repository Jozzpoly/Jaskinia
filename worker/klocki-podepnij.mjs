// jk.podepnij: gra, która już jest, dostaje suwaki, kroki, cofanie, pamięć, link i rękę agenta bez przepisywania jej kodu (24 XII 2026, Opus Code).
// Jozz, 24 XII 2026: „integracja innych gier i projektuw z jaskinią, tak aby poprostu podłączać to co juz jest”. Do tego dnia gra pod własnym adresem
// mówiła słowa pracy sama: JV Web ma na to około 1450 wierszy, więc z trzynastu gier spod „Zagraj” umiała to jedna.
// Gra dalej trzyma swoje liczby tam, gdzie je trzymała. Ten kawałek je czyta i wpisuje, a scena (jk.praca, klocki-praca.mjs) jest ich odbiciem:
//   jk.podepnij()                         suwaki, przełączniki, barwy i listy wyboru, które gra ma na swojej stronie
//   jk.podepnij('#panel')                 tylko te z jednego miejsca
//   jk.podepnij(nastawy)                  liczby, przełączniki i barwy z obiektu
//   jk.podepnij(() => postac, { opis })   to samo z żywego obiektu; funkcja, bo po „od nowa” gra często robi nowy, i bo może go jeszcze nie być
// Dwie drogi, jeden kod: dom wkłada go do gry, która leży u niego (klocki-goscia.mjs), a gra pod własnym adresem bierze plik /jaskinia/jk.js.
import { SKRYPT_PRACY } from './klocki-praca.mjs';
import { SKRYPT_POSTOJU } from './klocki-postoj.mjs';

export function klientPodepnij() {
  var jk = window.jk; if (!jk || jk.podepnij || !jk.praca) return;
  function prosta(v) { return typeof v === 'boolean' || (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && v.length <= 200); }
  function grupa(x) { return x !== null && typeof x === 'object' && !Array.isArray(x) && !x.nodeType; }
  function wez(o, s) { for (var i = 0; i < s.length; i++) { if (o === null || o === undefined) return undefined; o = o[s[i]]; } return o; }
  function wpisz(o, s, v) { for (var i = 0; i < s.length - 1; i++) { if (o[s[i]] === null || typeof o[s[i]] !== 'object') o[s[i]] = {}; o = o[s[i]]; } o[s[s.length - 1]] = v; }
  function rowne(a, b) { return a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))); }
  function blad(x) { jk.mow('blad', { tekst: 'jk.podepnij: ' + String((x && x.message) || x).slice(0, 260) }); }
  function czekaj(f) { return new Promise(function (ok) { (function pytaj() { var x = f(); if (x) ok(x); else setTimeout(pytaj, 200); })(); }); }

  // () => ({ postac, swiat }) składa się przy każdym pytaniu od nowa, a obiekty w środku są te same
  function tenSam(a, b) { if (a === b) return true; if (!grupa(a) || !grupa(b) || Object.getPrototypeOf(a) !== Object.prototype) return false; var k = Object.keys(a); return k.length > 0 && k.length === Object.keys(b).length && k.every(function (x) { return a[x] === b[x] && grupa(a[x]); }); }

  // Liczby w obiekcie gry. Z opisem: te, które autor nazwał. Bez opisu: wszystkie proste pola, także w grupach
  function zObiektu(skad, opis) {
    var mowil = false, daj = typeof skad === 'function' ? function () { try { return skad() || null; } catch (e) { return null; } } : function () { return skad; }; // gra może jeszcze nie mieć postaci
    var ZYJE = /^(x|y|z|vx|vy|vz|vel\w*|pos\w*|predkosc[XYZ]|hp|zycie|health|score|wynik|punkty|points|czas|time|timer|t|dt|fps|frame|klatka|tick|amunicja|ammo|lives|exp|xp|gold|kasa|coins|onGround|naZiemi|grounded|alive|zyje|dead|paused|pauza)$/; // bez opisu: to stan gry, nie nastawa
    function wszystkie(o, s, l) { Object.keys(o).forEach(function (k) { var v = o[k], t = s.concat(k); if (/[.]/.test(k) || ZYJE.test(k) || l.length >= 300) return; if (prosta(v)) l.push(t); else if (grupa(v) && s.length < 3 && Object.getPrototypeOf(v) === Object.prototype) wszystkie(v, t, l); }); return l; }
    return {
      teraz: daj,
      pola: function () {
        var o = daj(), l = opis ? Object.keys(opis).map(function (k) { return k.split('.'); }).filter(function (s) { var v = wez(o, s); if (!prosta(v) && !grupa(v) && !mowil) { mowil = true; blad('w grze nie ma pola „' + s.join('.') + '” (liczba, przełącznik, barwa albo krótki tekst)'); } return prosta(v); }) : wszystkie(o, [], []);
        return l.map(function (s) { return { s: s, daj: function () { return wez(daj(), s); }, wez: function (v) { var x = daj(); if (x) wpisz(x, s, v); } }; });
      },
      opis: function () { return opis || {}; },
      // miejsce, prędkość, życie: nie są nastawami, ale po nich widać, że gra zaczęła od nowa
      reszta: function () { var x = {}, n = 0; (function idz(q, s, g) { Object.keys(q).forEach(function (k) { if (n >= 300) return; var v; try { v = q[k]; } catch (e) { return; } if (typeof v === 'number' || typeof v === 'boolean') { x[s + k] = v; n++; } else if (g < 3 && v && typeof v === 'object' && !v.nodeType && (!g || Object.keys(v).length <= 8)) idz(v, s + k + '.', g + 1); }); })(daj() || {}, '', 0); return x; }
    };
  }

  // Kontrolki, które gra ma na swojej stronie. Zmiana ze sceny idzie do nich tak, jakby człowiek ruszył suwak: gra słyszy ją własnym kodem
  function zeStrony(co) {
    var RODZAJE = 'input[type=range],input[type=number],input[type=checkbox],input[type=color],input[type=radio],select', echo = false, poEl = new Map(), poKluczu = {};
    function korzen() { return !co ? document.body : typeof co === 'string' ? document.querySelector(co) : co; }
    function slowo(x) { return String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0142/g, 'l').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40); }
    function czysty(x) { return String(x || '').replace(/\s+/g, ' ').trim(); }
    // „Masa <output>120</output> kg <input>”: nazwa stoi przed liczbą, jednostka po niej
    function napis(el) {
      var a = el.getAttribute('aria-label') || el.title, l = (el.labels && el.labels[0]) || el.closest('label'), t = [], m;
      if (l) { var k = l.cloneNode(true); k.querySelectorAll('input,select,textarea,button,output,script,style').forEach(function (x) { x.replaceWith('\u0001'); }); t = k.textContent.split('\u0001').map(czysty).filter(Boolean); }
      else if (!a) { var obok = el.previousElementSibling || (el.parentElement && el.parentElement.previousElementSibling); t = [czysty(obok && !obok.matches(RODZAJE) ? obok.textContent : '')]; }
      var n = t[0] || czysty(a) || el.id || el.name || el.type, j = t[1] || '';
      if ((m = /^(.*?\D)[\s:=]*-?\d+(?:[.,]\d+)?\s*([^\s\d]{0,8})$/.exec(n))) { n = czysty(m[1]).replace(/[:=]$/, ''); j = j || m[2]; } // „Prędkość: 12 m/s” wpisana jednym napisem
      return { nazwa: n.replace(/\s*[:=]$/, '').slice(0, 60), jedn: j.length <= 8 ? j : '' };
    }
    function pole(el) {
      if (poEl.has(el)) return poEl.get(el);
      var radio = el.type === 'radio', dom = el.closest('fieldset,details'), g = dom && dom.querySelector('legend,summary'), gn = g ? czysty(g.textContent).slice(0, 60) : '', o = napis(el), k = slowo(radio ? el.name : el.id || el.name || o.nazwa) || 'pole';
      if (radio) { o.nazwa = (el.closest('[role=radiogroup]') && el.closest('[role=radiogroup]').getAttribute('aria-label')) || el.name || o.nazwa; o.jedn = ''; }
      var s = gn ? [slowo(gn) || 'grupa', k] : [k], id = s.join('.'), n = 2; while (poKluczu[id] && poKluczu[id].el.isConnected && !(radio && poKluczu[id].el.name === el.name)) { s[s.length - 1] = k + '_' + n++; id = s.join('.'); }
      if (radio && poKluczu[id] && poKluczu[id].el.isConnected) { poEl.set(el, poKluczu[id]); return poKluczu[id]; }
      if (poKluczu[id] && poKluczu[id].el.type === el.type) { poKluczu[id].el = el; poKluczu[id].nowa = true; poEl.set(el, poKluczu[id]); return poKluczu[id]; } // gra narysowała swój panel jeszcze raz: ta sama nastawa, tylko nowa kontrolka, i to też jest „od nowa”
      var f = { s: s, el: el, nazwa: o.nazwa, opis: { nazwa: o.nazwa }, grupa: gn && { k: s[0], nazwa: gn } };
      function radia() { return Array.prototype.filter.call((korzen() || document).querySelectorAll('input[type=radio]'), function (x) { return x.name === f.el.name; }); }
      if (el.type === 'range' || el.type === 'number') { if (el.min !== '') f.opis.od = Number(el.min); else if (el.type === 'range') f.opis.od = 0; if (el.max !== '') f.opis['do'] = Number(el.max); else if (el.type === 'range') f.opis['do'] = 100; if (Number(el.step) > 0) f.opis.krok = Number(el.step); if (o.jedn) f.opis.jedn = o.jedn; if (el.defaultValue !== '') f.opis.domyslna = Number(el.defaultValue); }
      else if (el.tagName === 'SELECT') f.opis.wybor = Array.prototype.map.call(el.options, function (x) { return [x.value, czysty(x.textContent)]; });
      else if (radio) f.opis.wybor = radia().map(function (x) { return [x.value, napis(x).nazwa]; });
      f.daj = function () { var e = f.el; if (radio) { var w = radia().filter(function (x) { return x.checked; })[0]; return w ? w.value : undefined; } return e.type === 'checkbox' ? e.checked : e.type === 'range' || e.type === 'number' ? (e.value === '' ? undefined : Number(e.value)) : e.value; };
      f.wez = function (v) {
        var e = f.el; if (radio) { e = radia().filter(function (x) { return x.value === String(v); })[0]; if (!e || e.checked) return; }
        echo = true;
        try {
          if (radio || e.type === 'checkbox') { if (e.checked !== !!v || radio) e.click(); }
          else { var d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value'); if (d && d.set) d.set.call(e, String(v)); else e.value = String(v); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }
        } finally { echo = false; }
      };
      poEl.set(el, f); poKluczu[id] = f; return f;
    }
    var opisy = {};
    return {
      teraz: korzen,
      rosnie: true, // panel gry bywa rysowany po kawałku: nowe kontrolki dochodzą w biegu
      odswiez: function () { if (Object.keys(poKluczu).some(function (k) { return !poKluczu[k].el.isConnected; })) this.pola(); }, // od razu, a nie przy przeglądzie co sekundę: inaczej wynik zależałby od klatek na sekundę
      pola: function () {
        var k = korzen(), byly = {}, l = []; if (!k) return l;
        k.querySelectorAll(RODZAJE).forEach(function (el) {
          if (el.closest('[data-jk-pomin]')) return; var f = pole(el), id = f.s.join('.'); if (byly[id]) return; byly[id] = 1;
          if (f.daj() === undefined) return; opisy[id] = f.opis; if (f.grupa) opisy[f.grupa.k] = { nazwa: f.grupa.nazwa }; l.push(f);
        });
        return l;
      },
      opis: function () { return opisy; },
      slucha: function (f) { ['input', 'change'].forEach(function (n) { document.addEventListener(n, function (e) { if (!echo && poEl.has(e.target)) f(poEl.get(e.target)); }, true); }); }
    };
  }

  // Strona to jedna scena. Drugie podepnij (postać osobno, potwory osobno: tak podłączyła Coopege ślepa ręka) dokłada swoje liczby do tej samej, w grupie ze swoją nazwą
  var glowne = null, ile = 0, grupy = {}, scena = null, zdania = [], mowione; // zdania: na co jeszcze czeka każde podepnij z osobna; panel dostaje pierwsze niepuste
  function grupaDla(o, nr) { if (!nr) return []; var k = String(o.nazwa || 'grupa ' + (nr + 1)).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0142/g, 'l').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'grupa' + (nr + 1); while (grupy[k]) k += '_'; grupy[k] = true; return [k]; }

  jk.podepnij = function (skad, o) {
    o = o || {}; var nr = ile++, wGrupie = grupaDla(o, nr); if (!nr) glowne = o; var znam = ['nazwa', 'format', 'czyta', 'opis', 'poZmianie', 'sygnaly', 'odNowa', 'widok', 'zaWczesnie'], obce = Object.keys(o).filter(function (k) { return znam.indexOf(k) < 0; }), zeStr = skad === undefined || skad === null || typeof skad === 'string' || !!skad.nodeType;
    if (obce.length) blad('nie znam pól: ' + obce.join(', ') + '; znam: ' + znam.join(', '));
    var Z = zeStr ? zeStrony(skad) : zObiektu(skad, o.opis), pola = [], znane = {}, pierwsze = {}, domy = {}, zywe = {}, wylaczone = {}, twarde = {}, P = null, ostatni = null, reszta = {}, kiedyReszta = 0, wlasne = {}, rekaPola = {}, wcisniety = 0, nacisniete = '';
    function sc(f) { return wGrupie.concat(f.s); } // gdzie ta liczba stoi w scenie
    function id(f) { return sc(f).join('.'); }
    function poczatek(l) { var x = {}; l.forEach(function (f) { wpisz(x, sc(f), f.daj()); }); return x; }
    function opis() { // opis autora poprawia nazwy, które gra ma na stronie
      var x = {}, a = Z.opis(), b = o.opis || {}, przed = wGrupie.length ? wGrupie[0] + '.' : ''; if (przed) x[wGrupie[0]] = { nazwa: o.nazwa || 'Grupa ' + (nr + 1) };
      Object.keys(a).forEach(function (k) { x[przed + k] = a[k]; }); if (zeStr) Object.keys(b).forEach(function (k) { x[przed + k] = Object.assign({}, x[przed + k], b[k]); });
      if (!zeStr) pola.forEach(function (f) { var k = id(f), v = domy[k]; if (prosta(v) && (x[k] || {}).domyslna === undefined) x[k] = Object.assign({}, x[k], { domyslna: v }); }); // od czego gra zaczyna: panel wie wtedy, co zmienił, umie oddać początek, a skala szerokiego suwaka ma oparcie
      return x;
    }
    // „Od nowa”, „Retry” i R zaczynają bieg; „Domyślne”, zestaw i Q ustawiają liczby
    function coNacisnal(e) {
      if (!e) return ''; if (e.type === 'keydown') return /^(r|enter| |backspace|home)$/i.test(e.key || '') ? 'start' : 'klawisz'; var g = e.target && e.target.closest && e.target.closest('button,a,summary,label,[role=button]'), s = g ? (g.textContent || '') + ' ' + (g.title || '') + ' ' + (g.getAttribute('aria-label') || '') : ''; if (!g) return 'plotno';
      return /domy[śs]l|default|nastaw|ustawie|suwak|setting|slider|preset/i.test(s) ? 'guzik' : /od nowa|od pocz|nowa gra|nowy (bieg|start)|jeszcze raz|spr[óo]buj|pon[óo]w|restart|retry|reset|respawn|again|new game/i.test(s) ? 'start' : 'guzik';
    }
    // Krokiem jest to, co gra zmieniła od razu po naciśnięciu: w tej samej chwili albo w trzech następnych klatkach. Co zmieniła przedtem, zmieniła sama; trzymany klawisz niczego nie naciska
    function poNacisnieciu(ile) { zGry(true); if (ile) requestAnimationFrame(function () { setTimeout(function () { poNacisnieciu(ile - 1); }, 0); }); }
    ['pointerup', 'keydown'].forEach(function (n) { addEventListener(n, function (e) { if (e && e.repeat) return; nacisniete = coNacisnal(e); if (n === 'pointerup') { if (wcisniety) zGry(true); wcisniety = 0; } else zGry(false); setTimeout(function () { poNacisnieciu(3); }, 0); }, true); });
    addEventListener('pointerdown', function (e) { var t = e && e.target; zGry(false); wcisniety = t && t.tagName && t.tagName !== 'CANVAS' ? Date.now() : 0; }, true); // suwak, który gra narysowała sama (lil-gui): całe przeciągnięcie to jeden krok, po puszczeniu
    addEventListener('pointercancel', function () { wcisniety = 0; }, true);

    /* Czy gra zaczęła od nowa, czy to gracz wrócił tą liczbą do początku? Po samej liczbie tego nie widać, widać po reszcie obiektu: po „od nowa” naraz przeskakują miejsce,
       prędkość i czas, a po naciśnięciu klawisza biegną dalej. (Pierwszy pomysł, porównanie z początkiem zdjętym przy powitaniu, nie działał: gra biegnie już od chwili, więc jej
       początek był inny. Znalazła to ręka Fable, 24 XII.) */
    function zmierzReszte() {
      if (!Z.reszta) return; var t = Date.now(), dt = Math.max(16, t - kiedyReszta), n = Z.reszta(); kiedyReszta = t;
      Object.keys(n).forEach(function (k) { var v = +n[k], r = reszta[k]; if (!r) { reszta[k] = { v: v, t: 0 }; return; } var d = Math.abs(v - r.v) / dt; if (d) r.ile = (r.ile || 0) + 1; if (d) r.t = r.t ? r.t * 0.7 + Math.min(d, r.t * 2) * 0.3 : d; r.v = v; }); // t: jak szybko to zwykle biegnie
    }
    function przeskoczyla() { // null: poza nastawami nic tu nie żyje
      if (!Z.reszta) return null; var n = Z.reszta(), dt = Math.max(16, Date.now() - kiedyReszta), nasze = {}, zywych = 0, skoki = 0; pola.forEach(function (f) { nasze[f.s.join('.')] = 1; });
      Object.keys(reszta).forEach(function (k) { var r = reszta[k]; if (nasze[k] || !r.t || r.ile < 3 || !(k in n)) return; zywych++; /* ile: co zmieniło się raz (życie po wyborze klasy), jeszcze nie biegnie */ if (Math.abs(+n[k] - r.v) > r.t * dt * 4 + 1e-6) skoki++; }); return zywych ? skoki >= zywych / 2 : null;
    }
    function nowyBieg(l, zReki, t) {
      if (!l.every(function (f) { return rowne(f.daj(), pierwsze[id(f)]) || rowne(f.daj(), domy[id(f)]); })) return false; if (!zReki || l.some(function (f) { return f.nowa; })) return true; var p = przeskoczyla(); if (p !== null) return p;
      // Obiekt samych nastaw albo suwaki na stronie: zostaje to, co nacisnął. Guzik i klawisz mówią, po co są; bez słowa skok liczby do początku to nowy bieg tylko w obiekcie, bo na stronie suwaki wracają z jego woli
      if (l.every(function (f) { return t - (rekaPola[id(f)] || -1e9) < 3000; })) return false; return nacisniete === 'start' || (nacisniete === 'plotno' && !zeStr && l.some(function (f) { return typeof f.daj() === 'number'; }));
    }
    /* Wybór klasy, wczytany zapis: gra ustawia naraz kilka nastaw i resztę obiektu, ale na inne liczby niż na początku. Co on ustawił suwakiem, zostaje; resztę scena bierze od gry i od niej
       liczy się następny początek. Jozz, 25 XII, Coopege: „są suwaki, ale gra nie reaguje na zmiany”; prędkość 382 z ekranu klas wojownik zamieniał na swoje 130. Zestaw liczb w grze to
       co innego: reszta obiektu biegnie dalej, więc zestaw zostaje taki, jaki wybrał */
    function innyStart(l, zReki) {
      if (!zReki || zeStr || !Z.reszta || l.length < 2 || przeskoczyla() === false) return false; var n = Z.reszta(), nasze = {}, ruszone = 0; pola.forEach(function (f) { nasze[f.s.join('.')] = 1; });
      Object.keys(n).forEach(function (k) { var r = reszta[k]; if (!nasze[k] && r && +n[k] !== r.v) ruszone++; }); return ruszone >= 3;
    }
    // „od nowa” zrobiło nowy obiekt: dostaje te same nastawy
    function nowyObiekt() { var x = Z.teraz(); if (!x || tenSam(x, ostatni)) return false; ostatni = x; znane = {}; zmierzReszte(); doGry(P.stan); return true; }

    // scena → gra. Suwak gry potrafi wartość przyciąć: wtedy scena dowiaduje się, z czym gra naprawdę chodzi
    function doGry(s) {
      var ruszone = [], przyciete = [], bylo = {}; // bylo: ile gra miała przed zmianą, bo cecha bywa warta życia (Wytrzymałość w Coopege: 20 punktów za każdy krok)
      pola.forEach(function (f) { var k = id(f), v = wez(s, sc(f)), t = f.daj(); if (wylaczone[k] || !prosta(v)) return; if (!rowne(v, t)) { var przed = t; try { f.wez(v); } catch (e) { /* zamrożone: widać to po wartości */ } t = f.daj(); if (t === undefined) return; if (rowne(t, przed)) { if (!twarde[k]) { twarde[k] = true; blad('gra nie przyjmuje zmian pola „' + k + '” (zamrożone albo tylko do odczytu)'); } } else { ruszone.push(k); bylo[k] = przed; } if (!rowne(v, t)) przyciete.push([f, t]); } znane[k] = t; });
      if (ruszone.length && o.poZmianie) { try { o.poZmianie(ruszone, bylo); } catch (e) { blad(e); } }
      if (przyciete.length) setTimeout(function () { P.samo(function (x) { przyciete.forEach(function (q) { wpisz(x, sc(q[0]), q[1]); }); }); }, 0);
    }
    // gra → scena: ktoś ruszył jej własny guzik albo suwak. Co gra zmienia bez przerwy, nie jest nastawą i ze sceny schodzi
    function zGry(zReki) {
      var t = Date.now(); if (!P || !Z.teraz() || nowyObiekt() || (wcisniety && !zReki && t - wcisniety < 8000)) return; if (Z.odswiez) Z.odswiez(); zGryTeraz(t, !!zReki); zmierzReszte(); pola.forEach(function (f) { f.nowa = false; });
    }
    function zGryTeraz(t, zReki) {
      var l = pola.filter(function (f) { var k = id(f), v = f.daj(); return !wylaczone[k] && prosta(v) && !rowne(v, znane[k]); }); if (!l.length) return;
      if (nowyBieg(l, zReki, t)) { doGry(P.stan); return; }
      if (innyStart(l, zReki)) {
        var gry = l.filter(function (f) { return rowne(wez(P.stan, sc(f)), domy[id(f)]); }).map(function (f) { return [f, f.daj()]; }); l.forEach(function (f) { pierwsze[id(f)] = domy[id(f)] = znane[id(f)] = f.daj(); });
        if (gry.length) P.zmien('Nowy start', function (s) { gry.forEach(function (q) { wpisz(s, sc(q[0]), q[1]); }); }); doGry(P.stan); P.dopisz({ opis: opis() }).catch(blad); return; // odtąd początkiem są liczby tej klasy
      }
      if (zReki) l.forEach(function (f) { rekaPola[id(f)] = t; }); // co zmienia gracz, choćby dwadzieścia razy, jest nastawą
      var padly = zReki ? [] : l.filter(function (f) { var k = id(f), z = zywe[k] = (zywe[k] || []).filter(function (x) { return t - x < 30000; }); z.push(t); wlasne[k] = (wlasne[k] || 0) + 1; return z.length > 7 || z.filter(function (x) { return t - x < 4000; }).length > 5 || (!zeStr && !o.opis && wlasne[k] > 2); }); // bez opisu wystarczą trzy zmiany z samej gry
      if (padly.length) {
        padly.forEach(function (f) { wylaczone[id(f)] = true; }); l = l.filter(function (f) { return padly.indexOf(f) < 0; });
        if (o.opis) blad('pola ' + padly.map(id).join(', ') + ' gra zmienia sama, więc to nie nastawy; pokaż je przez sygnaly');
        P.samo(function (s) { padly.forEach(function (f) { var a = sc(f), g = wez(s, a.slice(0, -1)); if (g) delete g[a[a.length - 1]]; }); });
      }
      if (!l.length) return;
      var nowe = l.map(function (f) { var v = f.daj(); znane[id(f)] = v; return [f, v]; }), zmiana = function (s) { nowe.forEach(function (q) { wpisz(s, sc(q[0]), q[1]); }); };
      // Liczba, której on nie ruszył, a gra zmieniła sama (klasa wczytuje się pół sekundy po kliknięciu), ma nowy początek: „Wróć do” oddaje to, co gra miałaby bez jego ręki
      var bez = zReki || zeStr ? [] : nowe.filter(function (q) { return rowne(wez(P.stan, sc(q[0])), domy[id(q[0])]); });
      if (zReki) P.zmien(l.length === 1 ? (l[0].nazwa || (opis()[id(l[0])] || {}).nazwa || l[0].s[l[0].s.length - 1]) : null, zmiana); else P.samo(zmiana);
      if (bez.length) { bez.forEach(function (q) { domy[id(q[0])] = q[1]; }); P.dopisz({ opis: opis() }).catch(blad); }
    }
    function wPetli() {
      var tyk = 0, skan = 0; function czeka() { var n; try { n = o.zaWczesnie(); } catch (e) { n = null; } zdania[nr] = n ? String(n).slice(0, 140) : null; n = zdania.filter(Boolean)[0] || null; if (n !== mowione) { mowione = n; P.zaWczesnie(n).catch(function () {}); } }
      if (o.zaWczesnie) czeka(); // od razu, także gdy na nic nie czeka: strona Jaskini wie wtedy, że to okno już gra
      (function klatka() {
        requestAnimationFrame(klatka); ++tyk; if (o.zaWczesnie && tyk % 12 === 0) czeka(); if (!Z.teraz() || nowyObiekt()) return;
        if (tyk % 12 === 0) zGry(false);
        if (Z.rosnie && ++skan % 60 === 0) { var l = Z.pola().filter(function (f) { return pola.indexOf(f) < 0; }); if (l.length) { pola = pola.concat(l); P.dopisz({ poczatek: poczatek(l), opis: opis() }).then(function () { doGry(P.stan); }, blad); } }
      })();
      if (o.sygnaly) setInterval(function () { if (document.hidden) return; var v; try { v = o.sygnaly(); } catch (e) { return; } if (v) jk.mow('signals', { values: v }); }, 250);
      if (o.odNowa) jk.na('od-startu', function () { try { o.odNowa(); } catch (e) { blad(e); } });
    }
    // cisza, dopóki Jaskinia się nie odezwie: ta sama gra stoi też sama, pod swoim adresem
    return new Promise(function (ok) { jk.na('hi', ok); }).then(function () { return czekaj(function () { if (!Z.teraz()) return false; pola = Z.pola(); return pola.length > 0; }); }).then(function () {
      ostatni = Z.teraz(); pola.forEach(function (f) { znane[id(f)] = pierwsze[id(f)] = domy[id(f)] = f.daj(); }); zmierzReszte();
      if (scena) return scena.then(function (p) { return p.dopisz({ poczatek: poczatek(pola), opis: opis() }); });
      return scena = jk.praca({ nazwa: glowne.nazwa || String(document.title || '').split(/\s+[|\u2014\u2013\u00b7]\s+/)[0] || 'Gra', format: glowne.format, czyta: glowne.czyta, widok: glowne.widok, poczatek: poczatek(pola), opis: opis() });
    }).then(function (p) {
      P = p; p.na(function (s) { doGry(s); });
      if (Z.slucha) Z.slucha(function (f) { var v = f.daj(); if (pola.indexOf(f) < 0 || v === undefined || rowne(v, znane[id(f)])) return; znane[id(f)] = v; P.zmien(f.nazwa, function (s) { wpisz(s, sc(f), v); }); });
      wPetli(); return p;
    }).catch(function (e) { blad(e); return null; });
  };
}

export const SKRYPT_PODEPNIJ = `(function(){var __name=function(f){return f};(${klientPodepnij})();})();`;
export const WSTAWKA_PODEPNIJ = `<script id="jaskinia-podepnij">${SKRYPT_PODEPNIJ.replace(/<\/script/gi, '<\\/script')}</script>`;
export const maPodepnij = (html) => /\bjk\??\.podepnij\b/.test(html);

// Plik dla gry pod własnym adresem. Gra bierze go sama i tylko wtedy, gdy stoi w ramce: otwarta poza Jaskinią nie pyta naszego domu o nic i na nic nie
// czeka (ślepa ręka D, 24 XII: goła linijka <script src> kazałaby jej czekać na nas zawsze). Słowa okna są te same co w domu (skryptOkna), tylko idą
// wyłącznie do Jaskini, a nie do każdej strony, która wzięła grę w ramkę. W cudzej ramce zostaje samo jk.podepnij, które nic nie robi.
export const DOM_JASKINI = 'https://jaskinia.jozzpoly.workers.dev';
export function plikJk(skryptOkna) {
  const podmien = (t, a, b) => { if (t.split(a).length !== 2) throw new Error('jk.js: spodziewałem się dokładnie raz: ' + a); return t.replace(a, () => b); };
  const postoj = podmien(podmien(SKRYPT_POSTOJU, "stoi: stoi }, '*')", 'stoi: stoi }, DOKAD)'), 'e.source !== parent ||', 'e.source !== parent || e.origin !== DOKAD ||'); // gra czeka, gdy on pisze (klocki-postoj.mjs)
  const okno = podmien(podmien(skryptOkna, 'parent.postMessage(m,"*")', 'parent.postMessage(m,DOKAD)'), 'if(e.source!==parent||', 'if(e.source!==parent||e.origin!==DOKAD||');
  return `// Jaskinia dla gry, która stoi pod własnym adresem. Jedna linijka w kodzie gry:
//   if (parent !== window) import('${DOM_JASKINI}/jaskinia/jk.js').then(() => jk.podepnij(() => obiekt, { opis }), () => {});
// jk.podepnij() bez niczego bierze suwaki, które gra ma na swojej stronie. W cudzej ramce ten plik milczy. Cała umowa: ${DOM_JASKINI}/umowa-okna.
// Składa go tools/twarz-zbuduj.mjs z worker/klocki-*.mjs.
(function () {
  if (window.jk) return;
  var S = document.currentScript, DOM = S && S.src ? new URL(S.src).origin : ${JSON.stringify(DOM_JASKINI)}, nad = (location.ancestorOrigins && location.ancestorOrigins[0]) || '';
  var nasza = nad === DOM || /^https:\\/\\/([a-z0-9-]+-)?jaskinia\\.jozzpoly\\.workers\\.dev$/.test(nad) || /^http:\\/\\/(127\\.0\\.0\\.1|localhost)(:\\d+)?$/.test(nad);
  if (parent === window || (nad && !nasza)) { window.jk = { poza: true, podepnij: function () { return Promise.resolve(null); } }; return; }
  var DOKAD = nad || DOM;
${postoj}
${okno}
${SKRYPT_PRACY}
${SKRYPT_PODEPNIJ}
  if (document.readyState === 'complete') jk.mow('hello', { name: document.title || 'Gra', version: '', czekam: true }); // przyszedł po wczytaniu strony, więc powitanie Jaskini mogło już paść: prosi o nie jeszcze raz
})();
`;
}
