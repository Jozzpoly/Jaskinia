import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODULE_PATHS = [
  'public/narzedzia/gif-maker/vendor/gifenc/constants.js',
  'public/narzedzia/gif-maker/vendor/gifenc/stream.js',
  'public/narzedzia/gif-maker/vendor/gifenc/rgb-packing.js',
  'public/narzedzia/gif-maker/vendor/gifenc/color.js',
  'public/narzedzia/gif-maker/vendor/gifenc/lzwEncode.js',
  'public/narzedzia/gif-maker/vendor/gifenc/palettize.js',
  'public/narzedzia/gif-maker/vendor/gifenc/pnnquant2.js',
  'public/narzedzia/gif-maker/vendor/gifenc/index.js',
  'public/narzedzia/gif-maker/gif-engine.mjs',
  'public/narzedzia/gif-maker/sequence-names.mjs',
  'public/narzedzia/gif-maker/playback.mjs',
  'public/narzedzia/gif-maker/rachunki.mjs',
  'public/narzedzia/gif-maker/pamiec.mjs',
  'public/narzedzia/gif-maker/sekwencja.mjs',
  'public/narzedzia/gif-maker/app.mjs',
];
const IDS = {
  'public/narzedzia/gif-maker/vendor/gifenc/constants.js':'constants',
  'public/narzedzia/gif-maker/vendor/gifenc/stream.js':'stream',
  'public/narzedzia/gif-maker/vendor/gifenc/rgb-packing.js':'rgb-packing',
  'public/narzedzia/gif-maker/vendor/gifenc/color.js':'color',
  'public/narzedzia/gif-maker/vendor/gifenc/lzwEncode.js':'lzw-encode',
  'public/narzedzia/gif-maker/vendor/gifenc/palettize.js':'palettize',
  'public/narzedzia/gif-maker/vendor/gifenc/pnnquant2.js':'quantize',
  'public/narzedzia/gif-maker/vendor/gifenc/index.js':'gifenc',
  'public/narzedzia/gif-maker/gif-engine.mjs':'gif-engine',
  'public/narzedzia/gif-maker/sequence-names.mjs':'sequence-names',
  'public/narzedzia/gif-maker/playback.mjs':'playback',
  'public/narzedzia/gif-maker/rachunki.mjs':'rachunki',
  'public/narzedzia/gif-maker/pamiec.mjs':'pamiec',
  'public/narzedzia/gif-maker/sekwencja.mjs':'sekwencja',
  'public/narzedzia/gif-maker/app.mjs':'app',
};
function one(source, before, after, label) {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error('Missing or repeated source marker: ' + label);
  return source.slice(0, first) + after + source.slice(first + before.length);
}

