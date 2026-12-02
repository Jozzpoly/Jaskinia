// Trasy Workera Jaskini: wszystko poza samym punktem wejścia. Status: tymczasowe (TYMCZASOWE.md).
// Osobny plik, bo moduł główny Workera nie może eksportować niczego poza domyślnym obiektem: workerd traktuje
// nazwane eksporty jako punkty wejścia i nie startuje przy stałej typu string (sprawdzone wrangler dev, 10 XI 2026).

export function json(body, status = 200, dodatkowe = null) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      // Trzeci argument jest dla odpowiedzi, które niosą coś jeszcze: dziś Set-Cookie z drzwi właściciela.
      ...(dodatkowe || {}),
    },
  });
}

// Do 1 XII 2026 zdrowie mówiło na sztywno „pusty podgląd” i „szkielet-1” pod każdym adresem, także pod adresem
// właściciela z żywym Miejscem: opis, który mówi co innego, niż stoi (analiza rozmów linii GPT, 1 XII). Teraz oba pola
// wynikają z tego, co adres naprawdę ma.
export function zdrowie(request, env = {}) {
  const w = env.WERSJA_KODU;
  return {
    jaskinia: env.PODGLAD === 'tak' ? 'podgląd gałęzi' : 'adres właściciela',
    // wersja Workera pod tym adresem (wiązanie version_metadata): identyfikator i chwila wgrania; bez wiązania null
    wersja: w && typeof w.id === 'string' ? { id: w.id, tag: w.tag || null, wgrana: w.timestamp || null } : null,
    // Cloudflare Access dokleja ten nagłówek po zalogowaniu. Szkielet go jeszcze nie weryfikuje.
    access: request.headers.has('cf-access-jwt-assertion'),
    zmienneAccess: Boolean(env.POLICY_AUD && env.TEAM_DOMAIN),
    sekretDanych: Boolean(env.GITHUB_DANE_TOKEN),
    pamiecFaktow: Boolean(env.FAKTY),
    // Krok 1 rdzenia (15 XI 2026): czy ten adres ma magazyn, klucze i czy jest podglądem z jawnymi kluczami próbnymi.
    miejsce: Boolean(env.MIEJSCE),
    klucze: Boolean(env.KLUCZE),
    podglad: env.PODGLAD === 'tak',
  };
}

// /dom/: the Home in use today (the old Jaskinia on GitHub Pages, refreshed by its own workflow), served from this
// Worker's address. Its browser memory then belongs to this address, not to the one shared with every lab on
// GitHub Pages. A bridge, not the new Jaskinia: status tymczasowe (TYMCZASOWE.md). Only these paths, so it is no
// open proxy.
export const DOM_ZRODLO = 'https://jozzpoly.github.io/Jozz-Cave-Workbench/';
const DOM_PLIKI = new Set(['', 'index.html', 'status.json']);

export async function dom(url, env = {}, doFetch = fetch) {
  if (url.pathname === '/dom') return Response.redirect(url.origin + '/dom/', 301);
  const reszta = url.pathname.slice('/dom/'.length);
  if (!DOM_PLIKI.has(reszta)) return json({ blad: 'nie ma takiego pliku Domu' }, 404);
  const zrodlo = (env.DOM_ZRODLO || DOM_ZRODLO) + reszta;
  let odp;
  try {
    odp = await doFetch(zrodlo, { cf: { cacheTtl: 120 } });
  } catch {
    return json({ blad: 'Dom nie odpowiada', zrodlo }, 502);
  }
  if (!odp.ok) return json({ blad: 'Dom nie odpowiada', zrodlo, status: odp.status }, 502);
  const naglowki = {
    'content-type': odp.headers.get('content-type') || (reszta === 'status.json' ? 'application/json' : 'text/html; charset=utf-8'),
    'cache-control': 'public, max-age=60',
    'x-jaskinia-zrodlo': zrodlo,
  };
  if (reszta === 'status.json') return new Response(odp.body, { status: 200, headers: naglowki });
  // Strona Domu dostaje jeden odnosnik od nas: z jego codziennego okna da sie dojsc do paska
  // "Do obejrzenia" jednym kliknieciem. Stara Jaskinia zostaje nietknieta - to jest obwoluta
  // nowej Jaskini wokol cudzej strony, dokladana tu i tylko tu.
  //
  // Strumieniowo, przez HTMLRewriter. Pierwsza wersja (14 XI 06:17) wciagala cala strone do napisu
  // (`await odp.text()`), a strona Domu wazy 2,5 MB: dekodowanie, przeszukanie i dwa kawalki tego
  // napisu to kilka-kilkanascie ms procesora, a darmowy Worker ma 10 ms na zadanie. Dzialalo, ale
  // ocieralo sie o limit przy kazdym otwarciu Domu, wiec przy wiekszej stronie Jozz zobaczylby blad
  // Cloudflare zamiast swojej Jaskini. HTMLRewriter nie buduje napisu w ogole.
  if (typeof HTMLRewriter === 'function') {
    const przerobiona = new HTMLRewriter()
      .on('body', { element(el) { el.append(ODNOSNIK_PASEK, { html: true }); } })
      .transform(new Response(odp.body, { status: 200, headers: naglowki }));
    return przerobiona;
  }
  // Poza runtime Workera (testy w Node) zostaje wersja na napisie - ten sam odnosnik, ta sama tresc.
  return new Response(wstawOdnosnik(await odp.text()), { status: 200, headers: naglowki });
}

// Maly odnosnik wstawiany w strone Domu. Osobna stala, zeby dalo sie go sprawdzic testem bez sieci.
//
// Dlaczego jest przy nim skrypt: w ukladzie kompaktowym stara Jaskinia rysuje na dole wlasna nawigacje
// (`nav.jk-dock`, 63 px przy 375 px szerokosci), a odnosnik przyklejony do dolu zaslanial jej trzecia
// zakladke - sprawdzone w przegladarce 14 XI. Progu, przy ktorym dock sie pojawia, nie zgaduje:
// pięć linii mierzy jego wysokosc i odsuwa odnosnik dokladnie o tyle. Gdy docka nie ma, nic sie nie dzieje.
export const ODNOSNIK_PASEK = `<a href="/do-obejrzenia/" id="jaskinia-do-obejrzenia" title="Nowa Jaskinia: co agenci dla Ciebie zrobili"`
  + ` style="position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:2147483000;`
  + `padding:.45rem .7rem;border-radius:.5rem;background:#9a5b1e;color:#fff;font:600 13px/1.2 system-ui,sans-serif;`
  + `text-decoration:none;opacity:.88;box-shadow:0 1px 6px rgba(0,0,0,.35)">Do obejrzenia ▸</a>`
  + `<script>(function(){try{var a=document.getElementById('jaskinia-do-obejrzenia');if(!a)return;`
  + `var f=function(){var d=document.querySelector('.jk-dock');var h=d?d.getBoundingClientRect().height:0;`
  + `a.style.bottom='calc('+(12+Math.round(h))+'px + env(safe-area-inset-bottom,0px))';};`
  + `f();addEventListener('resize',f);setTimeout(f,1500);}catch(e){}})();<\/script>`;

export function wstawOdnosnik(html) {
  if (typeof html !== 'string' || html.includes('id="jaskinia-do-obejrzenia"')) return html;
  const i = html.lastIndexOf('</body>');
  // Gdy strona nie ma </body> (albo przyjdzie cos innego niz HTML), nie zgadujemy: oddajemy ja bez zmian.
  return i === -1 ? html : html.slice(0, i) + ODNOSNIK_PASEK + html.slice(i);
}

