// Jaskinia — Warsztat v7.3: żywe Miejsce (8 cech telemetrii repo/1 i galaz/1, 578 gałęzi + kanał na żywo + zapis miejsce/1 z szer/wys, grupa/1, chwila/1, obszar/1, slowo/1),
// silnik ręki z fizyką styku, 8 uchwytami na kartach i grupach (reka-silnik.mjs #141), ciągła drabina LoD,
// dokowana Scena Światów A/B z żywymi Suwakami pokręteł i wykresami sygnałów (gospodarz-okna.mjs #129), Komora 90% pod 2×klik, Statystyki, Paleta Ctrl+K, Samowytłumaczalność (?) i telefon.
import { utworzGospodarzaOkna } from '../gospodarz-okna.mjs';
import { Reka, polacz, wygladz } from '../reka-silnik.mjs';
import { podepnijReke } from '../reka-wskaznik.mjs';
import { zamontujOkna, pamiecPrzegladarki } from '../okna-swiatow.mjs';
import { etykietaPokretla, pokazWartosc, grupuj as grupujPokretla, skadWartosci, ruchWartosci, wartoscZPola, ZMIENIALNE } from '../start/suwaki.mjs';
import { powodCalosci, wlozRoznice, listaJakSpis, ZnaneAkty, calySpis, powitanieKanalu } from './doganianie.mjs';

const BIBLIOTEKA_URL = 'https://jozzpoly.github.io/Jozz-Cave-Workbench/dane/library.json';
const KLUCZ_WIZYTY = 'jaskinia:warsztat:ostatniAkt';
const KLUCZ_OTWARTEGO = 'jaskinia:warsztat:otwartySwiat';
const KLUCZ_TOKENU = 'jaskinia:klucz';
// Szkic układu ręki i tryb w tej przeglądarce (8 XII 2026, Opus czatu; wiersze S4 i R10 jego 100%). Bez klucza właściciela
// Miejsce odmawia zapisu (401), więc każde odświeżenie gubiło jego układ, a 7 XII napisał, że klucza nie ma. Szkic trzyma
// położenia, rozmiary, grupy, gniazda powrotu i kamerę; czyta się go tylko bez klucza (z kluczem prawdą jest Miejsce).
const KLUCZ_SZKICU = 'jaskinia:warsztat:szkic-reki';
const KLUCZ_TRYBU = 'jaskinia:warsztat:tryb';
const czytajLokalnie = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const piszLokalnie = (k, w) => { try { localStorage.setItem(k, w); } catch { /* prywatne okno albo zablokowane dane */ } };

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
const aktMiejsca = (opis) => Number(opis?.miejsce?.akt ?? opis?.ostatni_akt ?? 0);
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
  if (dni <= 2) return { pas: 'var(--zywe-5)', hex: '#7ef7a4', poswiata: 'rgba(126, 247, 164, 0.13)' };
  if (dni <= 14) return { pas: 'var(--zywe-4)', hex: '#38d67a', poswiata: 'rgba(56, 214, 122, 0.11)' };
  if (dni <= 45) return { pas: 'var(--zywe-3)', hex: '#1fa37c', poswiata: 'rgba(31, 163, 124, 0.10)' };
  if (dni <= 120) return { pas: 'var(--zywe-2)', hex: '#2b78a6', poswiata: 'rgba(43, 120, 166, 0.10)' };
  return { pas: 'var(--zywe-1)', hex: '#3b5284', poswiata: 'rgba(59, 82, 132, 0.08)' };
}

function toast(tekst) {
  const t = $('toast');
  t.textContent = tekst;
  t.hidden = false;
  clearTimeout(toast.zegar);
  toast.zegar = setTimeout(() => { t.hidden = true; }, 3600);
}

// --- STAN WARSZTATU (ŹRÓDŁO PRAWDY: MIEJSCE NA SERWERZE) ---
const stan = {
  dom: 'jaskinia',
  motyw: localStorage.getItem('jaskinia:warsztat:motyw') || 'fundament',
  tryb: 'archipelag',       // 'archipelag' | 'granie' | 'statystyki' | 'prawda' | 'pola'
  itab: 'karta',            // 'karta' | 'kataster' | 'galezie'
  t: czytajLokalnie(KLUCZ_TRYBU) === '0' ? 0 : 1, // 0 = po mojemu (układ z ręki), 1 = mozaika; ostatni wybór wraca (S4)
  lod: 0.62,                // ciągła drabina szczegółu [0..1] bez progowych przeskoków
  wyjasniaj: false,
  szukaj: '',
  wybranyId: null,
  komoraId: null,
  komoraSurowe: false,
  otwartySwiat: null,
  scenaSchowana: false,
  scenaMaks: false,
  pokazPuls: window.innerWidth >= 920,
  pokazInspektor: window.innerWidth >= 920,
  klucz: sessionStorage.getItem(KLUCZ_TOKENU) || localStorage.getItem(KLUCZ_TOKENU) || '',
  opisMiejsca: null,
  rzeczyMiejsca: [],
  widokStart: null,
  grupyMiejsca: new Map(),
  chwileUkladu: [],
  projekty: [],
  rodziny: [],
  obszary: [],
  estateDays: {},
  wiekBiblioteki: null,
  ostatniAktWizyty: Number(localStorage.getItem(KLUCZ_WIZYTY) || 0),
  widzianyAkt: 0,
  ws: null,
};

document.documentElement.dataset.motyw = stan.motyw;

// Trzymane rzeczy Miejsca (id -> rzecz) i licznik znanych aktów: po cudzej zmianie strona dogania samą różnicą,
// po własnej nie czyta nic (doganianie.mjs). `bazaPelna`: ostatnie pełne czytanie oddało cały spis (wszystko: true).
const znaneAkty = new ZnaneAkty(0);
let mapaRzeczy = null;
let bazaPelna = false;

// --- KOMUNIKACJA Z MIEJSCEM (GET BEZ KLUCZA, RUCH Z KLUCZEM LUB SESJĄ PASSKEY) ---
function naglowkiMiejsca(extra = {}) {
  const h = { accept: 'application/json', ...extra };
  if (stan.klucz) h.authorization = 'Bearer ' + stan.klucz;
  return h;
}

async function ruchWMiejscu(cialo) {
  const op = 'w7-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  try {
    const r = await fetch('/api/srodowisko/ruch', {
      method: 'POST',
      headers: naglowkiMiejsca({ 'content-type': 'application/json' }),
      body: JSON.stringify({ op, ...cialo }),
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d || d.ok === false) return { ok: false, status: r.status, blad: d?.blad || ('odpowiedź ' + r.status) };
    return { ok: true, dane: d };
  } catch (e) {
    return { ok: false, status: 0, blad: e.message || String(e) };
  }
}

// --- SILNIK RĘKI (#141: reka-silnik.mjs) ---
const reka = new Reka({ ustawienia: { styk: true, przechyl: true, wspolrzedne: false } });
let odlaczReke = null;
let rekaZainicjowana = false;

// `zapisane: false` liczy sam układ od agentów, bez miejsc zapisanych ręką (dla „Przywróć układ startowy”, 8 XII).
function domyslnyUkladReki(projekty, rodziny, { zapisane = true } = {}) {
  const wynik = [];
  const aktywne = rodziny
    .map((f) => ({
      ...f,
      lista: projekty.filter((p) => p.rodzina === f.id).sort((a, b) => wagaProjektu(b) - wagaProjektu(a)),
    }))
    .filter((f) => f.lista.length > 0);
  if (!aktywne.length) return wynik;

  const W0 = 1560, H0 = 980;
  const elRodzin = aktywne
    .map((f, i) => ({ i, waga: f.lista.reduce((a, p) => a + wagaProjektu(p), 0), karty: Math.max(1.5, f.lista.length) }))
    .sort((a, b) => b.waga - a.waga);
  const drzewoR = zbudujDrzewo(elRodzin, W0, H0);
  const refWyspy = new Map(rozwinDrzewoCiekle(drzewoR, 0, 0, W0, H0, 6, false));
  for (const [idx, rf] of rozwinDrzewoCiekle(drzewoR, 0, 0, W0, H0, 22, true)) {
    const f = aktywne[idx];
    const refF = refWyspy.get(idx) || rf;
    const cialo = { x: rf.x + 8, y: rf.y + 26, w: Math.max(80, rf.w - 16), h: Math.max(56, rf.h - 32) };
    const drzewoP = zbudujDrzewo(f.lista.map((p, pi) => ({ i: pi, waga: wagaProjektu(p), karty: 1 })), Math.max(32, refF.w - 8), Math.max(22, refF.h - 27));
    for (const [pi, pr] of rozwinDrzewoCiekle(drzewoP, cialo.x, cialo.y, cialo.w, cialo.h, 14, true)) {
      const p = f.lista[pi];
      const mx = zapisane ? p.miejsceZapisane : null;
      if (mx) {
        const mw = Math.max(56, Math.min(2400, Number.isFinite(mx.szer) ? mx.szer : Math.round(pr.w * (mx.skala || 1))));
        const mh = Math.max(40, Math.min(1800, Number.isFinite(mx.wys) ? mx.wys : Math.round(pr.h * (mx.skala || 1))));
        wynik.push({ id: p.id, x: mx.x - mw / 2, y: mx.y - mh / 2, w: mw, h: mh, grupa: mx.grupa || null });
      } else {
        wynik.push({ id: p.id, x: Math.round(pr.x), y: Math.round(pr.y), w: Math.max(56, Math.round(pr.w)), h: Math.max(40, Math.round(pr.h)), grupa: null });
      }
    }
  }
  return wynik;
}

// Własne akty ręki: położenie i odłożenie to po dwa akty Miejsca (zapis treści i przesunięcie głowy, worker/miejsce.mjs),
// a odpowiedź ruchu podaje numer drugiego. Strona zna ich skutek, więc po nich niczego nie czyta (doganianie.mjs).
let zapisyWToku = 0;
const zapamietajWlasny = (odp) => {
  const w = odp?.dane?.wersja;
  if (odp?.ok && odp.dane?.powtorzone !== true && Number.isInteger(w)) znaneAkty.wlasny(w - 1, w);
};

function zapiszSzkicReki() {
  const s = reka.stan();
  if (!s.rzeczy.length) return;
  piszLokalnie(KLUCZ_SZKICU, JSON.stringify({
    w: 1, kiedy: Date.now(),
    rzeczy: s.rzeczy.map((r) => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h, grupa: r.grupa ?? null })),
    gniazda: [...reka.gniazda].map(([id, g]) => ({ id, ...g })),
    kamera: s.kamera,
  }));
}
function czytajSzkicReki() {
  try {
    const s = JSON.parse(czytajLokalnie(KLUCZ_SZKICU) || 'null');
    return s && s.w === 1 && Array.isArray(s.rzeczy) ? s : null;
  } catch { return null; }
}
addEventListener('pagehide', zapiszSzkicReki);
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') zapiszSzkicReki(); });

reka.naAkt(async (akt) => {
  aktualizujPrzyciskiReki();
  zapiszSzkicReki();
  if (!stan.widokStart) return;
  zapisyWToku++;
  try { await zapiszAktReki(akt); } finally {
    zapisyWToku--;
    if (!zapisyWToku) pokazWlasneAkty();
  }
});

async function zapiszAktReki(akt) {
  const gestId = 'g7-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  let odmowa401 = false;

  // 1. Zapis położeń i niezależnego rozmiaru (szer, wys) z ręki do Miejsca jako miejsce/1
  for (const zm of akt.zmiany || []) {
    const p = stan.projekty.find((x) => x.id === zm.id);
    if (!p || String(p.id).startsWith('lib:')) continue;
    const cx = Math.round(zm.po.x + zm.po.w / 2);
    const cy = Math.round(zm.po.y + zm.po.h / 2);
    const szer = Math.max(48, Math.round(zm.po.w));
    const wys = Math.max(32, Math.round(zm.po.h));
    const skala = Math.max(0.4, Math.min(4, Number((szer / 244).toFixed(2))));
    const ist = p.miejsceZapisane;
    const odp = await ruchWMiejscu({
      co: 'poloz',
      gest: gestId,
      ...(ist?.id ? { rzecz: ist.id, wersja: ist.wersja } : {}),
      rodzaj: 'miejsce/1',
      cechy: { widok: stan.widokStart.id, rzecz: p.id, x: cx, y: cy, skala, szer, wys },
    });
    zapamietajWlasny(odp);
    if (!odp.ok && odp.status === 401) { odmowa401 = true; break; }
    if (!odp.ok && odp.status === 409) { odswiezDane(); break; }
    if (odp.ok && odp.dane?.rzecz) {
      const idM = typeof odp.dane.rzecz === 'string' ? odp.dane.rzecz : odp.dane.rzecz.id;
      const werM = Number.isInteger(odp.dane?.wersja) ? odp.dane.wersja : (odp.dane?.rzecz?.wersja ?? ((ist?.wersja || 0) + 1));
      stan.widzianyAkt = Math.max(stan.widzianyAkt, werM);
      p.miejsceZapisane = { id: idM, wersja: werM, x: cx, y: cy, skala, szer, wys };
    }
  }

  // 2. Zapis grup (grupa/1) oraz ich gniazd powrotu w Miejscu
  if (!odmowa401 && akt.grupy) {
    const poGrupy = new Map((akt.grupy.po?.grupy || []).map((g) => [g.id, g]));
    const gniazdaPo = akt.grupy.po?.gniazda || [];
    for (const [znak, gr] of poGrupy) {
      const czlonkowie = gr.czlonkowie.filter((id) => !String(id).startsWith('lib:'));
      if (!czlonkowie.length) continue;
      const istG = stan.grupyMiejsca.get(znak);
      const gniazdaG = gniazdaPo.filter((s) => s.grupa === znak && !String(s.id).startsWith('lib:')).map(({ id, x, y, w, h }) => ({ id, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }));
      const odp = await ruchWMiejscu({
        co: 'poloz',
        gest: gestId,
        ...(istG?.id ? { rzecz: istG.id, wersja: istG.wersja } : {}),
        rodzaj: 'grupa/1',
        cechy: { widok: stan.widokStart.id, znak, nazwa: istG?.nazwa || ('Grupa ' + znak.slice(-4)), czlonkowie, ...(gniazdaG.length ? { gniazda: gniazdaG } : {}) },
      });
      zapamietajWlasny(odp);
      if (!odp.ok && odp.status === 401) { odmowa401 = true; break; }
      if (!odp.ok && odp.status === 409) { odswiezDane(); break; }
      if (odp.ok && odp.dane?.rzecz) {
        const idG = typeof odp.dane.rzecz === 'string' ? odp.dane.rzecz : odp.dane.rzecz.id;
        const werG = Number.isInteger(odp.dane?.wersja) ? odp.dane.wersja : (odp.dane?.rzecz?.wersja ?? ((istG?.wersja || 0) + 1));
        stan.widzianyAkt = Math.max(stan.widzianyAkt, werG);
        stan.grupyMiejsca.set(znak, { id: idG, wersja: werG, znak, nazwa: istG?.nazwa || ('Grupa ' + znak.slice(-4)), czlonkowie, gniazda: gniazdaG });
      }
    }
    if (!odmowa401) {
      for (const [znak, istG] of [...stan.grupyMiejsca.entries()]) {
        if (!poGrupy.has(znak) && istG?.id) {
          const odp = await ruchWMiejscu({ co: 'odloz', gest: gestId, rzecz: istG.id, wersja: istG.wersja, powod: 'rozgrupowane ręką' });
          zapamietajWlasny(odp);
          if (odp.ok) {
            if (Number.isInteger(odp.dane?.wersja)) stan.widzianyAkt = Math.max(stan.widzianyAkt, odp.dane.wersja);
            stan.grupyMiejsca.delete(znak);
          } else if (odp.status === 409) {
            odswiezDane();
          }
        }
      }
    }
  }

  if (odmowa401) toast('Układ zapisany w tej przeglądarce i wróci po odświeżeniu. Żeby był na każdym urządzeniu, potrzebny klucz: „Wejdź głębiej”.');
}

