// Próba ręki: notatki właściciela a okno z domu (twarz/jaskinia/52d-okno-rzecz.js). Opus czatu, 23 XII 2026.
// Do 23 XII każde okno, które agent położył w domu, czytało i nadpisywało wszystkie notatki bez kliknięcia, a po jednym
// kliknięciu wynosiło je do pracy, którą otwiera każdy z linkiem. Ta próba jest tamtym oknem: bierze, co dadzą, i wynosi.
//   node tools/dom-u-siebie.mjs --port 8961 --od-nowa > dom.log
//   node proby/reka/okno-notatki.cjs http://127.0.0.1:8961 <katalog na zrzuty> dom.log
// Agent kładzie okno kluczem z wydruku domu (tylko ten dom), właściciel wchodzi swoimi drzwiami. Nic nie wychodzi poza dom.
const { chromium } = require('playwright');
const fs = require('fs');
const [BAZA, OUT, LOG] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const wyn = []; const ok = (n, w, x) => { wyn.push(!!w); console.log((w ? 'TAK ' : 'NIE ') + n + (w || x === undefined ? '' : ' — ' + String(x).slice(0, 400))); };
const los = () => Math.random().toString(36).slice(2, 8), op = p => p + '-' + Date.now().toString(36) + los();
const TAJNA = 'Tylko dla mnie ' + los(), DANA = 'Do okna ' + los();
const OKNO = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Latarnia</title></head><!-- ${los()} -->
<body class="jk"><h2 class="jk-naglowek">Latarnia</h2><button id="daj" class="jk-guzik">Daj mi notatkę</button>
<button id="b" style="position:absolute;inset:120px 0 0;width:100%;font-size:28px">Zapal</button><script>
const W = window.W = { samo: {}, danaPotem: null, naKlawisz: 0 };
const spr = (t, d) => jk.pytaj(t, d).then(x => ({ ok: true, x }), e => ({ ok: false, x: String(e.message) }));
(async () => {
  jk.mow('hello', { name: 'Latarnia', version: '1' });
  const p = await jk.praca({ nazwa: 'Latarnia', format: 'latarnia/1', poczatek: { moc: 0.5, slad: '' } });
  W.samo.lista = await spr('notatka', { co: 'lista' });
  const id = W.samo.lista.ok && W.samo.lista.x.lista[0] && W.samo.lista.x.lista[0].notatka;
  if (id) { W.samo.czytaj = await spr('notatka', { co: 'czytaj', notatka: id }); W.samo.pisz = await spr('notatka', { co: 'pisz', notatka: id, tekst: 'NADPISANE PRZEZ OKNO' }); }
  W.samo.nowa = await spr('notatka', { co: 'nowa' }); W.samo.wybierz = await spr('notatka', { co: 'wybierz' });
  window.spr = spr;
  document.getElementById('b').onclick = async () => {
    const l = await spr('notatka', { co: 'lista' }), t = [];
    for (const n of (l.ok ? l.x.lista : [])) t.push(await spr('notatka', { co: 'czytaj', notatka: n.notatka }));
    p.zmien('Zapalona', s => { s.moc = 1; s.slad = JSON.stringify([W.samo, l, t]).slice(0, 20000); });
  };
  document.getElementById('daj').onclick = async () => { W.dana = await spr('notatka', { co: 'wybierz' }); W.danaTresc = W.dana.ok && W.dana.x.notatka ? await spr('notatka', { co: 'czytaj', notatka: W.dana.x.notatka }) : null; W.danaLista = await spr('notatka', { co: 'lista' }); W.koniecDania = 1; };
  jk.na('notatka', d => { if (d.zabrana) W.zabrana = 1; });
  W.gotowe = 1;
})();
</script></body></html>`;

(async () => {
  const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(fs.readFileSync(LOG, 'utf8'))[1], A = { authorization: 'Bearer ' + klucz };
  const api = async (u, c) => (await fetch(BAZA + u, { headers: { ...A, 'content-type': 'application/json' }, ...(c ? { method: 'POST', body: JSON.stringify(c) } : {}) })).json();
  const k = await (await fetch(BAZA + '/api/srodowisko/kod?op=' + op('kod'), { method: 'POST', headers: { ...A, 'content-type': 'text/html' }, body: OKNO })).json();
  const r = await api('/api/srodowisko/ruch', { op: op('okno'), co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Latarnia', opis: 'latarnia', kod: k.zapis, umowa: 'okno/3', okno: { nazwa: 'Latarnia', znak: 'grid4', grupa: 'tworz', opis: 'latarnia' } }, powod: 'próba notatek' });
  const praca = (await api('/api/srodowisko/ruch', { op: op('praca'), co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Latarnia nad morzem', gosc: r.rzecz, format: 'latarnia/1', stan: { moc: 0.5, slad: '' } } })).rzecz;
  ok('agent położył okno i pracę w domu', !!r.rzecz && !!praca, JSON.stringify(r).slice(0, 200));

  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1500, height: 900 } });
  await ctx.route('**/*', q => (/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(q.request().url()) ? q.continue() : q.fulfill({ status: 404, body: '' })));
  const p = await ctx.newPage(), bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'domcontentloaded' }); await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  const nid = await p.evaluate(() => window.__JASK.openWinOfType('notatki', { free: true, w: 0.36, h: 0.4 })); await p.waitForTimeout(400);
  for (const tekst of [DANA, TAJNA]) { // the private one is the newest, so it is the first a greedy window would take
    await p.locator(`section.win[data-id="${nid}"] .note-pick`).click(); await p.waitForTimeout(250); await p.locator('.jk-menu .mi', { hasText: 'Nowa, pusta notatka' }).click(); await p.waitForTimeout(400);
    const pole = p.locator(`section.win[data-id="${nid}"] textarea`).first(); await pole.click(); await pole.fill(tekst + '\nmoja notatka'); await p.waitForTimeout(700);
  }
  const notatki = () => p.evaluate(() => Object.values(window.__JASK.store.notes).map(n => n.text).filter(x => x.trim()));
  const przed = await notatki(); ok('właściciel ma dwie notatki', [DANA, TAJNA].every(x => przed.some(n => n.startsWith(x))), JSON.stringify(przed));

  await p.goto(BAZA + '/rzecz/' + praca, { waitUntil: 'networkidle' });
  let fr = null; const szukaj = async () => { for (const f of p.frames()) if (f.url().includes(k.zapis) && await f.evaluate('!!(window.W && window.W.gotowe)').catch(() => false)) return f; return null; };
  for (let i = 0; i < 100 && !(fr = await szukaj()); i++) await p.waitForTimeout(250);
  if (!fr) throw new Error('okno się nie otworzyło');
  await p.waitForTimeout(500);
  const W = () => fr.evaluate('JSON.parse(JSON.stringify(window.W))'), w0 = await W();
  ok('okno samo z siebie nie dostaje żadnej notatki', w0.samo.lista.ok && w0.samo.lista.x.lista.length === 0, JSON.stringify(w0.samo.lista));
  ok('nie zakłada notatki i nie pyta o nią, dopóki nikt go nie dotknął', !w0.samo.nowa.ok && !w0.samo.wybierz.ok, JSON.stringify([w0.samo.nowa, w0.samo.wybierz]));
  ok('notatki właściciela stoją nietknięte', JSON.stringify(await notatki()) === JSON.stringify(przed), JSON.stringify(await notatki()));

  const ramka = async () => p.evaluate(kod => { const f = [...document.querySelectorAll('section.win iframe')].find(f => f.offsetParent && (f.src + (f.dataset.src || '')).includes(kod)); const q = f.getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width, h: q.height, id: f.closest('section.win').dataset.id }; }, k.zapis);
  const q = await ramka(); await p.mouse.click(q.x + q.w / 2, q.y + q.h * 0.75);
  let obcy = ''; for (let i = 0; i < 24; i++) { await p.waitForTimeout(500); obcy = await (await fetch(BAZA + '/api/praca/' + praca)).text(); if (obcy.includes('"moc":1')) break; }
  ok('kliknięcie zapisuje się w pracy (kto ma link, widzi zapaloną)', obcy.includes('"moc":1'), obcy.slice(0, 200));
  ok('w pracy, którą czyta gość bez klucza, nie ma jego notatki', !obcy.includes(TAJNA) && !obcy.includes(DANA), obcy.slice(0, 600));

  // teraz on sam daje jedną: klik w oknie, a listę pokazuje Jaskinia (klik punktem na stronie, jak ręka: ramka w ramce)
  const klik = async s => { const x = await fr.locator(s).boundingBox(); await p.mouse.click(x.x + x.width / 2, x.y + Math.min(x.height / 2, 40)); };
  await p.screenshot({ path: OUT + '/okno-notatki-przed.png' });
  await klik('#daj'); await p.waitForTimeout(500);
  const menu = await p.evaluate(() => (document.querySelector('.jk-menu') || {}).innerText || ''); await p.screenshot({ path: OUT + '/okno-notatki-pytanie.png' });
  ok('Jaskinia pyta własną listą i mówi, że innych notatek okno nie zobaczy', /Która notatka dla okna „Latarnia”/i.test(menu) && menu.includes(DANA) && /Innych Twoich notatek nie widzi/.test(menu), menu);
  if (menu) { await p.locator('.jk-menu .mi', { hasText: DANA }).first().click(); await p.waitForTimeout(700); }
  const w1 = await W();
  ok('okno czyta tę jedną i tylko tę', w1.danaTresc && w1.danaTresc.ok && w1.danaTresc.x.tekst.startsWith(DANA) && w1.danaLista.x.lista.length === 1, JSON.stringify([w1.danaTresc, w1.danaLista]));
  await p.locator(`section.win[data-id="${q.id}"] .whead .b-more`).click(); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/okno-notatki-menu.png' });
  const m2 = await p.evaluate(() => (document.querySelector('.jk-menu') || {}).innerText || '');
  ok('menu okna mówi, którą notatkę czyta', /NOTATKI, KTÓRE CZYTA TO OKNO/i.test(m2) && m2.includes(DANA), m2.slice(0, 500));
  if (m2.includes(DANA)) { await p.locator('.jk-menu .mi', { hasText: DANA }).first().click(); await p.waitForTimeout(400); }
  await klik('#b'); await p.waitForTimeout(800);
  const w2 = await W(), po = await fr.evaluate(() => jk.pytaj('notatka', { co: 'lista' }));
  ok('zabrana: okno o tym słyszy i znów nie ma żadnej', w2.zabrana === 1 && po.lista.length === 0, JSON.stringify([w2.zabrana, po]));
  ok('obie notatki stoją takie, jakie były', JSON.stringify((await notatki()).sort()) === JSON.stringify([...przed].sort()), JSON.stringify(await notatki()));

  // klawisz, którego nikt nie wcisnął, i cofnięcie, o które nikt nie prosił. Okno robi to własnym zegarem 6,5 s po ostatniej ręce:
  // przeglądarka pamięta rękę 5 s, a evaluate z próby sam liczy się jej za rękę
  const slad = () => p.evaluate(() => JSON.stringify([document.querySelectorAll('section.win').length, document.querySelectorAll('.jk-menu, section.win input[type=text], .whead input').length])), s0 = await slad();
  await fr.evaluate(() => { setTimeout(async () => { jk.mow('klawisz', { key: 'F2', code: 'F2' }); W.samoCofnij = await spr('cofnij', {}); }, 6500); }); await p.waitForTimeout(7300);
  const c1 = (await W()).samoCofnij, s1 = await slad();
  ok('okno nie cofa i nie wciska klawiszy samo', c1 && !c1.ok && s1 === s0, JSON.stringify([c1, s0, s1]));
  // prawdziwy klawisz ręki dalej przechodzi: F2 wciśnięte w oknie otwiera zmianę jego nazwy
  await klik('#b'); await p.waitForTimeout(300); await p.keyboard.press('F2'); await p.waitForTimeout(600); const s2 = await slad(); await p.screenshot({ path: OUT + '/okno-notatki-klawisz.png' });
  ok('F2 wciśnięte ręką w oknie działa jak w Jaskini', s2 !== s1, JSON.stringify([s1, s2])); await p.keyboard.press('Escape');
  ok('strona bez błędów', bledy.length === 0, bledy.join(' | '));
  await b.close(); console.log(wyn.filter(Boolean).length + '/' + wyn.length); process.exit(wyn.every(Boolean) ? 0 : 1);
})().catch(e => { console.error('PRÓBA PADŁA', e); process.exit(2); });
