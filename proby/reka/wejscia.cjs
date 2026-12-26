// Okno „Wejścia agentów” (59b-wejscia.js), jego 17 XII 11:15: panel zgód i kluczy agentów zbudowany w Jaskini, a nie
// strona, o którą trzeba pytać. Drzwi domu (/api/agenci/*, /api/drzwi/stan) są tu udawane trasą przeglądarki: nic nie
// idzie do domu, zgoda odciskiem to podstawiony navigator.credentials.get (kryptografię sprawdza serwer Opusa Code,
// tej próbie nie podlega). Sprawdza: znak w pasku, gdy prośba czeka; okno z menu adresem #wejscia; kod → karta
// prośby → Wpuść woła wyzwanie i zgodę z podpisem; Odmów; lista kluczy i Odbierz dopiero drugim klikiem; gość widzi
// tylko „Wejdź jako właściciel”; na telefonie okno bez przewijania w bok. Tylko GET do serwera.
const { chromium, devices } = require('playwright');
const BAZA = process.argv[2], OUT = process.argv[3];
const W = +(process.argv[4] || 1366), H = +(process.argv[5] || 768);
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
process.on('unhandledRejection', e => { ok('BŁĄD PRÓBY', false, String(e && e.message || e).split('\n')[0]); console.log(`${wyn.filter(Boolean).length}/${wyn.length}`); process.exitCode = 1; setTimeout(() => process.exit(1), 100); });

const LISTA = { ok: true, czeka: 1, wpuszczeni: [
  { rodzina: 'r-code', imie: 'agent-opus-code', program: 'Claude Code', dokad: 'http://127.0.0.1:33418/callback', od: '2026-12-17T09:26:00Z', ostatnio: '2026-12-17T10:38:00Z' },
  { rodzina: 'r-claude', imie: 'agent-claude', program: 'Claude', dokad: 'https://claude.ai/api/mcp/auth_callback', od: '2026-12-17T10:12:00Z' },
  { rodzina: 'r-stary', imie: 'agent-stary', program: 'próba', dokad: 'http://127.0.0.1:1/', od: '2026-12-09T10:00:00Z', odebrany: '2026-12-10T10:00:00Z', powod: 'koniec próby' },
] };

async function kontekst(b, wlasciciel, opcje) {
  const ctx = await b.newContext(opcje);
  const posty = [];
  await ctx.route('**/*', async r => {
    const req = r.request(), u = new URL(req.url());
    if (u.pathname === '/api/drzwi/stan') return wlasciciel ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, poswiadczen: 1 }) }) : r.fulfill({ status: 403, contentType: 'application/json', body: '{"ok":false}' });
    if (u.pathname.startsWith('/api/agenci/')) {
      const krok = u.pathname.slice('/api/agenci/'.length);
      if (req.method() === 'POST') posty.push({ krok, cialo: JSON.parse(req.postData() || '{}') });
      if (!wlasciciel) return r.fulfill({ status: 403, contentType: 'application/json', body: '{"ok":false,"blad":"najpierw wejdź jako właściciel"}' });
      const odp = {
        wpuszczeni: LISTA,
        znajdz: { ok: true, prosba: 'p-1', kod: 'ABCD-1234', program: 'Claude', dokad: 'claude.ai', petla: false, konektor: true, imie: 'agent-claude-2' },
        wyzwanie: { ok: true, wyzwanie: 'AQIDBA', nazwa_strony: '127.0.0.1', wazne_ms: 60000 },
        zgoda: { ok: true, imie: 'agent-claude-2' },
        odmowa: { ok: true }, odbierz: { ok: true },
      }[krok] || { ok: false, blad: 'nie ma takich drzwi' };
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(odp) });
    }
    return ['GET', 'HEAD'].includes(req.method()) ? r.continue() : r.fulfill({ status: 405, body: '' });
  });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {}
    const buf = (n) => new Uint8Array(n).map((_, i) => i + 1).buffer;
    window.PublicKeyCredential = window.PublicKeyCredential || function () {};
    Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async (o) => { window.__podpis = { rpId: o.publicKey.rpId, uv: o.publicKey.userVerification }; return { rawId: buf(4), response: { clientDataJSON: buf(5), authenticatorData: buf(6), signature: buf(7) } }; } } });
  });
  return { ctx, posty };
}

