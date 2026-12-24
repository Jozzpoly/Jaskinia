// Próba ręki: skorupa okna z domu (twarz/jaskinia/52d-okno-rzecz.js), dwa czasowniki, których brakowało próbie Fable
// (narzędzia w nagłówku, zaznaczony tekst dla „Powiedz agentom”), i przewijanie jak w twarzy (worker/klocki-goscia.mjs).
// Opus czatu, 17 XII 2026. Biegnie na domu u siebie (tools/dom-u-siebie.mjs), bo okno z domu potrzebuje domu i gospodarza:
//   node tools/dom-u-siebie.mjs --port 8961 --od-nowa --bez-sieci > dom.log
//   node proby/reka/okno-skorupa.cjs http://127.0.0.1:8961 <katalog na zrzuty> dom.log
// Agent kładzie okno kluczem z wydruku domu (tylko ten dom), właściciel wchodzi swoimi drzwiami. Nic nie wychodzi poza dom.
const { chromium } = require('playwright');
const fs = require('fs');
const [BAZA, OUT, LOG] = [process.argv[2], process.argv[3], process.argv[4]];
const wyn = []; const ok = (n, w, x) => { wyn.push(!!w); console.log((w ? 'TAK ' : 'NIE ') + n + (w || x === undefined ? '' : ' — ' + x)); };
const okno = (wersja, pozycje) => `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Okno próbne skorupy</title>
<style>body.jk{padding:14px} .dlugi{height:2400px;background:linear-gradient(var(--jk-plyta),var(--jk-tlo))}</style></head>
<body class="jk"><h2 class="jk-naglowek">Okno próbne skorupy</h2>
<p id="akapit">Zaznacz ten akapit, żeby powiedzieć agentom o fragmencie z okna.</p>
<p id="ostatni">…</p><input id="pole" class="jk-pole" value="tekst w polu nie jest fragmentem"><div class="dlugi"></div>
<script>
let siatka = false;
const narz = () => jk.pytaj('narzedzia', { pozycje: ${pozycje} });
const pisz = t => { document.getElementById('ostatni').textContent = t; };
jk.na('narzedzie', d => { pisz(d.id + (d.z ? ' z ' + d.z : '')); if (d.id === 'siatka') { siatka = !siatka; narz(); } });
jk.na('restore', () => { narz().then(w => pisz('narzędzia: ' + w.ile)); jk.mow('hello', { name: 'Okno próbne skorupy', version: '${wersja}' }); });
</script></body></html>`;
const OKNO = okno(1, `[
  { id: 'siatka', label: 'Siatka', icon: 'grid4', checked: siatka, tytul: 'Pokaż siatkę' },
  { id: 'widok', label: 'Widok', pozycje: [{ id: 'lista', label: 'Lista' }, { id: 'karty', label: 'Karty' }] },
  { id: 'wylaczone', label: 'Wyłączone', disabled: true }]`);
// druga wersja tego samego okna mówi inne narzędzia, jeszcze ukryta obok starej (podmiana bez mrugnięcia, oknoPodmien)
const OKNO2 = okno(2, `[{ id: 'nowe', label: 'Nowe narzędzie' }]`);

