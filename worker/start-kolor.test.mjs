// Sprawdziany koloru życia na Starcie (public/start/kolor-zycia.mjs), 2 XII 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barwyZycia, kontrast, odleglosc } from '../public/start/kolor-zycia.mjs';

const JASNA = { plyta: '#fbf9f4', zywe: '#2f8a4a', dawne: '#bcd2e6', tekst: '#24211c', tlo: '#f4f1ea' };
const CIEMNA = { plyta: '#1e1b14', zywe: '#58c47a', dawne: '#24507a', tekst: '#ece6da', tlo: '#15130e' };
const STOPNIE = [1, 0.75, 0.5, 0.25, 0];

test('KZ1. tusz ma co najmniej 4,5:1 na każdej płycie, w jasnym i ciemnym, także pośrodku rampy', () => {
  for (const k of [JASNA, CIEMNA]) for (let z = 0; z <= 1.0001; z += 0.05) {
    const b = barwyZycia(z, k);
    assert.ok(kontrast(b.plyta, b.tusz) >= 4.5, `z=${z.toFixed(2)} ${b.plyta}/${b.tusz}: ${kontrast(b.plyta, b.tusz).toFixed(2)}`);
    assert.ok(kontrast(b.plyta, b.cichy) >= 3, `cichy z=${z.toFixed(2)}: ${kontrast(b.plyta, b.cichy).toFixed(2)}`);
  }
});

test('KZ2. rozpiętość jak na starej mapie: najświeższy i najstarszy różnią się o ponad 150 (do 2 XII: 39), sąsiednie stopnie legendy wyraźnie', () => {
  for (const k of [JASNA, CIEMNA]) {
    const b = STOPNIE.map((z) => barwyZycia(z, k).pas);
    assert.ok(odleglosc(b[0], b[4]) > 150, `${b[0]}–${b[4]}: ${odleglosc(b[0], b[4])}`);
    for (let i = 0; i < 4; i++) assert.ok(odleglosc(b[i], b[i + 1]) >= 35, `${b[i]}–${b[i + 1]}: ${odleglosc(b[i], b[i + 1])}`);
  }
});

test('KZ3. bez daty: płyta i tusz motywu, bez rampy', () => {
  assert.deepEqual(barwyZycia(null, JASNA), { plyta: JASNA.plyta, pas: JASNA.dawne, tusz: JASNA.tekst, cichy: null });
});
