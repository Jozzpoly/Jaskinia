// Jaskinia — Warsztat v7: połączenie Przeglądu ze Ścianą, dokowanej Sceny Światów (A/B + suwaki),
// Inspektora Prawdy o 577 gałęziach oraz Pól autonomii — w ostrym DOM/SVG bez kolizji <canvas>.
import { squarify } from '../start/uklad.mjs';
import { utworzGospodarzaOkna } from '../gospodarz-okna.mjs';

const BIBLIOTEKA_URL = 'https://jozzpoly.github.io/Jozz-Cave-Workbench/dane/library.json';
const $ = (id) => document.getElementById(id);
const el = (tag, cechy = {}, ...dzieci) => {
  const n = document.createElement(tag);
  for (const [k, w] of Object.entries(cechy)) {
    if (w === null || w === undefined || w === false) continue;
    if (k === 'klasa') n.className = w;
    else if (k === 'tekst') n.textContent = w;
    else if (k === 'klik') n.addEventListener('click', w);
    else if (k === 'styl') n.style.cssText = w;
    else n.setAttribute(k, w === true ? '' : String(w));
  }
  for (const d of dzieci.flat()) if (d !== null && d !== undefined && d !== false) n.append(d);
  return n;
};

const fmtLiczba = (n) => Number(n || 0).toLocaleString('pl-PL');
const kiedyRel = (tsMs, teraz = Date.now()) => {
  if (!Number.isFinite(tsMs) || tsMs <= 0) return 'brak daty';
  const min = Math.max(0, Math.round((teraz - tsMs) / 60000));
  if (min < 2) return 'przed chwilą';
  if (min < 60) return `${min} min temu`;
  const h = Math.round(min / 60);
  if (h < 36) return `${h} godz. temu`;
  const d = Math.round(min / 1440);
  return d < 65 ? `${d} dni temu` : `${Math.round(d / 30)} mies. temu`;
};

function barwaZycia(tsMs, teraz = Date.now()) {
  const dni = Number.isFinite(tsMs) ? Math.max(0, (teraz - tsMs) / 86400000) : 365;
  if (dni <= 2) return { pas: '#7ef7a4', poswiata: 'rgba(126, 247, 164, 0.14)' };
  if (dni <= 14) return { pas: '#38d67a', poswiata: 'rgba(56, 214, 122, 0.12)' };
  if (dni <= 45) return { pas: '#1fa37c', poswiata: 'rgba(31, 163, 124, 0.11)' };
  if (dni <= 120) return { pas: '#2b78a6', poswiata: 'rgba(43, 120, 166, 0.11)' };
  return { pas: '#3b5284', poswiata: 'rgba(59, 82, 132, 0.09)' };
}

function toast(tekst) {
  const t = $('toast');
  t.textContent = tekst;
  t.hidden = false;
  clearTimeout(toast.zegar);
  toast.zegar = setTimeout(() => { t.hidden = true; }, 3600);
}

// --- STAN WARSZTATU ---
const stan = {
  dom: 'jaskinia',          // 'jaskinia' | 'studio'
  tryb: 'archipelag',       // 'archipelag' | 'granie' | 'prawda' | 'pola'
  itab: 'karta',            // 'karta' | 'kataster' | 'galezie'
  lod: 'standard',          // 'kompakt' | 'standard' | 'galezie'
  t: 1,                     // 0 = stały (Ściana), 1 = ciekły (zwarty Przegląd)
  szukaj: '',
  wybranyId: null,
  otwartySwiat: null,
  otwartyB: null,
  scenaMaks: false,
  pokazPuls: true,
  pokazInspektor: true,
  projekty: [],
  rodziny: [],
  estate: null,
  estateDays: {},
  opisMiejsca: null,
  rzeczyMiejsca: [],
  polaRodzin: JSON.parse(localStorage.getItem('jaskinia:v7:pola') || '{}'),
  przesunieciaStale: JSON.parse(localStorage.getItem('jaskinia:v7:stale') || '{}'),
};

const DOMYSLNE_POLA = {
  zywe: { tryb: 'wspolnie', etykieta: 'Wspólnie', uwaga: 'skrót' },
  maszyny: { tryb: 'ja', etykieta: 'Ster Jozza', uwaga: 'znak' },
  materia: { tryb: 'wspolnie', etykieta: 'Wspólnie', uwaga: 'skrót' },
  cialo: { tryb: 'propozycje', etykieta: 'Propozycje', uwaga: 'cisza' },
  medium: { tryb: 'autonomia', etykieta: 'Autonomia agentów', uwaga: 'skrót' },
  razem: { tryb: 'propozycje', etykieta: 'Propozycje', uwaga: 'cisza' },
  feniks: { tryb: 'ja', etykieta: 'Czeka na Jaskinię', uwaga: 'cisza' },
  nowe: { tryb: 'autonomia', etykieta: 'Autonomia agentów', uwaga: 'znak' },
  poczatki: { tryb: 'cisza', etykieta: 'Archiwum', uwaga: 'cisza' },
};
const poleRodziny = (id) => stan.polaRodzin[id] || DOMYSLNE_POLA[id] || { tryb: 'propozycje', etykieta: 'Propozycje', uwaga: 'cisza' };

// --- SCALENIE DANYCH MIEJSCA + PEŁNEGO LIBRARY.JSON STAREJ JASKINI ---
function analizujDryfMaina(branches = [], defaultBranch = 'main') {
  if (!branches.length) return { wTyleDni: 0, maxAhead: 0, najzywsza: null };
  const mainB = branches.find((b) => b.n === defaultBranch) || branches[0];
  const mainTs = (mainB?.ts || 0) * 1000;
  let najzywsza = null;
  let maxAhead = 0;
  for (const b of branches) {
    if (b.n === defaultBranch) continue;
    const ahead = Number(b.a || 0);
    if (ahead > maxAhead) maxAhead = ahead;
    if (!najzywsza || (b.ts || 0) > (najzywsza.ts || 0)) najzywsza = b;
  }
  const najTs = (najzywsza?.ts || 0) * 1000;
  const wTyleDni = mainTs && najTs > mainTs ? Math.round((najTs - mainTs) / 86400000) : 0;
  return { wTyleDni, maxAhead, najzywsza, mainTs };
}

