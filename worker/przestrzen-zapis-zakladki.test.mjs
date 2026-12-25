// Zapis pulpitu zakładki (twarz/przestrzen/zapis-zakladki.mjs; 25 XII 2026, Opus czatu): ruch ręki jest krokiem historii zakładki, a cofnięty układ wraca na pulpit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zapisZakladki, zwiezly } from '../twarz/przestrzen/zapis-zakladki.mjs';
import { maTylko, widacProjekt } from '../twarz/przestrzen/polozone.mjs';
const kopia = (x) => JSON.parse(JSON.stringify(x)), pusty = () => ({ uklad: { v: 1, miejsca: {}, grupy: [], t: 0 }, regula: { v: 1, tylko: {}, tlo: { r: 'okno' } } });
const swiat = (pelny = false) => { const s = { d: pusty(), kroki: [] }; s.z = zapisZakladki({ wez: () => s.d, daj: (etykieta, d) => { if (pelny) return false; s.kroki.push(etykieta); s.d = d; return true; }, powiedz: (co) => s.kroki.push('mówi: ' + co) }); return s; };
const obrot = () => new Promise((ok) => setTimeout(ok, 0));

test('ZZ1. ruch ręki i krok po nim to jeden wpis w historii zakładki, z miejscem zaokrąglonym do dziesiątej', async () => {
  const s = swiat(); s.z.aktReki([{ rodzaj: 'miejsce/1', rzecz: 'd:a', x: 10.123456, y: 20.98765, szer: 120, wys: 90 }]); s.z.krok('ruch: a'); await obrot();
  assert.deepEqual(s.kroki, ['ruch: a']); const m = s.d.uklad.miejsca['d:a']; assert.ok(Math.abs(m.x - 10.1) < 1e-9 && Math.abs(m.y - 21) < 1e-9, JSON.stringify(m)); assert.equal(s.z.miejsca().get('d:a').zrodlo, 'reka');
});

test('ZZ2. zmiana bez kroku i tak trafia do układu, po cichu', async () => { const s = swiat(); s.z.regula({ ...s.d.regula, dodane: { 'd:b': { r: 'notatka', tekst: 'x' } } }); await obrot(); assert.deepEqual(s.kroki, [null]); assert.ok(s.d.regula.dodane['d:b']); });

test('ZZ3. cofnięty układ (dokument zmieniony poza ręką) wraca na pulpit i budzi słuchacza; ten sam dokument nie', () => {
  const s = swiat(); let ile = 0; s.z.naZmiane(() => ile++); assert.equal(s.z.wczytaj(), false); s.d = { ...pusty(), uklad: { v: 1, miejsca: { 'd:c': { x: 5, y: 6 } }, grupy: [], t: 0 } }; assert.equal(s.z.wczytaj(), true); assert.equal(ile, 1); assert.equal(s.z.miejsca().get('d:c').x, 5);
  s.d = null; assert.equal(s.z.wczytaj(), false); assert.equal(s.z.jest, false, 'pulpit w drodze z domu nie udaje pustego');
});

test('ZZ4. pełny pulpit mówi to, a na ekranie zostaje to, co naprawdę jest zapisane', () => { const s = swiat(true); s.z.aktReki([{ rodzaj: 'miejsce/1', rzecz: 'd:a', x: 1, y: 2 }]); s.z.krok('ruch'); assert.ok(s.kroki.includes('mówi: pelny')); assert.equal(s.z.miejsca().size, 0); });

test('ZZ5. zapis jest zwięzły: bez wartości domyślnych; pulpit pokazuje tylko projekty z listy, a Start bez listy wszystkie', () => {
  const d = zwiezly({ uklad: { miejsca: { a: { x: 1.23456, y: 2, z: 'reka', kto: 'x', kiedy: 5 } }, grupy: [], t: 0.12345 }, regula: { v: 1, miara: 'a28', grupuj: 'rodzina', z: 'miejsca', drzewa: { x: 1 }, tylko: { p1: 1 } } });
  assert.deepEqual(kopia(d), { uklad: { v: 1, miejsca: { a: { x: 1.2, y: 2 } }, grupy: [], t: 0.123 }, regula: { v: 1, tylko: { p1: 1 } } });
  assert.ok(maTylko(d.regula) && widacProjekt(d.regula, 'p1') && !widacProjekt(d.regula, 'p2')); assert.ok(!maTylko({}) && widacProjekt({}, 'p2') && !widacProjekt({ ukryte: { p2: 1 } }, 'p2'));
});
