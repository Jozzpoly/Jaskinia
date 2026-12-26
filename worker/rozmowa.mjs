// Rozmowa pod uwagą (9 XII 2026, Opus Code): odpowiedź agenta wraca pod uwagę Jozza w Jaskini.
//
// Po co: jego „100%” (Commons rundy/2026-12-08-odzyskanie-zrozumienia/sto-procent.md) ma wiersz K9: uwaga przypięta do
// chwili, „odpowiedź wraca pod nią”, a zasada Z6 mówi, że pętla uwag w chwili użycia jest warunkiem, nie dodatkiem: dobry
// system budzi się dopiero w używaniu. 8 XII wieczorem pętla stała w połowie: twarz kładła jego „to mnie uwiera” w domu jako
// slowo/1, hak skrzynki agentów (Commons narzedzia/haki/hak-poczta.py) wkładał je do POCZTA, ale odpowiedzi nie miały drogi
// z powrotem, bo pod jego adresem klucz ma tylko on.
//
// Droga z powrotem bez nowego klucza: agent odpisuje plikiem w prywatnym Commons (katalog jaskinia/slowa/, narzędzie
// narzedzia/odpowiedz-w-jaskini.py), a workflow Commons wysyła takie pliki POST-em na ADRES_ROZMOWY z tokenem OIDC GitHuba
// (oidc.mjs). Druga, starsza droga: GET rozmowy najwyżej raz na CO_ILE_MS próbuje je dociągnąć sam przez GraphQL kluczem domu;
// pod jego adresem ten klucz nie widzi prywatnego Commons (8 XII 23:54), więc po takiej odmowie czeka 6 godzin. Obie drogi
// kładą odpowiedzi jedną funkcją (zapiszOdpowiedzi): każdy plik to najwyżej jedna odpowiedź (op to skrót ścieżki), ręką
// obserwatora (uczestnik, rola automat), w obszarze Nowe.
//
// Po niezależnym ataku (9 XII, druga linia): `od` z pliku to tylko podpis agenta (ASCII, nie może brzmieć jak właściciel),
// a trasa mówi zawsze, kto naprawdę położył słowo (kto); odpowiedź powstaje tylko pod uwagą, którą widzi gość (inaczej
// jawna odpowiedź zdradzałaby ukrytą uwagę); najwyżej NOWYCH_NA_RAZ nowych odpowiedzi na jedno żądanie i nic, gdy automat
// zużył swój udział w dobie; jedno pobieranie GraphQL naraz; szczegóły odrzuceń widzi tylko właściciel.
//
// Czego to NIE robi: nie zna wiadomości od agentów bez uwagi (K1) ani odpowiedzi Jozza na odpowiedź; nie słucha kanału na
// żywo. To następne kroki tej samej drogi.
import { zapytaj } from './graf.mjs';
import { OBSERWATOR } from './obserwator.mjs';
import { skrot } from './miejsce.mjs';
import { sprawdzToken, zuzyjJti } from './oidc.mjs';
import { TYLKO_PROPOZYCJA, NAJWIEKSZY_STAN_SIEDLISKA } from './srodowisko.mjs';

export const ADRES_ROZMOWY = '/api/srodowisko/jaskinia/rozmowa';
export const REPO_ROZMOWY = { owner: 'Jozzpoly', nazwa: 'Jozz-Commons', katalog: 'jaskinia/slowa' };
export const CO_ILE_MS = 2 * 60 * 1000;
const PO_ODMOWIE_MS = 6 * 60 * 60 * 1000;
export const KLUCZ_POBRANIA = 'pochodne:rozmowa:pobrano';
export const KLUCZ_Z_AKCJI = 'pochodne:rozmowa:z-akcji';
export const NAJWIECEJ_PLIKOW = 300;
export const NOWYCH_NA_RAZ = 50;
export const NAJWIEKSZA_TRESC = 4000;
// Odpowiedzi to rozmowa z nim, nie fakty automatu: nie czekają, gdy obserwator zużył swój udział w dobie (budzet.mjs,
// UDZIAL_AUTOMATU; 8 XII pierwsze liczenie commitów zjadło go wieczorem i odpowiedź czekałaby do północy UTC), ale stają,
// zanim dom dojdzie do tej części dobowego limitu, więc ostatnia piąta zostaje zawsze jego ręce.
export const ODPOWIEDZI_DO = 0.8;
// Stan jego słowa, który niesie odpowiedź: kto je wziął, że zrobione, albo że ktoś nie bierze i dlaczego.
export const STANY = ['biore', 'zrobione', 'nie-biore'];
const NAJWIECEJ_UWAG = 50;
// Praca w pliku (16 XII 2026, Opus Code): agent bez klucza oddaje własną wersję tego, co właściciel zbudował w narzędziu
// (mapa, bryły), jako blok ```praca … ``` z JSON-em na końcu pliku. Dom kładzie ją obok jako osobną rzecz siedlisko/1 w Nowym
// z podpisem i pochodzeniem; praca właściciela zostaje nietknięta, a słowo wskazuje wersję agenta cechą praca.
const BLOK_PRACY = /\n```praca[ \t]*\n([\s\S]*?)\n```\s*$/;
export const NAJWIEKSZY_PLIK_SLOWA = 2 * NAJWIEKSZA_TRESC;
export const NAJWIEKSZY_PLIK_PRACY = NAJWIEKSZY_PLIK_SLOWA + 2 * NAJWIEKSZY_STAN_SIEDLISKA; // JSON bywa wcięty, dom zapisuje go zwięźle
const ID = /^[0-9a-z]{26}$/;
const SCIEZKA = /^jaskinia\/slowa\/[A-Za-z0-9._-]{1,120}\.md$/;

