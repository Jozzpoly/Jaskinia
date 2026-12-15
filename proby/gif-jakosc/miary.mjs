// Miary jakości GIF-a względem klatek źródłowych. Działa tak samo w Node i w przeglądarce (tylko tablice RGBA).
// Kolejno podawane pary (źródło, wynik) tej samej wielkości; na końcu przejście ostatnia -> pierwsza, bo GIF chodzi w pętli.
export const PROG_BEZ_ZMIAN = 2; // największa różnica kanału między klatkami źródła, przy której uznajemy piksel za niezmieniony

export function createMeter(width, height) {
  const n = width * height;
  const bw = Math.floor(width / 4), bh = Math.floor(height / 4);
  const suma = { mae: 0, mae4: 0, szumGladkie: 0, maeGladkie: 0, gladkie: 0, bloki: 0, migot: 0, migotZrodla: 0, migotN: 0, migotNadmiar: 0, migotNadmiarN: 0, klatki: 0, przejscia: 0, pasma: 0, pasmaN: 0 };
  const hist = new Float64Array(256);
  let firstSrc = null, firstOut = null, prevSrc = null, prevOut = null, firstSmooth = null;

  function przejscie(aS, aO, bS, bO, smooth) {
    let m = 0, ms = 0, k = 0, nad = 0, nadN = 0;
    for (let y = 0; y < height; y++) {
      const by = y >> 2;
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4;
        const dr = bS[o] - aS[o], dg = bS[o + 1] - aS[o + 1], db = bS[o + 2] - aS[o + 2];
        const mx = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db));
        if (mx > 10) continue;
        const er = bO[o] - aO[o], eg = bO[o + 1] - aO[o + 1], eb = bO[o + 2] - aO[o + 2];
        if (mx <= PROG_BEZ_ZMIAN) {
          m += Math.abs(er) + Math.abs(eg) + Math.abs(eb);
          ms += Math.abs(dr) + Math.abs(dg) + Math.abs(db);
          k += 3;
        }
        if (by < bh && (x >> 2) < bw && smooth[by * bw + (x >> 2)]) {
          nad += Math.abs(er - dr) + Math.abs(eg - dg) + Math.abs(eb - db);
          nadN += 3;
        }
      }
    }
    suma.migot += m; suma.migotZrodla += ms; suma.migotN += k; suma.migotNadmiar += nad; suma.migotNadmiarN += nadN; suma.przejscia++;
  }

  // Pasma: błąd jasności uśredniony na kwadratach 16x16 w gładkich miejscach. Ziarno się w nim znosi, a zostaje to,
  // co oko widzi na niebie jako pasy i plamy. Żadna z pozostałych miar tego nie pokazuje.
  function pasma(src, out) {
    for (let y = 0; y + 16 <= height; y += 16) for (let x = 0; x + 16 <= width; x += 16) {
      let e = 0, lo = 255, hi = 0;
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
        const o = ((y + j) * width + x + i) * 4, g = src[o + 1];
        e += 0.299 * (out[o] - src[o]) + 0.587 * (out[o + 1] - src[o + 1]) + 0.114 * (out[o + 2] - src[o + 2]);
        if (g < lo) lo = g;
        if (g > hi) hi = g;
      }
      if (hi - lo > 24) continue;
      suma.pasma += (e / 256) ** 2;
      suma.pasmaN++;
    }
  }

  return {
    add(src, out) {
      if (src.length !== n * 4 || out.length !== n * 4) throw new RangeError('zła wielkość klatki');
      let mae = 0;
      for (let o = 0; o < n * 4; o += 4) {
        const a = Math.abs(out[o] - src[o]), b = Math.abs(out[o + 1] - src[o + 1]), c = Math.abs(out[o + 2] - src[o + 2]);
        mae += a + b + c;
        hist[a > b ? (a > c ? a : c) : (b > c ? b : c)]++;
      }
      suma.mae += mae / (n * 3);
      const smooth = new Uint8Array(bw * bh);
      let m4 = 0;
      for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
        let sr = 0, sg = 0, sb = 0, lo = 255, hi = 0, l1 = 0, l2 = 0, abs = 0;
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
          const o = ((by * 4 + y) * width + bx * 4 + x) * 4;
          const dr = out[o] - src[o], dg = out[o + 1] - src[o + 1], db = out[o + 2] - src[o + 2];
          sr += dr; sg += dg; sb += db;
          const g = src[o + 1]; if (g < lo) lo = g; if (g > hi) hi = g;
          const l = 0.299 * dr + 0.587 * dg + 0.114 * db; l1 += l; l2 += l * l;
          abs += Math.abs(dr) + Math.abs(dg) + Math.abs(db);
        }
        m4 += (Math.abs(sr) + Math.abs(sg) + Math.abs(sb)) / 48;
        if (hi - lo <= 8) { smooth[by * bw + bx] = 1; suma.gladkie++; suma.szumGladkie += Math.sqrt(Math.max(0, l2 / 16 - (l1 / 16) ** 2)); suma.maeGladkie += abs / 48; }
      }
      suma.mae4 += m4 / (bw * bh); suma.bloki += bw * bh; suma.klatki++;
      pasma(src, out);
      if (prevSrc) przejscie(prevSrc, prevOut, src, out, smooth);
      else { firstSrc = src.slice(); firstOut = out.slice(); firstSmooth = smooth; }
      prevSrc = src.slice(); prevOut = out.slice();
    },
    finish() {
      if (suma.klatki > 1) przejscie(prevSrc, prevOut, firstSrc, firstOut, firstSmooth);
      const r = (v) => Number(v.toFixed(3));
      const total = hist.reduce((a, b) => a + b, 0);
      const kwantyl = (q) => { let c = 0; for (let i = 0; i < 256; i++) { c += hist[i]; if (c >= total * q) return i; } return 255; };
      return {
        klatki: suma.klatki,
        blad: r(suma.mae / suma.klatki),
        blad4x4: r(suma.mae4 / suma.klatki),
        bladGladkie: r(suma.maeGladkie / Math.max(1, suma.gladkie)),
        ziarnoGladkie: r(suma.szumGladkie / Math.max(1, suma.gladkie)),
        pasma: r(Math.sqrt(suma.pasma / Math.max(1, suma.pasmaN))),
        udzialGladkich: r(suma.gladkie / Math.max(1, suma.bloki)),
        migotanie: suma.migotN ? r(suma.migot / suma.migotN) : null,
        migotanieZrodla: suma.migotN ? r(suma.migotZrodla / suma.migotN) : null,
        migotanieNadmiar: suma.migotNadmiarN ? r(suma.migotNadmiar / suma.migotNadmiarN) : null,
        p95: kwantyl(0.95), p99: kwantyl(0.99),
      };
    },
  };
}
