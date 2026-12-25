// Testy strażnika. Wzorce są zmyślone; prawdziwe leżą poza repo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parsePatterns, scanText, scanCommitMeta, hashTerm, normalize, scanStaged, scanTree, scanCommits } from './straznik.mjs';

const FAKE = parsePatterns(['# zmyślone wzorce', 'Tajne Repo Xyz', 'Żółwik-Testowy', `sha256:${hashTerm('Ukryta Nazwa')}`].join('\n'));
// Ciągi podobne do sekretów składamy w locie, żeby nie leżały w repo.
const fakeGh = 'gh' + 'p_' + 'A1b2C3d4'.repeat(5);
const fakeKey = '-----BEGIN ' + 'RSA PRIVATE KEY-----';

test('łapie zwykły wzorzec niezależnie od wielkości liter, polskich znaków i interpunkcji', () => {
  assert.equal(scanText('linki: tajne-repo-XYZ/README', FAKE).length, 1);
  assert.equal(scanText('autor: zolwik testowy', FAKE).length, 1);
  assert.equal(scanText('nic tu nie ma', FAKE).length, 0);
});

test('łapie wzorzec podany tylko jako skrót, także w środku zdania', () => {
  const f = scanText('Zrobione przez ukryta  nazwa wczoraj', FAKE);
  assert.deepEqual(f.map(x => x.rule), ['wzorzec-prywatny']);
});

test('nie łapie fragmentu słowa (bez fałszywych alarmów w zwykłym kodzie)', () => {
  assert.equal(scanText('const tajnerepoxyz = 1', FAKE).length, 0);
});

test('łapie sekrety i cudzysłowy drukarskie', () => {
  const rules = t => scanText(t, FAKE).map(x => x.rule);
  assert.deepEqual(rules(`token = ${fakeGh}`), ['token-github']);
  assert.deepEqual(rules(fakeKey), ['klucz-prywatny']);
  assert.deepEqual(rules('README: ' + String.fromCharCode(0x201E) + 'to jest czyjś cytat' + String.fromCharCode(0x201D)), ['cytat-w-cudzyslowie']);
});

test('wagi: sekrety i prywatne wzorce blokują, cudzysłowy i wzorce z prefiksem ostrzez: tylko ostrzegają', () => {
  const P = parsePatterns(['Tajne Repo Xyz', 'ostrzez: Kiedys Jawne Repo'].join('\n'));
  const w = t => scanText(t, P).map(x => x.waga);
  assert.deepEqual(w('tajne repo xyz'), ['blok']);
  assert.deepEqual(w('kiedys-jawne-repo'), ['ostrzezenie']);
  assert.deepEqual(w(String.fromCharCode(0x201E) + 'feedback wlasciciela' + String.fromCharCode(0x201D)), ['ostrzezenie']);
  assert.deepEqual(w(fakeGh), ['blok']);
});

test('wynik nigdy nie zawiera dopasowanego tekstu (logi CI są publiczne)', () => {
  const f = scanText(`Tajne Repo Xyz i ${fakeGh}`, FAKE);
  const shown = JSON.stringify(f);
  assert.ok(!/tajne|xyz/i.test(shown));
  assert.ok(!shown.includes(fakeGh));
  const viaHash = JSON.stringify(scanText('podpis: Ukryta Nazwa', FAKE));
  assert.ok(viaHash.includes('wzorzec-prywatny') && !/ukryta|nazwa/i.test(viaHash));
});

test('sprawdza autora, e-mail i opis commita', () => {
  const f = scanCommitMeta({ author: 'Żółwik Testowy', email: 'a@b.c', committer: 'Claude', cemail: 'x@y.z', message: 'zwykły opis' }, FAKE);
  assert.deepEqual(f.map(x => x.field), ['author']);
});

test('normalizacja polskich liter', () => {
  assert.equal(normalize('ŁÓDŹ Żółć'), 'lodz zolc');
});

