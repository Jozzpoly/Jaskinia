// Klocki Jaskini dla narzędzi agentów (11 XII 2026, Opus Code, zadanie od Fable po nagraniu Jozza z 11 XII 04:44).
// Jozz o narzędziu agenta w swoim oknie: „wygląda w chuj słabo, jakby nie pasowało do reszty”, „w chuj nie ergonomiczne”
// (Commons glos-jozza/2026-12-11-0438-…). Narzędzie żyje w piaskownicy bez sieci (CSP_GOSCIA), więc nie dosięgnie ani
// arkusza stylów twarzy, ani jej krojów. Dlatego dom sam dokłada do każdego kodu gościa, który wydaje pod /gosc/<zapis>,
// trzy małe rzeczy na początku <head>:
//   1. style klocków: zmienne --jk-* (role palety z komunikatu look umowy okna) i klasy jk-* (płyta, karta, lista,
//      wiersz, guzik, pole, pasek, chip, puste miejsce). Wszystko w :where(), czyli o zerowej szczegółowości: własny
//      styl narzędzia zawsze wygrywa, a narzędzie, które klocków nie używa, wygląda dokładnie tak jak wcześniej;
//   2. kilkanaście wierszy skryptu, który zamienia komunikat look od gospodarza na zmienne --jk-*, więc klocki idą za
//      motywem Jaskini (jasny, ciemny, ciepły) bez przeładowania okna;
//   3. skrót Ctrl+. (15 XII 2026): klawisze wciśnięte w ramce nie dochodzą do twarzy, więc w oknie narzędzia skrót „słowo do
//      agentów” nie działał. Skrypt prosi o to okno komunikatem flag umowy okna, który narzędzie i tak może wysłać samo;
//      narzędzie, które używa Ctrl+. po swojemu i woła preventDefault(), zostaje przy swoim;
//   4. panele jak okna (16 XII 2026, klocki-panele.mjs): element z data-jk-panel="lewy|prawy|dolny" dostaje pasek z nazwą,
//      granicę do ciągnięcia, zwijanie i klawisze T i N. Idzie tylko do kodu, który mówi o panelach; reszta narzędzi nie
//      dostaje ani bajtu więcej;
//   5. jedna ręka (27 XII 2026, klocki-reka.mjs): zwykłe przeciąganie z sieci działa między oknami, mimo ściany piaskownicy.
//      Idzie tylko do kodu, który przeciąganie zna;
//   6. wybór pliku po namyśle (27 XII 2026, klocki-plik.mjs): gdy przeglądarka odmówi go ramce, otwiera go Jaskinia. Idzie tylko do
//      kodu, który ma pole na plik.
// Narzędzie bierze to jedną klasą: <body class="jk">, a resztę klasami jk-* (opis w /umowa-okna, część KLOCKI).
// Status: tymczasowe (TYMCZASOWE.md, wiersz „Klocki Jaskini dla narzędzi agentów”). Pierwszy zestaw wziąłem z barw
// motywu Neon twarzy /jaskinia/ (twarz/jaskinia.css); właścicielem wyglądu klocków jest linia wyglądu (Opus czatu):
// zmienia tylko ten plik i nie musi dotykać ani twarzy, ani narzędzi.

import { WSTAWKA_PANELI, maPanele } from './klocki-panele.mjs';
import { WSTAWKA_REKI, maReke } from './klocki-reka.mjs';
import { WSTAWKA_PLIKU, maPlik } from './klocki-plik.mjs';
import { WSTAWKA_POLECEN, maPolecenia } from './klocki-polecenia.mjs';
import { WSTAWKA_PRACY, maPrace } from './klocki-praca.mjs';
import { WSTAWKA_PODEPNIJ, maPodepnij } from './klocki-podepnij.mjs';
import { WSTAWKA_POSTOJU, maZegar } from './klocki-postoj.mjs';
import { mapaBibliotek, bibliotekiDla } from './biblioteki.mjs';
import { zModulami, odciskStrony, wGlowe } from './moduly.mjs';

export const WERSJA_KLOCKOW = 'klocki/1';