const ZAPYTANIE = `query($owner: String!, $nazwa: String!, $wyrazenie: String!) {
  repository(owner: $owner, name: $nazwa) {
    object(expression: $wyrazenie) {
      ... on Tree { entries { name type object { ... on Blob { text byteSize isTruncated } } } }
    }
  }
}`;

function poprawnyZagraj(w) {
  if (typeof w !== 'string' || !w || w.length > 2000 || /[\s\u0000-\u001f\u007f]/.test(w) || !/^https:\/\//i.test(w)) return false;
  try { const u = new URL(w); return u.protocol === 'https:' && !!u.hostname && !u.username && !u.password; } catch { return false; }
}

// Plik odpowiedzi: nagłówek między liniami „---” (odpowiada_na, od, stan?, zagraj?), potem treść („biorę” może być bez niej). Zwraca { odpowiada_na, od, tresc } albo
// { blad } z powodem; nic, co nie przejdzie, nie trafia do domu. `od` to podpis agenta w ASCII (litery, cyfry, spacja, . _ -),
// więc nie da się w nim schować znaków podobnych do liter właściciela.
export function czytajPlik(tekst) {
  if (typeof tekst !== 'string') return { blad: 'plik nie jest tekstem' };
  const t = tekst.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(t);
  if (!m) return { blad: 'brak nagłówka między liniami ---' };
  const pola = {};
  for (const linia of m[1].split('\n')) {
    const p = /^([a-z_]+):\s*(.*)$/.exec(linia.trim());
    if (p && !Object.prototype.hasOwnProperty.call(pola, p[1])) pola[p[1]] = p[2].trim();
  }
  const odpowiada_na = pola.odpowiada_na || '';
  if (!ID.test(odpowiada_na)) return { blad: 'odpowiada_na: identyfikator uwagi (26 znaków)' };
  const od = (pola.od || '').replace(/[^A-Za-z0-9 ._-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!od) return { blad: 'od: kto odpowiada (np. Fable, Opus Code)' };
  const stan = (pola.stan || '').toLowerCase().replace(/ę/g, 'e').replace(/\s+/g, '-');
  if (stan && !STANY.includes(stan)) return { blad: `stan: ${STANY.join(', ')} (albo bez tego pola)` };
  const zagraj = pola.zagraj || '';
  if (zagraj && !poprawnyZagraj(zagraj)) return { blad: 'zagraj: pełny adres https://… (bez spacji, do 2000 znaków)' };
  let reszta = '\n' + m[2], praca = null;
  const blok = BLOK_PRACY.exec(reszta), nazwaPracy = (pola.praca || '').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (nazwaPracy || blok) {
    if (!blok) return { blad: 'praca: brak bloku ```praca … ``` z JSON-em na samym końcu pliku' };
    if (!nazwaPracy) return { blad: 'praca: w nagłówku brakuje nazwy tej pracy (praca: Wyspa z mostem)' };
    let stanPracy;
    try { stanPracy = JSON.parse(blok[1]); } catch (e) { return { blad: 'praca: blok nie jest poprawnym JSON-em: ' + String((e && e.message) || e).slice(0, 120) }; }
    if (!stanPracy || typeof stanPracy !== 'object') return { blad: 'praca: stan narzędzia to obiekt albo lista JSON (taki, jaki ma praca, od której zaczynasz)' };
    // narzedzie: w którym narzędziu domu otwiera się ta praca; potrzebne, gdy słowo, na które odpowiada, nie leży przy narzędziu
    const narzedzie = pola.narzedzie || '';
    if (narzedzie && !ID.test(narzedzie)) return { blad: 'narzedzie: identyfikator narzędzia z domu (26 znaków, rzecz gosc/1)' };
    // opis: zdanie o samej pracy, dla każdego, kto ją otworzy. Bez niego praca nie ma opisu: do 16 XII 2026 dom brał początek
    // listu do właściciela i urywał go w pół zdania (Muse: „to początek Twojego słowa do Jozza, nie instrukcja działki”).
    const opis = (pola.opis || '').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim();
    if (opis.length > 600) return { blad: `opis: ${opis.length} znaków, a opis pracy to najwyżej 600` };
    praca = { nazwa: nazwaPracy, stan: stanPracy, ...(opis ? { opis } : {}), ...(narzedzie ? { narzedzie } : {}) };
    reszta = reszta.slice(0, blok.index);
  }
  const tresc = reszta.trim() || (stan === 'biore' ? 'Biorę to.' : '');
  if (!tresc) return { blad: 'pusta treść' };
  if (tresc.length > NAJWIEKSZA_TRESC) return { blad: `treść ponad ${NAJWIEKSZA_TRESC} znaków` };
  return { odpowiada_na, od, tresc, ...(stan ? { stan } : {}), ...(zagraj ? { zagraj: new URL(zagraj).href } : {}), ...(praca ? { praca } : {}) };
}

// Od czego zaczyna się wersja agenta: praca, którą niosło jego słowo (cecha praca), a gdy słowo jej nie niosło, samo narzędzie,
// przy którym je napisał. Odpowiedź w wątku bierze to ze swojego słowa albo z tego, na które ono odpowiada.
function zrodloPracy(gosc, slowo) {
  const widziane = new Set();
  let narzedzie = null; // najbliższe słowu; praca wyżej w wątku i tak jest lepszą odpowiedzią
  for (let s = slowo; s && !widziane.has(s.id) && widziane.size < 20; s = s.cechy.odpowiada_na ? gosc.rzecz(s.cechy.odpowiada_na) : null) {
    widziane.add(s.id);
    const p = s.cechy.praca ? gosc.rzecz(s.cechy.praca) : null;
    if (p && p.rodzaj === 'siedlisko/1') return { gosc: p.cechy.gosc, z: p.id, z_wersji: Number.isInteger(s.cechy.praca_wersja) ? s.cechy.praca_wersja : p.wersja };
    narzedzie ??= (Array.isArray(s.cechy.dotyczy) ? s.cechy.dotyczy : []).map((id) => gosc.rzecz(id)).find((r) => r && !r.odlozone && r.rodzaj === 'gosc/1') || null;
  }
  return narzedzie ? { gosc: narzedzie.id } : null;
}

const czytajMeta = (rdzen, klucz) => { try { return JSON.parse(rdzen.meta(klucz) || 'null'); } catch { return null; } };
const zwyczajnie = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
// Czy podpis agenta nie udaje właściciela ani domu. Wspólne dla odpowiedzi i dla słowa o nowej wersji narzędzia (wydania.mjs):
// do 17 XII każda droga miała swoją wersję i „J0zz” albo „Ty” przechodziło jedną z nich (niezależny atak, 17 XII 2026).
export function podpisAgenta(od, wlasciciel) {
  const z = zwyczajnie(od);
  return !!z && !z.replace(/0/g, 'o').includes(zwyczajnie(wlasciciel)) && !['ty', 'you', 'dom'].includes(z) && !['wlasciciel', 'owner', 'srodowisko', 'jaskinia', 'system', OBSERWATOR].some((x) => z.includes(x));
}

// Kładzie odpowiedzi z plików [{ sciezka, tekst }] (wspólne dla obu dróg).
export async function zapiszOdpowiedzi(m, pliki) {
  const rdzen = m.rdzen, srod = m.srod;
  const wlasciciel = rdzen.wlasciciel;
  const obszar = rdzen.meta('obszar_nowe') || null;
  const gosc = srod.dla(null);
  const budzet = m.budzet;
  const pelno = budzet && typeof budzet.przekroczony === 'function' && (budzet.przekroczony()
    || (Number.isFinite(budzet.limit) && typeof budzet.dzis === 'function' && budzet.dzis().zapisane >= Math.floor(budzet.limit * ODPOWIEDZI_DO)));
  if (pelno) {
    return { plikow: pliki.length, nowych: 0, odrzucone: [{ plik: '*', blad: `dom doszedł do ${Math.round(ODPOWIEDZI_DO * 100)}% dobowego limitu zapisów; ostatnia piąta zostaje dla właściciela, odpowiedzi poczekają do północy UTC` }] };
  }
  let nowych = 0;
  let propozycji = 0;
  const odrzucone = [];
  let cudze = null; // słowa przyjęte z cudzych propozycji: czytane raz, przy pierwszym pliku, który ich potrzebuje
  for (const p of pliki) {
    const nazwa = String(p.sciezka).split('/').pop();
    if (!SCIEZKA.test(String(p.sciezka)) || nazwa === 'README.md') { odrzucone.push({ plik: nazwa, blad: 'ścieżka spoza jaskinia/slowa/*.md' }); continue; }
    const o = typeof p.tekst === 'string' ? czytajPlik(p.tekst) : { blad: 'plik za duży albo bez treści' };
    if (o.blad) { odrzucone.push({ plik: nazwa, blad: o.blad }); continue; }
    if (!podpisAgenta(o.od, wlasciciel)) { odrzucone.push({ plik: nazwa, blad: 'od: podpis agenta, nie właściciela ani domu' }); continue; }
    // uwaga oczami gościa: odpowiedź jest jawna, więc nie może stać pod uwagą, której gość nie widzi
    const uwaga = gosc.rzecz(o.odpowiada_na);
    if (!uwaga || uwaga.rodzaj !== 'slowo/1' || !jegoSlowo(uwaga, wlasciciel, cudze ??= slowaZCudzychPropozycji(gosc))) { odrzucone.push({ plik: nazwa, blad: 'odpowiada_na nie wskazuje jawnej uwagi właściciela' }); continue; }
    const dotyczy = Array.isArray(uwaga.cechy.dotyczy) ? uwaga.cechy.dotyczy : [];
    // Jeśli odpowiedź niesie adres do grania (zagraj:), musi dotyczyć jawnego, czynnego projektu (projekt/1).
    let projekt = null;
    if (o.zagraj) {
      projekt = dotyczy.map((id) => gosc.rzecz(id)).find((r) => r && !r.odlozone && r.rodzaj === 'projekt/1') || null;
      if (!projekt) { odrzucone.push({ plik: nazwa, blad: 'zagraj: uwaga nie wskazuje projektu (projekt/1)' }); continue; }
    }
    if (nowych >= NOWYCH_NA_RAZ) { odrzucone.push({ plik: nazwa, blad: `najwyżej ${NOWYCH_NA_RAZ} nowych odpowiedzi naraz; ta przyjdzie przy następnym przebiegu` }); continue; }
    const skrotSciezki = (await skrot(p.sciezka)).slice(0, 40);
    const op = 'rozmowa-' + skrotSciezki;
    // Wersja agenta idzie pierwsza: słowo „zrobione” bez niej byłoby nieprawdą. Raz przyniesiony plik nie kładzie jej drugi raz,
    // także po poprawce treści (poprawiona praca to nowy plik, jak przy słowie).
    let praca = null;
    if (o.praca && !rdzen.q(`SELECT 1 AS j FROM akty WHERE kto = ? AND op = ?`, OBSERWATOR, op + '.p').length) {
      let zr = zrodloPracy(gosc, uwaga);
      if (o.praca.narzedzie && (!zr || zr.gosc !== o.praca.narzedzie)) {
        const n = gosc.rzecz(o.praca.narzedzie);
        if (!n || n.odlozone || n.rodzaj !== 'gosc/1') { odrzucone.push({ plik: nazwa, blad: 'narzedzie: nie ma takiego czynnego narzędzia w domu' }); continue; }
        zr = { gosc: n.id }; // praca w innym narzędziu niż jego nie jest wersją jego pracy
      }
      if (!zr) { odrzucone.push({ plik: nazwa, blad: 'praca: to słowo nie niesie pracy ani nie leży przy narzędziu; dopisz w nagłówku narzedzie: <identyfikator narzędzia>' }); continue; }
      let wp;
      try {
        wp = await srod.ruch(OBSERWATOR, { op: 'rozmowa-praca-' + (await skrot(p.sciezka + '|' + JSON.stringify(o.praca))).slice(0, 40), co: 'poloz', rodzaj: 'siedlisko/1', ...(obszar ? { obszar } : {}),
          cechy: { nazwa: o.praca.nazwa, stan: o.praca.stan, ...(o.praca.opis ? { opis: o.praca.opis } : {}), od: o.od, ...zr } }, { slad: 'rozmowa' });
      } catch (e) { wp = { ok: false, blad: String((e && e.message) || e).slice(0, 160) }; }
      if (!wp || !wp.ok || !wp.rzecz) { odrzucone.push({ plik: nazwa, blad: 'praca: ' + ((wp && wp.blad) || 'zapis się nie udał') }); continue; }
      praca = { praca: wp.rzecz, ...(Number.isInteger(wp.wersja) ? { praca_wersja: wp.wersja } : {}) };
    }
    let w;
    try {
      w = await srod.ruch(OBSERWATOR, { op, co: 'poloz', rodzaj: 'slowo/1', ...(obszar ? { obszar } : {}),
        cechy: { tresc: o.tresc, dotyczy, odpowiada_na: uwaga.id, od: o.od, zrodlo: p.sciezka, ...(o.stan ? { stan: o.stan } : {}), ...(praca || {}) } }, { slad: 'rozmowa' });
    } catch (e) { w = { ok: false, blad: String((e && e.message) || e).slice(0, 160) }; }
    const slowoBylo = !!(w && (w.powtorzone || (w.status === 409 && w.rzecz)));
    if (!w || (!w.ok && !(slowoBylo && o.zagraj && projekt))) { odrzucone.push({ plik: nazwa, blad: (w && w.blad) || 'zapis się nie udał' }); continue; }
    if (!slowoBylo) nowych++;
    else if (!o.zagraj || !projekt || projekt.cechy.zagraj === o.zagraj || srod.spis({ rodzaj: 'propozycja/1', gdzie: { od: OBSERWATOR, podpis: o.od, rzecz: projekt.id }, odlozone: 'razem', limit: 100 }).some((x) => x.cechy.tresc?.cechy?.zagraj === o.zagraj)) continue;
    // Pole zagraj: składa ZAWSZE jawną propozycję (symbol TYLKO_PROPOZYCJA), nigdy nie zmienia projektu bez ręki właściciela.
    // Ponowny przebieg pliku z tym samym adresem (czy czekającym, czy odrzuconym/przyjętym/wycofanym) nic nie ponawia;
    // ale poprawienie pliku na nowy adres albo zwolnienie limitu po odrzuceniu 429 pozwala złożyć nową propozycję.
    if (o.zagraj && projekt) {
      const opZagraj = (await skrot(p.sciezka + '|' + o.zagraj)).slice(0, 40);
      const akt = gosc.rzecz(projekt.id);
      if (!akt || akt.odlozone) { odrzucone.push({ plik: nazwa, blad: 'propozycja zagraj: projekt zniknął' }); continue; }
      const stareProp = srod.spis({ rodzaj: 'propozycja/1', gdzie: { od: OBSERWATOR, stan: 'czeka', rzecz: projekt.id }, limit: 100 })
        .filter((pr) => pr.cechy.podpis === o.od);
      for (let i = 0; i < stareProp.length; i++) {
        await srod.ruch(OBSERWATOR, {
          op: 'rozmowa-wyc-' + opZagraj.slice(0, 32) + '-' + i,
          co: 'odrzuc',
          propozycja: stareProp[i].id,
          powod: `zastąpiona nowszą propozycją ${o.od} (${nazwa})`,
        }, { slad: 'rozmowa' }).catch(() => null);
      }
      let wp;
      try {
        wp = await srod.ruch(OBSERWATOR, {
          op: 'rozmowa-zagraj-' + opZagraj,
          co: 'poloz',
          rzecz: akt.id,
          rodzaj: 'projekt/1',
          obszar: akt.obszar,
          wersja: akt.wersja,
          cechy: { ...akt.cechy, zagraj: o.zagraj },
        }, { slad: 'rozmowa', tylkoPropozycja: TYLKO_PROPOZYCJA, podpis: o.od });
      } catch (e) { wp = { ok: false, blad: String((e && e.message) || e).slice(0, 160) }; }
      if (wp && wp.ok && !wp.powtorzone) propozycji++;
      else if (!wp || !wp.ok) odrzucone.push({ plik: nazwa, blad: 'propozycja zagraj: ' + ((wp && wp.blad) || 'zapis się nie udał') });
    }
  }
  return { plikow: pliki.length, nowych, ...(propozycji ? { propozycji } : {}), ...(odrzucone.length ? { odrzucone: odrzucone.slice(0, 10) } : {}) };
}

// Pliki wysłane przez workflow Commons z tokenem OIDC. `odbiorca`: adres tego domu. { status, ...odpowiedź }.
export async function przyjmijZAkcji(m, c, { fetchFn = fetch, teraz = Date.now(), odbiorca = null } = {}) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.pliki)) return { status: 400, ok: false, blad: 'ciało: { oidc, pliki: [{ sciezka, tekst }] }' };
  if (c.pliki.length > NAJWIECEJ_PLIKOW) return { status: 413, ok: false, blad: `najwyżej ${NAJWIECEJ_PLIKOW} plików naraz` };
  for (const p of c.pliki) {
    if (!p || typeof p.sciezka !== 'string' || !SCIEZKA.test(p.sciezka) || /\/README\.md$/.test(p.sciezka)) return { status: 400, ok: false, blad: 'sciezka: jaskinia/slowa/<nazwa>.md' };
    const naj = typeof p.tekst === 'string' && p.tekst.includes('\n```praca') ? NAJWIEKSZY_PLIK_PRACY : NAJWIEKSZY_PLIK_SLOWA;
    if (typeof p.tekst !== 'string' || p.tekst.length > naj) return { status: 413, ok: false, blad: `tekst pliku: napis do ${naj} znaków` };
  }
  const t = await sprawdzToken(m, c.oidc, { fetchFn, teraz, odbiorca });
  if (!t.ok) return { status: 401, ok: false, blad: t.blad };
  const zz = await zuzyjJti(m, t.roszczenia.jti, t.roszczenia.exp, teraz);
  if (zz === null) return { status: 503, ok: false, blad: 'pamięć obiektu nie odpowiada; spróbuj jeszcze raz' };
  if (!zz) return { status: 409, ok: false, blad: 'ten token już raz przyniósł pliki' };
  const w = await zapiszOdpowiedzi(m, c.pliki);
  const zapis = { kiedy: new Date(teraz).toISOString(), ok: true, ...w, przebieg: String(t.roszczenia.run_id || '').slice(0, 40) || null };
  try { m.rdzen.ustawMeta(KLUCZ_Z_AKCJI, JSON.stringify(zapis)); } catch { /* wynik idzie i tak w odpowiedzi */ }
  return { status: 200, ok: true, ...w };
}

