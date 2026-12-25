import test from 'node:test';
import assert from 'node:assert/strict';
import { gosc, notatki, ustawienia } from './zycie.mjs';

const przezyj = async (zycie, od, ile, o) => { const zle = []; for (let z = od; z < od + ile; z++) { const w = await zycie(z, o); if (w.zle.length) zle.push(`ziarno ${z}: ${w.zle.slice(0, 3).join('; ')}`); } assert.deepEqual(zle, []); };

test('ZU1. dwie karty na komputerze i telefon obok: żadna notatka nie ginie i nie wraca do starszego tekstu, a usunięta zostaje usunięta', () => przezyj(notatki, 1, 80));
test('ZU2. komputer, laptop i telefon: ostatni ruch ręki przy każdym ustawieniu stoi wszędzie, a w ciszy nikt nie pisze do domu', () => przezyj(ustawienia, 1, 40));
test('ZU3. to samo, gdy na urządzeniu bywają dwie karty', () => przezyj(ustawienia, 5000, 40, { dwie: true }));
test('ZU4. zegary urządzeń chodzą inaczej: wszystkie i tak kończą z tym samym', () => przezyj(ustawienia, 9000, 40, { skos: true, dwie: true }));
test('ZU5. cudza przeglądarka: ktoś ustawił ją po swojemu, a potem wszedł on, choćby karty gościa zostały otwarte; na jego urządzeniach stoi tylko to, co wybrał sam', () => przezyj(gosc, 1, 60));
