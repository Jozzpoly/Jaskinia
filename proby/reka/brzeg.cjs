// R4: pływające okno rozciąga się od samego brzegu, z każdego boku i rogu; kursor mówi o tym od pierwszego piksela.
const { chromium } = require('playwright');
const sharp = require('sharp');
const [BAZA, OUT, W, H] = [process.argv[2], process.argv[3], +(process.argv[4] || 1920), +(process.argv[5] || 1080)];
const wyniki = []; const ok = (n, w, s = '') => wyniki.push((w ? 'TAK ' : 'NIE ') + n + (s ? ' — ' + s : ''));
(async () => {
  const b = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/#przeglad', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  const rect = n => p.evaluate(n => { const e = [...document.querySelectorAll('section.win')].find(x => x.offsetWidth > 0 && !x.hidden && getComputedStyle(x).visibility !== 'hidden' && (x.querySelector('.wtype')?.textContent || '').includes(n)); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }, n);
  const g = await p.locator('section.win:visible', { has: p.locator('.wtype', { hasText: 'Kataster' }) }).locator('header.whead').first().boundingBox();
  await p.mouse.click(g.x + g.width - 260, g.y + g.height / 2, { button: 'right' }); await p.waitForTimeout(300);
  await p.locator('.jk-menu .mi', { hasText: 'Wyjmij: niech pływa' }).first().click(); await p.waitForTimeout(500);
  // przesuń pływające na środek
  let r = await rect('Kataster');
  await p.mouse.move(r[0] + 120, r[1] + 12); await p.mouse.down(); await p.mouse.move(700, 300, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(300);
  r = await rect('Kataster');
  ok('A0 pływające na środku', r && r[0] > 400 && r[0] < 900, JSON.stringify(r));
  const kursor = (x, y) => p.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [x, y]);
  const punkty = { 'prawy bok, 1. piksel': [r[0] + r[2] - 1, r[1] + r[3] / 2, 'ew-resize'], 'lewy bok, 1. piksel': [r[0], r[1] + r[3] / 2, 'ew-resize'], 'dół, 1. piksel': [r[0] + r[2] / 2, r[1] + r[3] - 1, 'ns-resize'],
    'góra, 1. piksel': [r[0] + r[2] / 2, r[1], 'ns-resize'], 'prawy dolny róg (3 px)': [r[0] + r[2] - 3, r[1] + r[3] - 3, 'nwse-resize'], 'lewy górny róg (3 px)': [r[0] + 3, r[1] + 3, 'nwse-resize'], 'prawy górny róg (3 px)': [r[0] + r[2] - 3, r[1] + 3, 'nesw-resize'], 'prawy bok, 7 px w głąb': [r[0] + r[2] - 8, r[1] + r[3] / 2, 'ew-resize'] };
  for (const [n, [x, y, c]] of Object.entries(punkty)) { const k = await kursor(x, y); ok('B ' + n + ': kursor ' + c, k === c, k); }
  // rozciągnij z 1. piksela prawego boku
  await p.mouse.move(r[0] + r[2] - 1, r[1] + r[3] / 2); await p.mouse.down(); await p.mouse.move(r[0] + r[2] + 79, r[1] + r[3] / 2, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  const r2 = await rect('Kataster');
  ok('C1 z pierwszego piksela prawego boku okno rośnie o 80 px', r2 && Math.abs(r2[2] - r[2] - 80) <= 2 && r2[0] === r[0], JSON.stringify(r2));
  // z lewego górnego rogu
  await p.mouse.move(r2[0] + 3, r2[1] + 3); await p.mouse.down(); await p.mouse.move(r2[0] - 37, r2[1] - 27, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  const r3 = await rect('Kataster');
  ok('C2 z lewego górnego rogu rośnie w lewo i w górę', r3 && Math.abs(r3[0] - (r2[0] - 40)) <= 2 && Math.abs(r3[1] - (r2[1] - 30)) <= 2, JSON.stringify(r3));
  // zamknięcie i pasek dalej trafialne
  const x = await p.locator('section.win:visible', { has: p.locator('.wtype', { hasText: 'Kataster' }) }).locator('.b-x').first().boundingBox();
  const naX = await p.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('.b-x') ? 'krzyżyk' : document.elementFromPoint(x, y).className, [x.x + x.width / 2, x.y + x.height / 2]);
  ok('D1 środek krzyżyka trafia w krzyżyk', naX === 'krzyżyk', naX);
  await p.screenshot({ path: OUT + '/brzeg.png' });
  ok('Z bez błędów strony', !bledy.length, bledy.join(' | '));
  console.log(wyniki.join('\n'));
  await b.close();
})().catch(e => { console.log(wyniki.join('\n')); console.log('BŁĄD PRÓBY', e.message); process.exit(1); });