test('na prawdziwym repo: zatrzymuje brudny commit w indeksie i brudnego autora w historii', () => {
  const dir = mkdtempSync(join(tmpdir(), 'straznik-'));
  const g = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
  g('init', '-q'); g('config', 'user.name', 'Agent'); g('config', 'user.email', 'agent@example.com');
  writeFileSync(join(dir, 'a.md'), 'czysto\n'); g('add', '.'); g('commit', '-qm', 'start');
  writeFileSync(join(dir, 'b.md'), 'zobacz Tajne Repo Xyz\n'); g('add', 'b.md');
  const cwd = process.cwd(); process.chdir(dir);
  try {
    assert.deepEqual(scanStaged(FAKE).map(x => [x.file, x.rule]), [['b.md', 'wzorzec-prywatny']]);
    g('reset', '-q', 'b.md');
    g('-c', 'user.name=Żółwik Testowy', 'commit', '-q', '--allow-empty', '-m', 'pusty');
    assert.deepEqual(scanCommits(FAKE, 'HEAD~1..HEAD').map(x => x.field), ['author', 'committer']);
  } finally { process.chdir(cwd); }
});

test('nazwy plików z polskimi literami: strażnik czyta je w indeksie i w drzewie, zamiast się wywracać (5 XII 2026)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'straznik-pl-'));
  const g = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
  g('init', '-q'); g('config', 'user.name', 'Agent'); g('config', 'user.email', 'agent@example.com');
  writeFileSync(join(dir, 'żółw-ł.md'), 'zobacz Tajne Repo Xyz\n'); g('add', '.');
  const cwd = process.cwd(); process.chdir(dir);
  try {
    assert.deepEqual(scanStaged(FAKE).map(x => [x.file, x.rule]), [['żółw-ł.md', 'wzorzec-prywatny']]);
    g('commit', '-qm', 'start');
    assert.deepEqual(scanTree(FAKE, 'HEAD').map(x => [x.file, x.rule]), [['żółw-ł.md', 'wzorzec-prywatny']]);
  } finally { process.chdir(cwd); }
});

// Skan zakresu dla zgłoszeń (25 XII 2026): do tego dnia --commits czytał tylko autora i opis commita, więc tego, co commit dołożył do plików, nie widział.
const CLI = fileURLToPath(new URL('./straznik.mjs', import.meta.url));
function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'straznik-zakres-'));
  const g = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  g('init', '-q', '-b', 'main'); g('config', 'user.name', 'Agent'); g('config', 'user.email', 'agent@example.com'); g('config', 'core.autocrlf', 'false');
  const kladz = (plik, tresc, opis) => { writeFileSync(join(dir, plik), tresc); g('add', '-A'); g('commit', '-qm', opis); };
  const { JASKINIA_WZORCE: _, ...env } = process.env, cli = (...a) => { const r = spawnSync(process.execPath, [CLI, ...a], { cwd: dir, env, encoding: 'utf8' }); return { kod: r.status, tekst: r.stdout + r.stderr }; };
  return { dir, g, kladz, cli };
}

test('sekret dodany i usunięty w następnym commicie: drzewo jest czyste, a skan zakresu go zatrzymuje i nie pokazuje', () => {
  const { g, kladz, cli } = repo();
  kladz('a.txt', 'raz\ndwa\n', 'start'); g('checkout', '-qb', 'praca');
  kladz('a.txt', `raz\ndwa\ntoken = ${fakeGh}\n`, 'dodane'); const zly = g('rev-parse', 'HEAD').slice(0, 10); kladz('a.txt', 'raz\ndwa\ntrzy\n', 'usunięte');
  assert.equal(cli('--tree', 'HEAD').kod, 0, 'drzewo HEAD go nie widzi');
  const w = cli('--commits', 'main..HEAD');
  assert.equal(w.kod, 1, w.tekst); assert.match(w.tekst, new RegExp(`BLOK · ${zly} · a\\.txt · linia 3 · token-github`)); assert.ok(!w.tekst.includes(fakeGh.slice(0, 12)), 'log CI jest publiczny');
  assert.match(w.tekst, /commitów: 2/);
});

