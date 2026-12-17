// Szkice jednego miejsca: wspólny rdzeń trzech wersji (Opus czatu, 17 XII 2026).
//
// Status: próba do wyboru, NIE część Jaskini (TYMCZASOWE.md). Po wyborze buduje się w twarzy na Przestrzeni
// (twarz/przestrzen/, Fable 10 XII), nie na tym pliku: ten rdzeń jest tylko tak dobry, żeby dało się poczuć ręką
// złożenie ekranu, którym wersje się różnią. Wszystkie trzy wersje mają ten sam rdzeń, więc różnicę między nimi
// robi wyłącznie złożenie (a/, b/, c/), a nie to, że jedna dostała lepszą rękę.
//
// Dane: jedno żądanie GET do domu (/api/srodowisko/jaskinia, ten sam dokument co twarz). Nic nie idzie do domu:
// ruchy ręki zostają w pamięci tej przeglądarki, osobno dla każdej wersji.
//
// Ręka według jego słów (rejestr potrzeb 117, 120, 128, 129; PROJEKT Przestrzeni § 6): lewy zaznacza i niesie, środkowy
// przesuwa widok, kółko przybliża do kursora, prawy otwiera menu, dwuklik otwiera, K i suwak między Ścianą (jego układ)
// a Przeglądem (reguła wypełnia okno), drugie naciśnięcie wyłącza to, co włączyło pierwsze, Ctrl+Z cofa.

// ---------------------------------------------------------------------------------------------------------- dane
const ADRES_DOMU = '/api/srodowisko/jaskinia';
const DZIEN = 86400;

export async function wczytaj() {
  const odp = await fetch(ADRES_DOMU, { credentials: 'same-origin', headers: { accept: 'application/json' } });
  if (!odp.ok) throw new Error('dom odpowiedział ' + odp.status);
  const d = await odp.json();
  const teraz = (d.estate && d.estate.generated_ts) || Math.floor(Date.now() / 1000);
  const nazwy = new Map((d.families || []).map((f) => [f.id, { klucz: f.id, nazwa: f.name, pytanie: f.question || '' }]));
  const repos = (d.repos || []).filter((r) => r && r.name);
  const poZalozeniu = repos.slice().sort((a, b) => (Date.parse(a.created) || 0) - (Date.parse(b.created) || 0) || a.name.localeCompare(b.name));
  const nr = new Map(poZalozeniu.map((r, i) => [r.name, i + 1]));
  const projekty = repos.map((r) => {
    const fs = (r.findings || []).filter((f) => f && (f.sev === 'high' || f.sev === 'mid'));
    const pusty = !!r.empty || !r.commits;
    return {
      id: r.name,
      imie: r.short || r.name,
      pelna: r.name,
      rod: r.family || 'nowe',
      zycie: r.life || (pusty ? 'puste' : ''),
      wiek: typeof r.age === 'number' ? r.age : null,
      commity: r.commits || 0,
      gra: typeof r.pages === 'string' ? r.pages : (r.zagraj && r.zagraj.url) || null,
      ustal: fs.length,
      ustalWys: fs.some((f) => f.sev === 'high'),
      ustalenia: fs.map((f) => f.title),
      nr: nr.get(r.name),
      dni: r.days || {},
      galezie: (r.branches || []).map((b) => ({ id: b.n, imie: b.n, pre: b.pre || '', ts: b.ts, a: b.a || 0, b: b.b || 0, s: b.s || '', au: b.au || '' })),
      sens: r.projekt || '',
      lead: (r.readme && r.readme.lead) || r.desc || '',
      url: r.url || '',
      prywatne: !!r.private,
      pusty,
    };
  });
  const rodziny = [];
  for (const p of projekty) if (!rodziny.some((f) => f.klucz === p.rod)) rodziny.push(nazwy.get(p.rod) || { klucz: p.rod, nazwa: p.rod === 'nowe' ? 'Bez rodziny' : p.rod, pytanie: '' });
  for (const f of rodziny) f.ids = projekty.filter((p) => p.rod === f.klucz).map((p) => p.id);
  return { projekty, rodziny, teraz, wygenerowano: d.estate && d.estate.generated };
}

// ---------------------------------------------------------------------------------------------------------- słowa
export const pl = (n, a, b, c) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);
export function wiekSlowami(dni) {
  if (dni == null) return 'pusto';
  if (dni < 1) return 'dziś';
  if (dni < 2) return 'wczoraj';
  if (dni < 60) { const n = Math.floor(dni); return n + ' ' + pl(n, 'dzień', 'dni', 'dni') + ' temu'; }
  if (dni < 365) { const n = Math.floor(dni / 30); return n + ' mies. temu'; }
  return 'ponad rok temu';
}
export const commitySlowami = (n) => n + ' ' + pl(n, 'commit', 'commity', 'commitów');
// stopnie życia jak legenda twarzy: dobę temu, 3 dni, tydzień, 2 tygodnie, miesiąc, dawniej, pusto
export function klasaZycia(wiek, pusty, zycie) {
  if (pusty || wiek == null) return 'pusto';
  const z = wiek <= 1 ? 'z5' : wiek <= 3 ? 'z4' : wiek <= 7 ? 'z3' : wiek <= 14 ? 'z2' : wiek <= 31 ? 'z1' : 'z0';
  return zycie === 'zakończone' ? z + ' konc' : z;
}
export const ZYCIA = [['żywe', 'var(--g5)'], ['stygnące', 'var(--g3)'], ['uśpione', 'var(--g1)'], ['wstrzymane', 'var(--cold)'], ['zakończone', 'var(--rule-2)'], ['puste', 'var(--plate-2)']];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { esc };

// ---------------------------------------------------------------------------------------------------------- mozaika
// squarify (Bruls i in.), w podanej kolejności: kolejność to pamięć ręki w stanie Przeglądu, więc nie sortujemy.
export function squarify(wagi, r) {
  const out = new Map();
  const suma = wagi.reduce((a, o) => a + o.w, 0);
  if (!wagi.length) return out;
  if (!(suma > 0) || r.w <= 0 || r.h <= 0) { for (const o of wagi) out.set(o.id, { x: r.x, y: r.y, w: 0, h: 0 }); return out; }
  const k = (r.w * r.h) / suma;
  const it = wagi.map((o) => ({ id: o.id, a: o.w * k }));
  let rect = { ...r }, wiersz = [];
  const najgorszy = (rz, dl) => {
    let s = 0, mx = -Infinity, mn = Infinity;
    for (const o of rz) { s += o.a; if (o.a > mx) mx = o.a; if (o.a < mn) mn = o.a; }
    const s2 = s * s, d2 = dl * dl;
    return Math.max((d2 * mx) / s2, s2 / (d2 * mn));
  };
  const poloz = (rz, re) => {
    const s = rz.reduce((a, o) => a + o.a, 0);
    if (re.w >= re.h) {
      const cw = s / re.h; let y = re.y;
      for (const o of rz) { const hh = o.a / cw; out.set(o.id, { x: re.x, y, w: cw, h: hh }); y += hh; }
      return { x: re.x + cw, y: re.y, w: Math.max(0, re.w - cw), h: re.h };
    }
    const rh = s / re.w; let x = re.x;
    for (const o of rz) { const ww = o.a / rh; out.set(o.id, { x, y: re.y, w: ww, h: rh }); x += ww; }
    return { x: re.x, y: re.y + rh, w: re.w, h: Math.max(0, re.h - rh) };
  };
  let i = 0;
  while (i < it.length) {
    const dl = Math.max(1e-6, Math.min(rect.w, rect.h));
    const o = it[i];
    if (!wiersz.length || najgorszy([...wiersz, o], dl) <= najgorszy(wiersz, dl)) { wiersz.push(o); i++; }
    else { rect = poloz(wiersz, rect); wiersz = []; }
  }
  if (wiersz.length) poloz(wiersz, rect);
  return out;
}
const wciecie = (r, d) => ({ x: r.x + d, y: r.y + d, w: Math.max(0, r.w - 2 * d), h: Math.max(0, r.h - 2 * d) });
export const NAGLOWEK = 22;
// Dwa poziomy: dzielnice (grupy) i rzeczy w nich. grupy: [{klucz, nazwa, ids}] w kolejności; waga(id) > 0.
export function mozaika(grupy, rect, waga, { odstep = 3, odstepDz = 4, naglowek = NAGLOWEK } = {}) {
  const kafle = new Map(), dzielnice = [];
  const wg = grupy.filter((g) => g.ids.length).map((g) => ({ id: g.klucz, w: g.ids.reduce((a, id) => a + waga(id), 0) }));
  const zewn = squarify(wg, rect);
  for (const g of grupy) {
    const rd = zewn.get(g.klucz);
    if (!rd) continue;
    const r = wciecie(rd, odstepDz / 2);
    const zNag = naglowek && r.h > naglowek * 2.4 && r.w > 60;
    const wn = zNag ? { x: r.x, y: r.y + naglowek, w: r.w, h: r.h - naglowek } : r;
    const wewn = squarify(g.ids.map((id) => ({ id, w: waga(id) })), wn);
    for (const [id, rr] of wewn) kafle.set(id, wciecie(rr, odstep / 2));
    dzielnice.push({ klucz: g.klucz, nazwa: g.nazwa, rect: r, zNag });
  }
  return { kafle, dzielnice };
}

