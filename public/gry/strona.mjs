// Jaskinia dla ludzi (Opus czatu, 24 XII 2026), strona public/index.html. Bez tego pliku też działa: działki są zwykłymi linkami.
// Trzy rzeczy: tytuł rozciąga się razem z działką, naraz rusza się jeden film, a wybrana działka rośnie do całego ekranu
// i dopiero pod nią wstaje gra.

const dzialki = [...document.querySelectorAll('.mozaika .dzialka')];
const spokoj = matchMedia('(prefers-reduced-motion: reduce)');
const oszczednie = () => spokoj.matches || navigator.connection?.saveData === true;
const RUCH = 'cubic-bezier(.2, .85, .25, 1)';

// ---------- tytuły ----------
// Krój ma oś szerokości (50–150%). Każdy tytuł mierzę raz w pięciu punktach osi; potem dla działki o danej szerokości
// i wysokości wybieram wielkość pisma i taką szerokość liter, przy której najdłuższy wiersz dochodzi do krawędzi.
const OS = [50, 75, 100, 125, 150];
const WASKO = 62, WYSOKOSC_WIERSZA = 0.9;
const miary = new Map(); // tekst tytułu -> szerokość najdłuższego wiersza w em dla każdego punktu osi

function zmierz(tytul) {
  const klucz = tytul.textContent;
  if (miary.has(klucz)) return miary.get(klucz);
  const probka = tytul.cloneNode(true);
  probka.style.cssText = 'position:absolute;visibility:hidden;left:-9999px;top:0;font-size:100px;transition:none';
  document.body.append(probka);
  const f = OS.map((sz) => { probka.style.fontStretch = sz + '%'; return Math.max(...[...probka.children].map((w) => w.getBoundingClientRect().width)) / 100; });
  probka.remove();
  miary.set(klucz, f);
  return f;
}
const naOsi = (f, sz) => { const i = Math.min(OS.length - 2, Math.max(0, OS.findIndex((x) => x >= sz) - 1)); return f[i] + (f[i + 1] - f[i]) * (sz - OS[i]) / (OS[i + 1] - OS[i]); };
function osDla(f, em) { // odwrotnie: przy jakiej szerokości liter wiersz ma tyle em
  if (em <= f[0]) return OS[0];
  for (let i = 0; i < OS.length - 1; i++) if (em <= f[i + 1]) return OS[i] + (OS[i + 1] - OS[i]) * (em - f[i]) / (f[i + 1] - f[i]);
  return OS[OS.length - 1];
}
// Głośny jest jeden tytuł naraz: im większą część mozaiki zajmuje działka, tym większe pismo. Samochód mówi pełnym głosem,
// małe działki cicho, a gdy któraś rośnie pod ręką, jej tytuł rośnie razem z nią.
function glos(dzialka, W, H) {
  if (dzialka.parentElement.classList.contains('gra')) return 1;
  const m = dzialka.closest('.mozaika').getBoundingClientRect();
  if (m.width / m.height < 1.1) return W > m.width * 0.8 ? 1 : 0.8; // telefon: działki stoją, rośnie tylko strona
  return Math.min(1, 0.56 + 0.44 * Math.max(0, (W * H) / (m.width * m.height) - 0.12) / 0.16);
}
function dopasuj(dzialka, W, H) {
  const tytul = dzialka.querySelector('.tytul');
  const m = parseFloat(getComputedStyle(dzialka).getPropertyValue('--m')) || 16;
  const szer = W - 2 * m, wiersze = tytul.children.length, f = zmierz(tytul);
  if (szer < 20) return;
  const najwyzej = H * (wiersze > 1 ? 0.4 : 0.31) / (wiersze * WYSOKOSC_WIERSZA) * glos(dzialka, W, H);
  const pt = Math.max(16, Math.min(najwyzej, 230, szer / naOsi(f, WASKO)));
  const sz = Math.max(WASKO, Math.min(dzialka.parentElement.classList.contains('gra') ? 150 : 132, osDla(f, szer / pt * 0.995)));
  dzialka.style.setProperty('--pt', pt.toFixed(1) + 'px');
  dzialka.style.setProperty('--sz', sz.toFixed(1) + '%');
  // Obraz zaczyna się tam, gdzie kończą się słowa: nad nimi może leżeć tylko niebo kadru (jaką ma część, mówi --niebo).
  const pod = dzialka.querySelector('.napis').offsetHeight + 6, niebo = parseFloat(getComputedStyle(dzialka).getPropertyValue('--niebo')) || 0;
  dzialka.style.setProperty('--gora', Math.round(Math.min(H * 0.62, Math.max(0, (pod - niebo * H) / (1 - niebo)))) + 'px');
}
const wielkosci = new ResizeObserver((zmiany) => { for (const z of new Set(zmiany.map((x) => x.target.closest('.dzialka')))) dopasuj(z, z.clientWidth, z.clientHeight); });
const mierz = (d) => { wielkosci.observe(d); wielkosci.observe(d.querySelector('.co')); }; // opis też: po wejściu kroju łamie się inaczej, a od niego zaczyna się obraz

