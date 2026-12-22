// Sprzątanie gałęzi Jaskini bez niczyjej pamięci (17 XII 2026, Opus Code, na słowa właściciela z tego dnia: „potrzebujemy
// systemu aby agenci sami usuwali stare branche”). Następca skryptu Fable z 20 XI (wspólna pamięć agentów,
// narzedzia/sprzatanie-galezi/sprzataj.sh), który działał tylko wtedy, gdy ktoś go uruchomił: od 20 XI do 17 XII nie
// uruchomił go nikt i gałęzi znów było 41. Teraz chodzi sam raz w tygodniu (.github/workflows/sprzatanie-galezi.yml).
//
//   node tools/sprzataj-galezie.mjs             na sucho: wypisuje werdykt każdej gałęzi, niczego nie rusza
//   node tools/sprzataj-galezie.mjs --naprawde  kasuje
//
// Zasady (werdykt() niżej, sprawdzane w sprzataj-galezie.test.mjs):
//   1. Nie rusza main, gałęzi z otwartym zgłoszeniem i listy ZOSTAJA.
//   2. Gałąź, której każda zmiana jest już w main (albo której zgłoszenie scalono dokładnie z tego commita), kasuje, gdy
//      ostatni commit ma co najmniej 36 godzin. Nic nie ginie: commity są w main.
//   3. Gałąź z niescaloną pracą i bez otwartego zgłoszenia, nieruszana od 14 dni, dostaje tag archiwum/<nazwa> i dopiero
//      potem znika. Praca zostaje pod tagiem; gałąź wraca jednym poleceniem z wypisu.
//   4. Reszta zostaje. Gałęzi chronionej regułą repozytorium agent nie skasuje; wypis mówi, które z nich są już tylko
//      ciężarem, żeby właściciel mógł je zdjąć z reguły ręką.
//
// Czego to kosztuje poza repo: skasowanie gałęzi kasuje jej podgląd w Cloudflare razem z jego bazą (auto_delete).
// Skrypt tej bazy NIE czyta (pierwszy odczyt zimnego podglądu zasiewa Miejsce i kosztuje ok. 3% dobowych zapisów konta). Kto daje
// właścicielowi link do podglądu, ten przenosi jego słowa i nastawy do domu albo dopisuje gałąź do ZOSTAJA.
// Właściciel używa swojego adresu (main), a podglądy są naszymi warsztatami (jego słowa z 20 XI: repo jest naszą
// kompetencją), więc to świadoma cena, nie przypadek.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

export const ZOSTAJA = new Set([
  'main',
  // chronione regułą „ochrona” (agent ich nie skasuje; zob. CIEZAR niżej)
  'fable/srodowisko', 'claude/miejsce-wspolne-2026-11-11', 'opus-code/drzwi',
  // zostawione świadomie 20 XI przy pierwszym sprzątaniu
  'experiment/coopege-studio-donor-2026-11-05', 'podglad/dowody-studio-r2', 'security/redact-public-infrastructure-debt',
]);
export const CHRONIONE = new Set(['main', 'fable/srodowisko', 'claude/miejsce-wspolne-2026-11-11', 'opus-code/drzwi']);
export const SCALONA_PO_GODZINACH = 36;
export const PORZUCONA_PO_DNIACH = 14;

// g: { nazwa, wiekGodzin, nowych (zmian spoza main), scalonePr (zgłoszenie scalone z tego commita), otwartePr }
export function werdykt(g) {
  if (ZOSTAJA.has(g.nazwa)) return { co: 'zostaje', czemu: CHRONIONE.has(g.nazwa) ? 'chroniona regułą' : 'na liście ZOSTAJA' };
  if (g.otwartePr) return { co: 'zostaje', czemu: 'otwarte zgłoszenie' };
  const scalona = g.nowych === 0 || g.scalonePr;
  if (scalona) {
    return g.wiekGodzin >= SCALONA_PO_GODZINACH
      ? { co: 'kasuj', czemu: g.nowych === 0 ? 'cała w main' : 'zgłoszenie scalone z tego commita' }
      : { co: 'zostaje', czemu: `scalona, ale świeża (${Math.floor(g.wiekGodzin)} h)` };
  }
  return g.wiekGodzin >= PORZUCONA_PO_DNIACH * 24
    ? { co: 'archiwizuj', czemu: `${g.nowych} zmian poza main, nieruszana ${Math.floor(g.wiekGodzin / 24)} dni` }
    : { co: 'zostaje', czemu: `${g.nowych} zmian poza main, ruszana ${Math.floor(g.wiekGodzin / 24)} dni temu` };
}

