// Edge bez okna przez CDP plus mały serwer na 127.0.0.1. Nic nie wychodzi do sieci. Użycie: zob. pomiar.mjs.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, mkdirSync, readdirSync, rmSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const czekaj = (ms) => new Promise((t) => setTimeout(t, ms));
const TYPY = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.gif': 'image/gif', '.png': 'image/png' };

export async function otworzPomiar({ repo, klatki, wyniki, dodatkowe = {} }) {
  const lista = readdirSync(klatki).filter((f) => /\.png$/i.test(f)).sort().map((f) => path.join(klatki, f));
  mkdirSync(wyniki, { recursive: true });
  const serwer = createServer((zad, odp) => {
    const adres = decodeURIComponent(new URL(zad.url, 'http://x').pathname);
    if (zad.method === 'PUT' && adres.startsWith('/zapis/')) {
      const czesci = []; zad.on('data', (c) => czesci.push(c));
      zad.on('end', () => { writeFileSync(path.join(wyniki, path.basename(adres)), Buffer.concat(czesci)); odp.end('ok'); });
      return;
    }
    let plik = null;
    if (adres.startsWith('/klatki/')) plik = lista[Number(adres.slice(8))];
    else if (adres.startsWith('/wyniki/')) plik = path.join(wyniki, path.basename(adres));
    else if (adres.startsWith('/dodatkowe/')) { const [, , klucz, ...reszta] = adres.split('/'); plik = dodatkowe[klucz] && path.join(dodatkowe[klucz], ...reszta); }
    else plik = path.join(repo, ...adres.split('/').filter((c) => c && c !== '..'));
    if (!plik || !existsSync(plik) || !statSync(plik).isFile()) { odp.statusCode = 404; odp.end(); return; }
    odp.setHeader('content-type', TYPY[path.extname(plik).toLowerCase()] || 'application/octet-stream'); odp.setHeader('cache-control', 'no-store');
    createReadStream(plik).pipe(odp);
  });
  await new Promise((t) => serwer.listen(0, '127.0.0.1', t));
  const adres = 'http://127.0.0.1:' + serwer.address().port;
  const profil = path.join(process.env.PROFIL_EDGE || tmpdir(), 'gif-jakosc-' + Date.now() + '-' + process.pid);
  const port = 9400 + Math.floor(Math.random() * 500);
  const exe = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  const edge = spawn(exe, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + profil, '--no-first-run', '--no-default-browser-check', '--window-size=1400,900', 'about:blank'], { stdio: 'ignore' });
  let karty = null;
  for (let i = 0; i < 100 && !karty; i++) { await czekaj(200); try { karty = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json(); } catch { /* jeszcze nie */ } }
  if (!karty) throw new Error('Edge nie wstał');
  const ws = new WebSocket(karty.find((k) => k.type === 'page').webSocketDebuggerUrl);
  await new Promise((t, n) => { ws.onopen = t; ws.onerror = n; });
  let nr = 0; const czeka = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && czeka.has(m.id)) { const [t, n] = czeka.get(m.id); czeka.delete(m.id); m.error ? n(new Error(m.error.message)) : t(m.result); } else if (m.method === 'Runtime.exceptionThrown') console.log('BŁĄD STRONY:', String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text).slice(0, 400)); };
  const cdp = (method, params = {}, limit = 600000) => new Promise((t, n) => { const id = ++nr; czeka.set(id, [t, n]); ws.send(JSON.stringify({ id, method, params })); setTimeout(() => { if (czeka.delete(id)) n(new Error('CDP cisza: ' + method)); }, limit).unref(); });
  const js = async (w) => { const r = await cdp('Runtime.evaluate', { expression: w, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error('JS: ' + String(r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 800)); return r.result.value; };
  await cdp('Runtime.enable'); await cdp('Page.enable');
  return {
    adres, js, cdp, ile: lista.length,
    idz: async (sciezka, warunek = 'window.gotowe === true') => { await cdp('Page.navigate', { url: adres + sciezka }); for (let i = 0; i < 150; i++) { await czekaj(100); try { if (await js(warunek)) return; } catch { /* jeszcze nie */ } } throw new Error('strona nie wstała: ' + sciezka); },
    zrzut: async (plik, clip) => { const r = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, ...(clip ? { clip: { scale: 1, ...clip } } : {}) }); writeFileSync(plik, Buffer.from(r.data, 'base64')); },
    zamknij: async () => {
      try { await Promise.race([cdp('Browser.close'), czekaj(3000)]); } catch { /* */ }
      try { ws.close(); } catch { /* */ }
      try { spawnSync('taskkill', ['/PID', String(edge.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* */ }
      try { spawnSync('powershell', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process -Filter \"Name='msedge.exe'\" | Where-Object { $_.CommandLine -like '*" + path.basename(profil) + "*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"], { stdio: 'ignore' }); } catch { /* */ }
      serwer.close(); serwer.closeAllConnections?.();
      await czekaj(500); try { rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* zostanie w katalogu tymczasowym */ }
    },
  };
}
