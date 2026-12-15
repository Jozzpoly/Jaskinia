// Strona pośrednia dla narzędzia w ramce (15 XII 2026, Opus Code, po ataku pomocnika linii Opus Code na eksport i okna).
// Dziura: piaskownica gościa (CSP_GOSCIA) zabrania sieci, ale nie zabrania ramce przejść samej pod obcy adres.
// Narzędzie mogło więc wynieść w adresie to, co przeczytało z domu, a obca strona odpowiadała potem twarzy jako to samo
// narzędzie (twarz rozpoznaje okno, nie stronę w nim): czytała dom, podsuwała plik, a po włączeniu pisania z okna zapisała
// słowo w próbnym domu w sesji właściciela.
// Zamknięcie: nawigacją ramki rządzi CSP strony, która ją osadza. Dom poznaje po nagłówku Sec-Fetch-Dest, że kod narzędzia
// idzie do ramki, i odsyła ją tu; ta strona osadza narzędzie we własnej ramce z `frame-src` na dokładnie jeden adres
// (kod tego narzędzia) i przekazuje wiadomości w obie strony. Każda twarz, także otwarta wcześniej, dostaje to bez zmian.
// Przekaz jest głupi celowo: nie czyta treści, nie ufa niczemu; kto mówi do kogo, rozstrzyga e.source, jak w twarzy.

const RAMKA = ['iframe', 'frame', 'embed', 'object'];
export const DO_RAMKI = (naglowek) => RAMKA.includes(String(naglowek || '').toLowerCase());
const POZWOLENIA = 'fullscreen *; xr-spatial-tracking *; gamepad *; autoplay *; clipboard-write *; accelerometer *; gyroscope *; magnetometer *; screen-wake-lock *';

const SKRYPT = '(function(){if(parent===window)return;var g=document.getElementById("g"),gotowe=false,czeka=[];'
  + 'g.addEventListener("load",function(){gotowe=true;czeka.splice(0).forEach(function(d){g.contentWindow.postMessage(d,"*")})});'
  + 'addEventListener("message",function(e){if(e.source===g.contentWindow)parent.postMessage(e.data,"*");'
  + 'else if(e.source===parent){if(gotowe)g.contentWindow.postMessage(e.data,"*");else if(czeka.length<200)czeka.push(e.data)}})})();';

// Kod narzędzia osadzony stąd ma ?w=1: ten sam plik, ale adres mówi, że ramka już jest zamknięta (bez pętli przekierowań).
export function stronaOknaGoscia(zapis, origin) {
  const adres = new URL('/gosc/' + zapis, origin).href;
  const html = '<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>Narzędzie</title>'
    + '<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style></head>'
    + `<body><iframe id="g" title="Narzędzie" sandbox="allow-scripts allow-pointer-lock" allow="${POZWOLENIA}" allowfullscreen referrerpolicy="no-referrer" src="/gosc/${zapis}?w=1"></iframe>`
    + `<script>${SKRYPT}</script></body></html>`;
  const csp = `sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-src ${adres}; connect-src 'none'; form-action 'none'; base-uri 'none'`;
  return { html, csp };
}
