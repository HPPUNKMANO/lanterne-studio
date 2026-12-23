// Sculpture par champs de distance : on décrit un volume par une fonction, on en tire un maillage continu et lisse.
import * as THREE from 'three';
export const lisse = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const sm = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -sm(-a, -b, k);
export const sph = (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r;
export const ell = (x, y, z, cx, cy, cz, a, b, c) => { x -= cx; y -= cy; z -= cz; const k = Math.hypot(x / a, y / b, z / c), q = Math.hypot(x / (a * a), y / (b * b), z / (c * c)); return q < 1e-6 ? -Math.min(a, b, c) : k * (k - 1) / q; };
export const cone = (x, y, z, A, B, r1, r2) => { const ax = B[0] - A[0], ay = B[1] - A[1], az = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2];
  const h = Math.min(1, Math.max(0, (px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az))); return Math.hypot(px - ax * h, py - ay * h, pz - az * h) - (r1 + (r2 - r1) * h); };
// bruit de valeur 3D, reproductible
const hh = (i, j, k) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const bruit3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  const m = (a, b, t) => a + (b - a) * t; return m(m(m(hh(i, j, k), hh(i + 1, j, k), u), m(hh(i, j + 1, k), hh(i + 1, j + 1, k), u), v), m(m(hh(i, j, k + 1), hh(i + 1, j, k + 1), u), m(hh(i, j + 1, k + 1), hh(i + 1, j + 1, k + 1), u), v), w) * 2 - 1; };

// Mèche : courbe passant par des points, rayon effilé. Une sphère englobante évite les calculs inutiles.
export function meche(pts, rayon, n = 7) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), P = c.getPoints(n).map(p => [p.x, p.y, p.z]), R = P.map((_, i) => rayon(i / n));
  const b = new THREE.Sphere().setFromPoints(P.map(p => new THREE.Vector3(...p))), rm = b.radius + Math.max(...R), { x: X, y: Y, z: Z } = b.center;
  return (x, y, z, limite) => { const e = Math.hypot(x - X, y - Y, z - Z) - rm; if (e > limite) return e; let d = 1e9; for (let i = 0; i < n; i++) d = Math.min(d, cone(x, y, z, P[i], P[i + 1], R[i], R[i + 1])); return d; };
}
export const meches = (liste, k) => (x, y, z, d = 1e9) => { for (const m of liste) d = sm(d, m(x, y, z, d + k), k); return d; };

// Réseaux de surface (surface nets) + projection sur la surface exacte. "ombre" : champ servant à l'occlusion cuite.
export function mailler(f, { min, max, pas, ombre = f, teinte, portee = .12 }) {
  const N = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / pas / 8) * 8 + 1), [nx, ny, nz] = N, G = new Float32Array(nx * ny * nz).fill(NaN), id = (i, j, k) => i + nx * (j + ny * k);
  const val = (i, j, k) => { const q = id(i, j, k); let v = G[q]; if (v !== v) v = G[q] = f(min[0] + i * pas, min[1] + j * pas, min[2] + k * pas); return v; };
  const cel = new Int32Array(nx * ny * nz).fill(-1), P = [], cellules = [], diag = 8 * pas * .87;
  for (let K = 0; K < nz - 1; K += 8) for (let J = 0; J < ny - 1; J += 8) for (let I = 0; I < nx - 1; I += 8) {
    if (Math.abs(f(min[0] + (I + 4) * pas, min[1] + (J + 4) * pas, min[2] + (K + 4) * pas)) > diag * 1.7) continue;
    for (let k = K; k < K + 8; k++) for (let j = J; j < J + 8; j++) for (let i = I; i < I + 8; i++) {
      const v = [val(i, j, k), val(i + 1, j, k), val(i, j + 1, k), val(i + 1, j + 1, k), val(i, j, k + 1), val(i + 1, j, k + 1), val(i, j + 1, k + 1), val(i + 1, j + 1, k + 1)];
      let s = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) s |= 1 << q; if (s === 0 || s === 255) continue;
      let x = 0, y = 0, z = 0, n = 0;
      for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const u = v[a], w = v[a | b]; if ((u < 0) !== (w < 0)) { const h = u / (u - w); x += (a & 1) + (b === 1 ? h : 0); y += (a >> 1 & 1) + (b === 2 ? h : 0); z += (a >> 2 & 1) + (b === 4 ? h : 0); n++; } }
      cel[id(i, j, k)] = P.length / 3; cellules.push([i, j, k]); P.push(min[0] + (i + x / n) * pas, min[1] + (j + y / n) * pas, min[2] + (k + z / n) * pas);
    }
  }
  const e = pas * .6, nor = new Float32Array(P.length), ao = new Float32Array(P.length / 3), col = teinte ? new Float32Array(P.length) : null, idx = [];
  const grad = (x, y, z, o) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; o[0] = a / l; o[1] = b / l; o[2] = c / l; o[3] = l / (2 * e); };
  const g = [0, 0, 0, 1];
  for (let q = 0; q < ao.length; q++) {
    let x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2];
    for (let r = 0; r < 2; r++) { grad(x, y, z, g); const d = Math.max(-pas * .5, Math.min(pas * .5, f(x, y, z) / Math.max(.4, g[3]))); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
    grad(x, y, z, g); P[q * 3] = x; P[q * 3 + 1] = y; P[q * 3 + 2] = z; nor.set([g[0], g[1], g[2]], q * 3);
    let o = 0, w = 1; for (let r = 1; r <= 4; r++) { const h = portee * r / 4; o += w * Math.max(0, h - Math.max(0, ombre(x + g[0] * h, y + g[1] * h, z + g[2] * h))) / h; w *= .7; } ao[q] = Math.max(0, 1 - o / 2.53);
    if (col) col.set(teinte(x, y, z, g[0], g[1], g[2]), q * 3);
  }
  for (const [i, j, k] of cellules) {
    const a = val(i, j, k) < 0, tri = (b, A, B, C, D) => { if (a === b || A < 0 || B < 0 || C < 0 || D < 0) return; a ? idx.push(A, B, C, A, C, D) : idx.push(A, C, B, A, D, C); };
    if (j && k) tri(val(i + 1, j, k) < 0, cel[id(i, j - 1, k - 1)], cel[id(i, j, k - 1)], cel[id(i, j, k)], cel[id(i, j - 1, k)]);
    if (i && k) tri(val(i, j + 1, k) < 0, cel[id(i - 1, j, k - 1)], cel[id(i - 1, j, k)], cel[id(i, j, k)], cel[id(i, j, k - 1)]);
    if (i && j) tri(val(i, j, k + 1) < 0, cel[id(i - 1, j - 1, k)], cel[id(i, j - 1, k)], cel[id(i, j, k)], cel[id(i - 1, j, k)]);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('aoc', new THREE.BufferAttribute(ao, 1));
  if (col) geo.setAttribute('teinte', new THREE.BufferAttribute(col, 3)); else geo.setAttribute('teinte', new THREE.BufferAttribute(new Float32Array(P.length).fill(1), 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); return geo;
}
export const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const melange = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
