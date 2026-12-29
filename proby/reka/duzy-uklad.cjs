// Zwykła zmiana okna po przekroczeniu rozmiaru ostatniego żądania karty. Wyłącznie lokalny dom prób.
const { chromium } = require('playwright');
const [BAZA, OUT] = process.argv.slice(2);
const assert = require('node:assert/strict');
(async () => {
  assert.ok(['127.0.0.1', 'localhost'].includes(new URL(BAZA).hostname));
  const b = await chromium.launch();
  try {
    const bledy = [];
    async function otworz() {
      const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
      const p = await c.newPage();
      p.on('pageerror', e => bledy.push(e.message));
      const dostal = p.waitForResponse(r => r.url().includes('/api/srodowisko/spis?rodzaj=stan-jaskini') && r.ok());
      await p.goto(BAZA + '/__dom/wejdz');
      await dostal;
      await p.waitForFunction(() => window.__JASK?.store && window.__JASK.miejsceJa);
      return p;
    }
    const a = await otworz();
    const tekst = 'Późną nocą 🔥\n'.repeat(3700);
    // Czytamy skutek w domu. Podgląd żądań w narzędziu lokalnym ucina treść przy 64 KiB.
    async function doczekaj(p, zmiana) {
      const doKiedy = Date.now() + 40000;
      do {
        const s = await p.evaluate(async () => {
          const r = await fetch('/api/srodowisko/spis?rodzaj=stan-jaskini/1', { cache: 'no-store', headers: { accept: 'application/json' } });
          if (!r.ok) throw Error('spis ' + r.status);
          return (await r.json()).rzeczy[0]?.cechy.stan;
        });
        if (s && zmiana(s)) return s;
        await p.waitForTimeout(600);
      } while (Date.now() < doKiedy);
      assert.fail('Dom nie dostał zmiany ' + zmiana);
    }
    const id = await a.evaluate(t => {
      const j = window.__JASK, id = j.noteNew(t);
      j.openWinOfType('notatki', { fresh: true, free: true, st: { note: id } });
      j.persist(); j.persistNow();
      return id;
    }, tekst);
    const stan = await doczekaj(a, s => s.notes[id]?.text === tekst);
    const bajty = Buffer.byteLength(JSON.stringify(stan));
    assert.ok(bajty > 65536);
    console.log('TAK zapis dużej notatki w domu, bajtów stanu', bajty);
    const drugie = await otworz();
    await drugie.waitForFunction(id => window.__JASK.store.notes[id], id, { timeout: 24000 });
    assert.ok(await drugie.evaluate(([id, t]) => window.__JASK.store.notes[id].text === t, [id, tekst]));
    assert.ok(await drugie.evaluate(id => window.__JASK.store.spaces.some(s => Object.values(s.L.wins).some(w => w.type === 'notatki' && w.st.note === id)), id), 'jest też okno tej notatki');
    await drugie.locator('section.win[data-type="notatki"]:visible').first().waitFor();
    if (OUT) await drugie.screenshot({path: OUT + '/duzy-uklad.png'});
    // Zapis zatrzymany już po odłożeniu na dysku. W tym czasie na drugim urządzeniu powstaje inna notatka.
    const ruch = '**/api/srodowisko/ruch';
    let odmowy = 0;
    await a.route(ruch, r => { odmowy++; return r.abort('failed'); });
    await a.evaluate(id => {
      const j = window.__JASK;
      j.noteSet(id, j.store.notes[id].text + 'Dopisek z A'); j.persistNow();
      window.dispatchEvent(new Event('pagehide'));
    }, id);
    const bid = await drugie.evaluate(() => {
      const j = window.__JASK, id = j.noteNew('W tym czasie na B');
      j.persist(); j.persistNow(); return id;
    });
    await doczekaj(drugie, s => s.notes[bid]?.text === 'W tym czasie na B' && s.notes[id]?.text === tekst);
    assert.ok(odmowy > 0, 'próba musi przerwać przynajmniej jedno żądanie z A');
    await a.goto('about:blank');
    await a.unroute(ruch);
    await a.goto(BAZA + '/jaskinia/');
    await doczekaj(a, s => s.notes[bid]?.text === 'W tym czasie na B' && s.notes[id]?.text === tekst + 'Dopisek z A');
    const trzecie = await otworz();
    await trzecie.waitForFunction(([x,y]) => window.__JASK.store.notes[x]?.text.endsWith('Dopisek z A') && window.__JASK.store.notes[y]?.text === 'W tym czasie na B', [id,bid], {timeout: 15000});
    console.log('TAK po przerwanym zapisie i powrocie A trzeci profil widzi obie zmiany');
    // Obie wersje muszą być do ręki, również gdy mają ten sam identyfikator notatki.
    await trzecie.evaluate(() => window.__JASK.openSettings('kopie'));
    await trzecie.getByRole('button', { name: 'Zrób kopię teraz' }).first().click();
    const ile = await trzecie.evaluate(id => {
      const j = window.__JASK;
      j.noteSet(id, 'Obecna treść zostaje'); j.persistNow();
      return j.store.spaces.length;
    }, id);
    await trzecie.getByRole('button', { name: 'Weź jeden układ…' }).first().click();
    const wybor = trzecie.locator('.jk-menu input[type=checkbox]');
    assert.equal(await wybor.isChecked(), false);
    await wybor.check();
    await trzecie.getByRole('menuitem').filter({ hasText: 'Przegląd' }).first().click();
    const osobno = () => trzecie.waitForFunction(([id, n, tekst]) => {
      const j = window.__JASK, w = Object.values(j.L.wins).find(x => x.type === 'notatki');
      return j.store.spaces.length === n + 1 && j.store.notes[id]?.text === 'Obecna treść zostaje'
        && w && w.st.note !== id && j.store.notes[w.st.note]?.text === tekst + 'Dopisek z A';
    }, [id, ile, tekst], { timeout: 9000 });
    await osobno();
    await trzecie.keyboard.press('Control+z');
    await trzecie.waitForFunction(n => window.__JASK.store.spaces.length === n, ile, { timeout: 8000 });
    await trzecie.keyboard.press('Control+y');
    await osobno();
    console.log('TAK obie wersje obok siebie, cofnięcie i ponowienie');
    assert.deepEqual(bledy, []);
    console.log('TAK okno i cały tekst na drugim urządzeniu, bez błędów strony');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
