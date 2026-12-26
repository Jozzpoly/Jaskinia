// Wykładnik, logarytm i długość z samych + − × ÷ i pierwiastka. Przeglądarki liczą Math.exp i Math.log każda trochę inaczej, a las po stu latach powiększa taką różnicę do innych drzew.
// Tak liczony stoi w każdym oknie co do drzewa ten sam. (Ziemia wyspy trzyma tę zasadę od początku: ruchy.mjs.)
const F = new Float64Array(1), U = new Uint32Array(F.buffer), LN2 = 0.6931471805599453, MALO = 2.2250738585072014e-308;
export function log(x) {
  if (!(x > 0)) return x === 0 ? -Infinity : NaN; if (x < MALO || x === Infinity) return x === Infinity ? x : log(x * 18014398509481984) - 54 * LN2;
  F[0] = x; let e = (U[1] >>> 20) - 1023; U[1] = (U[1] & 0xfffff) | 0x3ff00000; let m = F[0]; if (m > 1.4142135623730951) { m *= 0.5; e++; }
  const s = (m - 1) / (m + 1), t = s * s; return e * LN2 + 2 * s * (1 + t * (1 / 3 + t * (1 / 5 + t * (1 / 7 + t * (1 / 9 + t * (1 / 11 + t * (1 / 13 + t * (1 / 15 + t / 17))))))));
}
export function exp(x) {
  if (x !== x) return x; if (x > 709) return Infinity; if (x < -700) return 0; const n = Math.floor(x / LN2 + 0.5), r = x - n * LN2; F[0] = 1; U[1] = (n + 1023) << 20;
  return F[0] * (1 + r * (1 + r / 2 * (1 + r / 3 * (1 + r / 4 * (1 + r / 5 * (1 + r / 6 * (1 + r / 7 * (1 + r / 8 * (1 + r / 9 * (1 + r / 10 * (1 + r / 11 * (1 + r / 12))))))))))));
}
export const dl = (x, y) => Math.sqrt(x * x + y * y);