// --- BUDOWA MODELU: MIEJSCE JAKO GŁÓWNE ŻYWE ŹRÓDŁO + UZUPEŁNIENIE TELEMETRII Z LIBRARY.JSON ---
function analizujDryfMaina(branches = [], defaultBranch = 'main') {
  if (!branches.length) return { wTyleDni: 0, maxAhead: 0, najzywsza: null };
  const mainB = branches.find((b) => b.n === defaultBranch) || branches[0];
  const mainTs = (mainB?.ts || 0) * 1000;
  let najzywsza = null, maxAhead = 0;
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
  stan.widokStart = rzeczy.find((r) => r.rodzaj?.startsWith('widok/') && r.cechy?.nazwa === 'Start') || rzeczy.find((r) => r.rodzaj?.startsWith('widok/')) || null;
  stan.obszary = rzeczy.filter((r) => r.rodzaj?.startsWith('obszar/') && !r.odlozone);

  const miejscaWgRzeczy = new Map();
  const grupyMapa = new Map();
  const chwile = [];
  for (const r of rzeczy) {
    if (r.rodzaj?.startsWith('miejsce/') && !r.odlozone && (!stan.widokStart || r.cechy?.widok === stan.widokStart.id)) {
      miejscaWgRzeczy.set(r.cechy.rzecz, {
        id: r.id, wersja: r.wersja, x: r.cechy.x, y: r.cechy.y,
        skala: r.cechy.skala || 1, szer: r.cechy.szer, wys: r.cechy.wys,
      });
    } else if (r.rodzaj?.startsWith('grupa/') && !r.odlozone && (!stan.widokStart || r.cechy?.widok === stan.widokStart.id)) {
      const znak = r.cechy?.znak || r.id;
      grupyMapa.set(znak, {
        id: r.id, wersja: r.wersja, znak, nazwa: r.cechy?.nazwa || 'Grupa',
        czlonkowie: Array.isArray(r.cechy?.czlonkowie) ? r.cechy.czlonkowie : [],
        gniazda: Array.isArray(r.cechy?.gniazda) ? r.cechy.gniazda : [],
      });
    } else if (r.rodzaj?.startsWith('chwila/') && !r.odlozone && (!stan.widokStart || r.cechy?.widok === stan.widokStart.id)) {
      chwile.push(r);
    }
  }
  stan.grupyMiejsca = grupyMapa;
  stan.chwileUkladu = chwile.sort((a, b) => (b.cechy?.akt || 0) - (a.cechy?.akt || 0));

  const libPoNazwie = new Map();
  if (lib && Array.isArray(lib.repos)) {
    for (const r of lib.repos) libPoNazwie.set(String(r.name).toLowerCase(), r);
  }
  stan.wiekBiblioteki = lib?.estate?.generated || null;

  // Rodziny: najpierw żywe rodzina/1 z Miejsca, uzupełnione pytaniem z lib
  const rodzinyMapa = new Map();
  const libRodziny = new Map((lib?.families || []).map((f) => [f.id, f]));
  for (const r of rzeczy) {
    if (r.rodzaj?.startsWith('rodzina/') && !r.odlozone) {
      const znak = r.cechy?.znak || r.id;
      const lf = libRodziny.get(znak);
      rodzinyMapa.set(r.id, { id: r.id, znak, nazwa: r.cechy?.nazwa || lf?.name || 'Rodzina', pytanie: r.cechy?.pytanie || lf?.question || '' });
    }
  }
  for (const [fid, lf] of libRodziny) {
    if (![...rodzinyMapa.values()].some((x) => x.znak === fid)) {
      rodzinyMapa.set(fid, { id: fid, znak: fid, nazwa: lf.name, pytanie: lf.question || '' });
    }
  }

  // Żywe gałęzie galaz/1 z Miejsca (578 gałęzi z GitHub API z tokenem!)
  const galezieMiejsca = new Map();
  for (const r of rzeczy) {
    if (r.rodzaj?.startsWith('galaz/') && !r.odlozone && r.cechy?.repo) {
      if (!galezieMiejsca.has(r.cechy.repo)) galezieMiejsca.set(r.cechy.repo, []);
      galezieMiejsca.get(r.cechy.repo).push({
        n: r.cechy.nazwa || '?',
        sha: r.cechy.commit || '',
        ts: r.cechy.kiedy ? Math.floor(Date.parse(r.cechy.kiedy) / 1000) : (r.zmieniono ? Math.floor(Date.parse(r.zmieniono) / 1000) : 0),
        s: r.cechy.temat || '',
        domyslna: r.cechy.domyslna === true,
        a: Number.isFinite(r.cechy.przed) ? r.cechy.przed : undefined,
        b: Number.isFinite(r.cechy.za) ? r.cechy.za : undefined,
        pr: r.cechy.pr || null,
        zrodlo: 'Miejsce',
      });
    }
  }

  const goscie = rzeczy.filter((r) => r.rodzaj?.startsWith('gosc/') && !r.odlozone);
  const relacje = rzeczy.filter((r) => r.rodzaj?.startsWith('relacja/') && !r.odlozone && r.cechy?.jaka === 'swiat-projektu');
  const slowaWgId = new Map();
  for (const r of rzeczy) {
    if (r.rodzaj?.startsWith('slowo/') && !r.odlozone && Array.isArray(r.cechy?.dotyczy)) {
      for (const d of r.cechy.dotyczy) {
        if (!slowaWgId.has(d)) slowaWgId.set(d, []);
        slowaWgId.get(d).push(r);
      }
    }
  }

  const widzialne = new Set();
  const projekty = [];

  const dodaj = (rzeczM, rLib) => {
    const c = rzeczM?.cechy || {};
    const klucz = String(c.nazwa || rLib?.name || rzeczM?.id || '').toLowerCase();
    if (!klucz || widzialne.has(klucz)) return;
    widzialne.add(klucz);

    let rodzId = c.rodzina && rodzinyMapa.has(c.rodzina) ? c.rodzina : null;
    if (!rodzId && rLib?.family) {
      const znaleziona = [...rodzinyMapa.values()].find((x) => x.znak === rLib.family);
      rodzId = znaleziona ? znaleziona.id : rLib.family;
    }
    if (!rodzId) {
      const bez = [...rodzinyMapa.values()].find((x) => x.znak === 'nowe') || { id: 'nowe', znak: 'nowe', nazwa: 'Bez rodziny', pytanie: '' };
      if (!rodzinyMapa.has(bez.id)) rodzinyMapa.set(bez.id, bez);
      rodzId = bez.id;
    }

    const strona = c.strona || c.zagraj || rLib?.pages || null;
    const relKod = rzeczM ? relacje.find((rel) => rel.cechy?.dokad === rzeczM.id) : null;
    const goscKod = relKod ? goscie.find((g) => g.id === relKod.cechy?.skad && g.cechy?.kod) : null;
    const goscUrl = strona ? goscie.find((g) => typeof g.cechy?.adres === 'string' && g.cechy.adres.startsWith(strona)) : null;

    // Łączymy żywą listę gałęzi z Miejsca (8 cech obserwatora!) z zapasowym wyprzedzeniem z library.json
    const libGalMapa = new Map((rLib?.branches || []).map((b) => [b.n, b]));
    const zyweGal = rzeczM && galezieMiejsca.has(rzeczM.id) ? galezieMiejsca.get(rzeczM.id) : [];
    const galezie = zyweGal.length
      ? zyweGal.map((g) => {
        const lb = libGalMapa.get(g.n);
        return {
          ...g,
          ts: g.ts || lb?.ts || 0,
          s: g.s || lb?.s || '',
          a: g.a !== undefined ? g.a : (lb?.a || 0),
          b: g.b !== undefined ? g.b : (lb?.b || 0),
          pr: g.pr || lb?.pr || null,
        };
      })
      : (rLib?.branches || []);

    const domyslnaGa = c.domyslna_nazwa || zyweGal.find((g) => g.domyslna)?.n || rLib?.default || 'main';
    const dryf = analizujDryfMaina(galezie, domyslnaGa);
    const ustaleniaMiejsca = Array.isArray(c.ustalenia)
      ? c.ustalenia.map((u) => ({ rule: u.regula || '', sev: u.waga || 'mid', title: u.tytul || '', detail: u.opis || '' }))
      : null;
    const ustalenia = ustaleniaMiejsca || (Array.isArray(rLib?.findings) ? rLib.findings : []);
    const ostatniMs = Date.parse(c.ostatni_push || c.zycie || '') || (rLib?.last_ts ? rLib.last_ts * 1000 : 0);
    const prMiejsca = c.pr_liczby ? { total: c.pr_liczby.razem || 0, open: c.pr_liczby.otwarte || 0, merged: c.pr_liczby.scalone || 0 } : null;
    const dniMiejsca = c.aktywnosc?.dni || rLib?.days || {};

    projekty.push({
      id: rzeczM?.id || 'lib:' + klucz,
      surowaRzecz: rzeczM || rLib,
      klucz,
      nazwaRepo: c.nazwa || rLib?.name || klucz,
      tytul: c.ladna_nazwa || rzeczM?.tytul || rLib?.short || c.nazwa || klucz,
      opis: c.tozsamosc || c.opis || rLib?.identity || rLib?.desc || '',
      rodzina: rodzId,
      obszar: rzeczM?.obszar ?? null,
      strona,
      adresGry: goscKod ? '/gosc/' + goscKod.cechy.kod : (goscUrl?.cechy?.adres || strona),
      gosc: goscKod || goscUrl || null,
      kodowy: !!goscKod,
      zrodlo: c.adres || rLib?.url || null,
      ostatniMs,
      zmienionoMiejscaMs: rzeczM?.zmieniono ? Date.parse(rzeczM.zmieniono) : 0,
      zycieTekst: c.zycie || rLib?.life || '',
      commity: Number(c.commity ?? rLib?.commits ?? 0),
      prs: prMiejsca || rLib?.prs || { total: 0, open: 0, merged: 0 },
      ci: c.ci || (rLib?.ci?.def || rLib?.ci?.any) || null,
      jezyki: c.jezyki || rLib?.langs || [],
      notatkaStanu: c.notatka_stanu || (Array.isArray(rLib?.stated) ? rLib.stated[0] : null) || null,
      galezie,
      ileGalezi: zyweGal.length || Number(c.galezie ?? galezie.length ?? 0),
      ileGaleziWMiejscu: zyweGal.length,
      days: dniMiejsca,
      ustalenia,
      dryf,
      maAlarmPrawdy: dryf.wTyleDni >= 7 || dryf.maxAhead >= 10 || ustalenia.some((u) => u.sev === 'high' || u.sev === 'mid'),
      slowa: rzeczM ? (slowaWgId.get(rzeczM.id) || []) : [],
      miejsceZapisane: rzeczM ? (miejscaWgRzeczy.get(rzeczM.id) || null) : null,
    });
  };

  for (const r of rzeczy) {
    if (!r.odlozone && (r.rodzaj?.startsWith('repo/') || r.rodzaj?.startsWith('projekt/'))) {
      const k = String(r.cechy?.nazwa || r.tytul || '').toLowerCase();
      dodaj(r, libPoNazwie.get(k));
    }
  }
  if (lib && Array.isArray(lib.repos)) {
    for (const rLib of lib.repos) if (rLib.private === false) dodaj(null, rLib);
  }

  const NARZEDZIA_ZASIEWU = new Set(['Lista rzeczy', 'Słowa']);
  for (const g of goscie) {
    const nazwaG = g.tytul || g.cechy?.nazwa || '';
    if (NARZEDZIA_ZASIEWU.has(nazwaG)) continue;
    if (g.cechy?.kod && !projekty.some((p) => p.gosc?.id === g.id)) {
      const zyweRodz = [...rodzinyMapa.values()].find((x) => x.znak === 'zywe') || [...rodzinyMapa.values()][0];
      projekty.push({
        id: g.id, surowaRzecz: g, klucz: 'gosc:' + g.id, nazwaRepo: nazwaG, tytul: nazwaG,
        opis: g.cechy?.opis || 'Natywny świat żyjący bezpośrednio w Miejscu (kod/1).',
        rodzina: zyweRodz ? zyweRodz.id : 'zywe', obszar: g.obszar ?? null,
        strona: '/gosc/' + g.cechy.kod, adresGry: '/gosc/' + g.cechy.kod, gosc: g, kodowy: true, zrodlo: null,
        ostatniMs: Date.parse(g.zmieniono || '') || Date.now(), zmienionoMiejscaMs: Date.parse(g.zmieniono || '') || 0,
        zycieTekst: 'kod/1', commity: 50, prs: { total: 0, open: 0, merged: 0 }, galezie: [], ileGalezi: 1, ileGaleziWMiejscu: 1,
        days: {}, ustalenia: [], dryf: { wTyleDni: 0, maxAhead: 0, najzywsza: null }, maAlarmPrawdy: false,
        slowa: slowaWgId.get(g.id) || [], miejsceZapisane: miejscaWgRzeczy.get(g.id) || null,
      });
    }
  }

  stan.projekty = projekty;
  stan.rodziny = [...rodzinyMapa.values()].filter((f) => projekty.some((p) => p.rodzina === f.id));
  stan.estateDays = lib?.estate_days || {};

  if (!stan.wybranyId && projekty.length) {
    const startowy = projekty.find((p) => p.nazwaRepo.includes('JV-Box3D-Web-experiment')) || projekty[0];
    stan.wybranyId = startowy.id;
  }

  const ukladStartowy = domyslnyUkladReki(stan.projekty, stan.rodziny);
  const czlonkowieGrup = new Map();
  for (const [znak, gr] of stan.grupyMiejsca) for (const idC of gr.czlonkowie) czlonkowieGrup.set(idC, znak);
  for (const r of ukladStartowy) if (czlonkowieGrup.has(r.id)) r.grupa = czlonkowieGrup.get(r.id);
  const szkic = stan.klucz ? null : czytajSzkicReki();
  if (szkic) {
    const wgId = new Map(szkic.rzeczy.map((r) => [r.id, r]));
    for (const r of ukladStartowy) {
      const z = wgId.get(r.id);
      if (!z || ![z.x, z.y, z.w, z.h].every(Number.isFinite) || !(z.w > 0 && z.h > 0)) continue;
      Object.assign(r, { x: z.x, y: z.y, w: z.w, h: z.h, grupa: z.grupa ?? null });
    }
  }
  reka.ustawRzeczy(ukladStartowy);
  reka.gniazda.clear();
  for (const [znak, gr] of stan.grupyMiejsca) {
    if (!reka.grupy.has(znak)) continue;
    for (const s of gr.gniazda || []) {
      if (reka.rzeczy.has(s.id) && Number.isFinite(s.x) && Number.isFinite(s.y) && s.w > 0 && s.h > 0) {
        reka.gniazda.set(s.id, { grupa: znak, x: s.x, y: s.y, w: s.w, h: s.h });
      }
    }
  }
  if (szkic) {
    for (const g of szkic.gniazda || []) {
      if (reka.rzeczy.has(g.id) && reka.grupy.has(g.grupa) && [g.x, g.y, g.w, g.h].every(Number.isFinite) && g.w > 0 && g.h > 0) {
        reka.gniazda.set(g.id, { grupa: g.grupa, x: g.x, y: g.y, w: g.w, h: g.h });
      }
    }
  }
  odswiezSelectUkladow();
  if (!rekaZainicjowana && ukladStartowy.length) {
    rekaZainicjowana = true;
    const k = szkic?.kamera;
    if (k && [k.x, k.y, k.k].every(Number.isFinite) && k.k > 0) reka.kam = { x: k.x, y: k.y, k: k.k };
    else dopasujKamereReki();
  }
}

function odswiezSelectUkladow() {
  const sel = $('reka-uklady');
  if (!sel) return;
  if (!stan.chwileUkladu.length) { sel.hidden = true; return; }
  sel.hidden = false;
  sel.replaceChildren(
    el('option', { value: '', tekst: `Układy (${stan.chwileUkladu.length})…` }),
    ...stan.chwileUkladu.map((ch) => el('option', { value: ch.id, tekst: `${ch.cechy?.nazwa || 'Układ'} (#${ch.cechy?.akt})` }))
  );
}

function dopasujKamereReki() {
  const kont = $('mapa-kontener');
  if (!kont) return;
  const s = reka.stan().rzeczy;
  if (!s.length) return;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of s) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); }
  reka.dopasuj({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, Math.max(320, kont.clientWidth), Math.max(240, kont.clientHeight), 28);
}

