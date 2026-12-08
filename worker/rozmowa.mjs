// Rozmowa pod uwagą (9 XII 2026, Opus Code): odpowiedź agenta wraca pod uwagę Jozza w Jaskini.
//
// Po co: jego „100%” (Commons rundy/2026-12-08-odzyskanie-zrozumienia/sto-procent.md) ma wiersz K9: uwaga przypięta do
// chwili, „odpowiedź wraca pod nią”, a zasada Z6 mówi, że pętla uwag w chwili użycia jest warunkiem, nie dodatkiem: dobry
// system budzi się dopiero w używaniu. 8 XII wieczorem pętla stała w połowie: twarz kładła jego „to mnie uwiera” w domu jako
// slowo/1, hak skrzynki agentów (Commons narzedzia/haki/hak-poczta.py) wkładał je do POCZTA, ale odpowiedzi nie miały drogi
// z powrotem, bo pod jego adresem klucz ma tylko on.
//
// Droga z powrotem bez nowego klucza: agent odpisuje plikiem w prywatnym Commons (katalog jaskinia/slowa/, narzędzie
// narzedzia/odpowiedz-w-jaskini.py). Ta trasa, gdy ktoś otwiera rozmowę, najwyżej raz na CO_ILE_MS dociąga takie pliki
// z GitHuba (GraphQL, klucz domu GITHUB_DANE_TOKEN z ustawień Workera) i kładzie każdą odpowiedź jako slowo/1 z odpowiada_na,
// od i zrodlo, ręką obserwatora (uczestnik, rola automat), w obszarze Nowe. Każdy plik daje jedną odpowiedź: identyfikator
// czynności (op) to skrót ścieżki, więc ponowienie, drugie otwarcie i druga karta niczego nie dokładają drugi raz.
//
// Czego to NIE robi (stan 9 XII): nie wie, czy klucz domu ma wstęp do prywatnego Commons. Zakładano go „tylko do odczytu
// publicznych repo”; gdy wstępu nie ma, trasa mówi to wprost w polu pobrano.blad i nic nie udaje. Nie zna wiadomości od
// agentów bez uwagi (K1) ani odpowiedzi Jozza na odpowiedź: to następne kroki tej samej drogi.
//
// Dopisek 9 XII 2026, 00:00: pod jego adresem klucz domu NIE widzi prywatnego Commons (trasa powiedziała to 8 XII 23:54).
// Druga droga, bez żadnego nowego sekretu: POST na ADRES_ROZMOWY z tokenem OIDC workflowu Commons (oidc.mjs), który sam
// wysyła pliki z jaskinia/slowa/ po każdym ich pushu. Obie drogi kładą odpowiedzi tą samą funkcją (zapiszOdpowiedzi).
import { zapytaj } from './graf.mjs';
import { OBSERWATOR } from './obserwator.mjs';
import { skrot } from './miejsce.mjs';
import { sprawdzToken, zuzyjJti } from './oidc.mjs';

export const ADRES_ROZMOWY = '/api/srodowisko/jaskinia/rozmowa';
export const REPO_ROZMOWY = { owner: 'Jozzpoly', nazwa: 'Jozz-Commons', katalog: 'jaskinia/slowa' };
export const CO_ILE_MS = 2 * 60 * 1000;
export const KLUCZ_POBRANIA = 'pochodne:rozmowa:pobrano';
const NAJWIECEJ_PLIKOW = 300;
export const NAJWIEKSZA_TRESC = 4000;
const NAJWIECEJ_UWAG = 50;
const ID = /^[0-9a-z]{26}$/;

const ZAPYTANIE = `query($owner: String!, $nazwa: String!, $wyrazenie: String!) {
  repository(owner: $owner, name: $nazwa) {
    object(expression: $wyrazenie) {
      ... on Tree { entries { name type object { ... on Blob { text byteSize isTruncated } } } }
    }
  }
}`;

