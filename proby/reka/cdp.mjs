// Ręka bez Playwrighta: Edge albo Chrome z systemu, bez okna, sterowany przez CDP (22 XII 2026, linia Opus Code). Prawdziwe zdarzenia
// myszy i klawiatury (Input.dispatch…), nie el.click(). Powstała, bo na komputerze Jozza Playwrighta nie ma, a próbę ma dać się
// powtórzyć tam, gdzie stoi repozytorium.
//
// - Jeden profil na przebieg, usuwany na końcu: profil waży od 60 do 170 MB i raz już zapełnił dysk.
// - Dźwięk wyciszony, a kursor człowieka zostaje wolny: gra, która prosi o przejęcie myszy, dostaje przejęcie udawane.
// - Ramki stoją w jednym procesie ze stroną, więc strona słyszy rękę wchodzącą nad grę (README, „Ręka nad grą”).
// - Zapis (wszystko poza GET i HEAD) przechodzi tylko do 127.0.0.1, czyli do domu u siebie, i tylko gdy próba na to pozwoli.
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';

export const pauza = (ms) => new Promise((r) => setTimeout(r, ms));
const GDZIE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/microsoft-edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
const TYPY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.png': 'image/png' };
const KODY = { '.': ['Period', 190], ' ': ['Space', 32], Escape: ['Escape', 27], Enter: ['Enter', 13], Tab: ['Tab', 9], Shift: ['ShiftLeft', 16], Control: ['ControlLeft', 17], Delete: ['Delete', 46], Backspace: ['Backspace', 8], ArrowLeft: ['ArrowLeft', 37], ArrowUp: ['ArrowUp', 38], ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40] };
const kod = (k) => { const w = KODY[k] || (/^[a-z]$/i.test(k) ? ['Key' + k.toUpperCase(), k.toUpperCase().charCodeAt(0)] : /^\d$/.test(k) ? ['Digit' + k, 48 + Number(k)] : null); if (!w) throw new Error('nie znam klawisza ' + k + '; znam litery, cyfry i: ' + Object.keys(KODY).join(' ')); return w; };
const BEZ_KURSORA = `(() => { let el = null; const z = () => document.dispatchEvent(new Event('pointerlockchange'));
  Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => el });
  Element.prototype.requestPointerLock = function () { return Promise.resolve().then(() => { el = this; z(); }); };
  Document.prototype.exitPointerLock = function () { if (el) { el = null; z(); } }; })();`;

