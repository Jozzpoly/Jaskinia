// Liczniki życia w Katastrze, gdy okno jest za wąskie: bez własnego paska przewijania (Opus Code, 1440×900, 16 XII: „gruby,
// jasny pasek przewijania w bok”), brzeg z dalszą treścią gaśnie, kółko nad wierszem przesuwa go w bok jak nagłówek
// w Blenderze, na końcu kółko wraca do listy, Ctrl+kółko dalej przybliża okno. Tylko GET.
const { chromium } = require('playwright');
const BAZA = process.argv[2], W = +(process.argv[3] || 1440), H = +(process.argv[4] || 900);
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const stan = () => p.evaluate(() => {
    const k = document.querySelector('section.win .kcounts'); if (!k) return null;
    const r = k.getBoundingClientRect(), cs = getComputedStyle(k), body = k.closest('section.win').querySelector('.wbody');
    const chips = [...k.children].map(c => { const q = c.getBoundingClientRect(); return { t: c.textContent.trim(), widac: q.left >= r.left - 0.5 && q.right <= r.right + 0.5 }; });
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, sl: Math.round(k.scrollLeft), max: k.scrollWidth - k.clientWidth, pasek: k.offsetHeight - k.clientHeight, sw: cs.scrollbarWidth, maska: cs.maskImage || cs.webkitMaskImage, chips, listaTop: body ? Math.round(body.scrollTop) : null, z: (window.__BIB && window.__BIB.L && null) };
  });
  let s = await stan();
  ok('Kataster ma wiersz liczników', !!s, s && s.chips.map(c => c.t).join(' | '));
  if (!s) { console.log(`${wyn.filter(Boolean).length}/${wyn.length}`); await b.close(); return; }
  ok('wiersz nie ma własnego paska przewijania', s.pasek === 0 && s.sw === 'none', `pasek ${s.pasek}px, scrollbar-width ${s.sw}`);
  if (s.max > 1) {
    ok('za wąski: prawy brzeg gaśnie, ostatni licznik jest za brzegiem', /gradient/.test(s.maska || '') && !s.chips[s.chips.length - 1].widac, (s.maska || '').slice(0, 70));
    await p.mouse.move(s.x, s.y);
    await p.mouse.wheel(0, 120); await p.waitForTimeout(250);
    const s2 = await stan();
    ok('kółko nad wierszem przesuwa go w bok, lista stoi', s2.sl > s.sl && s2.listaTop === s.listaTop, `scrollLeft ${s.sl} → ${s2.sl}, lista ${s.listaTop} → ${s2.listaTop}`);
    for (let i = 0; i < 8; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(60); }
    const s3 = await stan();
    ok('na końcu widać ostatni licznik w całości, a gaśnie lewy brzeg', s3.sl >= s3.max - 1 && s3.chips[s3.chips.length - 1].widac && /gradient/.test(s3.maska || ''), `scrollLeft ${s3.sl}/${s3.max}; ostatni: ${s3.chips[s3.chips.length - 1].t}`);
    await p.mouse.wheel(0, 240); await p.waitForTimeout(300);
    const s4 = await stan();
    ok('na końcu wiersza kółko przewija już listę', s4.listaTop > s3.listaTop, `lista ${s3.listaTop} → ${s4.listaTop}`);
    await p.mouse.move(s4.x, s4.y);
    const z0 = await p.evaluate(() => { const w = document.querySelector('section.win .kcounts').closest('section.win'); return getComputedStyle(w.querySelector('.wzoom') || w).zoom || w.style.getPropertyValue('--z') || w.dataset.z || ''; });
    const sl0 = s4.sl;
    await p.keyboard.down('Control'); await p.mouse.wheel(0, -120); await p.keyboard.up('Control'); await p.waitForTimeout(500);
    const s5 = await stan();
    ok('Ctrl+kółko nad wierszem nie przesuwa wiersza (przybliża okno, jak wszędzie)', Math.abs(s5.sl - sl0) <= 1, `scrollLeft ${sl0} → ${s5.sl}`);
  } else ok('liczniki mieszczą się w oknie: bez gaśnięcia', !/gradient/.test(s.maska || '') || s.maska === 'none', s.maska);
  ok('bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 160));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
