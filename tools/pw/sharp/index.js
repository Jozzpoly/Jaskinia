'use strict';
// Próby biorą z sharpa jedno: zrzut zapisany pod nazwą .jpg. Tu zostaje taki, jaki dała przeglądarka (tools/pw/playwright, bez instalowania).
const fs = require('fs'), path = require('path');
module.exports = (buf) => { const o = { jpeg: () => o, png: () => o, async toFile(p) { fs.mkdirSync(path.dirname(path.resolve(p)), { recursive: true }); fs.writeFileSync(p, buf); return { size: buf.length }; }, toBuffer: async () => buf }; for (const n of ['raw', 'extract', 'resize', 'stats', 'metadata']) o[n] = () => { throw new Error('tools/pw/sharp: nie umiem .' + n + '()'); }; return o; };
