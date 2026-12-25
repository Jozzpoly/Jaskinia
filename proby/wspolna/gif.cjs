// Mały GIF z ruchem, zrobiony kodem: gif(w, h, barwy [[r, g, b]…] do czterech, klatki [f(x, y) → numer barwy], ms albo [ms każdej]) → Buffer. LZW bez kompresji: słownik czyści się, zanim urośnie kod.
module.exports = function gif(w, h, barwy, klatki, ms) {
  const o = [...Buffer.from('GIF89a'), w & 255, w >> 8, h & 255, h >> 8, 0x91, 0, 0]; for (let i = 0; i < 4; i++) o.push(...(barwy[i] || [0, 0, 0])); o.push(0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0);
  for (const [nr, f] of klatki.entries()) {
    const cs = Math.round((Array.isArray(ms) ? ms[nr] : ms) / 10); o.push(0x21, 0xf9, 4, 0, cs & 255, cs >> 8, 0, 0, 0x2c, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0, 2); const b = []; let bity = 0, ile = 0; const kod = (k) => { bity |= k << ile; ile += 3; while (ile >= 8) { b.push(bity & 255); bity >>= 8; ile -= 8; } };
    for (let i = 0; i < w * h; i++) { if (i % 2 === 0) kod(4); kod(f(i % w, Math.floor(i / w))); } kod(5); if (ile) b.push(bity & 255); for (let i = 0; i < b.length; i += 255) { const c = b.slice(i, i + 255); o.push(c.length, ...c); } o.push(0);
  }
  o.push(0x3b); return Buffer.from(o);
};
