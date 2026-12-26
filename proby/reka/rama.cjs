// Nazwa rodziny w stanie stałym zostaje w oknie, gdy karta wyjedzie do góry; nadal niesie rodzinę. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  await p.locator('.jk-tab', { hasText: 'Start' }).first().click(); await p.waitForTimeout(2000);
  await p.locator('section.win button', { hasText: 'ciekły' }).first().click(); await p.waitForTimeout(2200);
  const ramy = async () => p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /Przestrzeń/.test(e.querySelector('.wtype')?.textContent || '')); const s = w.querySelector('.wbody').getBoundingClientRect(); return { top: s.top, r: [...w.querySelectorAll('.prz-rama')].filter(e => !e.hidden).map(e => { const r = e.getBoundingClientRect(); return { n: e.firstChild.textContent, x: r.x, y: r.y, w: r.width, p: e.classList.contains('przyklejona'), wKartach: !!e.closest('.prz-karty') }; }) }; });
  const r0 = await ramy(); const pierwsza = r0.r.sort((a, b) => a.y - b.y)[0];
  ok('A0 nazwy rodzin w normalnym miejscu, bez płytki', r0.r.every(x => !x.p), JSON.stringify(r0.r.slice(0, 2)));
  const tile = await p.evaluate(([x, y]) => { const k = document.elementsFromPoint(x + 30, y + 45).find(e => e.classList && e.classList.contains('prz-k')); if (!k) return null; const r = k.getBoundingClientRect(); return [r.x + r.width / 2, r.y + 12]; }, [pierwsza.x, pierwsza.y]);
  await p.mouse.move(tile[0], tile[1]); await p.mouse.down(); await p.mouse.move(tile[0] + 5, tile[1] - 80, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(900);
  const r1 = await ramy(); const ta = r1.r.find(x => x.n === pierwsza.n);
  ok('A1 karta wyjechała do góry: nazwa jej rodziny dalej w oknie (nie nad nim)', ta && ta.y >= r1.top - 1, JSON.stringify({ top: r1.top, ta }));
  ok('A2 przyklejona nazwa ma płytkę i stoi nad kartami', ta && ta.p, JSON.stringify(ta));
  const czyt = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest('.prz-rama')); }, [ta.x + 20, ta.y + 8]);
  ok('A3 nad nazwą nic jej nie zasłania (pod ręką jest nazwa)', czyt);
  // niesienie rodziny za przyklejoną nazwę w dół
  const ys = async () => p.evaluate(() => [...document.querySelectorAll('.prz-k')].map(e => e.getBoundingClientRect().y));
  const yPrzed = await ys();
  await p.mouse.move(ta.x + 20, ta.y + 8); await p.mouse.down(); await p.mouse.move(ta.x + 25, ta.y + 128, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(900);
  const r2 = await ramy(); const tb = r2.r.find(x => x.n === pierwsza.n);
  const yPo = await ys();
  const ruszone = yPrzed.filter((y, i) => Math.abs(yPo[i] - y - 120) <= 6).length, stoi = yPrzed.filter((y, i) => Math.abs(yPo[i] - y) < 1).length;
  const ile = Number(await p.evaluate(n => ((([...document.querySelectorAll('.prz-rama')].find(e => e.firstChild.textContent === n) || {}).textContent || '').match(/(\d+)\s*$/) || [])[1], pierwsza.n)) || 1; // ile kart ma dziś ta rodzina, mówi jej nazwa
  ok('B1 złapana za przyklejoną nazwę rodzina jedzie w dół (wszystkie jej karty o ok. 120 px; sąsiedzi mogą ustąpić)', ruszone >= ile, JSON.stringify({ ruszone, stoi, wRodzinie: ile, wszystkich: yPrzed.length }));
  ok('B2 nazwa wraca nad rodzinę, bez płytki', tb && !tb.p, JSON.stringify(tb));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