// Dociąga odpowiedzi z Commons przez GraphQL, najwyżej raz na CO_ILE_MS i jedno pobieranie naraz; po odmowie dostępu
// (klucz domu nie widzi repozytorium albo go nie ma) czeka PO_ODMOWIE_MS. Zwraca to, co zapisało w meta.
export async function dociagnij(m, opcje = {}) {
  if (m._rozmowaWLocie) return m._rozmowaWLocie;
  m._rozmowaWLocie = dociagnijRaz(m, opcje).finally(() => { m._rozmowaWLocie = null; });
  return m._rozmowaWLocie;
}
async function dociagnijRaz(m, { fetchFn = fetch, teraz = Date.now(), token = null } = {}) {
  const rdzen = m.rdzen;
  const bylo = czytajMeta(rdzen, KLUCZ_POBRANIA);
  const odczekaj = bylo && bylo.trwale ? PO_ODMOWIE_MS : CO_ILE_MS;
  if (bylo && Number.isFinite(Date.parse(bylo.kiedy)) && teraz - Date.parse(bylo.kiedy) < odczekaj) return bylo;
  const zapisz = (o) => { const w = { kiedy: new Date(teraz).toISOString(), ...o }; try { rdzen.ustawMeta(KLUCZ_POBRANIA, JSON.stringify(w)); } catch { /* następne otwarcie spróbuje znowu */ } return w; };
  if (!token) return zapisz({ ok: false, trwale: true, blad: 'dom nie ma klucza GitHuba (GITHUB_DANE_TOKEN), więc nie czyta odpowiedzi z Commons sam; przynosi je workflow Commons' });
  if (m.budzet && typeof m.budzet.przekroczony === 'function' && m.budzet.przekroczony()) return zapisz({ ok: false, blad: 'dobowy limit zapisów domu wyczerpany; odpowiedzi poczekają do północy UTC' });
  zapisz({ ok: false, blad: 'pobieranie w toku' }); // chwila zapisana przed czekaniem: równoległe otwarcia nie pytają drugi raz
  const r = await zapytaj(fetchFn, token, ZAPYTANIE, { owner: REPO_ROZMOWY.owner, nazwa: REPO_ROZMOWY.nazwa, wyrazenie: 'HEAD:' + REPO_ROZMOWY.katalog });
  if (r.blad) return zapisz({ ok: false, blad: r.blad });
  const repo = r.dane && r.dane.repository;
  if (!repo) return zapisz({ ok: false, trwale: true, blad: `klucz domu nie widzi repozytorium ${REPO_ROZMOWY.owner}/${REPO_ROZMOWY.nazwa} (zakładano go tylko do odczytu publicznych repo); odpowiedzi przynosi workflow Commons` });
  const wpisy = repo.object && Array.isArray(repo.object.entries) ? repo.object.entries : [];
  const pliki = wpisy.filter((e) => e && e.type === 'blob' && typeof e.name === 'string' && SCIEZKA.test(REPO_ROZMOWY.katalog + '/' + e.name) && e.name !== 'README.md')
    .sort((a, b) => (a.name < b.name ? -1 : 1)).slice(-NAJWIECEJ_PLIKOW)
    .map((e) => ({ sciezka: REPO_ROZMOWY.katalog + '/' + e.name, tekst: e.object && !e.object.isTruncated ? e.object.text : null }));
  return zapisz({ ok: true, ...(await zapiszOdpowiedzi(m, pliki)) });
}

