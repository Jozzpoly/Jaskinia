// Gra z modułów (24 XII 2026, Opus Code). Jozz, 23 XII: „z całą ekipą za niedługo zbudować nowy JV web od zera” i Jaskinia „kompletna i przygotowana”.
// Gra w domu była jednym plikiem, więc naraz pisała ją jedna linia: druga nadpisywała pierwszą. Teraz strona niesie spis swoich modułów, każdy
// moduł jest osobnym zapisem, a dom składa je przy wydawaniu. Koła pisze Astra, zawieszenie Fable, a w historii narzędzia stoi, kto co zmienił.
//   - Spis siedzi w samej stronie, więc jeden odcisk (cecha kod) dalej mówi wszystko: wersja, cofnięcie, kopia i link działają jak dotąd.
//   - Moduły widzą się pod nazwą gra/<nazwa>; ./<nazwa> znaczy to samo, żeby folder z grą działał też z dysku.
//   - Moduł z `export const zywy = true` wchodzi w biegu: okno podmienia go, a gra jedzie dalej. Pozostałe wchodzą z całą nową wersją.
import { BIBLIOTEKI, maMape } from './biblioteki.mjs';

export const STRONA = 'index.html';
export const NAJWIECEJ_MODULOW = 60;
export const NAJWIEKSZA_GRA = 6 * 1024 * 1024; // znaków: strona razem z modułami, bo dom oddaje ją jedną odpowiedzią
const NAZWA = /^[A-Za-z0-9][A-Za-z0-9_-]{0,59}\.js$/, ZAPIS = /^[0-9a-f]{64}$/;
const SPIS = /<script type="application\/json" id="jaskinia-moduly">([\s\S]*?)<\/script>\n?/;
export const dobraNazwa = (n) => typeof n === 'string' && NAZWA.test(n);

