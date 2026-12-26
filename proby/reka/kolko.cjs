// R6/R14 (16 XII): samo kółko nad mapą działek przybliża do kursora; nad Katastrem dalej przewija; Ctrl+kółko dalej przybliża okno.
const { chromium } = require('playwright');
const [BAZA, OUT, W, H] = [process.argv[2], process.argv[3], +(process.argv[4] || 1920), +(process.argv[5] || 1080)];
const wyniki = []; const ok = (n, w, s = '') => wyniki.push((w ? 'TAK ' : 'NIE ') + n + (s ? ' — ' + s : ''));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('.jk-tab', { hasText: 'Przegląd' }).first().click(); await p.waitForTimeout(1500);
  const okno = n => p.evaluate(n => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth > 0 && (e.querySelector('.wtype')?.textContent || '').includes(n)); if (!w) return null; const r = w.querySelector('.wbody').getBoundingClientRect(); return { id: w.dataset.id, r: [r.x, r.y, r.width, r.height], z: window.__JASK.L.wins[w.dataset.id].z || 1, st: w.querySelector('.wbody').scrollTop }; }, n);
  const m0 = await okno('Mapa działek');
  ok('0 jest mapa', !!m0, JSON.stringify(m0));
  const pkt = await p.evaluate(([x0, y0, w, h]) => { for (const fx of [0.62, 0.4, 0.75]) for (const fy of [0.55, 0.35, 0.7]) { const x = x0 + w * fx, y = y0 + h * fy, e = document.elementFromPoint(x, y)?.closest('.parcel'); if (e) return { x, y, repo: e.dataset.repo }; } return null; }, m0.r);
  ok('A0 pod kursorem jest działka', !!pkt, JSON.stringify(pkt));
  await p.mouse.move(pkt.x, pkt.y);
  for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(60); }
  await p.waitForTimeout(600);
  const m1 = await okno('Mapa działek');
  const pod = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.parcel')?.dataset.repo || null, [pkt.x, pkt.y]);
  ok('A1 samo kółko nad mapą przybliża', m1.z > 1.2, 'z ' + m0.z + ' → ' + m1.z);
  ok('A2 pod kursorem dalej ta sama działka (przybliża do kursora)', pod === pkt.repo, pod + ' vs ' + pkt.repo);
  await p.screenshot({ path: OUT + '-a.png' });
  for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(40); }
  await p.waitForTimeout(600);
  const m2 = await okno('Mapa działek');
  ok('A3 kółko w drugą stronę wraca do całości i nie schodzi poniżej', m2.z === 1, 'z ' + m2.z);
  const k0 = await okno('Kataster');
  await p.mouse.move(k0.r[0] + k0.r[2] / 2, k0.r[1] + k0.r[3] / 2);
  for (let i = 0; i < 3; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(60); }
  await p.waitForTimeout(400);
  const k1 = await okno('Kataster');
  ok('B1 kółko nad Katastrem dalej przewija (bez przybliżania)', k1.z === k0.z && k1.st > k0.st, `z ${k0.z}→${k1.z}, przewinięte ${k0.st}→${k1.st}`);
  await p.keyboard.down('Control'); await p.mouse.wheel(0, -120); await p.keyboard.up('Control'); await p.waitForTimeout(500);
  const k2 = await okno('Kataster');
  ok('B2 Ctrl+kółko nad Katastrem dalej przybliża okno', k2.z > k1.z, `z ${k1.z}→${k2.z}`);
  ok('Z bez błędów strony', !bledy.length, bledy.join(' | ').slice(0, 300));
  console.log(wyniki.join('\n'));
  console.log('ZLICZENIE', wyniki.filter(x => x.startsWith('TAK')).length + '/' + wyniki.length);
  await b.close();
})().catch(e => { console.error('PADŁO', e); process.exit(1); });