// --- HIERARCHICZNA MOZAIKA CIEKŁA (t=1) + PŁYNNE POŁĄCZENIE Z UKŁADEM RĘKI (t=0, CO DO PIKSELA) ---
function filtrujProjekty() {
  const q = stan.szukaj.trim().toLowerCase();
  return stan.projekty.filter((p) => {
    if (stan.dom === 'studio') {
      if (!/editor|anvil|voxel|studio|workbench|medium|rig|frame|splat|jaskinia/i.test(p.nazwaRepo + ' ' + p.tytul + ' ' + p.opis)) return false;
    }
    if (!q) return true;
    return `${p.tytul} ${p.nazwaRepo} ${p.opis} ${p.galezie.map((g) => g.n + ' ' + (g.s || '')).join(' ')} ${p.ustalenia.map((u) => u.title).join(' ')}`.toLowerCase().includes(q);
  });
}

function wagaProjektu(p) {
  return Math.sqrt(Math.max(4, p.commity)) + (p.adresGry ? 4 : 1) + (Date.now() - p.ostatniMs < 14 * 86400000 ? 6 : 0);
}

function zbudujDrzewo(elementy, wRef, hRef) {
  if (!elementy.length) return null;
  if (elementy.length === 1) return { lisc: true, el: elementy[0], ile: 1 };
  const pion = wRef >= hRef * 1.05;
  const sumaWag = elementy.reduce((a, e) => a + e.waga, 0);
  let pol = 1, acc = 0, naj = Infinity;
  for (let j = 1; j < elementy.length; j++) {
    acc += elementy[j - 1].waga;
    const d = Math.abs(acc - sumaWag / 2);
    if (d < naj) { naj = d; pol = j; }
  }
  const A = elementy.slice(0, pol), B = elementy.slice(pol);
  const f = sumaWag > 0 ? Math.max(0.14, Math.min(0.86, A.reduce((a, e) => a + e.waga, 0) / sumaWag)) : 0.5;
  const sumaKart = elementy.reduce((a, e) => a + (e.karty || 1), 0);
  const fKart = sumaKart > 0 ? A.reduce((a, e) => a + (e.karty || 1), 0) / sumaKart : 0.5;
  const fRowny = Math.max(0.22, Math.min(0.78, 0.45 * f + 0.55 * fKart));
  return {
    lisc: false, pion, f, fRowny, ile: elementy.length,
    lewe: zbudujDrzewo(A, pion ? wRef * f : wRef, pion ? hRef : hRef * f),
    prawe: zbudujDrzewo(B, pion ? wRef * (1 - f) : wRef, pion ? hRef : hRef * (1 - f)),
  };
}

function rozwinDrzewoCiekle(wezel, x, y, w, h, odstep, trybRowny = false, wynik = []) {
  if (!wezel) return wynik;
  if (wezel.lisc) {
    const o = Math.min(odstep, w * 0.16, h * 0.16);
    wynik.push([wezel.el.i, { x: x + o / 2, y: y + o / 2, w: Math.max(8, w - o), h: Math.max(8, h - o) }]);
    return wynik;
  }
  const podzial = trybRowny ? wezel.fRowny : wezel.f;
  if (wezel.pion) {
    rozwinDrzewoCiekle(wezel.lewe, x, y, w * podzial, h, odstep, trybRowny, wynik);
    rozwinDrzewoCiekle(wezel.prawe, x + w * podzial, y, w * (1 - podzial), h, odstep, trybRowny, wynik);
  } else {
    rozwinDrzewoCiekle(wezel.lewe, x, y, w, h * podzial, odstep, trybRowny, wynik);
    rozwinDrzewoCiekle(wezel.prawe, x, y + h * podzial, w, h * (1 - podzial), odstep, trybRowny, wynik);
  }
  return wynik;
}

function zbudujSparkline(daysObj, kolor) {
  const wpisy = Object.entries(daysObj || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-20);
  if (wpisy.length < 2) return null;
  const max = Math.max(1, ...wpisy.map((w) => Number(w[1]) || 0));
  const pkt = wpisy.map((w, i) => `${((i / (wpisy.length - 1)) * 52 + 1).toFixed(1)},${(13 - ((Number(w[1]) || 0) / max) * 11).toFixed(1)}`).join(' ');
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

// Ciągła funkcja widoczności szczegółu (bez progowych przeskoków — 16 XI)
const gladkaAlfa = (wartosc, od, pelna) => Math.max(0, Math.min(1, (wartosc - od) / Math.max(1, pelna - od)));

function rysujArchipelag() {
  const kontener = $('mapa-kontener');
  const scena = $('mapa-scena');
  const warstwaReki = $('warstwa-reki');
  if (!kontener || !scena || stan.tryb !== 'archipelag') return;

  const rect = kontener.getBoundingClientRect();
  const W = Math.max(300, Math.floor(rect.width));
  const H = Math.max(220, Math.floor(rect.height));
  const widoczne = filtrujProjekty();
  const stanR = reka.stan();

  $('pasek-reki').hidden = stan.t > 0.65;

  // 1. Układ ciekły (mozaika rodzin i działek wypełniająca 100% W×H z 0 kolizji)
  const aktywneRodziny = stan.rodziny
    .map((f) => ({ ...f, lista: widoczne.filter((p) => p.rodzina === f.id).sort((a, b) => wagaProjektu(b) - wagaProjektu(a)) }))
    .filter((f) => f.lista.length > 0);

  const ciekleKarty = new Map();
  const ciekleWyspy = new Map();
  let wysCiekla = H;
  if (aktywneRodziny.length) {
    if (W < 640) {
      // Telefon / wąskie okno: czytelna pionowa kolumna rodzin z 2-kolumnową siatką kart (zero mikropaseczków)
      let yKurs = 6;
      const kol = W >= 340 ? 2 : 1;
      const wysK = 82, odstep = 6;
      for (const f of aktywneRodziny) {
        const wiersze = Math.ceil(f.lista.length / kol);
        const wysRodz = 28 + wiersze * wysK + Math.max(0, wiersze - 1) * odstep + 8;
        const rf = { x: 4, y: yKurs, w: W - 8, h: wysRodz };
        ciekleWyspy.set(f.id, rf);
        const szerK = (rf.w - 10 - (kol - 1) * odstep) / kol;
        f.lista.forEach((p, pi) => {
          const rW = Math.floor(pi / kol), rK = pi % kol;
          ciekleKarty.set(p.id, {
            x: rf.x + 5 + rK * (szerK + odstep),
            y: rf.y + 25 + rW * (wysK + odstep),
            w: szerK,
            h: wysK,
          });
        });
        yKurs += wysRodz + 8;
      }
      wysCiekla = Math.max(H, yKurs + 8);
    } else {
      const W0 = 1560, H0 = 980;
      const elRodzin = aktywneRodziny.map((f, i) => ({ i, waga: f.lista.reduce((a, p) => a + wagaProjektu(p), 0) })).sort((a, b) => b.waga - a.waga);
      const drzewoR = zbudujDrzewo(elRodzin, W0, H0);
      const refWyspy = new Map(rozwinDrzewoCiekle(drzewoR, 0, 0, W0, H0, 6, false));
      for (const [idx, rf] of rozwinDrzewoCiekle(drzewoR, 4, 4, Math.max(240, W - 8), Math.max(180, H - 8), 6, false)) {
        const f = aktywneRodziny[idx];
        const refF = refWyspy.get(idx) || rf;
        ciekleWyspy.set(f.id, rf);
        const cialo = { x: rf.x + 4, y: rf.y + 23, w: Math.max(32, rf.w - 8), h: Math.max(22, rf.h - 27) };
        const drzewoP = zbudujDrzewo(f.lista.map((p, pi) => ({ i: pi, waga: wagaProjektu(p) })), Math.max(32, refF.w - 8), Math.max(22, refF.h - 27));
        for (const [pi, pr] of rozwinDrzewoCiekle(drzewoP, cialo.x, cialo.y, cialo.w, cialo.h, 4.5, false)) {
          ciekleKarty.set(f.lista[pi].id, pr);
        }
      }
    }
  }

  // 2. Układ stały z silnika ręki (przeliczony kamerą ręki na ekran: powrót co do piksela!)
  const staleEkran = new Map();
  const metaReki = new Map();
  for (const r of stanR.rzeczy) {
    staleEkran.set(r.id, reka.naEkran(r));
    metaReki.set(r.id, r);
  }

  // 3. Płynne połączenie (polacz z #141)
  const polaczone = polacz(staleEkran, ciekleKarty, stan.t);
  const kMorf = wygladz(stan.t);
  const wysSceny = Math.round(H + (wysCiekla - H) * kMorf);

  scena.style.height = wysSceny + 'px';
  scena.replaceChildren();
  warstwaReki.replaceChildren();

  // Wyspy rodzin: w mozaice obejmują swoje działki, w przejściu do układu ręki obejmują położenia swoich projektów
  for (const f of aktywneRodziny) {
    let rf = ciekleWyspy.get(f.id);
    if (kMorf < 0.999) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of f.lista) {
        const pr = polaczone.get(p.id);
        if (pr) { x0 = Math.min(x0, pr.x); y0 = Math.min(y0, pr.y); x1 = Math.max(x1, pr.x + pr.w); y1 = Math.max(y1, pr.y + pr.h); }
      }
      if (Number.isFinite(x0)) {
        const obrysStaly = { x: x0 - 6, y: y0 - 24, w: (x1 - x0) + 12, h: (y1 - y0) + 30 };
        rf = rf ? {
          x: obrysStaly.x + (rf.x - obrysStaly.x) * kMorf,
          y: obrysStaly.y + (rf.y - obrysStaly.y) * kMorf,
          w: obrysStaly.w + (rf.w - obrysStaly.w) * kMorf,
          h: obrysStaly.h + (rf.h - obrysStaly.h) * kMorf,
        } : obrysStaly;
      }
    }
    if (!rf) continue;
    const komRodz = f.lista.reduce((a, p) => a + p.commity, 0);
    scena.append(el('div', {
      klasa: 'wyspa-rodziny',
      'data-rodzina': f.id,
      styl: `left:${rf.x.toFixed(1)}px;top:${rf.y.toFixed(1)}px;width:${rf.w.toFixed(1)}px;height:${rf.h.toFixed(1)}px;`,
    }, el('div', { klasa: 'wyspa-naglowek', 'data-wyjasnij': `Rodzina ${f.nazwa} (${f.lista.length}). W trybie „po mojemu” nagłówek to jej uchwyt: przeciągnij, a pojedzie cała rodzina; klik zaznacza całą, Shift dokłada ją do zaznaczenia.` },
      el('span', { klasa: 'wyspa-nazwa', tekst: f.nazwa, title: f.pytanie || f.nazwa }),
      rf.w > 195 ? el('span', { klasa: 'wyspa-meta' }, el('span', { tekst: `${f.lista.length} · ${fmtLiczba(komRodz)} kom.` })) : null
    )));
  }

  // Działki projektów z ciągłą drabiną LoD (płynna alfa według powierzchni i suwaka szczegółu)
  const teraz = Date.now();
  const mnoznikLod = 0.55 + stan.lod * 0.9; // [0.55 .. 1.45]

  for (const p of widoczne) {
    const k = polaczone.get(p.id);
    if (!k || k.x > W || k.y > wysSceny || k.x + k.w < 0 || k.y + k.h < 0) continue;
    const mr = metaReki.get(p.id);
    const b = barwaZycia(p.ostatniMs, teraz);
    const wEf = k.w * mnoznikLod, hEf = k.h * mnoznikLod;

    const alfaMeta = gladkaAlfa(Math.min(wEf, hEf * 1.9), 95, 135);
    const alfaOpis = gladkaAlfa(Math.min(wEf * 0.85, hEf * 1.35), 130, 175);
    const alfaGalezie = gladkaAlfa(Math.min(wEf * 0.72, hEf * 1.15), 215, 275);

    const rozTytulu = k.w > 290 && k.h > 150 ? '15.5px' : k.w > 195 ? '13.5px' : '11.5px';
    const linieOpisu = k.h > 195 ? 4 : k.h > 140 ? 3 : 2;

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
        alfaMeta > 0.15 && tekstOstrz ? el('span', { klasa: 'dz-ostrz', styl: `opacity:${alfaMeta.toFixed(2)}`, tekst: tekstOstrz }) : null,
        alfaMeta <= 0.25 && p.adresGry ? el('button', {
          type: 'button', klasa: 'dz-zagraj', tekst: '▶',
          klik: (e) => { e.stopPropagation(); uruchomSwiat(p); },
        }) : null
      )
    );

    const opisEl = alfaOpis > 0.06 && p.opis
      ? el('p', { klasa: 'dz-opis', styl: `opacity:${alfaOpis.toFixed(2)}`, tekst: p.opis })
      : null;

    const galezieEl = alfaGalezie > 0.08 && p.galezie.length
      ? el('div', { klasa: 'dz-galezie-mini', styl: `opacity:${alfaGalezie.toFixed(2)}` },
        [...p.galezie].sort((x, y) => (y.ts || 0) - (x.ts || 0)).slice(0, k.h > 200 ? 5 : 3).map((g) =>
          el('span', { klasa: 'dz-gal-chip', tekst: `${g.n.split('/').pop()}${g.a ? ` +${g.a}` : ''}`, title: `${g.n} — ${g.s || ''}` })
        )
      )
      : null;

    const dol = alfaMeta > 0.25 ? el('div', { klasa: 'dz-dol', styl: `opacity:${alfaMeta.toFixed(2)}` },
      el('span', {
        klasa: 'dz-liczby',
        tekst: k.w > 220
          ? `${kiedyRel(p.ostatniMs, teraz)} · ${fmtLiczba(p.commity)} kom · ${p.ileGalezi} gał`
          : `${fmtLiczba(p.commity)} kom · ${p.ileGalezi}g`,
      }),
      alfaOpis > 0.4 && k.w > 250 ? zbudujSparkline(p.days, b.hex) : null,
      p.adresGry ? el('button', {
        type: 'button', klasa: 'dz-zagraj', tekst: k.w > 165 ? '▶ Zagraj' : '▶',
        klik: (e) => { e.stopPropagation(); uruchomSwiat(p); },
      }) : null
    ) : null;

    const obrotCss = (stan.t < 0.5 && mr?.niesiona && stanR.przechyl) ? `transform:rotate(${stanR.przechyl.toFixed(2)}deg);` : '';
    const klasy = [
      'dzialka',
      alfaMeta <= 0.25 ? 'mala' : '',
      stan.wybranyId === p.id ? 'wybrana' : '',
      stan.t < 0.5 && mr?.zaznaczona ? 'zaznaczona' : '',
      stan.t < 0.5 && mr?.potracona ? 'potracona' : '',
    ].filter(Boolean).join(' ');

    const karta = el('article', {
      klasa: klasy,
      'data-id': p.id,
      'data-wyjasnij': `${p.tytul} (${p.nazwaRepo}) · dane z Miejsca (${p.ileGaleziWMiejscu} żywych gałęzi) · klik: Inspektor, 2×klik: Komora 90%, w trybie 'po mojemu' przeciągnij lub zmień rozmiar z 8 krawędzi.`,
      styl: `left:${k.x.toFixed(1)}px;top:${k.y.toFixed(1)}px;width:${k.w.toFixed(1)}px;height:${k.h.toFixed(1)}px;--pas-zycia:${b.pas};--poswiata:${b.poswiata};--roz-tytulu:${rozTytulu};--linie-opisu:${linieOpisu};${obrotCss}`,
      klik: () => { if (stan.t >= 0.5) wybierzProjekt(p.id); },
    }, gora, opisEl, galezieEl, dol);

    if (stan.t >= 0.5) karta.addEventListener('dblclick', () => otworzKomore90(p.id));
    scena.append(karta);
  }

  // 4. Nakładki silnika ręki w układzie "po mojemu" (grupy, gniazda powrotu, 8 uchwytów rozmiaru, ramka zaznaczenia)
  if (stan.t < 0.5) {
    for (const g of stanR.grupy) {
      if (!g.obrys) continue;
      const eg = reka.naEkran(g.obrys);
      warstwaReki.append(el('div', {
        klasa: 'obrys-grupy' + (g.zaznaczona ? ' zaznaczona' : ''),
        styl: `left:${eg.x.toFixed(1)}px;top:${eg.y.toFixed(1)}px;width:${eg.w.toFixed(1)}px;height:${eg.h.toFixed(1)}px;`,
      }));
    }
    for (const gn of stanR.gniazda) {
      const egn = reka.naEkran(gn);
      warstwaReki.append(el('div', {
        klasa: 'gniazdo-powrotu',
        styl: `left:${egn.x.toFixed(1)}px;top:${egn.y.toFixed(1)}px;width:${egn.w.toFixed(1)}px;height:${egn.h.toFixed(1)}px;`,
      }));
    }
    for (const u of stanR.uchwyty) {
      warstwaReki.append(el('div', { klasa: 'uchwyt-rozmiaru', 'data-uchwyt': u.uchwyt, styl: `left:${u.sx.toFixed(1)}px;top:${u.sy.toFixed(1)}px;` }));
    }
    if (stanR.ramka) {
      const rm = stanR.ramka;
      warstwaReki.append(el('div', {
        klasa: 'ramka-zaznaczenia',
        styl: `left:${rm.x.toFixed(1)}px;top:${rm.y.toFixed(1)}px;width:${rm.w.toFixed(1)}px;height:${rm.h.toFixed(1)}px;`,
      }));
    }
  }
}