function zbudujModel({ spis, opis, lib }) {
  stan.opisMiejsca = opis;
  const rzeczy = Array.isArray(spis?.rzeczy) ? spis.rzeczy : [];
  stan.rzeczyMiejsca = rzeczy;

  const libPoNazwie = new Map();
  if (lib && Array.isArray(lib.repos)) {
    for (const r of lib.repos) libPoNazwie.set(String(r.name).toLowerCase(), r);
  }

  const rodzinyMapa = new Map();
  if (lib && Array.isArray(lib.families)) {
    for (const f of lib.families) rodzinyMapa.set(f.id, { id: f.id, nazwa: f.name, pytanie: f.question || '' });
  }
  for (const r of rzeczy) {
    if (r.rodzaj?.startsWith('rodzina/')) {
      const znak = r.cechy?.znak || r.id;
      if (!rodzinyMapa.has(znak)) rodzinyMapa.set(znak, { id: znak, nazwa: r.cechy?.nazwa || 'Rodzina', pytanie: r.cechy?.pytanie || '' });
    }
  }

  // Goście mówiący umową okna (gosc/1) oraz relacje swiat-projektu (kod/1)
  const goscie = rzeczy.filter((r) => r.rodzaj?.startsWith('gosc/') && !r.odlozone);
  const relacje = rzeczy.filter((r) => r.rodzaj?.startsWith('relacja/') && !r.odlozone && r.cechy?.jaka === 'swiat-projektu');
  const slowaWgId = new Map();
  for (const r of rzeczy) {
    if (r.rodzaj?.startsWith('slowo/') && Array.isArray(r.cechy?.dotyczy)) {
      for (const d of r.cechy.dotyczy) {
        if (!slowaWgId.has(d)) slowaWgId.set(d, []);
        slowaWgId.get(d).push(r);
      }
    }
  }

  const widzialne = new Set();
  const projekty = [];

  const dodajProjekt = (rzeczMiejsca, rLib) => {
    const c = rzeczMiejsca?.cechy || {};
    const klucz = String(c.nazwa || rLib?.name || rzeczMiejsca?.id || '').toLowerCase();
    if (!klucz || widzialne.has(klucz)) return;
    widzialne.add(klucz);

    const rodzinaZnak = rLib?.family || (() => {
      const rRodz = rzeczy.find((x) => x.id === c.rodzina);
      return rRodz?.cechy?.znak || c.rodzina || 'nowe';
    })();
    if (!rodzinyMapa.has(rodzinaZnak)) rodzinyMapa.set(rodzinaZnak, { id: rodzinaZnak, nazwa: 'Bez rodziny', pytanie: '' });

    const strona = c.strona || rLib?.pages || c.zagraj || null;
    // Sprawdź czy w Miejscu jest dedykowany gość mówiący umową okna (np. JV okno albo ReflexBrain kod/1)
    const relKod = rzeczMiejsca ? relacje.find((rel) => rel.cechy?.dokad === rzeczMiejsca.id) : null;
    const goscKod = relKod ? goscie.find((g) => g.id === relKod.cechy?.skad && g.cechy?.kod) : null;
    const goscUrl = strona ? goscie.find((g) => typeof g.cechy?.adres === 'string' && g.cechy.adres.startsWith(strona)) : null;

    const galezie = Array.isArray(rLib?.branches) && rLib.branches.length
      ? rLib.branches
      : rzeczy.filter((x) => x.rodzaj?.startsWith('galaz/') && x.cechy?.repo === rzeczMiejsca?.id).map((x) => ({
        n: x.cechy.nazwa, sha: x.cechy.commit, ts: x.cechy.kiedy ? Math.floor(Date.parse(x.cechy.kiedy) / 1000) : 0, s: x.cechy.temat || '', a: 0, b: 0,
      }));

    const dryf = analizujDryfMaina(galezie, rLib?.default || 'main');
    const ustalenia = Array.isArray(rLib?.findings) ? rLib.findings : [];
    const ostatniMs = rLib?.last_ts ? rLib.last_ts * 1000 : Date.parse(c.ostatni_push || c.zycie || '') || 0;

    projekty.push({
      id: rzeczMiejsca?.id || 'lib:' + klucz,
      klucz,
      nazwaRepo: rLib?.name || c.nazwa || klucz,
      tytul: rLib?.short || c.ladna_nazwa || rzeczMiejsca?.tytul || c.nazwa || klucz,
      opis: rLib?.identity || c.tozsamosc || rLib?.desc || c.opis || '',
      rodzina: rodzinaZnak,
      strona,
      adresGry: goscKod ? '/gosc/' + goscKod.cechy.kod : (goscUrl?.cechy?.adres || strona),
      gosc: goscKod || goscUrl || null,
      kodowy: !!goscKod,
      zrodlo: rLib?.url || c.adres || null,
      ostatniMs,
      zycieTekst: rLib?.life || c.zycie || '',
      commity: Number(rLib?.commits ?? c.commity ?? 0),
      prs: rLib?.prs || { total: 0, open: 0, merged: 0 },
      galezie,
      ileGalezi: galezie.length || Number(c.galezie || 0),
      days: rLib?.days || {},
      ustalenia,
      stateNotatka: rLib?.state || null,
      dryf,
      maAlarmPrawdy: dryf.wTyleDni >= 7 || dryf.maxAhead >= 10 || ustalenia.some((u) => u.sev === 'high' || u.sev === 'mid'),
      slowa: rzeczMiejsca ? (slowaWgId.get(rzeczMiejsca.id) || []) : [],
      stos: rLib?.stack || c.stos || [],
    });
  };

  for (const r of rzeczy) {
    if (r.rodzaj?.startsWith('repo/') || r.rodzaj?.startsWith('projekt/')) {
      const k = String(r.cechy?.nazwa || r.tytul || '').toLowerCase();
      dodajProjekt(r, libPoNazwie.get(k));
    }
  }
  if (lib && Array.isArray(lib.repos)) {
    for (const rLib of lib.repos) if (rLib.private === false) dodajProjekt(null, rLib);
  }

  // Natywne goście kod/1 będące światami (pomijamy wewnętrzne narzędzia zasiewu Lista rzeczy / Słowa)
  const NARZEDZIA_ZASIEWU = new Set(['Lista rzeczy', 'Słowa']);
  for (const g of goscie) {
    const nazwaG = g.tytul || g.cechy?.nazwa || '';
    if (NARZEDZIA_ZASIEWU.has(nazwaG)) continue;
    if (g.cechy?.kod && !projekty.some((p) => p.gosc?.id === g.id)) {
      projekty.push({
        id: g.id,
        klucz: 'gosc:' + g.id,
        nazwaRepo: g.cechy?.nazwa || g.id,
        tytul: g.tytul || g.cechy?.nazwa || 'Świat natywny kod/1',
        opis: g.cechy?.opis || 'Natywny świat żyjący bezpośrednio w Miejscu Jaskini (kod/1, umowa okna).',
        rodzina: 'zywe',
        strona: '/gosc/' + g.cechy.kod,
        adresGry: '/gosc/' + g.cechy.kod,
        gosc: g,
        kodowy: true,
        zrodlo: null,
        ostatniMs: Date.parse(g.zmieniono || '') || Date.now(),
        zycieTekst: 'żywe (kod/1)',
        commity: 50,
        prs: { total: 0, open: 0, merged: 0 },
        galezie: [],
        ileGalezi: 1,
        days: {},
        ustalenia: [],
        stateNotatka: null,
        dryf: { wTyleDni: 0, maxAhead: 0, najzywsza: null },
        maAlarmPrawdy: false,
        slowa: slowaWgId.get(g.id) || [],
        stos: ['kod/1', 'siedlisko/1'],
      });
    }
  }

  stan.projekty = projekty;
  stan.rodziny = [...rodzinyMapa.values()].filter((f) => projekty.some((p) => p.rodzina === f.id));
  stan.estate = lib?.estate || null;
  stan.estateDays = lib?.estate_days || {};

  if (!stan.wybranyId && projekty.length) {
    const startowy = projekty.find((p) => p.nazwaRepo.includes('JV-Box3D-Web-experiment')) || projekty[0];
    stan.wybranyId = startowy.id;
  }
}

