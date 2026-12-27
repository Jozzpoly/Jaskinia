#!/usr/bin/env node
// Wszystkie próby ręki po kolei, na świeżym domu u siebie. Status: próba (TYMCZASOWE.md).
//
//   node proby/reka/wszystkie.mjs                          każda próba z tego folderu
//   node proby/reka/wszystkie.mjs panel tpanel             tylko te
//   node proby/reka/wszystkie.mjs --czesc 2/6 --zrzuty x   druga z sześciu części, równych czasem (czasy.json); zrzuty ekranu do folderu x
//
// Po co. 24 XII o 2:31 weszła zmiana, po której komunikat „Twój układ leży w kopiach” znikał, zanim ktoś go przeczytał. Próba, która to widzi
// (nowe-urzadzenie.cjs), leżała w repozytorium od wieczora, ale puszczał ją tylko jej autor. Teraz puszcza ją maszyna (.github/workflows/reka.yml).
//
// Dom wstaje z tools/dom-u-siebie.mjs i nie pyta żywego adresu o nic. Próba, która wchodzi jako właściciel albo czyta dziennik domu, dostaje dom nietknięty,
// a po niej wstaje następny. Kto dostał NIE, próbuje raz jeszcze od zera: wolna maszyna myli się raz, usterka dwa razy; wypis mówi, co przeszło dopiero za
// drugim razem. Nowa próba wchodzi do przebiegu sama, jeśli bierze argumenty jak inne: const [BAZA, OUT, W, H] = …
//
// Spis projektów jest przypięty do jednej chwili (24 XII 2026): próby zakładają, że na wierzchu stoi JV Web, a tego dnia jeden zapis w innym projekcie zrobił
// czerwone wszystkie gałęzie naraz. Na dzisiejszych danych: --zywe-dane; maszyna puszcza to raz w nocy, bo krzywy napis przy prawdziwej nazwie też jest usterką.
// Gdy przypięta chwila się zestarzeje (projekty przestaną być „żywe”), przesuń STALE na nowszy zapis gałęzi gh-pages starej Jaskini i popraw próby razem z nim.
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync, appendFileSync, openSync, closeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const TU = dirname(fileURLToPath(import.meta.url)), KORZEN = resolve(TU, '../..'), arg = process.argv.slice(2);
const STALE = 'https://raw.githubusercontent.com/Jozzpoly/Jozz-Cave-Workbench/e58dfc0b214e6f6294e4fcf8010536098eb75412/dane/library.json', zywe = arg.indexOf('--zywe-dane') >= 0 && arg.splice(arg.indexOf('--zywe-dane'), 1).length > 0;
const opcja = (n, brak) => { const i = arg.indexOf('--' + n); return i < 0 ? brak : arg.splice(i, 2)[1]; };
const [ktora, zIlu] = opcja('czesc', '1/1').split('/').map(Number), ZRZUTY = resolve(opcja('zrzuty', null) ?? mkdtempSync(join(tmpdir(), 'reka-'))), PORT = +opcja('port', 8971), CZAS = 300e3;
// argumenty prób, które piszą je po swojemu; klik.mjs i wersje.mjs prowadzą Edge albo Chrome z systemu, a prawdziwa-mysz/ prawdziwą mysz
const INACZEJ = { oc: [], liczniki: [], 'czeka-prosby': ['OUT'], 'gry-ta-sama-strona': ['OUT'], 'jedna-odpowiedz': ['OUT'], nr: ['OUT'], 'telefon-gra': ['OUT'], 'telefon-uciete': ['OUT'], wejscia: ['OUT'] };
const proby = readdirSync(TU).filter((f) => f.endsWith('.cjs')).map((f) => f.slice(0, -4)).sort().map((nazwa) => {
  const t = readFileSync(join(TU, nazwa + '.cjs'), 'utf8'), m = /\[BAZA((?:, [A-Z]+)*)\] = /.exec(t);
  return { nazwa, bierze: INACZEJ[nazwa] || (m ? m[1].split(', ').filter(Boolean) : null), swiezy: /__dom\/wejdz|\bLOG\b/.test(t) };
});
const zle = proby.filter((p) => !p.bierze); if (zle.length) { console.error('Nie wiem, jakie argumenty biorą: ' + zle.map((p) => p.nazwa).join(', ') + '. Napisz const [BAZA, OUT, W, H] = … albo dopisz je w INACZEJ.'); process.exit(2); }
const nieznane = arg.filter((n) => !proby.some((p) => p.nazwa === n)); if (nieznane.length) { console.error('Nie ma prób: ' + nieznane.join(', ')); process.exit(2); }
// Części są równe czasem, nie liczbą: przy „co ósmej” jedna maszyna kończyła po dziewięciu minutach, a inna po dziewiętnastu, i wszyscy czekali na tę drugą (27 XII 2026). czasy.json to sekundy z jednego przebiegu na maszynie
// GitHuba; stary albo brakujący czas niczego nie psuje, tylko dzieli mniej równo. Najdłuższa próba idzie zawsze tam, gdzie jest najmniej
const CZASY = JSON.parse(readFileSync(join(TU, 'czasy.json'), 'utf8')), ile = (p) => CZASY[p.nazwa] ?? 40;
function czesc(l, n, z) { const k = Array.from({ length: z }, () => ({ s: 0, l: [] })); for (const p of [...l].sort((a, b) => ile(b) - ile(a) || (a.nazwa < b.nazwa ? -1 : 1))) { const c = k.reduce((a, b) => (b.s < a.s ? b : a)); c.l.push(p); c.s += ile(p) + 5; } return k[n - 1].l; }
const lista = arg.length ? proby.filter((p) => arg.includes(p.nazwa)) : czesc(proby, ktora, zIlu);
const spij = (ms) => new Promise((r) => setTimeout(r, ms));
// Bez Playwrighta (tak jest na komputerze Jozza) próby idą na Edge albo Chrome z systemu, przez tools/pw: niczego się nie instaluje ani nie pobiera
const env = { ...process.env }; try { createRequire(join(TU, 'x.cjs')).resolve('playwright'); } catch { env.NODE_PATH = [resolve(KORZEN, 'tools/pw'), process.env.NODE_PATH].filter(Boolean).join(delimiter); console.log('Playwrighta tu nie ma: próby idą na przeglądarce z systemu (tools/pw).'); }

