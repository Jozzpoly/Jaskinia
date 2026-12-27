// Najmniejszy prawdziwy .aseprite (klatki w jednej barwie, każda ze swoim czasem) i .psd, zrobione kodem: do prób, które udają zapis z Aseprite i Photoshopa. Pełny format sprawdza worker/obrazy-zrodla.test.mjs
const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n & 0xffff); return b; }, u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; }, be16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16BE(n); return b; }, be32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
const kawalek = (typ, ...l) => { const d = Buffer.concat(l); return Buffer.concat([u32(d.length + 6), u16(typ), d]); };
module.exports = {
  aseprite(w, h, klatki) { // [{ rgb, ms }]
    const warstwa = kawalek(0x2004, u16(1), u16(0), u16(0), u16(0), u16(0), u16(0), Buffer.from([255, 0, 0, 0]), u16(4), Buffer.from('rys1'));
    const ramki = klatki.map(({ rgb, ms }, i) => { const px = Buffer.alloc(w * h * 4); for (let n = 0; n < w * h; n++) px.set([...rgb, 255], n * 4); const cel = kawalek(0x2005, u16(0), u16(0), u16(0), Buffer.from([255]), u16(0), u16(0), Buffer.alloc(5), u16(w), u16(h), px), l = i ? [cel] : [warstwa, cel], d = Buffer.concat(l); return Buffer.concat([u32(d.length + 16), u16(0xf1fa), u16(l.length), u16(ms), u16(0), u32(l.length), d]); });
    const cialo = Buffer.concat(ramki), g = Buffer.alloc(128); g.writeUInt32LE(128 + cialo.length, 0); g.writeUInt16LE(0xa5e0, 4); g.writeUInt16LE(klatki.length, 6); g.writeUInt16LE(w, 8); g.writeUInt16LE(h, 10); g.writeUInt16LE(32, 12); g.writeUInt32LE(1, 14); g.writeUInt16LE(100, 18); g[34] = 1; g[35] = 1; return Buffer.concat([g, cialo]);
  },
  psd(w, h, rgb) { return Buffer.concat([Buffer.from('8BPS'), be16(1), Buffer.alloc(6), be16(3), be32(h), be32(w), be16(8), be16(3), be32(0), be32(0), be32(0), be16(0), ...rgb.map((v) => Buffer.alloc(w * h, v))]); },
};