// --- HIERARCHICZNY SILNIK UKŁADU: RODZINY -> PROJEKTY (ZERO KOLIZJI DLA KAŻDEGO t ∈ [0, 1]) ---
function filtrujProjekty() {
  const q = stan.szukaj.trim().toLowerCase();
  return stan.projekty.filter((p) => {
    if (stan.dom === 'studio') {
      const narzedziowy = /editor|anvil|voxel|studio|workbench|medium|rig|frame|splat|jaskinia/i.test(p.nazwaRepo + ' ' + p.tytul + ' ' + p.opis);
      if (!narzedziowy) return false;
    }
    if (!q) return true;
    const tekst = `${p.tytul} ${p.nazwaRepo} ${p.opis} ${p.rodzina} ${p.galezie.map((g) => g.n + ' ' + (g.s || '')).join(' ')} ${p.ustalenia.map((u) => u.title).join(' ')}`.toLowerCase();
    return tekst.includes(q);
  });
}

function wagaProjektu(p) {
  return Math.sqrt(Math.max(4, p.commity)) + (p.adresGry ? 4 : 1) + (Date.now() - p.ostatniMs < 14 * 86400000 ? 6 : 0);
}

// Stałe drzewo podziału przestrzeni: oś cięcia w każdym węźle jest stała, a proporcja płynnie przechodzi
// między równym udziałem kart (t=0, Ściana) a udziałem ważonym aktywnością/commitami (t=1, ciekły Przegląd).
// Gwarantuje to matematyczne ZERO kolizji i brak przeskoków dla każdego t w [0, 1].
function zbudujDrzewoPodzialu(elementy, wRef, hRef) {
  if (!elementy.length) return null;
  if (elementy.length === 1) return { lisc: true, el: elementy[0] };
  const pion = wRef >= hRef * 1.05;
  const sumaWag = elementy.reduce((a, e) => a + e.waga, 0);
  let pol = 1, acc = 0, najlepsza = Infinity;
  for (let j = 1; j < elementy.length; j++) {
    acc += elementy[j - 1].waga;
    const d = Math.abs(acc - sumaWag / 2);
    if (d < najlepsza) { najlepsza = d; pol = j; }
  }
  const A = elementy.slice(0, pol), B = elementy.slice(pol);
  const fCiekle = sumaWag > 0 ? A.reduce((a, e) => a + e.waga, 0) / sumaWag : 0.5;
  const fStale = A.length / elementy.length;
  return {
    lisc: false, pion, fStale, fCiekle,
    lewe: zbudujDrzewoPodzialu(A, pion ? wRef * fCiekle : wRef, pion ? hRef : hRef * fCiekle),
    prawe: zbudujDrzewoPodzialu(B, pion ? wRef * (1 - fCiekle) : wRef, pion ? hRef : hRef * (1 - fCiekle)),
  };
}
function rozwinDrzewo(wezel, x, y, w, h, kMorf, odstep, wynik = []) {
  if (!wezel) return wynik;
  if (wezel.lisc) {
    const o = Math.min(odstep, w * 0.16, h * 0.16);
    wynik.push([wezel.el.i, { x: x + o / 2, y: y + o / 2, w: Math.max(8, w - o), h: Math.max(8, h - o) }]);
    return wynik;
  }
  const fa = Math.max(0.14, Math.min(0.86, wezel.fStale + (wezel.fCiekle - wezel.fStale) * kMorf));
  if (wezel.pion) {
    rozwinDrzewo(wezel.lewe, x, y, w * fa, h, kMorf, odstep, wynik);
    rozwinDrzewo(wezel.prawe, x + w * fa, y, w * (1 - fa), h, kMorf, odstep, wynik);
  } else {
    rozwinDrzewo(wezel.lewe, x, y, w, h * fa, kMorf, odstep, wynik);
    rozwinDrzewo(wezel.prawe, x, y + h * fa, w, h * (1 - fa), kMorf, odstep, wynik);
  }
  return wynik;
}
function policzGeometrie(projekty, W, H, tMorf) {
  const aktywneRodziny = stan.rodziny
    .map((f) => ({ ...f, lista: projekty.filter((pr) => pr.rodzina === f.id).sort((a, b) => wagaProjektu(b) - wagaProjektu(a)) }))
    .filter((f) => f.lista.length > 0);
  if (!aktywneRodziny.length) return { wyspy: [], karty: [], wysSceny: H };
  const k = tMorf <= 0 ? 0 : tMorf >= 1 ? 1 : tMorf * tMorf * (3 - 2 * tMorf);
  const wysStala = Math.max(H, Math.round(H * 1.42));
  const wysRobocza = Math.round(wysStala + (H - wysStala) * k);
  const odstepWysp = 14 - 8 * k, odstepKart = 9 - 4.5 * k;
  const elRodzin = aktywneRodziny.map((f, i) => ({ i, waga: f.lista.reduce((a, pr) => a + wagaProjektu(pr), 0) })).sort((a, b) => b.waga - a.waga);
  const drzewoRodzin = zbudujDrzewoPodzialu(elRodzin, Math.max(240, W - 8), Math.max(180, H - 8));
  const wyspy = [], karty = [];
  for (const [idx, rf] of rozwinDrzewo(drzewoRodzin, 4, 4, Math.max(240, W - 8), Math.max(180, wysRobocza - 8), k, odstepWysp)) {
    const f = aktywneRodziny[idx];
    wyspy.push({ rodzina: f, ...rf });
    const cialo = { x: rf.x + 4, y: rf.y + 23, w: Math.max(32, rf.w - 8), h: Math.max(22, rf.h - 27) };
    const elProj = f.lista.map((pr, pi) => ({ i: pi, waga: wagaProjektu(pr) }));
    const drzewoProj = zbudujDrzewoPodzialu(elProj, cialo.w, cialo.h);
    for (const [pi, pr] of rozwinDrzewo(drzewoProj, cialo.x, cialo.y, cialo.w, cialo.h, k, odstepKart)) {
      karty.push({ projekt: f.lista[pi], ...pr });
    }
  }
  return { wyspy, karty, wysSceny: wysRobocza };
}

// --- WYKRESY SPARKLINE SVG ---
function zbudujSparkline(daysObj, kolor) {
  const wpisy = Object.entries(daysObj || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-20);
  if (wpisy.length < 2) return null;
  const max = Math.max(1, ...wpisy.map((w) => Number(w[1]) || 0));
  const pkt = wpisy.map((w, i) => {
    const x = ((i / (wpisy.length - 1)) * 52 + 1).toFixed(1);
    const y = (13 - ((Number(w[1]) || 0) / max) * 11).toFixed(1);
    return `${x},${y}`;
  }).join(' ');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 54 14');
  svg.setAttribute('class', 'dz-spark');
  const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  poly.setAttribute('fill', 'none');
  poly.setAttribute('stroke', kolor);
  poly.setAttribute('stroke-width', '1.4');
  poly.setAttribute('points', pkt);
  svg.append(poly);
  return svg;
}