(async () => {
  const b = await chromium.launch();
  // 1. właściciel na biurku
  const { ctx, posty } = await kontekst(b, true, { viewport: { width: W, height: H } });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const znak = await p.evaluate(() => { const b = document.querySelector('.jk-wj-b'); return b ? { widac: !b.hidden && b.getBoundingClientRect().width > 0, ile: b.textContent.trim(), tytul: b.title } : null; });
  ok('znak w pasku: prośba czeka, liczba 1', !!znak && znak.widac && znak.ile === '1' && /Wejścia agentów/.test(znak.tytul), JSON.stringify(znak));
  await p.locator('.jk-wj-b').click(); await p.waitForTimeout(700);
  const okno = () => p.locator('section.win:not([hidden])').filter({ has: p.locator('.wj-w') }).first();
  ok('klik w znak otwiera okno „Wejścia agentów”', await okno().count() === 1 && /Wejścia agentów/.test(await okno().locator('.tn').first().textContent()));
  const lista = await okno().evaluate(w => ({ zywe: [...w.querySelectorAll('.wj-list li:not(.wj-off) .wj-kto b')].map(x => x.textContent), odebrane: w.querySelectorAll('.wj-odebrane li').length, czeka: (w.querySelector('.wj-czeka:not([hidden])') || {}).textContent || '' }));
  ok('kto ma klucz: dwa żywe, jeden odebrany schowany niżej, zdanie o czekającej prośbie', lista.zywe.join(',') === 'agent-opus-code,agent-claude' && lista.odebrane === 1 && /Czeka 1 prośba o wejście/.test(lista.czeka), JSON.stringify(lista));
  const fokus = await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('wj-kod'));
  ok('po otwarciu okna można od razu pisać kod (fokus w polu)', fokus);
  await okno().locator('details.wj-odebrane summary').click(); await p.waitForTimeout(200);
  await p.evaluate(() => document.dispatchEvent(new Event('jk:wlasciciel'))); await p.waitForTimeout(700);
  ok('odczyt bez zmian nie przerysowuje listy: rozwinięte „Odebrane klucze” zostają rozwinięte (rysa 2 Neona)', await okno().locator('details.wj-odebrane[open]').count() === 1);
  await okno().locator('.wj-kod').fill('abcd-1234'); await okno().locator('.wj-kod').press('Enter'); await p.waitForTimeout(500);
  const karta = await okno().locator('.wj-karta').evaluate(k => ({ widac: !k.hidden, tekst: k.textContent }));
  // dom podaje w dokad samą nazwę strony (#298), więc karta pokazuje „claude.ai”, a nie pełny adres powrotu
  ok('Enter z kodem pokazuje kartę prośby: program, kod, adres odbiorcy', karta.widac && /Claude/.test(karta.tekst) && /ABCD-1234/.test(karta.tekst) && /claude\.ai/.test(karta.tekst) && !/null/.test(karta.tekst), karta.tekst.slice(0, 160));
  ok('karta mówi słowami, co znaczy adres („zwykły adres konektora w Claude”) i że to nowy klucz obok agent-claude', /zwykły adres konektora w Claude/.test(karta.tekst) && /nowy klucz obok tego, który agent-claude już ma/.test(karta.tekst), karta.tekst.slice(0, 300));
  ok('szukanie poszło do drzwi znajdz z wpisanym kodem', posty.some(x => x.krok === 'znajdz' && x.cialo.kod === 'abcd-1234'));
  await okno().locator('.wj-karta .btn.hot').click(); await p.waitForTimeout(700);
  const zg = posty.find(x => x.krok === 'zgoda'), podpis = await p.evaluate(() => window.__podpis);
  ok('Wpuść: wyzwanie dla tej prośby, podpis z odciskiem (userVerification required) i zgoda z podpisem', posty.some(x => x.krok === 'wyzwanie' && x.cialo.prosba === 'p-1' && x.cialo.kod === 'ABCD-1234')
    && !!zg && zg.cialo.wyzwanie === 'AQIDBA' && !!zg.cialo.podpis && !!zg.cialo.poswiadczenie && podpis && podpis.uv === 'required' && podpis.rpId === '127.0.0.1', JSON.stringify({ zg: zg && Object.keys(zg.cialo), podpis }));
  const po = await okno().evaluate(w => ({ msg: w.querySelector('.wj-msg').textContent, karta: w.querySelector('.wj-karta').hidden, pole: w.querySelector('.wj-kod').value }));
  ok('po zgodzie: zdanie „Wpuszczony jako …”, karta znika, pole puste', /Wpuszczony jako agent-claude-2/.test(po.msg) && po.karta && po.pole === '', JSON.stringify(po));
  // Odmów
  await okno().locator('.wj-kod').fill('ABCD-1234'); await okno().locator('.wj-szukaj .btn').click(); await p.waitForTimeout(500);
  await okno().locator('.wj-karta .btn').filter({ hasText: 'Odmów' }).click(); await p.waitForTimeout(500);
  ok('Odmów woła drzwi odmowy z tą prośbą i kodem', posty.some(x => x.krok === 'odmowa' && x.cialo.prosba === 'p-1' && x.cialo.kod === 'ABCD-1234'));
  // jego 17 XII: kto może budzić „@wake” — przełącznik Fable (55f-wolanie.js) w wierszu każdego agenta z kluczem
  const prawa = await okno().evaluate(w => [...w.querySelectorAll('.wj-list li:not(.wj-off)')].map(li => { const b = li.querySelector('.wl-prawo'); return b ? b.getAttribute('role') + ':' + b.hasAttribute('aria-checked') : null; }));
  ok('przy każdym agencie z kluczem przełącznik „Może budzić innych”', prawa.length === 2 && prawa.every(x => x === 'switch:true'), JSON.stringify(prawa));
  // Odbierz: pierwszy klik pyta, dopiero drugi odbiera
  const ileOdb = () => posty.filter(x => x.krok === 'odbierz').length;
  const guzik = okno().locator('.wj-list li').filter({ hasText: 'agent-claude' }).locator('.btn.danger');
  await guzik.click(); await p.waitForTimeout(300);
  const napis = await okno().locator('.wj-list li').filter({ hasText: 'agent-claude' }).locator('.btn.danger').textContent();
  ok('Odbierz klucz: pierwszy klik tylko pyta („Na pewno?”), nic nie idzie do domu', ileOdb() === 0 && /Na pewno/.test(napis), napis);
  await p.waitForTimeout(5400);
  const zgaslo = await okno().locator('.wj-list li').filter({ hasText: 'agent-claude' }).locator('.btn.danger').textContent();
  ok('„Na pewno?” gaśnie samo po 5 s, nic nie odebrane', /^Odbierz klucz$/.test(zgaslo.trim()) && ileOdb() === 0, zgaslo);
  await okno().locator('.wj-list li').filter({ hasText: 'agent-claude' }).locator('.btn.danger').click(); await p.waitForTimeout(300);
  await okno().locator('.wj-list li').filter({ hasText: 'agent-claude' }).locator('.btn.danger').click(); await p.waitForTimeout(500);
  ok('drugi klik odbiera klucz tej rodziny', ileOdb() === 1 && posty.find(x => x.krok === 'odbierz').cialo.rodzina === 'r-claude');
  // adres #wejscia otwiera okno
  const p2 = await ctx.newPage(); await p2.goto(BAZA + '/jaskinia/#wejscia', { waitUntil: 'networkidle' }); await p2.waitForTimeout(1500);
  ok('adres #wejscia otwiera okno', await p2.locator('section.win:not([hidden]) .wj-w').count() >= 1);
  // w menu rodzajów okna
  await p2.locator('section.win:not([hidden]) .tn').first().click(); await p2.waitForTimeout(500);
  const wMenu = await p2.evaluate(() => [...document.querySelectorAll('.jk-menu .mi')].map(x => x.textContent.trim()).filter(x => /Wejścia agentów/.test(x)));
  await p2.keyboard.press('Escape');
  ok('rodzaj okna „Wejścia agentów” w menu okna (Co ma tu być)', wMenu.length >= 1, JSON.stringify(wMenu));
  // menu pod logo: tam, gdzie szuka się rzeczy całej Jaskini (Ustawienia, Kosz)
  await p2.locator('.jk-brand').click(); await p2.waitForTimeout(400);
  const wLogo = p2.locator('.jk-menu .mi').filter({ hasText: 'Wejścia agentów' });
  const jestLogo = await wLogo.count();
  if (jestLogo) { await wLogo.first().click(); await p2.waitForTimeout(600); }
  ok('menu pod logo ma „Wejścia agentów…” i otwiera okno', jestLogo === 1 && await p2.locator('section.win:not([hidden]) .wj-w').count() >= 1, String(jestLogo));
  if (OUT) await p.screenshot({ path: OUT + '/wejscia-biurko.png' });
  ok('bez błędów strony u właściciela', bledy.length === 0, bledy.join(' | ').slice(0, 200));
  await ctx.close();
  // 2. gość
  const g = await kontekst(b, false, { viewport: { width: W, height: H } });
  const pg = await g.ctx.newPage(); const bg = []; pg.on('pageerror', e => bg.push(e.message));
  await pg.goto(BAZA + '/jaskinia/#wejscia', { waitUntil: 'networkidle' }); await pg.waitForTimeout(1500);
  const gosc = await pg.evaluate(() => { const w = document.querySelector('section.win:not([hidden]) .wj-w'); const b = document.querySelector('.jk-wj-b'); return { znak: b && !b.hidden, wejdz: !!(w && w.querySelector('.wj-wejdz:not([hidden]) .btn')), lista: w ? w.querySelectorAll('.wj-list li').length : -1 }; });
  ok('gość: bez znaku w pasku, okno daje tylko „Wejdź jako właściciel”, żadnej listy kluczy', gosc.znak === false && gosc.wejdz && gosc.lista === 0, JSON.stringify(gosc));
  ok('bez błędów strony u gościa', bg.length === 0, bg.join(' | ').slice(0, 200));
  await g.ctx.close();
  // 3. telefon
  const t = await kontekst(b, true, { ...devices['iPhone 13'] });
  const pt = await t.ctx.newPage();
  await pt.goto(BAZA + '/jaskinia/#wejscia', { waitUntil: 'networkidle' }); await pt.waitForTimeout(1800);
  const tel = await pt.evaluate(() => { const w = document.querySelector('section.win:not(.off):not([hidden]) .wj-w'); if (!w) return null; const r = w.getBoundingClientRect(); const pole = w.querySelector('.wj-kod').getBoundingClientRect(); const guziki = [...w.querySelectorAll('.btn')].map(b => Math.round(b.getBoundingClientRect().height)).filter(x => x > 0); return { szer: Math.round(r.width), wBok: w.scrollWidth - w.clientWidth, poleWidac: pole.width > 120 && pole.right <= innerWidth + 1, okno: innerWidth, najnizszy: Math.min(...guziki) }; });
  ok('telefon: okno na ekranie, pole kodu całe, nic nie wystaje w bok, guziki co najmniej 40 px', !!tel && tel.wBok <= 1 && tel.poleWidac && tel.najnizszy >= 40, JSON.stringify(tel));
  if (OUT) await pt.screenshot({ path: OUT + '/wejscia-telefon.png' });
  await t.ctx.close();
  await b.close();
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  if (wyn.some(x => !x)) process.exitCode = 1;
})();
