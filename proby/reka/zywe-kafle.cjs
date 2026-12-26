// Żywe kafle i czas na pulpicie (25 XII 2026). Jozz, 19 XII: nowe rzeczy mają dziedziczyć „przez sam fakt architektury (…) jej interfacu, jej wyglado, mesistosci”.
// Ikona okna powiększona pokazuje to okno za szybą i zostaje jedną rzeczą w ręce; rzecz ruszona przez agenta ma kropkę, czekająca liczbę. node zywe-kafle.cjs <adres domu> <folder na zrzuty> <log domu z kluczem agenta>
const { chromium } = require('playwright'), fs = require('fs'); const [BAZA, OUT, LOG] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
let tak = 0, razem = 0; const ok = (n, c, d) => { razem++; if (c) tak++; console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(), bledy = [];
  const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(fs.readFileSync(LOG, 'utf8'))[1], H = { authorization: 'Bearer ' + klucz, 'content-type': 'application/json' }, op = () => 'zk-' + Math.random().toString(36).slice(2, 12) + 'xx';
  const agent = async (rodzaj, cechy, wiecej = {}) => (await (await fetch(BAZA + '/api/srodowisko/ruch', { method: 'POST', headers: H, body: JSON.stringify({ op: op(), co: 'poloz', rodzaj, cechy, ...wiecej }) })).json());
  const wejdz = async (o, hash = '#start') => {
    const c = await b.newContext({ colorScheme: 'dark', ...o }); await c.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch { /* bez pamięci */ } });
    const p = await c.newPage(); p.on('pageerror', e => bledy.push(e.message)); await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await p.goto(BAZA + '/jaskinia/' + hash, { waitUntil: 'load' }); await p.waitForTimeout(4000); return p;
  };
  const api = (p, fn, arg) => p.evaluate(`(([f, x]) => (0, eval)('(' + f + ')')([...window.__PRZESTRZEN.values()].at(-1), x))(${JSON.stringify([fn.toString(), arg === undefined ? null : arg])})`);
  const pulpit = async p => { await p.mouse.move(400, 400); await p.keyboard.press('u'); await p.waitForTimeout(700); await p.getByText('Pusty pulpit').first().click(); await p.waitForTimeout(1200); await p.keyboard.press('Escape'); await p.waitForTimeout(400); };
  const scena = p => p.evaluate(() => { const r = [...document.querySelectorAll('.prz-scena')].find(e => e.offsetWidth).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const poloz = async (p, co, dx, dy, w, h) => { const s = await scena(p); const id = await api(p, (a, x) => a.poloz(x.co, { x: x.x, y: x.y }, x.r), { co, x: s.x + dx, y: s.y + dy, r: w ? { szer: w, wys: h } : {} }); await p.waitForTimeout(500); return id; };
  const kafel = (p, id) => p.evaluate(i => { const e = document.querySelector(`.prz-k[data-id="${i}"]`); if (!e) return null; const kb = e.querySelector('.prz-kb'), r = e.getBoundingClientRect(), tr = kb.querySelector('.zk-tresc'), body = tr && tr.querySelector('.wbody');
    return { x: r.x, y: r.y, w: r.width, h: r.height, zywy: kb.classList.contains('zk-zywy'), tekst: tr ? tr.innerText : '', inert: !!tr?.querySelector('.win[inert]'), szerzej: body ? body.scrollWidth - body.clientWidth : 0, znak: kb.querySelector('.zk-znak:not([hidden])')?.className || '', ile: kb.querySelector('.zk-znak:not([hidden])')?.textContent || '', zdanie: kb.querySelector('.zk-zd:not([hidden])')?.textContent || '' }; }, id);
  const srodek = async (p, id) => { const k = await kafel(p, id); return [k.x + k.w / 2, k.y + k.h / 2]; };
  const menu = async (p, id, tekst) => { await p.mouse.click(...await srodek(p, id), { button: 'right' }); await p.waitForTimeout(400); await p.locator('.jk-menu .mi, .jk-pop .mi').filter({ hasText: tekst }).first().click(); await p.waitForTimeout(1500); };
  const slad = p => p.evaluate(() => ({ okna: JSON.stringify(JSON.parse(localStorage.getItem('jaskinia:v7') || '{}')).match(/zk-/g)?.length || 0, wins: [...document.querySelectorAll('.win[data-id]')].filter(e => !e.classList.contains('zk-win')).map(e => e.dataset.id) }));

  const p = await wejdz({ viewport: { width: 1600, height: 900 } }); await pulpit(p);
  const nowe = await poloz(p, { r: 'okno', okno: 'nowe' }, 200, 200); let k = await kafel(p, nowe); const przed = await slad(p);
  ok('A1. położone „Co nowego” jest ikoną', k && !k.zywy && k.w < 220, k && `${Math.round(k.w)}×${Math.round(k.h)}`);
  await menu(p, nowe, 'Większy: pokaże'); await p.waitForTimeout(1500); k = await kafel(p, nowe); await p.screenshot({ path: OUT + '/1-zywe.png' });
  ok('A2. „Większy” z menu: kafel żyje i pokazuje prawdziwą treść, za szybą', k.zywy && /Weź w rękę|Nowe wersje/.test(k.tekst) && k.inert, k.tekst.slice(0, 80).replace(/\n/g, ' '));
  ok('A3. treść mieści się w poprzek, nic nie jest ucięte z boku', k.szerzej <= 1, k.szerzej);
  const gdzie = k; await p.mouse.move(k.x + k.w / 2, k.y + k.h / 2); await p.mouse.down(); await p.mouse.move(k.x + k.w / 2 + 180, k.y + k.h / 2 + 90, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(1200); k = await kafel(p, nowe);
  ok('A4. złapany w środku treści przenosi się jak każdy kafel i dalej żyje', Math.abs(k.x - gdzie.x - 180) < 40 && Math.abs(k.y - gdzie.y - 90) < 40 && k.zywy, `${Math.round(k.x - gdzie.x)}, ${Math.round(k.y - gdzie.y)}`);
  await p.keyboard.press('Control+z'); for (let i = 0; i < 20; i++) { await p.waitForTimeout(300); k = await kafel(p, nowe); if (i > 1 && Math.abs(k.x - gdzie.x) < 2) break; } ok('A5. Ctrl+Z oddaje miejsce', Math.abs(k.x - gdzie.x) < 6, Math.round(k.x - gdzie.x));
  await p.mouse.dblclick(...await srodek(p, nowe)); await p.waitForTimeout(1500); const po = await slad(p); await p.screenshot({ path: OUT + '/2-dwuklik.png' });
  ok('A6. dwuklik otwiera prawdziwe okno', po.wins.length === przed.wins.length + 1 && await p.locator('.win[data-id][data-type="nowe"]').count() === 1, po.wins.length);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(900);
  ok('A7. kafel nie zostawił śladu w układzie ani w zapisie', (await slad(p)).wins.length === przed.wins.length && (await slad(p)).okna === 0, (await slad(p)).okna);
  await menu(p, nowe, 'Tylko ikona'); k = await kafel(p, nowe); ok('A8. „Tylko ikona”: wraca ikona', !k.zywy && k.w < 220 && !k.tekst, `${Math.round(k.w)}×${Math.round(k.h)}`);

  // B. Rozmowa
  const roz = await poloz(p, { r: 'okno', okno: 'rozmowa' }, 620, 230, 400, 340); await p.waitForTimeout(2500);
  const dom = (await (await fetch(BAZA + '/api/srodowisko/spis?rodzaj=obszar/1&ile=50', { headers: H })).json()).rzeczy;
  const kan = await agent('kanal/1', { nazwa: 'kafle-' + Date.now().toString(36), opis: 'próba' });
  const s1 = await agent('slowo/1', { tresc: 'Pierwsze słowo do kafla: wyspa ma latarnię.', dotyczy: [kan.rzecz] });
  await p.waitForTimeout(24000); k = await kafel(p, roz); await p.screenshot({ path: OUT + '/3-rozmowa.png' });
  ok('B1. „Rozmowa” żywa pokazuje ostatnie słowa', k.zywy && /wyspa ma latarnię/.test(k.tekst), (s1.blad || '') + ' ' + k.tekst.slice(0, 120).replace(/\n/g, ' '));
  await agent('slowo/1', { tresc: 'Drugie słowo: latarnia już świeci.', dotyczy: [kan.rzecz] }); await p.waitForTimeout(24000); k = await kafel(p, roz); await p.screenshot({ path: OUT + '/4-rozmowa-nowe.png' });
  ok('B2. agent dopisał słowo, a kafel je pokazuje sam', /latarnia już świeci/.test(k.tekst), k.tekst.slice(-120).replace(/\n/g, ' '));
  await agent('slowo/1', { tresc: 'Jozz, zajrzyj na wyspę.', dotyczy: [kan.rzecz], wola: ['Jozz'] }); await p.waitForTimeout(24000); k = await kafel(p, roz); await p.screenshot({ path: OUT + '/5-czeka.png' });
  ok('B3. słowo do niego: kafel ma liczbę w kółku, a patrzenie na kafel nie czyta za niego', /ile/.test(k.znak) && +k.ile >= 1, k.znak + ' ' + k.ile);
  const linijka = await p.locator('.zk-linijka').count() ? await p.locator('.zk-linijka').first().innerText() : '';
  ok('B4. pulpit mówi jednym zdaniem, co czeka', /od Twojej wizyty:.*czeka/.test(linijka.replace(/\n/g, ' ')), linijka.replace(/\n/g, ' '));

  // C. rzecz z domu ruszona przez agenta
  const plik = await agent('siedlisko/1', { nazwa: 'Statek próbny', gosc: (await (await fetch(BAZA + '/api/srodowisko/spis?rodzaj=gosc/1', { headers: H })).json()).rzeczy[0].id, stan: { a: 1 } });
  const st = await poloz(p, { r: 'rzecz', k: 'siedlisko', id: plik.rzecz, n: 'Statek próbny' }, 200, 520, 260, 190); await p.waitForTimeout(5000); k = await kafel(p, st);
  ok('C1. świeżo położona rzecz nie ma kropki, a duży kafel mówi, kto i kiedy', !k.znak && /\d\d:\d\d/.test(k.zdanie), (plik.blad || '') + ' „' + k.zdanie + '” ' + k.znak);
  await p.waitForTimeout(1500); const r2 = await agent('siedlisko/1', { nazwa: 'Statek próbny', gosc: (await (await fetch(BAZA + '/api/srodowisko/rzecz?id=' + plik.rzecz, { headers: H })).json()).rzecz.cechy.gosc, stan: { a: 2 } }, { rzecz: plik.rzecz, wersja: 'dowolna' });
  await p.evaluate(() => document.dispatchEvent(new Event('jk:akt'))); await p.waitForTimeout(9000); k = await kafel(p, st); await p.screenshot({ path: OUT + '/6-kropka.png' });
  ok('C2. agent ją zmienił: bursztynowa kropka i zdanie, co i kto', /zk-znak/.test(k.znak) && !/ile/.test(k.znak) && /zmienione:/.test(k.zdanie), (r2.blad || '') + ' ' + k.zdanie);
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(8000); k = await kafel(p, st); const kn = await kafel(p, roz);
  ok('C3. po odświeżeniu kropka i liczba zostają, żywe kafle żyją', k && /zk-znak/.test(k.znak) && kn.zywy && /ile/.test(kn.znak), k && k.zdanie);
  await p.locator('.zk-linijka .zk-l-t').first().click(); await p.waitForTimeout(200); ok('C4. klik w zdanie podświetla te rzeczy', await p.locator('.prz-kb.zk-blysk').count() >= 2, await p.locator('.prz-kb.zk-blysk').count());
  await p.locator('.zk-linijka .zk-l-x').first().click(); await p.waitForTimeout(600); ok('C5. krzyżyk chowa zdanie', !await p.locator('.zk-linijka').count());
  await p.mouse.dblclick(...await srodek(p, st)); await p.waitForTimeout(2500); await p.keyboard.press('Control+z'); await p.waitForTimeout(1500); if (!await kafel(p, st)) { await p.goto(BAZA + '/jaskinia/#start', { waitUntil: 'load' }); await p.waitForTimeout(5000); }
  for (let i = 0; i < 40; i++) { await p.waitForTimeout(500); k = await kafel(p, st); if (i > 7 && k && !k.znak) break; } ok('C6. otworzył rzecz: kropka gaśnie', k && !k.znak, k && k.znak);

  // M. mozaika: żywy kafel z menu
  await p.mouse.move(400, 400); await p.keyboard.press('u'); await p.waitForTimeout(700); await p.getByText('Żywsze większe').first().click(); await p.waitForTimeout(1500); await p.keyboard.press('Escape');
  const m = await poloz(p, { r: 'okno', okno: 'nowe' }, 500, 300); await p.waitForTimeout(800); k = await kafel(p, m); if (!k.zywy) await menu(p, m, 'Większy: pokaże'); await p.waitForTimeout(2000); k = await kafel(p, m); await p.screenshot({ path: OUT + '/7-mozaika.png' });
  ok('M1. w mozaice kafel z dość miejsca też żyje', k.zywy && k.tekst.length > 20, `${Math.round(k.w)}×${Math.round(k.h)}`);

  // T. telefon
  const t = await wejdz({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await t.waitForTimeout(1500); await t.screenshot({ path: OUT + '/8-telefon.png' });
  const tel = await t.evaluate(() => ({ poza: document.documentElement.scrollWidth - innerWidth, zywe: document.querySelectorAll('.prz-kb.zk-zywy').length, linijka: (() => { const l = document.querySelector('.zk-linijka'); if (!l) return 0; const r = l.getBoundingClientRect(); return r.right - innerWidth; })() }));
  ok('T1. na telefonie nic nie wystaje poza ekran i nic się nie wywraca', tel.poza <= 0 && tel.linijka <= 0, JSON.stringify(tel));
  ok('Z. bez błędów strony', !bledy.length, bledy.slice(0, 3).join(' | '));
  await b.close(); console.log(`${tak}/${razem}`); process.exit(tak === razem ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