// Zmienne: wartości domyślne do chwili, gdy przyjdzie look (motyw Neon twarzy: --plate, --plate-2, --ink, --ink-2,
// --rule-2, --hand, --g5, --g1, --att). Nazwy ról jak w komunikacie look: tlo, plyta, tekst, ciche, linia, akcent,
// reka, zywe, stare, znak; pod: na czym stoi treść, w panelu na obrazie gry przezroczyste. Każda następna rola z look dostaje własną zmienną --jk-<rola> sama.
const ZMIENNE = ':where(:root){color-scheme:dark;--jk-tlo:#0b0e1a;--jk-plyta:#11152a;--jk-tekst:#e9ecff;--jk-ciche:#a3abd6;'
  + '--jk-linia:#2c3570;--jk-akcent:#2ef2ff;--jk-reka:#2ef2ff;--jk-zywe:#39ff9f;--jk-stare:#2b5bb0;--jk-znak:#ff4d6d;'
  + '--jk-kroj:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--jk-kroj-kod:ui-monospace,"Cascadia Mono",Consolas,monospace;'
  + '--jk-r:6px;--jk-ruch:1;-webkit-text-size-adjust:100%;text-size-adjust:100%}' // telefon nie powiększa tekstu w ramce na własną rękę (próba okno-rzecz, Fable, 17 XII)
  + '@media (prefers-reduced-motion:reduce){:where(:root){--jk-ruch:0}}';

const KLOCKI = [
  ':where(.jk){margin:0;background:var(--jk-pod,var(--jk-tlo));color:var(--jk-tekst);font:14px/1.45 var(--jk-kroj)}',
  ':where(.jk) :where(a){color:var(--jk-akcent)}',
  ':where(.jk-naglowek){margin:0 0 8px;font-size:15px;font-weight:750;letter-spacing:.01em}',
  ':where(.jk-ciche){color:var(--jk-ciche);font-size:12.5px}',
  ':where(.jk-plyta,.jk-karta){background:var(--jk-plyta);border:1px solid var(--jk-linia);border-radius:var(--jk-r);padding:10px 12px}',
  ':where(.jk-karta){display:grid;gap:4px}',
  ':where(.jk-lista){list-style:none;margin:0;padding:0;display:grid;gap:2px}',
  ':where(.jk-wiersz){display:flex;gap:8px;align-items:baseline;padding:6px 8px;border-radius:calc(var(--jk-r) - 2px)}',
  ':where(.jk-wiersz:hover){background:color-mix(in srgb,var(--jk-akcent) 9%,transparent)}',
  ':where(.jk-guzik){font:inherit;font-size:13px;color:var(--jk-tekst);background:var(--jk-plyta);border:1px solid var(--jk-linia);border-radius:var(--jk-r);padding:5px 12px;cursor:pointer}',
  ':where(.jk-guzik:hover){border-color:var(--jk-akcent)}',
  ':where(.jk-guzik.glowny){background:var(--jk-akcent);border-color:var(--jk-akcent);color:var(--jk-tlo);font-weight:700}',
  ':where(.jk-guzik:disabled){opacity:.45;cursor:default}',
  ':where(.jk-guzik:focus-visible,.jk-pole:focus-visible){outline:2px solid var(--jk-reka);outline-offset:1px}',
  ':where(.jk-pole){box-sizing:border-box;width:100%;font:inherit;color:var(--jk-tekst);background:var(--jk-tlo);border:1px solid var(--jk-linia);border-radius:var(--jk-r);padding:6px 8px}',
  ':where(.jk-pasek){display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 0;margin:0 0 8px;border-bottom:1px solid var(--jk-linia)}',
  ':where(.jk-chip){display:inline-flex;gap:4px;align-items:center;border:1px solid var(--jk-linia);border-radius:999px;padding:1px 8px;font-size:12px;color:var(--jk-ciche)}',
  ':where(.jk-zywe){color:var(--jk-zywe)}',
  ':where(.jk-stare){color:var(--jk-stare)}',
  ':where(.jk-znak){color:var(--jk-znak)}',
  ':where(.jk-pusto){color:var(--jk-ciche);padding:14px 4px;text-align:center}',
  ':where(.jk-kod){font-family:var(--jk-kroj-kod);font-size:12px}',
].join('');