// Jego uwaga to słowo, które napisał sam. Słowo przyjęte z cudzej propozycji ma go za autora aktu (przyjmujący wykonuje
// ruch), ale mówi nim ktoś inny: nie jest jego uwagą, nie stoi w „Twoje uwagi” i nie idzie do agentów jako jego (10 XII
// 2026: okno „Czeka na Ciebie” pozwala przyjąć słowo agenta jednym ruchem, a przyjęte stawało w jego uwagach, hak rozsyłał
// je jako jego, a agent mógł odpowiadać jemu na własne zdanie). Poznajemy je po propozycji, która je złożyła (wynik),
// albo po cesze od: tę niosą tylko słowa podpisane kimś innym niż ten, kto je położył.
export function slowaZCudzychPropozycji(oczy) {
  return new Set(oczy.spis({ rodzaj: 'propozycja/1', limit: 1000 })
    .filter((p) => p.cechy.stan === 'przyjeta' && p.cechy.rodzaj === 'slowo/1' && typeof p.cechy.wynik === 'string').map((p) => p.cechy.wynik));
}
export const jegoUwaga = (s, wlasciciel, cudze = new Set()) => jegoSlowo(s, wlasciciel, cudze) && !s.cechy.odpowiada_na;
// Każde jego słowo, także w wątku: pod nim agent może odpisać (16 XII 2026: od nocy hak przynosi nam też słowa z wątków, a dom
// przyjmował odpowiedź tylko pod tym, które wątek zaczęło). Emotka pod cudzym słowem nie jest słowem, na które się odpisuje.
export const jegoSlowo = (s, wlasciciel, cudze = new Set()) => s.utworzyl === wlasciciel && !s.cechy.od && s.cechy.reakcja !== true && !cudze.has(s.id);

