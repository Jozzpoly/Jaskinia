// Sto dwadzieścia losowych dni na dwóch i trzech urządzeniach (losowe.mjs). Czerwone? `node proby/zycie-urzadzen/losowe.mjs skroc <ziarno> <urządzeń> <ruchów>` pokaże najkrótszy ciąg ruchów.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ruchy, zycie } from './losowe.mjs';

const zyj = async (od, ile, urzadzen, n) => { const zle = []; for (let z = od; z < od + ile; z++) { const w = await zycie(z, ruchy(z, n, urzadzen), urzadzen); if (w.zle.length) zle.push([z, ...w.zle.slice(0, 3)]); } return zle; };
test('LO1. dwa urządzenia, 90 dni po 30 ruchów: oba widzą to samo, a wszystko, czego nikt nie usunął, gdzieś stoi, każde okno raz', async () => { assert.deepEqual(await zyj(1, 90, 2, 30), []); });
test('LO2. trzy urządzenia, 30 dni po 45 ruchów', async () => { assert.deepEqual(await zyj(1000, 30, 3, 45), []); });