// --- RYSOWANIE ARCHIPELAGU (MAPA + ŚCIANA) ---
function rysujArchipelag() {
  const kontener = $('mapa-kontener');
  const scena = $('mapa-scena');
  if (!kontener || !scena || stan.tryb !== 'archipelag') return;

  const rect = kontener.getBoundingClientRect();
  const W = Math.max(300, Math.floor(rect.width));
  const H = Math.max(220, Math.floor(rect.height));
  const widoczne = filtrujProjekty();
  const { wyspy, karty, wysSceny } = policzGeometrie(widoczne, W, H, stan.t);

  scena.style.height = wysSceny + 'px';
  scena.replaceChildren();

  for (const w of wyspy) {
    const pole = poleRodziny(w.rodzina.id);
    const komRodz = w.rodzina.lista.reduce((s, p) => s + p.commity, 0);
    const naglowek = el('div', { klasa: 'wyspa-naglowek' },
      el('span', { klasa: 'wyspa-nazwa', tekst: w.rodzina.nazwa, title: w.rodzina.pytanie || w.rodzina.nazwa }),
      w.w > 190 ? el('span', { klasa: 'wyspa-meta' },
        el('span', { tekst: `${w.rodzina.lista.length} · ${fmtLiczba(komRodz)} kom.` }),
        w.w > 280 ? el('span', {
          klasa: 'odznaka-pola',
          'data-pole': pole.tryb,
          tekst: pole.etykieta,
          title: 'Pole autonomii tej rodziny — kliknij, aby przełączyć sterowanie',
          klik: (e) => { e.stopPropagation(); przelaczTryb('pola'); },
        }) : null
      ) : null
    );
    const divWyspy = el('div', {
      klasa: 'wyspa-rodziny',
      styl: `left:${w.x.toFixed(1)}px;top:${w.y.toFixed(1)}px;width:${w.w.toFixed(1)}px;height:${w.h.toFixed(1)}px;`,
    }, naglowek);
    scena.append(divWyspy);
  }

  const teraz = Date.now();
  for (const k of karty) {
    const p = k.projekt;
    const b = barwaZycia(p.ostatniMs, teraz);
    const bardzoMala = k.w < 120 || k.h < 56 || stan.lod === 'kompakt';
    const srednia = !bardzoMala && (k.w < 185 || k.h < 95);
    const duza = !bardzoMala && !srednia;

    const rozTytulu = k.w > 290 && k.h > 150 ? '15.5px' : k.w > 200 ? '13.5px' : '11.5px';
    const linieOpisu = k.h > 185 ? 4 : k.h > 135 ? 3 : 2;

    let tekstOstrz = null;
    if (k.w >= 195) {
      if (p.dryf.wTyleDni >= 7) tekstOstrz = `⚠ main -${p.dryf.wTyleDni}d`;
      else if (p.dryf.maxAhead >= 8) tekstOstrz = `⚠ +${p.dryf.maxAhead} poza main`;
      else if (p.ustalenia.some((u) => u.sev === 'high' || u.sev === 'mid')) tekstOstrz = `⚠ ${p.ustalenia.length} ust.`;
    } else if (p.maAlarmPrawdy && k.w >= 95) {
      tekstOstrz = '⚠';
    }

    const gora = el('div', { klasa: 'dz-gora' },
      el('span', { klasa: 'dz-tytul', tekst: p.tytul }),
      el('span', { klasa: 'dz-odznaki' },
        !bardzoMala && tekstOstrz ? el('span', { klasa: 'dz-ostrz', tekst: tekstOstrz, title: 'Gałąź wyprzedza main albo wykryto ustalenie o stanie repozytorium' }) : null,
        bardzoMala && p.adresGry ? el('button', {
          type: 'button',
          klasa: 'dz-zagraj',
          tekst: '▶',
          title: `Uruchom ${p.tytul}`,
          klik: (e) => { e.stopPropagation(); uruchomSwiat(p); },
        }) : null
      )
    );

    const opisEl = duza && p.opis && stan.lod !== 'galezie'
      ? el('p', { klasa: 'dz-opis', tekst: p.opis })
      : null;

    const galezieEl = (!bardzoMala && stan.lod === 'galezie' && p.galezie.length)
      ? el('div', { klasa: 'dz-galezie-mini' },
        [...p.galezie].sort((x, y) => (y.ts || 0) - (x.ts || 0)).slice(0, k.h > 140 ? 5 : 3).map((g) =>
          el('span', { klasa: 'dz-gal-chip', tekst: `${g.n.split('/').pop()}${g.a ? ` +${g.a}` : ''}`, title: `${g.n} — ${g.s || ''}` })
        )
      )
      : null;

    const dol = !bardzoMala ? el('div', { klasa: 'dz-dol' },
      el('span', {
        klasa: 'dz-liczby',
        tekst: k.w > 220
          ? `${kiedyRel(p.ostatniMs, teraz)} · ${fmtLiczba(p.commity)} kom · ${p.ileGalezi} gał`
          : `${fmtLiczba(p.commity)} kom · ${p.ileGalezi}g`,
      }),
      duza && k.w > 250 ? zbudujSparkline(p.days, b.pas) : null,
      p.adresGry ? el('button', {
        type: 'button',
        klasa: 'dz-zagraj',
        tekst: k.w > 165 ? '▶ Zagraj' : '▶',
        klik: (e) => { e.stopPropagation(); uruchomSwiat(p); },
      }) : null
    ) : null;

    const karta = el('article', {
      klasa: 'dzialka' + (bardzoMala ? ' mala' : '') + (stan.wybranyId === p.id ? ' wybrana' : ''),
      styl: `left:${k.x.toFixed(1)}px;top:${k.y.toFixed(1)}px;width:${k.w.toFixed(1)}px;height:${k.h.toFixed(1)}px;--pas-zycia:${b.pas};--poswiata:${b.poswiata};--roz-tytulu:${rozTytulu};--linie-opisu:${linieOpisu};`,
      klik: () => wybierzProjekt(p.id),
    }, gora, opisEl, galezieEl, dol);

    karta.addEventListener('dblclick', () => { if (p.adresGry) uruchomSwiat(p); });
    scena.append(karta);
  }
}

// --- PULS ARCHIPELAGU (DOLNY WYKRES DZIENNY) ---
function rysujPuls() {
  const wykres = $('puls-wykres');
  const pasek = $('puls-pasek');
  pasek.hidden = !stan.pokazPuls;
  if (!stan.pokazPuls) return;

  const dni = Object.entries(stan.estateDays || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-120);
  if (!dni.length) return;
  const max = Math.max(1, ...dni.map((d) => Number(d[1]) || 0));
  const sumaKom = stan.projekty.reduce((s, p) => s + p.commity, 0);
  const sumaGal = stan.projekty.reduce((s, p) => s + p.ileGalezi, 0);
  $('puls-opis').textContent = `${fmtLiczba(sumaKom)} commitów · ${fmtLiczba(sumaGal)} gałęzi w ${stan.projekty.length} projektach`;

  wykres.replaceChildren(...dni.map(([data, ile]) => {
    const wys = Math.max(2, Math.round((Math.sqrt(ile) / Math.sqrt(max)) * 28));
    const swieze = Date.now() - Date.parse(data) < 14 * 86400000;
    return el('div', {
      klasa: 'puls-slupek',
      styl: `height:${wys}px;background:${swieze ? 'var(--zywe-4)' : 'var(--zywe-2)'};`,
      title: `${data}: ${ile} commitów`,
    });
  }));
}