// Spis projektów pobiera się raz na przebieg i każdy dom bierze go z dysku. Do 25 XII pobierał go każdy dom z osobna, sześć maszyn naraz, a gdy GitHub odmówił, dom stał bez projektów
// i próby mówiły NIE dwa razy z rzędu, choć strona była dobra (pulpit-z-rak i sciana przy #463; u siebie obie zielone).
const SPIS_ZYWY = 'https://jozzpoly.github.io/Jozz-Cave-Workbench/dane/library.json'; let spis = process.env.JASKINIA_FAKTY || (zywe ? SPIS_ZYWY : STALE);
if (/^https?:/.test(spis)) {
  const plik = join(ZRZUTY, 'spis-projektow.json'); let blad = null; mkdirSync(ZRZUTY, { recursive: true });
  for (let i = 0; i < 6; i++) { if (i) await spij(4000 * i); try { const o = await fetch(spis); if (!o.ok) throw new Error('odpowiedź ' + o.status); const t = await o.text(); JSON.parse(t); writeFileSync(plik, t); blad = null; break; } catch (e) { blad = e; } }
  if (blad) { console.error('Nie mam spisu projektów (' + blad.message + '), a bez niego próby skłamią. Puść przebieg jeszcze raz.'); process.exit(3); } spis = plik;
}