// Gałąź chroniona, która nic już nie niesie: do zdjęcia z reguły ręką właściciela.
export const ciezar = (g) => CHRONIONE.has(g.nazwa) && g.nazwa !== 'main' && g.nowych === 0 && g.wiekGodzin >= PORZUCONA_PO_DNIACH * 24;

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 << 20 }).trim();
const gh = (...a) => JSON.parse(execFileSync('gh', a, { encoding: 'utf8', maxBuffer: 64 << 20 }));

function zbierz() {
  git('fetch', '--quiet', '--prune', 'origin', '+refs/heads/*:refs/remotes/origin/*');
  const teraz = Date.now();
  const prs = gh('pr', 'list', '--state', 'all', '--limit', '1000', '--json', 'headRefName,headRefOid,state');
  return git('ls-remote', '--heads', 'origin').split('\n').filter(Boolean).map((w) => {
    const [sha, ref] = w.split('\t');
    const nazwa = ref.replace('refs/heads/', '');
    const ct = Number(git('log', '-1', '--format=%ct', sha)) * 1000;
    const nowych = git('cherry', 'origin/main', sha).split('\n').filter((x) => x.startsWith('+')).length;
    const moje = prs.filter((p) => p.headRefName === nazwa);
    return {
      nazwa, sha, wiekGodzin: (teraz - ct) / 3_600_000, nowych,
      otwartePr: moje.some((p) => p.state === 'OPEN'),
      scalonePr: moje.some((p) => p.state === 'MERGED' && p.headRefOid === sha),
    };
  });
}

function main() {
  const naprawde = process.argv.includes('--naprawde');
  const galezie = zbierz().map((g) => ({ ...g, w: werdykt(g) })).sort((a, b) => a.nazwa.localeCompare(b.nazwa));
  const linie = [`# Sprzątanie gałęzi ${new Date().toISOString().slice(0, 16)}Z ${naprawde ? '(naprawdę)' : '(na sucho)'}`, ''];
  const zrobione = [], nieudane = [];
  for (const g of galezie) {
    if (g.w.co === 'zostaje') continue;
    if (!naprawde) { zrobione.push(g); continue; }
    try {
      if (g.w.co === 'archiwizuj') git('push', '--quiet', 'origin', `${g.sha}:refs/tags/archiwum/${g.nazwa}`);
      // Kasuje tylko wtedy, gdy gałąź dalej stoi na sprawdzonym commicie: czyjś świeży commit ją ocala.
      git('push', '--quiet', `--force-with-lease=refs/heads/${g.nazwa}:${g.sha}`, 'origin', `:refs/heads/${g.nazwa}`);
      zrobione.push(g);
    } catch (e) { nieudane.push({ g, blad: String(e.stderr || e.message || e).split('\n').filter(Boolean).slice(-1)[0] }); }
  }
  const wiersz = (g) => `- \`${g.nazwa}\` ${g.w.czemu} · wraca: \`git push origin ${g.w.co === 'archiwizuj' ? `archiwum/${g.nazwa}` : g.sha}:refs/heads/${g.nazwa}\``;
  linie.push(`## ${naprawde ? 'Skasowane' : 'Do skasowania'} (${zrobione.length})`, ...zrobione.map(wiersz), '');
  if (nieudane.length) linie.push(`## Nie wyszło (${nieudane.length})`, ...nieudane.map(({ g, blad }) => `- \`${g.nazwa}\`: ${blad}`), '');
  const zostaja = galezie.filter((g) => g.w.co === 'zostaje');
  linie.push(`## Zostają (${zostaja.length})`, ...zostaja.map((g) => `- \`${g.nazwa}\` ${g.w.czemu}`), '');
  const reka = galezie.filter(ciezar);
  if (reka.length) linie.push(`## Tylko ręką właściciela (${reka.length})`, 'Chronione regułą „ochrona”, a ich kod jest już cały w main. Zanim znikną, agent sprawdza, co właściciel zostawił w ich podglądach (AGENTS.md, pkt 4). Zdjęcie: Settings → Rules → Rulesets → ochrona, usunąć je z listy gałęzi; następne sprzątanie skasuje je samo, gdy zniknie też z ZOSTAJA.', ...reka.map((g) => `- \`${g.nazwa}\``), '');
  const tekst = linie.join('\n');
  console.log(tekst);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, tekst + '\n');
  if (nieudane.length) process.exitCode = 1;
}

if (/sprzataj-galezie\.mjs$/.test(process.argv[1] || '')) main();
