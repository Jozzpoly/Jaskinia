// Strona rzeczy: jeden adres, dwie drogi czytania (23 XII 2026, Opus Code). Składnia: public/adres-rzeczy.mjs.
// Do 23 XII /rzecz/<id> oddawało zawsze goły tekst: agent miał, czego chciał, a człowiek, który kliknął ten sam link, dostawał ścianę
// znaków zamiast rzeczy. Dlatego nikt nie dawał Jozzowi linków do rzeczy, tylko do całej Jaskini, i musiał szukać sam.
// Teraz: przeglądarka dostaje małą stronę, która od razu staje na tej rzeczy w Jaskini. Ta sama strona niesie całą treść jako tekst, więc
// agent, który czyta strony bez uruchamiania skryptów, widzi pod tym samym linkiem to samo. Program (curl, narzędzie, MCP) dostaje goły
// tekst jak dotąd, a ?tekst=1 daje go każdemu. Podgląd linku w komunikatorze pokazuje nazwę i obraz rzeczy.
import { ogon } from '../public/adres-rzeczy.mjs';

// Komunikatory pytają o podgląd linku własnym programem i zwykle nie mówią, że chcą strony.
const PODGLAD_LINKU = /facebookexternalhit|facebot|twitterbot|discordbot|slackbot|telegrambot|whatsapp|linkedinbot|skypeuripreview|embedly|mastodon|signal/i;
export function chceStrony(naglowki) {
  if (PODGLAD_LINKU.test(naglowki.get('user-agent') || '')) return true;
  const dokad = (naglowki.get('sec-fetch-dest') || '').toLowerCase();
  if (dokad) return dokad === 'document' || dokad === 'iframe';
  return /\btext\/html\b/i.test(naglowki.get('accept') || '');
}

const OBRAZ = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
export const maObraz = (rz) => !!rz && typeof rz.cechy.obraz === 'string' && OBRAZ.test(rz.cechy.obraz);
export function obrazRzeczy(rz) {
  const m = rz && typeof rz.cechy.obraz === 'string' ? OBRAZ.exec(rz.cechy.obraz) : null;
  if (!m) return null;
  try { return { typ: 'image/' + m[1], bajty: Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)) }; } catch { return null; } // zły zapis obrazu to brak obrazu
}

// Ogon adresu rzeczy. Nazwa wchodzi do linku tylko wtedy, gdy tę rzecz i tak widzi każdy gość: link wklejony gdzieś dalej nie może
// zdradzać tytułu rzeczy z obszaru zamkniętego.
export function ogonRzeczy(s, rz, { wersja = null, okno = null, miejsce = [], czesc = false } = {}) {
  return ogon({ id: rz.id, nazwa: s.dla && s.dla(null).rzecz(rz.id) ? s.tytul(rz) : '', wersja, okno, miejsce, czesc });
}

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// Jedyny skrypt tej strony. Stały co do znaku, bo CSP wpuszcza go po odcisku (sprawdza worker/strona-rzeczy.test.mjs). Adres z # na końcu
// (link z wnętrza Jaskini otwarty w nowej karcie) wygrywa: to on mówi, czego ktoś chciał. #z=… to zaproszenie do budowania: idzie dalej razem z rzeczą.
export const SKRYPT_RZECZY = "location.replace('/jaskinia/'+(/^#z=/.test(location.hash)?'#rzecz~'+document.documentElement.dataset.ogon+'&'+location.hash.slice(1):location.hash.length>1?location.hash:'#rzecz~'+document.documentElement.dataset.ogon))";
export const ODCISK_SKRYPTU = 'sha256-tQVcMLUxMDfvG4mMz4fiXf1q9wsHdP/5ErUVnJh71n8=';

export function stronaRzeczyHtml({ ogon: o, tytul, rodzaj, opis, tekst, obraz = false, origin }) {
  const adres = origin + '/rzecz/' + o, t = tytul ? tytul.replace(/\s+/g, ' ').slice(0, 120) : 'Rzecz w Jaskini', op = String(opis || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  const html = `<!doctype html>
<html lang="pl" data-ogon="${esc(o)}">
<head>
<meta charset="utf-8">
<script>${SKRYPT_RZECZY}</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)} · Jaskinia</title>
<meta name="description" content="${esc(op || rodzaj || '')}">
<link rel="canonical" href="${esc(adres)}">
<link rel="alternate" type="text/plain" href="${esc(adres)}?tekst=1">
<link rel="icon" type="image/svg+xml" href="/znak.svg">
<meta property="og:site_name" content="Jaskinia">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(t)}">
<meta property="og:description" content="${esc(op || rodzaj || '')}">
<meta property="og:url" content="${esc(adres)}">
${obraz ? `<meta property="og:image" content="${esc(origin + '/rzecz/' + o.split(/[@/]/)[0])}?obraz=1">\n` : ''}<style>body{margin:0;padding:24px;background:#0f1424;color:#dfe4f1;font:15px/1.5 system-ui,sans-serif}a{color:#f0a848}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.5 ui-monospace,monospace;color:#aeb7cc}</style>
</head>
<body>
<h1>${esc(t)}</h1>
<p><a href="/jaskinia/#rzecz~${esc(o)}">Otwórz w Jaskini</a> · <a href="?tekst=1">sam tekst</a></p>
<pre>${esc(tekst)}</pre>
</body>
</html>
`;
  const csp = `default-src 'none'; script-src '${ODCISK_SKRYPTU}'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`;
  return { html, csp };
}
