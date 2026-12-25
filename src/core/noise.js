// 種子亂數與雜訊。烘焙（Node）與執行期共用，不依賴 three。
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function hash2(x, y, s = 0) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); return ((h ^ h >>> 13) >>> 0) / 4294967296; }
// 梯度雜訊，約 -1..1
const GX = [], GY = []; for (let i = 0; i < 256; i++) { GX[i] = Math.cos(i / 256 * Math.PI * 2); GY[i] = Math.sin(i / 256 * Math.PI * 2); }
export function gnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (ix, iy, dx, dy) => { const k = (hash2(ix, iy, s) * 256) | 0; return GX[k] * dx + GY[k] * dy; };
  const a = g(xi, yi, fx, fy), b = g(xi + 1, yi, fx - 1, fy), c = g(xi, yi + 1, fx, fy - 1), d = g(xi + 1, yi + 1, fx - 1, fy - 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.5;
}
export function fbm(x, y, oct = 5, s = 0, gain = .5, lac = 2.03) {
  let a = 1, sum = 0, n = 0; for (let i = 0; i < oct; i++) { sum += a * gnoise(x, y, s + i * 17); n += a; a *= gain; const nx = x * lac * .8 - y * lac * .6; y = x * lac * .6 + y * lac * .8; x = nx; } return sum / n;
}
export function ridged(x, y, oct = 5, s = 0) {
  let a = 1, sum = 0, n = 0, w = 1; for (let i = 0; i < oct; i++) { let v = 1 - Math.abs(gnoise(x, y, s + i * 31)); v *= v * w; w = sat(v * 1.6); sum += v * a; n += a; a *= .5; const nx = (x * .8 - y * .6) * 2.07; y = (x * .6 + y * .8) * 2.07; x = nx; } return sum / n;
}
