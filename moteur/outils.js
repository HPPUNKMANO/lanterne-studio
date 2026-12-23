// Petites fonctions pures : hasard reproductible, courbes, trajets de caméra, géométrie.
import * as THREE from 'three';
export const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, k) => a + (b - a) * k;
export const doux = (a, b, x) => { const k = borne((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const sortie = x => 1 - Math.pow(1 - borne(x), 3);
export const rebond = x => { x = borne(x); return 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2); };
export function hasard(graine) { let a = graine >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

// Clés : [temps, [position], [cible], champ]. Interpolation cubique monotone en temps, plus un léger flottement.
export function trajet(cles, flottement = .03) {
  const plat = cles.map(c => [c[0], ...c[1], ...c[2], c[3] ?? 40]);
  const pente = (i, k) => {
    if (i === 0 || i === plat.length - 1) return 0;
    return (plat[i + 1][k] - plat[i - 1][k]) / (plat[i + 1][0] - plat[i - 1][0]);
  };
  return (camera, t) => {
    let i = 0; while (i < plat.length - 2 && t > plat[i + 1][0]) i++;
    const a = plat[i], b = plat[i + 1], d = b[0] - a[0], u = borne((t - a[0]) / d), v = [];
    for (let k = 1; k < 8; k++) v.push((2 * u ** 3 - 3 * u * u + 1) * a[k] + (u ** 3 - 2 * u * u + u) * d * pente(i, k) + (3 * u * u - 2 * u ** 3) * b[k] + (u ** 3 - u * u) * d * pente(i + 1, k));
    const f = flottement;
    camera.position.set(v[0] + f * Math.sin(t * 1.1), v[1] + f * Math.sin(t * 1.43 + 1), v[2] + f * Math.sin(t * .83 + 2));
    camera.up.set(0, 1, 0);
    camera.lookAt(v[3] + f * Math.sin(t * .9 + 4), v[4] + f * Math.sin(t * 1.2 + 3), v[5]);
    camera.fov = v[6]; camera.updateProjectionMatrix();
    camera.userData.cible = new THREE.Vector3(v[3], v[4], v[5]);
  };
}

export function fusionner(geos) {
  const noms = Object.keys(geos[0].attributes), res = new THREE.BufferGeometry(), index = [];
  let base = 0;
  const morceaux = Object.fromEntries(noms.map(n => [n, []]));
  for (const g of geos) {
    for (const n of noms) morceaux[n].push(g.attributes[n].array);
    const c = g.attributes.position.count;
    const idx = g.index ? g.index.array : Array.from({ length: c }, (_, i) => i);
    for (const i of idx) index.push(i + base);
    base += c;
  }
  for (const n of noms) {
    const total = new Float32Array(morceaux[n].reduce((s, a) => s + a.length, 0)); let o = 0;
    for (const a of morceaux[n]) { total.set(a, o); o += a.length; }
    res.setAttribute(n, new THREE.BufferAttribute(total, geos[0].attributes[n].itemSize));
  }
  res.setIndex(index);
  return res;
}
