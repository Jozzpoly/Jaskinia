// Strona pośrednia dla narzędzia w ramce (15 XII 2026, Opus Code, po ataku pomocnika linii Opus Code na eksport i okna).
// Dziura: piaskownica gościa (CSP_GOSCIA) zabrania sieci, ale nie zabrania ramce przejść samej pod obcy adres.
// Narzędzie mogło więc wynieść w adresie to, co przeczytało z domu, a obca strona odpowiadała potem twarzy jako to samo
// narzędzie (twarz rozpoznaje okno, nie stronę w nim): czytała dom, podsuwała plik, a po włączeniu pisania z okna zapisała
// słowo w próbnym domu w sesji właściciela.
// Zamknięcie: nawigacją ramki rządzi CSP strony, która ją osadza. Dom poznaje po nagłówku Sec-Fetch-Dest, że kod narzędzia
// idzie do ramki, i odsyła ją tu; ta strona osadza narzędzie we własnej ramce z `frame-src` na dokładnie jeden adres
// (kod tego narzędzia) i przekazuje wiadomości w obie strony. Każda twarz, także otwarta wcześniej, dostaje to bez zmian.
// Przekaz jest głupi celowo: nie czyta treści, nie ufa niczemu; kto mówi do kogo, rozstrzyga e.source, jak w twarzy.
// Klawisze: twarz oddaje je grze przez focus() na swojej ramce (focusGame), a ta strona podaje je dalej; bez tego gra w oknie
// nie słuchałaby WASD, dopóki ktoś w nią nie kliknie (jego uwaga z 18 X o JV Web, tylko warstwę głębiej). Twarz oddaje fokus
// już przy wczytywaniu, więc ta strona sprawdza go też, gdy narzędzie się wczyta. Oddaje dwa razy, bo twarz woła focus() na
// ramce i zaraz potem na jej oknie, a to drugie zabiera klawisze z powrotem; hasFocus() pilnuje, żeby nie wyrwać ich z okna
// pisania, do którego ręka zdążyła przejść.
// Ctrl+Spacja i Esc wciśnięte, gdy fokus stoi jeszcze tu, a nie w narzędziu, też idą do twarzy (druga linia Neona, 16 XII 2026:
// Esc nie kończył oglądania). Jeden wyjątek od głupoty przekazu: prośba narzędzia o cały ekran przechodzi tylko chwilę po
// klawiszu albo kliku w nim samym. Tylko ta strona to wie: pobudzenie idzie z ramki w górę, a klik w Jaskini w dół nie schodzi.
// Viewport: w oknie Jaskini rozmiar daje ramka i przeglądarka pomija ten znacznik. Liczy się, gdy ktoś otworzy ten adres wprost
// na telefonie: bez niego strona ma 980 px zamiast 390 i całe narzędzie jest malutkie (zmierzone 16 XII 2026).

const RAMKA = ['iframe', 'frame', 'embed', 'object'];
export const DO_RAMKI = (naglowek) => RAMKA.includes(String(naglowek || '').toLowerCase());
const POZWOLENIA = 'fullscreen *; xr-spatial-tracking *; gamepad *; autoplay *; clipboard-write *; accelerometer *; gyroscope *; magnetometer *; screen-wake-lock *; cross-origin-isolated *';

const SKRYPT = '(function(){if(parent===window)return;var g=document.getElementById("g"),gotowe=false,czeka=[];'
  + 'function daj(){if(!document.hasFocus())return;g.focus();g.contentWindow.focus()}function oddaj(){daj();setTimeout(daj,60)}'
  + 'g.addEventListener("load",function(){gotowe=true;czeka.splice(0).forEach(function(d){g.contentWindow.postMessage(d,"*")});oddaj()});'
  // reka: czy w TYM oknie była przed chwilą ręka (23 XII 2026). Twarz nie dowie się tego z document.activeElement: po kliknięciu
  // prosto z ramki w ramkę przeglądarka dalej pokazuje pierwszą. Ta strona wie, bo przeglądarka budzi tylko ramkę, której
  // dotknięto, i te nad nią. Stempel idzie na wierzch tego, co wpisało narzędzie, więc samo sobie ręki nie przyzna.
  + 'function reka(){var a=navigator.userActivation;return !!(a&&a.isActive)}'
  + 'addEventListener("message",function(e){if(e.source===g.contentWindow){var d=e.data;if(d&&d.type==="skrot"&&d.co==="calosc"&&navigator.userActivation&&!reka())return;if(d&&typeof d==="object")d.reka=reka();parent.postMessage(d,"*")}'
  // ta strona, ta wokół niej i narzędzie w środku mają jedną jasność: inaczej przeglądarka kładzie pod ramkę nieprzezroczyste tło, a panel stojący na obrazie gry ma przez nie widać
  + 'else if(e.source===parent){var l=e.data;if(l&&l.type==="look"&&typeof l.ciemny==="boolean")document.documentElement.style.colorScheme=l.ciemny?"dark":"light";if(gotowe)g.contentWindow.postMessage(e.data,"*");else if(czeka.length<200)czeka.push(e.data)}});'
  + 'addEventListener("keydown",function(e){var c=e.repeat?"":e.code==="Space"&&(e.ctrlKey||e.metaKey)?"calosc":e.key==="Escape"?"wroc":"";if(!c)return;e.preventDefault();parent.postMessage({jaskinia:1,type:"skrot",co:c,reka:reka()},"*")});'
  + 'addEventListener("focus",oddaj);})();';

// Kod narzędzia osadzony stąd ma ?w=1: ten sam plik, ale adres mówi, że ramka już jest zamknięta (bez pętli przekierowań).
// bez: gra z modułów, w której któryś stoi w poprzedniej treści (moduly.mjs)
export function stronaOknaGoscia(zapis, origin, bez = '') {
  const adres = new URL('/gosc/' + zapis, origin).href;
  const html = '<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Narzędzie</title>'
    + '<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style></head>'
    + `<body><iframe id="g" title="Narzędzie" sandbox="allow-scripts allow-pointer-lock" allow="${POZWOLENIA}" allowfullscreen referrerpolicy="no-referrer" src="/gosc/${zapis}?w=1${bez ? '&amp;bez=' + bez : ''}"></iframe>`
    + `<script>${SKRYPT}</script></body></html>`;
  const csp = `sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-src ${adres}; connect-src 'none'; form-action 'none'; base-uri 'none'`;
  return { html, csp };
}

// Kodu, o który prosi okno, dom już nie podaje. Najczęściej dlatego, że przed chwilą stanęła nowsza wersja: dom wymienia narzędzia
// przy pierwszych odwiedzinach po wydaniu, a okno zdążyło wziąć spis sprzed wymiany. Właścicielowi podmienia je żywy kanał z domu; gość
// bez klucza zostawał z odmową (28 XII 2026, pod żywym adresem: wyspa mówiła „Nie ma takiego kodu gościa” i tak stała). Ta strona mówi więc twarzy, co się
// stało, a twarz pyta o spis jeszcze raz (52-przyrzady.js, `wymieniony`). Nie niesie niczego z domu i niczego nie osadza.
export function stronaBezKodu() {
  const html = '<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Narzędzie</title>'
    + '<style>:root{color-scheme:light dark}body{margin:0;padding:16px;font:14px/1.5 system-ui,sans-serif;background:transparent}</style></head>'
    + '<body><p>Tej wersji narzędzia dom już nie podaje.</p><script>if(parent!==window)parent.postMessage({jaskinia:1,type:"wymieniony"},"*")</script></body></html>';
  return { html, csp: "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'" };
}
