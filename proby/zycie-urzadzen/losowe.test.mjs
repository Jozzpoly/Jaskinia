// Sto dwadzieścia losowych dni na dwóch i trzech urządzeniach (losowe.mjs). Czerwone? `node proby/zycie-urzadzen/losowe.mjs skroc <ziarno> <urządzeń> <ruchów>` pokaże najkrótszy ciąg ruchów.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ruchy, zycie } from './losowe.mjs';

const zyj = async (od, ile, urzadzen, n, zdejmuj = false) => { const zle = []; for (let z = od; z < od + ile; z++) { const w = await zycie(z, ruchy(z, n, urzadzen, zdejmuj), urzadzen); if (w.zle.length) zle.push([z, ...w.zle.slice(0, 3)]); } return zle; };
test('LO1. dwa urządzenia, 90 dni po 30 ruchów: oba widzą to samo, a wszystko, czego nikt nie usunął, gdzieś stoi, każde okno raz', async () => { assert.deepEqual(await zyj(1, 90, 2, 30), []); });
test('LO2. trzy urządzenia, 30 dni po 45 ruchów', async () => { assert.deepEqual(await zyj(1000, 30, 3, 45), []); });
// znalazł Grok Bot 25 XII, po moim „0 z 1100”: karteczka sprzed zamknięcia pulpitu, okno oddane przez Ctrl+Z, gdy drugie urządzenie zamknęło je w tym samym czasie, i pulpit, który leżał w koszu w dwóch kopiach
test('LO3. cztery dni, w których coś ginęło', async () => { assert.deepEqual([...await zyj(580, 1, 2, 30), ...await zyj(1028, 1, 3, 60), ...await zyj(1048, 1, 3, 60), ...await zyj(5242, 1, 3, 60)], []); });
test('LO4. to samo, gdy rzeczy z pulpitu też się zdejmuje i oddaje przez Ctrl+Z', async () => { assert.deepEqual(await zyj(1, 60, 2, 40, true), []); });