// ---------------------------------------------------------------------------------------------------------- imię jako plakat
// Jak stara Mapa działek (fitParcelLabels): największe pismo, które się mieści, w jednym, dwóch albo trzech wierszach,
// z szerokością kroju od 125% do 62%; w wysokiej, wąskiej działce imię biegnie wzdłuż boku. Szerokości słów mierzone
// raz przy 100 px (trzy szerokości kroju, między nimi liniowo), potem już tylko arytmetyka w każdej klatce.
const ROZCIAG = [125, 112, 100, 88, 76, 62];
const PROBKI = [62, 100, 125];
const miary = new Map();
let mierniczy = null;
function szer(tok, s) {
  let m = miary.get(tok);
  if (!m) {
    if (!mierniczy) {
      mierniczy = document.createElement('span');
      mierniczy.style.cssText = 'position:absolute;left:-9999px;top:-9999px;visibility:hidden;white-space:pre;font-family:var(--f-imie);font-weight:800;font-size:100px;line-height:1';
      document.body.appendChild(mierniczy);
    }
    mierniczy.textContent = tok;
    m = PROBKI.map((p) => { mierniczy.style.fontStretch = p + '%'; return mierniczy.getBoundingClientRect().width; });
    miary.set(tok, m);
  }
  if (s <= 100) return m[0] + (m[1] - m[0]) * (s - 62) / 38;
  return m[1] + (m[2] - m[1]) * (s - 100) / 25;
}
export function kiedyKrojeGotowe(cb) {
  if (!document.fonts) return;
  document.fonts.load('800 100px "Archivo Variable"').then(() => document.fonts.ready).then(() => { miary.clear(); cb(); }).catch(() => {});
}
function tokeny(tekst) {
  const out = [];
  for (const sl of String(tekst).split(/\s+/).filter(Boolean)) {
    const cz = sl.split(/(?<=[-_])/);
    cz.forEach((c, i) => out.push({ t: c, sp: i === cz.length - 1 }));
  }
  return out;
}
function linie(tk, L) {
  // wszystkie cięcia n tokenów na L wierszy (n jest małe)
  const n = tk.length, wyn = [];
  const rek = (od, zostalo, acc) => {
    if (zostalo === 1) { wyn.push([...acc, tk.slice(od)]); return; }
    for (let i = od + 1; i <= n - zostalo + 1; i++) rek(i, zostalo - 1, [...acc, tk.slice(od, i)]);
  };
  if (L <= n) rek(0, L, []);
  return wyn;
}
const tekstLinii = (l) => l.map((o, i) => o.t + (i < l.length - 1 && o.sp ? ' ' : '')).join('');
const szerLinii = (l, s) => szer(tekstLinii(l), s);
const pamiecImion = new Map();
export function dopasujImie(tekst, w, h, cap) {
  if (w < 8 || h < 8) return null;
  const tk = tokeny(tekst);
  if (!tk.length) return null;
  const klucz = tekst;
  let warianty = pamiecImion.get(klucz);
  if (!warianty) {
    warianty = [];
    for (let L = 1; L <= Math.min(3, tk.length); L++) {
      for (const podz of linie(tk, L)) {
        for (const s of ROZCIAG) warianty.push({ L, s, tekst: podz.map(tekstLinii).join('\n'), sz: Math.max(...podz.map((l) => szerLinii(l, s))) });
      }
    }
    pamiecImion.set(klucz, warianty);
  }
  let best = null;
  for (const v of warianty) {
    const fs = Math.min(cap, (w / v.sz) * 100, h / (v.L * 0.98));
    const kara = (v.L === 1 ? 1 : v.L === 2 ? 0.93 : 0.86) * (v.s >= 100 ? 1 : v.s >= 88 ? 0.985 : v.s >= 76 ? 0.965 : 0.94);
    const ocena = fs * kara;
    if (!best || ocena > best.ocena) best = { ocena, fs, s: v.s, tekst: v.tekst, L: v.L };
  }
  return best;
}
export function wyczyscImiona() { pamiecImion.clear(); }

// ---------------------------------------------------------------------------------------------------------- iskra
function sciezkaIskry(dni, teraz, ile = 120) {
  const v = [];
  for (let i = ile - 1; i >= 0; i--) {
    const d = new Date((teraz - i * DZIEN) * 1000).toISOString().slice(0, 10);
    v.push(dni[d] || 0);
  }
  // wygładzenie tygodniowe, żeby iskra pokazywała rytm, a nie pojedyncze dni
  const g = v.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(v.length - 1, i + 3); j++) { s += v[j]; n++; } return s / n; });
  const mx = Math.max(1, ...g);
  return g.map((y, i) => (i ? 'L' : 'M') + (i / (ile - 1) * 100).toFixed(2) + ' ' + (100 - y / mx * 100).toFixed(2)).join(' ');
}