// --- INSPEKTOR PRAWDY, KATASTER I GAŁĘZIE ---
function generujRozkazZniwiarza(p) {
  return `Misja Żniwiarza dla repozytorium ${p.nazwaRepo} (${p.zrodlo || p.tytul}):
1. Zrób najpierw pełny tag archiwalny wszystkich obecnych referencji (backup 100% odwracalności).
2. Przekop kod wszystkich ${p.ileGalezi} gałęzi po realnych zmianach (nie ufaj README na main${p.dryf.wTyleDni ? ` — gałąź ${p.dryf.najzywsza?.n} jest o ${p.dryf.wTyleDni} dni świeższa niż main` : ''}).
3. Wyciągnij najdalsze działające wersje jako nazwane wersje milowe do Jaskini i zapisz prawdziwy stan na main.
4. Skonsumuj i usuń martwe gałęzie tak, aby z ${p.ileGalezi} zostało <= 5 aktywnych linii. Nie wracaj bez dowodu z git branch -r.`;
}

function rysujInspektor() {
  const panel = $('inspektor');
  const szczelina = $('szczelina-inspektor');
  panel.hidden = !stan.pokazInspektor;
  szczelina.hidden = !stan.pokazInspektor;
  if (!stan.pokazInspektor) return;

  const p = stan.projekty.find((x) => x.id === stan.wybranyId) || stan.projekty[0];
  const widoczne = filtrujProjekty();
  $('ile-kataster').textContent = String(widoczne.length);
  $('ile-galezi-proj').textContent = String(p ? p.ileGalezi : 0);

  const kontener = $('inspektor-tresc');
  kontener.replaceChildren();
  if (!p) return;

  if (stan.itab === 'kataster') {
    const posortowane = [...widoczne].sort((a, b) => b.ostatniMs - a.ostatniMs);
    kontener.append(
      el('div', { klasa: 'sekcja-insp' },
        el('h3', {}, el('span', { tekst: `Kataster archipelagu (${posortowane.length})` })),
        ...posortowane.map((x) => el('div', {
          klasa: 'kataster-wiersz' + (x.id === p.id ? ' aktywny' : ''),
          klik: () => { stan.wybranyId = x.id; stan.itab = 'karta'; aktualizujTabyInspektora(); rysujInspektor(); rysujArchipelag(); },
        },
          el('div', {},
            el('strong', { tekst: x.tytul }),
            el('div', { klasa: 'galaz-temat', tekst: `${kiedyRel(x.ostatniMs)} · ${fmtLiczba(x.commity)} kom · ${x.ileGalezi} gał` })
          ),
          x.adresGry ? el('button', {
            type: 'button',
            klasa: 'dz-zagraj',
            tekst: '▶',
            klik: (e) => { e.stopPropagation(); uruchomSwiat(x); },
          }) : null
        ))
      )
    );
    return;
  }

  if (stan.itab === 'galezie') {
    const gal = [...p.galezie].sort((a, b) => (b.ts || 0) - (a.ts || 0));
    kontener.append(
      el('div', { klasa: 'insp-naglowek' },
        el('h2', { tekst: `${p.tytul} — ${p.ileGalezi} gałęzi` }),
        el('button', {
          type: 'button',
          klasa: 'btn-akcja',
          tekst: '⎘ Skopiuj rozkaz konsumpcji gałęzi (<= 5)',
          klik: () => { navigator.clipboard?.writeText(generujRozkazZniwiarza(p)); toast('Skopiowano kontrakt Żniwiarza gałęzi do schowka.'); },
        })
      ),
      el('div', { klasa: 'sekcja-insp' },
        ...gal.slice(0, 60).map((g) => el('div', { klasa: 'galaz-wiersz' },
          el('div', { klasa: 'galaz-gora' },
            el('span', { tekst: g.n }),
            el('span', {},
              g.a ? el('span', { klasa: 'ahead-badge', tekst: `+${g.a} ` }) : null,
              g.b ? el('span', { klasa: 'behind-badge', tekst: `-${g.b} ` }) : null,
              el('span', { tekst: g.ts ? kiedyRel(g.ts * 1000) : '' })
            )
          ),
          g.s ? el('div', { klasa: 'galaz-temat', tekst: g.s, title: g.s }) : null
        ))
      )
    );
    return;
  }

  // Domyślnie: KARTA PRAWDY
  const rodz = stan.rodziny.find((f) => f.id === p.rodzina);
  const pole = poleRodziny(p.rodzina);
  kontener.append(
    el('div', { klasa: 'insp-naglowek' },
      el('h2', { tekst: p.tytul }),
      el('div', { klasa: 'insp-meta' },
        el('span', { klasa: 'pigulka', tekst: rodz ? rodz.nazwa : 'Bez rodziny' }),
        el('span', { klasa: 'pigulka', tekst: kiedyRel(p.ostatniMs) }),
        el('span', { klasa: 'pigulka', tekst: `${fmtLiczba(p.commity)} kom.` }),
        el('span', { klasa: 'pigulka', tekst: `${p.ileGalezi} gałęzi` }),
        p.prs?.total ? el('span', { klasa: 'pigulka', tekst: `${p.prs.total} PR (${p.prs.open || 0} otw.)` }) : null
      )
    ),
    el('div', { klasa: 'insp-akcje' },
      p.adresGry ? el('button', { type: 'button', klasa: 'btn-akcja glowny', tekst: '▶ Zagraj w dokowanym oknie', klik: () => uruchomSwiat(p) }) : null,
      p.zrodlo ? el('a', { klasa: 'btn-akcja', href: p.zrodlo, target: '_blank', rel: 'noopener', tekst: '↗ GitHub' }) : null,
      p.ileGalezi > 5 ? el('button', {
        type: 'button',
        klasa: 'btn-akcja',
        tekst: `✂ Żniwiarz (${p.ileGalezi} → ≤5)`,
        klik: () => { navigator.clipboard?.writeText(generujRozkazZniwiarza(p)); toast('Skopiowano twardy rozkaz konsumpcji gałęzi.'); },
      }) : null
    ),
    el('div', { klasa: 'sekcja-insp' },
      el('h3', {}, el('span', { tekst: 'Tożsamość świata' }), el('span', { tekst: p.nazwaRepo })),
      el('p', { tekst: p.opis || 'Brak spisanego zdania tożsamości.' })
    )
  );

  if (p.dryf.wTyleDni >= 3 || p.dryf.maxAhead > 0 || p.ustalenia.length) {
    kontener.append(
      el('div', { klasa: 'sekcja-insp alarm' },
        el('h3', {}, el('span', { tekst: 'Prawda o repozytorium vs main' }), el('span', { tekst: `${p.ustalenia.length} ustaleń` })),
        p.dryf.najzywsza && (p.dryf.wTyleDni > 0 || p.dryf.maxAhead > 0)
          ? el('p', { tekst: `Gałąź '${p.dryf.najzywsza.n}' jest świeższa od main (${p.dryf.wTyleDni} dni różnicy, max +${p.dryf.maxAhead} commitów poza main). Najnowszy ślad: '${p.dryf.najzywsza.s || ''}'.` })
          : null,
        ...p.ustalenia.map((u) => el('div', { klasa: 'ustalenie-wiersz' },
          el('strong', { tekst: u.title }),
          u.detail ? el('div', { klasa: 'galaz-temat', styl: 'white-space:normal;margin-top:3px;', tekst: u.detail }) : null
        ))
      )
    );
  }

  if (p.galezie.length) {
    const topGal = [...p.galezie].sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 5);
    kontener.append(
      el('div', { klasa: 'sekcja-insp' },
        el('h3', {},
          el('span', { tekst: 'Najświeższe gałęzie' }),
          el('button', {
            type: 'button',
            styl: 'border:0;background:none;color:var(--akcent);cursor:pointer;font-size:10.5px;',
            tekst: `Wszystkie (${p.ileGalezi}) →`,
            klik: () => { stan.itab = 'galezie'; aktualizujTabyInspektora(); rysujInspektor(); },
          })
        ),
        ...topGal.map((g) => el('div', { klasa: 'galaz-wiersz' },
          el('div', { klasa: 'galaz-gora' },
            el('span', { tekst: g.n.length > 30 ? '…' + g.n.slice(-29) : g.n, title: g.n }),
            el('span', { klasa: 'ahead-badge', tekst: g.a ? `+${g.a}` : 'main' })
          ),
          g.s ? el('div', { klasa: 'galaz-temat', tekst: g.s }) : null
        ))
      )
    );
  }

  kontener.append(
    el('div', { klasa: 'sekcja-insp' },
      el('h3', {}, el('span', { tekst: 'Pole i słowo dla agentów' }), el('span', { tekst: pole.etykieta })),
      el('textarea', { klasa: 'pole-notatka', id: 'pole-slowo-tekst', placeholder: `Zostaw kierunek lub uwagę przy '${p.tytul}' dla agentów…` }),
      el('div', { styl: 'display:flex;justify-content:flex-end;margin-top:5px;' },
        el('button', {
          type: 'button',
          klasa: 'btn-akcja',
          tekst: 'Zapisz słowo przy projekcie',
          klik: () => toast('Do zapisu w Miejscu potrzebny jest klucz właściciela (Wejdź głębiej u góry).'),
        })
      )
    )
  );
}