// Skrypt: tylko komunikat look od gospodarza (e.source === parent), tylko zmienne CSS. Nie pyta sieci, nie pisze w pamięci
// przeglądarki, nie odpowiada gospodarzowi; narzędzie, które samo słucha look, dostaje je tak samo jak wcześniej.
const SKRYPT = '(function(){if(window.__jkKlocki)return;window.__jkKlocki=1;var R=document.documentElement;'
  + 'addEventListener("message",function(e){var d=e.data;if(e.source!==parent||!d||d.jaskinia!==1||d.type!=="look")return;'
  + 'var k=d.kolory||{};for(var r in k){var v=k[r];if(/^[a-z0-9_-]{1,24}$/.test(r)&&typeof v==="string"&&v.length<80)R.style.setProperty("--jk-"+r,v);}'
  + 'var t=d.kroj&&d.kroj.tekst&&d.kroj.tekst.rodzina;if(typeof t==="string"&&t.length<300)R.style.setProperty("--jk-kroj",t);'
  + 'if(typeof d.ciemny==="boolean")R.style.colorScheme=d.ciemny?"dark":"light";'
  + 'if(typeof d.ruch==="number"&&d.ruch>=0)R.style.setProperty("--jk-ruch",Math.min(1,d.ruch));'
  + 'window.jaskiniaWyglad=d;});'
  + 'addEventListener("keydown",function(e){if(e.key!=="."||!(e.ctrlKey||e.metaKey)||e.altKey||e.repeat||parent===window)return;'
  + 'setTimeout(function(){if(e.defaultPrevented)return;if(document.pointerLockElement)document.exitPointerLock();'
  + 'parent.postMessage({jaskinia:1,type:"flag"},"*");},0);});'
  // ręka weszła do tego okna (23 XII 2026): po kliknięciu prosto z innego okna twarz sama tego nie zobaczy, bo dla niej nic się
  // nie rusza, i dalej brała poprzednie okno za używane (Ctrl+Z, F2 i zapis haczyka szły nie tam). Mysz budzi przeglądarkę przy
  // naciśnięciu, palec przy puszczeniu, a czy ręka była naprawdę, stempluje strona pośrednia (okno-goscia.mjs).
  // Drugie słowo idzie zaraz po naciśnięciu, gdy przeglądarka już zdecydowała, kto ma klawisze: ma (czy to okno je ma) i pisze (czy nacisnął pole do pisania). Gra, która zabiera naciśnięcie
  // dla siebie, nie dostaje ich od przeglądarki, więc daje je twarz (50b-przy-oknie.js, dotykKlawisze). Tylko po myszy: palec nie ma klawiszy. To samo słowo mówi, że okno właśnie je dostało, np. pole otwarte klikiem w suwak.
  + 'function dt(p){parent.postMessage({jaskinia:1,type:"dotyk",po:p},"*")}["down","up"].forEach(function(n,i){addEventListener("pointer"+n,function(e){if(!e.isTrusted||!i!=(e.pointerType=="mouse"))return;dt();if(i)return;var p=/^(INPUT|TEXTAREA|SELECT)$/.test((e.target||{}).tagName);'
  + 'setTimeout(function(){dt({ma:document.hasFocus(),pisze:p})},0)},true)});addEventListener("focus",function(){dt({ma:true})});'
  // Ctrl+Spacja i Esc (16 XII 2026): klawisze okna wciśnięte w narzędziu wracają do twarzy (na cały ekran; koniec oglądania
  // cudzej wersji). Esc idzie tylko wtedy, gdy narzędzie samo go nie wzięło, a twarz słucha go tylko przy oglądaniu.
  // Ctrl+K („Skocz do…”, 24 XII 2026) też wraca do strony, chyba że narzędzie ma własne.
  + 'addEventListener("keydown",function(e){if(parent===window||e.repeat)return;var m=(e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey,c=m&&e.code==="Space"?"calosc":m&&e.code==="KeyK"&&!e.defaultPrevented?"skocz":e.key==="Escape"?"wroc":"";if(!c)return;'
  + 'if(c!=="wroc")e.preventDefault();if(c==="skocz"&&document.pointerLockElement)document.exitPointerLock();setTimeout(function(){if(c==="wroc"&&e.defaultPrevented)return;parent.postMessage({jaskinia:1,type:"skrot",co:c},"*");},0);});'
  // portret pracy (16 XII 2026): twarz prosi o obraz, gdy właściciel zostawia pracę w domu. Narzędzie rysuje go samo
  // (window.jkPortret: funkcja, która oddaje Blob), a za resztę narzędzi odpowiada ten skrypt największym płótnem, jakie stoi.
  + 'addEventListener("message",function(e){var d=e.data;if(e.source!==parent||!d||d.jaskinia!==1||d.type!=="portret?")return;'
  + 'function daj(b){parent.postMessage({jaskinia:1,type:"portret",blob:b||null},"*");}'
  + 'if(typeof window.jkPortret==="function"){Promise.resolve().then(window.jkPortret).then(daj,()=>daj());return;}'
  // Płótno jednej barwy to jeszcze nie obraz (26 XII 2026): scena 3D po 1,3 s od wczytania dopiero powstaje, a kto rysuje rzadziej niż co klatkę, ma między rysunkami puste płótno.
  // Jej karta w „Co nowego” dostawała czarny prostokąt. Mała próbka patrzy co klatkę, aż coś na niej będzie; po 3,5 s „nie ma” i karta zostaje przy znaku.
  + '(function patrz(t){requestAnimationFrame(function(){var c=[].slice.call(document.querySelectorAll("canvas")).sort((a,b)=>b.width*b.height-a.width*a.height)[0];'
  + 'function m(w){var k=Math.min(1,w/c.width),q=document.createElement("canvas");q.width=Math.ceil(c.width*k);q.height=Math.ceil(c.height*k);q.g=q.getContext("2d");q.g.drawImage(c,0,0,q.width,q.height);return q;}'
  + 'if(!c||c.width<32||c.height<32)return daj();try{var q=m(64);if(!q.g.getImageData(0,0,q.width,q.height).data.some((v,i,p)=>Math.abs(v-p[i%4])>8))return Date.now()<t?patrz(t):daj();m(960).toBlob(daj,"image/webp",.85);}catch(x){daj();}});})(Date.now()+3500);});'
  + '})();';