// Spis modułów w stronie: { 'kola.js': '<zapis>' } albo null, gdy to zwykłe narzędzie w jednym pliku.
export function spisModulow(html) {
  const m = typeof html === 'string' && html.includes('id="jaskinia-moduly"') ? SPIS.exec(html) : null;
  if (!m) return null;
  let o = null;
  try { o = JSON.parse(m[1]); } catch { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  return Object.fromEntries(Object.entries(o).filter(([n, z]) => dobraNazwa(n) && typeof z === 'string' && ZAPIS.test(z)).slice(0, NAJWIECEJ_MODULOW));
}
export const bezSpisu = (html) => (typeof html === 'string' && html.includes('id="jaskinia-moduly"') ? html.replace(SPIS, '') : html);
// Zaraz po <head>, a gdy go nie ma, po <!doctype>; nic przed doctype, żeby strona nie przeszła w tryb dziwactw.
export function wGlowe(html, wstawka) {
  const head = /<head(?:\s[^>]*)?>/i.exec(html), za = head || /^\s*<!doctype[^>]*>/i.exec(html), i = za ? za.index + za[0].length : 0;
  return html.slice(0, i) + wstawka + html.slice(i);
}
// Strona z nowym spisem. Nazwy po kolei, więc te same moduły dają ten sam odcisk, w jakiejkolwiek kolejności przyszły.
export function zeSpisem(html, moduly) {
  const strona = bezSpisu(html), nazwy = Object.keys(moduly).sort();
  return nazwy.length ? wGlowe(strona, `<script type="application/json" id="jaskinia-moduly">${JSON.stringify(Object.fromEntries(nazwy.map((n) => [n, moduly[n]])))}</script>\n`) : strona;
}

// Nazwy w kodzie mogą mieć polskie litery (export function siła), więc litera to każda litera, nie tylko z ASCII.
const ID = '[\\p{ID_Start}$_][\\p{ID_Continue}$\\u200c\\u200d]*', NAZWA_W_KODZIE = new RegExp('^' + ID, 'u'), WSZYSTKIE_NAZWY = new RegExp(ID, 'gu'), CIAG = /[\p{ID_Continue}$\u200c\u200d]/u, PO_CZYM_WYRAZENIE = /[(,=:[!&|?{;+\-*%~^<>]/;
const wzor = (t, f = 'u') => new RegExp(t.replace(/ID/g, ID), f);
// Ten sam tekst, w którym napisy, komentarze i wyrażenia regularne są spacjami (cudzysłowy zostają), więc miejsca się zgadzają, a słowo import
// w komentarzu nikogo nie zmyli. Napis i wyrażenie kończą się najdalej z końcem wiersza, więc pomyłka przy dzieleniu nie idzie dalej.
export function oczysc(t) {
  const w = t.split(''), n = t.length, stos = [], nawiasy = []; let i = 0, gl = 0, ost = '';
  const zaslon = (a, b) => { for (let k = a; k < b && k < n; k++) if (w[k] !== '\n') w[k] = ' '; };
  const szablon = (od) => { // tekst szablonu do ` albo do ${
    let k = od;
    while (k < n && t[k] !== '`' && !(t[k] === '$' && t[k + 1] === '{')) k += t[k] === '\\' ? 2 : 1;
    zaslon(od, k);
    if (k >= n) return n;
    if (t[k] === '`') { ost = '`'; return k + 1; }
    zaslon(k, k + 2); stos.push(gl); gl++; ost = '{'; return k + 2;
  };
  while (i < n) {
    const c = t[i], d = t[i + 1];
    if (c === '/' && d === '/') { let k = t.indexOf('\n', i); if (k < 0) k = n; zaslon(i, k); i = k; continue; }
    if (c === '/' && d === '*') { let k = t.indexOf('*/', i + 2); k = k < 0 ? n : k + 2; zaslon(i, k); i = k; continue; }
    if (c === '"' || c === "'") { let k = i + 1; while (k < n && t[k] !== c && t[k] !== '\n') k += t[k] === '\\' ? 2 : 1; zaslon(i + 1, k); i = Math.min(n, k + 1); ost = c; continue; }
    if (c === '`') { i = szablon(i + 1); continue; }
    if (c === '{') { gl++; ost = c; i++; continue; }
    if (c === '}') { gl--; i++; if (stos.length && stos[stos.length - 1] === gl) { stos.pop(); zaslon(i - 1, i); i = szablon(i); } else ost = c; continue; }
    if (c === '(') { nawiasy.push(/^(?:if|while|for|with)$/.test(ost)); ost = c; i++; continue; }
    if (c === ')') { ost = nawiasy.pop() ? ';' : c; i++; continue; } // po warunku stoi nowe zdanie, więc / zaczyna wyrażenie, a nie dzieli
    if (c === '/' && (!ost || PO_CZYM_WYRAZENIE.test(ost) || /^(?:return|typeof|case|in|of|delete|void|throw|new|do|else|instanceof|yield|await)$/.test(ost))) {
      let k = i + 1, wKlasie = false;
      while (k < n && t[k] !== '\n' && (wKlasie || t[k] !== '/')) { if (t[k] === '\\') k++; else if (t[k] === '[') wKlasie = true; else if (t[k] === ']') wKlasie = false; k++; }
      if (t[k] === '/') { zaslon(i, k + 1); i = k + 1; ost = ')'; continue; }
    }
    if (CIAG.test(c)) { let k = i + 1; while (k < n && CIAG.test(t[k])) k++; ost = t.slice(i, k); i = k; continue; }
    if (!/\s/.test(c)) ost = c;
    i++;
  }
  return w.join('');
}

// Nazwy z jednej deklaracji (po const, let, var): { nazwy, koniec }; null przy rozkładaniu obiektu, chyba że `luzno`, wtedy wszystko, co w nim stoi.
function deklaratory(c, k, luzno = false) {
  const nazwy = []; let g = 0, czeka = true, ost = '';
  for (; k < c.length; k++) {
    const z = c[k];
    if (czeka) {
      if (/\s/.test(z)) continue;
      const p = NAZWA_W_KODZIE.exec(c.slice(k, k + 300));
      if (p) { nazwy.push(p[0]); k += p[0].length - 1; ost = 'a'; } else {
        if (!luzno || !'{['.includes(z)) return null;
        const od = k; let gg = 0; for (; k < c.length; k++) if ('{['.includes(c[k])) gg++; else if ('}]'.includes(c[k]) && --gg === 0) break;
        nazwy.push(...(c.slice(od, k).match(WSZYSTKIE_NAZWY) || [])); ost = '}';
      }
      czeka = false; continue;
    }
    if ('{[('.includes(z)) g++; else if ('}])'.includes(z)) { if (--g < 0) break; } else if (g === 0 && z === ',') { czeka = true; continue; }
    else if (g === 0 && (z === ';' || (z === '\n' && !PO_CZYM_WYRAZENIE.test(ost) && !'/.'.includes(ost || ' ') && /^\s*(?:export|import|const|let|var|function|class|async|if|for|while|do|switch|try|return|throw|break|continue|debugger)\b/.test(c.slice(k, k + 80))))) break;
    if (!/\s/.test(z)) ost = z;
  }
  return { nazwy, koniec: k };
}
const E = { gwiazda: wzor('^\\s*\\*\\s*as\\s+(ID)'), funkcja: wzor('^\\s*(?:async\\s+)?function\\s*\\*?\\s*(ID)'), klasa: wzor('^\\s*class\\s+(ID)'), jedna: wzor('^(?:(ID)\\s+as\\s+)?(ID)$') };
// { nazwy, zmienne } albo null, gdy czegoś nie da się wyczytać na pewno. zmienne: to, co moduł może potem przestawić (export let), bo pośrednik poda ich wartość tylko raz.
function wystawia(c) {
  const nazwy = new Set(), zmienne = new Set(), lety = new Set(), zKlamer = []; let gl = 0;
  for (let i = 0; i < c.length; i++) {
    const z = c[i];
    if ('{[('.includes(z)) { gl++; continue; } if ('}])'.includes(z)) { if (--gl < 0) return null; continue; }
    if (!CIAG.test(z)) continue;
    const p = NAZWA_W_KODZIE.exec(c.slice(i, i + 300)), slowo = p ? p[0] : z, przed = c[i - 1] || ''; const od = i + slowo.length; i = od - 1;
    if (gl !== 0 || przed === '.' || !['export', 'let', 'var'].includes(slowo) || /^\s*(?:[=:.,);]|=>)/.test(c.slice(od, od + 20))) continue;
    if (slowo !== 'export') { const d = deklaratory(c, od, true); if (d) { d.nazwy.forEach((x) => lety.add(x)); i = d.koniec - 1; } continue; }
    const dalej = c.slice(od); let m;
    if (/^\s*\*/.test(dalej)) { m = E.gwiazda.exec(dalej); if (!m) return null; nazwy.add(m[1]); continue; }
    if (/^\s*default\b/.test(dalej)) { nazwy.add('default'); continue; }
    if ((m = E.funkcja.exec(dalej)) || (m = E.klasa.exec(dalej))) { nazwy.add(m[1]); i = od + m[0].length - 1; continue; }
    if ((m = /^\s*\{([^}]*)\}(\s*from\b)?/.exec(dalej))) {
      for (const k of m[1].split(',')) { const s = k.trim(); if (!s) continue; const q = E.jedna.exec(s); if (!q) return null; nazwy.add(q[2]); if (!m[2]) zKlamer.push([q[1] || q[2], q[2]]); }
      i = od + m[0].length - 1; continue;
    }
    if ((m = /^\s*(const|let|var)\b/.exec(dalej))) {
      const d = deklaratory(c, od + m[0].length); if (!d) return null;
      for (const x of d.nazwy) { nazwy.add(x); if (m[1] !== 'const') zmienne.add(x); } i = d.koniec - 1; continue;
    }
    return null;
  }
  if (gl !== 0 || nazwy.size > 400) return null; // nawiasy się nie zeszły, więc coś przeczytałem źle
  for (const [tu, na] of zKlamer) if (lety.has(tu)) zmienne.add(na);
  return { nazwy: [...nazwy], zmienne: [...zmienne] };
}
// Nazwy, które moduł wystawia; null, gdy nie da się ich wyczytać na pewno (export * i rozkładanie obiektu). Nazwa ponad miarę nie szkodzi: u pośrednika
// jest wtedy pusta i nikt jej nie bierze. Brakująca by szkodziła, dlatego każda wątpliwość to null.
export const eksporty = (tekst, czysty = oczysc(tekst)) => wystawia(czysty)?.nazwy ?? null;
// Czy moduł wejdzie w biegu: { nazwy } i wtedy tak; { nazwy: null, czemu } gdy chce, ale się nie da.
export function zywyModul(tekst, czysty = oczysc(tekst)) {
  if (!/(?:^|[\n;])\s*export\s+const\s+zywy\s*=\s*true\b/.test(czysty)) return { nazwy: null, czemu: null };
  const w = wystawia(czysty);
  if (!w) return { nazwy: null, czemu: 'dom nie umie wyczytać na pewno, co on wystawia (export * albo rozkładanie obiektu)' };
  return w.zmienne.length ? { nazwy: null, czemu: `wystawia zmienną (${w.zmienne.join(', ')}), a jej nowej wartości nikt by nie zobaczył; wystaw ją funkcją, np. export const ile = () => n` } : { nazwy: w.nazwy, czemu: null };
}

// Skąd moduł bierze inne: [{ nazwa, od, do }], miejsca między cudzysłowami w tekście.
export function importy(tekst, czysty = oczysc(tekst)) {
  const l = [], szukaj = /(?<![\p{ID_Continue}$.])(?:from|import)\s*(?:\(\s*)?(["'])/gu; let m;
  while ((m = szukaj.exec(czysty))) { const od = m.index + m[0].length, k = tekst.indexOf(m[1], od); if (k < 0) break; l.push({ nazwa: tekst.slice(od, k), od, do: k }); szukaj.lastIndex = k + 1; }
  return l;
}
// ./kola.js znaczy to samo co gra/kola.js, więc folder z grą działa też ze zwykłego serwera na dysku.
function zNazwami(tekst, sa, czysty) {
  let w = '', o = 0;
  for (const x of importy(tekst, czysty)) { const n = x.nazwa.startsWith('./') ? x.nazwa.slice(2) : ''; if (!n || !Object.hasOwn(sa, n)) continue; w += tekst.slice(o, x.od) + 'gra/' + n; o = x.do; }
  return o ? w + tekst.slice(o) : tekst;
}
const SKRYPT_MODULU = /(<script\b(?=[^>]*\btype\s*=\s*["']?module\b)[^>]*>)([\s\S]*?)(<\/script>)/gi, DOBIEGL = '\n;window.__jkModuly.dobieglo++;'; // każdy skrypt strony mówi na końcu, że dobiegł: po tym START wie, czy gra wstała
function stronaZNazwami(html, sa) {
  let skryptow = 0;
  const strona = html.replace(SKRYPT_MODULU, (c, a, t, z) => {
    const src = /\ssrc\s*=\s*["']?(?:\.\/|gra\/)?([\w-]+\.js)["']?/i.exec(a), nasz = src && Object.hasOwn(sa, src[1]) && !t.trim(); if (/\ssrc\s*=/i.test(a) && !nasz) return c; skryptow++;
    return nasz ? `<script type="module">import 'gra/${src[1]}';${DOBIEGL}${z}` : a + zNazwami(t, sa) + DOBIEGL + z;
  });
  return { strona, skryptow };
}
// Miejsce, w którym nawiasy przestają się schodzić: { znak, wiersz } albo null. To nie parser, tylko najczęstsza literówka nazwana po imieniu.
export function nawias(tekst, czysty = oczysc(tekst)) {
  const PARA = { ')': '(', ']': '[', '}': '{' }, stos = [], gdzie = ([znak, i]) => ({ znak, wiersz: czysty.slice(0, i).split('\n').length });
  for (let i = 0; i < czysty.length; i++) { const z = czysty[i]; if ('([{'.includes(z)) stos.push([z, i]); else if (PARA[z]) { const o = stos.pop(); if (!o || o[0] !== PARA[z]) return gdzie(o || [z, i]); } }
  return stos.length ? gdzie(stos.at(-1)) : null;
}

// Co moduł z tej gry potrzebuje, a czego w niej nie ma: słowo dla autora, zanim zobaczy to w oknie.
export function brakujace(nazwa, tekst, sa) {
  const l = new Set();
  const skrypty = nazwa === STRONA ? [...String(tekst).matchAll(SKRYPT_MODULU)] : null;
  if (skrypty) for (const [, a] of skrypty) {
    const src = /\ssrc\s*=\s*(?:(["'])([^"']+)\1|([^\s>]+))/i.exec(a), s = src && (src[2] || src[3]);
    if (!s || /^(?:https?:|blob:|data:|\/)/i.test(s)) continue;
    const plik = /^(?:\.\/|gra\/)?(.+)$/.exec(s)[1];
    if (!Object.hasOwn(sa, plik)) l.add(s);
  }
  const teksty = skrypty ? skrypty.map((m) => m[2]) : [String(tekst)];
  for (const t of teksty) for (const { nazwa: n } of importy(t)) {
    const nasz = /^(?:\.\/|gra\/)(.+)$/.exec(n);
    if (nasz ? !Object.hasOwn(sa, nasz[1]) : !Object.hasOwn(BIBLIOTEKI, n) && !/^(?:blob|data):/.test(n)) l.add(n);
  }
  return [...l];
}

// Ta część biegnie w oknie gry. Każdy moduł dostaje własny adres z pamięci okna, a żywy jeszcze pośrednika: eksport modułu jest wiązaniem, nie kopią,
// więc gdy pośrednik przestawi swoje nazwy, każdy, kto je wziął, woła od razu nową funkcję.
// Podmiana ma próbę: przez półtorej sekundy okno patrzy, czy gra nie sypie błędem, którego przedtem nie było. Sypie, to wraca poprzedni moduł razem z
// pamięcią. Bez tego jedna literówka zatrzymywałaby jazdę u każdego, a odkąd żywy moduł wchodzi także wtedy, gdy reszta gry czeka na wczytanie, mógłby
// do niej nie pasować. Wyjątek w klatce kończy pętlę gry (requestAnimationFrame, także w three.js), zanim poprosi ona o następną, więc na czas próby prosi
// o nią okno; gra, która prosiła na początku klatki, nie dostaje drugiej, bo szłaby dwa razy szybciej. Prośby liczą się osobno dla każdej pętli
// (`licz`): dwie pętle z jednej fabryki mają tę samą treść, a gdy klatka prosi o nową funkcję z tą samą treścią (this.klatka.bind(this)), to dalej ona.
// Odmowa sieci i obietnica odrzucona poza nowymi modułami winy na nie nie zrzucają. `proba` mówi grze, czy moduł zostaje: liczby, które dopisuje
// (p.dopisz), idą do sceny dopiero wtedy.
// Świeżo otwarte okno nie ma do czego wrócić samo, a jedna literówka gasiłaby w nim całą grę każdemu, kto ją otworzy (Fable, 24 XII). Gdy więc gra nie wstaje
// przez jeden moduł, START mówi o tym oknu, a ono bierze od domu tę samą grę z poprzednią treścią tego modułu (?bez=tempo.js:1).
const START = String.raw`(function(M,I){var A={},P={},W=window;
function adres(t,n){var u=URL.createObjectURL(new Blob([t+"\n//# sourceURL=gra/"+n],{type:"text/javascript"}));A[u]=n;return u}
function posrednik(n,m){var N=JSON.stringify(n);return adres("import * as __m from "+JSON.stringify(adres(m.t,n))+";let "+m.e.map(function(x,i){return "__"+i+"=__m["+JSON.stringify(x)+"]"}).join(",")+";export{"+m.e.map(function(x,i){return "__"+i+" as "+x}).join(",")+"};window.__jkModuly.P["+N+"]={ns:__m,ustaw:function(n){"+m.e.map(function(x,i){return "__"+i+"=n["+JSON.stringify(x)+"]"}).join(";")+"}};",n)}
W.__jkModuly={P:P,proba:null,dobieglo:0,skad:function(x){var s=String(x&&(x.error&&x.error.stack||x.stack)||""),m=/gra\/([\w-]+\.js):(\d+)/.exec(s),p=x&&(A[x.filename]||(/^gra\/([\w-]+\.js)$/.exec(x.filename||"")||[])[1]);return m?m[1]+":"+m[2]:p?p+(x.lineno?":"+x.lineno:""):""}};
for(var n in M)I["gra/"+n]=M[n].e?posrednik(n,M[n]):adres(M[n].t,n);
var s=document.createElement("script");s.type="importmap";s.textContent=JSON.stringify({imports:I});document.currentScript.after(s);
function mow(t,d){d.jaskinia=1;d.type=t;if(parent!==W)parent.postMessage(d,"*")}
function powiedz(cala){var sa={};for(var n in M)sa[n]={z:M[n].z,zywy:!!M[n].e,e:M[n].e||0};mow("moduly",{sa:sa,strona:STRONA_Z,cala:cala===1,bez:BEZ_Z})}
function teSame(a,b){if(!a||!b||a.length!==b.length)return false;for(var i=0;i<a.length;i++)if(b.indexOf(a[i])<0)return false;return true}
var kolej=Promise.resolve(),znane={},proba=null,nowi=[];
function slad(x){var b=x&&(x.error||x.reason)||x;return W.__jkModuly.skad(x).split(":")[0]+"|"+String(b&&b.message||x&&x.message||b).slice(0,120)}
function winny(e){var b=e.reason;if(e.type==="error")return !/^ResizeObserver loop/.test(e.message||"");return !/fetch|NetworkError|AbortError|TimeoutError/.test(String(b))&&nowi.some(function(n){return String(b&&b.stack||"").indexOf("gra/"+n)>=0})}
function slysze(e){var s=slad(e);if(Object.hasOwn(znane,s))return;if(proba&&winny(e))proba(e);else{if(Object.keys(znane).length<300)znane[s]=1;padla(e)}}
var zyje=false,padlo=false,poczatek=Date.now();
function padla(e){var g=W.__jkModuly.skad(e),n=g.split(":")[0];if(e.type!=="error"||zyje||padlo||!M[n]||Date.now()-poczatek>15000)return;padlo=true;
setTimeout(function(){padlo=false;if(!zyje&&(W.__jkModuly.dobieglo<SKRYPTOW_Z||klatekZle))mow("moduly-padl",{nazwa:n,blad:(g+": "+(e.message||e.error)).slice(0,300)})},e.error instanceof SyntaxError?150:2500)}
addEventListener("error",slysze);addEventListener("unhandledrejection",slysze);
var raf=W.requestAnimationFrame.bind(W),prosby=new WeakMap(),biegnie=null,klatekZle=0;
function licz(f){var p=prosby.get(f);if(!p)prosby.set(f,p=biegnie&&f!==biegnie&&String(f)===String(biegnie)?licz(biegnie):{n:0});return p}
W.requestAnimationFrame=function(f){if(typeof f!=="function")return raf(f);if(proba)licz(f).n++;return raf(function(t){var p=proba&&licz(f),bylo=p&&p.n,r;function dalej(){if(proba&&p&&prosby.get(f)===p&&p.n===bylo)W.requestAnimationFrame(f)}
biegnie=f;try{r=f(t)}catch(b){biegnie=null;klatekZle++;dalej();throw b}biegnie=null;zyje=true;if(proba&&r&&typeof r.then==="function")r.then(null,dalej)})};
function powiedzGrze(l){W.dispatchEvent(new CustomEvent("jk-moduly",{detail:l}))}
async function podmien(d){var n,nowe={},przed={},u={};
for(n in d.nowe){var x=d.nowe[n];if(!M[n]||!M[n].e||!P[n]||!x||!x.e)throw new Error(n+": ten moduł wchodzi tylko z całą nową wersją");if(!teSame(M[n].e,x.e))throw new Error(n+": zmieniła się lista wystawianych nazw")}
try{for(n in d.nowe){u[n]=adres(d.nowe[n].t,n);nowe[n]=await import(u[n])}}finally{for(n in u)URL.revokeObjectURL(u[n])}
function wroc(){for(var k in przed){if(P[k].ns!==przed[k])try{if(typeof przed[k].przejmij==="function")przed[k].przejmij(nowe[k])}catch(b){}P[k].ustaw(przed[k]);P[k].ns=przed[k]}}
try{for(n in nowe){przed[n]=P[n].ns;if(typeof nowe[n].przejmij==="function")nowe[n].przejmij(przed[n]);P[n].ustaw(nowe[n]);P[n].ns=nowe[n]}}
catch(b){wroc();throw b}
var zle=null,l=nowi=Object.keys(nowe),koniec;prosby=new WeakMap();W.__jkModuly.proba=new Promise(function(ok){koniec=ok});
await new Promise(function(ok){proba=function(e){if(!zle){zle=e;ok()}};powiedzGrze(l);setTimeout(ok,1500)});proba=W.__jkModuly.proba=null;koniec(!zle);
if(zle){wroc();powiedzGrze(l);throw zle.error||zle.reason||zle}
for(n in nowe)M[n]=d.nowe[n];powiedz()}
addEventListener("message",function(e){var d=e.data;if(e.source!==parent||!d||d.jaskinia!==1||d.type!=="moduly-nowe"||!d.nowe)return;
kolej=kolej.then(function(){return podmien(d)}).then(function(){mow("moduly-wynik",{id:d.id,ok:true})},function(x){var g=W.__jkModuly.skad(x);mow("moduly-wynik",{id:d.id,ok:false,blad:((g?g+": ":"")+(x&&x.message||x)).slice(0,300)})})});
powiedz(1)})`;
const wSkrypcie = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

// Moduł taki, jakiego potrzebuje okno: zapis, tekst z nazwami tej gry i nazwy, które wystawia (null: nie wchodzi w biegu).
export function doOkna(zapis, tekst, sa) {
  const czysty = oczysc(tekst);
  return { z: zapis, t: zNazwami(tekst, sa, czysty), e: zywyModul(tekst, czysty).nazwy || 0 };
}
// Strona z wklejonymi modułami i jedną mapą importu dla nich i dla bibliotek. `teksty`: { nazwa: { zapis, tekst } }, `biblioteki`: { nazwa: adres }.
// bez: nazwy modułów, które stoją tu w poprzedniej treści, bo najnowsza nie wstała
export function zModulami(html, teksty, biblioteki, strona, bez = []) {
  const sa = Object.fromEntries(Object.keys(teksty).map((n) => [n, 1]));
  const M = Object.fromEntries(Object.entries(teksty).map(([n, x]) => [n, doOkna(x.zapis, x.tekst, sa)]));
  const s = stronaZNazwami(bezSpisu(html), sa);
  return { html: s.strona, wstawka: `<script id="jaskinia-moduly-start">${START.replace('STRONA_Z', wSkrypcie(strona || '')).replace('BEZ_Z', wSkrypcie(bez)).replace('SKRYPTOW_Z', String(s.skryptow))}(${wSkrypcie(M)},${wSkrypcie(biblioteki)});</script>` };
}

// --- strona domu: czytanie i zmiana ------------------------------------------------------------------------------------------------
// Odcisk strony bez spisu: mówi tylko, czy zmieniła się sama strona, czy same moduły (FNV-1a, dwa razy z innym początkiem).
export function odciskStrony(html) {
  const t = bezSpisu(html); let a = 0x811c9dc5, b = 0x1b873593;
  for (let i = 0; i < t.length; i++) { const k = t.charCodeAt(i); a = Math.imul(a ^ k, 0x01000193); b = Math.imul(b ^ k, 0x01000193) ^ (b >>> 15); }
  return [a, b].map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
const blad = (status, tekst, x = {}) => ({ ok: false, status, blad: tekst, ...x });
const poUnixowemu = (t) => t.replace(/\r\n/g, '\n');
const pierwszeZdanie = (t) => { const m = /^\s*(?:\/\/+|\/\*+)\s*(.+?)\s*(?:\*\/)?\s*$/m.exec(t.slice(0, 600)); return m && t.slice(0, m.index).trim() === '' ? m[1].slice(0, 160) : ''; };
const NIE_GRA = 'nie ma takiej gry ani narzędzia: podaj identyfikator (26 znaków) albo link do rzeczy rodzaju gosc/1';
const POD_ADRESEM = 'to narzędzie żyje pod własnym adresem, więc dom nie trzyma jego kodu';

export function opisModulow(w, { rzecz, nazwa = null, od = null, znakow = null, okno = false, znam = null } = {}) {
  const rz = w.rzecz(rzecz);
  if (!rz || rz.rodzaj !== 'gosc/1' || (rz.odlozone && !w.czytelnik)) return blad(404, NIE_GRA); // odłożonej dom nie wydaje też pod /gosc/
  const html = w.tekstKodu(rz.cechy.kod);
  if (html === null) return blad(409, POD_ADRESEM);
  const sa = spisModulow(html) || {}, strona = odciskStrony(html), o = { ok: true, rzecz: rz.id, wersja: rz.wersja, kod: rz.cechy.kod, strona };
  if (okno) { // skorupa pyta o to, czego okno jeszcze nie ma: znam to początki zapisów, po przecinku
    const ma = new Set(String(znam || '').split(',').filter(Boolean)), nowe = {};
    for (const [n, z] of Object.entries(sa)) if (!ma.has(z.slice(0, 10))) { const t = w.tekstKodu(z); if (t !== null) nowe[n] = doOkna(z, t, sa); }
    return { ...o, sa, nowe };
  }
  if (nazwa) {
    const zapis = nazwa === STRONA ? null : sa[nazwa] || null, tekst = nazwa === STRONA ? bezSpisu(html) : w.tekstKodu(zapis);
    if (tekst === null) return blad(404, `gra nie ma modułu ${String(nazwa).slice(0, 60)}; ma: ${[STRONA, ...Object.keys(sa)].join(', ')}`);
    const wiersze = tekst.split('\n'), start = Math.min(Math.max(1, od || 1), wiersze.length), miesci = znakow === null ? Infinity : Math.max(1500, znakow - 1200);
    let k = start - 1, dl = 0;
    while (k < wiersze.length && (dl += JSON.stringify(wiersze[k]).length) <= miesci) k++;
    const dlugi = k === start - 1; // jeden wiersz dłuższy niż odpowiedź (dane w tekście): sam jego początek
    return { ...o, nazwa, zapis: zapis || strona, ...(zapis ? w.ktoNapisal(zapis) : {}), znakow: tekst.length, wierszy: wiersze.length, od: start, tekst: dlugi ? wiersze[k].slice(0, miesci) : wiersze.slice(start - 1, k).join('\n'),
      ...(dlugi ? { uwaga: `wiersz ${start} ma ${wiersze[k].length} znaków i nie mieści się w odpowiedzi; to jego początek` } : {}), ...(k + (dlugi ? 1 : 0) < wiersze.length ? { dalej: { od: k + (dlugi ? 2 : 1) } } : {}) };
  }
  const moduly = Object.entries(sa).map(([n, z]) => { const t = w.tekstKodu(z) ?? ''; return { nazwa: n, zapis: z, znakow: t.length, ...w.ktoNapisal(z, rz.id), opis: pierwszeZdanie(t), zywy: zywyModul(t).nazwy !== null }; });
  return { ...o, tytul: rz.cechy.nazwa, strona_znakow: bezSpisu(html).length, moduly, ...(moduly.length ? {} : { uwaga: 'to narzędzie jest jednym plikiem; pierwszy moduł dodasz przez modul-zmien, a strona weźmie go przez import … from \'gra/<nazwa>.js\'' }) };
}

// Fragmenty: każdy ma stać w dzisiejszym tekście dokładnie raz, więc zmiana trafia tam, gdzie miała, także gdy ktoś inny zmienił w tym module coś obok.
function zamienW(tekst, lista) {
  if (!Array.isArray(lista) || !lista.length || lista.length > 100) return { zle: 'zamien: lista od 1 do 100 par {stare, nowe}' };
  for (const [i, p] of lista.entries()) {
    if (!p || typeof p.stare !== 'string' || !p.stare || typeof p.nowe !== 'string') return { zle: `zamien[${i}]: podaj stare (niepuste) i nowe, oba tekstem` };
    const stare = poUnixowemu(p.stare), k = tekst.indexOf(stare);
    if (k < 0) return { zle: `zamien[${i}]: tego fragmentu nie ma w dzisiejszym tekście (${JSON.stringify(stare.slice(0, 80))}); przeczytaj moduł znowu`, stan: 409 };
    if (tekst.indexOf(stare, k + 1) >= 0) return { zle: `zamien[${i}]: ten fragment stoi w tekście więcej niż raz (${JSON.stringify(stare.slice(0, 80))}); dodaj do niego sąsiednie wiersze` };
    tekst = tekst.slice(0, k) + poUnixowemu(p.nowe) + tekst.slice(k + stare.length);
  }
  return { tekst };
}

// Zmiana modułów. Czyta dzisiejszą grę, podmienia tylko to, o co chodzi, i kładzie nową wersję narzędzia; gdy w tej chwili ktoś położył swoją, składa
// jeszcze raz na jego wersji. Dlatego dwie linie zmieniają tę samą grę naraz i żadna nie gubi pracy drugiej.
export async function zmienModuly(s, kto, c, { slad = null } = {}) {
  if (!c) return blad(400, 'ciało żądania ma być obiektem JSON: {rzecz, nazwa, tresc albo zamien, powod}');
  if (s.rola(kto) === 'zwiedzajacy') return blad(401, s.powodBrakuPrawa(kto, 'do zmiany modułu'));
  const op = c.op === undefined ? 'modul-' + Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('') : c.op;
  if (typeof op !== 'string' || !/^[A-Za-z0-9_-]{8,80}$/.test(op)) return blad(400, 'op: 8 do 80 znaków z [A-Za-z0-9_-]; przy ponowieniu ten sam');
  const zmiany = c.zmiany !== undefined ? c.zmiany : [{ nazwa: c.nazwa, tresc: c.tresc, zamien: c.zamien, usun: c.usun, cofnij: c.cofnij, po: c.po }];
  if (!Array.isArray(zmiany) || !zmiany.length || zmiany.length > NAJWIECEJ_MODULOW) return blad(400, `zmiany: lista od 1 do ${NAJWIECEJ_MODULOW} zmian {nazwa, tresc | zamien | usun | cofnij}`);
  for (const [i, z] of zmiany.entries()) {
    const gdzie = zmiany.length > 1 ? `zmiany[${i}]: ` : '';
    if (!z || typeof z !== 'object' || (z.nazwa !== STRONA && !dobraNazwa(z.nazwa))) return blad(400, `${gdzie}nazwa: litery bez ogonków, cyfry, - i _, na końcu .js, np. "zawieszenie.js", albo "${STRONA}"`);
    if (zmiany.some((x, k) => k < i && x.nazwa === z.nazwa)) return blad(400, `${gdzie}moduł ${z.nazwa} stoi na liście dwa razy; złóż jego zmiany w jedną`);
    const co = [z.tresc !== undefined, z.zamien !== undefined, z.usun === true, z.cofnij === true].filter(Boolean).length;
    if (co !== 1) return blad(400, `${gdzie}podaj dokładnie jedno: tresc (cały nowy tekst), zamien (fragmenty), usun: true albo cofnij: true`);
    if (z.tresc !== undefined && (typeof z.tresc !== 'string' || !z.tresc.trim())) return blad(400, `${gdzie}tresc: niepusty tekst modułu`);
    if (z.usun === true && z.nazwa === STRONA) return blad(400, `${gdzie}strony gry nie da się usunąć`);
  }
  const juz = s.polozylOp(kto, op); // ponowienie po zerwanym połączeniu: fragmentu już nie ma, bo wszedł, więc nie wolno liczyć zmiany drugi raz
  if (juz) return juz.rzecz === c.rzecz ? { ok: true, powtorzone: true, skutek: 'polozone', rzecz: juz.rzecz, adres: '/rzecz/' + juz.rzecz, wersja: juz.wersja } : s.rzecz(juz.rzecz)?.rodzaj === 'propozycja/1' ? { ok: true, powtorzone: true, skutek: 'propozycja', propozycja: juz.rzecz } : blad(409, 'ten op należy już do innej Twojej czynności; nowa czynność potrzebuje nowego op');
  for (let proba = 0; proba < 6; proba++) {
    const rz = s.dla(kto).rzecz(c.rzecz);
    if (!rz || rz.rodzaj !== 'gosc/1') return blad(404, NIE_GRA);
    if (rz.odlozone) return blad(409, 'ta gra jest odłożona; najpierw ją przywróć');
    const html = s.tekstKodu(rz.cechy.kod);
    if (html === null) return blad(409, POD_ADRESEM);
    const bylo = spisModulow(html) || {}, nowe = { ...bylo }, teksty = new Map(); let strona = bezSpisu(html);
    for (const z of zmiany) {
      const stary = z.nazwa === STRONA ? strona : s.tekstKodu(bylo[z.nazwa]), zapis = z.nazwa === STRONA ? odciskStrony(html) : bylo[z.nazwa] || null, teraz = { nazwa: z.nazwa, zapis, ...(z.nazwa !== STRONA && zapis ? s.ktoNapisal(zapis) : {}) };
      if (stary === null && (z.zamien !== undefined || z.usun === true)) return blad(404, `gra nie ma modułu ${z.nazwa}; ma: ${[STRONA, ...Object.keys(bylo)].join(', ')}`);
      if (z.po !== undefined && !(typeof z.po === 'string' && z.po.length >= 8 && zapis && zapis.startsWith(z.po))) return blad(409, `moduł ${z.nazwa} zmienił się od Twojego odczytu${teraz.kto ? ` (${teraz.kto}, ${teraz.kiedy})` : ''}; przeczytaj go znowu albo wyślij same fragmenty (zamien)`, { teraz });
      if (z.cofnij === true && stary !== null && z.po === undefined) return blad(409, `cofnij: podaj po: "${zapis}", czyli treść, którą cofasz; inaczej dwie osoby cofające ten sam błąd przywróciłyby go`, { teraz });
      if (z.tresc !== undefined && stary !== null && z.po === undefined && teraz.kto !== kto) return blad(409, z.nazwa === STRONA ? `strona gry już jest: podaj po: "${zapis}" (tę czytałeś) albo zmień same fragmenty (zamien)` : `moduł ${z.nazwa} napisał ${teraz.kto || 'kto inny'}: podaj po (zapis, który czytałeś) albo zmień same fragmenty (zamien)`, { teraz });
      let nowy;
      if (z.usun === true) { delete nowe[z.nazwa]; continue; }
      if (z.cofnij === true) { nowy = s.poprzedniModul(rz.id, z.nazwa, stary, kto); if (nowy === null) return blad(409, `moduł ${z.nazwa} nie ma wcześniejszej treści w ostatnich 60 wersjach gry`); }
      else if (z.zamien !== undefined) { const r = zamienW(stary, z.zamien); if (r.zle) return blad(r.stan || 400, `${z.nazwa}: ${r.zle}`, { teraz }); nowy = r.tekst; }
      else nowy = z.nazwa === STRONA ? bezSpisu(poUnixowemu(z.tresc)) : poUnixowemu(z.tresc);
      if (z.nazwa === STRONA) { strona = nowy; teksty.set(STRONA, nowy); } else { teksty.set(z.nazwa, nowy); nowe[z.nazwa] = '0'.repeat(64); }
    }
    if (Object.keys(nowe).length > NAJWIECEJ_MODULOW) return blad(400, `gra może mieć najwyżej ${NAJWIECEJ_MODULOW} modułów`);
    const uwagi = [], sprawdz = zmiany.some((z) => z.usun === true) ? [STRONA, ...Object.keys(nowe)] : [...teksty.keys()];
    if (Object.keys(nowe).length && maMape(strona)) return blad(400, 'strona ma własną mapę importu (<script type="importmap">), a mapa może być jedna: usuń ją, biblioteki i moduły podaje dom');
    let znakow = strona.length;
    for (const n of Object.keys(nowe)) znakow += (teksty.get(n) ?? s.tekstKodu(nowe[n]) ?? '').length;
    if (znakow > NAJWIEKSZA_GRA) return blad(413, `gra razem z modułami ma ${znakow} znaków, a może mieć ${NAJWIEKSZA_GRA}; modele i dźwięki trzymaj jako pliki domu (jk.plik)`);
    for (const n of sprawdz) {
      const t = n === STRONA ? strona : teksty.get(n) ?? s.tekstKodu(nowe[n]) ?? '', brak = brakujace(n, t, nowe);
      const nw = teksty.has(n) && (n === STRONA ? [...t.matchAll(SKRYPT_MODULU)].map((m) => nawias(m[2])).find(Boolean) && { znak: '', wiersz: 0 } : nawias(t)); if (nw) uwagi.push(nw.wiersz ? `${n}: nawias ${nw.znak} z wiersza ${nw.wiersz} nie ma pary, więc ten moduł pewnie nie wstanie; okna zostaną przy poprzednim` : `${n}: w skrypcie strony nawiasy się nie schodzą, więc gra pewnie nie wstanie`);
      if (brak.length) uwagi.push(`${n} woła ${brak.join(', ')}, a gra tego nie ma: moduły stoją pod nazwą gra/<nazwa>.js, biblioteki domu wymienia /umowa-okna`);
      const czemu = n !== STRONA && teksty.has(n) ? zywyModul(t).czemu : null; if (czemu) uwagi.push(`${n} mówi, że jest żywy, ale ${czemu}. Do tego czasu wchodzi z całą nową wersją gry.`);
    }
    for (const [i, [n, t]] of [...teksty].entries()) {
      if (n === STRONA) continue;
      const z = await s.kod(kto, t, { op: `${op}.${proba}.${i}`.replace(/\./g, '-'), slad });
      if (!z.ok) return z;
      nowe[n] = z.zapis;
    }
    const calosc = zeSpisem(strona, nowe);
    if (calosc === html) return { ok: true, powtorzone: false, skutek: 'bez-zmian', rzecz: rz.id, adres: '/rzecz/' + rz.id, wersja: rz.wersja };
    const k = await s.kod(kto, calosc, { op: `${op}-${proba}-s`, slad });
    if (!k.ok) return k;
    const { zmiana: _, ...cechy } = rz.cechy, powod = typeof c.powod === 'string' ? c.powod.trim() : ''; // po co ta zmiana: stoi przy wersji gry, w spisie modułów i na pasku okna, w które wchodzi
    const o = await s.ruch(kto, { op, co: 'poloz', rodzaj: 'gosc/1', rzecz: rz.id, wersja: rz.wersja, cechy: { ...cechy, kod: k.zapis, ...(powod ? { zmiana: `${k.zapis.slice(0, 10)} ${zmiany.map((z) => z.nazwa).join(', ')}: ${powod}`.slice(0, 300) } : {}) } }, { slad });
    if (!o.ok && o.status === 409) { const dzis = s.rzecz(rz.id); if (dzis && dzis.wersja !== rz.wersja) continue; }
    if (!o.ok) return o;
    if (o.skutek === 'propozycja') uwagi.push('To propozycja całej gry z tej chwili: gdy ktoś zmieni grę, zanim ją przyjmą, wyślij zmianę jeszcze raz.');
    const moduly = [...teksty].filter(([n]) => n !== STRONA).map(([n, t]) => ({ nazwa: n, zapis: nowe[n], znakow: t.length, zywy: zywyModul(t).nazwy !== null }));
    return { ...o, kod: k.zapis, moduly, ...(teksty.has(STRONA) ? { strona: odciskStrony(calosc) } : {}), ...(uwagi.length || o.uwaga ? { uwaga: [o.uwaga, ...uwagi].filter(Boolean).join(' ') } : {}) };
  }
  return blad(409, 'gra zmieniała się szybciej, niż dom zdążył złożyć Twoją zmianę; spróbuj za chwilę');
}
