// Jaskinia dla gry, która stoi pod własnym adresem. Jedna linijka w kodzie gry:
//   if (parent !== window) import('https://jaskinia.jozzpoly.workers.dev/jaskinia/jk.js').then(() => jk.podepnij(() => obiekt, { opis }), () => {});
// jk.podepnij() bez niczego bierze suwaki, które gra ma na swojej stronie. W cudzej ramce ten plik milczy. Cała umowa: https://jaskinia.jozzpoly.workers.dev/umowa-okna.
// Składa go tools/twarz-zbuduj.mjs z worker/klocki-*.mjs.
(function () {
  if (window.jk) return;
  var S = document.currentScript, DOM = S && S.src ? new URL(S.src).origin : "https://jaskinia.jozzpoly.workers.dev", nad = (location.ancestorOrigins && location.ancestorOrigins[0]) || '';
  var nasza = nad === DOM || /^https:\/\/([a-z0-9-]+-)?jaskinia\.jozzpoly\.workers\.dev$/.test(nad) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(nad);
  if (parent === window || (nad && !nasza)) { window.jk = { poza: true, podepnij: function () { return Promise.resolve(null); } }; return; }
  var DOKAD = nad || DOM;
(function(){var __name=function(f){return f};(function klientPostoju() {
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
  function powiedz() { parent.postMessage({ jaskinia: 1, type: 'postoj', stoi: stoi }, DOKAD); }
  // Obraz stoi, ale nie znika: pas rozmowy zmienia wymiar okna, a płótno po zmianie wymiaru jest puste. Dwie klatki, bo gra bywa mierzona dopiero po układzie strony
  function przepusc() { if (!stoi) return; var juz = wolne > 0; wolne = 2; kolej.splice(0).forEach(function (b) { raf(b); }); if (!juz) raf(function licz() { if (--wolne > 0) raf(licz); }); }

  addEventListener('message', function (e) {
    var d = e.data; if (e.source !== parent || e.origin !== DOKAD || !d || d.jaskinia !== 1) return;
    if (d.type === 'postoj') { stan(d.stoi === true && W.jkCzeka !== false && (d.gra === true || W.jkCzeka === true)); powiedz(); }
    else if (d.type === 'portret?' || d.type === 'praca-zmiana' || d.type === 'praca-calosc') przepusc(); // obraz do pracy i cudza zmiana w scenie: widać je od razu, choć gra stoi
  });
  addEventListener('resize', przepusc);
  addEventListener('pointerdown', function (e) { if (stoi && e.isTrusted) { stan(false); powiedz(); } }, true); // klik w grę rusza ją zawsze, nie czekając na nikogo
})();})();
(function(){if(window.jk||parent===window)return;var n=0,znak=Math.random().toString(36).slice(2,7)+"-",cz={},sl={},ost={};function mow(t,d){var m={jaskinia:1,type:t};if(d)for(var k in d)if(k!=="jaskinia"&&k!=="type")m[k]=d[k];parent.postMessage(m,DOKAD);}function pytaj(t,d,ms){return new Promise(function(ok,zle){var id="jk"+znak+(++n);cz[id]=[ok,zle];var m={};if(d)for(var k in d)m[k]=d[k];m.id=id;mow(t,m);if(ms||!(t==="menu"||t==="ask"||t==="notatka"||t==="wgraj"))setTimeout(function(){if(cz[id]){delete cz[id];zle(new Error("skorupa nie odpowiedziała na "+t));}},ms||20000);});}function na(t,f){(sl[t]=sl[t]||[]).push(f);if(t==="zakryte")mow("umie",{umie:[t]});if(ost[t])try{f(ost[t])}catch(x){mow("blad",{tekst:String(x&&x.message||x).slice(0,300)})}}addEventListener("message",function(e){var d=e.data;if(e.source!==parent||e.origin!==DOKAD||!d||d.jaskinia!==1)return;if(d.type==="result"&&cz[d.id]){var c=cz[d.id];delete cz[d.id];if(d.ok)c[0](d.data);else c[1](new Error(d.error||"odmowa"));return;}if(d.type==="kontekst"||d.type==="restore"||d.type==="look"||d.type==="hi"||d.type==="otwarte-z")ost[d.type]=d;(sl[d.type]||[]).slice().forEach(function(f){try{f(d)}catch(x){mow("blad",{tekst:String(x&&x.message||x).slice(0,300)})}});});function gdzie(x){var g=window.__jkModuly&&window.__jkModuly.skad(x);return g?g+": ":""}addEventListener("error",function(e){if(/^ResizeObserver loop/.test(e.message||""))return;mow("blad",{tekst:(gdzie(e)+String(e.message||"błąd skryptu")).slice(0,300)});});addEventListener("unhandledrejection",function(e){var r=e.reason;mow("blad",{tekst:(gdzie(r)+String(r&&r.message||r)).slice(0,300)});});addEventListener("keydown",function(e){if(e.repeat)return;setTimeout(function(){if(e.defaultPrevented||e.jkPanel)return;var t=e.target,m=e.ctrlKey||e.metaKey,pisze=t&&(t.tagName==="INPUT"?!/^(range|checkbox|radio|color|button|submit|reset|file|image)$/.test(t.type):t.tagName==="SELECT"?!m:t.tagName==="TEXTAREA"||t.isContentEditable);if(e.key==="."&&m||e.key==="Escape"||e.code==="Space"&&m)return;if(pisze&&!(m&&/^[s,]$/i.test(e.key)))return;if(e.key.length>1&&!m&&!/^F\d/.test(e.key))return;mow("klawisz",{key:e.key,code:e.code,ctrl:e.ctrlKey,shift:e.shiftKey,alt:e.altKey,meta:e.metaKey});},0);});var zt=0,zo="",zw=0;function zel(x){return x?(x.nodeType===1?x:x.parentElement):null}function zpole(x){var el=zel(x);return !!(el&&el.closest&&el.closest("input,textarea,select,[contenteditable]"))}function zteraz(){clearTimeout(zt);var s=getSelection(),a=document.activeElement,t=s&&!s.isCollapsed&&s.rangeCount?String(s).slice(0,8000).replace(/\s+/g," ").trim().slice(0,4000):"";if(a&&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable))t="";if(t&&s&&(zpole(s.anchorNode)||zpole(s.focusNode)))t="";if(!t&&!zo)return;if(!t){zo="";mow("zaznaczenie",{tekst:""});return;}var r=s.getRangeAt(0).getBoundingClientRect();if(!r.width&&!r.height){if(zo){zo="";mow("zaznaczenie",{tekst:""});}return;}zo=t;mow("zaznaczenie",{tekst:t,x:r.left,y:r.top,w:r.width,h:r.height});}function zazn(){if(zw)return;clearTimeout(zt);zt=setTimeout(zteraz,120);}addEventListener("pointerdown",function(){zw=1;},true);function zpu(){if(!zw)return;zw=0;zazn();}addEventListener("pointerup",zpu,true);addEventListener("mouseup",zpu,true);addEventListener("pointercancel",zpu,true);addEventListener("blur",zpu);document.addEventListener("selectionchange",zazn);addEventListener("scroll",function(){if(zo)zazn();},true);addEventListener("keydown",function(e){if(e.key==="."&&(e.ctrlKey||e.metaKey)&&!e.repeat)zteraz();},true);window.jk={pytaj:pytaj,mow:mow,na:na,plik:function(id){return pytaj("read",{what:"plik",rzecz:String(id)},60000).then(function(d){return new Blob([d.bajty],{type:d.typ})})},wgraj:function(l,g){return Promise.all((l&&l.length!==undefined?Array.from(l):[l]).map(function(f){return f.arrayBuffer().then(function(b){return{nazwa:f.name||"",bajty:b}})})).then(function(p){return pytaj("wgraj",{pliki:p,x:g&&g.x,y:g&&g.y})})},skrytka:{daj:function(k){return pytaj("skrytka",{co:"daj",klucz:String(k)},15000).then(function(d){return d&&d.wartosc!==undefined?d.wartosc:null}).catch(function(){return null})},poloz:function(k,w){return pytaj("skrytka",{co:"poloz",klucz:String(k),wartosc:w},30000).then(function(d){return !!(d&&d.jest)}).catch(function(){return false})}},get kontekst(){return ost.kontekst||null}};})();
(function(){var __name=function(f){return f};(function klientPracy(S) {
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
})((function silnikPracy() {
  const ma = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const lista = Array.isArray, obiekt = (x) => Object.prototype.toString.call(x) === '[object Object]'; // nie po prototypie: ramka ma własny Object, a dane chodzą między ramkami
  const ciecie = (o) => ma(o, 'i');
  function rowne(a, b) {
    if (a === b) return true;
    if (lista(a)) return lista(b) && a.length === b.length && a.every((x, i) => rowne(x, b[i]));
    if (obiekt(a) && obiekt(b)) { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every((x) => ma(b, x) && rowne(a[x], b[x])); }
    return a !== a && b !== b;
  }

  // --- różnica -------------------------------------------------------------------------------------------------------
  function roznica(a, b, s = [], l = []) {
    if (a === b) return l;
    if (lista(a) && lista(b)) return roznicaList(a, b, s, l);
    if (obiekt(a) && obiekt(b)) {
      const ka = Object.keys(a), kb = Object.keys(b);
      ka.forEach((k, i) => { if (!ma(b, k)) l.push({ s: [...s, k], b: a[k], po: i ? ka[i - 1] : null }); });
      kb.forEach((k, i) => { if (ma(a, k)) roznica(a[k], b[k], [...s, k], l); else l.push({ s: [...s, k], j: b[k], po: i ? kb[i - 1] : null }); });
      return l;
    }
    if (!rowne(a, b)) l.push({ s, b: a, j: b });
    return l;
  }
  const kluczEl = (x) => (obiekt(x) && (typeof x.id === 'string' || typeof x.id === 'number') ? typeof x.id + x.id : null);
  // pary (i, j) elementów, które są tym samym elementem w obu listach, rosnąco w obu; początek i koniec, gdzie leżą te same obiekty, są pominięte
  function pary(a, b) {
    let p = 0, ka = a.length, kb = b.length; const w = [], ogon = [];
    // ten sam obiekt to ta sama rzecz: przy jednej zmianie w długiej liście prawie wszystko odpada tutaj, zanim ktokolwiek spyta o id
    while (p < ka && p < kb && a[p] === b[p]) p++;
    while (ka > p && kb > p && a[ka - 1] === b[kb - 1]) { ka--; kb--; }
    const od = p, koniec = [ka, kb], ia = a.slice(od, ka).map(kluczEl), ib = b.slice(od, kb).map(kluczEl);
    const zId = ia.length && ib.length && !ia.includes(null) && !ib.includes(null) && new Set(ia).size === ia.length && new Set(ib).size === ib.length;
    const te = zId ? (i, j) => ia[i - od] === ib[j - od] : (i, j) => rowne(a[i], b[j]);
    while (p < ka && p < kb && te(p, p)) { w.push([p, p]); p++; }
    while (ka > p && kb > p && te(ka - 1, kb - 1)) { ka--; kb--; ogon.push([ka, kb]); }
    ogon.reverse();
    const n = ka - p, m = kb - p;
    if (n && m && n * m <= 60000) { // najdłuższy wspólny ciąg w środku; większy środek idzie jednym cięciem
      const d = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = te(p + i, p + j) ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
      for (let i = 0, j = 0; i < n && j < m;) if (te(p + i, p + j)) { w.push([p + i, p + j]); i++; j++; } else if (d[i + 1][j] >= d[i][j + 1]) i++; else j++;
    }
    return { od, pary: [...w, ...ogon, koniec] };
  }
  function roznicaList(a, b, s, l) {
    const te = pary(a, b); let i = te.od, j = te.od;
    for (const [pi, pj] of te.pary) {
      const u = a.slice(i, pi), w = b.slice(j, pj);
      // tyle samo wyszło, ile weszło, i nie są to rzeczy z własnym id: to te same miejsca z inną treścią
      if (u.length && u.length === w.length && !(kluczEl(u[0]) && kluczEl(w[0]))) u.forEach((x, k) => roznica(x, w[k], [...s, i + k], l));
      else if (u.length || w.length) l.push({ s, i, u, w });
      if (pi < a.length && pj < b.length) roznica(a[pi], b[pj], [...s, pi], l);
      i = pi + 1; j = pj + 1;
    }
    return l;
  }

  // --- zastosowanie --------------------------------------------------------------------------------------------------
  function wstawKlucz(o, k, v, po) { // klucz wraca na swoje miejsce: kolejność bywa treścią (paleta, warstwy)
    if (ma(o, k)) { o[k] = v; return o; }
    if (po === undefined || (po !== null && !ma(o, po))) { o[k] = v; return o; }
    const w = {}; if (po === null) w[k] = v;
    for (const x of Object.keys(o)) { w[x] = o[x]; if (x === po) w[k] = v; }
    return w;
  }
  // Wiele kluczy jednej grupy naraz (wklejony obszar mapy, wypełnienie, mapa rosnąca o tysiące kolumn): to samo co pętla niżej klucz po kluczu, tylko że
  // kolejność kluczy trzyma lista, a grupa jest przepisywana raz, nie przy każdym nowym kluczu. Przedtem 2000 nowych kolumn w mapie z 36 tys. trwało 23 s
  // w pokoju i w każdej otwartej przeglądarce (Fable, 24 XII 2026). Grupa z kluczami-liczbami zostaje przy starej drodze: tam kolejność ustawia sam język.
  const HURT = 16, LICZBA = /^(0|[1-9]\d{0,9})$/;
  function wieleKluczy(x, wg) {
    const klucze = Object.keys(x); if (klucze.some((k) => LICZBA.test(k) || k === '__proto__')) return null;
    for (const k of wg.keys()) if (typeof k !== 'string' || LICZBA.test(k) || k === '__proto__') return null;
    return (glebiej, g) => {
      const w = new Map(), nast = new Map(), poprz = new Map(); let pierwszy = null, ostatni = null;
      const naKoniec = (k) => { poprz.set(k, ostatni); nast.set(k, null); if (ostatni === null) pierwszy = k; else nast.set(ostatni, k); ostatni = k; };
      for (const k of klucze) { w.set(k, x[k]); naKoniec(k); }
      for (const [k, lk] of wg) {
        const cel = lk.find((o) => o.s.length === g + 1 && !ciecie(o));
        if (!cel) { if (!ma(x, k)) throw new Error('łatka nie pasuje: brak miejsca ' + lk[0].s.slice(0, g + 1).join('.')); const v = glebiej(k, lk); if (w.has(k)) w.set(k, v); else { w.set(k, v); naKoniec(k); } }
        else if (!ma(cel, 'j')) { if (w.has(k)) { const a = poprz.get(k), b = nast.get(k); if (a === null) pierwszy = b; else nast.set(a, b); if (b === null) ostatni = a; else poprz.set(b, a); w.delete(k); nast.delete(k); poprz.delete(k); } }
        else if (w.has(k)) w.set(k, cel.j);
        else {
          const po = cel.po, zaCzym = po !== undefined && (po === null || w.has(po)); w.set(k, cel.j);
          if (!zaCzym) naKoniec(k);
          else if (po === null) { poprz.set(k, null); nast.set(k, pierwszy); if (pierwszy === null) ostatni = k; else poprz.set(pierwszy, k); pierwszy = k; }
          else { const b = nast.get(po); nast.set(po, k); poprz.set(k, po); nast.set(k, b); if (b === null) ostatni = k; else poprz.set(b, k); }
        }
      }
      const y = {}; for (let k = pierwszy; k !== null; k = nast.get(k)) y[k] = w.get(k); return y;
    };
  }
  function zastosuj(x, l, g = 0) {
    if (!l.length) return x;
    const calosc = l.find((o) => o.s.length === g && !ciecie(o));
    if (calosc) return calosc.j;
    if (!lista(x) && !obiekt(x)) throw new Error('łatka nie pasuje: brak miejsca ' + l[0].s.slice(0, g + 1).join('.'));
    let y = lista(x) ? x.slice() : { ...x };
    const wg = new Map();
    for (const o of l) if (o.s.length > g) { const k = o.s[g]; if (!wg.has(k)) wg.set(k, []); wg.get(k).push(o); }
    const hurt = !lista(x) && wg.size >= HURT && wieleKluczy(x, wg);
    if (hurt) y = hurt((k, lk) => zastosuj(x[k], lk, g + 1), g);
    else for (const [k, lk] of wg) {
      const cel = lk.find((o) => o.s.length === g + 1 && !ciecie(o));
      if (!cel) { if (!ma(x, k)) throw new Error('łatka nie pasuje: brak miejsca ' + lk[0].s.slice(0, g + 1).join('.')); y[k] = zastosuj(x[k], lk, g + 1); }
      else if (!ma(cel, 'j')) delete y[k];
      else if (lista(y)) y[Math.min(k, y.length)] = cel.j; /* poza końcem listy nie ma dziur: rzecz staje na końcu */ else y = wstawKlucz(y, k, cel.j, cel.po);
    }
    // od końca listy; w tym samym miejscu wstawione stoi przed usuniętym, a dwa wstawienia zostają w swojej kolejności
    const c = l.filter((q) => q.s.length === g && ciecie(q));
    for (const o of c.slice().sort((p, q) => q.i - p.i || !!q.u.length - !!p.u.length || c.indexOf(q) - c.indexOf(p))) y.splice(o.i, o.u.length, ...o.w);
    return y;
  }

  // --- szkic ---------------------------------------------------------------------------------------------------------
  // Funkcja narzędzia zmienia stan wprost, a kopię dostaje tylko to, czego dotknęła, razem z drogą do tego; reszta zostaje tym samym obiektem.
  // Znaczy to samo co pełna kopia (test puszcza te same losowe funkcje na jednym i drugim), tylko że mapa z dziesięcioma tysiącami rzeczy nie jest
  // kopiowana i porównywana od nowa przy każdym ruchu myszy. Stan musi być zamrożony: po tym poznajemy dawne części od zrobionych przed chwilą.
  function szkic(stan, f) {
    const zapisy = new WeakMap(), gotowe = new Map(), rzecz = (x) => x !== null && typeof x === 'object';
    const teraz = (r) => r.k || r.o, kopiuj = (r) => r.k || (r.k = lista(r.o) ? r.o.slice() : { ...r.o });
    const ruszone = (r) => { for (let q = r; q && !q.zm; q = q.nad) { q.zm = true; kopiuj(q); } };
    const z = (cel) => cel[0] || cel.r;
    const pulapki = {
      get(cel, k) {
        const r = z(cel), s = teraz(r), v = s[k];
        if (typeof k === 'symbol' || !rzecz(v) || !ma(s, k) || zapisy.has(v) || !Object.isFrozen(v)) return v;
        return (kopiuj(r)[k] = nowy(v, r)); // leży w kopii: przeniesiony gdzie indziej, niesie swoje zmiany ze sobą
      },
      set(cel, k, v) { const r = z(cel), s = teraz(r); if (!ma(s, k) || !Object.is(s[k], v)) { ruszone(r); r.k[k] = v; } return true; },
      deleteProperty(cel, k) { const r = z(cel); if (ma(teraz(r), k)) { ruszone(r); delete r.k[k]; } return true; },
      defineProperty: (cel, k, d) => ('value' in d ? pulapki.set(cel, k, d.value) : false),
      has: (cel, k) => k in teraz(z(cel)), ownKeys: (cel) => Reflect.ownKeys(teraz(z(cel))),
      getOwnPropertyDescriptor(cel, k) { const s = teraz(z(cel)), d = Reflect.getOwnPropertyDescriptor(s, k); return d && { value: pulapki.get(cel, k), writable: true, enumerable: d.enumerable, configurable: !(lista(s) && k === 'length') }; },
    };
    function nowy(o, nad) { const r = { o, k: null, zm: false, nad }, p = new Proxy(lista(o) ? [r] : { r }, pulapki); zapisy.set(p, r); return p; }
    function skoncz(v) {
      if (!rzecz(v)) return v;
      const r = zapisy.get(v), klucz = r || v;
      if (gotowe.has(klucz)) return gotowe.get(klucz);
      if (r ? !r.k : Object.isFrozen(v)) return r ? r.o : v;
      const x = r ? r.k : v; let inne = !r || r.zm; gotowe.set(klucz, x);
      const po = (k) => { const e = x[k]; if (!rzecz(e) || (r && e === r.o[k])) return; const y = skoncz(e); if (y !== e) x[k] = y; if (r && y !== r.o[k]) inne = true; };
      if (lista(x)) for (let i = 0; i < x.length; i++) po(i); else for (const k of Object.keys(x)) po(k);
      if (!inne) gotowe.set(klucz, r.o);
      return inne ? x : r.o;
    }
    if (!rzecz(stan)) return { nowy: stan, oddane: f(stan), ten: false };
    const korzen = nowy(stan, null), oddane = f(korzen);
    return { nowy: skoncz(korzen), oddane: zapisy.has(oddane) ? undefined : skoncz(oddane), ten: oddane === korzen };
  }

  // --- miejsca po zmianie --------------------------------------------------------------------------------------------
  const poczatek = (a, b) => a.length <= b.length && a.every((k, i) => k === b[i]);
  const taSama = (a, b) => a.length === b.length && poczatek(a, b);
  // ścieżka z układu „przed łatką” w układzie „po łatce”; null: tego miejsca już nie ma albo stoi tam coś innego
  function przez(s, l, wlasna) {
    const w = s.slice();
    for (const m of l) {
      if (m === wlasna) continue;
      if (!ciecie(m)) { if (poczatek(m.s, s) && (!wlasna || !taSama(m.s, s))) return null; continue; }
      if (m.s.length >= s.length || !poczatek(m.s, s)) continue;
      const k = s[m.s.length];
      if (k >= m.i && k < m.i + m.u.length) return null;
      if (k >= m.i + m.u.length) w[m.s.length] += m.w.length - m.u.length;
    }
    return w;
  }
  function odwroc(l) {
    return l.map((o) => {
      const s = przez(o.s, l, o) || o.s;
      if (ciecie(o)) { let i = o.i; for (const m of l) if (m !== o && ciecie(m) && taSama(m.s, o.s) && m.i + m.u.length <= o.i && !(m.i === o.i && !o.u.length && l.indexOf(m) > l.indexOf(o))) i += m.w.length - m.u.length; return { s, i, u: o.w, w: o.u }; }
      const r = { s }; if (ma(o, 'j')) r.b = o.j; if (ma(o, 'b')) r.j = o.b; if (ma(o, 'po')) r.po = o.po; return r;
    });
  }
  // Przestawienie rzeczy na liście to dwa cięcia: stąd i tam. Albo wchodzą oba, albo żadne; samo „tam” postawiłoby rzecz drugi raz. Oddaje te cięcia
  // z x, których rzecz ruszyła też druga strona i to inaczej: oboje ją przestawili albo jedno przestawiło, a drugie zabrało.
  const kluczW = (e) => kluczEl(e) || (e === null || typeof e !== 'object' ? typeof e + '=' + e : null);
  function przestawiane(l) { // lista -> co z niej wzięto i czy stanęło gdzie indziej: klucz -> [cięcia, które go biorą; cięcia, które go stawiają]
    const w = new Map();
    for (const c of l) if (ciecie(c)) { const k = JSON.stringify(c.s); if (!w.has(k)) w.set(k, new Map()); const m = w.get(k); [c.u, c.w].forEach((q, n) => q.forEach((e) => { const id = kluczW(e); if (id) { if (!m.has(id)) m.set(id, [[], []]); m.get(id)[n].push(c); } })); }
    return w;
  }
  const toSamo = (m, c) => m.i === c.i && taSama(m.s, c.s) && rowne(m.u, c.u) && rowne(m.w, c.w) && (c.u.length || c.w.every(kluczEl)); // ta sama rzecz z tym samym id to jedna rzecz
  function zderzone(x, y, zle) {
    const X = przestawiane(x), Y = przestawiane(y);
    for (const [k, mx] of X) for (const [id, [bx, wx]] of mx) {
      const jego = Y.get(k) && Y.get(k).get(id); if (!bx.length || !jego || !jego[0].length || !(wx.length || jego[1].length)) continue;
      if (id.includes('=') && !(wx.length && jego[1].length)) continue; // rzecz bez id: ta sama wartość to jeszcze nie ta sama rzecz
      if (bx.length !== jego[0].length || wx.length !== jego[1].length || ![...bx, ...wx].every((c) => [...jego[0], ...jego[1]].some((m) => toSamo(m, c)))) [...bx, ...wx].forEach((c) => zle.add(c));
    }
    for (let bylo = -1; bylo !== zle.size;) { bylo = zle.size; for (const mx of X.values()) for (const [b, w] of mx.values()) if (b.length && w.length && [...b, ...w].some((c) => zle.has(c))) [...b, ...w].forEach((c) => zle.add(c)); }
  }
  // rowno: oboje wstawili w to samo miejsce; 'po' stawia moje za jego, 'przed' przed jego (kto liczy obie strony, daje im różne słowo)
  function przenies(x, y, rowno = 'po') {
    const gotowe = [], zle = new Set();
    petla: for (const c of x) {
      let i = c.i;
      for (const m of y) {
        if (ciecie(m) && ciecie(c) && taSama(m.s, c.s)) {
          if (toSamo(m, c)) continue petla; // to samo zrobili oboje
          const km = m.i + m.u.length, kc = c.i + c.u.length;
          if (m.i === c.i && !m.u.length && !c.u.length) { if (rowno === 'po') i += m.w.length; }
          else if (km <= c.i) i += m.w.length - m.u.length;
          else if (kc > m.i) { zle.add(c); continue petla; }
        } else if (ciecie(m)) {
          if (!ciecie(c) && poczatek(c.s, m.s)) { zle.add(c); continue petla; }         // on podmienia całość, w której ja ciąłem
          if (ciecie(c) && c.s.length < m.s.length && poczatek(c.s, m.s)) { const k = m.s[c.s.length]; if (k >= c.i && k < c.i + c.u.length) { zle.add(c); continue petla; } }
        } else if (ciecie(c)) {
          if (poczatek(m.s, c.s)) { zle.add(c); continue petla; }                       // ja podmieniłem całą listę
          if (m.s.length > c.s.length && poczatek(c.s, m.s)) { const k = m.s[c.s.length]; if (k >= c.i && k < c.i + c.u.length) { zle.add(c); continue petla; } }
        } else if (poczatek(m.s, c.s) || poczatek(c.s, m.s)) {
          if (taSama(m.s, c.s) && ma(m, 'j') === ma(c, 'j') && rowne(m.j, c.j)) continue petla;
          zle.add(c); continue petla;
        }
      }
      const s = przez(c.s, y.filter(ciecie));
      if (!s) { zle.add(c); continue; }
      gotowe.push([c, ciecie(c) ? { ...c, s, i } : { ...c, s }]);
    }
    zderzone(x, y, zle);
    return { latka: gotowe.filter(([c]) => !zle.has(c)).map(([, o]) => o), sporne: x.filter((c) => zle.has(c)) };
  }

  // x wygrywa z y: ta sama zmiana zapisana na stanie po y (sy), także tam, gdzie y pisało po tym samym miejscu. Tak ręka wygrywa z maszyną:
  // cofnięcie zabiera drzewo, które od posadzenia urosło, a liczba wraca, choć zegar ją ruszył. Ginie tylko to, czego już nie ma.
  const wez = (x, s) => s.reduce((v, k) => (v !== null && typeof v === 'object' && ma(v, k) ? v[k] : undefined), x);
  // gdzie stoi teraz miejsce ze stanu sprzed y: cięcia przesuwają numery, a rzecz z własnym id, którą y przestawiło, poznajemy po nim. null: nie ma go
  function terazJest(s, y, sy) {
    const w = [];
    for (let g = 0; g < s.length; g++) {
      let k = s[g];
      if (typeof k === 'number') {
        const dotad = s.slice(0, g); let n = k;
        for (const m of y) {
          if (!ciecie(m) || !taSama(m.s, dotad)) continue;
          if (k >= m.i + m.u.length) n += m.w.length - m.u.length;
          else if (k >= m.i) { const id = kluczEl(m.u[k - m.i]), L = wez(sy, w); n = id && lista(L) ? L.findIndex((e) => kluczEl(e) === id) : -1; break; }
        }
        if (n < 0) return null;
        k = n;
      }
      w.push(k);
    }
    return w;
  }
  function przemoz(x, y, sy) {
    const r = [], listy = new Map();
    for (const c of x) {
      const s = terazJest(c.s, y, sy); if (!s) continue;
      if (ciecie(c)) { const k = JSON.stringify(c.s); if (!listy.has(k)) listy.set(k, [s, []]); listy.get(k)[1].push(c); continue; }
      if (!s.length) { if (!rowne(sy, c.j)) r.push({ s, b: sy, j: c.j }); continue; }
      const nad = wez(sy, s.slice(0, -1)), k = s[s.length - 1]; if (lista(nad) ? !(k < nad.length) : !obiekt(nad)) continue;
      const jest = ma(nad, k); if (ma(c, 'j') ? jest && rowne(nad[k], c.j) : !jest) continue;
      const o = { s }; if (jest) o.b = nad[k]; if (ma(c, 'j')) o.j = c.j; if (ma(c, 'po')) o.po = c.po; r.push(o);
    }
    for (const [s, moje] of listy.values()) przemozListe(moje, s, y, sy, r);
    return r;
  }
  // Wszystkie cięcia jednej listy razem, bo przestawienie rzeczy to dwa cięcia. Rzecz z id stoi na końcu raz i z dzisiejszą treścią; przestawiana,
  // której już nie ma, nie wraca; dokładana, która już stoi, nie staje drugi raz.
  function przemozListe(moje, s, y, sy, r) {
    const L = wez(sy, s), stara = moje[0].s; if (!lista(L)) return;
    const usun = new Set(), wst = [], brane = new Set(), skad = new Map(), podmiana = y.some((m) => !ciecie(m) && poczatek(m.s, stara));
    for (const c of moje) {
      c.u.forEach((e, n) => {
        const id = kluczEl(e); if (id) brane.add(id);
        const m = podmiana ? null : terazJest([...stara, c.i + n], y, sy), i = podmiana ? L.findIndex((q, j) => !usun.has(j) && (id ? id === kluczEl(q) : rowne(e, q))) : m ? m[m.length - 1] : -1;
        if (i >= 0 && i < L.length) { usun.add(i); if (id) skad.set(id, [e, L[i]]); }
      });
      let g = c.i;
      if (!podmiana) for (const m of y) {
        if (!ciecie(m) || !taSama(m.s, stara)) continue;
        const km = m.i + m.u.length;
        if (km <= c.i && (m.u.length || c.u.length || m.i < c.i)) g += m.w.length - m.u.length; else if (m.i < c.i && c.i < km) g += m.i - c.i;
      }
      if (c.w.length) wst.push([Math.max(0, Math.min(g, L.length)), c.w]);
    }
    const stoi = new Set(L.filter((_, i) => !usun.has(i)).map(kluczEl).filter(Boolean)), wchodzi = new Map();
    wst.sort((p, q) => p[0] - q[0]).forEach(([g, w]) => {
      if (!wchodzi.has(g)) wchodzi.set(g, []);
      for (const e of w) {
        const id = kluczEl(e), d = id && skad.get(id);
        if (id && (stoi.has(id) || (brane.has(id) && !d))) continue;
        if (id) stoi.add(id);
        wchodzi.get(g).push(d ? zastosuj(d[1], przemoz(roznica(d[0], e), roznica(d[0], d[1]), d[1])) : e);
      }
    });
    // Łatka powstaje wprost z tego, co wyszło i co weszło, a nie z porównania obu list: przestawione „a” ma zostać przestawieniem „a”, bo inaczej
    // wyglądałoby na ruszenie rzeczy, której nikt nie ruszył. Co wraca na swoje miejsce, zostaje na nim ze zmianą w środku.
    for (const [g, w] of wchodzi) {
      const zostaje = (e, od, co) => { for (let i = od; usun.has(i); i += co) if (kluczEl(e) ? kluczEl(e) === kluczEl(L[i]) : rowne(e, L[i])) { usun.delete(i); roznica(L[i], e, [...s, i], r); return true; } return false; };
      while (w.length && zostaje(w[0], g - 1, -1)) w.shift();
      while (w.length && zostaje(w[w.length - 1], g, 1)) w.pop();
      if (w.length) r.push({ s, i: g, u: [], w });
    }
    for (let i = 0; i < L.length; i++) if (usun.has(i)) { const od = i; while (usun.has(i + 1) && !(wchodzi.get(i + 1) || []).length) i++; r.push({ s, i: od, u: L.slice(od, i + 1), w: [] }); }
  }

  // --- adres części, który przeżywa przesunięcia: element z własnym id nazywa się #id, nie numerem (chyba że ktoś skopiował go razem z id) ---
  function adres(stan, s) {
    const w = []; let x = stan;
    for (const k of s) { const e = x == null ? undefined : x[k]; w.push(lista(x) && kluczEl(e) && x.filter((q) => kluczEl(q) === kluczEl(e)).length === 1 ? '#' + e.id : k); x = e; }
    return w;
  }
  function znajdz(stan, a) {
    const s = []; let x = stan;
    for (const k of a) {
      if (x === null || typeof x !== 'object') return null;
      const q = lista(x) && typeof k === 'string' && k[0] === '#' ? x.findIndex((e) => kluczEl(e) && String(e.id) === k.slice(1)) : k;
      if (q === -1 || !ma(x, q)) return null;
      s.push(q); x = x[q];
    }
    return { s, wartosc: x };
  }

  // --- dokument: stan i kroki ----------------------------------------------------------------------------------------
  // kroki: łańcuch; łatka każdego wychodzi ze stanu po poprzednim, więc stan początkowy + kroki = stan dzisiejszy, zawsze.
  // cofniete: stos; łatka wierzchu wychodzi ze stanu `cofBaza`, a każdego niższego ze stanu po ponowieniu tych nad nim.
  // Cofnięcie kroku ze środka wyjmuje go z łańcucha, a późniejsze przepisuje. Gdy późniejszy krok człowieka albo agenta stoi na tym samym
  // miejscu, nie zgadujemy: oddajemy, kto na nim stoi, a `razem` cofa je wszystkie.
  //
  // Maszyna (zegar w narzędziu, wartość, która idzie za inną) nie robi kroków. Jej zmiany leżą między krokami jako warstwa { m: 1, latka },
  // której nikt nie widzi ani nie cofa. Z tego wynika reszta: jedno pociągnięcie jest jednym krokiem, choć zegar tykał w jego trakcie; tyknięcie
  // nigdy nie kasuje tego, co czeka na ponowienie; ręka wygrywa z maszyną w każdym miejscu (przemoz). Do 22 XII maszyna stała na tym samym
  // stosie co ręka i atak drugiej linii pokazał, co to znaczy: Ctrl+Z trafiał w tyknięcie, a powrót do dawnej chwili kasował pracę.
  // Kroki odchodzą, gdy jest ich za dużo albo gdy razem ważą za dużo: narzędzie z obrazami w stanie zajęłoby inaczej całą pamięć przeglądarki.
  // Ostatni krok zostaje zawsze. Gdy ważą za dużo, odchodzą najstarsze; gdy jest ich za dużo, odchodzi najstarszy krok tego, kto ma ich najwięcej,
  // więc nikt, kto robi dużo, nie zabierze drugiemu cofania jego własnej budowy (zmierzył to Fable, 23 XII: 320 ruchów agenta zostawiało
  // właściciela bez Ctrl+Z).
  // Praca wspólna (public/praca-wspolna.mjs): te same ruchy puszczone po kolei w domu i w każdej przeglądarce muszą dać te same kroki, więc nic
  // tutaj nie zależy od zegara, od pamięci podręcznej ani od tego, czy dokument był w tym czasie wczytany od nowa. Granice kroków niesie zapis.
  const KROKOW = 400, WAGA_KROKOW = 24e6, wagi = new WeakMap();
  function waga(l) { let w = wagi.get(l); if (w === undefined) wagi.set(l, w = JSON.stringify(l).length); return w; }
  function dokument(z) {
    let stan = z && z.stan !== undefined ? z.stan : null, kroki = ((z && z.kroki) || []).slice(), cofniete = ((z && z.cofniete) || []).slice(), nr = (z && z.nr) || 0, przed = null, cofBaza = stan; const odeszly = new Set(); // numery kroków, które odeszły z listy, a nie zostały cofnięte
    const granice = (z && z.granice) || null, KR = (granice && granice.krokow) || KROKOW, WG = (granice && granice.waga) || WAGA_KROKOW;
    const krokInfo = (k) => ({ nr: k.nr, nazwa: k.nazwa, kto: k.kto, kiedy: k.kiedy, ...(k.i ? { i: k.i } : {}), ...(k.cof ? { cof: k.cof } : {}) }), wierzch = () => kroki[kroki.length - 1];
    // warstwa maszyny na wierzchu, od stanu `pod` do dzisiejszego. Między dwoma krokami jest najwyżej jedna; pod pierwszym żadna, bo to już początek
    // byl: kroki ludzi, które leżą w tej warstwie, bo odeszły z listy (ustap). Zegar ustępuje cofnięciu, a cudza robota nie: o nią trzeba zapytać.
    function warstwa(l, pod, byl = null) {
      const o = wierzch(); if (!o) return;
      if (!o.m) { if (l.length) kroki.push({ m: 1, latka: l, ...(byl ? { byl } : {}) }); return; }
      const n = roznica(zastosuj(pod, odwroc(o.latka)), stan), b = [...(o.byl || []), ...(byl || [])]; kroki.pop(); if (n.length) kroki.push({ m: 1, latka: n, ...(b.length ? { byl: b } : {}) });
    }
    // Czyj krok, którego nie ma już na liście, stoi na tym samym miejscu co cofnięcie. Numery z list pomijamy: lepiej zapytać raz za dużo.
    function odeszlyNa(j, sporne) {
      const bez = (s) => s.filter((k) => typeof k !== 'number'), styk = (a, b) => { const x = bez(a), y = bez(b); for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return false; return true; };
      return (j.byl || []).filter((k) => !k.s || sporne.some((c) => k.s.some((s) => styk(s, c.s)))).pop() || null;
    }
    function maszyna(l) {
      const pod = stan; stan = zastosuj(stan, l); warstwa(l, pod);
      const w = wierzch(), g = kroki[kroki.length - 2]; if (!w || !w.m || !g || g.m || g.obok) return;
      if (!przed || przed.nr !== g.nr) przed = { nr: g.nr, stan: zastosuj(zastosuj(stan, odwroc(w.latka)), odwroc(g.latka)) };
      if (!roznica(przed.stan, stan).length) { kroki.length -= 2; przed = null; } // maszyna oddała wszystko, co ruszył gest
    }
    // Dwie zmiany jedna po drugiej, p (P do Q) i x (Q do R), zapisane w odwrotnej kolejności: x na P, a p po nim. null: stoją na tym samym miejscu.
    function zamien(p, x, P, R) {
      const a = przenies(x, odwroc(p)); if (a.sporne.length) return null;
      const Px = zastosuj(P, a.latka);
      for (const rowno of ['po', 'przed']) { const b = przenies(p, a.latka, rowno); if (b.sporne.length) return null; if (rowne(zastosuj(Px, b.latka), R)) return { x: a.latka, p: b.latka }; }
      return null;
    }
    // Gest, w którego trakcie ktoś inny zrobił swój krok, dalej jest jednym krokiem: to, co doszło z ręki, wchodzi do niego pod cudzymi. Dwie osoby,
    // które ciągną naraz, zostawiają dwa kroki, a nie sto na zmianę. Gdy stanęły na tym samym miejscu, dalszy ciąg gestu jest nowym krokiem.
    function doGestu(n, l, kiedy, imie) {
      const R = zastosuj(stan, l), nad = []; let x = l, Q = stan, po = R;
      for (let j = kroki.length - 1; j > n; j--) {
        const q = kroki[j], P = zastosuj(Q, odwroc(q.latka));
        if (q.m) { x = przemoz(x, odwroc(q.latka), P); const Px = zastosuj(P, x); nad.unshift({ ...q, latka: roznica(Px, po) }); po = Px; } // maszyna ustępuje ręce
        else { const z = zamien(q.latka, x, P, po); if (!z) return null; nad.unshift({ ...q, latka: z.p }); x = z.x; po = zastosuj(P, x); }
        Q = P;
      }
      const g = kroki[n], start = zastosuj(Q, odwroc(g.latka)), razem = roznica(start, po);
      kroki = kroki.slice(0, n); stan = razem.length ? po : start; przed = null;
      if (razem.length) kroki.push({ ...g, latka: razem, kiedy, nazwa: imie(razem, g.nazwa) });
      for (const q of nad) if (q.m) { const pod = stan; stan = zastosuj(stan, q.latka); warstwa(q.latka, pod, q.byl); } else { stan = zastosuj(stan, q.latka); kroki.push(q); }
      stan = R; return { krok: kroki.find((q) => q.nr === g.nr) || null };
    }
    // Cofnięte kroki czekają na stanie `cofBaza`; dopiero ponowienie (albo zapis) przepisuje je na dzisiejszy. Ponowienie wygrywa z tym, co
    // zmieniło się przez ten czas, więc zegar może tykać godzinami i niczego nie zabierze.
    function podniesCofniete() {
      let l = cofniete.length && cofBaza !== stan ? roznica(cofBaza, stan) : [], a = cofBaza, b = stan; cofBaza = stan;
      if (!l.length) return;
      const n = [];
      for (let i = cofniete.length - 1; i >= 0; i--) {
        const c = cofniete[i], x = przemoz(c.latka, l, b); if (x.length || c.obok || !c.latka.length) n.unshift({ ...c, latka: x });
        const a2 = zastosuj(a, c.latka), b2 = zastosuj(b, x); l = roznica(a2, b2); a = a2; b = b2;
      }
      cofniete = n;
    }
    // Krok ze środka, który odchodzi, przestaje być krokiem, a to, co zmienił, zostaje pod następnymi jako warstwa maszyny. Od góry w dół, jednym przejściem.
    function ustap(ile) {
      const zywe = kroki.filter((k) => !k.m), licz = new Map(), ofiary = new Set(); for (const k of zywe) licz.set(k.kto, (licz.get(k.kto) || 0) + 1);
      for (let n = 0; n < ile; n++) { const naj = Math.max(...licz.values()), k = zywe.find((x) => !ofiary.has(x) && licz.get(x.kto) === naj); ofiary.add(k); licz.set(k.kto, naj - 1); }
      const zDolu = zywe.slice(0, ile).every((k) => ofiary.has(k)); if (!zDolu && ile <= KR / 10) return; // ze środka po kilkadziesiąt naraz, bo to przejście przez całą listę
      for (const k of ofiary) odeszly.add(k.nr); if (zDolu) { kroki = kroki.slice(kroki.indexOf(zywe[ile])); return; }
      const nowe = []; let s = stan, i = kroki.length - 1;
      while (i >= 0) {
        const k = kroki[i], po = s, byl = []; let n = 0;
        if (!k.m && !ofiary.has(k)) { s = zastosuj(s, odwroc(k.latka)); nowe.push(k); i--; continue; }
        for (; i >= 0 && (kroki[i].m || ofiary.has(kroki[i])); i--, n++) { const q = kroki[i]; s = zastosuj(s, odwroc(q.latka)); byl.unshift(...(q.m ? q.byl || [] : [{ ...krokInfo(q), ...(q.latka.length <= 12 ? { s: q.latka.map((c) => c.s) } : {}) }])); }
        const l = n === 1 ? k.latka : roznica(s, po); if (l.length) nowe.push({ m: 1, latka: l, ...(byl.length ? { byl } : {}) });
      }
      let zost = 200; for (const k of nowe) if (k.byl) { k.byl = zost > 0 ? k.byl.slice(-zost) : []; zost -= k.byl.length; if (!k.byl.length) delete k.byl; } // pamiętamy najnowsze: lista tych, którzy odeszli, też ma koniec
      kroki = nowe.reverse(); while (kroki.length && kroki[0].m) kroki.shift(); // co leży pod pierwszym krokiem, jest początkiem
    }
    // samo: zmiana maszyny. po: przyszła po geście, bez ręki (rozpęd, wynik liczony w tle); należy do niego, a gdy jego krok jest już cofnięty
    // albo leży pod cudzym, jest tylko echem i nie robi nowego. obok: to, co krok niesie poza stanem (połączenie), do oddania przy cofnięciu.
    // skad: czyja to wersja, gdy krok przyszedł z zewnątrz (strona Jaskini poznaje po tym ten sam krok w dwóch kartach)
    // i: imię kroku nadane przez tego, kto go zrobił; numer dostaje dopiero tam, gdzie układa się kolejność
    function zmien({ nowy, latka, nazwa = '', kto = 'ja', kiedy = 0, ciag = null, po = false, samo = false, obok = null, skad = null, i = null }) {
      const l = latka || roznica(stan, nowy);
      if (!l.length && !obok) return null;
      if (samo) { maszyna(l); return { latka: l, krok: null }; }
      const w = wierzch() && wierzch().m ? wierzch() : null, o = kroki[kroki.length - (w ? 2 : 1)], ten = (k) => !k.m && k.ciag === ciag && k.kto === kto;
      const dalej = ciag !== null && !!o && ten(o) && !obok && !o.obok;
      if (po && !dalej && ciag !== null && (cofniete.some(ten) || kroki.some(ten))) { maszyna(l); return { latka: l, krok: null }; }
      const imie = (x, zapas) => (typeof nazwa === 'function' ? nazwa(x) : nazwa || zapas); // nazwa może być funkcją łatki: krok po długim geście nazywa cały gest
      if (!dalej && ciag !== null && !obok && l.length) { // mój gest leży głębiej, bo w jego trakcie ktoś inny coś zrobił
        let n = kroki.length - 1; for (let ile = 0; n >= 0 && ile < 60 && !ten(kroki[n]); n--) ile++;
        const g = n >= 0 && ten(kroki[n]) && !kroki[n].obok ? doGestu(n, l, kiedy, imie) : null; if (g) return { latka: l, krok: g.krok && krokInfo(g.krok) };
      }
      const stary = stan; let wrocil = false; stan = zastosuj(stan, l);
      if (dalej) { // dalej ten sam gest. `bez`: praca bez tego, co w jego trakcie napisała maszyna, chyba że ręka właśnie po tym przeszła
        if (!przed || przed.nr !== o.nr) przed = { nr: o.nr, stan: zastosuj(w ? zastosuj(stary, odwroc(w.latka)) : stary, odwroc(o.latka)) }; // cofnięcie obok albo druga karta przerwały nam w środku
        const bez = w ? zastosuj(stan, przenies(odwroc(w.latka), l, 'przed').latka) : stan, razem = roznica(przed.stan, bez);
        kroki.length -= w ? 2 : 1;
        if (razem.length) kroki.push({ ...o, latka: razem, kiedy, nazwa: imie(razem, o.nazwa) }); else { przed = null; wrocil = true; } // gest wrócił tam, skąd wyszedł
        if (w) warstwa(roznica(bez, stan), bez, w.byl);
      } else {
        if (cofniete.some((c) => (c.cof || c.kto) === kto)) { cofniete = []; cofBaza = stan; }
        kroki.push({ nr: ++nr, nazwa: imie(l, ''), kto, kiedy, latka: l, ciag, ...(obok ? { obok } : {}), ...(skad ? { skad } : {}), ...(i ? { i } : {}) }); przed = { nr, stan: stary };
        let od = kroki.length - 1, r = 0; // wagę liczymy raz na krok, gdy zaczyna się następny
        while (od > 0 && (r += waga(kroki[od - 1].latka)) <= WG) od--;
        while (kroki[od].m) od++; // co leży pod pierwszym krokiem, jest początkiem
        if (od > 0) { for (const k of kroki.slice(0, od)) if (!k.m) odeszly.add(k.nr); kroki = kroki.slice(od); }
        const ile = kroki.reduce((n, k) => n + (k.m ? 0 : 1), 0) - KR; if (ile > 0) ustap(ile);
      }
      const k = wrocil ? null : kroki.filter((x) => !x.m).pop(); return { latka: l, krok: k ? krokInfo(k) : null };
    }
    // numer kroku po imieniu, które nadał mu ten, kto go zrobił
    const nrPoImieniu = (i, l = kroki) => { const k = l.find((x) => x.i === i); return k ? k.nr : -1; };
    // przez: kto cofa; bez tego wiadomo tylko, czyj to był krok, a ponowić ma ten, kto cofnął
    function cofnij({ nr: ktory, i: imieK, kto, razem = false, przez = null } = {}) {
      if (imieK !== undefined) ktory = nrPoImieniu(imieK);
      let krok = null;
      for (let i = kroki.length - 1; i >= 0 && !krok; i--) if (!kroki[i].m && (ktory !== undefined ? kroki[i].nr === ktory : kto === undefined || kroki[i].kto === kto)) krok = kroki[i];
      if (!krok) return null;
      const latki = [], obok = []; podniesCofniete();
      for (;;) {
        const k = kroki.findIndex((x) => x.nr === krok.nr); krok = kroki[k];
        const po = []; let nowy = stan; for (let i = kroki.length - 1; i >= k; i--) { po[i] = nowy; nowy = zastosuj(nowy, odwroc(kroki[i].latka)); } // stany po każdym z późniejszych; nowy: sprzed tego kroku
        let inv = odwroc(krok.latka), stoi = null; const dalej = [];
        for (let i = k + 1; i < kroki.length && !stoi; i++) {
          const j = kroki[i], skad = nowy;
          if (j.m) {
            const czyj = j.byl && !razem ? odeszlyNa(j, [...przenies(j.latka, inv, 'po').sporne, ...przenies(inv, j.latka, 'przed').sporne]) : null; if (czyj) return { spor: krokInfo(czyj), krok: krokInfo(krok) };
            inv = przemoz(inv, j.latka, po[i]); nowy = zastosuj(po[i], inv); dalej.push({ ...j, latka: roznica(skad, nowy) }); continue;
          }
          const a = przenies(j.latka, inv, 'po'), b = przenies(inv, j.latka, 'przed');
          if (a.sporne.length || b.sporne.length) stoi = j; else { dalej.push({ ...j, latka: a.latka }); inv = b.latka; nowy = zastosuj(po[i], inv); }
        }
        if (stoi) {
          if (!razem) return { spor: krokInfo(stoi), krok: krokInfo(krok) };
          const w = cofnij({ nr: stoi.nr, razem: true, przez }); latki.push(...w.latki); obok.push(...w.obok); continue;
        }
        const reszta = dalej, koniec = nowy; stan = zastosuj(po[k], odwroc(krok.latka)); kroki = kroki.slice(0, k); // warstwy spod kroku i znad niego schodzą się w jedną
        // krok, który po tym cofnięciu nic już nie zmienia (późniejszy zrobił to samo), znika z listy; dwie warstwy, które przez to się zeszły, też
        for (const x of reszta) if (x.m) { const pod2 = stan; stan = zastosuj(stan, x.latka); warstwa(x.latka, pod2, x.byl); } else if (x.latka.length || x.obok) { stan = zastosuj(stan, x.latka); kroki.push(x); }
        stan = koniec; przed = null; cofBaza = stan; cofniete.push({ ...krok, latka: odwroc(inv), ...(przez ? { cof: przez } : {}) }); // także krok, po którym nic nie zostało: ponowienie oddaje ten, a nie dawniejszy
        if (inv.length) latki.push(inv); if (krok.obok) obok.push(krok.obok);
        return { krok: krokInfo(krok), latki, obok };
      }
    }
    // Domyślnie ostatni cofnięty. Z numerem albo imieniem: właśnie ten, choćby ktoś inny cofnął coś po nim; gdy stoją na tym samym miejscu, spór.
    function ponow({ nr: ktory, i: imieK } = {}) {
      if (imieK !== undefined) ktory = nrPoImieniu(imieK, cofniete);
      podniesCofniete();
      if (ktory !== undefined) {
        const n = cofniete.findIndex((c) => c.nr === ktory); if (n < 0) return null;
        const st = [stan]; for (let j = cofniete.length - 1; j > n; j--) st.push(zastosuj(st[st.length - 1], cofniete[j].latka)); // stany po ponowieniu kolejnych z wierzchu
        let x = cofniete[n].latka, po = zastosuj(st[st.length - 1], x); const nad = [];
        for (let j = n + 1; j < cofniete.length; j++) { const P = st[cofniete.length - 1 - j], z = zamien(cofniete[j].latka, x, P, po); if (!z) return { spor: krokInfo(cofniete[j]), krok: krokInfo(cofniete[n]) }; nad.push({ ...cofniete[j], latka: z.p }); x = z.x; po = zastosuj(P, x); }
        cofniete = [...cofniete.slice(0, n), ...nad, { ...cofniete[n], latka: x }];
      }
      const c = cofniete.pop();
      if (!c) return null;
      stan = zastosuj(stan, c.latka); cofBaza = stan; const { cof, ...krok } = c; kroki.push(krok); przed = null;
      return { krok: krokInfo(c), latki: c.latka.length ? [c.latka] : [], obok: c.obok ? [c.obok] : [] };
    }
    // cudza wersja całości, wyrosła ze stanu `baza` (albo gotowa łatka na nim): wchodzi tylko to, co ona naprawdę zmieniła; gdzie oboje, zostaje moje
    // moje: na czym cudza wersja ma stanąć, gdy nie na dzisiejszym stanie (strona podaje pracę bez tego, co dołożyła tu maszyna); reszta ustępuje.
    // idzieSamo(zmiana): miejsce, które rusza maszyna. Zostaje moje to, co zmieniła moja ręka, a nie to, co zmienił zegar: agent, który usuwa
    // starzejące się drzewo albo przestawia godzinę, robi to także wtedy, gdy od jego odczytu minęły trzy minuty.
    function przyjmij({ baza, nowy, latka, moje = stan, idzieSamo = null, ...o }) {
      const cale = roznica(baza, moje), y = idzieSamo ? cale.filter((c) => ciecie(c) || !idzieSamo(c)) : cale, x = razNaListach(latka || roznica(baza, nowy), y), p = przenies(x.latka, y);
      let l = p.latka; if (y.length !== cale.length) { const bez = zastosuj(baza, y); l = przemoz(l, roznica(bez, moje), moje); }
      if (moje !== stan) l = roznica(stan, zastosuj(moje, l));
      return { sporne: [...p.sporne, ...x.sporne], zmiana: l.length ? zmien({ ...o, latka: l }) : null };
    }
    // Rzecz z tym samym id dołożona z obu stron to jedna rzecz i stoi raz, ta moja: agent czytał nowszą wersję, niż nazwał, i ma już to, co ja
    // dołożyłem. Tylko dla cudzej wersji; dwie łatki tej samej pracy (cofanie) muszą się zgadzać co do miejsca i tam to jest spór.
    function razNaListach(x, y) {
      const klucz = (c, e) => { const id = kluczEl(e); return id && JSON.stringify([c.s, id]); }, zbierz = (l, pole) => new Map(l.filter(ciecie).flatMap((c) => c[pole].map((e) => [klucz(c, e), e])).filter(([k]) => k));
      const moje = zbierz(y, 'w'), bierze = zbierz(x, 'u'), sporne = [];
      const latka2 = x.flatMap((c) => {
        if (!ciecie(c)) return [c];
        const w = c.w.filter((e) => { const k = klucz(c, e); if (!k || !moje.has(k) || bierze.has(k)) return true; if (!rowne(moje.get(k), e)) sporne.push({ s: c.s, i: c.i, u: [], w: [e] }); return false; });
        // rzeczy z id wchodzą i wychodzą osobno: spór o jedną, zabraną albo przestawioną, nie zatrzymuje tej, która stanęła obok niej
        if (![...c.u, ...w].every(kluczEl)) return w.length || c.u.length ? [{ ...c, w }] : [];
        return [...w.map((e) => ({ s: c.s, i: c.i, u: [], w: [e] })), ...c.u.map((e, n) => ({ s: c.s, i: c.i + n, u: [e], w: [] }))];
      });
      return { latka: latka2, sporne };
    }
    // Co wydarzyło się tutaj od chwili `od` (znak z tamtej chwili), po kolei: { a, b, k } to stan przed, stan po i krok, którym to było. Bez kroku:
    // maszyna. `cofa`: krok, którego tu już nie ma, bo go cofnięto.
    const znak = () => ({ stan, kroki: kroki.slice(), nr });
    function odChwili(od) {
      const wsp = dokument(od), moje = new Set([...odeszly, ...kroki.map((k) => k.nr)]), l = [];
      let twardo = false; // cofnięcia nie udało się powtórzyć krok po kroku: idzie wtedy razem z resztą różnicy
      for (const k of wsp.kroki.reverse()) if (!moje.has(k.nr)) { const a = wsp.stan; if (wsp.cofnij({ nr: k.nr }).spor) twardo = true; else l.push({ a, b: wsp.stan, cofa: k }); }
      const bylo = wsp.zapis().kroki, znane = new Set(bylo.map((k) => k.nr)), ost = bylo.filter((k) => !k.m).pop(); // z dawnych kroków tylko ostatni mógł pójść dalej
      const i = kroki.findIndex((k) => !k.m && (!znane.has(k.nr) || (k.nr === ost.nr && !rowne(ost.latka, k.latka)))), nowe = i < 0 ? [] : kroki.slice(i), st = [stan];
      for (let j = nowe.length - 1; j >= 0; j--) st.unshift(zastosuj(st[0], odwroc(nowe[j].latka)));
      if (nowe.length && znane.has(nowe[0].nr)) { // gest zaczęty przed tamtą chwilą idzie dalej: osobno to, co doszło z ręki, a osobno to, co w jego trakcie napisała maszyna
        const pod = bylo.length && bylo[bylo.length - 1].m ? bylo[bylo.length - 1].latka : [], bez = zastosuj(wsp.stan, odwroc(pod)), po = st[1];
        l.push({ a: bez, b: po, k: nowe.shift() }); st.shift(); st[0] = zastosuj(po, przenies(pod, roznica(bez, po)).latka);
        if (!(nowe.length && nowe[0].m)) { l.push({ a: st[0], b: po, k: null }); st[0] = po; }
      } else l.push({ a: wsp.stan, b: st[0], k: null, twardo });
      nowe.forEach((k, j) => l.push({ a: st[j], b: st[j + 1], k: k.m ? null : k }));
      return l;
    }
    // Druga karta zapisała tę samą pracę, gdy tu coś powstawało. Jej zapis jest podłożem, a na nim staje to, co wydarzyło się tutaj od wspólnej
    // chwili: cofnięte tu kroki cofają się i tam, nowe stają jako te same kroki i wygrywają, maszyna ustępuje. `maJuz`: krok, który przyszedł
    // z zewnątrz do obu kart, stoi raz.
    function scal(z, od, maJuz = () => false) {
      const nd = dokument(z), ten = (k) => (q) => q.nr === k.nr && q.kto === k.kto && q.nazwa === k.nazwa;
      for (let { a, b, k, cofa, twardo } of odChwili(od)) {
        if (cofa) { if (!nd.kroki.some(ten(cofa))) continue; if (!nd.cofnij({ nr: cofa.nr }).spor) continue; twardo = true; }
        if (k && maJuz(k)) continue;
        const g = nd.cofniete.pop(); if (k && g && ten(k)(g)) { nd.ponow(); k = null; twardo = true; } // tu ponowiony, tam jeszcze czekał na ponowienie
        const x = roznica(a, b), y = roznica(a, nd.stan), l = k || twardo ? przemoz(x, y, nd.stan) : przenies(x, y).latka;
        if (l.length || (k && k.obok)) nd.zmien(k ? { ...k, latka: l } : { latka: l, samo: true });
      }
      return nd;
    }
    return { zmien, cofnij, ponow, przyjmij, znak, odChwili, scal, wyrownaj: podniesCofniete, // wyrownaj: we wspólnej pracy po każdym ruchu, żeby cofnięte u wszystkich były te same
      get stan() { return stan; }, get kroki() { return kroki.filter((k) => !k.m).map(krokInfo); }, get cofniete() { return cofniete.map(krokInfo); },
      zapis: () => { podniesCofniete(); return { v: 1, stan, nr, kroki: kroki.slice(), cofniete: cofniete.slice(), ...(granice ? { granice } : {}) }; } };
  }

  // Polecenie: część, którą opis nazywa poleceniem (dokąd ma iść postać, co mówi). Kolejne polecenia tej samej osoby dla tej samej postaci składają się
  // w jeden krok (ciag), więc chodzenie przez cały wieczór nie zapełnia historii, a podpis, ślad i cofnięcie zostają. Poleceniem bywa tylko pole rzeczy
  // z listy: opis przychodzi z okna każdego, kto pisze, i nie może nazwać poleceniem całej budowli (Fable, 23 XII).
  // opisy: { „mieszkancy.cel”: { polecenie: true } }; klucz to ścieżka bez numerów z list. Oddaje ciag albo null, gdy choć jedna zmiana jest czym innym.
  function polecenieZ(stan, latka, ...opisy) {
    const l = opisy.flatMap((o) => (o && typeof o === 'object' ? Object.keys(o).filter((k) => o[k] && o[k].polecenie === true) : [])); if (!l.length || !latka.length) return null;
    const czesci = new Set();
    for (const c of latka) {
      let m = '', zListy = false, x = stan, jest = false; const a = [];
      for (const k of c.s) { const e = x && typeof x === 'object' ? x[k] : undefined; x = e; if (typeof k === 'number') { zListy = true; a.push(e && kluczEl(e) ? ':' + e.id : k); continue; } m += (m && '.') + k; a.push(k); if (zListy && l.includes(m)) { jest = [e, c.j].every((v) => (JSON.stringify(v === undefined ? null : v) || '').length <= 400); break; } } // polecenie jest krótkie: w czym się buduje, to nie polecenie
      if (!jest) return null; czesci.add(a.join('/'));
    }
    return 'p:' + [...czesci].sort().join('|').slice(0, 300);
  }

  // kawałki z `odChwili` położone na innym stanie tej samej pracy: wygrywają z tym, co tam stoi
  const dopisz = (l, r) => l.reduce((s, { a, b }) => zastosuj(s, przemoz(roznica(a, b), roznica(a, s), s)), r);

  return { rowne, dopisz, roznica, zastosuj, szkic, odwroc, przenies, przemoz, przez, adres, znajdz, polecenieZ, dokument };
})())})();
(function(){var __name=function(f){return f};(function klientPodepnij() {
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
})();})();
  if (document.readyState === 'complete') jk.mow('hello', { name: document.title || 'Gra', version: '', czekam: true }); // przyszedł po wczytaniu strony, więc powitanie Jaskini mogło już paść: prosi o nie jeszcze raz
})();