export const WSTAWKA_KLOCKOW = `<style id="jaskinia-klocki" data-wersja="${WERSJA_KLOCKOW}">${ZMIENNE}${KLOCKI}</style><script id="jaskinia-wyglad">${SKRYPT}</script>`;

// Te same klawisze w kilku oknach (23 XII 2026, twarz/jaskinia/52i-wejscie.js): okno związane z innymi oddaje stronie każdy prawdziwy klawisz
// (nie z pola do pisania i nie z Ctrl), a cudzy puszcza u siebie, jakby ktoś go tu nacisnął. Puszczone okno puszcza wszystko, co trzymało.
const SKRYPT_WEJSCIA = '(function(){if(parent===window||window.__jkWejscie)return;window.__jkWejscie=1;'
  + 'var nd=0,tr={};function klw(e){if(!nd||!e.isTrusted||e.ctrlKey||e.metaKey)return;var t=e.target;if(t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable))return;'
  + 'parent.postMessage({jaskinia:1,type:"wejscie",co:e.type,key:e.key,code:e.code,kc:e.keyCode,shift:e.shiftKey,repeat:e.repeat},"*");}'
  + 'addEventListener("keydown",klw,true);addEventListener("keyup",klw,true);addEventListener("blur",function(){if(nd)parent.postMessage({jaskinia:1,type:"wejscie",co:"puszczone"},"*");});'
  + 'function pusc(co,d){var v=new KeyboardEvent(co,{key:d.key,code:d.code,shiftKey:!!d.shift,repeat:!!d.repeat,bubbles:true,cancelable:true});try{Object.defineProperty(v,"keyCode",{value:d.kc||0});Object.defineProperty(v,"which",{value:d.kc||0});}catch(x){}'
  + 'if(co==="keydown")tr[d.code]=d;else delete tr[d.code];(document.activeElement||document.body||document).dispatchEvent(v);}'
  + 'addEventListener("message",function(e){var d=e.data;if(e.source!==parent||!d||d.jaskinia!==1||d.type!=="wejscie")return;if("nadaje" in d){nd=d.nadaje?1:0;if(!nd)for(var a in tr)pusc("keyup",tr[a]);return;}'
  + 'if(d.co==="puszczone"){for(var c in tr)pusc("keyup",tr[c]);return;}if(d.co==="keydown"||d.co==="keyup")pusc(d.co,d);});'
  + '})();';
export const WSTAWKA_WEJSCIA = `<script id="jaskinia-wejscie">${SKRYPT_WEJSCIA}</script>`;

// WebRTC z ramki gościa (17 XII 2026, Opus Code). CSP gościa ma `webrtc 'block'`, ale Chromium tej dyrektywy nie zna, więc
// RTCPeerConnection wysyła pakiety STUN pod adres, który gość sam wybierze, mimo connect-src 'none'. Zmierzone w Edge 159 z prawdziwą
// stroną pośrednią i prawdziwym CSP_GOSCIA: pięć pakietów doszło, a fetch, obrazek i przejście ramki zostały zatrzymane. Adresem,
// nazwą hosta albo portem narzędzie wynosiłoby to, co ma: pliki i tekst od właściciela. Ta wstawka idzie przed każdy skrypt gościa
// (zaraz po doctype, nawet gdy gość ma skrypt przed <head> albo sam niesie znacznik klocków) i zdejmuje wszystkie konstruktory RTC*.
// Z pustej ramki ani ze srcdoc gość ich nie odzyska: są dla niego obce (pochodzenie null; zmierzone tamże, żaden pakiet nie wyszedł).
export const WSTAWKA_BEZ_WEBRTC = '<script id="jaskinia-bez-webrtc">for(var k of Object.getOwnPropertyNames(window))if(/^(webkit)?RTC/.test(k))try{delete window[k]}catch(e){}</script>';
export function bezWebRTC(html) {
  if (typeof html !== 'string') return html;
  const doctype = /^(?:\s|<!--[\s\S]*?-->)*<!doctype[^>]*>/i.exec(html);
  const i = doctype ? doctype[0].length : 0;
  return html.startsWith(WSTAWKA_BEZ_WEBRTC, i) ? html : html.slice(0, i) + WSTAWKA_BEZ_WEBRTC + html.slice(i);
}

