// Klik nie ginie, gdy w tej samej chwili coś przychodzi z domu (22 XII 2026). Przycisk wciśnięty, zanim stan z domu dojdzie,
// a puszczony po nim: przed poprawką przeglądarka widziała pod ręką inny guzik i nie było kliku. Bez Playwrighta (cdp.mjs):
//
//   node proby/reka/klik.mjs http://127.0.0.1:8931            dom u siebie (npm run dom -- --od-nowa)
//   node proby/reka/klik.mjs http://127.0.0.1:8931 kontrola   to samo długie wciśnięcie, gdy nic nie przychodzi
//
// Dom odpowiada tu z opóźnieniem 2,5 s (podstawiony fetch tylko dla odczytu stanu), żeby trafić w tę szczelinę za każdym razem.
import { otworz, pauza } from './cdp.mjs';
const [A, KONTROLA] = [process.argv[2], process.argv[3] === 'kontrola'];
const wyn = [], ok = (n, c, d) => { wyn.push(!!c); console.log((c ? 'TAK ' : 'NIE ') + n + ' — ' + JSON.stringify(d)); };
const X = await otworz({ szer: 1745, wys: 828, wolnoPisac: true });
const odStartu = (w) => X.js(`(() => { const l = __JASK.log, i = l.findLastIndex(x => /^start/.test(x.a || '')); return l.slice(i).some(x => ${w}.test(x.a || '')); })()`);
const doszedl = () => odStartu('/stan wczytany/');
const mysz = (type, p) => X.cdp('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
const GUZIKI = [['„Zagraj” u góry', '.jk-selplay', () => odStartu('/^zagraj/')], ['zakładka „Granie”', '.jk-tab + .jk-tab', () => X.js(`__JASK.store.cur === 'granie'`)],
  ['nazwa okna: menu się otwiera i zostaje', '.wtype', () => X.js(`!!document.querySelector('.jk-menu')`)], ['„Zagraj” na karcie projektu', 'section.win[data-type="karta"] .btn.hot', () => odStartu('/^zagraj/')]];
try {
  await X.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const f = window.fetch; window.fetch = (u, o) => /stan-jaskini/.test(String(u && u.url || u)) && !(o && o.method === 'POST') && sessionStorage.wolno === '1' ? new Promise(r => setTimeout(r, 2500)).then(() => f(u, o)) : f(u, o); })();` });
  await X.idz(A + '/__dom/wejdz'); await X.czekaj(`window.__JASK && __JASK.miejsceJa === true`, 40000); await pauza(3000);
  for (const [nazwa, sel, skutek] of GUZIKI) {
    await X.js(`sessionStorage.wolno = '1'; __JASK.setSpace('przeglad'); for (const [k, v] of Object.entries(__JASK.L.wins)) if (v.type === 'gra') __JASK.closeW(k); __JASK.persistNow(); 1`); await pauza(600);
    await X.idz(A + '/jaskinia/'); await pauza(400); await X.czekaj(`window.__JASK && document.querySelector(${JSON.stringify(sel)})`, 40000); await pauza(500);
    if (KONTROLA) { for (let i = 0; i < 60 && !(await doszedl()); i++) await pauza(100); await pauza(400); }
    const p = await X.gdzie(sel); await mysz('mouseMoved', p); await pauza(60);
    const przed = !(await doszedl()); await mysz('mousePressed', p);
    if (KONTROLA) await pauza(1500); else for (let i = 0; i < 45 && !(await doszedl()); i++) await pauza(100);
    await pauza(120); await mysz('mouseReleased', p); await pauza(700);
    ok(nazwa, await skutek(), { 'wciśnięte przed stanem z domu': przed });
    await X.klawisz('Escape');
  }
} catch (e) { ok('BŁĄD PRÓBY', false, e.message); } finally { await X.zamknij(); }
console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
process.exit(wyn.every(Boolean) ? 0 : 1);
