// Jaskinia 8 checks: what moved onto the new foundation behaves "better" where the owner already said how (the shared
// memory of the agents, rundy/2026-12-08-przeniesienie-starej.md, § 5.2 and § 6.2). Opus (chat), 8 Dec 2026.
//   no scroll bars, and the middle button drags a window's content (8 Dec 05:14; 16 Nov 17:39)
//   a floating window goes past any edge and comes back when its kind is asked for again (8 Dec 05:14)
//   a closed window leaves a minimal button at the edge that brings it back as it was (15 Nov 13:48)
//   the bar says how old the data are and asks nobody to refresh them (21 Oct)
//   a layout's own saves stay its own after a rename, and a copy keeps its way back to the start (18 Nov 21:34)
// node tools/jk8_test.mjs [shotdir]   (served over http, like the other tests)
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const shots = process.argv[2] || path.join(root, 'shots/jk8');
fs.mkdirSync(shots, { recursive: true });
const body = fs.readFileSync(path.join(root, 'dist/jaskinia.html'), 'utf8');
const skel = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;font:14px system-ui,sans-serif}[hidden]{display:none!important}</style></head><body>${body}</body></html>`;
fs.writeFileSync(path.join(root, 'dist/_jk8_test.html'), skel);
const SRV = await serve(path.join(root, 'dist'));
// real scroll bars, as on his Windows: headless Chromium hides them unless told not to
const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1, colorScheme: 'dark', reducedMotion: 'reduce' });
await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'); } catch { /* fine */ } });
const page = await ctx.newPage();
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_|net::/.test(m.text())) errs.push(m.text()); });
page.on('pageerror', e => errs.push('pageerror: ' + e.message));
let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; console.log('PASS', name, extra); } else { fail++; console.log('FAIL', name, extra); } };
const J = (fn, a) => page.evaluate(fn, a);
const wait = ms => page.waitForTimeout(ms);
const shot = n => page.screenshot({ path: path.join(shots, n + '.png') });
await page.goto(SRV.base + '/_jk8_test.html');
await wait(900); await J(() => document.fonts.ready); await wait(200);

/* ================= no scroll bars; the middle button drags the content ================= */
{
  // the list of projects in a small floating window: more content than it shows
  const long = await J(() => { const id = __JASK.openWinOfType('spis', { fresh: true }); __JASK.commit('test: mały', L => { Object.assign(L.floats.find(x => x.id === id), { x: 0.3, y: 0.3, w: 0.35, h: 0.3 }); }); return id; });
  await wait(500);
  ok(await J(id => { const el = document.querySelector(`.win[data-id="${id}"] .wbody`); return el.scrollHeight > el.clientHeight + 80; }, long), 'a window with more content than it shows is on screen', String(long));
  const bars = await J(() => [...document.querySelectorAll('.win:not([hidden]) .wbody')].map(el => el.offsetWidth - el.clientWidth - (parseFloat(getComputedStyle(el).borderLeftWidth) || 0) - (parseFloat(getComputedStyle(el).borderRightWidth) || 0)));
  ok(bars.length > 0 && bars.every(w => w <= 0), 'no window gives width to a scroll bar (real bars on)', JSON.stringify(bars));
  const b = await page.locator(`.win[data-id="${long}"] .wbody`).boundingBox();
  const top0 = await J(id => document.querySelector(`.win[data-id="${id}"] .wbody`).scrollTop, long);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.75);
  await page.mouse.down({ button: 'middle' });
  for (let i = 1; i <= 8; i++) { await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.75 - i * 15); await wait(16); }
  const grabbing = await J(() => document.documentElement.classList.contains('jk-pan'));
  await page.mouse.up({ button: 'middle' }); await wait(100);
  const top1 = await J(id => document.querySelector(`.win[data-id="${id}"] .wbody`).scrollTop, long);
  ok(Math.abs(top1 - top0 - 120) <= 3, 'middle button dragged up 120 px moves the content 120 px', `${top0} → ${top1}`);
  ok(grabbing, 'while dragging the hand shows it holds the content');
  ok(!(await J(() => document.documentElement.classList.contains('jk-pan'))), 'letting go ends the drag');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.4);
  await page.mouse.down({ button: 'middle' }); await page.mouse.up({ button: 'middle' }); await wait(80);
  ok(await J(id => document.querySelector(`.win[data-id="${id}"] .wbody`).scrollTop, long) === top1, 'a middle click without a drag moves nothing');
  await page.mouse.wheel(0, 200); await wait(150);
  ok(await J(id => document.querySelector(`.win[data-id="${id}"] .wbody`).scrollTop, long) > top1, 'the wheel still scrolls');
  await shot('01-no-bars');
  await J(id => __JASK.closeW(id), long); await J(() => __JASK.commit('test: bez zamkniętych', L => { L.closed = []; })); await wait(150);
}

/* ================= a floating window goes past any edge and comes back ================= */
{
  const id = await J(() => __JASK.openWinOfType('rok', { fresh: true }));
  await wait(300);
  const st = await page.locator('.jk-stage').boundingBox();
  let hb = await page.locator(`.win[data-id="${id}"] .wtype`).boundingBox();
  const from = { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 };
  const to = { x: st.x + 4, y: from.y };
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  for (let i = 1; i <= 14; i++) { await page.mouse.move(from.x + (to.x - from.x) * i / 14, from.y); await wait(16); }
  await page.mouse.up(); await wait(250);
  const r = await page.locator(`.win[data-id="${id}"]`).boundingBox();
  ok(r.x < st.x - 50, 'dragged to the left edge, the window goes past it (nothing holds it back)', `left ${Math.round(r.x - st.x)} px`);
  const fx = await J(id => __JASK.L.floats.find(f => f.id === id).x, id);
  ok(fx < 0, 'its place past the edge is kept in the layout', String(fx));
  await J(() => __JASK.persistNow());
  await page.reload(); await wait(900);
  const fx2 = await J(id => (__JASK.L.floats.find(f => f.id === id) || {}).x, id);
  ok(Math.abs(fx2 - fx) < 1e-6, 'after a reload it is still where he left it', `${fx} / ${fx2}`);
  // all the way out, past the top: then asking for the same kind brings it in
  await J(id => __JASK.commit('test: wyjazd', L => { const f = L.floats.find(x => x.id === id); f.x = 1.3; f.y = -0.9; }), id);
  await wait(150);
  const out = await page.locator(`.win[data-id="${id}"]`).boundingBox();
  const st2 = await page.locator('.jk-stage').boundingBox();
  ok(out.x >= st2.x + st2.width || out.y + out.height <= st2.y, 'a window can stand wholly off the stage', JSON.stringify(out));
  await J(() => __JASK.openWinOfType('rok')); await wait(250);
  const back = await page.locator(`.win[data-id="${id}"]`).boundingBox();
  ok(back.x >= st2.x - 1 && back.y >= st2.y - 1 && back.x + back.width <= st2.x + st2.width + 1 && back.y + back.height <= st2.y + st2.height + 1,
    'asking for the same kind of window brings it wholly onto the stage', JSON.stringify(back));
  await J(() => __JASK.undo()); await wait(150);
  ok(await J(id => __JASK.L.floats.find(f => f.id === id).x, id) === 1.3, 'Ctrl+Z sends it back where it was');
  await J(id => __JASK.closeW(id), id); await wait(150);
  await J(() => __JASK.commit('test: bez zamkniętych', L => { L.closed = []; })); await wait(100);
}

/* ================= a closed window waits at the edge and comes back as it was ================= */
{
  const tiled = await J(() => __JASK.leafIds(__JASK.L.tree).map(id => ({ id, type: __JASK.L.wins[id].type })));
  const right = await J(() => { const r = __JASK.rects().wins; let best = null; for (const [id, b] of Object.entries(r)) if (!best || b.x + b.w > best.x + best.w || (b.x + b.w === best.x + best.w && b.y < best.y)) best = { id, ...b }; return best; });
  const before = await J(id => ({ tree: JSON.stringify(__JASK.L.tree), win: JSON.stringify(__JASK.L.wins[id]) }), right.id);
  const scrolled = await J(id => { const el = document.querySelector(`.win[data-id="${id}"] .wbody`); el.scrollTop = Math.min(140, el.scrollHeight - el.clientHeight); return el.scrollTop; }, right.id);
  await page.locator(`.win[data-id="${right.id}"] .b-x`).click(); await wait(250);
  ok(!(await J(id => !!__JASK.L.wins[id], right.id)), 'the close button closes the window', right.id);
  const btn = page.locator('.jk-closed');
  ok(await btn.count() === 1, 'a closed window leaves one small button', String(await btn.count()));
  const bb = await btn.first().boundingBox(), st = await page.locator('.jk-stage').boundingBox();
  ok(bb && Math.abs(bb.x + bb.width - (st.x + st.width)) <= 1 && bb.width <= 14 && bb.height <= 40, 'it sits on the edge the window stood by, and it is small', JSON.stringify(bb));
  ok(bb && bb.y + bb.height / 2 >= st.y + right.y && bb.y + bb.height / 2 <= st.y + right.y + right.h, 'at the height where the window was', `${Math.round(bb.y)} in ${Math.round(st.y + right.y)}–${Math.round(st.y + right.y + right.h)}`);
  await shot('02-closed-button');
  await btn.first().click(); await wait(300);
  const after = await J(id => ({ tree: JSON.stringify(__JASK.L.tree), win: JSON.stringify(__JASK.L.wins[id]) }), right.id);
  ok(after.tree === before.tree && after.win === before.win, 'a click brings it back to the same place, size and content', after.tree === before.tree ? '' : `${before.tree}\n${after.tree}`);
  ok(await J(id => document.querySelector(`.win[data-id="${id}"] .wbody`)?.scrollTop, right.id) === scrolled, 'scrolled as far as it was', String(scrolled));
  ok(await btn.count() === 0, 'the button goes away when the window is back');
  // Ctrl+Z after closing: the window comes back and so does nothing at the edge
  await page.locator(`.win[data-id="${right.id}"] .b-x`).click(); await wait(200);
  await page.keyboard.press('Control+z'); await wait(250);
  ok(await J(id => !!__JASK.L.wins[id], right.id) && await btn.count() === 0, 'Ctrl+Z after closing: the window back, no button left');
  // right click: forget it
  await page.locator(`.win[data-id="${right.id}"] .b-x`).click(); await wait(200);
  await btn.first().click({ button: 'right' }); await wait(150);
  await page.locator('.jk-menu').getByText('Zapomnij', { exact: true }).click(); await wait(200);
  ok(await btn.count() === 0 && !(await J(id => !!__JASK.L.wins[id], right.id)), 'right click → Zapomnij: the button goes, the window stays closed');
  await J(() => __JASK.undo()); await J(() => __JASK.undo()); await wait(200);
  ok(await J(id => !!__JASK.L.wins[id], right.id), 'two steps back: the window is there again');
  // an empty window leaves nothing behind
  const empty = await J(() => { const id = __JASK.leafIds(__JASK.L.tree)[0]; __JASK.commit('test: pusty', L => { L.wins[id].type = 'wybor'; L.wins[id].pin = null; L.wins[id].st = {}; }); return id; });
  await wait(200);
  await page.locator(`.win[data-id="${empty}"] .b-x`).click(); await wait(200);
  ok(await btn.count() === 0, 'closing an empty window leaves no button');
  await J(() => __JASK.undo()); await J(() => __JASK.undo()); await wait(200);
  // a closed floating window comes back floating where it was
  const fl = await J(() => __JASK.openWinOfType('zegar', { fresh: true })); await wait(250);
  await J(id => __JASK.commit('test: miejsce', L => { const f = L.floats.find(x => x.id === id); Object.assign(f, { x: 0.05, y: 0.5, w: 0.3, h: 0.4 }); }), fl); await wait(150);
  const fb = await page.locator(`.win[data-id="${fl}"]`).boundingBox();
  await page.locator(`.win[data-id="${fl}"] .b-x`).click(); await wait(200);
  const lb = await btn.first().boundingBox();
  ok(lb && Math.abs(lb.x - st.x) <= 1, 'a float closed near the left edge waits on the left edge', JSON.stringify(lb));
  await btn.first().click(); await wait(250);
  const fb2 = await page.locator(`.win[data-id="${fl}"]`).boundingBox();
  ok(fb2 && ['x', 'y', 'width', 'height'].every(k => Math.abs(fb2[k] - fb[k]) <= 1), 'it comes back floating, same place and size', JSON.stringify([fb, fb2]));
  // the buttons stay with their layout through a reload
  await page.locator(`.win[data-id="${fl}"] .b-x`).click(); await wait(150);
  await J(() => __JASK.persistNow()); await page.reload(); await wait(900);
  ok(await page.locator('.jk-closed').count() === 1, 'after a reload the button is still there');
  await page.locator('.jk-closed').first().click(); await wait(250);
  ok(await J(id => !!__JASK.L.wins[id], fl), 'and it still brings the window back');
  await J(id => __JASK.closeW(id), fl); await J(() => __JASK.commit('test: bez zamkniętych', L => { L.closed = []; })); await wait(100);
}

/* ================= the data: how old, from where, nobody asked to refresh ================= */
{
  // since 16 Dec the bar is a dot and how long ago; what it is and where it comes from stands in the hint
  const lab = await page.locator('.jk-snap').textContent(), dymek = await page.locator('.jk-snap').getAttribute('title');
  ok(/temu|chwilą/.test(lab) && /dane/i.test(dymek) && !/zrzut/i.test(lab + dymek), 'the bar says how long ago, the hint says "dane", nobody says "zrzut"', lab + ' | ' + dymek);
  await page.locator('.jk-snap').click(); await wait(200);
  const txt = await page.locator('.jk-helpbox').textContent();
  ok(!/regen|Poproś Claude/i.test(txt), 'nobody is asked to refresh the data', '');
  ok(/pliku faktów|Miejsce/.test(txt), 'it says where the data come from', txt.slice(0, 160));
  await page.keyboard.press('Escape'); await wait(100);
}

/* ================= his saves stay his after a rename; a copy keeps its way back ================= */
{
  const cur = await J(() => __JASK.store.cur);
  await page.keyboard.press('Control+s'); await wait(200);
  const sv = await J(() => __JASK.store.saved[0]);
  ok(sv && sv.space === cur, 'a save knows the layout it came from', sv && sv.space);
  await J(c => { __JASK.store.spaces.find(s => s.id === c).name = 'Mój przegląd'; __JASK.persist(); }, cur);
  await page.locator(`.jk-tab[data-sp="${cur}"]`).click({ button: 'right' }); await wait(150);
  await page.locator('.jk-menu').getByText('Przywróć…', { exact: true }).click(); await wait(150);
  const items = await page.locator('.jk-menu').last().textContent();
  ok(items.includes(sv.name), 'after a rename the layout still lists its own save under Przywróć', items.slice(0, 200));
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await wait(100);
  const preset = await J(c => __JASK.store.spaces.find(s => s.id === c).preset, cur);
  await page.locator(`.jk-tab[data-sp="${cur}"]`).click({ button: 'right' }); await wait(150);
  await page.locator('.jk-menu').getByText('Powiel', { exact: true }).click(); await wait(250);
  const copy = await J(() => __JASK.store.spaces.find(s => s.id === __JASK.store.cur));
  ok(copy.id !== cur && copy.preset === preset, 'a copy keeps the start it came from', `${copy.name}: ${copy.preset}`);
}

/* ================= a card double-clicked on the Wall opens big, over 90% of the screen ================= */
{
  await J(() => __JASK.setSpace('sciana')); await wait(700);
  const repo = await J(() => { const el = [...document.querySelectorAll('.wc')].find(e => { const b = e.getBoundingClientRect(); return b.width > 40 && b.height > 30 && b.top > 80 && b.left > 60 && b.right < innerWidth * 0.6; }); return el ? el.dataset.repo : null; });
  ok(!!repo, 'a card on the Wall to double-click', String(repo));
  const cb = await page.locator(`.wc[data-repo="${repo}"]`).boundingBox();
  await page.mouse.dblclick(cb.x + cb.width / 2, cb.y + cb.height / 2); await wait(500);
  const st = await page.locator('.jk-stage').boundingBox();
  const lens = await J(() => ({ max: __JASK.L.max, lens: __JASK.L.lens, type: __JASK.L.wins[__JASK.L.max]?.type, sel: __JASK.store.sel }));
  ok(lens.lens && lens.type === 'karta' && lens.sel === repo, 'the double-clicked project opens in its card, big', JSON.stringify(lens));
  const kb = await page.locator(`.win[data-id="${lens.max}"]`).boundingBox();
  ok(Math.abs(kb.width - st.width * 0.9) <= 2 && Math.abs(kb.height - st.height * 0.9) <= 2 && Math.abs(kb.x - st.x - st.width * 0.05) <= 2, 'it takes 90% of the screen, in the middle', JSON.stringify(kb));
  ok(await J(() => [...document.querySelectorAll('.win:not(.maxed)')].some(w => !w.hidden && getComputedStyle(w).visibility === 'visible')), 'the Wall stays visible around it');
  await shot('03-lens');
  await page.keyboard.press('Escape'); await wait(300);
  ok(await J(() => !__JASK.L.max && !__JASK.L.lens), 'Esc goes back to the layout');
  await page.mouse.dblclick(cb.x + cb.width / 2, cb.y + cb.height / 2); await wait(500);
  await page.mouse.click(st.x + 8, st.y + st.height / 2); await wait(300);
  ok(await J(() => !__JASK.L.max), 'a click beside it goes back too');
}

/* ================= what is picked on the Wall can be seen; a note grows from its side ================= */
{
  await J(() => __JASK.setSpace('sciana')); await wait(600);
  const wb = await page.locator('.wall2').boundingBox();
  // a band over the left half picks several cards; every one of them carries the selection mark, none an orange frame
  const empty = await J(() => { const w = document.querySelector('.wall2').getBoundingClientRect(); for (let y = w.top + 20; y < w.bottom - 60; y += 11) for (let x = w.left + 20; x < w.left + 200; x += 11) { const e = document.elementFromPoint(x, y); if (e && (e.classList.contains('wall2') || e.classList.contains('w2-grid'))) return { x, y }; } return null; });
  await page.mouse.move(empty.x, empty.y); await page.mouse.down();
  for (let i = 1; i <= 10; i++) { await page.mouse.move(empty.x + (wb.width * 0.45) * i / 10, empty.y + (wb.height * 0.5) * i / 10); await wait(16); }
  await page.mouse.up(); await wait(250);
  const mark = await J(() => {
    const kol = v => { const i = document.createElement('i'); i.style.color = `var(${v})`; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; };
    const sel = kol('--sel'), hand = kol('--hand');
    const boxes = [...document.querySelectorAll('.wall2 .wc.picked .wc-box')].map(b => getComputedStyle(b));
    return { n: boxes.length, all: boxes.every(s => s.outlineStyle === 'solid' && s.outlineColor === sel && s.outlineColor !== hand) };
  });
  ok(mark.n >= 2 && mark.all, 'every picked card carries the selection mark, none an orange frame', JSON.stringify(mark));
  await shot('04-picked');
  // a new note, picked by its grip, grows to the right when its right side is pulled
  await page.locator('.wall2').focus();
  await page.mouse.click(empty.x, empty.y); await wait(60); await page.mouse.click(empty.x, empty.y); await wait(500);
  const note = page.locator('.wall2 .wn').last();
  await page.keyboard.press('Escape'); await wait(100);
  const gb = await note.locator('.wn-grip').boundingBox();
  await page.mouse.click(gb.x + gb.width / 2, gb.y + gb.height / 2); await wait(200);
  const nb0 = await note.boundingBox();
  const ring = await J(() => { const n = document.querySelector('.wall2 .wn.picked'); return n ? getComputedStyle(n).boxShadow : null; });
  ok(!!ring, 'a note picked by its grip is marked', String(ring).slice(0, 60));
  const ez = await page.locator('.w2-rz.e').boundingBox();
  ok(!!ez, 'its right side is a resize band', JSON.stringify(ez));
  if (ez) {
    const a = { x: ez.x + ez.width / 2, y: ez.y + ez.height / 2 };
    ok(await J(p => getComputedStyle(document.elementFromPoint(p.x, p.y)).cursor, a) === 'ew-resize', 'the cursor there says it resizes');
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    for (let i = 1; i <= 8; i++) { await page.mouse.move(a.x + i * 10, a.y); await wait(16); }
    await page.mouse.up(); await wait(250);
    const nb1 = await note.boundingBox();
    ok(nb1.width > nb0.width + 50 && Math.abs(nb1.x - nb0.x) < 2, 'pulling the right side of a note makes it wider, its left edge stays', `${Math.round(nb0.width)} → ${Math.round(nb1.width)}`);
  }
}

/* ================= no stray „null” in any window of any start layout ================= */
{
  const found = [];
  for (const sp of await J(() => __JASK.store.spaces.map(s => s.id))) {
    await J(id => __JASK.setSpace(id), sp); await wait(500);
    const n = await J(() => { const w = document.createTreeWalker(document.querySelector('.jk-stage'), NodeFilter.SHOW_TEXT); let c = 0; while (w.nextNode()) if (w.currentNode.nodeValue.trim() === 'null') c++; return c; });
    if (n) found.push(`${sp}: ${n}`);
  }
  // an empty window too („Co ma tu być?”): the old wrote „null” under its bar
  const pid = await J(() => { const id = __JASK.leafIds(__JASK.L.tree)[0]; __JASK.commit('test: pusty', L => { L.wins[id].type = 'wybor'; L.wins[id].pin = null; L.wins[id].st = {}; }); return id; });
  await wait(300);
  const inEmpty = await J(id => { const w = document.createTreeWalker(document.querySelector(`.win[data-id="${id}"]`), NodeFilter.SHOW_TEXT); let c = 0; while (w.nextNode()) if (w.currentNode.nodeValue.trim() === 'null') c++; return c; }, pid);
  ok(!found.length && !inEmpty, 'no window shows a stray "null"', JSON.stringify({ found, inEmpty }));
  await J(() => __JASK.undo()); await wait(150);
}

/* ---------- a layout saved in Ustawienia shows in „Zapisane” at once ----------
   The old (and the move until 8 Dec) redrew the pane only when nothing in it had the focus, and the button just clicked
   had it, so „Zapisane” said „Jeszcze nic” until he left the section (found by a blind hand, 8 Dec). */
{
  await J(() => __JASK.openSettings('uklady')); await wait(400);
  const sv0 = await J(() => __JASK.store.saved.length);
  await page.locator('.win[data-type="ustawienia"]:not([hidden]) .set-acts button >> text=Zapisz obecny układ').first().click(); await wait(300);
  const listed = await J(() => [...document.querySelectorAll('.win[data-type="ustawienia"]:not([hidden]) .set-list li')].filter(li => /Wczytaj tutaj/.test(li.textContent)).length);
  ok(await J(() => __JASK.store.saved.length) === sv0 + 1 && listed === sv0 + 1, 'a layout saved in Ustawienia shows in "Zapisane" at once', JSON.stringify({ sv0, listed }));
}

/* ---------- a window whose closed copy waits at the edge comes back as that copy ----------
   Ctrl+, and closing, three times, left three „Ustawienia” buttons at the edge (8 Dec); now the closed one comes back
   and its button goes, so one button stays. */
{
  const seen = [];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Control+,'); await wait(400);
    const id = await J(() => document.querySelector('.win[data-type="ustawienia"]:not([hidden])')?.dataset.id);
    seen.push(id);
    await J(x => __JASK.closeW(x), id); await wait(300);
  }
  const left = await J(() => [...document.querySelectorAll('.jk-closed')].filter(b => /Ustawienia/.test(b.getAttribute('aria-label') || '')).length);
  ok(left === 1 && new Set(seen).size === 1, 'Ustawienia opened again is the closed one: one button at the edge, not three', JSON.stringify({ left, seen }));
  await page.keyboard.press('Control+,'); await wait(400);
  ok(await J(() => document.querySelectorAll('.jk-closed').length === 0 || ![...document.querySelectorAll('.jk-closed')].some(b => /Ustawienia/.test(b.getAttribute('aria-label') || ''))), 'and while it is open, its button is gone');
}

ok(errs.length === 0, 'no errors during the whole run', errs.join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await browser.close(); SRV.close?.();
process.exit(fail ? 1 : 0);