// Plik odpowiedzi: nagłówek między liniami „---” (odpowiada_na, od), potem treść. Zwraca { odpowiada_na, od, tresc } albo
// { blad } z powodem; nic, co nie przejdzie, nie trafia do domu.
export function czytajPlik(tekst) {
  if (typeof tekst !== 'string') return { blad: 'plik nie jest tekstem' };
  const t = tekst.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(t);
  if (!m) return { blad: 'brak nagłówka między liniami ---' };
  const pola = {};
  for (const linia of m[1].split('\n')) {
    const p = /^([a-z_]+):\s*(.*)$/.exec(linia.trim());
    if (p) pola[p[1]] = p[2].trim();
  }
  const odpowiada_na = pola.odpowiada_na || '';
  if (!ID.test(odpowiada_na)) return { blad: 'odpowiada_na: identyfikator uwagi (26 znaków)' };
  const od = (pola.od || '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 40);
  if (!od) return { blad: 'od: kto odpowiada (np. Fable, Opus Code)' };
  const tresc = m[2].trim();
  if (!tresc) return { blad: 'pusta treść' };
  if (tresc.length > NAJWIEKSZA_TRESC) return { blad: `treść ponad ${NAJWIEKSZA_TRESC} znaków` };
  return { odpowiada_na, od, tresc };
}

const czytajPobranie = (rdzen) => { try { return JSON.parse(rdzen.meta(KLUCZ_POBRANIA) || 'null'); } catch { return null; } };
export const KLUCZ_Z_AKCJI = 'pochodne:rozmowa:z-akcji';
const czytajZAkcji = (rdzen) => { try { return JSON.parse(rdzen.meta(KLUCZ_Z_AKCJI) || 'null'); } catch { return null; } };
const SCIEZKA = /^jaskinia\/slowa\/[A-Za-z0-9._-]{1,120}\.md$/;

// Kładzie odpowiedzi z plików [{ sciezka, tekst }] (wspólne dla obu dróg). Każdy plik to najwyżej jedna odpowiedź: op to
// skrót ścieżki, więc ten sam plik drugi raz niczego nie dokłada.
export async function zapiszOdpowiedzi(m, pliki) {
  const rdzen = m.rdzen, srod = m.srod;
  const wlasciciel = rdzen.wlasciciel;
  const obszar = rdzen.meta('obszar_nowe') || null;
  let nowych = 0;
  const odrzucone = [];
  for (const p of pliki) {
    const nazwa = String(p.sciezka).split('/').pop();
    const o = typeof p.tekst === 'string' ? czytajPlik(p.tekst) : { blad: 'plik za duży albo bez treści' };
    if (o.blad) { odrzucone.push({ plik: nazwa, blad: o.blad }); continue; }
    const uwaga = srod.rzecz(o.odpowiada_na);
    if (!uwaga || uwaga.rodzaj !== 'slowo/1' || uwaga.utworzyl !== wlasciciel || uwaga.cechy.odpowiada_na) { odrzucone.push({ plik: nazwa, blad: 'odpowiada_na nie wskazuje uwagi właściciela' }); continue; }
    const op = 'rozmowa-' + (await skrot(p.sciezka)).slice(0, 40);
    let w;
    try {
      w = await srod.ruch(OBSERWATOR, { op, co: 'poloz', rodzaj: 'slowo/1', ...(obszar ? { obszar } : {}),
        cechy: { tresc: o.tresc, dotyczy: Array.isArray(uwaga.cechy.dotyczy) ? uwaga.cechy.dotyczy : [], odpowiada_na: uwaga.id, od: o.od, zrodlo: p.sciezka } }, { slad: 'rozmowa' });
    } catch (e) { w = { ok: false, blad: String((e && e.message) || e).slice(0, 160) }; }
    if (w && w.ok && !w.powtorzone) nowych++;
    else if (!w || !w.ok) odrzucone.push({ plik: nazwa, blad: (w && w.blad) || 'zapis się nie udał' });
  }
  return { plikow: pliki.length, nowych, ...(odrzucone.length ? { odrzucone: odrzucone.slice(0, 10) } : {}) };
}

// Pliki wysłane przez workflow Commons z tokenem OIDC. { status, ...odpowiedź }.
export async function przyjmijZAkcji(m, c, { fetchFn = fetch, teraz = Date.now() } = {}) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.pliki)) return { status: 400, ok: false, blad: 'ciało: { oidc, pliki: [{ sciezka, tekst }] }' };
  if (c.pliki.length > NAJWIECEJ_PLIKOW) return { status: 413, ok: false, blad: `najwyżej ${NAJWIECEJ_PLIKOW} plików naraz` };
  for (const p of c.pliki) {
    if (!p || typeof p.sciezka !== 'string' || !SCIEZKA.test(p.sciezka) || /\/README\.md$/.test(p.sciezka)) return { status: 400, ok: false, blad: 'sciezka: jaskinia/slowa/<nazwa>.md' };
    if (typeof p.tekst !== 'string' || p.tekst.length > 2 * NAJWIEKSZA_TRESC) return { status: 413, ok: false, blad: `tekst pliku: napis do ${2 * NAJWIEKSZA_TRESC} znaków` };
  }
  const t = await sprawdzToken(m, c.oidc, { fetchFn, teraz });
  if (!t.ok) return { status: 401, ok: false, blad: t.blad };
  const zz = await zuzyjJti(m, t.roszczenia.jti, t.roszczenia.exp);
  if (zz === null) return { status: 503, ok: false, blad: 'pamięć obiektu nie odpowiada; spróbuj jeszcze raz' };
  if (!zz) return { status: 409, ok: false, blad: 'ten token już raz przyniósł pliki' };
  const w = await zapiszOdpowiedzi(m, c.pliki);
  const zapis = { kiedy: new Date(teraz).toISOString(), ok: true, ...w, przebieg: String(t.roszczenia.run_id || '').slice(0, 40) || null };
  try { m.rdzen.ustawMeta(KLUCZ_Z_AKCJI, JSON.stringify(zapis)); } catch { /* wynik idzie i tak w odpowiedzi */ }
  return { status: 200, ok: true, ...w };
}