function aktualizujPrzyciskiReki() {
  const s = reka.stan();
  $('reka-cofnij').disabled = !s.daSieCofnac;
  $('reka-ponow').disabled = !s.daSiePonowic;
}

// --- MENU POD PRAWYM, POWRÓT DO UKŁADU STARTOWEGO, KARTA UPUSZCZONA NA OKNO ŚWIATA (8 XII 2026, Opus czatu) ---
// Wiersze jego 100% (wspólna pamięć agentów, sto-procent.md): R17 menu pod prawym na rzeczy, grupie i pustym miejscu
// (stara je miała); R10 zawsze jest droga powrotu (jego słowa z 13 X: „zawsze dało się naprawić odzyskać,
// zresetować”); R16 przeciąganie między oknami (21 X: „prubowałem przerzucić przedmioty na scene, przeciagając je”).

// Układ ręki od agentów jednym aktem: Ctrl+Z (albo ↶) oddaje poprzedni co do piksela; z kluczem akt idzie do Miejsca
// jak każdy ruch ręki. Z mozaiki przechodzi „po mojemu”, bo tylko tam układ widać.
function przywrocUkladStartowy() {
  if (stan.tryb !== 'archipelag') przelaczTryb('archipelag');
  const akt = reka.ustawUklad(domyslnyUkladReki(stan.projekty, stan.rodziny, { zapisane: false }), 'uklad-startowy');
  if (stan.t >= 0.5) animujMorfDo(0);
  else { dopasujKamereReki(); rysujArchipelag(); }
  aktualizujPrzyciskiReki();
  // komunikat po próbie zapisu aktu (inaczej przykryłby go komunikat o zapisie gościa)
  const pokaz = (n = 0) => {
    if (zapisyWToku && n < 40) { setTimeout(() => pokaz(n + 1), 120); return; }
    toast(akt ? 'Układ startowy przywrócony. Ctrl+Z albo ↶ oddaje Twój poprzedni.' : 'Układ już jest startowy.');
  };
  pokaz();
}

let menuReki = null;
function zamknijMenuReki() {
  if (!menuReki) return false;
  menuReki.remove();
  menuReki = null;
  return true;
}
// Menu jak w starej: nagłówek, pozycje ze skrótem, kreski; mieści się zawsze na ekranie; strzałki i Enter z klawiatury.
function otworzMenuReki(x, y, naglowek, pozycje) {
  zamknijMenuReki();
  const m = el('div', { klasa: 'menu-reki', role: 'menu', 'aria-label': naglowek },
    el('div', { klasa: 'menu-naglowek', tekst: naglowek }),
    ...pozycje.map((p) => (p === '-' ? el('div', { klasa: 'menu-kreska', role: 'separator' }) : el('button', {
      type: 'button', role: 'menuitem', klasa: 'menu-pozycja', disabled: !!p.wylaczone, title: p.opis || null,
      klik: () => { zamknijMenuReki(); p.wyk(); },
    }, el('span', { tekst: p.nazwa }), p.skrot ? el('kbd', { tekst: p.skrot }) : null))));
  m.addEventListener('keydown', (e) => {
    const guziki = [...m.querySelectorAll('button:not([disabled])')];
    const i = guziki.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = guziki.length;
      if (n) guziki[(i + (e.key === 'ArrowDown' ? 1 : n - 1) + n) % n].focus();
    } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); zamknijMenuReki(); }
  });
  m.addEventListener('contextmenu', (e) => e.preventDefault());
  document.body.append(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.round(Math.max(4, Math.min(x, innerWidth - r.width - 4))) + 'px';
  m.style.top = Math.round(Math.max(4, Math.min(y, innerHeight - r.height - 4))) + 'px';
  menuReki = m;
  m.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
}

function celMenuNaMapie(e) {
  const pod = document.elementFromPoint(e.clientX, e.clientY) || e.target;
  const zbliz = (sel) => (pod && typeof pod.closest === 'function' ? pod.closest(sel) : null);
  const karta = zbliz('.dzialka');
  if (karta) {
    const p = stan.projekty.find((x) => x.id === karta.getAttribute('data-id'));
    if (p) return { rodzaj: 'karta', p };
  }
  const wyspa = zbliz('.wyspa-rodziny');
  if (wyspa) {
    const fid = wyspa.getAttribute('data-rodzina');
    const nazwa = wyspa.querySelector('.wyspa-nazwa')?.textContent || '';
    const f = stan.rodziny.find((x) => (fid ? x.id === fid : x.nazwa === nazwa));
    if (f) return { rodzaj: 'rodzina', f };
  }
  return { rodzaj: 'pusto' };
}

function pozycjeOgolne() {
  const reczny = !!odlaczReke, s = reka.stan();
  return [
    ...(reczny ? [
      { nazwa: 'Całość: pokaż wszystko', wyk: () => { dopasujKamereReki(); rysujArchipelag(); } },
      { nazwa: 'Zaznacz wszystko', skrot: 'Ctrl+A', wyk: () => { reka.zaznaczWszystko(); rysujArchipelag(); } },
      { nazwa: '↶ Cofnij', skrot: 'Ctrl+Z', wylaczone: !s.daSieCofnac, wyk: () => { reka.cofnij(); rysujArchipelag(); } },
      { nazwa: '↷ Ponów', skrot: 'Ctrl+Y', wylaczone: !s.daSiePonowic, wyk: () => { reka.ponow(); rysujArchipelag(); } },
    ] : []),
    { nazwa: 'Przywróć układ startowy', opis: 'Układ ręki od agentów; Ctrl+Z oddaje Twój poprzedni', wyk: przywrocUkladStartowy },
    '-',
    reczny
      ? { nazwa: 'Tryb: mozaika', opis: 'Wszystko nadmuchane na całe okno', wyk: () => animujMorfDo(1) }
      : { nazwa: 'Tryb: po mojemu', opis: 'Twój układ: przesuwasz karty, rodziny i grupy', wyk: () => animujMorfDo(0) },
    { nazwa: 'Jak to działa: gesty i klawisze', wyk: () => { if (!stan.wyjasniaj) $('przelacz-wyjasnij').click(); } },
  ];
}

function menuNaMapie(e) {
  const cel = celMenuNaMapie(e);
  const reczny = !!odlaczReke;
  const czlonkowie = (fid) => stan.projekty.filter((x) => x.rodzina === fid).map((x) => x.id);
  const nazwaRodziny = (fid) => stan.rodziny.find((x) => x.id === fid)?.nazwa || 'rodzina';
  if (cel.rodzaj === 'karta') {
    const p = cel.p;
    // jak w Figmie: prawy na rzeczy spoza zaznaczenia zaznacza ją (z jej grupą), żeby „Grupuj” i reszta wiedziały, o co chodzi
    if (reczny) {
      const z = reka.stan().zaznaczone, cel2 = reka.celKliku(p.id);
      if (!z.includes(p.id) && !z.includes(cel2)) { reka.zaznacz([cel2]); rysujArchipelag(); }
    }
    const s = reka.stan();
    const ileRzeczy = new Set(s.zaznaczone.flatMap((id) => (reka.grupy.has(id) ? reka.grupy.get(id).czlonkowie : [id]))).size;
    const adres = p.strona || p.adresGry;
    otworzMenuReki(e.clientX, e.clientY, p.tytul, [
      p.adresGry ? { nazwa: '▶ Zagraj', opis: 'W oknie świata', wyk: () => uruchomSwiat(p) } : null,
      adres && !p.kodowy ? { nazwa: '↗ Otwórz w nowej karcie', wyk: () => window.open(adres, '_blank', 'noopener') } : null,
      { nazwa: '⛶ Wnętrze 90%', skrot: '2× klik', wyk: () => otworzKomore90(p.id) },
      { nazwa: 'Karta Prawdy w Inspektorze', wyk: () => wybierzProjekt(p.id) },
      ...(reczny ? ['-',
        { nazwa: `Zaznacz całą rodzinę „${nazwaRodziny(p.rodzina)}”`, wyk: () => { reka.zaznacz(czlonkowie(p.rodzina)); rysujArchipelag(); } },
        { nazwa: 'Grupuj zaznaczone', skrot: 'Ctrl+G', wylaczone: ileRzeczy < 2, wyk: () => { reka.grupuj(); rysujArchipelag(); } },
        { nazwa: 'Rozgrupuj', skrot: 'Ctrl+Shift+G', wylaczone: !s.zaznaczone.some((id) => reka.grupy.has(id)), wyk: () => { reka.rozgrupuj(); rysujArchipelag(); } },
      ] : []),
      '-',
      ...pozycjeOgolne(),
    ].filter(Boolean));
    return;
  }
  if (cel.rodzaj === 'rodzina') {
    const f = cel.f;
    otworzMenuReki(e.clientX, e.clientY, `Rodzina ${f.nazwa}`, [
      reczny ? { nazwa: 'Zaznacz całą rodzinę', opis: 'Potem G, strzałki albo przeciągnięcie niesie ją całą', wyk: () => { reka.zaznacz(czlonkowie(f.id)); rysujArchipelag(); } } : null,
      reczny ? '-' : null,
      ...pozycjeOgolne(),
    ].filter(Boolean));
    return;
  }
  otworzMenuReki(e.clientX, e.clientY, reczny ? 'Ściana po mojemu' : 'Mozaika', pozycjeOgolne());
}

// Karta niesiona ręką i upuszczona na okno świata otwiera w nim swoją grę, a sama wraca na swoje miejsce (bez aktu).
// Okno świeci, póki karta jest nad nim. Działa „po mojemu”, bo tylko tam karty się niesie.
function podepnijUpuszczanieNaOkno() {
  const sc = $('scena-swiata');
  let swieci = false;
  const niesionaGra = () => {
    if (!odlaczReke || !reka.wLocie()) return null;
    const s = reka.stan();
    if (s.tryb !== 'ruch') return null;
    const n = s.rzeczy.filter((r) => r.niesiona);
    if (n.length !== 1) return null;
    const p = stan.projekty.find((x) => x.id === n[0].id);
    return p && p.adresGry ? p : null;
  };
  const nadOknem = (e) => {
    if (sc.hidden) return false;
    const r = sc.getBoundingClientRect();
    return r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  };
  const swiec = (tak) => { if (tak !== swieci) { swieci = tak; sc.classList.toggle('cel-upuszczenia', tak); } };
  addEventListener('pointermove', (e) => swiec(!!niesionaGra() && nadOknem(e)), true);
  addEventListener('pointerup', (e) => {
    const p = niesionaGra();
    swiec(false);
    if (!p || !nadOknem(e)) return;
    reka.anulowanie();
    uruchomSwiat(p);
    rysujArchipelag();
    toast(`${p.tytul}: gra w oknie świata, karta wróciła na swoje miejsce.`);
  }, true);
  addEventListener('pointercancel', () => swiec(false), true);
}