test('skan zakresu bierze to, co commit dołożył: nie stare wiersze pliku, nie cudzą pracę wciągniętą scaleniem, ale tak to, co weszło w samym scaleniu', () => {
  const { dir, g, kladz, cli } = repo();
  kladz('a.txt', `${fakeKey}\nraz\n`, 'stary wiersz sprzed gałęzi'); g('checkout', '-qb', 'praca'); kladz('a.txt', `nowy\n${fakeKey}\nraz\n`, 'wiersz obok');
  g('checkout', '-q', 'main'); kladz('obcy.txt', `token ${fakeGh}\n`, 'cudze'); g('checkout', '-q', 'praca'); g('merge', '-q', '--no-edit', 'main');
  assert.deepEqual([cli('--commits', 'main..HEAD').kod, cli('--commits', 'HEAD~1..HEAD').kod], [0, 1], 'zakres zgłoszenia nie bierze commitów z main; zakres, w którym są, bierze');
  g('checkout', '-q', 'main'); kladz('b.txt', 'main\n', 'main idzie dalej'); g('checkout', '-q', 'praca'); g('merge', '-q', '--no-commit', '--no-ff', 'main');
  writeFileSync(join(dir, 'w scaleniu żółw.txt'), `x\n${fakeGh}\n`); g('add', '-A'); g('commit', '-qm', 'scalenie z dokładką'); g('rm', '-q', 'w scaleniu żółw.txt'); g('commit', '-qm', 'usunięte');
  const w = cli('--commits', 'main..HEAD'); assert.equal(w.kod, 1, w.tekst); assert.match(w.tekst, /w scaleniu żółw\.txt · linia 2 · token-github/);
});

test('pliki binarne, usunięte i oznaczone w .gitattributes: atrybut -diff nie chowa sekretu, a obraz i usunięcie nie wywracają skanu', () => {
  const { dir, g, kladz, cli } = repo();
  kladz('a.txt', 'x\n', 'start'); g('checkout', '-qb', 'praca'); writeFileSync(join(dir, 'o.png'), Buffer.from([1, 0, 2, 0, 255])); kladz('stary.txt', 'y\n', 'obraz'); g('rm', '-q', 'stary.txt'); g('commit', '-qm', 'usunięty plik');
  assert.equal(cli('--commits', 'main..HEAD').kod, 0);
  writeFileSync(join(dir, '.gitattributes'), '*.txt -diff\n'); kladz('b.txt', `${fakeGh}\n`, 'schowany'); assert.equal(cli('--commits', 'main..HEAD').kod, 1);
});

test('płytkie pobranie i zakres, którego nie ma, zatrzymują skan zamiast udawać sprawdzenie', () => {
  const { dir, kladz, cli } = repo(); kladz('a.txt', `${fakeGh}\n`, 'dodane'); kladz('a.txt', 'x\n', 'usunięte'); kladz('a.txt', 'y\n', 'dalej');
  const plytkie = mkdtempSync(join(tmpdir(), 'straznik-plytkie-')); execFileSync('git', ['clone', '-q', '--depth', '1', pathToFileURL(dir).href, plytkie]);
  const { JASKINIA_WZORCE: _, ...env } = process.env, w = spawnSync(process.execPath, [CLI, '--commits', 'HEAD'], { cwd: plytkie, env, encoding: 'utf8' });
  assert.equal(w.status, 2); assert.match(w.stderr, /płytk/);
  assert.notEqual(cli('--commits', 'nie-ma-takiej..HEAD').kod, 0); assert.notEqual(cli('--commits').kod, 0);
});

// Znalezisko Opusa Code z 4 XI: zła ścieżka do wzorców dawała cichy wynik "czysto".
import { resolvePatternsPath } from './straznik.mjs';

test('wskazany, ale nieistniejący plik wzorców zatrzymuje strażnika zamiast udawać sprawdzenie', () => {
  const cli = fileURLToPath(new URL('./straznik.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [cli, '--tree', 'HEAD'], {
    env: { ...process.env, JASKINIA_WZORCE: '/nie/ma/takiego/pliku-wzorcow.txt' }, encoding: 'utf8',
  });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /nie istnieje/);
});

test('ścieżka w stylu Git Bash zamienia się na ścieżkę Windows tylko na Windows', () => {
  assert.equal(resolvePatternsPath('/c/Users/ktos/wzorce.txt', 'win32'), 'C:/Users/ktos/wzorce.txt');
  assert.equal(resolvePatternsPath('/c/Users/ktos/wzorce.txt', 'linux'), '/c/Users/ktos/wzorce.txt');
  assert.equal(resolvePatternsPath(undefined, 'win32'), undefined);
});