// ---------- ruch: jeden film naraz ----------
// Rusza działka pod ręką. Gdy nikt nic nie wskazuje, ruch przechodzi po kolei przez te, które widać.
const POSTOJ = 7000;
let rusza = null, zegar = 0, wGrze = null;
const widac = new Set(dzialki);
const film = (d) => { const r = d.getBoundingClientRect(); return new URL(`./obrazy/${d.id}-${r.width < r.height * 0.86 ? 'p' : 'w'}.avif`, import.meta.url).href; };

async function pusc(d) {
  if (rusza === d) return;
  if (rusza) stan(rusza);
  rusza = d;
  if (!d) return;
  d.classList.add('rusza');
  if (d.id === 'glebiej') return; // mapka rusza się sama (strona.css)
  const img = new Image();
  img.className = 'film'; img.alt = ''; img.src = film(d);
  try { await img.decode(); } catch { return; } // stara przeglądarka albo zerwana sieć: zostaje nieruchomy kadr
  if (rusza !== d) return;
  d.querySelector('.kadr').after(img);
  requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('widac')));
}
function stan(d) {
  d.classList.remove('rusza');
  for (const f of d.querySelectorAll('.film')) { f.classList.remove('widac'); setTimeout(() => f.remove(), 600); }
}
function nastepna() {
  clearTimeout(zegar);
  if (oszczednie() || wGrze || document.hidden) return;
  const kto = dzialki.filter((d) => widac.has(d));
  if (kto.length) pusc(kto[(kto.indexOf(rusza) + 1) % kto.length]);
  zegar = setTimeout(nastepna, POSTOJ);
}
function wskazana(d) { if (oszczednie() || wGrze) return; clearTimeout(zegar); pusc(d); zegar = setTimeout(nastepna, POSTOJ); }

if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  for (const d of dzialki) d.addEventListener('pointerenter', () => { wskazana(d); clearTimeout(zegar); });
  document.querySelector('.mozaika').addEventListener('pointerleave', () => { clearTimeout(zegar); zegar = setTimeout(nastepna, 2500); });
}
for (const d of dzialki) d.addEventListener('focus', () => { if (d.matches(':focus-visible')) wskazana(d); });
const oko = new IntersectionObserver((wpisy) => {
  for (const w of wpisy) if (w.intersectionRatio >= 0.55) widac.add(w.target); else widac.delete(w.target);
  if (rusza && !widac.has(rusza) && !wGrze) nastepna();
}, { threshold: [0, 0.55, 1] });
for (const d of dzialki) oko.observe(d);
document.addEventListener('visibilitychange', nastepna);
spokoj.addEventListener('change', () => { if (spokoj.matches && rusza) { stan(rusza); rusza = null; } else nastepna(); });

// ---------- otwieranie ----------
const PIASKOWNICA = 'allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-orientation-lock';
const WOLNO = 'fullscreen; xr-spatial-tracking; gamepad; autoplay; clipboard-write; accelerometer; gyroscope; magnetometer; screen-wake-lock';
const el = (nazwa, cechy = {}, ...dzieci) => { const e = document.createElement(nazwa); for (const [k, v] of Object.entries(cechy)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); e.append(...dzieci); return e; };
const obrys = (r) => `${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px`;