function podepnijMenuReki() {
  const kont = $('mapa-kontener');
  let zjedzone = false; // prawy w trakcie G odkłada chwyt (łącznik ręki zjada wtedy menu przeglądarki): menu też milczy
  kont.addEventListener('pointerdown', (e) => { if (e.button === 2 && odlaczReke && reka.stan().tryb === 'chwytG') zjedzone = true; }, true);
  kont.addEventListener('contextmenu', (e) => {
    if (zjedzone) { zjedzone = false; return; }
    e.preventDefault();
    menuNaMapie(e);
  });
  addEventListener('pointerdown', (e) => { if (menuReki && !menuReki.contains(e.target)) zamknijMenuReki(); }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && zamknijMenuReki()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  for (const n of ['blur', 'resize']) addEventListener(n, zamknijMenuReki);
  kont.addEventListener('wheel', zamknijMenuReki, { passive: true });
  podepnijUpuszczanieNaOkno();
}

// --- KOMORA PROJEKTU NA 90% OKNA (2×KLIK NA DZIAŁCE, ESC WRACA CO DO PIKSELA) ---
function otworzKomore90(id) {
  const p = stan.projekty.find((x) => x.id === id);
  if (!p) return;
  stan.komoraId = p.id;
  stan.komoraSurowe = false;
  stan.wybranyId = p.id;
  rysujKomore90();
  $('komora-tlo').hidden = false;
}

function rysujKomore90() {
  const p = stan.projekty.find((x) => x.id === stan.komoraId);
  if (!p) return;
  $('komora-tytul').textContent = p.tytul;
  $('komora-podtytul').textContent = `${p.nazwaRepo} · ${fmtLiczba(p.commity)} commitów · ${p.ileGalezi} żywych gałęzi w Miejscu`;
  $('komora-surowe').textContent = stan.komoraSurowe ? 'Wróć do widoku ludzkiego' : 'Odwróć — surowe dane JSON';

  const cialo = $('komora-cialo');
  cialo.replaceChildren();
  if (stan.komoraSurowe) {
    cialo.append(el('pre', { klasa: 'surowy-json', tekst: JSON.stringify(p.surowaRzecz, null, 2) }));
    return;
  }

  const gal = [...p.galezie].sort((a, b) => (b.ts || 0) - (a.ts || 0));
  cialo.append(
    el('div', { styl: 'display:flex;flex-direction:column;gap:10px;' },
      el('div', { klasa: 'sekcja-insp' },
        el('h3', {}, el('span', { tekst: 'Tożsamość i uruchomienie' })),
        el('p', { tekst: p.opis || 'Brak opisu.' }),
        el('div', { klasa: 'insp-akcje', styl: 'margin-top:8px;' },
          p.adresGry ? el('button', {
            type: 'button', klasa: 'btn-akcja glowny', tekst: '▶ Zagraj tu (okno świata)',
            klik: () => { $('komora-tlo').hidden = true; stan.komoraId = null; uruchomSwiat(p); },
          }) : null,
          p.adresGry ? el('button', {
            type: 'button', klasa: 'btn-akcja', tekst: '⇄ Otwórz porównanie dwóch światów A/B',
            klik: () => { $('komora-tlo').hidden = true; stan.komoraId = null; uruchomSwiat(p); $('scena-ab').click(); },
          }) : null,
          p.zrodlo ? el('a', { klasa: 'btn-akcja', href: p.zrodlo, target: '_blank', rel: 'noopener', tekst: '↗ Repozytorium GitHub' }) : null
        )
      ),
      p.ustalenia.length || p.dryf.wTyleDni > 0 ? el('div', { klasa: 'sekcja-insp alarm' },
        el('h3', {}, el('span', { tekst: 'Prawda o repozytorium vs main' })),
        p.dryf.najzywsza ? el('p', { tekst: `Najświeższa gałąź '${p.dryf.najzywsza.n}' wyprzedza main (${p.dryf.wTyleDni} dni różnicy, +${p.dryf.maxAhead} commitów).` }) : null,
        ...p.ustalenia.map((u) => el('div', { klasa: 'ustalenie-wiersz' }, el('strong', { tekst: u.title }), u.detail ? el('div', { klasa: 'galaz-temat', styl: 'white-space:normal;', tekst: u.detail }) : null))
      ) : null
    ),
    el('div', { klasa: 'sekcja-insp', styl: 'max-height:74vh;overflow-y:auto;' },
      el('h3', {}, el('span', { tekst: `Rodowód wszystkich gałęzi (${gal.length})` })),
      ...gal.map((g) => el('div', { klasa: 'galaz-wiersz' },
        el('div', { klasa: 'galaz-gora' },
          el('span', { tekst: g.n }),
          el('span', {}, g.a ? el('span', { klasa: 'ahead-badge', tekst: `+${g.a} ` }) : null, el('span', { tekst: g.ts ? kiedyRel(g.ts * 1000) : (g.sha || '') }))
        ),
        g.s ? el('div', { klasa: 'galaz-temat', tekst: g.s }) : null
      ))
    )
  );
}

// --- PULS ARCHIPELAGU ---
function rysujPuls() {
  const wykres = $('puls-wykres');
  const pasek = $('puls-pasek');
  pasek.hidden = !stan.pokazPuls;
  if (!stan.pokazPuls) return;

  const sumaKom = stan.projekty.reduce((s, p) => s + p.commity, 0);
  const sumaGal = stan.projekty.reduce((s, p) => s + p.ileGalezi, 0);
  $('puls-opis').textContent = `${fmtLiczba(sumaKom)} commitów · ${fmtLiczba(sumaGal)} żywych gałęzi w ${stan.projekty.length} światach`;
  $('puls-zrodlo').textContent = stan.wiekBiblioteki ? `(histogram dzienny z biblioteki: ${stan.wiekBiblioteki.slice(0, 16).replace('T', ' ')})` : '';

  const sumaDniPuls = new Map();
  for (const p of stan.projekty) {
    for (const [dz, ile] of Object.entries(p.days || {})) {
      const v = typeof ile === 'object' ? Number(ile?.c ?? ile?.commits ?? 0) : Number(ile || 0);
      if (v > 0) sumaDniPuls.set(dz, (sumaDniPuls.get(dz) || 0) + v);
    }
  }
  if (!sumaDniPuls.size) {
    for (const [dz, ile] of Object.entries(stan.estateDays || {})) {
      const v = typeof ile === 'object' ? Number(ile?.c ?? ile?.commits ?? 0) : Number(ile || 0);
      if (v > 0) sumaDniPuls.set(dz, v);
    }
  }
  const dni = [...sumaDniPuls.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-120);
  if (!dni.length) return;
  const max = Math.max(1, ...dni.map((d) => Number(d[1]) || 0));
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

// --- INSPEKTOR PRAWDY, KATASTER I SŁOWO W MIEJSCU ---
function generujRozkazZniwiarza(p) {
  return `Misja Żniwiarza dla repozytorium ${p.nazwaRepo} (${p.zrodlo || p.tytul}):
1. Zrób pełny tag archiwalny wszystkich obecnych referencji (100% odwracalności).
2. Przekop kod wszystkich ${p.ileGalezi} gałęzi po realnych zmianach (nie ufaj README na main${p.dryf.wTyleDni ? ` — gałąź ${p.dryf.najzywsza?.n} jest o ${p.dryf.wTyleDni} dni świeższa niż main` : ''}).
3. Wyciągnij najdalsze działające wersje jako wersje milowe do Jaskini i zapisz prawdziwy stan na main.
4. Skonsumuj i usuń martwe gałęzie tak, aby z ${p.ileGalezi} zostało <= 5 aktywnych linii (potwierdzone git branch -r).`;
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
    kontener.append(el('div', { klasa: 'sekcja-insp' },
      el('h3', {}, el('span', { tekst: `Kataster archipelagu (${posortowane.length})` })),
      ...posortowane.map((x) => el('div', {
        klasa: 'kataster-wiersz' + (x.id === p.id ? ' aktywny' : ''),
        klik: () => { stan.wybranyId = x.id; stan.itab = 'karta'; aktualizujTabyInspektora(); rysujInspektor(); rysujArchipelag(); },
      },
        el('div', {}, el('strong', { tekst: x.tytul }), el('div', { klasa: 'galaz-temat', tekst: `${kiedyRel(x.ostatniMs)} · ${fmtLiczba(x.commity)} kom · ${x.ileGalezi} gał` })),
        x.adresGry ? el('button', { type: 'button', klasa: 'dz-zagraj', tekst: '▶', klik: (e) => { e.stopPropagation(); uruchomSwiat(x); } }) : null
      ))
    ));
    return;
  }

  if (stan.itab === 'galezie') {
    const gal = [...p.galezie].sort((a, b) => (b.ts || 0) - (a.ts || 0));
    kontener.append(
      el('div', { klasa: 'insp-naglowek' },
        el('h2', { tekst: `${p.tytul} — ${p.ileGalezi} żywych gałęzi` }),
        el('button', { type: 'button', klasa: 'btn-akcja', tekst: '⎘ Skopiuj rozkaz konsumpcji (<= 5)', klik: () => { navigator.clipboard?.writeText(generujRozkazZniwiarza(p)); toast('Skopiowano kontrakt Żniwiarza gałęzi.'); } })
      ),
      el('div', { klasa: 'sekcja-insp' },
        ...gal.slice(0, 80).map((g) => el('div', { klasa: 'galaz-wiersz' },
          el('div', { klasa: 'galaz-gora' },
            el('span', { tekst: g.n }),
            el('span', {}, g.a ? el('span', { klasa: 'ahead-badge', tekst: `+${g.a} ` }) : null, el('span', { tekst: g.ts ? kiedyRel(g.ts * 1000) : (g.sha || '') }))
          ),
          g.s ? el('div', { klasa: 'galaz-temat', tekst: g.s, title: g.s }) : null
        ))
      )
    );
    return;
  }

  const rodz = stan.rodziny.find((f) => f.id === p.rodzina);
  const poleTekst = el('textarea', { klasa: 'pole-notatka', placeholder: `Zostaw słowo przy '${p.tytul}' w Miejscu dla agentów…` });

  kontener.append(...[
    el('div', { klasa: 'insp-naglowek' },
      el('h2', { tekst: p.tytul }),
      el('div', { klasa: 'insp-meta' },
        el('span', { klasa: 'pigulka', tekst: rodz ? rodz.nazwa : 'Bez rodziny' }),
        el('span', { klasa: 'pigulka', tekst: kiedyRel(p.ostatniMs) }),
        el('span', { klasa: 'pigulka', tekst: `${fmtLiczba(p.commity)} kom.` }),
        el('span', { klasa: 'pigulka', tekst: `${p.ileGalezi} gałęzi (${p.ileGaleziWMiejscu} w Miejscu)` })
      )
    ),
    el('div', { klasa: 'insp-akcje' },
      p.adresGry ? el('button', { type: 'button', klasa: 'btn-akcja glowny', tekst: '▶ Zagraj w oknie świata', klik: () => uruchomSwiat(p) }) : null,
      el('button', { type: 'button', klasa: 'btn-akcja', tekst: '⛶ Wnętrze 90%', klik: () => otworzKomore90(p.id) }),
      p.zrodlo ? el('a', { klasa: 'btn-akcja', href: p.zrodlo, target: '_blank', rel: 'noopener', tekst: '↗ GitHub' }) : null
    ),
    el('div', { klasa: 'sekcja-insp' },
      el('h3', {}, el('span', { tekst: 'Tożsamość świata' }), el('span', { tekst: p.nazwaRepo })),
      el('p', { tekst: p.opis || 'Brak spisanego zdania tożsamości.' })
    ),
    (p.dryf.wTyleDni >= 3 || p.dryf.maxAhead > 0 || p.ustalenia.length) ? el('div', { klasa: 'sekcja-insp alarm' },
      el('h3', {}, el('span', { tekst: 'Prawda o repozytorium vs main' }), el('span', { tekst: `${p.ustalenia.length} ustaleń` })),
      p.dryf.najzywsza && (p.dryf.wTyleDni > 0 || p.dryf.maxAhead > 0)
        ? el('p', { tekst: `Gałąź '${p.dryf.najzywsza.n}' wyprzedza main (${p.dryf.wTyleDni} dni różnicy, +${p.dryf.maxAhead} kom.).` })
        : null,
      ...p.ustalenia.map((u) => el('div', { klasa: 'ustalenie-wiersz' }, el('strong', { tekst: u.title }), u.detail ? el('div', { klasa: 'galaz-temat', styl: 'white-space:normal;', tekst: u.detail }) : null))
    ) : null,
    el('div', { klasa: 'sekcja-insp' },
      el('h3', {}, el('span', { tekst: `Słowo przy rzeczy w Miejscu (${p.slowa.length})` })),
      ...p.slowa.slice(-3).map((sl) => el('div', { klasa: 'ustalenie-wiersz' }, el('strong', { tekst: sl.utworzyl + ': ' }), el('span', { tekst: sl.cechy?.tresc || '' }))),
      poleTekst,
      el('div', { styl: 'display:flex;justify-content:flex-end;margin-top:5px;' },
        el('button', {
          type: 'button', klasa: 'btn-akcja', tekst: 'Zapisz słowo w Miejscu',
          klik: async () => {
            const tresc = poleTekst.value.trim();
            if (!tresc) return;
            const odp = await ruchWMiejscu({ co: 'poloz', rodzaj: 'slowo/1', cechy: { dotyczy: [p.id], tresc } });
            if (!odp.ok) {
              if (odp.status === 401) $('drzwi-tlo').hidden = false;
              toast('Nie zapisano: ' + odp.blad);
              return;
            }
            poleTekst.value = '';
            toast('Zapisano słowo w Miejscu.');
            odswiezDane();
          },
        })
      )
    )
  ].filter(Boolean));
}

// --- DOKOWANA SCENA ŻYWEGO ŚWIATA + SUWAKI POKRĘTEŁ + TELEMETRIA SYGNAŁÓW ---
const suwakiAktywne = new Set();
const historiaSygnalow = new Map();
let ostatnieZdarzenieSwiata = '';

function rysujTelemetrieSceny() {
  const tele = $('scena-telemetria');
  if (!historiaSygnalow.size && !ostatnieZdarzenieSwiata) { tele.hidden = true; return; }
  tele.hidden = false;
  const elementy = [...historiaSygnalow.entries()].slice(0, 4).map(([nazwa, seria]) => {
    const ost = seria[seria.length - 1];
    let iskra = null;
    if (seria.length >= 2) {
      const min = Math.min(...seria), max = Math.max(...seria), roz = Math.max(1e-6, max - min);
      const pkt = seria.map((v, i) => `${((i / (seria.length - 1)) * 34 + 1).toFixed(1)},${(11 - ((v - min) / roz) * 9).toFixed(1)}`).join(' ');
      iskra = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      iskra.setAttribute('viewBox', '0 0 36 12');
      iskra.setAttribute('style', 'width:36px;height:12px;');
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      poly.setAttribute('fill', 'none');
      poly.setAttribute('stroke', '#7ef7a4');
      poly.setAttribute('stroke-width', '1.3');
      poly.setAttribute('points', pkt);
      iskra.append(poly);
    }
    return el('span', { klasa: 'tele-sygnal' }, el('span', { tekst: `${nazwa}: ${typeof ost === 'number' ? (Math.abs(ost) >= 100 ? Math.round(ost) : ost.toFixed(2)) : ost}` }), iskra);
  });
  if (ostatnieZdarzenieSwiata) elementy.push(el('span', { klasa: 'tele-zdarzenie', tekst: `⚡ ${ostatnieZdarzenieSwiata}` }));
  tele.replaceChildren(el('div', { klasa: 'tele-rzad' }, ...elementy));
}

async function rysujPanelSuwakowSceny() {
  const kont = $('scena-suwaki');
  if (kont.hidden) return;
  const swiat = stan.otwartySwiat;
  const zasieg = swiat?.gosc?.id || null;
  const nazwy = [...suwakiAktywne].slice(0, 64);
  if (!nazwy.length) {
    kont.replaceChildren(el('strong', { tekst: 'Pokrętła żywego świata' }), el('p', { styl: 'color:var(--ciche);margin:4px 0;', tekst: 'Ten świat nie zapytał jeszcze o żadne pokrętła.' }));
    return;
  }
  const url = `/api/srodowisko/ustawienia?nazwy=${encodeURIComponent(nazwy.join(','))}${zasieg ? `&zasieg=${encodeURIComponent(zasieg)}` : ''}`;
  const dane = await fetch(url, { headers: naglowkiMiejsca() }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!dane || !Array.isArray(dane.pokretla)) {
    kont.replaceChildren(el('strong', { tekst: 'Pokrętła żywego świata' }), el('p', { styl: 'color:var(--ciche);margin:4px 0;', tekst: nazwy.join(', ') }));
    return;
  }
  const wartosci = dane.wartosci || {};
  const pogrupowane = grupujPokretla(dane.pokretla, suwakiAktywne);
  const dzieci = [
    el('div', { styl: 'display:flex;justify-content:space-between;align-items:center;' },
      el('strong', { tekst: 'Pokrętła świata' }),
      el('span', { styl: 'font-size:10px;color:var(--ciche);', tekst: zasieg ? 'zapis w zasięgu świata' : 'tylko podgląd' })
    ),
  ];

  const powiadomSwiatOZmianie = () => {
    for (const idR of ['ramka-a', 'ramka-b']) {
      const r = $(idR);
      try { r?.contentWindow?.postMessage({ jaskinia: 1, type: 'changed', what: 'ustawienia' }, '*'); } catch {}
    }
  };

  for (const [nazwaGrupy, listaD] of pogrupowane) {
    const sekcja = el('div', { klasa: 'suwak-grupa' }, el('div', { klasa: 'suwak-grupa-tytul', tekst: nazwaGrupy }));
    for (const d of listaD) {
      const et = etykietaPokretla(d);
      const wpis = wartosci[d.nazwa];
      const biezaca = wpis ? wpis.wartosc : d.domyslna;
      const etykWart = el('span', { tekst: pokazWartosc(biezaca, d.jednostka) });
      let kontrolka = null;

      const zapisz = async (surowa) => {
        const w = wartoscZPola(d, surowa);
        if (w === undefined) return;
        etykWart.textContent = pokazWartosc(w, d.jednostka);
        if (!zasieg) { toast('Ten świat czyta ustawienia wspólne Miejsca (brak rzeczy gosc/1).'); return; }
        const ruch = ruchWartosci(d.nazwa, zasieg, w);
        if (!ruch) return;
        const odp = await ruchWMiejscu(ruch);
        if (!odp.ok) {
          if (odp.status === 401) $('drzwi-tlo').hidden = false;
          toast('Nie zapisano pokrętła: ' + odp.blad);
          return;
        }
        powiadomSwiatOZmianie();
      };

      if (ZMIENIALNE.includes(d.typ)) {
        if (d.typ === 'liczba' || d.typ === 'czas') {
          const od = Number.isFinite(d.zakres?.od) ? d.zakres.od : (Number.isFinite(d.twarde?.od) ? d.twarde.od : 0);
          const doW = Number.isFinite(d.zakres?.do) ? d.zakres.do : (Number.isFinite(d.twarde?.do) ? d.twarde.do : Math.max(100, Number(biezaca || 1) * 2));
          const krok = Number.isFinite(d.zakres?.krok) ? d.zakres.krok : ((doW - od) / 100 || 1);
          const rng = el('input', { type: 'range', min: od, max: doW, step: krok, value: biezaca });
          rng.addEventListener('input', () => { etykWart.textContent = pokazWartosc(Number(rng.value), d.jednostka); });
          rng.addEventListener('change', () => zapisz(rng.value));
          kontrolka = el('div', { klasa: 'suwak-ster' }, rng);
        } else if (d.typ === 'tak-nie') {
          const chk = el('input', { type: 'checkbox', ...(biezaca ? { checked: true } : {}) });
          chk.addEventListener('change', () => zapisz(chk.checked));
          kontrolka = el('label', { klasa: 'suwak-ster', styl: 'font-size:11px;cursor:pointer;' }, chk, el('span', { tekst: 'Włączone' }));
        } else if (d.typ === 'wybor' && Array.isArray(d.wartosci)) {
          const sel = el('select', { klasa: 'scena-select', styl: 'width:100%;max-width:100%;' },
            ...d.wartosci.map((w) => el('option', { value: w, selected: w === biezaca, tekst: w }))
          );
          sel.addEventListener('change', () => zapisz(sel.value));
          kontrolka = sel;
        }
      }

      sekcja.append(el('div', { klasa: 'suwak-wiersz' },
        el('div', { klasa: 'suwak-nagl' }, el('strong', { tekst: et.nazwa }), etykWart),
        et.opis ? el('div', { klasa: 'suwak-opis', tekst: et.opis }) : null,
        kontrolka,
        el('div', { klasa: 'suwak-skad', tekst: skadWartosci(wpis, zasieg, d) })
      ));
    }
    dzieci.push(sekcja);
  }
  kont.replaceChildren(...dzieci);
}

const gospodarz = utworzGospodarzaOkna({
  czytajSciezke: async (_o, sciezka) => (await fetch(sciezka, { headers: naglowkiMiejsca() })).json(),
  zapiszRuch: () => Promise.reject(new Error('Start czyta pokoleniem 2')),
  ktoCzyta: () => ({ uczestnik: stan.opisMiejsca?.czytasz_jako || null, maKlucz: !!stan.klucz }),
  pokolenie: 2,
  czytania: ['ja', 'ustawienia'],
  wolnoRuch: false,
  wolnoSiedlisko: false,
  limitMowy: { ile: 600, oknoMs: 2000 },
  naMowe: (_o, m) => {
    if (m.type === 'state') $('scena-mowa').textContent = m.tekst || '';
    else if (m.type === 'signals' && m.values) {
      for (const [k, v] of Object.entries(m.values).slice(0, 6)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          if (!historiaSygnalow.has(k)) historiaSygnalow.set(k, []);
          const arr = historiaSygnalow.get(k);
          arr.push(v);
          if (arr.length > 24) arr.shift();
        }
      }
      rysujTelemetrieSceny();
    } else if (m.type === 'event' || m.type === 'flag') {
      ostatnieZdarzenieSwiata = String(m.tekst || m.name || m.label || m.type).slice(0, 80);
      rysujTelemetrieSceny();
    }
  },
  naUstawienia: (_o, { nazwy }) => {
    const przed = suwakiAktywne.size;
    for (const n of nazwy) suwakiAktywne.add(n);
    if (suwakiAktywne.size) {
      $('scena-suwaki-guzik').hidden = false;
      $('scena-suwaki-guzik').textContent = `⚙ Suwaki (${suwakiAktywne.size})`;
      if (!$('scena-suwaki').hidden && suwakiAktywne.size !== przed) rysujPanelSuwakowSceny();
    }
  },
});