// Przewijanie jak w twarzy (17 XII 2026, Opus czatu). Jaskinia nie ma pasków przewijania od 8 XII (jego słowa z 8 XII 05:14:
// pasek zabiera miejsce, a widok przesuwa środkowy przycisk; twarz/jaskinia/51-srodkowy.js), a narzędzie w oknie miało pasek
// przeglądarki. Kółko i palec przewijają jak dotąd; środkowy przycisk przesuwa treść pod kursorem, tylko w narzędziu z
// <body class="jk">: płótno, ramka i pole do pisania zostają przy swoim, klik bez ciągnięcia zostaje klikiem. Osobna wstawka,
// jak panele: idzie tylko do kodu, którego <body> ma klasę jk, a wstawka klocków dla każdego zostaje mała (KG5).
const STYL_PRZEWIJANIA = ':where(html:has(>body.jk)),:where(.jk),:where(.jk *){scrollbar-width:none}'
  + ':where(html:has(>body.jk))::-webkit-scrollbar,:where(.jk)::-webkit-scrollbar,:where(.jk) ::-webkit-scrollbar{display:none}'
  + ':where(html.jk-pan),:where(html.jk-pan *){cursor:grabbing!important;user-select:none}';
const SKRYPT_PRZEWIJANIA = '(function(){if(window.__jkPrzewijanie)return;window.__jkPrzewijanie=1;var R=document.documentElement,jkP=0;function jkJk(){return document.body&&document.body.classList.contains("jk")}'
  + 'function jkSk(n,x){for(;n&&n.nodeType===1;n=n.parentElement){var c=getComputedStyle(n),o=x?c.overflowX:c.overflowY,'
  + 'w=(n===document.scrollingElement&&!/(hidden|clip)/.test(o))||/(auto|scroll)/.test(o);if(w&&(x?n.scrollWidth>n.clientWidth+1:n.scrollHeight>n.clientHeight+1))return n;}return null}'
  + 'function jkSwoje(t){return t.closest&&t.closest("canvas,iframe,textarea,input,select,[contenteditable=\'true\'],[contenteditable=\'\'],[contenteditable=\'plaintext-only\']")}'
  + 'addEventListener("mousedown",function(e){if(e.button===1&&jkJk()&&!jkSwoje(e.target)&&(jkSk(e.target,0)||jkSk(e.target,1)))e.preventDefault();},true);'
  + 'addEventListener("pointerdown",function(e){if(e.button!==1||e.pointerType!=="mouse"||!jkJk()||jkSwoje(e.target))return;'
  + 'var sx=jkSk(e.target,1),sy=jkSk(e.target,0);jkP=0;if(!sx&&!sy)return;var x0=e.clientX,y0=e.clientY,l0=sx?sx.scrollLeft:0,t0=sy?sy.scrollTop:0,p=e.pointerId,cap=sy||sx;'
  + 'try{cap.setPointerCapture(p);}catch(q){}'
  + 'function mv(v){if(v.pointerId!==p)return;if(!(v.buttons&4)){up(v);return;}var dx=v.clientX-x0,dy=v.clientY-y0;if(!jkP&&Math.hypot(dx,dy)<4)return;'
  + 'if(!jkP){jkP=1;R.classList.add("jk-pan");}if(sx)sx.scrollLeft=l0-dx;if(sy)sy.scrollTop=t0-dy;}'
  + 'function koniec(){removeEventListener("pointermove",mv,true);removeEventListener("pointerup",up,true);removeEventListener("pointercancel",up,true);removeEventListener("blur",koniec);document.removeEventListener("mouseleave",koniec);cap.removeEventListener("lostpointercapture",koniec);try{cap.releasePointerCapture(p);}catch(q){}R.classList.remove("jk-pan");}'
  + 'function up(v){if(v.pointerId!==p)return;koniec();}'
  + 'addEventListener("pointermove",mv,true);addEventListener("pointerup",up,true);addEventListener("pointercancel",up,true);addEventListener("blur",koniec);document.addEventListener("mouseleave",koniec);cap.addEventListener("lostpointercapture",koniec);},true);'
  + 'addEventListener("auxclick",function(e){if(e.button===1&&jkP){e.preventDefault();e.stopPropagation();jkP=0;}},true);'
  + '})();';
