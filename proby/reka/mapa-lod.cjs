// R14 i O4 na mapie działek: z bliska działka za mała na imię przy 100% dostaje imię (ślepa ręka I, 16 XII: przy 250%
// mała działka była białym pustym prostokątem), imiona widoczne przy 100% się nie zmieniają, Ctrl+kółko też płynie,
// legenda mieści się w oknie przy 100%, a „100%” wraca do tego samego obrazu. Od 25 XII działka ma co najmniej setną część mapy,
// więc w zwykłym oknie imię ma każda od razu (A2), a przybliżanie sprawdza się na małym oknie, gdzie jednej się nie mieści. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)], MALE = { width: 1024, height: 600 };
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2200);
  const mapa = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && e.querySelector('svg.map')); return w ? { id: w.dataset.id } : null; });
  if (!mapa) { ok('A0 jest mapa działek', false); await b.close(); return; }
  // every name: shown or not, its size, place and lines
  const imiona = () => p.evaluate((id) => {
    const w = document.querySelector(`section.win[data-id="${id}"]`), o = {};
    for (const g of w.querySelectorAll('svg.map g.parcel')) { const t = g.querySelector('text.pname'); if (!t) continue; o[g.dataset.repo] = { widac: getComputedStyle(t).display !== 'none', fs: t.getAttribute('font-size'), tr: t.getAttribute('transform') || '', txt: [...t.children].map(c => c.textContent).join('|') }; }
    return o;
  }, mapa.id);
  const legenda = () => p.evaluate((id) => { const w = document.querySelector(`section.win[data-id="${id}"]`), bd = w.querySelector('.wbody').getBoundingClientRect(), lg = w.querySelector('.jk-legend').getBoundingClientRect(), sv = w.querySelector('svg.map').getBoundingClientRect(); return { dol: Math.round(lg.bottom), okno: Math.round(bd.bottom), svgTop: Math.round(sv.top), svgLeft: Math.round(sv.left) }; }, mapa.id);
  const zm = () => p.evaluate((id) => window.__JASK.L.wins[id].z || 1, mapa.id);
  const iZ = await imiona(), bezZ = Object.keys(iZ).filter(n => !iZ[n].widac);
  ok(`A2 w oknie ${W} na ${H} każda działka ma imię od razu`, Object.keys(iZ).length > 0 && bezZ.length === 0, bezZ.join(', '));
  await p.setViewportSize(MALE); await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(2200); // a small screen: one plot is too small for its name
  const i0 = await imiona(), l0 = await legenda();
  const ukryte0 = Object.keys(i0).filter(n => !i0[n].widac);
  ok('L1 przy 100% legenda mieści się w oknie (nic jej nie ucina)', l0.dol <= l0.okno, JSON.stringify(l0));
  ok('A1 przy 100% są działki bez imienia (za małe)', ukryte0.length > 0, ukryte0.join(', '));
  if (!ukryte0.length) { console.log(`${wyn.filter(Boolean).length}/${wyn.length}`); await b.close(); return; }
  // the hand over a plot without a name, the wheel in
  const cel = await p.evaluate(([id, n]) => { const g = document.querySelector(`section.win[data-id="${id}"] svg.map g.parcel[data-repo="${CSS.escape(n)}"]`); const r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [mapa.id, ukryte0[0]]);
  await p.mouse.move(cel[0], cel[1]);
  for (let i = 0; i < 9; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(70); }
  await p.waitForTimeout(900);
  const z1 = await zm(), i1 = await imiona();
  const ukryte1 = Object.keys(i1).filter(n => !i1[n].widac);
  const pod = await p.evaluate(([id, n, z]) => { const t = document.querySelector(`section.win[data-id="${id}"] svg.map g.parcel[data-repo="${CSS.escape(n)}"] text.pname`); return t ? { widac: getComputedStyle(t).display !== 'none', ekran: +(+t.getAttribute('font-size') * z).toFixed(1), r: (() => { const q = t.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)]; })() } : null; }, [mapa.id, ukryte0[0], z1]);
  ok('L2 z bliska (kółko) działka bez imienia przy 100% dostaje imię, na ekranie co najmniej 11 px', !!pod && pod.widac && pod.ekran >= 10.9, JSON.stringify({ z1, n: ukryte0[0], pod }));
  ok('L3 z bliska mniej działek bez imienia', ukryte1.length < ukryte0.length, `${ukryte0.length} → ${ukryte1.length} przy ${z1}`);
  const zmienione = Object.keys(i0).filter(n => i0[n].widac && JSON.stringify(i0[n]) !== JSON.stringify(i1[n]));
  ok('L4 imiona widoczne przy 100% z bliska się nie zmieniają (ten sam rozmiar, miejsce i podział)', zmienione.length === 0, zmienione.slice(0, 4).map(n => n + ': ' + JSON.stringify(i0[n]) + ' → ' + JSON.stringify(i1[n])).join(' ; ').slice(0, 300));
  // back to 100%: the same names as at the start, the same picture
  await p.evaluate((id) => document.querySelector(`section.win[data-id="${id}"] .wzv`).click(), mapa.id); await p.waitForTimeout(700);
  const i2 = await imiona(), l2 = await legenda();
  // the same names: the shown ones as they were, the hidden ones hidden again (what a hidden one holds is not seen)
  const inne = Object.keys(i0).filter(n => i0[n].widac ? JSON.stringify(i0[n]) !== JSON.stringify(i2[n]) : i2[n].widac);
  ok('L5 „100%” wraca do tych samych imion co na starcie', inne.length === 0, inne.slice(0, 4).join(', '));
  ok('L6 „100%” wraca do tego samego obrazu (mapa w tym samym miejscu okna)', l2.svgTop === l0.svgTop && l2.svgLeft === l0.svgLeft, JSON.stringify({ l0, l2 }));
  // Ctrl + wheel over the map glides from 100% up (several frames for one stop)
  await p.mouse.move(cel[0], cel[1]);
  await p.evaluate((id) => { window.__fr = []; const f = () => { window.__fr.push(window.__JASK.L.wins[id].z); if (window.__fr.length < 50) requestAnimationFrame(f); }; requestAnimationFrame(f); }, mapa.id);
  await p.keyboard.down('Control'); await p.mouse.wheel(0, -120); await p.keyboard.up('Control'); await p.waitForTimeout(1000);
  const kl = await p.evaluate(() => { const o = []; let l = null; for (const v of window.__fr) if (v !== l) { o.push(+(+v).toFixed(3)); l = v; } return o; });
  ok('L7 Ctrl+kółko nad mapą też płynie (kilka klatek na ząbek, nie skok)', kl.length >= 4, kl.join(' '));
  await p.evaluate((id) => document.querySelector(`section.win[data-id="${id}"] .wzv`).click(), mapa.id); await p.waitForTimeout(500);
  // below 100% Ctrl + wheel still steps, with the map drawn anew
  await p.keyboard.down('Control'); await p.mouse.wheel(0, 120); await p.keyboard.up('Control'); await p.waitForTimeout(800);
  const zw = await zm();
  ok('L8 Ctrl+kółko dalej oddala mapę poniżej 100%', zw < 1, String(zw));
  await p.evaluate((id) => document.querySelector(`section.win[data-id="${id}"] .wzv`).click(), mapa.id); await p.waitForTimeout(500);
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