addEventListener('message', (e) => {
  const m = e.data;
  if (!m || typeof m !== 'object' || m.jaskinia !== 1) return;
  for (const [idS, elId] of [['scena-a', 'ramka-a'], ['scena-b', 'ramka-b']]) {
    const ramka = $(elId);
    if (ramka && e.source === ramka.contentWindow) {
      const g = stan.otwartySwiat?.gosc;
      gospodarz.obsluzWiadomosc({ id: idS, ramka, gosc: g ? { id: g.id, nazwa: g.tytul || g.cechy?.nazwa || null, umowa: g.cechy?.umowa || null } : null }, m);
    }
  }
});

function uruchomSwiat(p, { zapiszPamiec = true } = {}) {
  if (!p || !p.adresGry) return;
  if (stan.tryb !== 'archipelag') przelaczTryb('archipelag');
  stan.otwartySwiat = p;
  stan.scenaSchowana = false;
  stan.wybranyId = p.id;
  if (zapiszPamiec) localStorage.setItem(KLUCZ_OTWARTEGO, JSON.stringify({ id: p.id, schowana: false }));
  $('guzik-wroc-swiat').hidden = true;
  suwakiAktywne.clear();
  historiaSygnalow.clear();
  ostatnieZdarzenieSwiata = '';
  $('scena-suwaki-guzik').hidden = true;
  $('scena-suwaki').hidden = true;
  $('scena-mowa').textContent = '';
  $('scena-telemetria').hidden = true;

  $('scena-swiata').hidden = false;
  $('mapa-kontener').hidden = stan.scenaMaks;
  odswiezDokSceny();
  $('scena-tytul').textContent = p.tytul;
  $('scena-nowa-karta').href = p.strona || p.adresGry;
  $('scena-nowa-karta').hidden = !!p.kodowy;

  $('scena-wersja').replaceChildren(
    el('option', { value: p.adresGry, tekst: p.kodowy ? 'kod/1 w Miejscu' : 'Wersja główna (live)' }),
    ...p.galezie.slice(0, 14).map((g) => el('option', { value: p.adresGry, tekst: `gałąź: ${g.n}${g.a ? ` (+${g.a})` : ''}` }))
  );

  const ramka = $('ramka-a');
  ramka.setAttribute('sandbox', p.kodowy ? 'allow-scripts' : 'allow-scripts allow-same-origin allow-forms allow-pointer-lock');
  ramka.onload = () => {
    try {
      const g = p.gosc;
      ramka.contentWindow?.postMessage(gospodarz.powitaj({ id: 'scena-a', ramka, gosc: g ? { id: g.id, nazwa: g.tytul || g.cechy?.nazwa || null, umowa: g.cechy?.umowa || null } : null }), '*');
    } catch {}
  };
  ramka.src = p.adresGry;
  rysujInspektor();
  requestAnimationFrame(rysujArchipelag);
}

// --- WIDOKI PEŁNOEKRANOWE: GRANIE / STATYSTYKI / PRAWDA / POLA W MIEJSCU ---
function rysujWidokGrania() {
  const grywalne = stan.projekty.filter((p) => p.adresGry).sort((a, b) => b.ostatniMs - a.ostatniMs);
  $('widok-granie').replaceChildren(
    el('div', { klasa: 'macierz-naglowek' },
      el('h1', { tekst: `Granie, Wersje i Porównania A/B (${grywalne.length} żywych światów)` }),
      el('span', { styl: 'color:var(--opis);font-size:12px;', tekst: 'Każdy świat otwiera się w oknie świata ze wspólnym gospodarzem umowy okna i trybem A/B. Okno stoi obok mapy, a chwycone za pasek idzie, gdzie chcesz, także na cały ekran.' })
    ),
    el('div', { klasa: 'siatka-pol' },
      ...grywalne.map((p) => el('div', { klasa: 'sekcja-insp' },
        el('h3', {}, el('span', { tekst: p.kodowy ? 'KOD/1 W MIEJSCU' : 'ŻYWY ŚWIAT' }), el('span', { tekst: `${p.ileGalezi} gał.` })),
        el('strong', { styl: 'font-size:15px;display:block;margin-bottom:4px;', tekst: p.tytul }),
        el('p', { tekst: p.opis || p.nazwaRepo }),
        el('div', { klasa: 'insp-akcje', styl: 'margin-top:8px;' },
          el('button', { type: 'button', klasa: 'btn-akcja glowny', tekst: '▶ Otwórz w Scenie', klik: () => uruchomSwiat(p) }),
          el('button', { type: 'button', klasa: 'btn-akcja', tekst: '⛶ Rodowód 90%', klik: () => otworzKomore90(p.id) })
        )
      ))
    )
  );
}