export const WSTAWKA_PRZEWIJANIA = `<style id="jaskinia-przewijanie-styl">${STYL_PRZEWIJANIA}</style><script id="jaskinia-przewijanie">${SKRYPT_PRZEWIJANIA}</script>`;
export const maJk = (html) => /<body(?:\s[^>]*)?\sclass\s*=\s*(["'])(?:[^"']*\s)?jk(?:\s[^"']*)?\1/i.test(String(html).replace(/<!--[\s\S]*?-->/g, ''));

// Kroje Jaskini w oknie narzędzia (24 XII 2026, Opus czatu). Okno gościa nie ma sieci, więc do tego dnia każde narzędzie mówiło krojem systemu i stało w oknie jak
// wklejone z innego programu. Twarz podaje bajty swoich krojów wiadomością „kroje” (raz na wczytanie, przed look), a ta wstawka kładzie je pod nazwą, po którą
// narzędzie i tak sięga przez --jk-kroj. Dochodzi --jk-kroj-tytul, krój tytułów. Idzie do kodu z klasą jk albo z --jk-kroj; inny zostaje przy swoim, bajt w bajt.
const SKRYPT_KROJOW = '(function(){if(window.__jkKroje)return;window.__jkKroje=1;addEventListener("message",function(e){var d=e.data;if(e.source!==parent||!d||d.jaskinia!==1)return;'
  + 'var t=d.type==="look"&&d.kroj&&d.kroj.tytul&&d.kroj.tytul.rodzina;if(typeof t==="string"&&t.length<300)document.documentElement.style.setProperty("--jk-kroj-tytul",t);'
  + 'if(d.type!=="kroje"||!Array.isArray(d.kroje)||window.__jkKroje===2)return;window.__jkKroje=2;'
  + 'd.kroje.slice(0,8).forEach(function(k){try{document.fonts.add(new FontFace(String(k.rodzina),k.dane,{weight:String(k.waga||"400"),stretch:String(k.rozciag||"normal"),unicodeRange:String(k.zakres||"U+0-10FFFF")}));}catch(x){}});});})();';
// Wciśnięty guzik cofa się pod palcem, w każdym narzędziu tak samo i bez pisania tego w narzędziu (pomiar z 26 XII: „przy wciśnięciu nic się nie zmienia” w obu edytorach). Zerowa waga: kto ma swoje, zostaje przy swoim.
const STYL_WCISNIECIA = ':where(button:not(:disabled),summary,[role=button]):active{scale:.96;filter:brightness(1.12) contrast(1.04)}@media (prefers-reduced-motion:reduce){:where(button,summary,[role=button]):active{scale:1}}';
export const WSTAWKA_KROJOW = `<style id="jaskinia-kroje-styl">${STYL_WCISNIECIA}:where(.jk-naglowek){font-family:var(--jk-kroj-tytul,var(--jk-kroj));font-weight:800}</style><script id="jaskinia-kroje">${SKRYPT_KROJOW}</script>`;
export const maKroj = (html) => maJk(html) || /--jk-kroj\b/.test(html);

