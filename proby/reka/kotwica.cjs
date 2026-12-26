// Ctrl+kółko nad oknem z tekstem trzyma rzecz pod ręką (ślepa ręka H, 16 XII: Kataster rósł od rogu). Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  const okno = (typ) => p.evaluate((typ) => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && e.dataset.type === typ); if (!w) return null; const r = w.querySelector('.wbody').getBoundingClientRect(); return { id: w.dataset.id, r: [r.x, r.y, r.width, r.height] }; }, typ);
  // what is under the hand: the nearest thing with a name (a project's row, a heading) and the hand's place in it
  const pod = (x, y) => p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); const k = e?.closest('[data-repo], h1, h2, h3, p, li, .khead') || e; if (!k) return null; const q = k.getBoundingClientRect(); return { co: (k.dataset?.repo || k.tagName + ':' + (k.textContent || '').trim().slice(0, 24)), fy: +((y - q.top) / q.height).toFixed(2), h: Math.round(q.height) }; }, [x, y]);
  const ctrlKolko = async (x, y, n, dy) => { await p.mouse.move(x, y); await p.keyboard.down('Control'); for (let i = 0; i < n; i++) { await p.mouse.wheel(0, dy); await p.waitForTimeout(60); } await p.keyboard.up('Control'); await p.waitForTimeout(900); };
  const zOkna = (id) => p.evaluate((id) => window.__JASK.L.wins[id].z || 1, id);
  // a named thing in the window (the Kataster's first family heading, the card's project title) is marked, the hand stands
  // in it, and after the zoom the same thing must still be under the hand
  for (const [typ, nazwa, sel] of [['kataster', 'Kataster', '.kfam h3, .kfam-h, h2, h3, .khead'], ['karta', 'Karta projektu', '#sense-txt, p.txt, h2, h1, p']]) {
    const o = await okno(typ);
    if (!o) { ok(`${nazwa}: okno jest`, false); continue; }
    const cel = await p.evaluate(([id, sel]) => { const w = document.querySelector(`section.win[data-id="${id}"]`), bd = w.querySelector('.wbody').getBoundingClientRect(); const e = [...w.querySelectorAll(sel)].find(x => { const r = x.getBoundingClientRect(); return r.width > 30 && r.height > 8 && r.top > bd.top + 4 && r.bottom < bd.bottom - 4; }); if (!e) return null; e.setAttribute('data-proba-kotwica', '1'); const r = e.getBoundingClientRect(); return { xy: [Math.round(r.left + Math.min(r.width * 0.3, 60)), Math.round(r.top + r.height / 2)], txt: e.textContent.trim().slice(0, 30) }; }, [o.id, sel]);
    if (!cel) { ok(`${nazwa}: jest nazwana rzecz do trzymania`, false); continue; }
    const [x, y] = cel.xy;
    const podRaka = () => p.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('[data-proba-kotwica]'), [x, y]);
    const z0 = await zOkna(o.id), t0 = await podRaka();
    await ctrlKolko(x, y, 8, -100);
    const z1 = await zOkna(o.id), t1 = await podRaka();
    ok(`${nazwa}: Ctrl+kółko przybliża, a pod ręką zostaje ta sama rzecz („${cel.txt}”)`, t0 && z1 > z0 * 1.3 && t1, JSON.stringify({ z0, z1, t0, t1 }));
    await ctrlKolko(x, y, 8, 100);
    const z2 = await zOkna(o.id), t2 = await podRaka();
    ok(`${nazwa}: Ctrl+kółko z powrotem wraca do wyjściowego powiększenia i do tej samej rzeczy`, Math.abs(z2 - z0) < 0.011 && t2, JSON.stringify({ z0, z2, t2 }));
  }
  // a window drawn for its size (statistics) still zooms with Ctrl + wheel
  await p.locator('.jk-tab', { hasText: 'Statystyki' }).first().click(); await p.waitForTimeout(1500);
  const st = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /^(statystyki|wykres|rok|ranking|zegar)$/.test(e.dataset.type)); if (!w) return null; const r = w.querySelector('.wbody').getBoundingClientRect(); return { id: w.dataset.id, xy: [r.x + r.width / 2, r.y + r.height / 2] }; });
  if (st) { await ctrlKolko(st.xy[0], st.xy[1], 4, -100); const zs = await zOkna(st.id); ok('Statystyki: Ctrl+kółko dalej przybliża okno rysowane pod rozmiar', zs > 1, String(zs)); }
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
