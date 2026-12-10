// Lista pól dokumentu Jaskini: które liczy dom, a które są jeszcze z pliku starej (A1, 10 XII 2026, Opus Code).
// Czyta żywy dokument (jedno żądanie, ok. 130 wierszy bazy na zimno, 0 na ciepło) albo plik z dysku i drukuje listę pole po
// polu z liczbą repozytoriów, w których wartość dał dom. To jest dowód do docs/dane-jaskini.md: lista pochodzi z samego
// dokumentu (estate.zrodla.pola liczy worker/jaskinia-dane.mjs przy składaniu), a nie z opisu.
//
//   node tools/pola-jaskini.mjs                                   # dokument spod jego adresu
//   node tools/pola-jaskini.mjs https://inny-adres/api/srodowisko/jaskinia
//   node tools/pola-jaskini.mjs dokument.json                     # zapisany wcześniej
import { readFileSync, existsSync } from 'node:fs';

const ADRES = 'https://jaskinia.jozzpoly.workers.dev/api/srodowisko/jaskinia';
const zrodlo = process.argv[2] || ADRES;

async function wczytaj() {
  if (existsSync(zrodlo)) return { d: JSON.parse(readFileSync(zrodlo, 'utf8')), koszt: null };
  const odp = await fetch(zrodlo, { headers: { 'user-agent': 'jaskinia-pola/1' } });
  if (!odp.ok) throw new Error(`${zrodlo}: ${odp.status} ${(await odp.text()).slice(0, 200)}`);
  return { d: await odp.json(), koszt: odp.headers.get('x-koszt') };
}

const kiedy = (iso) => { const t = Date.parse(iso || ''); return Number.isFinite(t) ? `${new Date(t).toISOString().slice(0, 16).replace('T', ' ')} UTC (${Math.round((Date.now() - t) / 60000)} min temu)` : 'brak'; };

const { d, koszt } = await wczytaj();
const Z = (d.estate && d.estate.zrodla) || {};
const P = Z.pola;
if (!P) { console.error('Ten dokument nie mówi, skąd są pola (estate.zrodla.pola): dom sprzed 10 XII 2026 albo nie z domu.'); process.exit(1); }
console.log(`Dokument: ${zrodlo}${koszt ? `  (${koszt})` : ''}`);
console.log(`Złożony przez: ${Z.zlozone || '?'} · odcisk ${Z.odcisk || '?'}`);
console.log(`Sprawdzone z GitHuba: ${kiedy(Z.sprawdzone)}`);
console.log(`Plik starej: ${kiedy(Z.plik && Z.plik.replace(/\+00:00$/, ':00Z'))}`);
console.log('');
const n = P.repozytoriow || 0;
const wiersze = Object.entries(P.repo || {});
const szer = Math.max(...wiersze.map(([k]) => k.length), 12);
console.log(`Pola rekordu repozytorium (${n} repo): dom / plik`);
for (const [k, v] of wiersze) console.log(`  ${k.padEnd(szer)}  ${String(v.dom).padStart(3)} / ${String(v.plik).padEnd(3)} ${v.dom === n ? 'DOM ' : v.dom ? 'CZĘŚĆ' : 'PLIK'}  ${v.nazwa}`);
console.log('');
console.log('Części całości:');
for (const [k, v] of Object.entries(P.calosc || {})) console.log(`  ${k.padEnd(28)} ${v.skad === 'dom' ? 'DOM ' : 'PLIK'}  ${v.nazwa}`);
const zDomu = wiersze.filter(([, v]) => v.dom === n).length, czesc = wiersze.filter(([, v]) => v.dom && v.dom < n).length;
console.log('');
console.log(`Razem: ${zDomu} pól repo w całości z domu, ${czesc} częściowo, ${wiersze.length - zDomu - czesc} z pliku; ` +
  `${Object.values(P.calosc || {}).filter((v) => v.skad === 'dom').length} z ${Object.keys(P.calosc || {}).length} części całości z domu.`);