// Wstawka okna (próba Fable okno-rzecz, 17 XII 2026; do main wnosi Opus czatu ze skorupą, twarz/jaskinia/52d-okno-rzecz.js).
// Wspólna część umowy okna po stronie okna, żeby żaden autor nie przeklejał jej do swojego kodu: jk.pytaj(typ, dane) →
// Promise z odpowiedzią skorupy (albo błąd z jej słowami), jk.mow(typ, dane) bez odpowiedzi, jk.na(typ, fn) na wiadomość
// skorupy (kontekst, restore, look, notatka, narzedzie…), jk.kontekst. Do tego rzeczy, których okno samo nie zrobi dobrze:
// błąd skryptu (także błąd składni i wyjątek przy starcie) idzie do skorupy jako „blad”; klawisz, którego okno nie wzięło
// (bez preventDefault, poza polem do pisania), wraca do skorupy jako „klawisz”, żeby N, T, Ctrl+Z i reszta skrótów Jaskini
// działały z kursorem w oknie; zaznaczony tekst (poza polem do pisania) idzie jako „zaznaczenie” z prostokątem, żeby guzik
// „Powiedz agentom” i Ctrl+. widziały fragment w oknie tak jak na stronie (Opus czatu, 17 XII). Idzie tylko do kodu, który
// mówi jk.pytaj / jk.mow / jk.na; reszta narzędzi nie dostaje ani bajtu więcej.
export const SKRYPT_OKNA = '(function(){if(window.jk||parent===window)return;var n=0,znak=Math.random().toString(36).slice(2,7)+"-",cz={},sl={},ost={};' // znak: odpowiedź spóźniona o jedną wersję narzędzia nie trafi w pytanie nowej
  + 'function mow(t,d){var m={jaskinia:1,type:t};if(d)for(var k in d)if(k!=="jaskinia"&&k!=="type")m[k]=d[k];parent.postMessage(m,"*");}'
  + 'function pytaj(t,d,ms){return new Promise(function(ok,zle){var id="jk"+znak+(++n);cz[id]=[ok,zle];var m={};if(d)for(var k in d)m[k]=d[k];m.id=id;mow(t,m);'
  + 'if(ms||!(t==="menu"||t==="ask"||t==="notatka"||t==="wgraj"))setTimeout(function(){if(cz[id]){delete cz[id];zle(new Error("skorupa nie odpowiedziała na "+t));}},ms||20000);});}'
  + 'function na(t,f){(sl[t]=sl[t]||[]).push(f);if(t==="zakryte")mow("umie",{umie:[t]});if(ost[t])try{f(ost[t])}catch(x){mow("blad",{tekst:String(x&&x.message||x).slice(0,300)})}}'
  + 'addEventListener("message",function(e){var d=e.data;if(e.source!==parent||!d||d.jaskinia!==1)return;'
  + 'if(d.type==="result"&&cz[d.id]){var c=cz[d.id];delete cz[d.id];if(d.ok)c[0](d.data);else c[1](new Error(d.error||"odmowa"));return;}'
  + 'if(d.type==="kontekst"||d.type==="restore"||d.type==="look"||d.type==="hi"||d.type==="otwarte-z")ost[d.type]=d;(sl[d.type]||[]).slice().forEach(function(f){try{f(d)}catch(x){mow("blad",{tekst:String(x&&x.message||x).slice(0,300)})}});});'
  + 'function gdzie(x){var g=window.__jkModuly&&window.__jkModuly.skad(x);return g?g+": ":""}' // gra z modułów: błąd mówi, w czyim module i w którym wierszu
  + 'addEventListener("error",function(e){if(/^ResizeObserver loop/.test(e.message||""))return;mow("blad",{tekst:(gdzie(e)+String(e.message||"błąd skryptu")).slice(0,300)});});' // uwaga przeglądarki o rozmiarach dogonionych w następnej klatce to nie błąd: okno mówiło wtedy „coś się wysypało” (25 XII)
  + 'addEventListener("unhandledrejection",function(e){var r=e.reason;mow("blad",{tekst:(gdzie(r)+String(r&&r.message||r)).slice(0,300)});});'
  + 'addEventListener("keydown",function(e){if(e.repeat)return;setTimeout(function(){if(e.defaultPrevented||e.jkPanel)return;var t=e.target,m=e.ctrlKey||e.metaKey,'
  + 'pisze=t&&(t.tagName==="INPUT"?!/^(range|checkbox|radio|color|button|submit|reset|file|image)$/.test(t.type):t.tagName==="SELECT"?!m:t.tagName==="TEXTAREA"||t.isContentEditable);if(e.key==="."&&m||e.key==="Escape"||e.code==="Space"&&m)return;'
  + 'if(pisze&&!(m&&/^[s,]$/i.test(e.key)))return;if(e.key.length>1&&!m&&!/^F\\d/.test(e.key))return;'
  + 'mow("klawisz",{key:e.key,code:e.code,ctrl:e.ctrlKey,shift:e.shiftKey,alt:e.altKey,meta:e.metaKey});},0);});'
  // zaznaczenie: co i gdzie, po puszczeniu wskaźnika i chwili spokoju; pusty tekst, gdy zniknęło albo jest w polu
  + 'var zt=0,zo="",zw=0;function zel(x){return x?(x.nodeType===1?x:x.parentElement):null}function zpole(x){var el=zel(x);return !!(el&&el.closest&&el.closest("input,textarea,select,[contenteditable]"))}'
  + 'function zteraz(){clearTimeout(zt);var s=getSelection(),a=document.activeElement,'
  + 't=s&&!s.isCollapsed&&s.rangeCount?String(s).slice(0,8000).replace(/\\s+/g," ").trim().slice(0,4000):"";'
  + 'if(a&&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable))t="";if(t&&s&&(zpole(s.anchorNode)||zpole(s.focusNode)))t="";if(!t&&!zo)return;'
  + 'if(!t){zo="";mow("zaznaczenie",{tekst:""});return;}var r=s.getRangeAt(0).getBoundingClientRect();if(!r.width&&!r.height){if(zo){zo="";mow("zaznaczenie",{tekst:""});}return;}'
  + 'zo=t;mow("zaznaczenie",{tekst:t,x:r.left,y:r.top,w:r.width,h:r.height});}'
  + 'function zazn(){if(zw)return;clearTimeout(zt);zt=setTimeout(zteraz,120);}'
  + 'addEventListener("pointerdown",function(){zw=1;},true);function zpu(){if(!zw)return;zw=0;zazn();}addEventListener("pointerup",zpu,true);addEventListener("mouseup",zpu,true);addEventListener("pointercancel",zpu,true);addEventListener("blur",zpu);'
  + 'document.addEventListener("selectionchange",zazn);addEventListener("scroll",function(){if(zo)zazn();},true);'
  // Ctrl+. zaraz po zaznaczeniu: zaznaczenie idzie od razu, przed słowem flag z klocków (ono idzie po chwili, w setTimeout)
  + 'addEventListener("keydown",function(e){if(e.key==="."&&(e.ctrlKey||e.metaKey)&&!e.repeat)zteraz();},true);'
  // plik z domu (plik/1: model, obraz, dźwięk): okno nie ma sieci, więc bajty podaje mu Jaskinia, a czyta je jego oczami
  + 'window.jk={pytaj:pytaj,mow:mow,na:na,plik:function(id){return pytaj("read",{what:"plik",rzecz:String(id)},60000).then(function(d){return new Blob([d.bajty],{type:d.typ})})},'
  // plik upuszczony na okno zostaje w domu, gdy człowiek się zgodzi (pyta go sama Jaskinia); wraca jego identyfikator, a za duży plik jako null
  + 'wgraj:function(l,g){return Promise.all((l&&l.length!==undefined?Array.from(l):[l]).map(function(f){return f.arrayBuffer().then(function(b){return{nazwa:f.name||"",bajty:b}})})).then(function(p){return pytaj("wgraj",{pliki:p,x:g&&g.x,y:g&&g.y})})},'
  // skrytka w tej przeglądarce na to, co da się policzyć drugi raz (gotowy świat, siatka): może zniknąć w każdej chwili, więc nigdy nie jest błędem, tylko nullem
  + 'skrytka:{daj:function(k){return pytaj("skrytka",{co:"daj",klucz:String(k)},15000).then(function(d){return d&&d.wartosc!==undefined?d.wartosc:null}).catch(function(){return null})},poloz:function(k,w){return pytaj("skrytka",{co:"poloz",klucz:String(k),wartosc:w},30000).then(function(d){return !!(d&&d.jest)}).catch(function(){return false})}},'
  + 'get kontekst(){return ost.kontekst||null}};})();';