async function otworz(d, odRazu = false) {
  if (wGrze) return;
  clearTimeout(zegar);
  // kopia działki rośnie, a mozaika pod nią zostaje na swoim miejscu
  const kopia = d.cloneNode(true);
  kopia.removeAttribute('href'); kopia.removeAttribute('id');
  const gra = el('div', { class: 'gra', role: 'dialog', 'aria-modal': 'true', 'aria-label': d.querySelector('.tytul').textContent });
  gra.append(kopia);
  wGrze = { d, gra };
  const start = obrys(d.getBoundingClientRect());
  document.body.append(gra);
  document.documentElement.style.overflow = 'hidden';
  mierz(kopia);
  if (!odRazu && !spokoj.matches) await gra.animate([{ inset: start }, { inset: '0px' }], { duration: 460, easing: RUCH }).finished.catch(() => {});
  if (wGrze?.gra !== gra) return;
  if (d.dataset.sposob === 'dom') { // Jaskinia pokaże przy tej pracy drogę z powrotem tutaj (twarz/jaskinia/50-shell.js)
    try { sessionStorage.setItem('jaskinia:z-gier', location.pathname); } catch { /* bez pamięci zostaje „wstecz” */ }
    location.href = d.href; return;
  }

  const pasek = el('div', { class: 'pasek' },
    el('button', { class: 'wroc', type: 'button', onclick: () => wroc() }),
    el('span', { class: 'imie' }, d.querySelector('.tytul').textContent.trim()),
    el('button', { class: 'wyslij', type: 'button', onclick: (e) => { wyslij(e.currentTarget); gra.querySelector('iframe')?.focus(); } }, 'Wyślij znajomym'), // klawisze od razu wracają do gry
    el('a', { class: 'osobno', href: d.dataset.adres, target: '_blank', rel: 'noopener' }, 'Osobna karta'));
  pasek.querySelector('.wroc').innerHTML = '<svg viewBox="0 0 9 12" aria-hidden="true"><path d="M7 1.5 2 6l5 4.5"/></svg>Wszystkie gry';
  const ramka = el('iframe', { sandbox: PIASKOWNICA, allow: WOLNO, allowfullscreen: '', referrerpolicy: 'no-referrer', title: d.querySelector('.tytul').textContent.trim(), src: d.dataset.adres });
  gra.append(el('div', { class: 'pole' }, ramka), pasek);
  requestAnimationFrame(() => requestAnimationFrame(() => gra.classList.add('stoi')));
  const dlugo = setTimeout(() => gra.append(el('p', { class: 'dlugo' }, 'Gra jeszcze się ładuje. ', el('a', { href: d.dataset.adres, target: '_blank', rel: 'noopener' }, 'Otwórz ją w osobnej karcie'), '.')), 12000);
  ramka.addEventListener('load', () => setTimeout(() => { clearTimeout(dlugo); gra.querySelector('.dlugo')?.remove(); gra.classList.add('gotowa'); ramka.focus(); }, 500), { once: true });
}
async function zamknij(odRazu = false) {
  if (!wGrze) return;
  const { d, gra } = wGrze;
  wGrze = null;
  gra.querySelector('.pole')?.remove(); gra.querySelector('.pasek')?.remove(); gra.querySelector('.dlugo')?.remove();
  gra.classList.remove('stoi', 'gotowa');
  document.documentElement.style.overflow = '';
  if (!odRazu && !spokoj.matches) await gra.animate([{ inset: '0px' }, { inset: obrys(d.getBoundingClientRect()) }], { duration: 380, easing: RUCH }).finished.catch(() => {});
  for (const x of gra.querySelectorAll('.dzialka, .co')) wielkosci.unobserve(x);
  gra.remove();
  d.focus({ preventScroll: true });
  zegar = setTimeout(nastepna, 1200);
}
// Adres mówi, co jest otwarte: #auto da się wysłać, a „wstecz” zamyka grę, nie stronę.
const zAdresu = () => dzialki.find((d) => d.dataset.sposob === 'tu' && '#' + d.id === location.hash) || null;
function wroc() { if (history.state?.zMozaiki) history.back(); else { history.replaceState(null, '', location.pathname + location.search); zamknij(); } }
addEventListener('popstate', () => { const d = zAdresu(); if (!d) zamknij(); else if (wGrze?.d !== d) otworz(d); });
addEventListener('pageshow', (e) => { if (e.persisted) { zamknij(true); nastepna(); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && wGrze) wroc(); });

async function wyslij(guzik) {
  const adres = new URL('/' + location.hash, location.href).href, tytul = 'Jaskinia Jozza'; // zawsze adres dla ludzi, także gdy patrzy stąd on (/?gry)
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: tytul, url: adres }); return; }
    await navigator.clipboard.writeText(adres);
    guzik.textContent = 'Link skopiowany';
  } catch (e) { if (e?.name === 'AbortError') return; guzik.textContent = adres; }
  setTimeout(() => { guzik.textContent = 'Wyślij znajomym'; }, 2600);
}

for (const d of dzialki) d.addEventListener('click', (e) => {
  if (d.dataset.sposob === 'karta' || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (d.dataset.sposob === 'tu') history.pushState({ zMozaiki: true }, '', '#' + d.id);
  otworz(d);
});

// ---------- on sam ----------
// Jego przeglądarka (ta sama próba co na górze strony) widzi, że to strona dla ludzi, i ma drogę do siebie. Ludzie tego nie mają.
try { if (localStorage.getItem('jaskinia:dom')) document.querySelector('.pas').append(el('a', { class: 'moja', href: '/jaskinia/' }, 'Tak widzą to ludzie. ', el('b', {}, 'Wróć do siebie'))); } catch { /* bez pamięci: gość */ }

// ---------- start ----------
await Promise.all([document.fonts.load("850 40px 'Tytuly'", 'Wsiadaj'), document.fonts.load("850 40px 'Tytuly'", 'głębiej')]).catch(() => {});
for (const d of dzialki) { mierz(d); if (!oszczednie()) d.querySelector('.kadr')?.decode().catch(() => {}); }
document.documentElement.classList.add('gotowe');
const od = zAdresu();
if (od) otworz(od, true); else setTimeout(nastepna, 600);