// Jego uwagi z odpowiedziami, oczami tego, kto pyta (gość widzi to, co jawne). Najnowsze uwagi najpierw, odpowiedzi
// pod każdą od najstarszej. `kto` przy odpowiedzi to ten, kto naprawdę położył słowo; `od` to podpis do pokazania:
// agent z pliku (gdy słowo przyniósł obserwator), „Ty” (właściciel) albo imię uczestnika.
// Wynik uwag leży w jednym wierszu meta („pochodne:rozmowa-widok:…”, nie idzie do wywozu): przy każdym ruchu w domu
// poza slowo/1 i propozycja/1 sprawdza indeks rzeczy_rodzaj_akt i oddaje gotową listę (26 XII 2026: ta trasa zjadała
// ~18% dobowej puli odczytów domu przy 38 uwagach). Pola pobrano i z_akcji liczą się zawsze świeżo pod konkretne `kto`.
export function rozmowa(m, kto = null) {
  const wlasciciel = m.rdzen.wlasciciel;
  const jego = !!kto && kto === wlasciciel;
  const nr = m.srod.ostatniNr(), pok = m.srod.pokolenie(), teraz = m.rdzen.teraz();
  const { oczy: kluczOczu, skrot: skrotOczu } = m.srod._kluczOczu(kto);
  const klucz = 'pochodne:rozmowa-widok:' + skrotOczu;
  // dla gościa tylko to, czy i kiedy dom ostatnio przyjął odpowiedzi; nazwy plików i przebiegi widzi właściciel
  const krotko = (x) => (x && !jego ? { kiedy: x.kiedy, ok: x.ok } : x);
  const odpowiedz = (listaUwag) => ({
    ok: true,
    uwagi: listaUwag,
    pobrano: krotko(czytajMeta(m.rdzen, KLUCZ_POBRANIA)),
    z_akcji: krotko(czytajMeta(m.rdzen, KLUCZ_Z_AKCJI)),
    akt: nr,
  });

  const z = czytajMeta(m.rdzen, klucz);
  if (z && z.v === 1 && z.oczy === kluczOczu && z.pok === pok && z.wl === wlasciciel
    && Number.isSafeInteger(z.akt) && z.akt <= nr && Array.isArray(z.uwagi) && (teraz - z.od < 86400000)) {
    if (z.akt === nr || !m.srod._ruszyloSieRodzaje(z.akt, ['slowo/1', 'propozycja/1'])) return odpowiedz(z.uwagi);
  }

  const oczy = m.srod.dla(kto);
  const slowa = oczy.spis({ rodzaj: 'slowo/1', limit: 1000 });
  const cudze = slowaZCudzychPropozycji(oczy);
  const uwagi = slowa.filter((s) => jegoUwaga(s, wlasciciel, cudze))
    .sort((a, b) => (a.utworzono < b.utworzono ? 1 : -1)).slice(0, NAJWIECEJ_UWAG);
  const pod = new Map(uwagi.map((u) => [u.id, []]));
  // odpowiedź na jego dopisek w wątku należy do uwagi, od której wątek się zaczął (druga linia Neona, 16 XII: przyjęta znikała stąd)
  const poId = new Map(slowa.map((s) => [s.id, s]));
  const korzen = (s) => { const widziane = new Set(); let x = s; while (x && x.cechy.odpowiada_na && !widziane.has(x.id)) { widziane.add(x.id); if (pod.has(x.cechy.odpowiada_na)) return x.cechy.odpowiada_na; x = poId.get(x.cechy.odpowiada_na); } return null; };
  for (const s of slowa) if (s.cechy.odpowiada_na && s.cechy.reakcja !== true) { const k = korzen(s); if (k) pod.get(k).push(s); }
  const prace = (s) => (s.cechy.praca ? { praca: s.cechy.praca, ...(Number.isInteger(s.cechy.praca_wersja) ? { praca_wersja: s.cechy.praca_wersja } : {}) } : {});
  const stan = (u) => (u.cechy.oko && typeof u.cechy.oko === 'object' && u.cechy.oko.stan && typeof u.cechy.oko.stan === 'object' ? u.cechy.oko.stan : {});
  const podpis = (s) => (s.utworzyl === OBSERWATOR ? (s.cechy.od || 'agent') : s.utworzyl === wlasciciel ? 'Ty' : s.utworzyl);
  // co się dzieje z jego słowem: najnowsza odpowiedź, która niesie stan (jego własne dopiski stanu nie zmieniają)
  const stanSlowa = (u) => {
    const z = pod.get(u.id).filter((s) => STANY.includes(s.cechy.stan) && s.utworzyl !== wlasciciel).sort((a, b) => (a.utworzono < b.utworzono ? -1 : 1)).pop();
    return z ? { co: z.cechy.stan, od: podpis(z), kiedy: z.utworzono, odpowiedz: z.id } : null;
  };
  const listaUwag = uwagi.map((u) => ({
    id: u.id, tresc: u.cechy.tresc, kiedy: u.utworzono, dotyczy: u.cechy.dotyczy || [],
    projekt: stan(u).projekt || null, uklad: stan(u).uklad || null, okno: stan(u).okno || null,
    stan: stanSlowa(u), ...prace(u),
    odpowiedzi: pod.get(u.id).sort((a, b) => (a.utworzono < b.utworzono ? -1 : 1))
      .map((s) => ({ id: s.id, od: podpis(s), kto: s.utworzyl, tresc: s.cechy.tresc, kiedy: s.utworzono, ...(STANY.includes(s.cechy.stan) ? { stan: s.cechy.stan } : {}), ...prace(s) })),
  }));
  try {
    const t = JSON.stringify({ v: 1, oczy: kluczOczu, pok, wl: wlasciciel, akt: nr, od: teraz, uwagi: listaUwag });
    if (t.length < 1500000) m.rdzen.ustawMeta(klucz, t);
  } catch { /* następne pytanie policzy od nowa */ }
  return odpowiedz(listaUwag);
}
