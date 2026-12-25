// Biblioteki, które narzędzie bierze z domu słowem import (24 XII 2026, Opus Code). Składa public/klocki/ z paczek npm:
//   mkdir <osobny folder> && cd <osobny folder> && npm install --ignore-scripts three@0.180.0 box3d.js@0.0.2 esbuild
//   node tools/klocki-zbuduj.mjs <osobny folder>
// Numer wersji stoi w nazwie pliku, a plik raz wydany się nie zmienia: narzędzie napisane dziś ma działać za rok. Nowa wersja biblioteki
// dochodzi obok; o tym, którą daje samo „three”, mówi worker/biblioteki.mjs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { DODATKI_THREE } from '../worker/biblioteki.mjs';

const skad = resolve(process.argv[2] || '.'), dokad = resolve(import.meta.dirname, '../public/klocki'), paczka = (n) => JSON.parse(readFileSync(join(skad, 'node_modules', n, 'package.json'), 'utf8'));
const { build } = createRequire(join(skad, 'x.js'))('esbuild');
const three = paczka('three').version, box3d = paczka('box3d.js').version; mkdirSync(dokad, { recursive: true });
const wspolne = { bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none', absWorkingDir: skad, write: true, logLevel: 'warning' };

await build({ ...wspolne, stdin: { contents: "export * from 'three';", resolveDir: skad }, outfile: join(dokad, `three-${three}.mjs`), banner: { js: `/*! three.js ${three}, MIT, https://github.com/mrdoob/three.js */` } });

// dodatki w jednym pliku: mapa importu kieruje tu każdą znaną ścieżkę „three/addons/…”, więc przykłady z dokumentacji three.js działają bez zmian
const tresc = DODATKI_THREE.map((s) => (s === 'libs/stats.module.js' ? `import Stats from 'three/addons/${s}'; export { Stats, Stats as default };` : `export * from 'three/addons/${s}';`)).join('\n');
const tylkoThree = { name: 'tylko-three', setup: (b) => b.onResolve({ filter: /^three$/ }, () => ({ path: 'three', external: true })) }; // samo „three” zostaje z mapy importu, dodatki wchodzą do pliku
await build({ ...wspolne, stdin: { contents: tresc, resolveDir: skad }, plugins: [tylkoThree], outfile: join(dokad, `three-dodatki-${three}.mjs`), banner: { js: `/*! three.js ${three}, examples/jsm, MIT, https://github.com/mrdoob/three.js */` } });

// Box3D z wpisanym w plik WebAssembly: okno narzędzia nie ma sieci, więc osobnego .wasm by nie wzięło
const b = readFileSync(join(skad, 'node_modules/box3d.js/dist/box3d.inline.mjs'), 'utf8');
writeFileSync(join(dokad, `box3d-${box3d}.mjs`), `/*! box3d.js ${box3d}, MIT, https://github.com/isaac-mason/box3d.js; Box3D, MIT, Erin Catto, https://github.com/erincatto/box3d */\n` + b);

// Ten sam Box3D na kilku rdzeniach. Zmieniamy dwie rzeczy, bo okno narzędzia nie ma własnego adresu: robotnik wstaje z krótkiego blob:, który bierze bibliotekę z domu i trzyma to, co przyszło wcześniej (robotnik-moduł z blob: w oknie bez adresu nie wstaje wcale), a robotników jest 8 (w paczce zawsze 32; Box3D({ watkow: 12 }) daje więcej). Świat z większym workerCount niż robotników zawiesiłby okno: główny wątek czeka na robotnika, który bez niego nie wstanie.
// Gdzie przeglądarka nie daje rdzeni (Firefox, Safari), ta sama nazwa oddaje zwykły Box3D, więc gra nie musi tego sprawdzać
const mt = readFileSync(join(skad, 'node_modules/box3d.js/dist/box3d.mt.inline.mjs'), 'utf8'), zamien = (t, a, b) => { if (t.split(a).length !== 2) throw new Error('paczka box3d.js wygląda inaczej niż 0.0.2, nie ma w niej: ' + a.slice(0, 60)); return t.replace(a, () => b); };
writeFileSync(join(dokad, `box3d-mt-${box3d}.mjs`), `/*! box3d.js ${box3d} (wiele wątków), MIT, https://github.com/isaac-mason/box3d.js; Box3D, MIT, Erin Catto, https://github.com/erincatto/box3d */\n`
  + zamien(zamien(zamien(mt, 'export default Box3D;', `export default async(m)=>(globalThis.document||globalThis.WorkerGlobalScope)&&!globalThis.crossOriginIsolated?(await import(new URL("box3d-${box3d}.mjs",import.meta.url).href)).default(m):Box3D(m);`), 'worker=new Worker(new URL("box3d.mt.inline.mjs",import.meta.url),{type:"module",workerData:"em-pthread",name:"em-pthread"}', 'worker=globalThis.document||globalThis.WorkerGlobalScope?new Worker(URL.createObjectURL(new Blob(["const q=[],m=e=>q.push(e);self.onmessage=m;import("+JSON.stringify(import.meta.url)+").then(async()=>{for(let i=0;self.onmessage===m;i++){if(i>400)throw new Error(`em-pthread`);await new Promise(r=>setTimeout(r,i>50?20:0))}for(const e of q)self.onmessage(e)}).catch(e=>{setTimeout(()=>{throw e})})"],{type:"text/javascript"})),{name:"em-pthread"}):new Worker(new URL(import.meta.url),{type:"module",workerData:"em-pthread",name:"em-pthread"}'), 'var pthreadPoolSize=32;', 'var pthreadPoolSize=Math.max(1,Math.min(32,Module["watkow"]||8));'));

const lic = (p) => readFileSync(join(skad, 'node_modules', p), 'utf8').trim();
writeFileSync(join(dokad, 'LICENCJE.txt'), `Biblioteki, które Jaskinia podaje oknom narzędzi.\n\n===== three.js ${three} (three-${three}.mjs, three-dodatki-${three}.mjs) =====\n\n${lic('three/LICENSE')}\n\n===== box3d.js ${box3d} (box3d-${box3d}.mjs, box3d-mt-${box3d}.mjs) =====\n\n${lic('box3d.js/LICENSE')}\n`);
console.log('klocki:', three, box3d);
