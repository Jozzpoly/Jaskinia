// S10 i T2: Ustawienia z prawej, lewa część układu na widoku; „suwakami pod siebie”: w Ustawieniach → Wygląd karta „Pod siebie: kolory”; suwak zmienia kolory od razu, strój
// przeżywa przeładowanie, każdy motyw ma swój, „Wszystko jak w motywie” zdejmuje, plik wczytuje. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H, OUT] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768), process.argv[5]];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H }, colorScheme: 'dark' });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  // a token's colour as numbers, through a probe like the page's own
  const barwa = async (tok) => p.evaluate((tok) => { const s = document.createElement('span'); s.style.color = `var(${tok})`; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); }, tok);
  const jasn = rgb => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const hand0 = await barwa('--hand'), plate0 = await barwa('--plate'), g4a = await barwa('--g4');
  await p.keyboard.press('Control+,'); await p.waitForTimeout(800);
  // S10, „Stroję, bo lubię”: Ustawienia stoją z prawej, lewa część układu (mapa) zostaje na widoku (ślepa ręka, 16 XII:
  // „Okno ustawień zasłania to, co stroję”)
  const bok = await p.evaluate(() => {
    const st = document.querySelector('.jk-stage').getBoundingClientRect();
    const w = [...document.querySelectorAll('section.win:not([hidden])')].find(x => /Ustawienia/.test((x.querySelector('.tn') || {}).textContent || ''));
    if (!w) return null;
    const r = w.getBoundingClientRect(), pod = document.elementFromPoint(st.left + st.width * 0.15, st.top + st.height * 0.4);
    return { lewy: Math.round(100 * (r.left - st.left) / st.width), mapaWidac: !!pod && !!pod.closest('section.win') && !w.contains(pod) };
  });
  ok('A0 S10: Ustawienia stoją z prawej (lewy brzeg za 30% sceny), lewa część układu widać', !!bok && bok.lewy >= 30 && bok.mapaWidac, JSON.stringify(bok));
  await p.locator('.set-n', { hasText: 'Wygląd' }).first().click(); await p.waitForTimeout(400);
  const karta = await p.evaluate(() => { const c = [...document.querySelectorAll('.set-card')].find(e => /Pod siebie: kolory/.test(e.querySelector('h3')?.textContent || '')); return c ? { suwaki: c.querySelectorAll('input[type=range]').length, tekst: c.innerText.replace(/\s+/g, ' ').slice(0, 160) } : null; });
  ok('A1 Ustawienia → Wygląd: karta „Pod siebie: kolory” z siedmioma suwakami', !!karta && karta.suwaki === 7, JSON.stringify(karta));
  const suwak = async (k, v) => p.evaluate(([k, v]) => { const r = document.querySelector(`input[data-stroj="${k}"]`); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); }, [k, v]);
  const przyciski = async () => p.evaluate(() => [...document.querySelectorAll('.stj-akcje:not(.th-pasek) button')].map(b => b.disabled));
  const pz0 = await przyciski();
  await suwak('ah', 200); await p.waitForTimeout(200);
  const hand1 = await barwa('--hand');
  const pz1 = await przyciski();
  ok('A1b po pierwszym ruchu suwaka „Wszystko jak w motywie” i „Zapisz” są od razu czynne (bez przeładowania)', pz0[0] && pz0[1] && !pz1[0] && !pz1[1], JSON.stringify([pz0, pz1]));
  // a held slider: the settings window goes see-through, only that slider stays
  const sw = await p.evaluate(() => { const i = document.querySelector('input[data-stroj="th"]'); i.scrollIntoView({ block: 'center' }); const r = i.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [r.x + r.width / 2, r.y + r.height / 2, top === i]; });
  await p.mouse.move(sw[0], sw[1]); await p.mouse.down(); await p.mouse.move(sw[0] + 20, sw[1], { steps: 3 }); await p.waitForTimeout(150);
  const widok = await p.evaluate(() => { const w = document.querySelector('.win.stroj-widok'); const row = document.querySelector('.stj-trzymany'); return { win: !!w, wiersz: !!row && getComputedStyle(row).visibility === 'visible', nav: w ? getComputedStyle(w.querySelector('.set-nav')).visibility : null }; });
  await p.mouse.up(); await p.waitForTimeout(150);
  const po = await p.evaluate(() => !!document.querySelector('.win.stroj-widok'));
  ok('A1c trzymany suwak: okno Ustawień przezroczyste, widać tylko ten suwak; po puszczeniu wraca', widok.win && widok.wiersz && widok.nav === 'hidden' && !po, JSON.stringify([widok, po, sw[2]]));
  await suwak('th', 0); await p.waitForTimeout(100);
  ok('A2 suwak „Akcent” na 200°: kolor ręki zmienia się od razu (z bursztynu w błękit)', hand1[2] > hand1[0] + 40 && hand0[0] > hand0[2] + 40, JSON.stringify([hand0, hand1]));
  await suwak('tl', 0.08); await p.waitForTimeout(200);
  const plate1 = await barwa('--plate');
  ok('A3 „Jasność tła” +8: blacha okien jaśniejsza', jasn(plate1) > jasn(plate0) + 8, JSON.stringify([plate0, plate1]));
  await suwak('zh', 120); await p.waitForTimeout(200);
  const g4b = await barwa('--g4');
  ok('A4 „Odcień życia” +120°: kolor życia inny niż zieleń', Math.abs(g4b[1] - g4a[1]) + Math.abs(g4b[2] - g4a[2]) + Math.abs(g4b[0] - g4a[0]) > 60, JSON.stringify([g4a, g4b]));
  // red stays for attention: a life hue moved right onto the attention colour is pushed out of its band
  const hue = async (tok) => p.evaluate((tok) => { const s = document.createElement('span'); s.style.color = `var(${tok})`; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 1, 1); const [r, gg, b] = g.getImageData(0, 0, 1, 1).data; const lin = x => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; const R = lin(r), G = lin(gg), B = lin(b); const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), q = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B); const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * q, Bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * q; return (Math.atan2(Bb, A) * 180 / Math.PI + 360) % 360; }, tok);
  await suwak('zh', 0); await p.waitForTimeout(150);
  const hg = await hue('--g4'), ha = await hue('--att');
  const dz = Math.round(((ha - hg + 540) % 360) - 180);
  await suwak('zh', dz); await p.waitForTimeout(200);
  const hg2 = await hue('--g4'), od = Math.abs(((hg2 - ha + 540) % 360) - 180);
  ok('A5 „Odcień życia” ustawiony prosto na czerwień uwagi: życie zostaje poza nią (co najmniej 30°)', od >= 30, JSON.stringify({ g4: Math.round(hg), att: Math.round(ha), przesuniecie: dz, po: Math.round(hg2), odleglosc: Math.round(od) }));
  await suwak('zh', 120); await p.waitForTimeout(150);
  if (OUT) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.screenshot({ path: OUT }); }
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  const hand2 = await barwa('--hand');
  ok('B1 po przeładowaniu strój zostaje', Math.abs(hand2[2] - hand1[2]) < 4 && Math.abs(hand2[0] - hand1[0]) < 4, JSON.stringify(hand2));
  // another theme keeps its own colours; back in Jaskinia the tuning returns
  await p.keyboard.press('Control+,'); await p.waitForTimeout(800);
  await p.locator('.set-n', { hasText: 'Wygląd' }).first().click(); await p.waitForTimeout(300);
  await p.locator('.th-card', { hasText: 'Kataster' }).first().click(); await p.waitForTimeout(500);
  const katHand = await barwa('--hand');
  const inline = await p.evaluate(() => document.documentElement.style.getPropertyValue('--hand'));
  ok('B2 Kataster ma swoje kolory (strój Jaskini go nie rusza)', !inline, JSON.stringify([katHand, inline]));
  await p.locator('.th-card', { hasText: 'Jaskinia' }).first().click(); await p.waitForTimeout(500);
  const hand3 = await barwa('--hand');
  ok('B3 z powrotem w Jaskini strój wraca', Math.abs(hand3[2] - hand1[2]) < 4, JSON.stringify(hand3));
  // light and dark of one theme share the tuning
  await p.locator('.set-seg button', { hasText: 'Jasna' }).first().click(); await p.waitForTimeout(500);
  const handJ = await barwa('--hand'), inlineJ = await p.evaluate(() => document.documentElement.style.getPropertyValue('--hand'));
  ok('B4 jasna Jaskinia ma ten sam strój (akcent dalej niebieski)', !!inlineJ && handJ[2] > handJ[0], JSON.stringify([handJ, inlineJ.slice(0, 40)]));
  await p.locator('.set-seg button', { hasText: 'Ciemna' }).first().click(); await p.waitForTimeout(400);
  await p.locator('.stj-akcje button', { hasText: 'Wszystko jak w motywie' }).click(); await p.waitForTimeout(400);
  const hand4 = await barwa('--hand'), plate4 = await barwa('--plate');
  ok('C1 „Wszystko jak w motywie”: kolory jak przed strojeniem', JSON.stringify(hand4) === JSON.stringify(hand0) && JSON.stringify(plate4) === JSON.stringify(plate0), JSON.stringify([hand4, plate4]));
  // a tuning from a file
  await p.locator('.stj-akcje input[type=file]').setInputFiles({ name: 'moj-stroj.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ jaskinia: 'stroj/1', stroj: { ah: 140, tc: 2 } })) });
  await p.waitForTimeout(500);
  const hand5 = await barwa('--hand');
  ok('C2 „Wczytaj strój” z pliku: akcent zielonkawy (140°)', hand5[1] > hand5[0] && hand5[1] > hand5[2], JSON.stringify(hand5));
  await p.locator('.stj-akcje input[type=file]').setInputFiles({ name: 'zly.json', mimeType: 'application/json', buffer: Buffer.from('{"cos": 1}') });
  await p.waitForTimeout(400);
  const toast = await p.evaluate(() => [...document.querySelectorAll('.jk-toast, .toast, [role=status]')].map(e => e.innerText).join(' | ').slice(0, 200));
  ok('C3 plik, który nie jest strojem, nic nie psuje i mówi to', /nie jest strojem/.test(toast) && JSON.stringify(await barwa('--hand')) === JSON.stringify(hand5), toast);
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 300));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