// ---------------------------------------------------------------------------------------------------------- karta
// rytm projektu: commity dzień po dniu z ostatniego pół roku (to samo co iskra, ale słupki i oś miesięcy)
function rytmSVG(dni, teraz, ile = 182) {
  const v = [];
  for (let i = ile - 1; i >= 0; i--) v.push(dni[new Date((teraz - i * DZIEN) * 1000).toISOString().slice(0, 10)] || 0);
  const mx = Math.max(1, ...v);
  let d = '', os = '', mies = '';
  v.forEach((n, i) => { if (n) d += `M${i + 0.5} 40V${(40 - Math.max(1.5, Math.sqrt(n / mx) * 34)).toFixed(2)}`; });
  for (let i = 0; i < ile; i++) {
    const dt = new Date((teraz - (ile - 1 - i) * DZIEN) * 1000);
    if (dt.getUTCDate() === 1) {
      os += `<line x1="${i}" x2="${i}" y1="0" y2="40" stroke="var(--rule)" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
      mies += `<span style="left:${(i / ile * 100).toFixed(2)}%">${['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'][dt.getUTCMonth()]}</span>`;
    }
  }
  return `<div class="k-rytm-w"><div class="k-et">Rytm: commity dzień po dniu, pół roku</div><div class="k-rytm"><svg viewBox="0 0 ${ile} 40" preserveAspectRatio="none" role="img" aria-label="Commity dzień po dniu z ostatniego pół roku">${os}<path d="${d}" stroke="var(--g3)" stroke-width="2" vector-effect="non-scaling-stroke" fill="none"/></svg>${mies}</div></div>`;
}
export function kartaHTML(p, { teraz, bezImienia = false } = {}) {
  if (!p) return '<p class="karta" style="color:var(--ink-3)">Nic nie jest zaznaczone. Kliknij projekt.</p>';
  const kl = klasaZycia(p.wiek, p.pusty, p.zycie).split(' ')[0];
  const gal = p.galezie.slice().sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 8);
  return `<div class="karta">
    ${bezImienia ? '' : `<h2>${esc(p.imie)}</h2>`}
    <div class="k-znaki"><span class="k-zycie"><i style="background:var(--${kl === 'pusto' ? 'plate-2' : kl.replace('z', 'g')})"></i>${esc(p.zycie || '—')}</span><span>${esc(wiekSlowami(p.wiek))}</span><span>${esc(commitySlowami(p.commity))}</span><span>nr ${p.nr} w kolejności założenia</span><span>${p.galezie.length} ${pl(p.galezie.length, 'gałąź', 'gałęzie', 'gałęzi')}</span><span>${p.pelna !== p.imie ? esc(p.pelna) : ''}</span></div>
    ${p.dni && Object.keys(p.dni).length ? rytmSVG(p.dni, teraz) : ''}
    <div class="k-akcje">${p.gra ? `<a class="gra" href="${esc(p.gra)}" target="_blank" rel="noopener">▶ Zagraj</a>` : ''}${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">GitHub</a>` : ''}</div>
    ${p.sens ? `<div class="k-sek"><div class="k-et">Po co to jest <small>· propozycja Claude</small></div><p>${esc(p.sens)}</p></div>` : ''}
    ${p.lead ? `<div class="k-sek"><div class="k-et">README mówi</div><p>${esc(p.lead)}</p></div>` : ''}
    ${p.ustalenia.length ? `<div class="k-sek"><div class="k-et">Ustalenia</div><ul>${p.ustalenia.slice(0, 4).map((u) => `<li><span>${esc(u.replace(/`/g, ''))}</span><em></em></li>`).join('')}</ul></div>` : ''}
    ${gal.length ? `<div class="k-sek"><div class="k-et">Gałęzie, najświeższe</div><ul>${gal.map((g) => `<li><span>${esc(g.imie)}</span><em>${esc(wiekSlowami(g.ts ? (teraz - g.ts) / DZIEN : null))}</em></li>`).join('')}</ul></div>` : ''}
  </div>`;
}

// ---------------------------------------------------------------------------------------------------------- pamięć
const KLUCZ = (k) => 'szkic-jedno:' + k;
function czytaj(k) { try { const s = localStorage.getItem(KLUCZ(k)); return s ? JSON.parse(s) : null; } catch { return null; } }
function pisz(k, v) { try { localStorage.setItem(KLUCZ(k), JSON.stringify(v)); } catch { /* bez pamięci: ruchy żyją do odświeżenia */ } }
export function wymaz(prefiks) {
  try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.startsWith(KLUCZ(prefiks))) localStorage.removeItem(k); } } catch { /* nic */ }
}

// ---------------------------------------------------------------------------------------------------------- powierzchnia
const tnij = (v, a, b) => Math.max(a, Math.min(b, v));
const rampa = (x, a, b) => tnij((x - a) / (b - a), 0, 1);
const miesz = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t });
const gladko = (t) => t * t * (3 - 2 * t);
const w = (r, p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

/**
 * utworzPowierzchnie(box, opcje) — jedna powierzchnia: te same rzeczy jako Ściana (stan stały, jego ręka) i jako Przegląd
 * (stan ciekły, reguła wypełnia okno), przełącznik i suwak między nimi.
 * opcje: {klucz, rzeczy: [{id, imie, waga, klasa, ...}], grupy: [{klucz, nazwa, ids}] | null, teraz, rodzaj: 'projekt' | 'galaz' | 'pole',
 *         naWybor, naOtworz, naOtworzGrupe, naNajechanie, naZoom, naZmiane, wnetrze(rzecz) → HTML, tStart}
 */
export function utworzPowierzchnie(box, o) {
  const el = document.createElement('div');
  el.className = 'pw';
  el.tabIndex = 0;
  el.setAttribute('role', 'application');
  el.setAttribute('aria-label', o.etykieta || 'Powierzchnia: Ściana i Przegląd w jednym');
  el.style.cssText = 'position:absolute;inset:0;--kursor:default';
  const warstwaDz = document.createElement('div'); warstwaDz.className = 'pw-warstwa';
  const warstwaKf = document.createElement('div'); warstwaKf.className = 'pw-warstwa';
  const zdanie = document.createElement('div'); zdanie.className = 'pw-zdanie';
  el.append(warstwaDz, warstwaKf, zdanie);
  box.appendChild(el);

  const rzeczy = new Map(o.rzeczy.map((r) => [r.id, r]));
  const zapis = czytaj(o.klucz) || {};
  // przynależność: rodzina z danych, chyba że ręka przeniosła rzecz z menu
  const grupaRzeczy = new Map();
  const grupyBaza = o.grupy || [{ klucz: '_', nazwa: '', ids: o.rzeczy.map((r) => r.id) }];
  for (const g of grupyBaza) for (const id of g.ids) grupaRzeczy.set(id, g.klucz);
  for (const [id, k] of Object.entries(zapis.rod || {})) if (rzeczy.has(id) && grupyBaza.some((g) => g.klucz === k)) grupaRzeczy.set(id, k);
  const waga = (id) => { const r = rzeczy.get(id); return r ? r.waga : 1; };
  // porządek Przeglądu: grupy i rzeczy; domyślnie od najcięższych, potem pamięć ręki
  const domyslnyPorz = () => {
    const czl = {};
    for (const g of grupyBaza) czl[g.klucz] = [...grupaRzeczy].filter(([, k]) => k === g.klucz).map(([id]) => id).sort((a, b) => waga(b) - waga(a) || a.localeCompare(b));
    const gr = grupyBaza.map((g) => g.klucz).sort((a, b) => czl[b].reduce((s, id) => s + waga(id), 0) - czl[a].reduce((s, id) => s + waga(id), 0) || a.localeCompare(b));
    return { gr, czl };
  };
  let porz = domyslnyPorz();
  if (zapis.porz && Array.isArray(zapis.porz.gr)) {
    const zp = zapis.porz;
    const gr = zp.gr.filter((k) => porz.gr.includes(k)).concat(porz.gr.filter((k) => !zp.gr.includes(k)));
    const czl = {};
    for (const k of gr) { const mam = porz.czl[k]; const st = (zp.czl && zp.czl[k]) || []; czl[k] = st.filter((id) => mam.includes(id)).concat(mam.filter((id) => !st.includes(id))); }
    porz = { gr, czl };
  }
  let staleReki = new Map(Object.entries(zapis.staly || {}).filter(([id]) => rzeczy.has(id)));
  let t = typeof zapis.t === 'number' ? zapis.t : (o.tStart ?? 1), tCel = t, tAnim = null;
  const kam = { x: 0, y: 0, k: 1 }, kamCel = { x: 0, y: 0, k: 1 };
  let W = 0, H = 0, ciekly = null, staly = new Map(), ramki = [];
  const pokazane = new Map(), dzPokazane = new Map();
  const wybrane = new Set();
  let soczewka = null, swiatlo = null, duza = null, najechana = null;
  const cofnij = [];
  const elKafla = new Map(), elDz = new Map();

  const grupyTeraz = () => porz.gr.map((k) => ({ klucz: k, nazwa: (grupyBaza.find((g) => g.klucz === k) || {}).nazwa || '', ids: porz.czl[k] || [] }));
  function zapisz() { pisz(o.klucz, { staly: Object.fromEntries(staleReki), porz, rod: Object.fromEntries([...grupaRzeczy].filter(([id, k]) => (grupyBaza.find((g) => g.ids.includes(id)) || {}).klucz !== k)), t: tCel }); o.naZmiane && o.naZmiane(); }
  function migawka() { cofnij.push(JSON.stringify({ s: [...staleReki], p: porz, r: [...grupaRzeczy] })); if (cofnij.length > 60) cofnij.shift(); }
  function cofnijRuch() {
    const s = cofnij.pop();
    if (!s) { powiedz('Nie ma czego cofnąć'); return; }
    const m = JSON.parse(s);
    staleReki = new Map(m.s); porz = m.p; for (const [id, k] of m.r) grupaRzeczy.set(id, k);
    przelicz(); zapisz(); powiedz('Cofnięte'); budz();
  }

  // --- układy w świecie (jednostka: piksel przy przybliżeniu 1) -----------------------------------------------------
  function przelicz() {
    W = Math.max(1, el.clientWidth); H = Math.max(1, el.clientHeight);
    const pole = { x: 6, y: 6, w: W - 12, h: H - 12 };
    ciekly = mozaika(o.grupy ? grupyTeraz() : [{ klucz: '_', nazwa: '', ids: porz.czl._ || [] }], pole, waga, { naglowek: o.grupy ? NAGLOWEK : 0 });
    // Ściana domyślna to Przegląd rozluźniony w miejscu: każda karta w środku swojej działki, w rozmiarze z miary
    // (stara Ściana: 150 + 210·√(miara/max), proporcja 0,62), nie większa niż 84% działki. Dzięki temu przejście
    // nie krzyżuje dróg: rzeczy kurczą się i rosną tam, gdzie są.
    const maxW = Math.max(1, ...o.rzeczy.map((r) => r.waga));
    staly = new Map();
    for (const [id, r] of ciekly.kafle) {
      const reka = staleReki.get(id);
      if (reka) { staly.set(id, { ...reka }); continue; }
      const m = rzeczy.get(id);
      const cw = 96 + 210 * Math.sqrt(Math.max(0, (m.waga - (o.wagaZero || 4))) / Math.max(1, maxW - (o.wagaZero || 4)));
      const ww = Math.min(r.w * 0.84, cw), hh = Math.min(r.h * 0.84, cw * 0.62);
      staly.set(id, { x: r.x + (r.w - ww) / 2, y: r.y + (r.h - hh) / 2, w: ww, h: hh });
    }
    przeliczRamki();
  }
  function przeliczRamki() {
    ramki = [];
    if (!o.grupy) return;
    for (const g of grupyTeraz()) {
      const rr = g.ids.map((id) => staly.get(id)).filter(Boolean);
      if (!rr.length) continue;
      const x0 = Math.min(...rr.map((r) => r.x)) - 10, y0 = Math.min(...rr.map((r) => r.y)) - 10 - NAGLOWEK;
      const x1 = Math.max(...rr.map((r) => r.x + r.w)) + 10, y1 = Math.max(...rr.map((r) => r.y + r.h)) + 10;
      ramki.push({ klucz: g.klucz, nazwa: g.nazwa, rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } });
    }
  }
  const naEkran = (r, k = kam) => ({ x: r.x * k.k + k.x, y: r.y * k.k + k.y, w: r.w * k.k, h: r.h * k.k });
  const doSwiata = (p, k = kam) => ({ x: (p.x - k.x) / k.k, y: (p.y - k.y) / k.k });
  const tE = () => gladko(t);

  // --- rysowanie -----------------------------------------------------------------------------------------------------
  let ostatnia = 0, ruch = true, zamek = null;
  function budz() { ruch = true; if (!zamek) zamek = requestAnimationFrame(klatka); }
  function klatka(teraz) {
    zamek = null;
    const dt = Math.min(64, ostatnia ? teraz - ostatnia : 16); ostatnia = teraz;
    let dalej = false;
    if (tAnim) {
      const u = tnij((teraz - tAnim.od) / tAnim.ms, 0, 1);
      t = tAnim.z + (tAnim.do - tAnim.z) * gladko(u);
      if (u >= 1) { t = tAnim.do; tAnim = null; } else dalej = true;
    }
    if (o.naT) o.naT(t);
    const a = 1 - Math.exp(-dt / 55);
    for (const k of ['x', 'y', 'k']) { kam[k] += (kamCel[k] - kam[k]) * a; if (Math.abs(kamCel[k] - kam[k]) > (k === 'k' ? 1e-4 : 0.05)) dalej = true; else kam[k] = kamCel[k]; }
    const te = tE();
    const cele = new Map();
    for (const id of ciekly.kafle.keys()) {
      let r;
      if (duza === id) r = duzyProstokat();
      else if (niesienie && niesienie.ids.has(id)) r = niesienie.ekran.get(id);
      else r = miesz(naEkran(staly.get(id)), naEkran(ciekly.kafle.get(id)), te);
      cele.set(id, r);
    }
    for (const [id, c] of cele) {
      const p = pokazane.get(id);
      const nat = niesienie && niesienie.ids.has(id) && !niesienie.plynie;
      if (!p || nat) { pokazane.set(id, { ...c }); continue; }
      let d = 0;
      for (const k of ['x', 'y', 'w', 'h']) { p[k] += (c[k] - p[k]) * a; d = Math.max(d, Math.abs(c[k] - p[k])); }
      if (d > 0.3) dalej = true; else Object.assign(p, c);
    }
    const spoczynek = !(dalej || tAnim) && !niesienie;
    rysujKafle(spoczynek);
    rysujDzielnice(te);
    if (dalej || tAnim) zamek = requestAnimationFrame(klatka); else ruch = false;
  }
  function duzyProstokat() { const m = Math.max(16, Math.min(W, H) * 0.05); return { x: m, y: m, w: W - 2 * m, h: H - 2 * m }; }

  function rysujDzielnice(te) {
    if (!o.grupy) return;
    const juz = new Set();
    for (const dz of ciekly.dzielnice) {
      const rm = ramki.find((r) => r.klucz === dz.klucz);
      if (!rm) continue;
      let r = miesz(naEkran(rm.rect), naEkran(dz.rect), te);
      if (niesienie && niesienie.rodzaj === 'grupa' && niesienie.klucz === dz.klucz) {
        // rodzina niesiona: ramka idzie razem z nią (na Ścianie obejmuje karty, w Przeglądzie płynie cała dzielnica)
        const rr = [...niesienie.ekran.values()];
        const p0 = 10 * kam.k;
        const x0 = Math.min(...rr.map((q) => q.x)) - p0, y0 = Math.min(...rr.map((q) => q.y)) - p0 - NAGLOWEK;
        const x1 = Math.max(...rr.map((q) => q.x + q.w)) + p0, y1 = Math.max(...rr.map((q) => q.y + q.h)) + p0;
        r = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      }
      let e = elDz.get(dz.klucz);
      if (!e) {
        e = document.createElement('div'); e.className = 'dz';
        const nag = document.createElement('div'); nag.className = 'dz-nag'; nag.dataset.grupa = dz.klucz;
        nag.innerHTML = '<b></b><span></span>';
        e.appendChild(nag); warstwaDz.appendChild(e); elDz.set(dz.klucz, e);
      }
      juz.add(dz.klucz);
      const ids = porz.czl[dz.klucz] || [];
      e.style.left = r.x + 'px'; e.style.top = r.y + 'px'; e.style.width = r.w + 'px'; e.style.height = r.h + 'px';
      e.classList.toggle('ramka', te < 0.999);
      e.style.opacity = '1';
      e.classList.toggle('cel', !!(niesienie && niesienie.celGrupa === dz.klucz));
      const nag = e.firstChild;
      nag.firstChild.textContent = dz.nazwa;
      nag.lastChild.textContent = ids.length + ' ' + (o.rodzaj === 'galaz' ? pl(ids.length, 'gałąź', 'gałęzie', 'gałęzi') : pl(ids.length, 'świat', 'światy', 'światów'));
      nag.style.display = (te > 0.5 && !dz.zNag) || r.w < 50 ? 'none' : '';
      nag.title = 'Przeciągnij, żeby przenieść całą rodzinę' + (o.naOtworzGrupe ? '. Dwuklik: wejdź w nią' : '');
    }
    for (const [k, e] of elDz) if (!juz.has(k)) { e.remove(); elDz.delete(k); }
  }

  function kafel(id) {
    let e = elKafla.get(id);
    if (e) return e;
    const r = rzeczy.get(id);
    e = document.createElement('div');
    e.dataset.id = id;
    e.innerHTML = '<div class="im"></div><div class="zn"></div><div class="op"></div><svg class="isk" viewBox="0 0 100 100" preserveAspectRatio="none"><path></path></svg><div class="rog"></div><div class="wn" hidden></div>';
    if (r.ustal) { const u = document.createElement('div'); u.className = 'ust' + (r.ustalWys ? ' wys' : ''); u.textContent = r.ustal; u.title = r.ustal + ' ' + pl(r.ustal, 'ustalenie', 'ustalenia', 'ustaleń') + ' do decyzji'; e.appendChild(u); }
    if (r.dni && o.teraz) e.querySelector('path').setAttribute('d', sciezkaIskry(r.dni, o.teraz));
    const rog = e.querySelector('.rog');
    // numer kolejności nie stoi na kaflu: jego słowo 17 XII 16:44 (przez Muse), „powinno być ukryte”; zostaje w dymku kafla
    rog.innerHTML = r.gra ? '<span class="gra" title="da się zagrać">▶</span>' : '';
    if (r.nr) e.title = r.imie + ' · nr ' + r.nr;
    e.querySelector('.zn').textContent = r.znaki || '';
    e.querySelector('.op').textContent = r.opis || '';
    warstwaKf.appendChild(e);
    elKafla.set(id, e);
    return e;
  }

  function rysujKafle(spoczynek = false) {
    for (const [id, p] of pokazane) {
      const r = rzeczy.get(id);
      const e = kafel(id);
      const kl = 'kf ' + r.klasa + (wybrane.has(id) ? ' wyb' : '') + (niesienie && niesienie.ids.has(id) ? ' niesiona' : '') + (niesienie && niesienie.cel === id ? ' cel' : '') +
        (tE() < 0.5 ? ' stale' : '') + (duza === id ? ' duza' : '') +
        ((soczewka && !soczewka(r)) || (swiatlo && !swiatlo.has(id)) || (duza && duza !== id) ? ' gasnie' : '') + (swiatlo && swiatlo.has(id) && swiatlo.size < rzeczy.size ? ' swieci' : '');
      if (e.className !== kl) e.className = kl;
      e.style.zIndex = duza === id || (niesienie && niesienie.ids.has(id)) ? '' : String(1 + wglab(id));
      e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; e.style.width = Math.max(0, p.w) + 'px'; e.style.height = Math.max(0, p.h) + 'px';
      e.style.display = p.w < 2 || p.h < 2 ? 'none' : '';
      if (p.w < 2 || p.h < 2) continue;
      lod(e, r, p, spoczynek);
    }
  }

  // drabina szczegółu: płynna, z wielkości na ekranie (jego 16 XI: „level of detail działa jakoś nie płynnie, bardzo skokowo”)
  // W ruchu części wchodzą płynnie; w spoczynku każda jest cała albo jej nie ma (pół-przezroczysty akapit wygląda jak błąd).
  function lod(e, r, p, spoczynek) {
    const sn = (a) => (spoczynek ? (a >= 0.5 ? 1 : 0) : a);
    const pad = Math.min(10, Math.max(4, p.w * 0.05));
    // karta wchodzi w kafel w szerszym pasie (jeden ruch kółka to ok. 15% wielkości): przenika przez kilka ruchów, nie w jednym
    const aWn = sn(o.wnetrze ? rampa(p.w, 500, 720) * rampa(p.h, 340, 500) : 0);
    // progi wąskie (kilkanaście pikseli): w ruchu części wchodzą płynnie, a w spoczynku są całe albo ich nie ma
    const aZn = sn(rampa(p.h, 58, 72) * rampa(p.w, 84, 104));
    const aOp = sn((1 - aWn) * rampa(p.h, 150, 166) * rampa(p.w, 190, 206));
    const aIsk = sn((1 - aWn) * rampa(p.h, 176, 192) * rampa(p.w, 170, 186));
    const aRog = sn(rampa(p.w, 64, 80) * rampa(p.h, 40, 52));
    const zapasUst = r.ustal ? 22 : 0;
    const cap = tnij(p.w * 0.075, 30, aWn > 0.5 ? 72 : 46);
    let hIm = p.h - pad * 2 - aZn * 22 - aRog * 14;
    if (aWn > 0) hIm = Math.min(hIm, 110);
    const im = e.firstChild;
    if (r.bezImienia) { im.style.display = 'none'; for (const i of [1, 2, 3, 4]) e.children[i].style.display = 'none'; if (o.rysujWnetrze) o.rysujWnetrze(e, r, p); return; }
    let f = dopasujImie(r.imie, p.w - pad * 2 - zapasUst * 0.6, Math.max(8, hIm), cap);
    let pion = false;
    if (p.h > p.w * 1.35) {
      const v = dopasujImie(r.imie, p.h - pad * 2 - aRog * 40 - zapasUst, p.w - pad * 2, cap);
      if (v && (!f || v.fs > f.fs * 1.15)) { f = v; pion = true; }
    }
    if (!f || f.fs < 7.5) { im.style.display = 'none'; }
    else {
      im.style.display = '';
      if (im.textContent !== f.tekst) im.textContent = f.tekst;
      im.style.fontSize = f.fs.toFixed(2) + 'px';
      im.style.fontStretch = f.s + '%';
      im.classList.toggle('pion', pion);
      im.style.left = pad + 'px';
      im.style.top = pad * 0.7 + 'px';
      if (pion) { im.style.top = ''; im.style.bottom = (aRog * 22 + pad) + 'px'; } else im.style.bottom = '';
    }
    const hImienia = f && !pion ? f.L * f.fs * 0.98 : 0;
    const zn = e.children[1];
    zn.style.opacity = pion ? 0 : aZn * (1 - aWn); zn.style.top = (pad * 0.7 + hImienia + 3) + 'px'; zn.style.left = pad + 'px'; zn.style.right = pad + 'px';
    zn.style.display = aZn < 0.02 || pion ? 'none' : '';
    const op = e.children[2];
    const gOp = pad * 0.7 + hImienia + 3 + 18 + 4;
    const linii = Math.max(0, Math.floor((p.h - gOp - (aIsk > 0.1 ? 46 : 24)) / 17));
    op.style.display = aOp < 0.02 || linii < 1 || !r.opis ? 'none' : '';
    op.style.opacity = aOp; op.style.top = gOp + 'px'; op.style.left = pad + 'px'; op.style.right = pad + 'px';
    op.style.webkitLineClamp = String(Math.min(linii, 6));
    op.style.maxHeight = Math.min(linii, 6) * 17 + 'px';
    const isk = e.children[3];
    isk.style.display = aIsk < 0.02 ? 'none' : '';
    isk.style.opacity = aIsk; isk.style.left = pad + 'px'; isk.style.right = pad + 'px'; isk.style.bottom = '22px'; isk.style.height = '26px'; isk.style.width = (p.w - pad * 2) + 'px';
    const rog = e.children[4];
    rog.style.opacity = aRog; rog.style.display = aRog < 0.02 ? 'none' : '';
    const wn = e.children[5];
    if (aWn > 0.02) {
      if (wn.hidden) { wn.hidden = false; wn.innerHTML = o.wnetrze(r); }
      wn.style.opacity = aWn; wn.style.top = Math.min(p.h - 40, pad + hImienia + 32) + 'px';
    } else if (!wn.hidden) { wn.hidden = true; wn.innerHTML = ''; }
    if (o.rysujWnetrze) o.rysujWnetrze(e, r, p);
  }

  // --- ręka -------------------------------------------------------------------------------------------------------
  let niesienie = null, przesuw = null, ramkaZazn = null, rozmiar = null, chwyt = null;
  let licznikZ = Math.max(0, ...[...staleReki.values()].map((r) => r.z || 0));
  const punkt = (ev) => { const b = el.getBoundingClientRect(); return { x: ev.clientX - b.left, y: ev.clientY - b.top }; };
  // kolejność w głąb: rzecz ruszona ręką ostatnio leży na wierzchu (ślepa ręka 17 XII: karta puszczona na inną chowała się pod nią)
  const wglab = (id) => (staleReki.get(id) && staleReki.get(id).z) || 0;
  const poKolei = () => [...pokazane].filter(([id]) => !(niesienie && niesienie.ids.has(id))).sort((a, b) => wglab(a[0]) - wglab(b[0]));
  const ktoryKafel = (p) => {
    if (duza) { const r = pokazane.get(duza); if (r && w(r, p)) return duza; }
    const lista = poKolei();
    for (let i = lista.length - 1; i >= 0; i--) { const [id, r] = lista[i]; if (w(r, p) && r.w > 2) return id; }
    return null;
  };
  // brzeg do chwycenia: pas 7 px po obu stronach krawędzi, także tuż za kartą (ręka trafiała dotąd tylko w 1–2 px)
  const brzegPod = (p) => {
    if (tE() > 0.02 || duza) return null;
    const lista = poKolei();
    for (let i = lista.length - 1; i >= 0; i--) { const [id] = lista[i]; const kr = krawedz(id, p); if (kr) return { id, kr }; }
    return null;
  };
  const ktoraDzielnica = (p) => {
    const te = tE();
    for (const dz of ciekly.dzielnice) {
      const rm = ramki.find((x) => x.klucz === dz.klucz);
      if (!rm) continue;
      const r = miesz(naEkran(rm.rect), naEkran(dz.rect), te);
      if (w(r, p)) return dz.klucz;
    }
    return null;
  };
  function krawedz(id, p) {
    const r = pokazane.get(id);
    if (!r || tE() > 0.02) return null;
    const d = 7;
    if (p.x < r.x - d || p.x > r.x + r.w + d || p.y < r.y - d || p.y > r.y + r.h + d) return null;
    const l = Math.abs(p.x - r.x) < d, pr = Math.abs(p.x - (r.x + r.w)) < d, g = Math.abs(p.y - r.y) < d, dl = Math.abs(p.y - (r.y + r.h)) < d;
    if (!(l || pr || g || dl)) return null;
    return { l, pr, g, dl };
  }
  const kursorKrawedzi = (k) => (k.l && k.g) || (k.pr && k.dl) ? 'nwse-resize' : (k.pr && k.g) || (k.l && k.dl) ? 'nesw-resize' : k.l || k.pr ? 'ew-resize' : 'ns-resize';

  el.addEventListener('contextmenu', (ev) => ev.preventDefault());
  el.addEventListener('pointerdown', (ev) => {
    el.focus({ preventScroll: true });
    zamknijMenu();
    const p = punkt(ev);
    if (ev.button === 1 || (ev.button === 0 && spacja)) {
      ev.preventDefault();
      przesuw = { od: p, kam: { ...kamCel } }; el.classList.add('przesuwa'); el.setPointerCapture(ev.pointerId); return;
    }
    if (ev.button === 2) { pokazMenu(ev, p); return; }
    if (ev.button !== 0) return;
    const nag = ev.target.closest && ev.target.closest('.dz-nag');
    if (nag && !duza) {
      const k = nag.dataset.grupa;
      chwyt = { rodzaj: 'grupa', klucz: k, od: p, ruszyl: false, kam: { ...kam } };
      el.setPointerCapture(ev.pointerId); return;
    }
    if (ev.target.closest && ev.target.closest('.wn, a, button')) return;
    const brzeg = brzegPod(p);
    if (brzeg) { migawka(); rozmiar = { id: brzeg.id, kr: brzeg.kr, od: p, start: { ...staly.get(brzeg.id) } }; el.setPointerCapture(ev.pointerId); return; }
    const id = ktoryKafel(p);
    if (duza && id !== duza) { otworzDuza(null); return; }
    if (id) {
      if (duza === id) return;
      if (ev.shiftKey) { if (wybrane.has(id)) wybrane.delete(id); else wybrane.add(id); }
      else if (!wybrane.has(id)) { wybrane.clear(); wybrane.add(id); }
      o.naWybor && o.naWybor(id);
      chwyt = { rodzaj: 'rzecz', id, od: p, ruszyl: false };
      el.setPointerCapture(ev.pointerId); budz(); return;
    }
    if (duza) { otworzDuza(null); return; }
    if (!ev.shiftKey) { wybrane.clear(); o.naWybor && o.naWybor(null); }
    ramkaZazn = { od: p, el: null };
    el.setPointerCapture(ev.pointerId); budz();
  });

  el.addEventListener('pointermove', (ev) => {
    const p = punkt(ev);
    if (przesuw) {
      kamCel.x = przesuw.kam.x + (p.x - przesuw.od.x); kamCel.y = przesuw.kam.y + (p.y - przesuw.od.y);
      kam.x = kamCel.x; kam.y = kamCel.y; budz(); return;
    }
    if (rozmiar) {
      const s = rozmiar.start, dx = (p.x - rozmiar.od.x) / kam.k, dy = (p.y - rozmiar.od.y) / kam.k, k = rozmiar.kr;
      const r = { ...s };
      if (k.l) { r.x = Math.min(s.x + dx, s.x + s.w - 40); r.w = s.w - (r.x - s.x); }
      if (k.pr) r.w = Math.max(40, s.w + dx);
      if (k.g) { r.y = Math.min(s.y + dy, s.y + s.h - 30); r.h = s.h - (r.y - s.y); }
      if (k.dl) r.h = Math.max(30, s.h + dy);
      r.z = licznikZ + 1; staly.set(rozmiar.id, r); staleReki.set(rozmiar.id, r); przeliczRamki(); budz(); return;
    }
    if (chwyt && !chwyt.ruszyl && Math.hypot(p.x - chwyt.od.x, p.y - chwyt.od.y) > 4) {
      chwyt.ruszyl = true;
      migawka();
      if (chwyt.rodzaj === 'rzecz') zacznijNiesienie(chwyt.id, chwyt.od);
      else zacznijNiesienieGrupy(chwyt.klucz, chwyt.od);
    }
    if (niesienie) { prowadzNiesienie(p); return; }
    if (ramkaZazn) {
      const r = { x: Math.min(p.x, ramkaZazn.od.x), y: Math.min(p.y, ramkaZazn.od.y), w: Math.abs(p.x - ramkaZazn.od.x), h: Math.abs(p.y - ramkaZazn.od.y) };
      if (!ramkaZazn.el && r.w + r.h > 6) { ramkaZazn.el = document.createElement('div'); ramkaZazn.el.className = 'pw-ramka-zazn'; el.appendChild(ramkaZazn.el); }
      if (ramkaZazn.el) {
        Object.assign(ramkaZazn.el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
        wybrane.clear();
        for (const [id, q] of pokazane) if (q.x < r.x + r.w && q.x + q.w > r.x && q.y < r.y + r.h && q.y + q.h > r.y) wybrane.add(id);
        budz();
      }
      return;
    }
    // najechanie: kursor mówi, co tu wolno (zero uchwytów; jego 8 XII 05:32)
    const id = ktoryKafel(p);
    const br = brzegPod(p);
    // kursor ustawiany na całej powierzchni, także nad kartą (CSS karty ma „grab” i dotąd przykrywał kursor brzegu)
    el.style.setProperty('--kursor', br ? kursorKrawedzi(br.kr) : id ? (duza === id ? 'default' : 'grab') : 'default');
    if (id !== najechana) { najechana = id; o.naNajechanie && o.naNajechanie(id); }
  });

  function konczGest(ev) {
    if (przesuw) { przesuw = null; el.classList.remove('przesuwa'); }
    if (rozmiar) { licznikZ++; rozmiar = null; zapisz(); powiedz('Rozmiar z ręki. Menu pod prawym: „Rozmiar znów z miary”'); }
    if (niesienie) zakonczNiesienie(punkt(ev));
    if (ramkaZazn) { if (ramkaZazn.el) ramkaZazn.el.remove(); ramkaZazn = null; if (wybrane.size > 1) powiedz('Zaznaczone: ' + wybrane.size + '. Przeciągnij jedno, pójdą wszystkie.'); }
    chwyt = null;
    budz();
  }
  el.addEventListener('pointerup', konczGest);
  el.addEventListener('pointercancel', konczGest);
  el.addEventListener('pointerleave', () => { if (najechana && !niesienie) { najechana = null; o.naNajechanie && o.naNajechanie(null); } });

  function zacznijNiesienie(id, od) {
    const ids = new Set(wybrane.has(id) ? wybrane : [id]);
    const ekran = new Map([...ids].map((x) => [x, { ...pokazane.get(x) }]));
    niesienie = { rodzaj: 'rzecz', id, ids, od, ekran, start: new Map([...ekran].map(([k, v]) => [k, { ...v }])), reka: tE() < 0.5 ? 'stala' : 'mozaika', cel: null, celGrupa: null };
    el.classList.add('niesie');
  }
  function zacznijNiesienieGrupy(klucz, od) {
    const ids = new Set(porz.czl[klucz] || []);
    const ekran = new Map([...ids].map((x) => [x, { ...pokazane.get(x) }]));
    niesienie = { rodzaj: 'grupa', klucz, ids, od, ekran, start: new Map([...ekran].map(([k, v]) => [k, { ...v }])), reka: tE() < 0.5 ? 'stala' : 'mozaika', cel: null, celGrupa: null };
    el.classList.add('niesie');
  }
  function prowadzNiesienie(p) {
    const dx = p.x - niesienie.od.x, dy = p.y - niesienie.od.y;
    for (const [id, s] of niesienie.start) niesienie.ekran.set(id, { x: s.x + dx, y: s.y + dy, w: s.w, h: s.h });
    niesienie.cel = null; niesienie.celGrupa = null;
    if (niesienie.reka === 'mozaika') {
      if (niesienie.rodzaj === 'rzecz') {
        const c = ktoryKafel(p);
        if (c && !niesienie.ids.has(c)) {
          if (grupaRzeczy.get(c) === grupaRzeczy.get(niesienie.id)) { niesienie.cel = c; powiedz('Puść: zamienią się miejscami'); }
          else powiedz('To inna rodzina. Do innej rodziny przenosisz z menu pod prawym, żeby nic nie wyszło z rodziny przypadkiem');
        } else powiedz('');
      } else {
        const g = ktoraDzielnica(p);
        if (g && g !== niesienie.klucz) { niesienie.celGrupa = g; powiedz('Puść: rodziny zamienią się miejscami'); } else powiedz('');
      }
    }
    budz();
  }
  function zakonczNiesienie(p) {
    const n = niesienie;
    niesienie = null; el.classList.remove('niesie'); powiedz('');
    if (n.reka === 'stala') {
      // stan stały: rzecz zostaje tam, gdzie ją puścił (środek pokazanego prostokąta wraca do świata)
      for (const [id, r] of n.ekran) {
        const s = staly.get(id);
        const sr = { x: (r.x + r.w / 2 - kam.x) / kam.k - s.w / 2, y: (r.y + r.h / 2 - kam.y) / kam.k - s.h / 2, w: s.w, h: s.h, z: ++licznikZ };
        staly.set(id, sr); staleReki.set(id, sr);
      }
      przeliczRamki();
      if (tE() > 0.02) powiedz('Położone na Ścianie. Przegląd zostaje, jak był');
    } else if (n.rodzaj === 'rzecz' && n.cel) {
      const g = grupaRzeczy.get(n.id), l = porz.czl[g], i = l.indexOf(n.id), j = l.indexOf(n.cel);
      if (i >= 0 && j >= 0) { [l[i], l[j]] = [l[j], l[i]]; przelicz(); }
    } else if (n.rodzaj === 'grupa' && n.celGrupa) {
      const i = porz.gr.indexOf(n.klucz), j = porz.gr.indexOf(n.celGrupa);
      if (i >= 0 && j >= 0) { [porz.gr[i], porz.gr[j]] = [porz.gr[j], porz.gr[i]]; przelicz(); }
    } else {
      cofnij.pop();
    }
    zapisz(); budz();
  }

  // stan stały: grupa niesiona w świecie (wszyscy członkowie o ten sam wektor)
  // (obsługuje zakonczNiesienie przez n.ekran, bo członkowie grupy są w n.ids)

  el.addEventListener('dblclick', (ev) => {
    const p = punkt(ev);
    const nag = ev.target.closest && ev.target.closest('.dz-nag');
    if (nag) { o.naOtworzGrupe && o.naOtworzGrupe(nag.dataset.grupa); return; }
    if (ev.target.closest && ev.target.closest('a, button')) return;
    const wWnetrzu = !!(ev.target.closest && ev.target.closest('.wn'));
    const id = ktoryKafel(p);
    if (id && o.naOtworz) { if (wWnetrzu && !o.otworzZWnetrza) return; if (wWnetrzu) { const sel = window.getSelection && window.getSelection(); if (sel) sel.removeAllRanges(); } o.naOtworz(id); }
  });

  el.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    if (o.przedKolkiem && o.przedKolkiem(ev)) return;
    const p = punkt(ev);
    const dy = ev.deltaMode === 1 ? ev.deltaY * 33 : ev.deltaY;
    const f = Math.exp(-dy * (ev.ctrlKey ? 0.01 : 0.0012));
    const k = tnij(kamCel.k * f, 0.25, 6);
    const r = k / kamCel.k;
    kamCel.x = p.x - (p.x - kamCel.x) * r; kamCel.y = p.y - (p.y - kamCel.y) * r; kamCel.k = k;
    budz();
    o.naZoom && o.naZoom(k, p, ev);
  }, { passive: false });

  let spacja = false;
  function klawisz(ev) {
    if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    if (ev.code === 'Space') { spacja = ev.type === 'keydown'; return; }
    if (ev.type !== 'keydown') return;
    if (ev.key === 'k' || ev.key === 'K') { przelacz(); ev.preventDefault(); }
    else if (ev.key === 'Escape') { if (duza) otworzDuza(null); else { wybrane.clear(); o.naWybor && o.naWybor(null); budz(); } }
    else if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'z' || ev.key === 'Z')) { ev.preventDefault(); cofnijRuch(); }
    else if (ev.key === '0') { pokazWszystko(); }
    else if (ev.key === '?') { const b = document.querySelector('.sz-pyt'); if (b) b.click(); }
  }

  // --- menu pod prawym ---------------------------------------------------------------------------------------------
  function pokazMenu(ev, p) {
    const id = ktoryKafel(p);
    const poz = [];
    if (id) {
      const r = rzeczy.get(id);
      if (o.naOtworz) poz.push({ tekst: o.tekstOtworz || 'Otwórz', skrot: 'dwuklik', akcja: () => o.naOtworz(id) });
      if (r.gra) poz.push({ tekst: '▶ Zagraj (nowa karta)', akcja: () => window.open(r.gra, '_blank', 'noopener') });
      poz.push('-');
      poz.push({ tekst: 'Wróć na miejsce z reguły', nie: !staleReki.has(id), akcja: () => { migawka(); staleReki.delete(id); przelicz(); zapisz(); budz(); } });
      if (o.dodatkiMenu) for (const d of o.dodatkiMenu(id)) poz.push(d);
      if (o.grupy && o.grupy.length > 1) {
        poz.push('-'); poz.push({ naglowek: 'Przenieś do rodziny' });
        for (const g of grupyBaza) if (g.klucz !== grupaRzeczy.get(id)) poz.push({ tekst: g.nazwa, akcja: () => przeniesDoGrupy(id, g.klucz) });
      }
    } else {
      poz.push({ tekst: 'Pokaż wszystko', skrot: '0', akcja: pokazWszystko });
      poz.push({ tekst: tE() < 0.5 ? 'Nadmuchaj (Przegląd)' : 'Twój układ (Ściana)', skrot: 'K', akcja: przelacz });
      poz.push('-');
      poz.push({ tekst: 'Ułóż od nowa według reguły', akcja: () => { migawka(); staleReki.clear(); porz = domyslnyPorz(); przelicz(); zapisz(); budz(); powiedz('Ułożone od nowa. Ctrl+Z wraca'); } });
    }
    otworzMenu(ev.clientX, ev.clientY, poz);
  }
  function przeniesDoGrupy(id, k) {
    migawka();
    const stara = grupaRzeczy.get(id);
    grupaRzeczy.set(id, k);
    porz.czl[stara] = (porz.czl[stara] || []).filter((x) => x !== id);
    (porz.czl[k] = porz.czl[k] || []).push(id);
    staleReki.delete(id);
    przelicz(); zapisz(); budz();
    powiedz('Przeniesione. Ctrl+Z wraca');
  }

  // --- API ---------------------------------------------------------------------------------------------------------
  function ustawT(v, anim = true) {
    v = tnij(v, 0, 1);
    tCel = v;
    if (anim) tAnim = { od: performance.now(), z: t, do: v, ms: 420 + 260 * Math.abs(v - t) };
    else { t = v; tAnim = null; }
    if (v > 0.98 && anim) { kamCel.x = 0; kamCel.y = 0; kamCel.k = 1; }
    zapisz(); budz();
  }
  function przelacz() { ustawT(tCel >= 0.5 ? 0 : 1); powiedz(tCel >= 0.5 ? 'Przegląd: reguła wypełnia ekran' : 'Ściana: Twój układ'); }
  function pokazWszystko() {
    const te = tE();
    const rr = [...ciekly.kafle.keys()].map((id) => miesz(staly.get(id), ciekly.kafle.get(id), te));
    if (!rr.length) return;
    const x0 = Math.min(...rr.map((r) => r.x)) - 30, y0 = Math.min(...rr.map((r) => r.y)) - 30;
    const x1 = Math.max(...rr.map((r) => r.x + r.w)) + 30, y1 = Math.max(...rr.map((r) => r.y + r.h)) + 30;
    const k = Math.min(W / (x1 - x0), H / (y1 - y0), 1.6);
    kamCel.k = k; kamCel.x = (W - (x1 - x0) * k) / 2 - x0 * k; kamCel.y = (H - (y1 - y0) * k) / 2 - y0 * k;
    budz();
  }
  function otworzDuza(id) { duza = id; budz(); o.naDuza && o.naDuza(id); }
  let tz = null;
  function powiedz(s) { zdanie.textContent = s; zdanie.classList.toggle('jest', !!s); clearTimeout(tz); if (s) tz = setTimeout(() => zdanie.classList.remove('jest'), 2600); }

  const ro = new ResizeObserver(() => { przelicz(); budz(); });
  ro.observe(el);
  document.addEventListener('keydown', klawisz);
  document.addEventListener('keyup', klawisz);
  przelicz();
  budz();

  return {
    el,
    ustawT, przelacz, pokazWszystko,
    get t() { return t; }, get tCel() { return tCel; },
    soczewka(f) { soczewka = f; budz(); },
    podswietl(ids) { swiatlo = ids ? new Set(ids) : null; budz(); },
    wybierz(id) { wybrane.clear(); if (id) wybrane.add(id); budz(); },
    get ileWybranych() { return wybrane.size; },
    otworzDuza, get duza() { return duza; },
    prostokatNaEkranie: (id) => pokazane.get(id),
    rectDzielnicy: (k) => { const dz = ciekly.dzielnice.find((d) => d.klucz === k); const rm = ramki.find((r) => r.klucz === k); return dz && rm ? miesz(naEkran(rm.rect), naEkran(dz.rect), tE()) : null; },
    kamera: kamCel,
    ustawKamere(c, natychmiast = false) { Object.assign(kamCel, c); if (natychmiast) Object.assign(kam, c); budz(); },
    powiedz, cofnij: cofnijRuch,
    zniszcz() { ro.disconnect(); document.removeEventListener('keydown', klawisz); document.removeEventListener('keyup', klawisz); el.remove(); },
  };
}