let dom = null, uzyty = false, nrDomu = 0;
async function zgas() { if (!dom) return; const d = dom; dom = null; if (d.p.exitCode !== null) return; await new Promise((r) => { d.p.once('exit', r); d.p.kill(); setTimeout(() => { d.p.kill('SIGKILL'); r(); }, 5000).unref(); }); }
async function postaw() {
  await zgas(); const log = join(ZRZUTY, `dom-${++nrDomu}.log`), fd = openSync(log, 'w');
  const p = spawn(process.execPath, ['tools/dom-u-siebie.mjs', '--port', String(PORT), '--od-nowa'], { cwd: KORZEN, stdio: ['ignore', fd, fd], env: { ...process.env, JASKINIA_FAKTY: spis } }); closeSync(fd); dom = { p, log };
  for (let i = 0; i < 120; i++) { await spij(500); if (p.exitCode !== null) break; if (/Klucz agenta/.test(readFileSync(log, 'utf8'))) { uzyty = false; return; } }
  throw new Error('dom u siebie nie wstał: ' + readFileSync(log, 'utf8').slice(-600));
}
function pusc(p, raz) {
  const folder = join(ZRZUTY, p.nazwa + (raz > 1 ? '-' + raz : '')); mkdirSync(folder, { recursive: true });
  const a = p.bierze[0] === 'OUT' || p.bierze[0] === 'ZRZUTY' ? [folder, ...(p.bierze.includes('LOG') ? [dom.log] : [])] : p.bierze.includes('OUT') ? ['1366', '768', join(folder, p.nazwa + '.png')] : [];
  return new Promise((r) => {
    const od = Date.now(), c = spawn(process.execPath, [join(TU, p.nazwa + '.cjs'), `http://127.0.0.1:${PORT}`, ...a], { cwd: folder, env }); let tx = '';
    const stop = setTimeout(() => { tx += '\nNIE próba nie skończyła się w 5 minut\n'; c.kill('SIGKILL'); }, CZAS);
    for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { tx += d; });
    c.on('close', (kod) => { clearTimeout(stop); writeFileSync(join(folder, 'wynik.txt'), tx); const nie = tx.split('\n').filter((l) => /^\s*NIE\b/.test(l)), tak = tx.split('\n').filter((l) => /^\s*TAK\b/.test(l)).length;
      r({ tak, nie, kod, s: Math.round((Date.now() - od) / 1000), dobrze: kod === 0 && !nie.length && tak > 0, koniec: ((/^.*(?:Error|Cannot find module|Timeout).*$/m.exec(tx) || [])[0] || tx.trim().split('\n').slice(-3).join(' ⏎ ')).trim().slice(0, 400) }); });
  });
}

const wyniki = []; mkdirSync(ZRZUTY, { recursive: true });
try {
  // powtórka idzie na samym końcu, gdy sąsiednie tory już kończą: próba, która czekała na zegar, a nie na rzecz, przegrywa na zajętej maszynie i zaraz przegrałaby drugi raz (27 XII 2026, „pulpit”)
  const kolej = lista.map((p) => [p, 1]); for (const [p, raz] of kolej) {
    if (!dom || dom.p.exitCode !== null || raz > 1 || (p.swiezy && uzyty)) await postaw(); const w = await pusc(p, raz); uzyty = true; if (p.swiezy) await zgas(); if (!w.dobrze && raz < 2) { kolej.push([p, 2]); console.log(`… ${p.nazwa}: ${w.nie[0] ? w.nie[0].trim().slice(0, 200) : w.koniec.slice(0, 200)} (jeszcze raz na końcu)`); continue; }
    wyniki.push({ ...p, ...w, raz });
    console.log(`${w.dobrze ? 'TAK' : 'NIE'} ${p.nazwa}: ${w.tak}/${w.tak + w.nie.length}, ${w.s} s${w.dobrze && raz > 1 ? ' (za drugim razem)' : ''}`); if (!w.dobrze) for (const l of w.nie.length ? w.nie : ['kod ' + w.kod + ' · ' + w.koniec]) console.log('    ' + l.trim().slice(0, 500));
  }
} finally { await zgas(); }
const padly = wyniki.filter((w) => !w.dobrze), drugie = wyniki.filter((w) => w.dobrze && w.raz > 1);
console.log(`\n${wyniki.length - padly.length}/${wyniki.length} prób ręki przeszło${drugie.length ? `, za drugim razem: ${drugie.map((w) => w.nazwa).join(', ')}` : ''}. Zrzuty i pełne wypisy: ${ZRZUTY}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Próby ręki ${ktora}/${zIlu}: ${wyniki.length - padly.length}/${wyniki.length}\n\n| Próba | Wynik | Czas |\n| --- | --- | --- |\n` + wyniki.map((w) => `| ${w.nazwa} | ${w.dobrze ? (w.raz > 1 ? 'TAK, za drugim razem' : 'TAK') : 'NIE: ' + (w.nie[0] || w.koniec).replace(/\|/g, '/').trim().slice(0, 300)} | ${w.s} s |`).join('\n') + '\n');
process.exit(padly.length ? 1 : 0);
