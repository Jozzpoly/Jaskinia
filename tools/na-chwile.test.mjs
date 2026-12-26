import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { porzucone } from './na-chwile.mjs';

const MODUL = new URL('./na-chwile.mjs', import.meta.url).href;
const dziecko = (gdzie, koniec) => spawnSync(process.execPath, ['--input-type=module', '-e', `import { naChwile } from ${JSON.stringify(MODUL)}; import { writeFileSync } from 'node:fs'; import { join } from 'node:path';
  const k = naChwile('proba', ${JSON.stringify(gdzie)}); writeFileSync(join(k, 'a.txt'), 'x'); console.log(k); ${koniec}`], { encoding: 'utf8' });

test('katalog na chwilę znika z procesem, także gdy ten się wywróci; po zabitym sprząta następny, ale dopiero po dobie i tylko nasze', () => {
  const gdzie = mkdtempSync(join(tmpdir(), 'jask-na-chwile-test-'));
  try {
    const cicho = dziecko(gdzie, ''), blad = dziecko(gdzie, 'throw new Error("bum")');
    assert.equal(cicho.status, 0, cicho.stderr); assert.notEqual(blad.status, 0);
    for (const r of [cicho, blad]) { assert.match(r.stdout, /jask-na-chwile-proba-/); assert.equal(existsSync(r.stdout.trim()), false); }
    const zabity = dziecko(gdzie, 'process.kill(process.pid, "SIGKILL")').stdout.trim(); assert.equal(existsSync(zabity), true, 'zabity nie ma jak posprzątać');
    mkdirSync(join(gdzie, 'cudzy-katalog')); mkdirSync(join(gdzie, 'jaskinia-czyjas-praca'));
    assert.deepEqual(porzucone(gdzie), [], 'młodszego niż doba nikt nie rusza: ktoś może właśnie pracować obok');
    assert.equal(porzucone(gdzie, Date.now() + 2 * 864e5).length, 1); assert.deepEqual(readdirSync(gdzie).sort(), ['cudzy-katalog', 'jaskinia-czyjas-praca']);
  } finally { rmSync(gdzie, { recursive: true, force: true }); }
});