// --- DOKOWANA SCENA ŻYWEGO ŚWIATA + UMOWA OKNA (gospodarz-okna.mjs) ---
const suwakiAktywne = new Set();
const gospodarz = utworzGospodarzaOkna({
  czytajSciezke: async (_o, sciezka) => {
    const r = await fetch(sciezka, { headers: { accept: 'application/json' } });
    return r.json();
  },
  zapiszRuch: () => Promise.reject(new Error('Tryb podglądu bez klucza')),
  ktoCzyta: () => ({ uczestnik: stan.opisMiejsca?.czytasz_jako || null, maKlucz: false }),
  pokolenie: 2,
  czytania: ['ja', 'ustawienia'],
  wolnoRuch: false,
  wolnoSiedlisko: false,
  limitMowy: { ile: 600, oknoMs: 2000 },
  naMowe: (_o, m) => {
    if (m.type === 'state') $('scena-mowa').textContent = m.tekst || '';
    else if (m.type === 'signals' && m.values) {
      const tele = $('scena-telemetria');
      tele.hidden = false;
      tele.textContent = Object.entries(m.values).slice(0, 5).map(([k, v]) => `${k}: ${typeof v === 'number' ? v.toFixed(1) : v}`).join('  ·  ');
    }
  },
  naUstawienia: (_o, { nazwy }) => {
    for (const n of nazwy) suwakiAktywne.add(n);
    if (suwakiAktywne.size) $('scena-suwaki-guzik').hidden = false;
  },
});

addEventListener('message', (e) => {
  const m = e.data;
  if (!m || typeof m !== 'object' || m.jaskinia !== 1) return;
  const ramkaA = $('ramka-a');
  if (ramkaA && e.source === ramkaA.contentWindow) {
    const g = stan.otwartySwiat?.gosc;
    gospodarz.obsluzWiadomosc({
      id: 'scena-a',
      ramka: ramkaA,
      gosc: g ? { id: g.id, nazwa: g.tytul || g.cechy?.nazwa || null, umowa: g.cechy?.umowa || null } : null,
    }, m);
  }
});

function uruchomSwiat(p) {
  if (!p || !p.adresGry) return;
  if (stan.tryb !== 'archipelag') przelaczTryb('archipelag');
  stan.otwartySwiat = p;
  stan.wybranyId = p.id;
  suwakiAktywne.clear();
  $('scena-suwaki-guzik').hidden = true;
  $('scena-suwaki').hidden = true;
  $('scena-mowa').textContent = '';
  $('scena-telemetria').hidden = true;

  $('scena-swiata').hidden = false;
  $('szczelina-scena').hidden = stan.scenaMaks;
  $('mapa-kontener').hidden = stan.scenaMaks;
  $('scena-tytul').textContent = p.tytul;
  $('scena-nowa-karta').href = p.strona || p.adresGry;
  $('scena-nowa-karta').hidden = !!p.kodowy;

  const sel = $('scena-wersja');
  const opcje = [
    { nazwa: p.kodowy ? 'kod/1 w Miejscu' : 'Wersja główna (live)', url: p.adresGry },
    ...(p.strona && p.strona !== p.adresGry ? [{ nazwa: 'Strona gh-pages', url: p.strona }] : []),
    ...p.galezie.slice(0, 12).map((g) => ({ nazwa: `gałąź: ${g.n}${g.a ? ` (+${g.a})` : ''}`, url: p.adresGry })),
  ];
  sel.replaceChildren(...opcje.map((o) => el('option', { value: o.url, tekst: o.nazwa })));

  const ramka = $('ramka-a');
  ramka.setAttribute('sandbox', p.kodowy ? 'allow-scripts' : 'allow-scripts allow-same-origin allow-forms allow-pointer-lock');
  ramka.onload = () => {
    try {
      const g = p.gosc;
      ramka.contentWindow?.postMessage(gospodarz.powitaj({
        id: 'scena-a',
        ramka,
        gosc: g ? { id: g.id, nazwa: g.tytul || g.cechy?.nazwa || null, umowa: g.cechy?.umowa || null } : null,
      }), '*');
    } catch { /* cross-origin bez problemu */ }
  };
  ramka.src = p.adresGry;

  rysujInspektor();
  requestAnimationFrame(rysujArchipelag);
}

// --- WIDOKI PEŁNOEKRANOWE: GRANIE / PRAWDA 577 GAŁĘZI / POLA ---
function rysujWidokGrania() {
  const sekcja = $('widok-granie');
  const grywalne = stan.projekty.filter((p) => p.adresGry).sort((a, b) => b.ostatniMs - a.ostatniMs);
  sekcja.replaceChildren(
    el('div', { klasa: 'macierz-naglowek' },
      el('h1', { tekst: `Granie, Buildy i Porównania A/B (${grywalne.length} żywych wejść)` }),
      el('span', { klasa: 'ciche', tekst: 'Kliknij dowolny świat, aby otworzyć go w dokowanej Scenie obok Mapy lub porównać dwa światy A/B.' })
    ),
    el('div', { klasa: 'siatka-pol' },
      ...grywalne.map((p) => el('div', { klasa: 'sekcja-insp' },
        el('h3', {}, el('span', { tekst: p.kodowy ? 'KOD/1 W MIEJSCU' : 'ŻYWY BUILD' }), el('span', { tekst: `${p.ileGalezi} gał.` })),
        el('strong', { styl: 'font-size:15px;display:block;margin-bottom:4px;', tekst: p.tytul }),
        el('p', { tekst: p.opis || p.nazwaRepo }),
        el('div', { klasa: 'insp-akcje', styl: 'margin-top:8px;' },
          el('button', { type: 'button', klasa: 'btn-akcja glowny', tekst: '▶ Otwórz w Scenie', klik: () => uruchomSwiat(p) }),
          p.strona && !p.kodowy ? el('a', { klasa: 'btn-akcja', href: p.strona, target: '_blank', rel: 'noopener', tekst: '↗ Pełna karta' }) : null
        )
      ))
    )
  );
}