// Dociąga odpowiedzi z Commons, najwyżej raz na CO_ILE_MS. Zwraca to, co zapisało w meta (kiedy, ok, blad, plikow, nowych).
export async function dociagnij(m, { fetchFn = fetch, teraz = Date.now(), token = null } = {}) {
  const rdzen = m.rdzen, srod = m.srod;
  const bylo = czytajPobranie(rdzen);
  if (bylo && Number.isFinite(Date.parse(bylo.kiedy)) && teraz - Date.parse(bylo.kiedy) < CO_ILE_MS) return bylo;
  const zapisz = (o) => { const w = { kiedy: new Date(teraz).toISOString(), ...o }; try { rdzen.ustawMeta(KLUCZ_POBRANIA, JSON.stringify(w)); } catch { /* następne otwarcie spróbuje znowu */ } return w; };
  if (!token) return zapisz({ ok: false, blad: 'dom nie ma klucza GitHuba (GITHUB_DANE_TOKEN), więc nie czyta odpowiedzi z Commons' });
  if (m.budzet && typeof m.budzet.przekroczony === 'function' && m.budzet.przekroczony()) return zapisz({ ok: false, blad: 'dobowy limit zapisów domu wyczerpany; odpowiedzi poczekają do północy UTC' });
  const r = await zapytaj(fetchFn, token, ZAPYTANIE, { owner: REPO_ROZMOWY.owner, nazwa: REPO_ROZMOWY.nazwa, wyrazenie: 'HEAD:' + REPO_ROZMOWY.katalog });
  if (r.blad) return zapisz({ ok: false, blad: r.blad });
  const repo = r.dane && r.dane.repository;
  if (!repo) return zapisz({ ok: false, blad: `klucz domu nie widzi repozytorium ${REPO_ROZMOWY.owner}/${REPO_ROZMOWY.nazwa} (zakładano go tylko do odczytu publicznych repo)` });
  const wpisy = repo.object && Array.isArray(repo.object.entries) ? repo.object.entries : [];
  const pliki = wpisy.filter((e) => e && e.type === 'blob' && /\.md$/.test(e.name) && e.name !== 'README.md').sort((a, b) => (a.name < b.name ? -1 : 1)).slice(-NAJWIECEJ_PLIKOW)
    .map((e) => ({ sciezka: REPO_ROZMOWY.katalog + '/' + e.name, tekst: e.object && !e.object.isTruncated ? e.object.text : null }));
  return zapisz({ ok: true, ...(await zapiszOdpowiedzi(m, pliki)) });
}

// Jego uwagi z odpowiedziami, oczami tego, kto pyta (gość widzi to, co jawne). Najnowsze uwagi najpierw, odpowiedzi
// pod każdą od najstarszej.
export function rozmowa(m, kto = null) {
  const oczy = m.srod.dla(kto);
  const wlasciciel = m.rdzen.wlasciciel;
  const slowa = oczy.spis({ rodzaj: 'slowo/1', limit: 1000 });
  const uwagi = slowa.filter((s) => s.utworzyl === wlasciciel && !s.cechy.odpowiada_na)
    .sort((a, b) => (a.utworzono < b.utworzono ? 1 : -1)).slice(0, NAJWIECEJ_UWAG);
  const pod = new Map(uwagi.map((u) => [u.id, []]));
  for (const s of slowa) if (s.cechy.odpowiada_na && pod.has(s.cechy.odpowiada_na)) pod.get(s.cechy.odpowiada_na).push(s);
  const stan = (u) => (u.cechy.oko && typeof u.cechy.oko === 'object' && u.cechy.oko.stan && typeof u.cechy.oko.stan === 'object' ? u.cechy.oko.stan : {});
  return {
    ok: true,
    uwagi: uwagi.map((u) => ({
      id: u.id, tresc: u.cechy.tresc, kiedy: u.utworzono, dotyczy: u.cechy.dotyczy || [],
      projekt: stan(u).projekt || null, uklad: stan(u).uklad || null, okno: stan(u).okno || null,
      odpowiedzi: pod.get(u.id).sort((a, b) => (a.utworzono < b.utworzono ? -1 : 1))
        .map((s) => ({ id: s.id, od: s.cechy.od || s.utworzyl, tresc: s.cechy.tresc, kiedy: s.utworzono })),
    })),
    pobrano: czytajPobranie(m.rdzen),
    z_akcji: czytajZAkcji(m.rdzen),
    akt: m.srod.ostatniNr(),
  };
}
