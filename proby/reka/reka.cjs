// Próba ręki na lokalnej kopii twarzy: okno idzie za ręką, wysunięte zasypia; granica dociśnięta usypia część.
const { chromium } = require('playwright');
const sharp = require('sharp');
const [BAZA, OUT, W, H, MOTYW] = [process.argv[2], process.argv[3], +(process.argv[4] || 1920), +(process.argv[5] || 1080), process.argv[6] || 'light'];
const wyniki = [];
const ok = (nazwa, warunek, szczegol = '') => { wyniki.push((warunek ? 'TAK ' : 'NIE ') + nazwa + (szczegol ? ' — ' + szczegol : '')); };
(async () => {
  const b = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, colorScheme: MOTYW === 'dark' ? 'dark' : 'light' });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' })); // tylko GET, także pod jego adresem
  const p = await ctx.newPage();
  const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/#przeglad', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
  const shot = async n => { const buf = await p.screenshot(); await sharp(buf).jpeg({ quality: 78 }).toFile(`${OUT}/${n}.jpg`); };
  const okna = () => p.evaluate(() => [...document.querySelectorAll('section.win')].filter(e => !e.hidden && e.offsetWidth > 0 && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return { n: (e.querySelector('.wtype')?.textContent || '').trim(), r: [r.x, r.y, r.width, r.height].map(Math.round) }; }));
  const rect = async n => (await okna()).find(o => o.n.includes(n))?.r;
  const guziki = () => p.evaluate(() => [...document.querySelectorAll('.jk-closed')].map(e => { const r = e.getBoundingClientRect(); return { cls: e.className, t: e.title, r: [r.x, r.y, r.width, r.height].map(Math.round) }; }));
  const glowa = async n => { const s = p.locator('section.win:visible', { has: p.locator('.wtype', { hasText: n }) }).locator('header.whead').first(); return s.boundingBox(); };
  // A. okno z układu niesione ręką w prawo, aż zniknie
  const kat0 = await rect('Kataster');
  ok('A0 Kataster widać na starcie', !!kat0, JSON.stringify(kat0));
  let g = await glowa('Kataster');
  const sx = g.x + 160, sy = g.y + g.height / 2;
  await p.mouse.move(sx, sy); await p.mouse.down();
  await p.mouse.move(sx + 150, sy + 40, { steps: 8 });
  const pol = await p.evaluate(() => { const e = [...document.querySelectorAll('section.win')].find(x => x.offsetWidth > 0 && !x.hidden && getComputedStyle(x).visibility !== 'hidden' && (x.querySelector('.wtype')?.textContent || '').includes('Kataster')); return e ? { tr: e.style.transform, cls: e.className } : null; });
  ok('A1 okno jedzie za ręką (transform w trakcie)', pol && /translate\(150px, 40px\)/.test(pol.tr), JSON.stringify(pol));
  await shot('a1-niesione');
  await p.mouse.move(W - 1, sy + 40, { steps: 12 });
  const zas = await p.evaluate(() => { const e = [...document.querySelectorAll('section.win')].find(x => x.offsetWidth > 0 && !x.hidden && getComputedStyle(x).visibility !== 'hidden' && (x.querySelector('.wtype')?.textContent || '').includes('Kataster')); return e.className; });
  ok('A2 przy krawędzi okno blednie (zasypia)', /zasypia/.test(zas), zas);
  await shot('a2-przy-krawedzi');
  await p.mouse.up();
  await p.waitForTimeout(450);
  const poA = await okna(), gA = await guziki();
  ok('A3 Kataster zniknął', !poA.some(o => o.n.includes('Kataster')), poA.map(o => o.n).join(', '));
  ok('A4 guzik na prawej krawędzi', gA.some(x => /right/.test(x.cls)), JSON.stringify(gA));
  await shot('a3-uspione');
  const kg = p.locator('.jk-closed.right').first();
  await kg.click(); await p.waitForTimeout(500);
  const kat1 = await rect('Kataster');
  ok('A5 guzik oddaje Kataster na to samo miejsce', kat1 && JSON.stringify(kat1) === JSON.stringify(kat0), JSON.stringify(kat1));
  // B. krótkie przesunięcie bez miejsca do upuszczenia: wraca na swoje
  g = await glowa('Kataster');
  await p.mouse.move(g.x + 160, g.y + 12); await p.mouse.down();
  await p.mouse.move(g.x + 190, g.y + 40, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400);
  const kat2 = await rect('Kataster');
  const tr2 = await p.evaluate(() => [...document.querySelectorAll('section.win')].map(e => e.style.transform).filter(Boolean));
  ok('B1 puszczone bez celu wraca na swoje miejsce', JSON.stringify(kat2) === JSON.stringify(kat0) && !tr2.length, JSON.stringify(kat2) + ' ' + JSON.stringify(tr2));
  // C. granica między mapą a prawą kolumną dociśnięta do prawej: kolumna zasypia jako jedno
  const divs = await p.evaluate(() => [...document.querySelectorAll('.jk-div.jk-dv')].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
  const dv = divs.sort((a, b) => b[3] - a[3])[0];
  ok('C0 granica pionowa na całą wysokość', !!dv, JSON.stringify(divs));
  const prz0 = await rect('Mapa działek'), kar0 = await rect('Karta projektu');
  await p.mouse.move(dv[0] + dv[2] / 2, dv[1] + 300); await p.mouse.down();
  await p.mouse.move(W - 140, dv[1] + 300, { steps: 10 });
  const min = await rect('Kataster');
  ok('C1 za najmniejszym rozmiarem część dalej idzie za ręką', min && min[2] < 170, JSON.stringify(min));
  await shot('c1-sciskanie');
  await p.mouse.move(W - 30, dv[1] + 300, { steps: 6 });
  const zasC = await p.evaluate(() => [...document.querySelectorAll('section.win.zasypia')].map(e => (e.querySelector('.wtype')?.textContent || '').trim()));
  ok('C2 poniżej połowy obie okna kolumny bledną', zasC.length === 2, JSON.stringify(zasC));
  await shot('c2-zasypia');
  await p.mouse.up(); await p.waitForTimeout(450);
  const poC = await okna(), gC = await guziki();
  ok('C3 prawa kolumna zniknęła, mapa bierze miejsce', !poC.some(o => /Kataster|Karta projektu/.test(o.n)) && (await rect('Mapa działek'))[2] > prz0[2] + 300, poC.map(o => o.n + ' ' + o.r[2]).join(', '));
  ok('C4 jeden guzik dla obu, na prawej krawędzi', gC.filter(x => /right/.test(x.cls)).length === 1 && /Kataster \+ Karta projektu/.test(gC.map(x => x.t).join(' ')), JSON.stringify(gC));
  await shot('c3-uspiona-kolumna');
  await p.locator('.jk-closed.right').first().click(); await p.waitForTimeout(500);
  const kat3 = await rect('Kataster'), kar3 = await rect('Karta projektu'), prz3 = await rect('Mapa działek');
  ok('C5 guzik oddaje całą kolumnę jak była', JSON.stringify(kat3) === JSON.stringify(kat0) && JSON.stringify(kar3) === JSON.stringify(kar0) && JSON.stringify(prz3) === JSON.stringify(prz0), JSON.stringify([kat3, kar3, prz3]));
  // D. puszczona tuż pod najmniejszym (do 24 px): staje na najmniejszym; dalej: zasypia
  await p.mouse.move(dv[0] + dv[2] / 2, dv[1] + 300); await p.mouse.down();
  await p.mouse.move(W - 160, dv[1] + 300, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(300);
  const katD = await rect('Kataster');
  ok('D1 puszczona tuż pod najmniejszym staje na najmniejszym (170)', katD && Math.abs(katD[2] - 170) <= 2, JSON.stringify(katD));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
  await p.mouse.move(dv[0] + dv[2] / 2, dv[1] + 300); await p.mouse.down();
  await p.mouse.move(W - 135, dv[1] + 300, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(400);
  ok('D2 puszczona 35 px pod najmniejszym zasypia (żadnych 4 cm)', !(await okna()).some(o => /Kataster/.test(o.n)) && (await guziki()).length === 1, JSON.stringify(await guziki()));
  await p.locator('.jk-closed').first().click(); await p.waitForTimeout(500);
  ok('D3 i wraca co do piksela', JSON.stringify(await rect('Kataster')) === JSON.stringify(kat0), JSON.stringify(await rect('Kataster')));
  // E. zwykłe przesunięcie granicy i Ctrl+Z
  await p.mouse.move(dv[0] + dv[2] / 2, dv[1] + 300); await p.mouse.down();
  await p.mouse.move(dv[0] - 100, dv[1] + 300, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  ok('E0 granica przesunięta o 100 px', (await rect('Kataster'))[2] > kat0[2] + 80, JSON.stringify(await rect('Kataster')));
  // E. Ctrl+Z wraca proporcję
  await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
  ok('E1 po Ctrl+Z układ jak na starcie', JSON.stringify(await rect('Kataster')) === JSON.stringify(kat0), JSON.stringify(await rect('Kataster')));
  // F. uśpienie i Ctrl+Z
  g = await glowa('Puls');
  await p.mouse.move(g.x + 160, g.y + 12); await p.mouse.down();
  await p.mouse.move(g.x + 160, H - 1, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(450);
  const poF = await okna();
  ok('F1 Puls wysunięty w dół zasypia', !poF.some(o => o.n.includes('Puls')) && (await guziki()).some(x => /bottom/.test(x.cls)), poF.map(o => o.n).join(', '));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  ok('F2 Ctrl+Z oddaje Puls', (await okna()).some(o => o.n.includes('Puls')) && !(await guziki()).length, JSON.stringify(await guziki()));
  // G. dwuklik na nazwie okna: cały ekran i z powrotem (Esc)
  g = await glowa('Puls');
  await p.mouse.dblclick(g.x + 30, g.y + g.height / 2); await p.waitForTimeout(300);
  const pulsMax = await rect('Puls');
  ok('G1 dwuklik na nazwie okna daje cały ekran', pulsMax && pulsMax[2] === W, JSON.stringify(pulsMax));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const pulsPo = await rect('Puls');
  ok('G2 Esc wraca co do piksela', pulsPo && pulsPo[2] < W, JSON.stringify(pulsPo));
  // H. zatrzymane 10 px przed krawędzią: zasypia (nie dokuje), a okno już w trakcie wysuwa się prawie całe
  g = await glowa('Kataster');
  await p.mouse.move(g.x + 160, g.y + 12); await p.mouse.down();
  await p.mouse.move(W - 10, g.y + 200, { steps: 14 }); await p.waitForTimeout(250);
  const wys = await p.evaluate(() => { const e = [...document.querySelectorAll('section.win')].find(x => x.offsetWidth > 0 && !x.hidden && (x.querySelector('.wtype')?.textContent || '').includes('Kataster')); const r = e.getBoundingClientRect(); return { widac: Math.round(Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0))), cls: e.className }; });
  ok('H1 10 px przed krawędzią okno jest prawie całe za nią (widać ≤ 40 px) i blednie', wys.widac <= 40 && /zasypia/.test(wys.cls), JSON.stringify(wys));
  await shot('h1-prawie-za-krawedzia');
  await p.mouse.up(); await p.waitForTimeout(450);
  ok('H2 puszczone zasypia, układ się nie przebudowuje', !(await okna()).some(o => o.n.includes('Kataster')) && JSON.stringify(await rect('Karta projektu')) !== null, (await okna()).map(o => o.n + ' ' + o.r).join(' | '));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  // I. z Shiftem przy krawędzi: wstawia wzdłuż całej krawędzi, jak w starej
  g = await glowa('Puls');
  await p.mouse.move(g.x + 300, g.y + 12); await p.keyboard.down('Shift'); await p.mouse.down();
  await p.mouse.move(W - 10, H / 2, { steps: 14 }); await p.waitForTimeout(150);
  const strefa = await p.evaluate(() => { const d = document.querySelector('.jk-drop'); return d && !d.hidden ? d.textContent.trim() : ''; });
  await p.mouse.up(); await p.keyboard.up('Shift'); await p.waitForTimeout(400);
  const pulsI = await rect('Puls');
  ok('I1 z Shiftem przy krawędzi: „wstaw wzdłuż całej prawej krawędzi”', /całej prawej/.test(strefa) && pulsI && pulsI[3] > H - 60 && pulsI[0] > W / 2, strefa + ' ' + JSON.stringify(pulsI));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  // J. dwa okna uśpione po kolei i przywrócone w tej samej kolejności: układ jak przed
  const przJ = await rect('Mapa działek'), karJ = await rect('Karta projektu');
  for (const n of ['Kataster', 'Karta projektu']) { g = await glowa(n); await p.mouse.move(g.x + 140, g.y + 12); await p.mouse.down(); await p.mouse.move(W - 1, g.y + 100, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(450); }
  const gJ = await guziki();
  for (const n of ['Kataster', 'Karta projektu']) { await p.locator('.jk-closed', { has: p.locator('.jk-closed-n', { hasText: n }) }).first().click(); await p.waitForTimeout(450); }
  ok('J1 dwa uśpione po kolei wracają w tej samej kolejności do układu sprzed', gJ.length === 2 && JSON.stringify(await rect('Kataster')) === JSON.stringify(kat0) && JSON.stringify(await rect('Karta projektu')) === JSON.stringify(karJ) && JSON.stringify(await rect('Mapa działek')) === JSON.stringify(przJ), JSON.stringify([await rect('Kataster'), await rect('Karta projektu'), await rect('Mapa działek')]));
  // K. niesienie zaczęte na guziku paska (⋯): okno jedzie, menu się nie otwiera
  g = await glowa('Kataster');
  const more = await p.locator('section.win:visible', { has: p.locator('.wtype', { hasText: 'Kataster' }) }).locator('.b-more').first().boundingBox();
  await p.mouse.move(g.x + g.width / 2, g.y + 12);
  await p.mouse.move(more.x + more.width / 2, more.y + more.height / 2); await p.mouse.down();
  await p.mouse.move(more.x - 260, more.y + 300, { steps: 3 });
  const trK = await p.evaluate(() => [...document.querySelectorAll('section.win')].map(e => e.style.transform).filter(Boolean));
  await p.mouse.up(); await p.waitForTimeout(400);
  const menuK = await p.evaluate(() => !!document.querySelector('.jk-menu'));
  ok('K1 niesienie od guzika na pasku: okno jedzie, menu się nie otwiera', trK.length === 1 && !menuK, JSON.stringify(trK) + ' menu:' + menuK);
  if ((await rect('Kataster')) && JSON.stringify(await rect('Kataster')) !== JSON.stringify(kat0)) { await p.keyboard.press('Control+z'); await p.waitForTimeout(300); }
  ok('K2 po niesieniach nic nie jest zaznaczone (tekst)', await p.evaluate(() => (getSelection()?.toString() || '') === ''), await p.evaluate(() => getSelection()?.toString().slice(0, 40)));
  ok('Z bez błędów strony', !bledy.length, bledy.join(' | '));
  console.log(wyniki.join('\n'));
  await b.close();
})().catch(e => { console.log(wyniki.join('\n')); console.log('BŁĄD PRÓBY', e.message); process.exit(1); });