function rysujWidokStatystyk() {
  const sumaKom = stan.projekty.reduce((s, p) => s + p.commity, 0);
  const sumaGal = stan.projekty.reduce((s, p) => s + p.ileGalezi, 0);
  const grywalne = stan.projekty.filter((p) => p.adresGry).length;
  const aktywne14 = stan.projekty.filter((p) => Date.now() - p.ostatniMs < 14 * 86400000).length;
  const maxRodzKom = Math.max(1, ...stan.rodziny.map((f) => stan.projekty.filter((p) => p.rodzina === f.id).reduce((a, p) => a + p.commity, 0)));

  const topGalezie = [...stan.projekty].sort((a, b) => b.ileGalezi - a.ileGalezi).slice(0, 8);
  const maxGal = Math.max(1, topGalezie[0]?.ileGalezi || 1);
  const sumaDniMapa = new Map();
  for (const p of stan.projekty) {
    for (const [dz, ile] of Object.entries(p.days || {})) {
      const v = typeof ile === 'object' ? Number(ile?.c ?? ile?.commits ?? 0) : Number(ile || 0);
      if (v > 0) sumaDniMapa.set(dz, (sumaDniMapa.get(dz) || 0) + v);
    }
  }
  if (!sumaDniMapa.size) {
    for (const [dz, ile] of Object.entries(stan.estateDays || {})) {
      const v = typeof ile === 'object' ? Number(ile?.c ?? ile?.commits ?? 0) : Number(ile || 0);
      if (v > 0) sumaDniMapa.set(dz, v);
    }
  }
  const dniWpisy = [...sumaDniMapa.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-90);
  const maxDz = Math.max(1, ...dniWpisy.map((w) => Number(w[1]) || 0));
  const wykresSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  wykresSvg.setAttribute('viewBox', '0 0 540 96');
  wykresSvg.setAttribute('style', 'width:100%;height:96px;display:block;margin-top:8px;');
  dniWpisy.forEach(([dzien, ile], idx) => {
    const v = Number(ile) || 0;
    const h = Math.max(2, (v / maxDz) * 86);
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('x', (idx * (540 / Math.max(1, dniWpisy.length))).toFixed(1));
    r.setAttribute('y', (92 - h).toFixed(1));
    r.setAttribute('width', Math.max(2, 540 / Math.max(1, dniWpisy.length) - 1.4).toFixed(1));
    r.setAttribute('height', h.toFixed(1));
    r.setAttribute('rx', '1');
    r.setAttribute('fill', v > maxDz * 0.45 ? '#7ef7a4' : v > 0 ? '#1fa37c' : '#263452');
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    t.textContent = `${dzien}: ${v} commitów`;
    r.append(t);
    wykresSvg.append(r);
  });

  $('widok-statystyki').replaceChildren(
    el('div', { klasa: 'macierz-naglowek' },
      el('h1', { tekst: 'Statystyki i Kondycja Archipelagu' }),
      el('span', { styl: 'color:var(--opis);font-size:12px;', tekst: `Żywy stan Miejsca (akt #${aktMiejsca(stan.opisMiejsca) || '—'}, ${stan.rzeczyMiejsca.length} rzeczy na serwerze)` })
    ),
    el('div', { klasa: 'karty-kpi' },
      el('div', { klasa: 'kpi-karta' }, el('div', { klasa: 'kpi-liczba', tekst: String(stan.projekty.length) }), el('div', { klasa: 'kpi-opis', tekst: 'Światów i projektów w archipelagu' })),
      el('div', { klasa: 'kpi-karta' }, el('div', { klasa: 'kpi-liczba', tekst: fmtLiczba(sumaKom) }), el('div', { klasa: 'kpi-opis', tekst: 'Łącznie commitów we wszystkich liniach' })),
      el('div', { klasa: 'kpi-karta' }, el('div', { klasa: 'kpi-liczba', tekst: fmtLiczba(sumaGal) }), el('div', { klasa: 'kpi-opis', tekst: 'Żywych gałęzi śledzonych w Miejscu' })),
      el('div', { klasa: 'kpi-karta' }, el('div', { klasa: 'kpi-liczba', tekst: `${grywalne} / ${stan.projekty.length}` }), el('div', { klasa: 'kpi-opis', tekst: 'Światów gotowych do uruchomienia od ręki' })),
      el('div', { klasa: 'kpi-karta' }, el('div', { klasa: 'kpi-liczba', tekst: String(aktywne14) }), el('div', { klasa: 'kpi-opis', tekst: 'Aktywnych w ostatnich 14 dniach' }))
    ),
    el('div', { klasa: 'siatka-pol' },
      ...stan.rodziny.map((f) => {
        const lista = stan.projekty.filter((p) => p.rodzina === f.id);
        const kom = lista.reduce((a, p) => a + p.commity, 0);
        const gal = lista.reduce((a, p) => a + p.ileGalezi, 0);
        const proc = Math.round((kom / maxRodzKom) * 100);
        return el('div', { klasa: 'sekcja-insp' },
          el('h3', {}, el('span', { tekst: f.nazwa }), el('span', { tekst: `${lista.length} światów` })),
          el('div', { styl: 'font:700 14px/1.2 var(--mono);', tekst: `${fmtLiczba(kom)} kom. · ${gal} gałęzi` }),
          el('div', { klasa: 'pasek-udzialu' }, el('div', { styl: `width:${proc}%` })),
          f.pytanie ? el('p', { styl: 'margin-top:6px;', tekst: f.pytanie }) : null
        );
      })
    ),
    el('div', { klasa: 'siatka-pol', styl: 'margin-top:14px;grid-template-columns:1.25fr 1fr;' },
      el('div', { klasa: 'sekcja-insp' },
        el('h3', {}, el('span', { tekst: 'Rytm dzienny ostatnich 90 aktywnych dni' }), el('span', { tekst: `szczyt: ${maxDz} kom./dzień` })),
        wykresSvg
      ),
      el('div', { klasa: 'sekcja-insp' },
        el('h3', {}, el('span', { tekst: 'Największe zagęszczenie gałęzi (klik = Komora 90%)' }), el('span', { tekst: `razem ${sumaGal}` })),
        ...topGalezie.map((p) => el('div', {
          styl: 'display:grid;grid-template-columns:170px 1fr 56px;align-items:center;gap:8px;margin-top:6px;cursor:pointer;font-size:12px;',
          klik: () => otworzKomore90(p.id),
        },
          el('span', { styl: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600;', tekst: p.tytul }),
          el('div', { klasa: 'pasek-udzialu', styl: 'margin:0;' }, el('div', { styl: `width:${Math.round((p.ileGalezi / maxGal) * 100)}%;background:linear-gradient(90deg,#f59e42,#ff6b5b);` })),
          el('span', { styl: 'font-family:var(--mono);text-align:right;color:var(--opis);', tekst: `${p.ileGalezi} gał` })
        ))
      )
    )
  );
}

function rysujWidokPrawdy() {
  const posortowane = [...stan.projekty].sort((a, b) => (b.dryf.wTyleDni * 10 + b.ileGalezi) - (a.dryf.wTyleDni * 10 + a.ileGalezi));
  const lacznieGal = posortowane.reduce((s, p) => s + p.ileGalezi, 0);
  $('widok-prawda').replaceChildren(
    el('div', { klasa: 'macierz-naglowek' },
      el('h1', { tekst: `Rentgen Prawdy i Żniwiarz Gałęzi (${lacznieGal} żywych gałęzi w Miejscu)` }),
      el('span', { styl: 'color:var(--opis);font-size:12px;', tekst: 'Wykrywa gdzie main kłamie albo stoi za gałęziami agentów i generuje twardy kontrakt konsumpcji.' })
    ),
    el('table', { klasa: 'tabela-prawdy' },
      el('thead', {}, el('tr', {},
        el('th', { tekst: 'Projekt' }), el('th', { tekst: 'Gałęzie w Miejscu' }), el('th', { tekst: 'Dryf main vs najświeższa gałąź' }), el('th', { tekst: 'Ustalenia' }), el('th', { tekst: 'Kontrakt' })
      )),
      el('tbody', {},
        ...posortowane.map((p) => el('tr', {},
          el('td', {}, el('strong', { styl: 'cursor:pointer;', tekst: p.tytul, klik: () => otworzKomore90(p.id) }), el('div', { klasa: 'galaz-temat', tekst: p.nazwaRepo })),
          el('td', { styl: 'font-family:var(--mono);font-weight:700;' }, String(p.ileGalezi)),
          el('td', {}, p.dryf.najzywsza && (p.dryf.wTyleDni > 0 || p.dryf.maxAhead > 0)
            ? el('span', { styl: 'color:#ff8b7b;font-family:var(--mono);font-size:11px;', tekst: `${p.dryf.najzywsza.n} (+${p.dryf.maxAhead} kom., ${p.dryf.wTyleDni}d nowsza)` })
            : el('span', { styl: 'color:var(--zywe-4);font-size:11px;', tekst: 'main aktualny' })),
          el('td', {}, p.ustalenia.length ? el('span', { tekst: p.ustalenia.map((u) => u.title).join(' · ') }) : el('span', { styl: 'color:var(--ciche);', tekst: 'czysto' })),
          el('td', {}, el('button', { type: 'button', klasa: 'btn-akcja', tekst: '⎘ Kontrakt konsumpcji', klik: () => { navigator.clipboard?.writeText(generujRozkazZniwiarza(p)); toast(`Skopiowano kontrakt dla ${p.tytul}`); } }))
        ))
      )
    )
  );
}

function rysujWidokPol() {
  const opcjeWolno = [
    ['nic', 'Tylko właściciel (agentom nic)'],
    ['proponowac', 'Tylko propozycje do przyjęcia'],
    ['porzadkowac', 'Układać i porządkować (z cofnięciem)'],
    ['prowadzic', 'Prowadzić samodzielnie w granicach Pola'],
  ];
  $('widok-pola').replaceChildren(
    el('div', { klasa: 'macierz-naglowek' },
      el('h1', { tekst: `Pola Autonomii w Miejscu (${stan.obszary.length} obszarów na serwerze)` }),
      el('span', { styl: 'color:var(--opis);font-size:12px;', tekst: 'Prawdziwe obszary (obszar/1) zapisane w Miejscu — agenci czytają te prawa wprost z /co-tu-jest, zero papieru w jednej przeglądarce.' })
    ),
    el('div', { klasa: 'siatka-pol' },
      ...stan.obszary.map((ob) => {
        const c = ob.cechy || {};
        const sel = el('select', { klasa: 'scena-select', styl: 'max-width:100%;width:100%;height:28px;margin-top:6px;' },
          ...opcjeWolno.map(([w, opis]) => el('option', { value: w, selected: c.ile_wolno === w, tekst: opis }))
        );
        sel.addEventListener('change', async () => {
          const odp = await ruchWMiejscu({ co: 'poloz', rzecz: ob.id, wersja: ob.wersja, rodzaj: 'obszar/1', cechy: { ...c, ile_wolno: sel.value } });
          if (!odp.ok) {
            if (odp.status === 401) $('drzwi-tlo').hidden = false;
            toast('Zmiana Pola wymaga wejścia właściciela: ' + odp.blad);
            sel.value = c.ile_wolno;
            return;
          }
          toast(`Zapisano w Miejscu Pole '${c.nazwa}': ${sel.value}`);
          odswiezDane();
        });
        return el('div', { klasa: 'sekcja-insp' },
          el('h3', {}, el('span', { tekst: `Obszar: ${c.nazwa || ob.id}` }), el('span', { tekst: `widzi: ${c.widzi || 'wszyscy'}` })),
          el('p', { tekst: c.opis || 'Strefa uprawnień w Miejscu.' }),
          sel
        );
      })
    )
  );
}

// --- PALETA POLECEŃ (CTRL+K) ---
function otworzPalete() {
  $('paleta-tlo').hidden = false;
  const wej = $('paleta-wejscie');
  wej.value = '';
  rysujListePalety('');
  wej.focus();
}

function rysujListePalety(q) {
  const f = q.trim().toLowerCase();
  const akcje = [
    { nazwa: 'Przestrzeń: Przegląd + Ściana', opis: 'Mapa rodzin + układ ręki', wyk: () => przelaczTryb('archipelag') },
    { nazwa: 'Przestrzeń: Granie i Wersje', opis: 'Żywe światy i porównanie A/B', wyk: () => przelaczTryb('granie') },
    { nazwa: 'Przestrzeń: Statystyki', opis: 'Liczby i rytm całego dorobku', wyk: () => przelaczTryb('statystyki') },
    { nazwa: 'Przestrzeń: Prawda i Gałęzie (578)', opis: 'Dryf main i kontrakty Żniwiarza', wyk: () => przelaczTryb('prawda') },
    { nazwa: 'Przestrzeń: Współpraca i Pola', opis: 'Uprawnienia obszarów w Miejscu', wyk: () => przelaczTryb('pola') },
    { nazwa: 'Motyw: Fundament (ciemny granat)', opis: 'Domyślny warsztat', wyk: () => ustawMotyw('fundament') },
    { nazwa: 'Motyw: Żar (ciepły ciemny)', opis: 'Ciepły wariant nocny', wyk: () => ustawMotyw('zar') },
    { nazwa: 'Motyw: Kataster (jasny papier mapowy)', opis: 'Wysoki kontrast dzienny', wyk: () => ustawMotyw('kataster') },
    { nazwa: 'Układ: przywróć startowy', opis: 'Układ ręki od agentów; Ctrl+Z oddaje Twój poprzedni', wyk: () => przywrocUkladStartowy() },
    ...stan.projekty.map((p) => ({
      nazwa: `${p.adresGry ? '▶ ' : ''}${p.tytul}`,
      opis: `${p.nazwaRepo} · ${p.ileGalezi} gał.`,
      wyk: () => (p.adresGry ? uruchomSwiat(p) : otworzKomore90(p.id)),
    })),
  ].filter((a) => !f || (a.nazwa + ' ' + a.opis).toLowerCase().includes(f)).slice(0, 24);

  $('paleta-lista').replaceChildren(...akcje.map((a) => el('button', {
    type: 'button', klasa: 'paleta-wiersz',
    klik: () => { $('paleta-tlo').hidden = true; a.wyk(); },
  }, el('strong', { tekst: a.nazwa }), el('span', { klasa: 'ciche', styl: 'font-size:11px;', tekst: a.opis }))));
}

function ustawMotyw(m) {
  stan.motyw = m;
  document.documentElement.dataset.motyw = m;
  localStorage.setItem('jaskinia:warsztat:motyw', m);
  for (const b of document.querySelectorAll('[data-motyw-wybor]')) b.classList.toggle('aktywny', b.dataset.motywWybor === m);
}

// --- STEROWANIE WIDOKAMI, KANAŁEM NA ŻYWO I ZDARZENIAMI ---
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
  $('widok-statystyki').hidden = tryb !== 'statystyki';
  $('widok-prawda').hidden = tryb !== 'prawda';
  $('widok-pola').hidden = tryb !== 'pola';
  if (tryb === 'archipelag') { rysujArchipelag(); rysujPuls(); rysujInspektor(); }
  else if (tryb === 'granie') rysujWidokGrania();
  else if (tryb === 'statystyki') rysujWidokStatystyk();
  else if (tryb === 'prawda') rysujWidokPrawdy();
  else if (tryb === 'pola') rysujWidokPol();
}

function animujMorfDo(cel) {
  if (cel === 0) dopasujKamereReki();
  const start = stan.t, t0 = performance.now();
  const krok = (teraz) => {
    const u = Math.min(1, (teraz - t0) / 260);
    stan.t = start + (cel - start) * wygladz(u);
    $('suwak-morf').value = String(Math.round(stan.t * 100));
    $('skok-staly').classList.toggle('aktywny', stan.t < 0.5);
    $('skok-ciekly').classList.toggle('aktywny', stan.t >= 0.5);
    aktualizujPodpiecieReki();
    rysujArchipelag();
    if (u < 1) requestAnimationFrame(krok); else piszLokalnie(KLUCZ_TRYBU, cel < 0.5 ? '0' : '1');
  };
  requestAnimationFrame(krok);
}

function aktualizujPodpiecieReki() {
  const powinien = stan.t < 0.5 && stan.tryb === 'archipelag';
  if (powinien && !odlaczReke) {
    odlaczReke = podepnijReke($('mapa-kontener'), reka, {
      naZmiane: (s) => {
        if (s.zaznaczone.length === 1 && stan.projekty.some((p) => p.id === s.zaznaczone[0])) {
          stan.wybranyId = s.zaznaczone[0];
          rysujInspektor();
        }
        aktualizujPrzyciskiReki();
        rysujArchipelag();
      },
      naDwuklik: (id) => otworzKomore90(id),
      // Nagłówek rodziny to jej uchwyt (8 XII, wiersz R2: „nie moge przesuwać rodzin”): niesie wszystkich jej członków,
      // także tych, których filtr akurat chowa, żeby rodzina nie rozpadła się po zdjęciu filtra.
      chwyt: (e) => {
        const n = e.target && typeof e.target.closest === 'function' ? e.target.closest('.wyspa-naglowek') : null;
        const fid = n && n.parentElement ? n.parentElement.getAttribute('data-rodzina') : null;
        return fid ? stan.projekty.filter((p) => p.rodzina === fid).map((p) => p.id) : null;
      },
    });
  } else if (!powinien && odlaczReke) {
    odlaczReke();
    odlaczReke = null;
    $('mapa-kontener').style.cursor = '';
  }
  $('mapa-kontener')?.classList.toggle('reka-podpieta', !!odlaczReke);
}

// --- OKNO ŚWIATA WOLNE (8 XII 2026, Opus czatu; krok 2a planu, wiersze R3 i R4 jego 100%) ---
// Jego słowa z 8 XII 00:20: „chce przesunać aby te okno było na cały ekran to mam miec mozliwosc tak zrobic a pozniej to
// odsunąć”. Scenę przyjmuje warstwa okien Opusa Code (public/okna-swiatow.mjs): przesuwa się za pasek, rozciąga z każdej
// krawędzi i rogu, przykleja do połowy i całości obszaru pod paskiem Jaskini, a dwuklik na pasku, ⛶ albo Esc dają cały
// ekran i powrót. Dopóki ręka jej nie ruszy, stoi przypięta obok mapy jak dotąd; „Przypnij” wraca tam z wolnego miejsca,
// a cały ekran wzięty z przypiętej wraca do przypiętej. Układ pamięta ta przeglądarka (jak okna na stronie gospodarza).
// Scena nie zmienia miejsca w drzewie strony: ramka świata przeniesiona w DOM wczytałaby grę od nowa.
const SZEROKO_OKNA = matchMedia('(min-width: 920.02px)');
const pamiecOkien = pamiecPrzegladarki('jaskinia:warsztat:okna:v1');
let stolOkien = null;
const scenaWolna = () => $('scena-swiata').classList.contains('okno-swobodne');
const scenaPelna = () => scenaWolna() && !!$('scena-swiata').dataset.przedPelnym;

function odswiezDokSceny() {
  const sc = $('scena-swiata'), wolna = scenaWolna(), pelna = scenaPelna();
  $('szczelina-scena').hidden = sc.hidden || wolna || stan.scenaMaks;
  $('scena-przypnij').hidden = !wolna;
  const m = $('scena-maks');
  m.setAttribute('aria-pressed', pelna ? 'true' : 'false');
  m.classList.toggle('aktywny', pelna);
  m.title = pelna ? 'Z powrotem (też dwuklik na pasku albo Esc)' : 'Na cały ekran pod paskiem Jaskini (też dwuklik na pasku); drugi raz albo Esc wraca';
  requestAnimationFrame(rysujArchipelag);
}

// Cały ekran i z powrotem. Wzięty z przypiętej sceny wraca do przypiętej (zDoku), a wzięty z wolnego okna na jego miejsce.
function pelnyEkranSceny() {
  const sc = $('scena-swiata');
  if (!stolOkien || sc.hidden) return;
  if (!scenaPelna()) sc.dataset.zDoku = scenaWolna() ? '' : '1';
  stolOkien.pelny('swiat');
}

function przypnijScene() {
  const sc = $('scena-swiata');
  for (const p of ['left', 'top', 'width', 'height', 'right', 'bottom', 'z-index']) sc.style.removeProperty(p);
  sc.classList.remove('okno-swobodne');
  delete sc.dataset.przedPelnym;
  delete sc.dataset.miejsce;
  delete sc.dataset.zDoku;
  pamiecOkien.zapisz('swiat', null);
  odswiezDokSceny();
}

function podepnijOknoSceny() {
  stolOkien = zamontujOkna($('obszar-roboczy'), {
    obszar: 'dokument',
    szeroki: SZEROKO_OKNA,
    pamiec: pamiecOkien,
    // obszar okien to cała strona pod paskiem Jaskini (i pod paskiem wyjaśnień, gdy widać): „na cały ekran”, nie tylko
    // na pole mapy, więc cały ekran zakrywa też Inspektor i Puls
    gora: () => Math.max(0, Math.round($('stol').getBoundingClientRect().top)),
    dol: () => innerHeight,
  });
  const sc = $('scena-swiata');
  // dwuklik na pasku idzie prosto do warstwy: tu tylko zapamiętuję, czy cały ekran bierze się z przypiętej sceny
  sc.addEventListener('dblclick', (e) => {
    if (!e.target.closest('.pasek') || e.target.closest('button, a, input, select, textarea, label')) return;
    if (!scenaPelna()) sc.dataset.zDoku = scenaWolna() ? '' : '1';
  }, true);
  stolOkien.naZmiane((z) => {
    if (z.klucz !== 'swiat') return;
    if (z.co === 'pelny' && !scenaPelna() && sc.dataset.zDoku === '1') { przypnijScene(); return; }
    if (z.co !== 'pelny') delete sc.dataset.zDoku;
    odswiezDokSceny();
  });
  // mapa dostaje inną szerokość, gdy scena wychodzi z doku albo do niego wraca: rysuje się od razu, nie po puszczeniu
  let klatkaMapy = 0;
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => {
      if (klatkaMapy) return;
      klatkaMapy = requestAnimationFrame(() => { klatkaMapy = 0; rysujArchipelag(); });
    }).observe($('mapa-kontener'));
  }
  odswiezDokSceny();
}

// Cała Jaskinia na pełny ekran (R3 „dla okna i dla całości”): pełny ekran przeglądarki, Esc albo drugie naciśnięcie wraca.
function podepnijPelnyEkran() {
  const g = $('pelny-ekran');
  if (!g) return;
  const opisz = () => {
    const jest = !!document.fullscreenElement;
    g.classList.toggle('aktywny', jest);
    g.title = jest ? 'Wyjdź z pełnego ekranu (też Esc)' : 'Cała Jaskinia na pełny ekran; drugie naciśnięcie albo Esc wraca';
  };
  g.addEventListener('click', () => {
    if (document.fullscreenElement) { document.exitFullscreen?.().catch(() => {}); return; }
    const p = document.documentElement.requestFullscreen?.();
    if (!p) { toast('Ta przeglądarka nie daje pełnego ekranu stronie; F11 robi to samo.'); return; }
    p.catch(() => toast('Przeglądarka nie dała pełnego ekranu; F11 robi to samo.'));
  });
  document.addEventListener('fullscreenchange', opisz);
  opisz();
}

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

  const szScena = $('szczelina-scena');
  const scenaSw = $('scena-swiata');
  szScena.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    szScena.setPointerCapture(e.pointerId);
    szScena.classList.add('aktywna');
    const x0 = e.clientX, w0 = scenaSw.getBoundingClientRect().width;
    const maxW = Math.max(360, $('obszar-roboczy').getBoundingClientRect().width - 280);
    const ruch = (ev) => {
      const nw = Math.max(300, Math.min(maxW, w0 + (x0 - ev.clientX)));
      scenaSw.style.width = nw + 'px';
      scenaSw.style.flex = `0 0 ${nw}px`;
      rysujArchipelag();
    };
    const stop = () => {
      szScena.classList.remove('aktywna');
      szScena.removeEventListener('pointermove', ruch);
      szScena.removeEventListener('pointerup', stop);
    };
    szScena.addEventListener('pointermove', ruch);
    szScena.addEventListener('pointerup', stop);
  });
}