function bundleModule(file, originalSource) {
  const moduleId = IDS[file];
  if (!moduleId) throw new Error('Missing module ID: ' + file);
  let source = originalSource;
  const exported = [];
  let hasDefaultExport = false;
  source = source.replace(/^[ \t]*import\s+([\s\S]*?)\s+from\s+(["'])([^"']+)\2\s*;[ \t]*$/gm, (_statement, clause, _quote, specifier) => {
    const clean = specifier.split('?')[0];
    if (!clean.startsWith('.')) throw new Error('External import is forbidden: ' + specifier);
    const parts = file.split('/'); parts.pop();
    for (const part of clean.split('/')) { if (!part || part === '.') continue; if (part === '..') parts.pop(); else parts.push(part); }
    const dependencyId = IDS[parts.join('/')];
    if (!dependencyId) throw new Error('Unknown bundled dependency: ' + file + ' -> ' + specifier);
    const named = (text) => {
      const entries = text.split(',').map(x => x.trim()).filter(Boolean).map(part => {
        const match = part.match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/);
        if (!match) throw new Error('Unsupported named import: ' + part);
        return match[2] ? match[1] + ': ' + match[2] : match[1];
      });
      if (!entries.length) throw new Error('Empty named import in ' + file);
      return 'const { ' + entries.join(', ') + ' } = __mods[' + JSON.stringify(dependencyId) + '];';
    };
    const binding = clause.trim();
    const both = binding.match(/^([A-Za-z_$][\w$]*)\s*,\s*\{([\s\S]*)\}$/);
    if (both) return 'const ' + both[1] + ' = __mods[' + JSON.stringify(dependencyId) + '].default;\n' + named(both[2]);
    if (/^\{[\s\S]*\}$/.test(binding)) return named(binding.slice(1, -1));
    if (/^[A-Za-z_$][\w$]*$/.test(binding)) return 'const ' + binding + ' = __mods[' + JSON.stringify(dependencyId) + '].default;';
    throw new Error('Unsupported import declaration in ' + file + ': ' + binding);
  });
  source = source.replace(/^[ \t]*export\s+default\s+async\s+function\s+([A-Za-z_$][\w$]*)\s*\(/gm, (_m, n) => { if (hasDefaultExport) throw new Error('Repeated default export'); hasDefaultExport = true; exported.push('__e.default = ' + n + ';'); return 'async function ' + n + '('; });
  source = source.replace(/^[ \t]*export\s+default\s+function\s+([A-Za-z_$][\w$]*)\s*\(/gm, (_m, n) => { if (hasDefaultExport) throw new Error('Repeated default export'); hasDefaultExport = true; exported.push('__e.default = ' + n + ';'); return 'function ' + n + '('; });
  source = source.replace(/^[ \t]*export\s+default\s*\{/gm, () => { if (hasDefaultExport) throw new Error('Repeated default export'); hasDefaultExport = true; exported.push('__e.default = __default;'); return 'const __default = {'; });
  source = source.replace(/^[ \t]*export\s+default\s+([^;\n]+);[ \t]*$/gm, (_m, expr) => { if (hasDefaultExport) throw new Error('Repeated default export'); hasDefaultExport = true; exported.push('__e.default = ' + expr.trim() + ';'); return ''; });
  source = source.replace(/^[ \t]*export\s+(async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm, (_m, a = '', n) => { exported.push('__e[' + JSON.stringify(n) + '] = ' + n + ';'); return (a || '') + 'function ' + n + '('; });
  source = source.replace(/^[ \t]*export\s+(const|let|var|class)\s+([A-Za-z_$][\w$]*)\b/gm, (_m, kind, n) => { exported.push('__e[' + JSON.stringify(n) + '] = ' + n + ';'); return kind + ' ' + n; });
  source = source.replace(/^[ \t]*export\s*\{([\s\S]*?)\};[ \t]*$/gm, (_m, list) => {
    for (const entry of list.split(',').map(x => x.trim()).filter(Boolean)) { const match = entry.match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/); if (!match) throw new Error('Unsupported export: ' + entry); exported.push('__e[' + JSON.stringify(match[2] || match[1]) + '] = ' + match[1] + ';'); }
    return '';
  });
  if (/^[ \t]*export\s/m.test(source) || /^[ \t]*import\s/m.test(source)) throw new Error('Untransformed ESM syntax remains in ' + file);
  return '{\nconst __e = Object.create(null);\n' + source.trimEnd() + '\n' + exported.join('\n') + '\n__mods[' + JSON.stringify(moduleId) + '] = __e;\n}';
}

function patchApp(source) {
  source = source.replace(/^import \{ hasPngFileSignature \} from '\.\/png-signature\.mjs[^']*';\s*\n/m, '');
  source = source.replace(/^import \{ createImportGuard \} from '\.\/import-guard\.mjs[^']*';\s*\n/m, '');
  const bridge = [
    'async function hasPngFileSignature(file) {',
    '  if (!file || typeof file.slice !== "function") return false;',
    '  try { const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer()); const sig = [137,80,78,71,13,10,26,10]; return bytes.length === 8 && sig.every((value,index) => bytes[index] === value); }',
    '  catch { return false; }',
    '}',
    'function createImportGuard() { let generation=0; return Object.freeze({begin(){generation+=1;return generation;},isCurrent(token){return Number.isSafeInteger(token)&&token===generation;}}); }',
    'const GUEST_MODE = window.parent !== window;',
    'const GUEST_HOST_TEST = new URLSearchParams(location.search).has("hosttest");',
    'const hostCapabilities = new Set(); const hostRequests = new Map(); let nextHostRequestId = 0;',
    'window.addEventListener("message", (event) => {',
    '  if (event.source !== window.parent || !event.data || event.data.jaskinia !== 1) return;',
    '  const message=event.data;',
    '  if (message.type==="hi") { hostCapabilities.clear(); for (const capability of Array.isArray(message.umie)?message.umie:[]) if(typeof capability==="string") hostCapabilities.add(capability); return; }',
    '  if (message.type!=="result" || !hostRequests.has(message.id)) return;',
    '  const pending=hostRequests.get(message.id); hostRequests.delete(message.id); clearTimeout(pending.timer);',
    '  if(message.ok) pending.resolve(message.data||{}); else pending.reject(new Error(message.error||"Gospodarz odmówił przyjęcia pliku."));',
    '});',
    'if(GUEST_MODE) window.parent.postMessage({jaskinia:1,type:"hello",name:"GIF Maker F1",version:"1.0",wants:[]},"*");',
    '// Plik idzie na pasek od razu po zrobieniu: dwa kliknięcia (Zrób GIF, Pobierz), a pobranie zostaje jego gestem w pasku gospodarza.',
    'async function oddajNaPasek(blob, filename) {',
    '  const a=$("download-link"); a.disabled=true; a.textContent="Oddaję plik na pasek…";',
    '  try { await requestHostExport(blob, filename); a.classList.remove("primary"); a.classList.add("secondary"); a.textContent="Oddaj jeszcze raz"; $("export-status").textContent="Gotowe: "+filename+" ("+opisRozmiaru(blob.size)+"). Kliknij „Pobierz” na pasku pod oknem."; }',
    '  catch (error) { a.textContent="Oddaj na pasek jeszcze raz"; $("export-status").textContent=error instanceof Error?error.message:"Nie udało się oddać pliku."; }',
    '  finally { a.disabled=false; }',
    '}',
    'async function requestHostExport(blob,filename) {',
    '  if(!GUEST_MODE) throw new Error("Eksport do paska Jaskini jest dostępny tylko w oknie gościa.");',
    '  if(!(blob instanceof Blob)||blob.size<7||blob.size>64*1024*1024) throw new Error("Plik GIF jest pusty albo przekracza limit 64 MiB.");',
    '  const head=new TextDecoder().decode(new Uint8Array(await blob.slice(0,6).arrayBuffer())); const tail=new Uint8Array(await blob.slice(blob.size-1).arrayBuffer())[0];',
    '  if(blob.type!=="image/gif"||head!=="GIF89a"||tail!==0x3b) throw new Error("Wynik nie przechodzi kontroli sygnatury GIF89a.");',
    '  const deadline=Date.now()+8000; while(!hostCapabilities.has("export_file")&&Date.now()<deadline) await new Promise(resolve=>setTimeout(resolve,50));',
    '  if(!hostCapabilities.has("export_file")) throw new Error("Ta wersja Jaskini nie udostępnia jeszcze eksportu plików.");',
    '  const id=++nextHostRequestId;',
    '  return new Promise((resolve,reject)=>{ const timer=setTimeout(()=>{hostRequests.delete(id);reject(new Error("Gospodarz nie odpowiedział na przekazanie pliku."));},15000); hostRequests.set(id,{resolve,reject,timer});',
    '    try { window.parent.postMessage({jaskinia:1,type:"export_file",id,nazwa:filename,blob},"*"); } catch(error) { clearTimeout(timer);hostRequests.delete(id);reject(error); }',
    '  });',
    '}',
  ].join('\n');
  source = one(source, 'const importGuard = createImportGuard();', 'const importGuard = createImportGuard();\n' + bridge, 'import guard');

  const a = source.indexOf('function showResult(blob, filename, frameCount, fps) {');
  const b = source.indexOf('\nfunction finishExport(jobId)', a);
  if (a < 0 || b < 0) throw new Error('showResult region not found');
  const show = [
    'function showResult(blob, filename, frameCount, fps) {',
    '  clearResult(); state.resultBlob=blob; state.resultUrl=URL.createObjectURL(blob);',
    "  $('result-image').src=state.resultUrl; $('result-name').textContent=filename;",
    '  const size=blob.size<1024*1024?(blob.size/1024).toFixed(1)+" KB":(blob.size/(1024*1024)).toFixed(2)+" MB";',
    "  $('result-info').textContent=frameCount+' klatek · '+fps+' FPS · '+size;",
    "  $('download-link').textContent=GUEST_MODE?'Przekaż plik do paska Jaskini':'Pobierz GIF'; $('download-link').disabled=false; $('result').hidden=false;",
    '}',
    '',
  ].join('\n');
  source = source.slice(0,a) + show + source.slice(b);

  const x = source.indexOf('async function exportGif() {');
  const y = source.indexOf('\nfunction cancelExport()',x);
  if (x < 0 || y < 0) throw new Error('exportGif region not found');
  const exportCode = [
    'async function exportGif() {',
    '  if(state.exporting||!moznaEksportowac()) return;',
    '  anulujSzacunek(); stopPlayback(); clearResult(); const settings=getExportSettings(); const orderedFrames=buildExportSequence(klatkiWlaczone(),settings.mode);',
    '  const files=orderedFrames.map(frame=>frame.file); const filename=sanitizedFilename(); const jobId=Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);',
    '  state.exporting=true; state.cancelRequested=false; state.jobId=jobId; ui.export.disabled=true; ui.candidate.disabled=true; ui.cancel.hidden=false;',
    "  $('progress-wrap').hidden=false; $('progress-bar').value=0; $('progress-percent').textContent='0%'; $('progress-message').textContent='Przygotowuję eksport…';",
    "  $('export-status').textContent=GUEST_MODE?'Koduję lokalnie w oknie Jaskini; większe sekwencje mogą reagować wolniej.':'Nie zamykaj karty podczas eksportu.';",
    '  try { const blob=await runFallbackExport(files,settings,jobId); if(state.cancelRequested||state.jobId!==jobId)return;',
    "    if(!(blob instanceof Blob)||blob.size===0)throw new Error('Eksport nie zwrócił pliku GIF.');",
    '    showResult(blob,filename,files.length,settings.fps);',
    "    $('export-status').textContent=GUEST_MODE?'GIF gotowy lokalnie. Przekaż go do paska gospodarza, aby pobrać.':'GIF gotowy.';",
    "    $('progress-bar').value=100; $('progress-percent').textContent='100%'; $('progress-message').textContent='Zakończono.';",
    '    if(GUEST_MODE) void oddajNaPasek(blob,filename);',
    '  } catch(error) { if(state.jobId!==jobId)return; $("export-status").textContent=error?.name==="AbortError"||state.cancelRequested?"Eksport anulowany.":"Eksport nie powiódł się: "+(error instanceof Error?error.message:"nieznany błąd");',
    '  } finally { finishExport(jobId); }',
    '}',
    '',
  ].join('\n');
  source = source.slice(0,x) + exportCode + source.slice(y);

  const listener = [
    "ui.export.addEventListener('click', exportGif);",
    "ui.cancel.addEventListener('click', cancelExport);",
    "$('download-link').addEventListener('click', async (event) => {",
    "  if(!state.resultBlob||!state.resultUrl)return; const action=$('download-link');",
    "  if(!GUEST_MODE){const anchor=document.createElement('a');anchor.href=state.resultUrl;anchor.download=sanitizedFilename();anchor.click();return;}",
    "  event.preventDefault();if(action.disabled)return;await oddajNaPasek(state.resultBlob,sanitizedFilename());",
    "});",
  ].join('\n');
  source = one(source,
    "ui.export.addEventListener('click', exportGif);\nui.cancel.addEventListener('click', cancelExport);",
    listener,'download listener');
  source = one(source,
    "checks.downloadLink = $('download-link').href === state.resultUrl;",
    "checks.downloadLink = $('download-link').tagName === 'BUTTON';",
    'selftest download control');
  source = source.replace(
    "      }\n    }\n  }\n  document.documentElement.dataset.selftest",
    "      }\n      if(GUEST_MODE&&GUEST_HOST_TEST){try{await requestHostExport(state.resultBlob,sanitizedFilename());checks.hostExportAcknowledged=true;}catch{checks.hostExportAcknowledged=false;}}\n    }\n  }\n  document.documentElement.dataset.selftest"
  );
  return source;
}

// Narzędzie powstało na ciemnym tle i do 24 XII brało z motywu Jaskini tylko tło i płytę: w jasnym wyglądzie nagłówki i „Upuść tutaj pliki PNG” były prawie białe
// na białym, a u góry stała ciemna smuga (obca ręka, 24 XII). W oknie każda barwa ma więc źródło w motywie: tekst, pola, kreski i komunikaty są mieszane z jego ról.
const TX = 'var(--jk-tekst,#eee9df)', mix = (kolor, ile, tlo = 'var(--panel)') => `color-mix(in srgb,${kolor} ${ile}%,${tlo})`;
const SZACHOWNICA = `background-color:${mix(TX, 5)};background-image:` + [[45, '25%,transparent 25%', 1], [-45, '25%,transparent 25%', 1], [45, '75%', 0], [-45, '75%', 0]].map(([k, x, pierwszy]) => (pierwszy ? `linear-gradient(${k}deg,var(--kratka) ${x})` : `linear-gradient(${k}deg,transparent 75%,var(--kratka) ${x})`)).join(',');
const BARWY_DOMU = [
  `:root{color:${TX};background:var(--bg);--pole:${mix(TX, 7)};--rysa:${mix(TX, 24)};--kratka:${mix(TX, 13)};--danger:var(--jk-znak,#e18b76);--ok:var(--jk-zywe,#9dc58f)}`,
  'body{background:var(--bg)}', '.panel{background:var(--panel);box-shadow:none}',
  `.dropzone{border-color:var(--rysa);background:${mix('var(--accent)', 6, 'transparent')}}.dropzone:focus-visible,.dropzone.drag-over{background:${mix('var(--accent)', 14, 'transparent')}}`,
  `.drop-icon{background:${mix('var(--accent)', 18)};color:var(--accent)}`, '.button.primary{color:var(--jk-tlo,#211a12)}',
  `.button.secondary,.icon-button,.tiny-button{background:var(--pole);border-color:var(--rysa);color:${TX}}.button.secondary:hover:not(:disabled){background:${mix(TX, 14)}}`,
  `.button.danger{background:${mix('var(--danger)', 14)};border-color:${mix('var(--danger)', 45)};color:var(--danger)}`,
  `.sequence-panel select,.setting input:not([type=checkbox]):not([type=color]),.setting select,.color-setting{background:var(--bg);border-color:var(--rysa);color:${TX}}`,
  `.notice{color:${TX};background:${mix('var(--accent)', 10)}}.notice.warning{color:${TX};background:${mix('var(--danger)', 12)}}.notice.good{color:${TX};background:${mix('var(--ok)', 12)}}`,
  '.frame-list-heading,.preview-footnote,.technical-note,.stage-empty,footer{color:var(--muted)}.stage-empty span{border-color:var(--rysa)}',
  `.frame-row{border-bottom-color:var(--line)}.frame-row.current{background:${mix('var(--accent)', 10, 'transparent')}}.frame-position strong,.check-option{color:${TX}}`,
  `.stage,.result-preview{border-color:var(--rysa);${SZACHOWNICA}}`, `.format-chip{color:var(--accent);border-color:${mix('var(--accent)', 45)}}`, '.option-row{border-color:var(--line)}',
  'progress::-webkit-progress-bar{background:var(--pole)}', '.result{background:var(--pole);border-color:var(--rysa)}',
].join('\n') + '\n';

export function buildGuestHtml(root = ROOT) {
  // klon na Windows ma CRLF; znaczniki i wynik liczymy na LF, żeby budowa była ta sama na każdym komputerze
  const read = (file) => readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');
  let html = read('public/narzedzia/gif-maker/index.html');
  html = html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>\s*/,'\n');
  html = html.replace(/\s*<link rel="stylesheet" href="\.\/styles\.css\?v=[^"]+">\s*/,'\n');
  // w oknie Jaskini nazwę mówi pasek okna, więc własny nagłówek i nadtytuł tylko zabierały miejsce (ręka 15 XII: „Zrób GIF” 500 px pod krawędzią)
  html = html.replace(/\s*<header class="topbar">[\s\S]*?<\/header>\s*/, '\n');
  html = one(html,'<p class="eyebrow">LOKALNY PRZYRZĄD · PRÓBA F1</p>','','eyebrow');
  html = one(html,'<a id="download-link" class="button primary download-button" download="animacja.gif">Pobierz GIF</a>','<button id="download-link" class="button primary download-button" type="button" disabled>Pobierz GIF</button>','download control');
  html = one(html,'<footer><span>JASKINIA · FRAME MAKER · F1</span><span>Przetwarzanie lokalne · Bez CDN · Bez analityki</span></footer>','<footer><span>JASKINIA · F1 · GIF MAKER</span><span>Pliki lokalne · Eksport przez gospodarza</span></footer>','footer');
  html = one(html,'  <script type="module" src="./app.mjs?v=20261224-1"></script>','  <script type="module">\n__GUEST_BUNDLE__\n  </script>','script slot');
  const css = read('public/narzedzia/gif-maker/styles.css')
    + '\n:root{--bg:var(--jk-tlo,#151513);--panel:var(--jk-plyta,#201f1b);--panel2:var(--jk-plyta,#282720);--line:var(--jk-linia,#3a382f);--muted:var(--jk-ciche,#a19b8e);--accent:var(--jk-akcent,#d99a51);--accent2:var(--jk-reka,#f0bb78)}\n'
    + 'body{font-family:var(--jk-kroj,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif)}\n.download-button:disabled{opacity:.55;cursor:wait}\n.shell{padding-top:16px}.intro,footer{display:none}.panel[style*="fixed"]{background:var(--panel);padding:14px 16px}.frame-list{max-height:210px}\n'
    + BARWY_DOMU + '\n.import-panel,.preview-panel{background:none}\n';
  html = html.replace('</head>','<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src \'none\'; worker-src \'none\'; frame-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'">\n<style>\n'+css+'\n</style>\n</head>');

  const app = patchApp(read('public/narzedzia/gif-maker/app.mjs'));
  const modules = Object.fromEntries(MODULE_PATHS.map(file=>[file,file.endsWith('/app.mjs')?app:read(file)]));
  const bundle = '// Generated F1 guest bundle; gifenc is MIT-licensed. See vendor/gifenc/LICENSE.md in source tree.\nconst __mods=Object.create(null);\n'
    + MODULE_PATHS.map(file=>bundleModule(file,modules[file])).join('\n');
  if(/^\s*import\s/m.test(bundle))throw new Error('Guest bundle still contains ESM imports.');
  if(bundle.includes('new Worker('))throw new Error('Guest bundle attempts to create a Worker.');
  const result = html.replace('__GUEST_BUNDLE__',bundle);
  if(/<script[^>]+src=/i.test(result)||/<link[^>]+stylesheet/i.test(result))throw new Error('Guest HTML must be self-contained.');
  if(!result.includes('<script type="module">'))throw new Error('Guest bundle must run as an ES module because its browser selftest uses top-level await.');
  if(!result.includes("worker-src 'none'")||!/(?:type\s*:\s*["']export_file["'])/.test(result))throw new Error('Guest CSP or export bridge missing.');
  return result;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const destination=path.join(ROOT,'public/narzedzia/gif-maker/guest.html');
  writeFileSync(destination,buildGuestHtml(ROOT));
  process.stdout.write('Zapisano '+destination+'\n');
}
