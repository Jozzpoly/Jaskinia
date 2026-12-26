// Chodzenie po tym, co się zbudowało (26 XII 2026, Opus czatu). Człowiek ma 175 cm. Ziemia jest z wysokości, a rzeczy z własnych siatek, więc da się wejść do chaty, na pomost i do łódki; przez liście się przechodzi.
import { BOK, MORZE } from './ruchy.mjs'; import { RZECZY, bryla, LISC } from './rzeczy.mjs';
export const WZROST = 1.75, OCZY = 1.62, STOPIEN = 0.55, BOKI = 0.26;
export class Czlowiek {
  constructor(ziemia) { this.z = ziemia; this.x = BOK / 2; this.y = MORZE; this.zz = BOK / 2; this.vy = 0; this.naZiemi = true; this.plynie = false; this.stoi = []; }
  stan(x, z) { this.x = Math.max(1, Math.min(BOK - 1, x)); this.zz = Math.max(1, Math.min(BOK - 1, z)); this.y = 1e3; this.y = Math.max(this.podloga(this.x, this.zz, 60), MORZE - 1.35); this.vy = 0; }
  // jak `stan`, ale na suchym i w wolnym miejscu: z wody na najbliższy brzeg, spod dachu przed dom
  staw(x, z) { const dobre = (a, b) => { if (a < 1 || b < 1 || a > BOK - 1 || b > BOK - 1) return null; const g = this.z.wys(a, b), h = this.podloga(a, b, Math.max(g, MORZE) + 1.1); if (h < MORZE - 0.5) return null; this.y = h; return this.wolno(a, b) ? h : null; }; for (let r = 0; r < 46; r += 0.5) for (let k = 0, n = Math.max(1, Math.round(r * 6)); k < n; k++) { const a = x + Math.cos(k / n * 6.2832 + 1.57) * r, b = z + Math.sin(k / n * 6.2832 + 1.57) * r, h = dobre(a, b); if (h !== null) { this.x = a; this.zz = b; this.y = h; this.vy = 0; return; } } this.stan(x, z); }
  // rzeczy w zasięgu ręki: tylko one mogą zatrzymać
  blisko(x, z) { return this.stoi.filter((s) => { const p = RZECZY[s.wz].pudlo, r = Math.max(p[3] - p[0], p[5] - p[2]) * 0.75; return (s.x - x) ** 2 + (s.z - z) ** 2 < r * r; }); }
  twarde(s, x, y, z) { const b = bryla(s.wz, 4, s.odm), c = Math.cos(s.kat), q = Math.sin(s.kat), a = x - s.x, e = z - s.z, lx = a * c - e * q + b.srodek[0], lz = a * q + e * c + b.srodek[2], ly = y - s.y + b.srodek[1], g = b.siatka, i = Math.floor(lx * 4), j = Math.floor(ly * 4), k = Math.floor(lz * 4); if (i < 0 || j < 0 || k < 0 || i >= g.X || j >= g.Y || k >= g.Z) return false; const t = g.d[i + g.X * (k + g.Z * j)]; return t !== 0 && t !== LISC; }
  // najwyższe miejsce pod stopami, na które da się wejść z wysokości y
  podloga(x, z, y, l = this.blisko(x, z)) { let h = this.z.wys(x, z); for (const s of l) { const dol = Math.max(h, s.y - 3); for (let q = Math.min(y + STOPIEN, s.y + 12); q > dol; q -= 0.125) if (this.twarde(s, x, q, z) && !this.twarde(s, x, q + 0.25, z)) { const b = s.y - bryla(s.wz, 4, s.odm).srodek[1]; h = Math.max(h, b + Math.ceil((q - b) * 4 - 1e-6) / 4); break; } } return h; }
  wolno(x, z) { if (x < 1 || z < 1 || x > BOK - 1 || z > BOK - 1) return false; const l = this.blisko(x, z); if (this.podloga(x, z, this.y, l) > this.y + STOPIEN + 0.02 && !this.plynie) return false; for (const s of l) for (let h = STOPIEN + 0.1; h < WZROST; h += 0.25) for (const [a, b] of [[BOKI, 0], [-BOKI, 0], [0, BOKI], [0, -BOKI]]) if (this.twarde(s, x + a, this.y + h, z + b)) return false; return true; }
  krok(dt, vx, vz, skok) {
    const w = this.plynie ? 0.5 : 1, nx = this.x + vx * w * dt, nz = this.zz + vz * w * dt; if (this.wolno(nx, nz)) { this.x = nx; this.zz = nz; } else if (this.wolno(nx, this.zz)) this.x = nx; else if (this.wolno(this.x, nz)) this.zz = nz;
    const p = this.podloga(this.x, this.zz, this.y), wody = MORZE - 1.3; this.plynie = p < wody && this.y <= wody + 0.05; if (this.plynie && !skok) { this.y += (wody - this.y) * Math.min(1, dt * 6); this.vy = 0; this.naZiemi = true; return; }
    if (this.naZiemi && skok) { this.vy = 4.6; this.naZiemi = false; } if (this.naZiemi) { if (p < this.y - 0.7) { this.naZiemi = false; this.vy = 0; } else { this.y += (p - this.y) * Math.min(1, dt * 14); return; } } this.vy -= 12.5 * dt; this.y += this.vy * dt; const d = Math.max(p, wody); if (this.y <= d) { this.y = d; this.vy = 0; this.naZiemi = true; }
  }
}