// ---------------------------------------------------------------------------------------------------------- menu
let menuEl = null;
export function otworzMenu(x, y, poz) {
  zamknijMenu();
  menuEl = document.createElement('div'); menuEl.className = 'sz-menu'; menuEl.setAttribute('role', 'menu');
  for (const p of poz) {
    if (p === '-') { menuEl.appendChild(document.createElement('hr')); continue; }
    if (p.naglowek) { const n = document.createElement('div'); n.className = 'sz-menu-n'; n.textContent = p.naglowek; menuEl.appendChild(n); continue; }
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem');
    b.innerHTML = '<span></span>' + (p.skrot ? '<span class="sz-kbd"></span>' : '');
    b.firstChild.textContent = p.tekst; if (p.skrot) b.lastChild.textContent = p.skrot;
    if (p.nie) b.disabled = true;
    b.addEventListener('click', () => { zamknijMenu(); p.akcja(); });
    menuEl.appendChild(b);
  }
  document.body.appendChild(menuEl);
  const r = menuEl.getBoundingClientRect();
  menuEl.style.left = Math.min(x, innerWidth - r.width - 6) + 'px';
  menuEl.style.top = Math.min(y, innerHeight - r.height - 6) + 'px';
  const pierwszy = menuEl.querySelector('button:not([disabled])'); if (pierwszy) pierwszy.focus();
}
export function zamknijMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
document.addEventListener('pointerdown', (ev) => { if (menuEl && !menuEl.contains(ev.target)) zamknijMenu(); }, true);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && menuEl) { zamknijMenu(); ev.stopPropagation(); } }, true);

