// 2D peint : tout est dessiné au pinceau sur Canvas 2D. Aucune 3D. L'image ne dépend que du temps.
// Méthode de style : .claude/skills/animated-short-film (aplats épais, bords rugueux, fonds lâches).
import * as THREE from 'three';
import { hasard } from 'lanterne/outils.js';

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export function teinte(c, v, a = 1) { const [r, g, b] = hex(c).map(x => Math.max(0, Math.min(255, Math.round(x + v)))); return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; }
const teinte2 = (c, v) => '#' + hex(c).map(x => Math.max(0, Math.min(255, x + v)).toString(16).padStart(2, '0')).join('');
export function toile(l, h) { const c = new OffscreenCanvas(l, h); return [c, c.getContext('2d', { willReadFrequently: true })]; } // dessin par le processeur : identique d'un rendu à l'autre

// Un coup de pinceau : des poils parallèles de longueurs inégales.
export function coup(x, a, b, long, larg, angle, couleur, r, alpha = 1) {
  const c = Math.cos(angle), s = Math.sin(angle), n = Math.max(4, Math.min(14, Math.round(larg / 5)));
  x.lineCap = 'round'; const v = (r() - .5) * 18, courbe = (r() - .5) * larg * .9;
  for (let i = 0; i < n; i++) {
    const d = (i / (n - 1) - .5) * larg, d0 = (r() - .5) * long * .3, d1 = (r() - .5) * long * .35;
    x.strokeStyle = teinte(couleur, v + (r() - .5) * 16, alpha * (.6 + .4 * r())); x.lineWidth = larg / n * (1.3 + r());
    const X = k => a + c * k - s * d, Y = k => b + s * k + c * d;
    x.beginPath(); x.moveTo(X(-long / 2 + d0), Y(-long / 2 + d0));
    x.quadraticCurveTo(a - s * (d + courbe), b + c * (d + courbe), X(long / 2 + d1), Y(long / 2 + d1)); x.stroke();
  }
}
// Couvre un rectangle de coups de pinceau ; couleur(u, v) donne la couleur à cet endroit.
export function brosser(x, x0, y0, l, h, couleur, { n = 600, long = 120, larg = 38, angle = 0, ecart = .35, alpha = 1, graine = 1 } = {}) {
  const r = hasard(graine);
  for (let i = 0; i < n; i++) { const u = r(), v = r(); coup(x, x0 + u * l, y0 + v * h, long * (.5 + r()), larg * (.6 + .8 * r()), angle + (r() - .5) * ecart * 2, couleur(u, v, r), r, alpha); }
}
export function chemin(x, pts) { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); }
// Bord rugueux : chaque côté est découpé puis bousculé.
export function rugueux(pts, amp, graine, pas = 26) {
  const r = hasard(graine), q = [];
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, n = Math.max(1, Math.round(L / pas));
    for (let k = 0; k < n; k++) { const u = k / n, e = (r() - .5) * 2 * amp; q.push([a[0] + dx * u - dy / L * e, a[1] + dy * u + dx / L * e]); } });
  return q;
}
// Une forme peinte : aplat, plan d'ombre franc, puis quelques traces de brosse qui débordent à peine.
export function forme(x, pts, couleur, { ombre = null, ombreCoups = 0, graine = 3, amp = 2.5, traces = 14, angle = 1.2, larg = 16 } = {}) {
  const P = rugueux(pts, amp * 1.5, graine, 18), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), l = Math.max(...xs) - x0, h = Math.max(...ys) - y0, r = hasard(graine + 7);
  x.save(); chemin(x, P); x.fillStyle = couleur; x.fill(); x.clip();
  for (let i = 0; i < traces; i++) coup(x, x0 + r() * l, y0 + r() * h, Math.max(l, h) * .45, larg, angle + (r() - .5) * .5, couleur, r, .8);
  // touches de lumière en haut à gauche, pour que l'aplat reste peint
  for (let i = 0; i < Math.min(4, traces >> 2); i++) coup(x, x0 + r() * l * .55, y0 + r() * h * .45, Math.max(l, h) * .3, larg * .7, angle + (r() - .5) * .6, teinte2(couleur, 34), r, .5);
  if (ombre) { // ombre du côté droit et bas
    const o = [[x0 + l * .58, y0 - 9], [x0 + l + 9, y0 - 9], [x0 + l + 9, y0 + h + 9], [x0 + l * .2, y0 + h + 9], [x0 + l * .5, y0 + h * .55]];
    chemin(x, rugueux(o, amp * 2.2, graine + 3)); x.fillStyle = ombre; x.fill();
  }
  x.restore();
}
// Membre : capsule à largeur variable entre deux points.
export function membre(x, a, b, la, lb, couleur, o = {}) {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]), n = (p, ang, d) => [p[0] + Math.cos(ang) * d, p[1] + Math.sin(ang) * d];
  forme(x, [n(a, t + 1.57, la / 2), n(b, t + 1.57, lb / 2), n(b, t + .75, lb / 2), n(b, t, lb / 2), n(b, t - .75, lb / 2), n(b, t - 1.57, lb / 2), n(a, t - 1.57, la / 2), n(a, t + 3.14, la / 2)], couleur, { amp: 1.6, traces: 6, larg: la * .35, angle: t, ...o });
}
// Nuage : masses peintes, ventre dans l'ombre, sommet éclairé.
export function nuage(x, cx, cy, l, clair, moyen, sombre, graine) {
  const r = hasard(graine), boules = Array.from({ length: 16 }, () => { const u = r() - .5; return [cx + u * l, cy - (1 - Math.abs(u) * 1.7) * l * .16 * r(), l * (.07 + .11 * r()) * (1 - Math.abs(u) * .8)]; });
  for (const [c, dy, k] of [[sombre, .34, 1], [moyen, .05, .95], [clair, -.3, .7]]) for (const [a, b, q] of boules) {
    const y = b + q * dy, pts = Array.from({ length: 14 }, (_, i) => { const t = i / 14 * 6.283; return [a + Math.cos(t) * q * k * 1.15, y + Math.sin(t) * q * k * .8]; });
    chemin(x, rugueux(pts, q * .09, graine + Math.round(a), 14)); x.fillStyle = teinte(c, 0, .93); x.fill();
    for (let i = 0; i < 5; i++) coup(x, a + (r() - .5) * q, y + (r() - .5) * q * .5, q * 1.3, q * .3, -.15, c, r, .7);
  }
}
// Plan peint : une toile plein cadre redessinée à chaque image. dessin(ctx, t, l, h).
export function planPeint(ctx, dessin) {
  const { L, H } = ctx.ref, [c, x] = toile(ctx.L, ctx.H);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tex, depthTest: false })));
  // grain de papier fixe, posé une fois
  const [g, gx] = toile(ctx.L, ctx.H), r = hasard(99);
  for (let i = 0; i < ctx.L * ctx.H / 260; i++) coup(gx, r() * ctx.L, r() * ctx.H, 5 + r() * 16, 3 + r() * 4, .5 + r() * .4, r() < .5 ? '#ffffff' : '#20102a', r, .042);
  return {
    scene, camera,
    maj(t) { x.setTransform(ctx.L / L, 0, 0, ctx.H / H, 0, 0); x.clearRect(0, 0, L, H); dessin(x, t, L, H); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(g, 0, 0); tex.needsUpdate = true; },
    reglages: { sousImages: 1, film: 0, halo: 0, vignette: .18, grain: .012, protegeBlanc: 0, exposition: 1 },
  };
}