export async function otworz({ szer = 1920, wys = 1080, zrzuty = null, wolnoPisac = false, podmien = null, port = 9400 + (process.pid % 500) } = {}) { // podmien: { od: 'https://…/', folder }: gra spod prawdziwego adresu, a pliki z tego komputera, zanim się ją wyda; port: druga przeglądarka obok pierwszej to drugie urządzenie
  const program = process.env.PRZEGLADARKA || GDZIE.find(existsSync);
  if (!program) throw new Error('nie znalazłem Edge ani Chrome: podaj ścieżkę w zmiennej PRZEGLADARKA');
  const profil = join(tmpdir(), `jaskinia-reka-${process.pid}-${Date.now()}`);
  mkdirSync(profil, { recursive: true });
  if (zrzuty) mkdirSync(zrzuty, { recursive: true });
  const proces = spawn(program, ['--headless=new', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), ...(process.env.CI ? ['--no-sandbox', '--disable-dev-shm-usage'] : []), '--mute-audio', '--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', `--window-size=${szer},${wys}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] }); let skarga = ''; proces.stderr.on('data', (d) => { skarga = (skarga + d).slice(-1500); }); proces.stderr.unref?.();
  for (let i = 0; i < 150; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/json/version`)).ok) break; } catch { /* wstaje */ } await pauza(100); }
  if (!(await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.ok, () => false))) throw new Error('przeglądarka nie wstała (' + program + '): ' + skarga.replace(/\s+/g, ' ').slice(-700));
  // jedna karta; X.druga() otwiera następną w tym samym profilu, z tymi samymi zasadami (zapis tylko do 127.0.0.1)
  async function podlacz() {
  const karta = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(karta.webSocketDebuggerUrl);
  await new Promise((tak, nie) => { ws.onopen = tak; ws.onerror = nie; });
  let nr = 0; const czeka = new Map(), swiaty = new Map(), X = { bledy: [], zapisy: [] };
  const cdp = (method, params = {}) => new Promise((tak, nie) => { const id = ++nr; czeka.set(id, { tak, nie }); ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const c = czeka.get(d.id); czeka.delete(d.id); if (c) { if (d.error) c.nie(new Error(d.error.message)); else c.tak(d.result); } return; }
    if (d.method === 'Runtime.exceptionThrown') { const w = d.params.exceptionDetails; X.bledy.push({ tekst: String(w.exception?.description || w.text || '').slice(0, 300), swiat: w.executionContextId ?? null }); }
    else if (d.method === 'Runtime.executionContextCreated') { const s = d.params.context; if (s.auxData?.isDefault) swiaty.set(s.id, s.auxData.frameId); }
    else if (d.method === 'Runtime.executionContextDestroyed') swiaty.delete(d.params.executionContextId);
    else if (d.method === 'Fetch.requestPaused') {
      const q = d.params.request, uSiebie = /^http:\/\/127\.0\.0\.1[:/]/.test(q.url);
      const czyta = ['GET', 'HEAD', 'OPTIONS'].includes(q.method);
      if (podmien && q.url.startsWith(podmien.od)) {
        let u = decodeURIComponent(new URL(q.url).pathname.slice(new URL(podmien.od).pathname.length)); if (!u || u.endsWith('/')) u += 'index.html'; const plik = join(podmien.folder, u), jest = !u.includes('..') && existsSync(plik);
        cdp('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: jest ? 200 : 404, responseHeaders: [{ name: 'content-type', value: TYPY[extname(plik)] || 'application/octet-stream' }, { name: 'access-control-allow-origin', value: '*' }], body: jest ? readFileSync(plik).toString('base64') : '' }).catch(() => {}); return;
      }
      if (!czyta) X.zapisy.push(`${q.method} ${q.url.slice(0, 120)}`);
      cdp(czyta || (wolnoPisac && uSiebie) ? 'Fetch.continueRequest' : 'Fetch.failRequest', { requestId: d.params.requestId, ...(czyta || (wolnoPisac && uSiebie) ? {} : { errorReason: 'BlockedByClient' }) }).catch(() => {});
    }
  };
  const licz = async (wyrazenie, swiat) => { const r = await cdp('Runtime.evaluate', { expression: wyrazenie, awaitPromise: true, returnByValue: true, ...(swiat ? { contextId: swiat } : {}) }); if (r.exceptionDetails) throw new Error('strona: ' + String(r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 400)); return r.result.value; };
  const mysz = (type, x, y, reszta = {}) => cdp('Input.dispatchMouseEvent', { type, x, y, button: 'none', ...reszta });
  Object.assign(X, {
    cdp, js: (w) => licz(w),
    // w środku ramki, której adres zawiera `kawalek` (gra w oknie): jej własny świat, nie strona nad nią
    wRamce: async (kawalek, w, ktora = 0) => { // ktora: gdy to samo narzędzie stoi na ekranie w kilku oknach
      const drzewo = (g) => [g.frame, ...(g.childFrames || []).flatMap(drzewo)], jej = (f) => [...swiaty].filter(([, x]) => x === f.id).pop();
      const swiatow = drzewo((await cdp('Page.getFrameTree')).frameTree).filter((f) => f.url.includes(kawalek)).map(jej).filter(Boolean).map((s) => s[0]);
      if (!swiatow.length) throw new Error('nie ma ramki ' + kawalek);
      let widoczna = 0; if (swiatow.length > 1) for (const s of swiatow) if (await licz('document.documentElement.offsetWidth > 0', s).catch(() => false) && widoczna++ === ktora) return licz(w, s); // to samo okno stoi też w schowanym układzie: liczy się to na ekranie
      if (ktora) throw new Error('nie ma ' + (ktora + 1) + '. ramki ' + kawalek); return licz(w, swiatow[0]);
    },
    czekaj: async (w, ms = 20000) => { const koniec = Date.now() + ms; while (Date.now() < koniec) { try { const v = await licz(w); if (v) return v; } catch { /* jeszcze nie */ } await pauza(120); } throw new Error('nie doczekałem się: ' + w.slice(0, 160)); },
    idz: (url) => cdp('Page.navigate', { url }),
    zrzut: async (nazwa) => { if (zrzuty) writeFileSync(join(zrzuty, nazwa + '.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); },
    // środek elementu w oknie, przewinięty na widok; null, gdy go nie ma
    gdzie: (sel) => licz(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; })()`),
    ruch: (x, y) => mysz('mouseMoved', x, y),
    klik: async (gdzie, { mod = 0 } = {}) => {
      const p = typeof gdzie === 'string' ? await X.gdzie(gdzie) : gdzie;
      if (!p) throw new Error('nie ma czego kliknąć: ' + gdzie);
      await mysz('mouseMoved', p[0] - 5, p[1] - 3); await mysz('mouseMoved', p[0], p[1]); await pauza(60);
      await mysz('mousePressed', p[0], p[1], { button: 'left', clickCount: 1, modifiers: mod }); await pauza(90); // tyle trzyma guzik człowiek; krótsze kliknięcie nie widzi, że coś przerysowuje się pod palcem
      await mysz('mouseReleased', p[0], p[1], { button: 'left', clickCount: 1, modifiers: mod }); await pauza(250);
    },
    // klawisze trzymane razem przez tyle milisekund, np. trzymaj(['w', 'a'], 2000); `wtedy` dzieje się w trakcie. Gra słyszy je po kliknięciu w jej obraz
    trzymaj: async (klawisze, ms, wtedy = null) => {
      const l = [].concat(klawisze).map((key) => ({ key, code: kod(key)[0], windowsVirtualKeyCode: kod(key)[1] })), t0 = Date.now(); for (const o of l) await cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...o });
      try { if (wtedy) await wtedy(); await pauza(Math.max(0, ms - (Date.now() - t0))); } finally { for (const o of l) await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...o }); }
    },
    ciagnij: async (z, na, { krokow = 14, co = 22 } = {}) => { // lewym guzikiem, z miejsca na miejsce
      await mysz('mouseMoved', z[0], z[1]); await mysz('mousePressed', z[0], z[1], { button: 'left', clickCount: 1 });
      for (let k = 1; k <= krokow; k++) { await mysz('mouseMoved', z[0] + (na[0] - z[0]) * k / krokow, z[1] + (na[1] - z[1]) * k / krokow, { button: 'left', buttons: 1 }); await pauza(co); }
      await mysz('mouseReleased', na[0], na[1], { button: 'left', clickCount: 1 }); await pauza(150);
    },
    kolko: async (gdzie, ile) => { await mysz('mouseMoved', gdzie[0], gdzie[1]); await cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', x: gdzie[0], y: gdzie[1], deltaX: 0, deltaY: ile }); await pauza(120); }, // plus: od siebie, czyli w dół strony
    klawisz: async (key, mod = 0) => { const [code, windowsVirtualKeyCode] = kod(key), o = { key, code, windowsVirtualKeyCode, modifiers: mod }; await cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...o, ...(mod & 2 || key.length > 1 ? {} : { text: key }) }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...o }); await pauza(250); },
    zamknij: async () => {
      try { await Promise.race([cdp('Browser.close'), pauza(3000)]); } catch { /* już zamknięta */ }
      if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(proces.pid), '/T', '/F'], { stdio: 'ignore' }); else proces.kill();
      // przeglądarka jeszcze chwilę trzyma swoje pliki po zamknięciu
      for (let i = 1; i <= 30; i++) { await pauza(500); try { rmSync(profil, { recursive: true, force: true }); break; } catch (e) { if (i === 30) console.log('profil przeglądarki został na dysku:', profil, e.code); } }
    },
  });
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: BEZ_KURSORA });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `try { if (window.top === window) localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {}` });
  await cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
  await cdp('Emulation.setDeviceMetricsOverride', { width: szer, height: wys, deviceScaleFactor: 1, mobile: false });
  X.druga = podlacz;
  return X;
  }
  return podlacz();
}
