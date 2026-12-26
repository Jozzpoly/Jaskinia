// Druga linia Muse na #260 (16 XII, słowo w domu 14:15): trzy pęknięcia płynnego przybliżania mapy, sprawdzone ręką.
// 1) dwie władze zoomu: przycisk w trakcie ślizgu, a następna klatka ślizgu ciągnie z powrotem;
// 2) paski przewijania na końcu ślizgu zmieniają klucz i mapa rysuje się od nowa, punkt pod ręką ucieka;
// 3) kółko liczące w liniach (Firefox) i małe kroki gładzika połknięte przez zaokrąglenie i chwyt przy 100%.
// Pęknięcie 2 dziś nie zachodzi: Jaskinia chowa wszystkie paski (jaskinia.css, `* { scrollbar-width: none }`, od 8 XII).
// Z2 sprawdza osłonę na wypadek okna, które je pokaże: Chromium bez --hide-scrollbars i cienkie paski wymuszone na mapie.
// Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  const mapa = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && e.querySelector('svg.map')); const r = w.querySelector('.wbody').getBoundingClientRect(); return { id: w.dataset.id, r: [r.x, r.y, r.width, r.height] }; });
  const x = Math.round(mapa.r[0] + mapa.r[2] * 0.3), y = Math.round(mapa.r[1] + mapa.r[3] * 0.45);
  const zm = () => p.evaluate((id) => window.__JASK.L.wins[id].z || 1, mapa.id);
  const sto = async () => { await p.evaluate((id) => document.querySelector(`section.win[data-id="${id}"] .wzv`).click(), mapa.id); await p.waitForTimeout(500); };
  // synthetic wheel events (a wheel that counts in lines, a trackpad's small stops): dispatched where the hand is
  const kolko = (lista) => p.evaluate(async ([x, y, lista]) => {
    for (const k of lista) {
      const e = document.elementFromPoint(x, y);
      e.dispatchEvent(new WheelEvent('wheel', { deltaY: k.dy, deltaMode: k.tryb || 0, ctrlKey: !!k.ctrl, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      await new Promise(r => setTimeout(r, k.po ?? 16));
    }
  }, [x, y, lista]);
  await p.mouse.move(x, y);

  // 1) one hand at a time: the "100%" button during a glide wins, the glide does not pull back
  for (let i = 0; i < 8; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(15); }
  await p.evaluate((id) => document.querySelector(`section.win[data-id="${id}"] .wzv`).click(), mapa.id);
  await p.waitForTimeout(800);
  const z1 = await zm();
  ok('Z1 „100%” kliknięte w trakcie ślizgu kółka: zostaje 100%, ślizg nie ciągnie z powrotem', z1 === 1, String(z1));

  // 2) the scrollbars the zoom brings (forced here: Jaskinia hides them): the map is not drawn anew, the point stays
  await sto();
  await p.addStyleTag({ content: '.win[data-type="mapa"] .wbody { scrollbar-width: thin !important; }' });
  await p.waitForTimeout(400);
  // before the wheel: the drawing and the project under the hand, with the hand's place in it
  const pod = () => p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y)?.closest('[data-repo]'); if (!e) return null; const q = e.getBoundingClientRect(); return { repo: e.dataset.repo, fx: +((x - q.left) / q.width).toFixed(3), fy: +((y - q.top) / q.height).toFixed(3) }; }, [x, y]);
  // the map back where it starts (the glide of Z1 left it scrolled a little), so the hand stands over a project
  await p.evaluate((id) => { const w = document.querySelector(`section.win[data-id="${id}"]`), bd = w.querySelector('.wbody'); bd.scrollTop = 0; bd.scrollLeft = 0; window.__svg = w.querySelector('svg.map'); }, mapa.id);
  await p.mouse.move(x + 1, y); await p.mouse.move(x, y);
  const s0 = await pod();
  for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(40); }
  await p.waitForTimeout(1300);
  const pasek = await p.evaluate((id) => { const bd = document.querySelector(`section.win[data-id="${id}"] .wbody`); return bd.offsetWidth - bd.clientWidth; }, mapa.id);
  const s1 = await pod(), ten = await p.evaluate(() => !!window.__svg && window.__svg.isConnected);
  await p.addStyleTag({ content: '.win[data-type="mapa"] .wbody { scrollbar-width: none !important; }' });
  ok('Z2 osłona: gdyby po ślizgu przyszły paski przewijania (tu wymuszone), mapa nie rysuje się od nowa i ten sam punkt projektu zostaje pod ręką', pasek > 0 && ten && !!s0 && !!s1 && s1.repo === s0.repo && Math.abs(s1.fx - s0.fx) < 0.04 && Math.abs(s1.fy - s0.fy) < 0.04, JSON.stringify({ pasek, ten, s0, s1, z: await zm() }));

  // 3) a wheel that counts in lines (Firefox): one stop of 3 lines zooms like a stop of 48 pixels
  await sto();
  await kolko([{ dy: -3, tryb: 1 }]); await p.waitForTimeout(600);
  const z3 = await zm();
  ok('Z3 ząbek kółka liczony w liniach (deltaMode 1, 3 linie) przybliża mapę, nie znika w zaokrągleniu', z3 >= 1.04, String(z3));

  // 4) a trackpad: many small stops add up
  await sto();
  await kolko(Array.from({ length: 12 }, () => ({ dy: -10 }))); await p.waitForTimeout(700);
  const z4 = await zm();
  ok('Z4 gładzik: 12 małych kroków (deltaY −10) przybliża mapę razem o kilkanaście procent', z4 >= 1.1, String(z4));

  // 5) a trackpad pinch (Ctrl + small steps) over the map steps there and adds up too
  await sto();
  await kolko(Array.from({ length: 12 }, () => ({ dy: -10, ctrl: true }))); await p.waitForTimeout(700);
  const z5 = await zm();
  ok('Z5 gładzik szczypany (Ctrl + 12 małych kroków) przybliża mapę', z5 >= 1.1, String(z5));

  // 6) a glide to 102% ends at 102%, not with a jump to 100%
  await sto();
  await kolko([{ dy: -9 }, { dy: -9 }]); await p.waitForTimeout(700);
  const z6 = await zm();
  ok('Z6 ślizg do ok. 102% kończy się tam, bez skoku do 100%', z6 >= 1.015 && z6 <= 1.03, String(z6));

  // 7) mouse stops in and the same number out come back to exactly 100%
  await sto();
  for (let i = 0; i < 3; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(60); }
  await p.waitForTimeout(500);
  for (let i = 0; i < 3; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(60); }
  await p.waitForTimeout(700);
  const z7 = await zm();
  ok('Z7 trzy ząbki myszy w przód i trzy w tył wracają dokładnie do 100%', z7 === 1, String(z7));

  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