function rysujWidokPrawdy() {
  const sekcja = $('widok-prawda');
  const posortowane = [...stan.projekty].sort((a, b) => (b.dryf.wTyleDni * 10 + b.ileGalezi) - (a.dryf.wTyleDni * 10 + a.ileGalezi));
  const lacznieGal = posortowane.reduce((s, p) => s + p.ileGalezi, 0);
  sekcja.replaceChildren(
    el('div', { klasa: 'macierz-naglowek' },
      el('h1', { tekst: `Rentgen Prawdy i Żniwiarz Gałęzi (${lacznieGal} gałęzi w ${posortowane.length} repozytoriach)` }),
      el('span', { styl: 'color:var(--opis);font-size:12px;', tekst: 'Pokazuje gdzie main stoi w tyle za gałęziami agentów i generuje twardy kontrakt konsumpcji (backup → ekstrakcja wersji → <= 5 gałęzi).' })
    ),
    el('table', { klasa: 'tabela-prawdy' },
      el('thead', {}, el('tr', {},
        el('th', { tekst: 'Projekt' }),
        el('th', { tekst: 'Gałęzie' }),
        el('th', { tekst: 'Dryf main vs najświeższa gałąź' }),
        el('th', { tekst: 'Ustalenia (kłamstwa / braki wejścia)' }),
        el('th', { tekst: 'Akcja Żniwiarza' })
      )),
      el('tbody', {},
        ...posortowane.map((p) => el('tr', {},
          el('td', {}, el('strong', { tekst: p.tytul }), el('div', { klasa: 'galaz-temat', tekst: p.nazwaRepo })),
          el('td', { styl: 'font-family:var(--mono);font-weight:700;' }, p.ileGalezi > 10 ? el('span', { styl: 'color:var(--akcent);', tekst: String(p.ileGalezi) }) : String(p.ileGalezi)),
          el('td', {}, p.dryf.najzywsza && (p.dryf.wTyleDni > 0 || p.dryf.maxAhead > 0)
            ? el('span', { styl: 'color:#ff8b7b;font-family:var(--mono);font-size:11px;', tekst: `${p.dryf.najzywsza.n} (+${p.dryf.maxAhead} kom., ${p.dryf.wTyleDni}d nowsza)` })
            : el('span', { styl: 'color:var(--zywe-4);font-size:11px;', tekst: 'main aktualny' })),
          el('td', {}, p.ustalenia.length
            ? el('span', { tekst: p.ustalenia.map((u) => u.title).join(' · ') })
            : el('span', { styl: 'color:var(--ciche);', tekst: 'czysto' })),
          el('td', {}, el('button', {
            type: 'button',
            klasa: 'btn-akcja',
            tekst: '⎘ Kontrakt konsumpcji',
            klik: () => { navigator.clipboard?.writeText(generujRozkazZniwiarza(p)); toast(`Skopiowano rozkaz konsumpcji dla ${p.tytul}`); },
          }))
        ))
      )
    )
  );
}

function rysujWidokPol() {
  const sekcja = $('widok-pola');
  const opcjeTrybu = [
    ['ja', 'Ster Jozza (ja układam, agenci pytają)'],
    ['propozycje', 'Tylko propozycje do przyjęcia'],
    ['wspolnie', 'Wspólnie (odwracalne ruchy dozwolone)'],
    ['autonomia', 'Autonomia agentów (prowadzą, porządkują, budują)'],
  ];
  sekcja.replaceChildren(
    el('div', { klasa: 'macierz-naglowek' },
      el('h1', { tekst: 'Współpraca i Pola Autonomii (gradient sprawczości i uwagi)' }),
      el('span', { styl: 'color:var(--opis);font-size:12px;', tekst: 'Każda rodzina projektów ma jawny poziom autonomii agentów — widoczny bezpośrednio na wyspach Mapy i czytelny dla agentów.' })
    ),
    el('div', { klasa: 'siatka-pol' },
      ...stan.rodziny.map((f) => {
        const p = poleRodziny(f.id);
        const sel = el('select', { klasa: 'scena-select', styl: 'max-width:100%;width:100%;height:28px;margin-top:6px;' },
          ...opcjeTrybu.map(([wart, opis]) => el('option', { value: wart, selected: p.tryb === wart, tekst: opis }))
        );
        sel.addEventListener('change', () => {
          const wybr = opcjeTrybu.find((o) => o[0] === sel.value);
          stan.polaRodzin[f.id] = { tryb: sel.value, etykieta: wybr[1].split(' (')[0], uwaga: p.uwaga };
          localStorage.setItem('jaskinia:v7:pola', JSON.stringify(stan.polaRodzin));
          toast(`Zmieniono Pole '${f.nazwa}' → ${stan.polaRodzin[f.id].etykieta}`);
        });
        return el('div', { klasa: 'sekcja-insp' },
          el('h3', {}, el('span', { tekst: f.nazwa }), el('span', { tekst: `${stan.projekty.filter((x) => x.rodzina === f.id).length} światów` })),
          el('p', { tekst: f.pytanie || 'Strefa robocza archipelagu.' }),
          sel
        );
      })
    )
  );
}

// --- STEROWANIE WIDOKAMI, SZCZELINAMI I ZDARZENIAMI ---
function aktualizujTabyInspektora() {
  for (const b of document.querySelectorAll('[data-itab]')) b.classList.toggle('aktywna', b.dataset.itab === stan.itab);
}

function wybierzProjekt(id) {
  stan.wybranyId = id;
  if (!stan.pokazInspektor) stan.pokazInspektor = true;
  if (stan.itab === 'kataster') stan.itab = 'karta';
  aktualizujTabyInspektora();
  rysujInspektor();
  rysujArchipelag();
}

function przelaczTryb(tryb) {
  stan.tryb = tryb;
  for (const b of document.querySelectorAll('#zakladki button')) b.classList.toggle('aktywna', b.dataset.tryb === tryb);
  $('kontrolki-mapy').style.visibility = tryb === 'archipelag' ? 'visible' : 'hidden';
  $('widok-archipelag').hidden = tryb !== 'archipelag';
  $('widok-granie').hidden = tryb !== 'granie';
  $('widok-prawda').hidden = tryb !== 'prawda';
  $('widok-pola').hidden = tryb !== 'pola';
  if (tryb === 'archipelag') { rysujArchipelag(); rysujPuls(); rysujInspektor(); }
  else if (tryb === 'granie') rysujWidokGrania();
  else if (tryb === 'prawda') rysujWidokPrawdy();
  else if (tryb === 'pola') rysujWidokPol();
}