export const WSTAWKA_OKNA = `<script id="jaskinia-okno">${SKRYPT_OKNA}</script>`;
export const maOkno = (html) => /\bjk\.(pytaj|mow|na|praca|plik|wgraj)\(|\bjk\??\.skrytka\b|\bjaskinia\/sterowanie\b/.test(html); // sterowanie samo pyta Jaskinię o klawisze tego człowieka

// Wstawka idzie zaraz po <head> (z atrybutami albo bez), a gdy go nie ma: zaraz po <!doctype …> (nic przed doctype, żeby
// strona nie przeszła w tryb dziwactw), a w samym fragmencie HTML na sam początek. Kod, który już ją niesie, zostaje bez zmian.
// `moduly`: { nazwa: { zapis, tekst } } gry złożonej z modułów (moduly.mjs); klocki liczą się wtedy z całości, bo jk.praca może stać w module.
export function zKlockami(html, moduly = null, bez = []) {
  if (typeof html !== 'string' || html.includes('id="jaskinia-klocki"')) return html;
  const calosc = moduly ? html + '\n' + Object.values(moduly).map((m) => m.tekst).join('\n') : html, gra = moduly ? zModulami(html, moduly, bibliotekiDla(calosc), odciskStrony(html), bez) : null;
  // postój idzie przed wszystkim: kto bierze klatkę albo budzik później, także moduły, ma już ten, który umie stanąć
  const wstawka = (maZegar(calosc) ? WSTAWKA_POSTOJU : '') + (gra ? gra.wstawka : mapaBibliotek(html)) + WSTAWKA_KLOCKOW + WSTAWKA_WEJSCIA + (maPanele(calosc) ? WSTAWKA_PANELI : '') + (maReke(calosc) ? WSTAWKA_REKI : '') + (maPlik(calosc) ? WSTAWKA_PLIKU : '') + (maPolecenia(calosc) ? WSTAWKA_POLECEN : '') + (maJk(html) ? WSTAWKA_PRZEWIJANIA : '') + (maKroj(calosc) ? WSTAWKA_KROJOW : '') + (maOkno(calosc) || maPodepnij(calosc) ? WSTAWKA_OKNA : '') + (maPrace(calosc) || maPodepnij(calosc) ? WSTAWKA_PRACY : '') + (maPodepnij(calosc) ? WSTAWKA_PODEPNIJ : '');
  return wGlowe(gra ? gra.html : html, wstawka);
}