// ---------------------------------------------------------------------------------------------------------- przełącznik
// Ściana ⟷ Przegląd: jego 17 XI 00:21, szybki przełącznik i gładkie przejście naraz; jego 13 XI: to jest jedno.
export function przelacznik(pow) {
  const s = document.createElement('div'); s.className = 'sz-suwak';
  s.innerHTML = '<button type="button" data-v="0" title="Twój układ: rzeczy leżą tam, gdzie je położyłeś">Ściana</button><input type="range" min="0" max="1000" aria-label="Między Ścianą a Przeglądem"><button type="button" data-v="1" title="Reguła wypełnia ekran, ważniejsze większe">Przegląd</button><span class="sz-kbd" title="K przełącza, drugie K wraca">K</span>';
  const [b0, inp, b1] = s.children;
  const odswiez = (v) => { inp.value = Math.round(v * 1000); b0.classList.toggle('wl', v < 0.5); b1.classList.toggle('wl', v >= 0.5); };
  b0.onclick = () => pow().ustawT(0); b1.onclick = () => pow().ustawT(1);
  inp.oninput = () => pow().ustawT(inp.value / 1000, false);
  return { el: s, odswiez };
}

// ---------------------------------------------------------------------------------------------------------- pomoc „?”
export const GESTY = [
  ['lewy', 'zaznacza; przeciągnięcie niesie (z Shiftem kilka naraz)'],
  ['lewy na pustym', 'ramka zaznaczenia'],
  ['środkowy', 'przesuwa widok (albo spacja + lewy)'],
  ['kółko', 'przybliża tam, gdzie kursor'],
  ['prawy', 'menu: otwórz, zagraj, wróć pod regułę, przenieś do rodziny'],
  ['nagłówek rodziny', 'przeciągnij: idzie cała rodzina'],
  ['brzeg karty na Ścianie', 'rozmiar z każdej strony; kursor mówi, gdzie'],
  ['K albo suwak', 'Ściana (Twój układ) ⟷ Przegląd (reguła wypełnia ekran); drugie K wraca'],
  ['Ctrl+Z', 'cofa ostatni ruch'],
  ['0', 'pokaż wszystko'],
];
export function pomoc(przycisk, dodatki = []) {
  let el = null;
  przycisk.addEventListener('click', () => {
    if (el) { el.remove(); el = null; przycisk.setAttribute('aria-pressed', 'false'); return; }
    el = document.createElement('div'); el.className = 'sz-pomoc';
    el.innerHTML = '<h3>Ręka w tym szkicu</h3><dl></dl><p>To szkic do wyboru, nie Jaskinia. Ruchy zostają tylko w tej przeglądarce, osobno dla każdej wersji. Nic nie idzie do domu.</p>';
    const dl = el.querySelector('dl');
    for (const [a, b] of [...dodatki, ...GESTY]) { const dt = document.createElement('dt'); dt.textContent = a; const dd = document.createElement('dd'); dd.textContent = b; dl.append(dt, dd); }
    document.body.appendChild(el); przycisk.setAttribute('aria-pressed', 'true');
  });
}