function animujMorfDo(cel) {
  const start = stan.t, t0 = performance.now();
  const krok = (teraz) => {
    const u = Math.min(1, (teraz - t0) / 260);
    stan.t = start + (cel - start) * (u * u * (3 - 2 * u));
    $('suwak-morf').value = String(Math.round(stan.t * 100));
    $('skok-staly').classList.toggle('aktywny', stan.t < 0.5);
    $('skok-ciekly').classList.toggle('aktywny', stan.t >= 0.5);
    rysujArchipelag();
    if (u < 1) requestAnimationFrame(krok);
  };
  requestAnimationFrame(krok);
}

// Przeciąganie szczeliny Inspektora
function podepnijSzczeliny() {
  const szInsp = $('szczelina-inspektor');
  const insp = $('inspektor');
  szInsp.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    szInsp.setPointerCapture(e.pointerId);
    szInsp.classList.add('aktywna');
    const x0 = e.clientX, w0 = insp.getBoundingClientRect().width;
    const ruch = (ev) => {
      const nw = Math.max(260, Math.min(580, w0 + (x0 - ev.clientX)));
      insp.style.width = nw + 'px';
      insp.style.flexBasis = nw + 'px';
      rysujArchipelag();
    };
    const stop = () => {
      szInsp.classList.remove('aktywna');
      szInsp.removeEventListener('pointermove', ruch);
      szInsp.removeEventListener('pointerup', stop);
    };
    szInsp.addEventListener('pointermove', ruch);
    szInsp.addEventListener('pointerup', stop);
  });
}

function podepnijUI() {
  $('dom-guzik').addEventListener('click', (e) => { e.stopPropagation(); $('dom-menu').hidden = !$('dom-menu').hidden; });
  addEventListener('click', () => { $('dom-menu').hidden = true; });
  for (const b of document.querySelectorAll('#dom-menu button[data-dom]')) {
    b.addEventListener('click', () => {
      stan.dom = b.dataset.dom;
      $('dom-nazwa').textContent = stan.dom === 'studio' ? 'Studio' : 'Jaskinia';
      for (const x of document.querySelectorAll('#dom-menu button[data-dom]')) x.classList.toggle('aktywny', x === b);
      rysujArchipelag();
      rysujInspektor();
    });
  }
  for (const b of document.querySelectorAll('#zakladki button')) b.addEventListener('click', () => przelaczTryb(b.dataset.tryb));
  for (const b of document.querySelectorAll('[data-itab]')) {
    b.addEventListener('click', () => { stan.itab = b.dataset.itab; aktualizujTabyInspektora(); rysujInspektor(); });
  }
  for (const b of document.querySelectorAll('.lod-grupa button')) {
    b.addEventListener('click', () => {
      stan.lod = b.dataset.lod;
      for (const x of document.querySelectorAll('.lod-grupa button')) x.classList.toggle('aktywny', x === b);
      rysujArchipelag();
    });
  }
  $('suwak-morf').addEventListener('input', (e) => {
    stan.t = Number(e.target.value) / 100;
    $('skok-staly').classList.toggle('aktywny', stan.t < 0.5);
    $('skok-ciekly').classList.toggle('aktywny', stan.t >= 0.5);
    rysujArchipelag();
  });
  $('skok-staly').addEventListener('click', () => animujMorfDo(0));
  $('skok-ciekly').addEventListener('click', () => animujMorfDo(1));
  $('szukaj').addEventListener('input', (e) => { stan.szukaj = e.target.value; rysujArchipelag(); if (stan.itab === 'kataster') rysujInspektor(); });
  addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== $('szukaj') && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      $('szukaj').focus();
    }
  });

  $('przelacz-puls').addEventListener('click', () => {
    stan.pokazPuls = !stan.pokazPuls;
    $('przelacz-puls').classList.toggle('aktywny', stan.pokazPuls);
    rysujPuls();
    requestAnimationFrame(rysujArchipelag);
  });
  $('przelacz-inspektor').addEventListener('click', () => {
    stan.pokazInspektor = !stan.pokazInspektor;
    $('przelacz-inspektor').classList.toggle('aktywny', stan.pokazInspektor);
    rysujInspektor();
    requestAnimationFrame(rysujArchipelag);
  });

  $('scena-zamknij').addEventListener('click', () => {
    stan.otwartySwiat = null;
    stan.scenaMaks = false;
    $('ramka-a').src = 'about:blank';
    $('ramka-b').src = 'about:blank';
    $('slot-b').hidden = true;
    $('scena-swiata').hidden = true;
    $('szczelina-scena').hidden = true;
    $('mapa-kontener').hidden = false;
    requestAnimationFrame(rysujArchipelag);
  });
  $('scena-maks').addEventListener('click', () => {
    stan.scenaMaks = !stan.scenaMaks;
    $('mapa-kontener').hidden = stan.scenaMaks;
    $('szczelina-scena').hidden = stan.scenaMaks;
    if (!stan.scenaMaks) requestAnimationFrame(rysujArchipelag);
  });
  $('scena-ab').addEventListener('click', () => {
    const slotB = $('slot-b');
    slotB.hidden = !slotB.hidden;
    if (!slotB.hidden) {
      const gry = stan.projekty.filter((x) => x.adresGry);
      const selB = $('wybor-swiata-b');
      const inny = gry.find((x) => x.id !== stan.otwartySwiat?.id) || stan.otwartySwiat;
      selB.replaceChildren(...gry.map((g) => el('option', { value: g.adresGry, selected: g.id === inny?.id, tekst: g.tytul })));
      selB.onchange = () => { $('ramka-b').src = selB.value; };
      if (inny) $('ramka-b').src = inny.adresGry;
    } else {
      $('ramka-b').src = 'about:blank';
    }
  });
  $('zamknij-b').addEventListener('click', () => { $('slot-b').hidden = true; $('ramka-b').src = 'about:blank'; });
  $('scena-suwaki-guzik').addEventListener('click', () => {
    const p = $('scena-suwaki');
    p.hidden = !p.hidden;
    if (!p.hidden) {
      p.replaceChildren(
        el('strong', { tekst: 'Pokrętła żywego świata' }),
        el('p', { styl: 'color:var(--ciche);margin:4px 0 8px;', tekst: [...suwakiAktywne].join(', ') || 'Świat połączony z gospodarzem okna.' })
      );
    }
  });

  addEventListener('resize', () => requestAnimationFrame(rysujArchipelag));
  podepnijSzczeliny();
}

// --- START ---
async function init() {
  podepnijUI();
  const [opis, spis, lib] = await Promise.all([
    fetch('/api/srodowisko/opis').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch('/api/srodowisko/spis').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch('/dane/library.json').then((r) => (r.ok ? r.json() : Promise.reject())).catch(() =>
      fetch(BIBLIOTEKA_URL).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    ),
  ]);

  zbudujModel({ spis, opis, lib });

  const grywalnych = stan.projekty.filter((p) => p.adresGry).length;
  const klamstw = stan.projekty.filter((p) => p.maAlarmPrawdy).length;
  const sumaGal = stan.projekty.reduce((s, p) => s + p.ileGalezi, 0);
  $('ile-grywalnych').textContent = String(grywalnych);
  $('ile-klamstw').textContent = String(klamstw);
  const kto = opis?.czytasz_jako?.imie || 'gość (otwarte)';
  $('metryka-stanu').textContent = `${stan.projekty.length} światów · ${sumaGal} gałęzi · ${kto}`;

  rysujPuls();
  rysujInspektor();
  rysujArchipelag();
}

init();
