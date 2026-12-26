// Katalog na chwilę (26 XII 2026, Opus Code): znika razem z procesem, który o niego poprosił. Do tego dnia test strażnika nie kasował swoich
// repozytoriów wcale, a próba ręki zabita w połowie zostawiała cały profil przeglądarki; na dysku właściciela leżało tego 1569 katalogów.
// Procesu zabitego z zewnątrz nikt nie zapyta, więc po nim sprząta następny: porzucone() kasuje katalogi starsze niż doba, tylko z tą nazwą.
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DOBA = 864e5, NASZE = /^jask-na-chwile-[\w-]+$/, moje = new Set(); let raz = false;
const usun = (k) => { try { rmSync(k, { recursive: true, force: true, maxRetries: 3, retryDelay: 120 }); return true; } catch { return false; /* plik jeszcze otwarty: weźmie go następny */ } };

export function porzucone(gdzie = tmpdir(), teraz = Date.now()) {
  const wziete = [];
  for (const n of readdirSync(gdzie)) { if (!NASZE.test(n)) continue; const k = join(gdzie, n); if (moje.has(k)) continue; try { if (teraz - statSync(k).mtimeMs > DOBA && usun(k)) wziete.push(n); } catch { /* ktoś był szybszy */ } }
  return wziete;
}

export function naChwile(po, gdzie = tmpdir()) {
  if (!raz) { raz = true; process.on('exit', () => { for (const k of moje) usun(k); }); try { porzucone(gdzie); } catch { /* sprzątanie nie zatrzymuje roboty */ } }
  const k = mkdtempSync(join(gdzie, `jask-na-chwile-${po}-`)); moje.add(k); return k;
}