// ---------------------------------------------------------------------------------------------------------- dane → rzeczy
export function rzeczyProjektow(dane) {
  return dane.projekty.map((p) => ({
    ...p,
    waga: Math.sqrt(p.commity) + 4,
    klasa: klasaZycia(p.wiek, p.pusty, p.zycie),
    znaki: wiekSlowami(p.wiek) + ' · ' + commitySlowami(p.commity),
    opis: p.sens || p.lead,
  }));
}
export function rzeczyGalezi(p, teraz) {
  return p.galezie.map((g) => {
    const wiek = g.ts ? (teraz - g.ts) / DZIEN : null;
    return {
      id: g.id, imie: g.imie.replace(/^[^/]+\//, '') || g.imie, pelna: g.imie, rod: g.pre || '(bez prefiksu)',
      waga: Math.sqrt(g.a + 1) + 2, klasa: klasaZycia(wiek, false, ''), wiek,
      znaki: wiekSlowami(wiek) + (g.a ? ' · ' + g.a + ' przed główną' : '') + (g.au ? ' · ' + g.au : ''),
      opis: g.s, ustal: 0, nr: null, gra: null, dni: null,
    };
  });
}
export function grupyGalezi(rz) {
  const m = new Map();
  for (const r of rz) { if (!m.has(r.rod)) m.set(r.rod, []); m.get(r.rod).push(r.id); }
  return [...m].map(([k, ids]) => ({ klucz: k, nazwa: k === '(bez prefiksu)' ? 'główne' : k, ids }));
}

// ---------------------------------------------------------------------------------------------------------- liczniki życia (soczewka)
export function chipyZycia(box, rzeczy, naZmiane) {
  const wl = new Set();
  for (const [nazwa, kolor] of ZYCIA) {
    const n = rzeczy.filter((r) => (r.zycie || (r.pusty ? 'puste' : '')) === nazwa).length;
    if (!n) continue;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sz-chip'; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<i style="background:${kolor}"></i><span class="nz">${esc(nazwa)} </span><b>${n}</b>`;
    b.setAttribute('aria-label', nazwa + ': ' + n);
    b.title = 'Pokaż tylko ' + nazwa + ' (reszta gaśnie w miejscu, nic się nie przestawia). Drugi klik wyłącza.';
    b.onclick = () => { if (wl.has(nazwa)) wl.delete(nazwa); else wl.add(nazwa); b.setAttribute('aria-pressed', wl.has(nazwa) ? 'true' : 'false'); naZmiane(wl); };
    box.appendChild(b);
  }
  return wl;
}
export const pasujeDoSzukania = (r, q) => !q || (r.imie + ' ' + (r.pelna || '') + ' ' + (r.opis || '') + ' ' + (r.galezie || []).map((g) => g.imie).join(' ')).toLowerCase().includes(q.toLowerCase());

// ---------------------------------------------------------------------------------------------------------- puls
// Wszystkie projekty razem, dzień po dniu od maja (jak okno Puls w twarzy). Najechanie na dzień zapala projekty,
// które tego dnia miały commity; najechanie na projekt na powierzchni rysuje jego dni bursztynem.
export function utworzPuls(box, dane, { naDzien } = {}) {
  const od = Date.UTC(2026, 4, 1) / 1000, ile = Math.max(1, Math.floor((dane.teraz - od) / DZIEN) + 1);
  const suma = new Array(ile).fill(0);
  const dzienIdx = (d) => Math.floor((Date.parse(d + 'T00:00:00Z') / 1000 - od) / DZIEN);
  for (const p of dane.projekty) for (const [d, n] of Object.entries(p.dni || {})) { const i = dzienIdx(d); if (i >= 0 && i < ile) suma[i] += n; }
  const mx = Math.max(1, ...suma);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${ile} 100`); svg.setAttribute('preserveAspectRatio', 'none');
  svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  const sk = (v) => 100 - Math.sqrt(v / mx) * 96;
  let dP = '';
  suma.forEach((v, i) => { if (v) dP += `M${i + 0.5} 100V${sk(v).toFixed(2)}`; });
  svg.innerHTML = `<path d="${dP}" stroke="var(--g1)" stroke-width="0.72" fill="none"></path><path class="pr" d="" stroke="var(--hand)" stroke-width="0.72" fill="none"></path><rect class="kur" x="0" y="0" width="1" height="100" fill="var(--hand)" opacity="0"></rect>`;
  box.appendChild(svg);
  const pr = svg.querySelector('.pr'), kur = svg.querySelector('.kur');
  svg.addEventListener('pointermove', (ev) => {
    const b = svg.getBoundingClientRect();
    const i = Math.floor((ev.clientX - b.left) / b.width * ile);
    if (i < 0 || i >= ile) return;
    kur.setAttribute('x', i); kur.setAttribute('opacity', '0.25');
    const d = new Date((od + i * DZIEN) * 1000).toISOString().slice(0, 10);
    const ids = dane.projekty.filter((p) => p.dni && p.dni[d]).map((p) => p.id);
    naDzien && naDzien(d, ids, suma[i]);
  });
  svg.addEventListener('pointerleave', () => { kur.setAttribute('opacity', '0'); naDzien && naDzien(null, null, 0); });
  return {
    pokazProjekt(p) {
      if (!p) { pr.setAttribute('d', ''); return; }
      let d = '';
      for (const [dz, n] of Object.entries(p.dni || {})) { const i = dzienIdx(dz); if (i >= 0 && i < ile) d += `M${i + 0.5} 100V${sk(n).toFixed(2)}`; }
      pr.setAttribute('d', d);
    },
    od, ile,
  };
}
