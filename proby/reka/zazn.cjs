// Zaznaczony fragment → „Powiedz agentom” (S6, 16 XII). Tylko GET; nic nie idzie do domu.
const { chromium } = require('playwright');
const [BAZA, OUT, W, H] = [process.argv[2], process.argv[3], +(process.argv[4] || 1920), +(process.argv[5] || 1080)];
const wyniki = []; const ok = (n, w, s = '') => wyniki.push((w ? 'TAK ' : 'NIE ') + n + (s ? ' — ' + s : ''));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/#przeglad', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  // a line of plain text inside some window's body, wide enough to drag across
  const znajdz = () => p.evaluate(() => {
    const ok = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 160 && r.height > 8 && r.top > 60 && r.bottom < innerHeight - 20 && cs.userSelect !== 'none' && !e.closest('button, a, input, textarea, select, svg, .whead'); };
    for (const e of document.querySelectorAll('section.win .wbody p, section.win .wbody li, section.win .wbody dd')) {
      const tx = (e.textContent || '').trim();
      if (tx.length < 40 || !ok(e)) continue;
      const rr = document.createRange(); rr.selectNodeContents(e); const rs = rr.getClientRects()[0];
      if (!rs || rs.width < 140) continue;
      const win = e.closest('section.win');
      return { x: rs.left, y: rs.top, w: rs.width, h: rs.height, okno: (win.querySelector('.wtype')?.textContent || '').trim(), tekst: tx.slice(0, 60) };
    }
    return null;
  });
  let cel = await znajdz();
  ok('0 jest tekst w oknie do zaznaczenia', !!cel, cel ? cel.okno + ': ' + cel.tekst : '');
  if (!cel) { console.log(wyniki.join('\n')); await b.close(); return; }
  const zaznacz = async () => {
    cel = (await znajdz()) || cel;
    await p.mouse.move(cel.x + 3, cel.y + cel.h / 2); await p.mouse.down();
    await p.mouse.move(cel.x + Math.min(cel.w - 4, 260), cel.y + cel.h / 2, { steps: 10 }); await p.mouse.up();
    await p.waitForTimeout(350);
  };
  const stan = () => p.evaluate(() => {
    const s = getSelection(), z = document.querySelector('.jk-zazn');
    const rs = s.rangeCount && !s.isCollapsed ? s.getRangeAt(0).getBoundingClientRect() : null, rz = z ? z.getBoundingClientRect() : null;
    return { sel: String(s).trim(), guzik: !!z, gz: rz && [rz.x, rz.y, rz.width, rz.height].map(Math.round), rs: rs && [rs.x, rs.y, rs.width, rs.height].map(Math.round), tekst: z ? z.textContent.trim() : '' };
  });
  // 1. while the hand selects, no button; after it lets go, one above the selection
  await p.mouse.move(cel.x + 3, cel.y + cel.h / 2); await p.mouse.down();
  await p.mouse.move(cel.x + Math.min(cel.w - 4, 200), cel.y + cel.h / 2, { steps: 6 }); await p.waitForTimeout(400);
  const wTrakcie = await stan();
  ok('1a w trakcie zaznaczania (ręka wciśnięta) guzika nie ma', !wTrakcie.guzik, JSON.stringify(wTrakcie).slice(0, 140));
  await p.mouse.up(); await p.waitForTimeout(350);
  const s1 = await stan();
  ok(W < 700 ? '1b po puszczeniu guzik stoi pod zaznaczeniem (telefon: nad nim jest pasek systemu)' : '1b po puszczeniu guzik „Powiedz agentom” stoi nad zaznaczeniem', s1.guzik && s1.sel.length >= 3 && (W < 700 ? s1.gz[1] >= s1.rs[1] + s1.rs[3] - 2 : s1.gz[1] + s1.gz[3] <= s1.rs[1] + 2), JSON.stringify(s1).slice(0, 220));
  await p.screenshot({ path: OUT + '-1-guzik.png', clip: { x: Math.max(0, s1.rs[0] - 80), y: Math.max(0, s1.rs[1] - 70), width: 520, height: 150 } });
  // 2. click: the menu asks to whom, the selection is still there
  await p.locator('.jk-zazn').click(); await p.waitForTimeout(300);
  const menu = await p.evaluate(() => { const m = document.querySelector('.jk-menu.zazn'); return m ? { n: m.querySelectorAll('.mi').length, glowa: m.querySelector('.mi-head')?.textContent, pozycje: [...m.querySelectorAll('.mi')].map(x => x.textContent.trim()), astra: [...m.querySelectorAll('.mi')].find(x => /Astra/.test(x.textContent))?.querySelector('small')?.textContent || '' } : null; });
  const s2 = await stan();
  ok('2a klik otwiera menu „Do kogo?” z adresatami', !!menu && menu.n >= 7 && menu.glowa === 'Do kogo?', JSON.stringify(menu));
  ok('2c przy Astrze widać, że to GPT (jego „skomentuj dla gpt”)', !!menu && /GPT/.test(menu.astra), menu && menu.astra);
  ok('2b zaznaczenie zostaje, guzik zostaje pod menu', s2.sel.length >= 3 && s2.guzik, JSON.stringify(s2).slice(0, 120));
  await p.screenshot({ path: OUT + '-2-menu.png' });
  // 3. Fable: the word to the agents opens with the passage and the address, caret under it
  await p.locator('.jk-menu.zazn .mi', { hasText: 'Fable' }).first().click(); await p.waitForTimeout(400);
  const s3 = await p.evaluate(() => { const i = document.querySelector('.jk-uwaga textarea.jk-in'); const ru = document.querySelector('.jk-uwaga')?.getBoundingClientRect(); window.__ru = ru && [ru.x, ru.y, ru.width, ru.height]; return i ? { v: i.value, kur: i.selectionStart, dl: i.value.length, fokus: document.activeElement === i, guzik: !!document.querySelector('.jk-zazn'), menu: !!document.querySelector('.jk-menu.zazn'), tytul: document.querySelector('.jk-uwaga h3')?.textContent } : null; });
  ok('3a otwiera się okno „Powiedz agentom”', !!s3 && s3.tytul === 'Powiedz agentom', JSON.stringify(s3).slice(0, 200));
  ok('3b w polu: „Do Fable: „<zaznaczony fragment>”” i nowy wiersz', !!s3 && s3.v.startsWith('@Fable „') && s3.v.includes(s1.sel.slice(0, 20)) && s3.v.endsWith('”\n'), s3 && JSON.stringify(s3.v));
  const ru = await p.evaluate(() => window.__ru);
  ok('3f okno pisania nie zasłania zaznaczonego fragmentu', !!ru && (ru[1] >= s1.rs[1] + s1.rs[3] - 1 || ru[1] + ru[3] <= s1.rs[1] + 1 || ru[0] >= s1.rs[0] + s1.rs[2] || ru[0] + ru[2] <= s1.rs[0]), JSON.stringify({ okno: ru, zazn: s1.rs }));
  ok('3c kursor w polu, pod cytatem; guzika i menu już nie ma', !!s3 && s3.fokus && s3.kur === s3.dl && !s3.guzik && !s3.menu);
  await p.keyboard.type('to jest za małe'); await p.waitForTimeout(100);
  const s3d = await p.evaluate(() => document.querySelector('.jk-uwaga textarea.jk-in')?.value);
  ok('3d pisanie dopisuje pod cytatem', /”\nto jest za małe$/.test(s3d || ''), JSON.stringify(s3d));
  await p.screenshot({ path: OUT + '-3-slowo.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok('3e Esc zamyka okno pisania (nic nie poszło: brak zapisu)', !(await p.locator('.jk-uwaga').count()));
  // 4. Ctrl+. with a passage selected: the same word, with the passage, without asking
  await zaznacz();
  const s4a = await stan();
  await p.keyboard.press('Control+.'); await p.waitForTimeout(400);
  const m4 = await p.evaluate(() => !!document.querySelector('.jk-menu.zazn'));
  ok('4a Ctrl+. przy zaznaczeniu pyta „Do kogo?” (to samo menu)', m4);
  await p.keyboard.press('Control+.'); await p.waitForTimeout(300);
  ok('4b drugi Ctrl+. zamyka to menu', !(await p.evaluate(() => !!document.querySelector('.jk-menu.zazn'))));
  await p.keyboard.press('Control+.'); await p.waitForTimeout(300);
  await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  const s4 = await p.evaluate(() => document.querySelector('.jk-uwaga textarea.jk-in')?.value);
  ok('4c Enter = „Wszyscy agenci”: słowo z cytatem, bez adresu', !!s4 && s4.startsWith('„') && s4.includes(s4a.sel.slice(0, 20)) && s4.endsWith('”\n'), JSON.stringify(s4));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // 5. Ctrl+. without a selection: as before (an empty word)
  await p.mouse.click(cel.x + 2, cel.y + cel.h / 2); await p.waitForTimeout(300);
  await p.keyboard.press('Control+.'); await p.waitForTimeout(400);
  const s5 = await p.evaluate(() => document.querySelector('.jk-uwaga textarea.jk-in')?.value);
  ok('5 Ctrl+. bez zaznaczenia otwiera puste słowo jak dotąd', s5 === '', JSON.stringify(s5));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // 6. Esc with the button up: the button goes, the selection stays
  await zaznacz();
  const s6przed = await stan();
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  const s6 = await stan(); s6.przed = s6przed.sel.slice(0, 30);
  ok('6 Esc chowa guzik, zaznaczenie zostaje', !s6.guzik && s6.sel.length >= 3, JSON.stringify(s6).slice(0, 120));
  // 7. a click elsewhere drops the selection and the button
  await zaznacz();
  await p.mouse.click(cel.x + cel.w / 2, cel.y + cel.h / 2); await p.waitForTimeout(400);
  const s7 = await stan();
  ok('7 klik obok zdejmuje zaznaczenie i guzik', !s7.guzik && !s7.sel, JSON.stringify(s7).slice(0, 120));
  // 8. a window carried by its bar: no button left behind
  await zaznacz();
  const pasek = await p.evaluate(() => { const w = document.querySelector('section.win.focused') || document.querySelector('section.win'); const r = w.querySelector('header.whead').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  await p.mouse.move(pasek[0] + pasek[2] / 2, pasek[1] + pasek[3] / 2); await p.mouse.down(); await p.mouse.move(pasek[0] + pasek[2] / 2 + 60, pasek[1] + 90, { steps: 6 }); await p.waitForTimeout(300);
  const s8 = await stan();
  await p.keyboard.press('Escape'); await p.mouse.up(); await p.waitForTimeout(600);
  ok('8 niesienie okna za pasek: guzika nie ma', !s8.guzik, JSON.stringify(s8).slice(0, 120));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  // 9. a field (search, chat): no button there
  const pole = p.locator('section.win .wbody input[type="search"]:visible, section.win .wbody input[type="text"]:visible, section.win .wbody textarea:visible').first();
  if (await pole.count()) {
    await pole.click(); await p.keyboard.type('trzy słowa tutaj'); await p.keyboard.press('Control+a'); await p.waitForTimeout(400);
    const s9 = await stan();
    ok('9 zaznaczenie w polu do pisania nie daje guzika', !s9.guzik, JSON.stringify(s9).slice(0, 100));
    await p.keyboard.press('Delete');
  } else ok('9 (brak pola w oknach tego układu — pominięte)', true);
  // 10. a double click on a word: one word is enough
  await p.waitForTimeout(500); cel = (await znajdz()) || cel;
  await p.mouse.dblclick(cel.x + 30, cel.y + cel.h / 2); await p.waitForTimeout(450);
  const s10 = await stan();
  ok('10 dwuklik na słowie: guzik przy słowie (≥3 znaki)', s10.sel.length < 3 || s10.guzik, JSON.stringify(s10).slice(0, 120));
  ok('11 bez błędów strony', !bledy.length, bledy.join(' | ').slice(0, 300));
  console.log(wyniki.join('\n'));
  console.log('ZLICZENIE', wyniki.filter(x => x.startsWith('TAK')).length + '/' + wyniki.length);
  await b.close();
})().catch(e => { console.error('PADŁO', e); process.exit(1); });
