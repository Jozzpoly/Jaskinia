// Próba ręki: wersja D szkicu jednego miejsca (public/szkice/jedno-miejsce/d/), hybryda A z C, jego wybór 17 XII
// (przez Muse w domu, 16:42: „wybieram hybrydę a z c”, okna obok i „dać opcje użytkownikowi na dostosowanie pod siebie”).
// Sprawdza: głębia w oknie (pole → rodzina → projekt, okruchy, Esc), okna obok idą za polem (Kataster, Puls, Karta),
// „Dostosuj” (od razu zamiast przelotu, okna obok do schowania, wszystkie projekty na wierzchu, powrót do domyślnych),
// brak numerów na kaflach (jego słowo 16:44) i telefon. Opus czatu, 17 XII 2026. Tylko GET.
//   node proby/reka/jedno-miejsce-d.cjs <adres> <folder na zrzuty>
const { chromium } = require('playwright');
const [BAZA, OUT] = [process.argv[2], process.argv[3]];
const wyn = []; const ok = (n, w, x) => { wyn.push(!!w); console.log((w ? 'TAK ' : 'NIE ') + n + (w || x === undefined ? '' : ' — ' + x)); };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 960 } });
  await ctx.route('**/*', (r) => (['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' })));
  await ctx.addInitScript(() => { try { localStorage.setItem('szkic-jedno:d:pierwsze', '1'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', (e) => bledy.push(e.message));
  await p.goto(BAZA + '/szkice/jedno-miejsce/d/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  const stan = () => p.evaluate(() => ({
    okruchy: [...document.querySelectorAll('.c-okruchy button')].map((x) => x.textContent),
    poziomy: document.querySelectorAll('.c-poziom').length,
    kafle: document.querySelectorAll('.c-poziom:last-child .pw-warstwa > div').length,
    kat: [...document.querySelectorAll('.a-w')].filter((w) => !w.classList.contains('ukryty')).length,
    zakres: (document.querySelector('.d-zakres') || {}).textContent,
    puls: [...document.querySelectorAll('.a-okno .a-nag b')].map((x) => x.textContent).find((t) => t.startsWith('Puls')),
    pulsWidac: [...document.querySelectorAll('.a-okno')].some((o) => o.querySelector('.a-nag b') && o.querySelector('.a-nag b').textContent.startsWith('Puls') && o.style.display !== 'none'),
    karta: (document.querySelector('.a-okno .a-nag b') && [...document.querySelectorAll('.a-okno .a-nag b')].map((x) => x.textContent).find((t) => t.startsWith('Karta'))) || '',
    nr: [...document.querySelectorAll('.pw-warstwa .rog')].filter((r) => /nr \d/.test(r.textContent)).length,
    glowneDol: (() => { const g = document.querySelector('.d-glowne'); return g ? Math.round(g.getBoundingClientRect().bottom) : 0; })(),
  }));
  const s0 = await stan();
  ok('na wierzchu rodziny jako pola, obok Kataster całej Jaskini, Karta i Puls', s0.okruchy.join('›') === 'Jaskinia' && s0.kafle >= 5 && s0.kat > 20 && /cała Jaskinia/.test(s0.zakres) && s0.pulsWidac && /Karta projektu · /.test(s0.karta), JSON.stringify(s0));
  ok('żaden kafel nie pokazuje numeru (jego słowo 17 XII)', s0.nr === 0, s0.nr);
  if (OUT) await p.screenshot({ path: OUT + '-d-wierzch.png' });

  // dwuklik na polu: wejście w rodzinę; okna obok idą za polem
  const pole = p.locator('.c-poziom:last-child .pw-warstwa > div').filter({ has: p.locator('.pole-nag b', { hasText: 'Maszyny i pojazdy' }) }).first();
  await pole.dblclick(); await p.waitForTimeout(700);
  const s1 = await stan();
  ok('dwuklik na polu wchodzi w rodzinę: okruchy, kafle projektów', s1.okruchy.join('›') === 'Jaskinia›Maszyny i pojazdy' && s1.poziomy === 1 && s1.kafle >= 5, JSON.stringify(s1));
  ok('Kataster i Puls idą za polem', /Maszyny i pojazdy/.test(s1.zakres) && s1.kat === s1.kafle && /Puls · Maszyny i pojazdy/.test(s1.puls || ''), JSON.stringify([s1.zakres, s1.kat, s1.kafle, s1.puls]));
  // prawy na projekcie w rodzinie: Karta i jedno „Przenieś do rodziny”
  const idM = await p.evaluate(() => [...document.querySelectorAll('.a-w')].find((w) => !w.classList.contains('ukryty')).dataset.id);
  await p.locator(`.c-poziom:last-child .pw-warstwa > div[data-id="${idM}"]`).click({ button: 'right' }); await p.waitForTimeout(250);
  const menu = await p.evaluate(() => { const m = [...document.querySelectorAll('body > div')].find((d) => /Przenieś do rodziny/.test(d.textContent) && getComputedStyle(d).position === 'fixed'); return m ? m.textContent : ''; });
  ok('prawy na projekcie: „Karta na 90%” i jedno „Przenieś do rodziny”', /Karta na 90%/.test(menu) && (menu.match(/Przenieś do rodziny/g) || []).length === 1, menu.slice(0, 160));
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  // dwuklik na projekcie: wejście w projekt, Karta w swoim oknie, gałęzie na powierzchni
  const id = await p.evaluate(() => [...document.querySelectorAll('.a-w')].find((w) => !w.classList.contains('ukryty') && /JV Web$/.test(w.querySelector('b').textContent)).dataset.id);
  await p.locator(`.c-poziom:last-child .pw-warstwa > div[data-id="${id}"]`).dblclick(); await p.waitForTimeout(700);
  const s2 = await stan();
  const notka = await p.evaluate(() => (document.querySelector('.a-puls-op') || {}).textContent || '');
  ok('dwuklik na projekcie wchodzi w projekt: gałęzie, Karta w oknie, Puls bursztynem', s2.okruchy.length === 3 && s2.okruchy[2] === 'JV Web' && /Karta projektu · JV Web/.test(s2.karta) && /Bursztyn/.test(notka) && !(await p.$('.c-karta')), JSON.stringify([s2.okruchy, s2.karta, notka]));
  if (OUT) await p.screenshot({ path: OUT + '-d-projekt.png' });
  await p.locator('.d-scena').click({ position: { x: 3, y: 3 } }).catch(() => {});
  await p.keyboard.press('Escape'); await p.waitForTimeout(700);
  ok('Esc wraca poziom wyżej', (await stan()).okruchy.join('›') === 'Jaskinia›Maszyny i pojazdy');
  await p.locator('.c-okruchy button').first().click(); await p.waitForTimeout(700);
  ok('okruch „Jaskinia” wraca na wierzch', (await stan()).okruchy.join('›') === 'Jaskinia');

  // Dostosuj: od razu zamiast przelotu
  await p.click('.d-dost-b'); await p.waitForTimeout(200);
  ok('„Dostosuj” otwiera panel z ustawieniami', await p.isVisible('.d-dost') && (await p.locator('.d-dost fieldset').count()) === 8);
  await p.locator('.d-dost button', { hasText: 'od razu' }).click();
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.locator('.c-poziom:last-child .pw-warstwa > div').filter({ has: p.locator('.pole-nag b', { hasText: 'Żywe istoty' }) }).first().dblclick();
  await p.waitForTimeout(60);
  const s3 = await stan();
  ok('„od razu”: wejście bez przelotu (po 60 ms stoi już jeden poziom)', s3.okruchy.join('›') === 'Jaskinia›Żywe istoty' && s3.poziomy === 1, JSON.stringify(s3));
  // okna obok: Puls schowany, powierzchnia sięga dołu
  await p.click('.d-dost-b'); await p.waitForTimeout(150);
  const przed = (await stan()).glowneDol;
  await p.locator('.d-dost label', { hasText: 'Puls' }).locator('input').uncheck(); await p.waitForTimeout(250);
  const s4 = await stan();
  ok('okno Puls do schowania, powierzchnia bierze jego miejsce', !s4.pulsWidac && s4.glowneDol > przed + 100, JSON.stringify([przed, s4.glowneDol]));
  // wszystkie projekty na wierzchu
  await p.locator('.d-dost button', { hasText: 'wszystkie projekty' }).click(); await p.waitForTimeout(300);
  const s5 = await stan();
  ok('„wszystkie projekty” na wierzchu: płasko, bez wchodzenia w rodzinę', s5.okruchy.join('›') === 'Jaskinia' && s5.kafle > 20, JSON.stringify(s5));
  // pamięć: po odświeżeniu ustawienia zostają
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1000);
  const s6 = await stan();
  ok('ustawienia zostają po odświeżeniu', s6.kafle > 20 && !s6.pulsWidac, JSON.stringify(s6));
  await p.click('.d-dost-b'); await p.waitForTimeout(150);
  await p.locator('.d-dost .d-domyslne').click(); await p.waitForTimeout(500);
  const s7 = await stan();
  ok('„Wróć do domyślnych”: pola na wierzchu i Puls z powrotem', s7.kafle < 15 && s7.pulsWidac, JSON.stringify(s7));
  // organizowanie okien ręką: Kataster przeciągnięty za pasek na Puls zamienia się z nim miejscem; × chowa Kartę
  const gdzie = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.a-okno')].map((o) => [(o.querySelector('.a-nag b') || { textContent: 'powierzchnia' }).textContent.split(' ·')[0], o.style.display === 'none' ? 'schowane' : o.dataset.miejsce])));
  const g0 = await gdzie();
  const nk = await p.locator('.a-okno', { has: p.locator('.a-nag b', { hasText: /^Kataster$/ }) }).locator('.a-nag').boundingBox();
  const pu = await p.locator('.a-okno', { has: p.locator('.a-nag b', { hasText: /^Puls/ }) }).boundingBox();
  await p.mouse.move(nk.x + 60, nk.y + 12); await p.mouse.down(); await p.mouse.move(nk.x + 20, nk.y + 120, { steps: 5 }); await p.mouse.move(pu.x + pu.width / 2, pu.y + pu.height / 2, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(300);
  const g1 = await gdzie();
  ok('Kataster przeciągnięty za pasek na Puls zamienia się z nim miejscem', g1.Kataster === g0.Puls && g1.Puls === g0.Kataster, JSON.stringify([g0, g1]));
  await p.locator('.a-okno', { has: p.locator('.a-nag b', { hasText: /^Karta projektu/ }) }).locator('.d-schowaj').click(); await p.waitForTimeout(300);
  const g2 = await gdzie();
  ok('× chowa Kartę, reszta zostaje na swoich miejscach', g2['Karta projektu'] === 'schowane' && g2.Kataster === g1.Kataster, JSON.stringify(g2));
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(900);
  const g3 = await gdzie();
  ok('miejsca okien zostają po odświeżeniu', g3.Kataster === g1.Kataster && g3['Karta projektu'] === 'schowane', JSON.stringify(g3));
  await p.click('.d-dost-b'); await p.waitForTimeout(150); await p.locator('.d-dost .d-domyslne').click(); await p.waitForTimeout(400);
  const g4 = await gdzie();
  ok('„Wróć do domyślnych” wraca też z miejscami okien', JSON.stringify(g4) === JSON.stringify(g0), JSON.stringify([g0, g4]));
  // szew dociągnięty do brzegu chowa okna za nim; „+” w pasku przywraca
  const sz = await p.locator('.a-szew.pion').boundingBox();
  await p.mouse.move(sz.x + 4, sz.y + 300); await p.mouse.down(); await p.mouse.move(1595, sz.y + 300, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(300);
  const g5 = await gdzie(), plusy = await p.locator('.d-plus').allTextContents();
  ok('szew dociągnięty do prawego brzegu chowa okna z prawej (jego „aż zniknie”), „+” w pasku czeka', g5.Kataster === 'schowane' && g5['Karta projektu'] === 'schowane' && plusy.join('|') === '+ Kataster|+ Karta', JSON.stringify([g5, plusy]));
  await p.locator('.d-plus', { hasText: 'Kataster' }).click(); await p.waitForTimeout(300);
  ok('„+ Kataster” przywraca okno na jego miejsce', (await gdzie()).Kataster === g0.Kataster, JSON.stringify(await gdzie()));
  await p.click('.d-dost-b'); await p.waitForTimeout(150); await p.locator('.d-dost .d-domyslne').click(); await p.waitForTimeout(300); await p.keyboard.press('Escape');
  ok('bez błędów strony', bledy.length === 0, bledy.slice(0, 2).join(' | '));

  // telefon: sama powierzchnia, bez przewijania w bok
  const t = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await t.route('**/*', (r) => (['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' })));
  const q = await t.newPage(); const bt = []; q.on('pageerror', (e) => bt.push(e.message));
  await q.goto(BAZA + '/szkice/jedno-miejsce/d/', { waitUntil: 'networkidle' }); await q.waitForTimeout(1200);
  const tel = await q.evaluate(() => ({ szer: document.documentElement.scrollWidth, widoczne: [...document.querySelectorAll('.a-okno')].filter((o) => o.style.display !== 'none').length, zakladki: [...document.querySelectorAll('.d-tel button')].map((b) => b.textContent) }));
  ok('telefon: jedno okno na raz, pasek okien na dole, bez przewijania w bok, bez błędów', tel.szer <= 390 && tel.widoczne === 1 && tel.zakladki.join('|') === 'Jaskinia|Kataster|Karta|Puls' && bt.length === 0, JSON.stringify([tel, bt.slice(0, 1)]));
  await q.locator('.d-tel button', { hasText: 'Kataster' }).tap(); await q.waitForTimeout(300);
  const tk = await q.evaluate(() => { const o = [...document.querySelectorAll('.a-okno')].find((x) => x.style.display !== 'none'); return { tytul: o && o.querySelector('.a-nag b') ? o.querySelector('.a-nag b').textContent : '', w: o ? Math.round(o.getBoundingClientRect().width) : 0, wiersze: document.querySelectorAll('.a-w').length }; });
  ok('telefon: „Kataster” na dole pokazuje Kataster na cały ekran', tk.tytul === 'Kataster' && tk.w > 370 && tk.wiersze > 20, JSON.stringify(tk));
  if (OUT) await q.screenshot({ path: OUT + '-d-telefon.png' });
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
  process.exitCode = wyn.every(Boolean) ? 0 : 1;
})().catch((e) => { console.log('NIE BŁĄD PRÓBY — ' + (e && e.message || e)); process.exitCode = 1; });