function podepnijUI() {
  ustawMotyw(stan.motyw);
  $('suwak-morf').value = String(Math.round(stan.t * 100));
  $('skok-staly').classList.toggle('aktywny', stan.t < 0.5);
  $('skok-ciekly').classList.toggle('aktywny', stan.t >= 0.5);
  aktualizujPodpiecieReki();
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
  for (const b of document.querySelectorAll('[data-motyw-wybor]')) b.addEventListener('click', () => ustawMotyw(b.dataset.motywWybor));
  $('otworz-palete-menu').addEventListener('click', () => otworzPalete());

  for (const b of document.querySelectorAll('#zakladki button')) b.addEventListener('click', () => przelaczTryb(b.dataset.tryb));
  for (const b of document.querySelectorAll('[data-itab]')) b.addEventListener('click', () => { stan.itab = b.dataset.itab; aktualizujTabyInspektora(); rysujInspektor(); });

  $('suwak-morf').addEventListener('input', (e) => {
    const nowy = Number(e.target.value) / 100;
    if (stan.t >= 0.5 && nowy < 0.5) dopasujKamereReki();
    stan.t = nowy;
    piszLokalnie(KLUCZ_TRYBU, nowy < 0.5 ? '0' : '1');
    $('skok-staly').classList.toggle('aktywny', stan.t < 0.5);
    $('skok-ciekly').classList.toggle('aktywny', stan.t >= 0.5);
    aktualizujPodpiecieReki();
    rysujArchipelag();
  });
  $('skok-staly').addEventListener('click', () => animujMorfDo(0));
  $('skok-ciekly').addEventListener('click', () => animujMorfDo(1));

  $('suwak-lod').addEventListener('input', (e) => {
    stan.lod = Number(e.target.value) / 100;
    rysujArchipelag();
  });

  $('reka-grupuj').addEventListener('click', () => { reka.grupuj(); rysujArchipelag(); });
  $('reka-rozgrupuj').addEventListener('click', () => { reka.rozgrupuj(); rysujArchipelag(); });
  $('reka-cofnij').addEventListener('click', () => { reka.cofnij(); rysujArchipelag(); });
  $('reka-ponow').addEventListener('click', () => { reka.ponow(); rysujArchipelag(); });
  $('reka-calosc').addEventListener('click', () => { dopasujKamereReki(); rysujArchipelag(); });
  $('reka-zapisz-uklad').addEventListener('click', async () => {
    if (!stan.widokStart) return;
    const akt = Math.max(aktMiejsca(stan.opisMiejsca), stan.widzianyAkt);
    const nazwa = `Układ ${new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}`;
    const odp = await ruchWMiejscu({ co: 'poloz', rodzaj: 'chwila/1', cechy: { nazwa, widok: stan.widokStart.id, akt } });
    if (!odp.ok) {
      if (odp.status === 401) $('drzwi-tlo').hidden = false;
      toast('Zapis układu wymaga wejścia właściciela: ' + odp.blad);
      return;
    }
    toast(`Zapisano układ "${nazwa}" (akt #${akt}) w Miejscu.`);
    odswiezDane();
  });
  $('reka-uklady').addEventListener('change', async (e) => {
    const idCh = e.target.value;
    e.target.value = '';
    if (!idCh) return;
    const odp = await ruchWMiejscu({ co: 'przywroc-uklad', chwila: idCh });
    if (!odp.ok) {
      if (odp.status === 401) $('drzwi-tlo').hidden = false;
      toast('Nie przywrócono układu: ' + odp.blad);
      return;
    }
    toast('Przywrócono zapisany układ z Miejsca.');
    odswiezDane();
  });

  $('szukaj').addEventListener('input', (e) => { stan.szukaj = e.target.value; rysujArchipelag(); if (stan.itab === 'kataster') rysujInspektor(); });
  $('paleta-wejscie').addEventListener('input', (e) => rysujListePalety(e.target.value));
  $('paleta-tlo').addEventListener('click', (e) => { if (e.target === $('paleta-tlo')) $('paleta-tlo').hidden = true; });

  $('komora-zamknij').addEventListener('click', () => { $('komora-tlo').hidden = true; stan.komoraId = null; });
  $('komora-surowe').addEventListener('click', () => { stan.komoraSurowe = !stan.komoraSurowe; rysujKomore90(); });
  $('komora-tlo').addEventListener('click', (e) => { if (e.target === $('komora-tlo')) { $('komora-tlo').hidden = true; stan.komoraId = null; } });

  $('guzik-wejdz').addEventListener('click', () => { $('drzwi-tlo').hidden = false; $('drzwi-klucz-input').focus(); });
  $('drzwi-zamknij').addEventListener('click', () => { $('drzwi-tlo').hidden = true; });
  $('drzwi-zapisz').addEventListener('click', async () => {
    const kl = $('drzwi-klucz-input').value.trim();
    stan.klucz = kl;
    if (kl) sessionStorage.setItem(KLUCZ_TOKENU, kl); else sessionStorage.removeItem(KLUCZ_TOKENU);
    // gniazdo otwarte przed wejściem przedstawia się teraz, bez przeładowania strony
    if (kl && stan.ws && stan.ws.readyState === 1) stan.ws.send(JSON.stringify(powitanieKanalu(kl)));
    $('drzwi-tlo').hidden = true;
    await odswiezDane();
    toast(stan.opisMiejsca?.czytasz_jako?.imie ? `Połączono jako ${stan.opisMiejsca.czytasz_jako.imie}` : 'Tryb gościa (otwarty odczyt).');
  });

  // Samowytłumaczalność (?)
  $('przelacz-wyjasnij').addEventListener('click', () => {
    stan.wyjasniaj = !stan.wyjasniaj;
    $('przelacz-wyjasnij').classList.toggle('aktywny', stan.wyjasniaj);
    $('pasek-wyjasnien').hidden = !stan.wyjasniaj;
    document.body.classList.toggle('tryb-wyjasnien', stan.wyjasniaj);
    requestAnimationFrame(rysujArchipelag);
  });
  document.addEventListener('pointerover', (e) => {
    if (!stan.wyjasniaj) return;
    const cel = e.target.closest?.('[data-wyjasnij]');
    if (cel) $('tekst-wyjasnienia').textContent = cel.getAttribute('data-wyjasnij');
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
    stan.scenaSchowana = false;
    stan.scenaMaks = false;
    localStorage.removeItem(KLUCZ_OTWARTEGO);
    $('guzik-wroc-swiat').hidden = true;
    $('ramka-a').src = 'about:blank';
    $('ramka-b').src = 'about:blank';
    $('slot-b').hidden = true;
    $('scena-swiata').hidden = true;
    $('mapa-kontener').hidden = false;
    odswiezDokSceny();
  });
  $('scena-schowaj').addEventListener('click', () => {
    if (!stan.otwartySwiat) return;
    stan.scenaSchowana = true;
    $('scena-swiata').hidden = true;
    $('mapa-kontener').hidden = false;
    odswiezDokSceny();
    const g = $('guzik-wroc-swiat');
    g.hidden = false;
    g.textContent = `▶ Okno: ${stan.otwartySwiat.tytul}`;
    localStorage.setItem(KLUCZ_OTWARTEGO, JSON.stringify({ id: stan.otwartySwiat.id, schowana: true }));
    requestAnimationFrame(rysujArchipelag);
  });
  $('guzik-wroc-swiat').addEventListener('click', () => {
    if (!stan.otwartySwiat) return;
    stan.scenaSchowana = false;
    $('guzik-wroc-swiat').hidden = true;
    $('scena-swiata').hidden = false;
    $('mapa-kontener').hidden = stan.scenaMaks;
    odswiezDokSceny();
    localStorage.setItem(KLUCZ_OTWARTEGO, JSON.stringify({ id: stan.otwartySwiat.id, schowana: false }));
    requestAnimationFrame(rysujArchipelag);
  });
  $('scena-maks').addEventListener('click', () => {
    // szeroki ekran: okno świata na cały ekran pod paskiem Jaskini i z powrotem (warstwa okien); wąski: jak dotąd, scena
    // zabiera kolumnę mapy
    if (stolOkien && SZEROKO_OKNA.matches) { pelnyEkranSceny(); return; }
    stan.scenaMaks = !stan.scenaMaks;
    $('mapa-kontener').hidden = stan.scenaMaks;
    odswiezDokSceny();
  });
  $('scena-przypnij').addEventListener('click', przypnijScene);
  podepnijOknoSceny();
  podepnijPelnyEkran();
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
    if (!p.hidden) rysujPanelSuwakowSceny();
  });

  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); otworzPalete(); return; }
    if (e.key === 'Escape') {
      if (!$('paleta-tlo').hidden) { $('paleta-tlo').hidden = true; return; }
      if (!$('drzwi-tlo').hidden) { $('drzwi-tlo').hidden = true; return; }
      if (!$('komora-tlo').hidden) { $('komora-tlo').hidden = true; stan.komoraId = null; return; }
      if (scenaPelna() && !$('scena-swiata').hidden) { pelnyEkranSceny(); return; }
    }
    const pisze = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if (!pisze && e.key === '/') { e.preventDefault(); $('szukaj').focus(); }
    if (!pisze && e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey) { $('przelacz-inspektor').click(); }
  });

  addEventListener('resize', () => requestAnimationFrame(rysujArchipelag));
  podepnijSzczeliny();
  podepnijMenuReki();
}

// --- KANAŁ NA ŻYWO I ODŚWIEŻANIE ---
let cachedLib = null;
let przywroconoSwiat = false;
// Pełne czytanie: opis i cały spis. Zostaje dla wejścia, zmiany klucza, zapisu i przywrócenia układu, konfliktu
// wersji (409) i każdej sytuacji, w której różnica nie wystarcza (powodCalosci w doganianie.mjs).
async function odswiezDane() {
  const [opis, spis] = await Promise.all([
    fetch('/api/srodowisko/opis', { headers: naglowkiMiejsca() }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    // cały spis, kawałek po kawałku: jeden kawałek to najwyżej 1000 rzeczy (doganianie.mjs, calySpis)
    calySpis((pomin) => fetch('/api/srodowisko/spis' + (pomin ? '?pomin=' + pomin : ''), { headers: naglowkiMiejsca() }).then((r) => (r.ok ? r.json() : null)).catch(() => null)),
  ]);
  mapaRzeczy = Array.isArray(spis?.rzeczy) ? new Map(spis.rzeczy.map((r) => [r.id, r])) : null;
  bazaPelna = !!mapaRzeczy && spis.wszystko === true;
  // Opis i spis idą równolegle, więc mogą stać na różnych aktach: bierzemy mniejszy (jak Start, drzwi.mjs).
  const aktOpisu = aktMiejsca(opis);
  znaneAkty.przeczytane(Number.isInteger(spis?.akt) ? Math.min(aktOpisu || spis.akt, spis.akt) : aktOpisu, { calosc: true });
  await zastosujDane(opis, spis);
}

// Doganianie po cudzym akcie: tylko rzeczy zmienione po ostatnim przeczytanym akcie (z odłożonymi, żeby je zdjąć).
// Opisu nie czytamy: strona bierze z niego numer aktu (jest w różnicy) i to, kim jest czytający (zmienia się z kluczem
// albo z rzeczą uczestnik/1, a wtedy powodCalosci każe czytać całość).
async function dogonDane() {
  if (!mapaRzeczy || !stan.opisMiejsca) return odswiezDane();
  const od = znaneAkty.dane;
  const s = await fetch(`/api/srodowisko/spis?odlozone=razem&po=${od}`, { headers: naglowkiMiejsca() }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (powodCalosci({ roznica: s, od, bazaPelna })) return odswiezDane();
  znaneAkty.przeczytane(s.akt);
  if (!s.rzeczy.length && s.akt === aktMiejsca(stan.opisMiejsca)) return;
  wlozRoznice(mapaRzeczy, s.rzeczy);
  const opis = { ...stan.opisMiejsca, miejsce: { ...(stan.opisMiejsca.miejsce || {}), akt: s.akt } };
  await zastosujDane(opis, { ...s, rzeczy: listaJakSpis(mapaRzeczy) });
}

// Po własnych zapisach ręki: numer aktu i paragon jak po dawnym pełnym czytaniu, bez czytania czegokolwiek.
function pokazWlasneAkty() {
  if (!stan.opisMiejsca?.miejsce || znaneAkty.widziany <= aktMiejsca(stan.opisMiejsca)) return;
  stan.opisMiejsca.miejsce.akt = znaneAkty.widziany;
  pokazAkt(stan.opisMiejsca);
}

async function zastosujDane(opis, spis) {
  // Gdy obserwator zapisał już żywą aktywność i ustalenia na repo/1 w Miejscu, nie pytamy zewnętrznego library.json wcale!
  const maPelneZywe = Array.isArray(spis?.rzeczy) && spis.rzeczy.some((r) => r.rodzaj?.startsWith('repo/') && !r.odlozone && (r.cechy?.aktywnosc || r.cechy?.ustalenia));
  let lib = cachedLib;
  if (!maPelneZywe && !lib) {
    lib = await fetch('/dane/library.json').then((r) => (r.ok ? r.json() : Promise.reject())).catch(() =>
      fetch(BIBLIOTEKA_URL).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    );
    if (lib) cachedLib = lib;
  }
  zbudujModel({ spis, opis, lib });

  // Pierwsza scena tygodnia: otwarty świat w dokowanej Scenie wraca po zamknięciu i ponownym otwarciu karty
  if (!przywroconoSwiat && stan.projekty.length) {
    przywroconoSwiat = true;
    try {
      const zap = JSON.parse(localStorage.getItem(KLUCZ_OTWARTEGO) || 'null');
      const sw = zap?.id ? stan.projekty.find((x) => x.id === zap.id && x.adresGry) : null;
      if (sw) {
        uruchomSwiat(sw, { zapiszPamiec: false });
        if (zap.schowana) $('scena-schowaj').click();
      }
    } catch {}
  }

  const grywalnych = stan.projekty.filter((p) => p.adresGry).length;
  const klamstw = stan.projekty.filter((p) => p.maAlarmPrawdy).length;
  $('ile-grywalnych').textContent = String(grywalnych);
  $('ile-klamstw').textContent = String(klamstw);

  const kto = opis?.czytasz_jako?.imie;
  $('guzik-wejdz').textContent = kto ? `● ${kto}` : 'Wejdź głębiej';
  pokazAkt(opis);

  przelaczTryb(stan.tryb);
}

// Numer aktu na pasku i paragon zmian od wizyty (wspólne dla pełnego czytania, doganiania i własnych zapisów).
function pokazAkt(opis) {
  const sumaGal = stan.projekty.reduce((s, p) => s + p.ileGalezi, 0);
  const aktTeraz = aktMiejsca(opis);
  stan.widzianyAkt = Math.max(stan.widzianyAkt, aktTeraz);
  $('metryka-stanu').textContent = `${stan.projekty.length} światów · ${sumaGal} gałęzi · akt #${aktTeraz || '—'}`;

  // Paragon zmian od ostatniej wizyty (z dziennika aktów Miejsca, nie ze statycznego zrzutu)
  if (aktTeraz > 0) {
    const roznica = stan.ostatniAktWizyty > 0 ? aktTeraz - stan.ostatniAktWizyty : 0;
    const czip = $('paragon-czip');
    if (roznica > 0) {
      czip.hidden = false;
      czip.textContent = `+${roznica} aktów od wizyty`;
      czip.onclick = () => {
        stan.ostatniAktWizyty = aktTeraz;
        localStorage.setItem(KLUCZ_WIZYTY, String(aktTeraz));
        czip.hidden = true;
        toast('Oznaczono bieżący stan Miejsca jako widziany.');
      };
    } else if (!stan.ostatniAktWizyty) {
      localStorage.setItem(KLUCZ_WIZYTY, String(aktTeraz));
      stan.ostatniAktWizyty = aktTeraz;
    }
  }
}

function podlaczZywyKanal() {
  let zegarWs = null;
  let ogloszony = 0;     // najwyższy numer aktu z kanału
  let calosc = false;    // kanał powiedział, że Miejsce podmieniono w całości (wwóz) albo coś pociągnęło inne rzeczy
  let czyta = false;     // jedno doganianie naraz; numer, który przyszedł w trakcie, sprawdzamy po nim
  // Kanał ogłasza numer własnego aktu, zanim odpowiedź ruchu wróci do strony, więc decyzja zapada dopiero po ciszy
  // i po zapisach ręki: wtedy własne akty są już znane i nie kosztują żadnego czytania.
  const zaplanuj = () => { clearTimeout(zegarWs); zegarWs = setTimeout(sprobuj, 220); };
  const sprobuj = async () => {
    if (reka.gest || zapisyWToku > 0 || czyta) return zaplanuj();
    const cale = calosc;
    if (!cale && !znaneAkty.trzebaDogonic(ogloszony)) return;
    calosc = false;
    czyta = true;
    const przed = ogloszony;
    try { await (cale ? odswiezDane() : dogonDane()); } finally { czyta = false; }
    // Ponownie tylko po nowym ogłoszeniu z czasu czytania: nieudane czytanie (sieć, 500) nie może kręcić pętli żądań.
    if (calosc || (ogloszony > przed && znaneAkty.trzebaDogonic(ogloszony))) zaplanuj();
  };
  try {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${location.host}/api/srodowisko/zywe`);
    // Kanał zna stronę dopiero po wiadomości jestem (doganianie.mjs, powitanieKanalu); bez niej poza podglądem gniazdo
    // nie słyszy żadnego aktu. Odpowiedź `witaj` niesie numer aktu, więc po połączeniu strona od razu dogania.
    ws.addEventListener('open', () => { if (stan.klucz) ws.send(JSON.stringify(powitanieKanalu(stan.klucz))); });
    ws.addEventListener('message', (ev) => {
      try {
        const m = JSON.parse(ev.data);
        if (!m || typeof m.akt !== 'number') return;
        ogloszony = Math.max(ogloszony, m.akt);
        if (m.calosc === true) calosc = true;
        if (calosc || znaneAkty.trzebaDogonic(m.akt)) zaplanuj();
      } catch {}
    });
    stan.ws = ws;
  } catch {}
}

podepnijUI();
odswiezDane().then(podlaczZywyKanal);
