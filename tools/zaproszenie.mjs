// Zaproszenie właściciela: jednorazowy link, który zakłada mu wejście dotknięciem (worker/drzwi-http.mjs: ZAPROSZENIE).
// 8 XII 2026, Opus Code, po niezależnym ataku na drzwi (I1, J1, pkt 2, C2): żeton ma być zawsze silny, termin krótki,
// a link ma pojawić się tylko na ekranie agenta, nigdy w pliku, commicie ani logu.
//
//   node tools/zaproszenie.mjs wystaw [godziny=24] [ile=1]   losuje żeton (32 bajty), wpisuje do wrangler.jsonc sam ODCISK
//                                                     z terminem i wypisuje link na ekran; termin najwyżej 72 h; ile: od 1 do 4
//                                                     niezależnych linków naraz (np. 2: komputer i telefon), każdy działa raz
//   node tools/zaproszenie.mjs zdejmij                usuwa zaproszenie z wrangler.jsonc (po użyciu albo gdy nieaktualne)
//
// Po „wystaw” agent commituje wrangler.jsonc (jest w nim tylko odcisk, jawny z natury) i daje właścicielowi link w rozmowie.
// Po użyciu: „zdejmij” i commit. Dopóki odcisk stoi, a termin nie minął, cofnięcie bazy maszyną czasu do chwili sprzed użycia
// przywróciłoby żeton do życia (pamięć użytych zaproszeń leży w bazie), stąd krótki termin i zdejmowanie.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ADRES = 'https://jaskinia.jozzpoly.workers.dev';
const PLIK = join(dirname(fileURLToPath(import.meta.url)), '..', 'wrangler.jsonc');
// [^\r\n]* i \r?: na Windowsie git wyjmuje plik z końcami CRLF (8 XII pierwsze wystawienie padło właśnie na tym)
const LINIA = /^([ \t]*)"ZAPROSZENIE_WLASCICIELA": [^\r\n]*\r?\n/m;

export function noweZaproszenie(godziny = 24, teraz = Date.now(), los = randomBytes) {
  const h = Number(godziny);
  if (!Number.isFinite(h) || h <= 0 || h > 72) throw new Error('termin zaproszenia: od 0 do 72 godzin');
  const zeton = los(32).toString('base64url');
  const skrot = createHash('sha256').update(zeton).digest('hex');
  const wazne_do = new Date(teraz + h * 3600 * 1000).toISOString();
  return { zeton, wartosc: JSON.stringify({ skrot, wazne_do }), wazne_do };
}

// Kilka niezależnych zaproszeń naraz (8 XII wieczorem: komputer i telefon jednym ruchem). Drzwi przyjmują listę do 4 wpisów
// (worker/drzwi-http.mjs: zaproszeniaZUstawien); każdy żeton jest osobny i działa raz.
export const ZAPROSZEN_NAJWYZEJ = 4;
export function noweZaproszenia(ile = 1, godziny = 24, teraz = Date.now(), los = randomBytes) {
  const n = Number(ile);
  if (!Number.isInteger(n) || n < 1 || n > ZAPROSZEN_NAJWYZEJ) throw new Error(`liczba zaproszeń: od 1 do ${ZAPROSZEN_NAJWYZEJ}`);
  const kazde = Array.from({ length: n }, () => noweZaproszenie(godziny, teraz, los));
  return { zetony: kazde.map((z) => z.zeton), wartosc: JSON.stringify(kazde.map((z) => JSON.parse(z.wartosc))), wazne_do: kazde[0].wazne_do };
}

// Wpisuje (albo podmienia) zaproszenie w produkcyjnym bloku vars, zaraz po KLUCZE; reszty pliku, z komentarzami, nie rusza.
export function wpisz(tekst, wartosc) {
  const bez = tekst.replace(LINIA, '');
  const m = /^([ \t]*)"KLUCZE": [^\r\n]*(\r?\n)/m.exec(bez);
  if (!m) throw new Error('nie znalazłem produkcyjnego "KLUCZE" w wrangler.jsonc');
  const linia = `${m[1]}"ZAPROSZENIE_WLASCICIELA": ${JSON.stringify(wartosc)},${m[2]}`;
  return bez.slice(0, m.index + m[0].length) + linia + bez.slice(m.index + m[0].length);
}
export const zdejmij = (tekst) => tekst.replace(LINIA, '');

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [polecenie, godziny = '24', ile = '1'] = process.argv.slice(2);
  const tekst = readFileSync(PLIK, 'utf8');
  if (polecenie === 'wystaw') {
    const z = noweZaproszenia(Number(ile), godziny);
    writeFileSync(PLIK, wpisz(tekst, z.wartosc));
    console.log(`Zaproszenia wpisane do wrangler.jsonc (same odciski, ${z.zetony.length}), ważne do ${z.wazne_do}.`);
    console.log('Linki (tylko na ekran: nie wklejaj ich do pliku, commita, zgłoszenia ani notatki); każdy działa raz, na jednym urządzeniu:');
    z.zetony.forEach((zeton, i) => console.log(`${i + 1}. ${ADRES}/zaproszenie/#z=${zeton}`));
  } else if (polecenie === 'zdejmij') {
    const po = zdejmij(tekst);
    writeFileSync(PLIK, po);
    console.log(po === tekst ? 'W wrangler.jsonc nie było zaproszenia.' : 'Zaproszenie zdjęte z wrangler.jsonc.');
  } else {
    console.log('użycie: node tools/zaproszenie.mjs wystaw [godziny=24] [ile=1] | zdejmij');
    process.exitCode = 2;
  }
}