(async () => {
  const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(fs.readFileSync(LOG, 'utf8'))[1];
  const A = { authorization: 'Bearer ' + klucz };
  const op = p => (p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
  const k = await (await fetch(BAZA + '/api/srodowisko/kod?op=' + op('kod'), { method: 'POST', headers: { ...A, 'content-type': 'text/html' }, body: OKNO })).json();
  const r = await (await fetch(BAZA + '/api/srodowisko/ruch', { method: 'POST', headers: { ...A, 'content-type': 'application/json' }, body: JSON.stringify({ op: op('okno'), co: 'poloz', rodzaj: 'gosc/1',
    cechy: { nazwa: 'Okno próbne skorupy', opis: 'próba skorupy', kod: k.zapis, umowa: 'okno/3', okno: { nazwa: 'Okno próbne', znak: 'grid4', grupa: 'misc', opis: 'próba skorupy' } }, powod: 'próba skorupy okna-rzeczy' }) })).json();
  ok('agent położył okno w domu', r.ok !== false && !!r.rzecz, JSON.stringify(r).slice(0, 200));
  const gid = r.rzecz;

  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } });
  await ctx.route('**/*', q => (q.request().url().startsWith(BAZA) || q.request().url().startsWith('data:') ? q.continue() : q.fulfill({ status: 404, body: '' })));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'domcontentloaded' });
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  // the window's kind exists once the house's list came (oknaZDomu); openWinOfType of a kind it does not know yet gives nothing
  const otworz = (strona, id, o) => strona.waitForFunction(([id, o]) => { const J = window.__JASK; if (!J) return null; try { return J.openWinOfType('g-' + id, o) || null; } catch { return null; } }, [id, o], { timeout: 20000, polling: 500 }).then(h => h.jsonValue()).catch(() => null);
  const wid = await otworz(p, gid, { free: true, w: 0.5, h: 0.62 });
  ok('okno z domu stoi jako rodzaj okna i otwiera się', !!wid, String(wid));
  const sel = `section.win[data-id="${wid}"]`;
  await p.waitForFunction(s => { const f = document.querySelector(s + ' iframe'); return f && f.dataset.gotowe === '1'; }, sel, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(400);
  const g = () => p.frames().find(f => f.url().includes('/gosc/' + k.zapis)); // to okno, a nie to, które zostało w układzie po innej próbie: od 23 XII układ z domu przychodzi też do nowej przeglądarki
  const ostatni = async () => (await g().textContent('#ostatni')).trim();
  const head = () => p.evaluate(s => [...document.querySelectorAll(s + ' .whead .ok-narz')].map(x => ({ t: x.textContent.trim(), on: x.classList.contains('on'), dis: x.disabled, pr: x.getAttribute('aria-pressed'), pop: x.getAttribute('aria-haspopup') })), sel);
  const h0 = await head();
  ok('trzy narzędzia okna w jego nagłówku, wyłączone wyłączone, lista z menu', h0.length === 3 && h0[0].t === 'Siatka' && h0[0].pr === 'false' && h0[1].pop === 'menu' && h0[2].dis === true, JSON.stringify(h0));
  ok('okno usłyszało odpowiedź skorupy', (await ostatni()) === 'narzędzia: 3', await ostatni());
  await p.locator(sel + ' .whead .ok-narz').first().click(); await p.waitForTimeout(400);
  const h1 = await head();
  ok('klik „Siatka”: okno słyszy narzędzie, przełącznik świeci', (await ostatni()) === 'siatka' && h1[0].on && h1[0].pr === 'true', JSON.stringify([await ostatni(), h1[0]]));
  await p.locator(sel + ' .whead .ok-narz').nth(1).click(); await p.waitForTimeout(300);
  await p.locator('.jk-menu .mi').filter({ hasText: 'Karty' }).first().click(); await p.waitForTimeout(300);
  ok('„Widok” → „Karty”: okno słyszy wybór z listy', (await ostatni()) === 'karty z widok', await ostatni());
  await p.locator(sel + ' .whead .b-more').click(); await p.waitForTimeout(300);
  const menu = await p.evaluate(() => (document.querySelector('.jk-menu') || {}).textContent || '');
  ok('menu okna ma „Narzędzia tego okna” i „Wróć do poprzedniej wersji”', /Narzędzia tego okna/.test(menu) && /Siatka/.test(menu) && /Wróć do poprzedniej wersji/.test(menu), menu.slice(0, 200));
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);

  // zaznaczenie w oknie: ręka klika w okno (klawisze w ramce) i zaznacza akapit
  const fr = g();
  await fr.click('#akapit', { clickCount: 3 }); await p.waitForTimeout(600);
  const z = await p.evaluate(s => { const b = document.querySelector('.jk-zazn'), f = document.querySelector(s + ' iframe').getBoundingClientRect(); const r = b && b.getBoundingClientRect();
    return { guzik: !!b, wRamie: !!r && r.left >= f.left - 2 && r.right <= f.right + 2 && r.top >= f.top - 40 && r.bottom <= f.bottom, aktywna: document.activeElement === document.querySelector(s + ' iframe') }; }, sel);
  ok('zaznaczony akapit w oknie: guzik „Powiedz agentom” stoi nad oknem', z.guzik && z.wRamie && z.aktywna, JSON.stringify(z));
  await p.keyboard.press('Control+Period'); await p.waitForTimeout(500);
  const m2 = await p.evaluate(() => (document.querySelector('.jk-menu') || {}).textContent || '');
  ok('Ctrl+. w oknie z zaznaczeniem pyta „Do kogo?”', /Do kogo\?/.test(m2), m2.slice(0, 120));
  await p.locator('.jk-menu .mi').filter({ hasText: 'Wszyscy agenci' }).first().click(); await p.waitForTimeout(500);
  const tx = await p.evaluate(() => (document.querySelector('textarea.jk-in') || {}).value || '');
  ok('słowo do agentów ma fragment z okna w cudzysłowie', tx.startsWith('„Zaznacz ten akapit, żeby powiedzieć agentom o fragmencie z okna.”'), JSON.stringify(tx.slice(0, 90)));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + '/okno-skorupa.png' });
  // tekst w polu do pisania nie jest fragmentem
  await fr.click('#pole'); await fr.evaluate(() => { const i = document.getElementById('pole'); i.focus(); i.select(); }); await p.waitForTimeout(600);
  ok('zaznaczenie w polu okna nie daje guzika', !(await p.evaluate(() => !!document.querySelector('.jk-zazn'))));

  // przewijanie jak w twarzy: bez paska, środkowy przycisk przesuwa treść
  const bez = await fr.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth);
  ok('w oknie nie ma paska przewijania przeglądarki', bez === 'none', bez);
  const fb = await p.evaluate(s => { const r = document.querySelector(s + ' iframe').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.7 }; }, sel);
  const s0 = await fr.evaluate(() => document.scrollingElement.scrollTop);
  await p.mouse.move(fb.x, fb.y); await p.mouse.down({ button: 'middle' }); await p.mouse.move(fb.x, fb.y - 120, { steps: 6 }); await p.mouse.up({ button: 'middle' }); await p.waitForTimeout(200);
  const s1 = await fr.evaluate(() => document.scrollingElement.scrollTop);
  ok('środkowy przycisk przesuwa treść okna jak w twarzy', s1 - s0 >= 100, JSON.stringify({ s0, s1 }));
  // nowa wersja w domu: wchodzi bez mrugnięcia i przynosi swoje narzędzia, a stare znikają z nagłówka (druga linia, 17 XII:
  // ukryta wersja pisała swoje narzędzia do starego okna, a wejście je zerowało)
  await p.mouse.click(5, 990); await p.waitForTimeout(200); // klawisze poza oknem: podmiana nie czeka na koniec pisania
  const k2 = await (await fetch(BAZA + '/api/srodowisko/kod?op=' + op('kod2'), { method: 'POST', headers: { ...A, 'content-type': 'text/html' }, body: OKNO2 })).json();
  const rz = await (await fetch(BAZA + '/api/srodowisko/rzecz?id=' + gid, { headers: A })).json();
  const r2 = await (await fetch(BAZA + '/api/srodowisko/ruch', { method: 'POST', headers: { ...A, 'content-type': 'application/json' }, body: JSON.stringify({ op: op('okno2'), co: 'poloz', rodzaj: 'gosc/1', rzecz: gid, wersja: rz.rzecz.wersja,
    cechy: { ...rz.rzecz.cechy, kod: k2.zapis } }) })).json();
  await p.waitForFunction(s => [...document.querySelectorAll(s + ' .whead .ok-narz')].map(x => x.textContent.trim()).join('|') === 'Nowe narzędzie', sel, { timeout: 15000 }).catch(() => {});
  const h2 = await head();
  ok('nowa wersja okna wchodzi ze swoimi narzędziami, stare znikają', r2.ok !== false && h2.length === 1 && h2[0].t === 'Nowe narzędzie', JSON.stringify([r2.ok, h2]));
  ok('bez błędów strony', bledy.length === 0, bledy.slice(0, 2).join(' | '));

  // telefon: nagłówek bez narzędzi, menu okna ma je wszystkie
  const t = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await t.route('**/*', q => (q.request().url().startsWith(BAZA) || q.request().url().startsWith('data:') ? q.continue() : q.fulfill({ status: 404, body: '' })));
  const q = await t.newPage();
  await q.goto(BAZA + '/__dom/wejdz', { waitUntil: 'domcontentloaded' });
  await q.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await q.waitForTimeout(1500);

  const tw = await otworz(q, gid, {});
  await q.waitForFunction(i => { const f = document.querySelector(`section.win[data-id="${i}"] iframe`); return f && f.dataset.gotowe === '1'; }, tw, { timeout: 15000 }).catch(() => {});
  await q.waitForTimeout(400);
  const tel = await q.evaluate(i => ({ wNaglowku: document.querySelectorAll(`section.win[data-id="${i}"] .whead .ok-narz`).length, szer: document.documentElement.scrollWidth }), tw);
  ok('telefon: narzędzia nie tłoczą nagłówka, strona bez przewijania w bok', tel.wNaglowku === 0 && tel.szer <= 390, JSON.stringify(tel));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
  process.exitCode = wyn.every(Boolean) ? 0 : 1;
})().catch(e => { console.log('NIE BŁĄD PRÓBY — ' + (e && e.message || e)); process.exitCode = 1; });
