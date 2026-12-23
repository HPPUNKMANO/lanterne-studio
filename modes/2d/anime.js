// Style anime : dessin 2D par code (encre, aplats, ombre nette) et chorégraphie commune aux trois essais.
// Repère du personnage : 500 unités = 1 mètre, origine au bassin, x vers l'avant, y vers le bas.
import { hasard, mix, borne, doux, sortie } from '../../moteur/outils.js';

export const PAL = {
  encre: '#1a1230', peau: ['#ffdcc2', '#e8998a'], cheveux: ['#23507a', '#152a52'], reflet: '#7fe0ee', meche: ['#ff9d42', '#d95c35'],
  veste: ['#3a4a86', '#222657'], creme: ['#fff4de', '#c3a9bb'], pantalon: ['#f4e8d6', '#b098b6'], bottes: ['#e04a45', '#8f2549'],
  echarpe: ['#ffbd38', '#e0662f'], gant: ['#a9bcd4', '#55618f'], energie: '#58e6ff', cristal: ['#4a2f78', '#241446'], veine: '#ff4fa8',
  fumee: ['#ffe9dc', '#b48fc6'], noir: ['#2a2145', '#1a1230'],
};
const rad = a => a * Math.PI / 180, dir = a => [Math.sin(rad(a)), Math.cos(rad(a))];
const plus = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k];

// ---------- encre et aplats ----------
// Courbe lisse passant par les points ; [x, y, 1] = angle vif.
export function lisse(pts, ferme = true) {
  const p = new Path2D(), n = pts.length, g = i => ferme ? pts[(i + n) % n] : pts[Math.min(n - 1, Math.max(0, i))];
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (ferme ? n : n - 1); i++) {
    const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), kb = b[2] ? 0 : 1 / 6, kc = c[2] ? 0 : 1 / 6;
    p.bezierCurveTo(b[0] + (c[0] - a[0]) * kb, b[1] + (c[1] - a[1]) * kb, c[0] - (d[0] - b[0]) * kc, c[1] - (d[1] - b[1]) * kc, c[0], c[1]);
  }
  if (ferme) p.closePath(); return p;
}
// Forme cernée : trait extérieur, ombre franche du côté opposé à la lumière (d = décalage vers la lumière).
export function piece(x, p, [base, ombre], { lw = 4.5, d = [9, -10], rebond } = {}) {
  if (lw) { x.lineWidth = lw * 2; x.lineJoin = 'round'; x.strokeStyle = PAL.encre; x.stroke(p); }
  x.save(); x.fillStyle = rebond ?? ombre; x.fill(p); x.clip(p);
  if (rebond) { x.translate(d[0] * .35, d[1] * .35); x.fillStyle = ombre; x.fill(p); x.translate(-d[0] * .35, -d[1] * .35); }
  x.translate(d[0], d[1]); x.fillStyle = base; x.fill(p); x.restore();
}
// Trait de plume : fin aux deux bouts.
export function plume(x, pts, w, c = PAL.encre) {
  const s = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 8; k++) { const u = k / 8, a = pts[Math.max(0, i - 1)], b = pts[i], q = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    const f = j => .5 * (2 * b[j] + (q[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * q[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * q[j] + d[j]) * u ** 3); s.push([f(0), f(1)]); }
  s.push(pts.at(-1)); const g = [], r = [];
  s.forEach((p, i) => { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = w / 2 * Math.sin(Math.PI * (i / (s.length - 1)) ** .8), nx = -(b[1] - a[1]) / l * e, ny = (b[0] - a[0]) / l * e; g.push([p[0] + nx, p[1] + ny]); r.push([p[0] - nx, p[1] - ny]); });
  x.fillStyle = c; x.beginPath(); [...g, ...r.reverse()].forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.fill();
}
// Membre : largeur variable le long d'une chaîne d'os. larg = [[position en os, demi-largeur]].
export function membre(os, larg) {
  const n = os.length - 1, pos = s => { s = borne(s, 0, n); const i = Math.min(n - 1, Math.floor(s)), k = s - i; return [mix(os[i][0], os[i + 1][0], k), mix(os[i][1], os[i + 1][1], k)]; };
  const c = s => { const a = pos(s - .16), b = pos(s), d = pos(s + .16); return s < .16 || s > n - .16 ? b : [(a[0] + b[0] + d[0]) / 3, (a[1] + b[1] + d[1]) / 3]; };
  const w = s => { let i = 0; while (i < larg.length - 2 && s > larg[i + 1][0]) i++; const a = larg[i], b = larg[i + 1]; return mix(a[1], b[1], doux(a[0], b[0], s)); };
  const g = [], d = [], N = n * 10;
  for (let i = 0; i <= N; i++) { const s = i / 10, a = c(Math.max(0, s - .06)), b = c(Math.min(n, s + .06)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, p = c(s), e = w(s); g.push([p[0] - (b[1] - a[1]) / l * e, p[1] + (b[0] - a[0]) / l * e]); d.push([p[0] + (b[1] - a[1]) / l * e, p[1] - (b[0] - a[0]) / l * e]); }
  const p = new Path2D(); [...g, ...d.reverse()].forEach((q, i) => i ? p.lineTo(...q) : p.moveTo(...q)); p.closePath(); return p;
}

// ---------- squelette commun au dessin 2D et au personnage 3D ----------
export function articulations(P) {
  const u = [Math.sin(rad(P.dos)), -Math.cos(rad(P.dos))], f = [Math.cos(rad(P.dos)), Math.sin(rad(P.dos))], to = (a, b) => [f[0] * a + u[0] * b, f[1] * a + u[1] * b];
  const jambe = i => { const h = to(i ? 20 : -8, 0), g = plus(h, dir(P.cuisse[i]), 205), s = P.cuisse[i] - P.genou[i], c = plus(g, dir(s), 205); return { h, g, c, s, pied: s < -15 ? (-s - 15) * .85 : -Math.max(0, s) * .6 }; };
  const bras = i => { const e = to(i ? 40 : -10, 200), c = plus(e, dir(P.bras[i]), 135), a = P.bras[i] + P.coude[i]; return { e, c, a, m: plus(c, dir(a), 120) }; };
  const cou = to(8, 226), th = [Math.sin(rad(P.tete)), -Math.cos(rad(P.tete))], tf = [Math.cos(rad(P.tete)), Math.sin(rad(P.tete))];
  const tete = [cou[0] + th[0] * 84 + tf[0] * 12, cou[1] + th[1] * 84 + tf[1] * 12];
  return { u, f, to, jambes: [jambe(0), jambe(1)], bras: [bras(0), bras(1)], cou, tete };
}
export const basPieds = P => { const J = articulations(P).jambes; return Math.max(...J.map(j => j.c[1] + 32 * Math.cos(rad(j.pied)) + Math.max(0, 80 * Math.sin(rad(j.pied))))); };
export const MECHES = { // base 1, base 2, pointe
  arriere: [[[-30, 48], [-60, 8], [-84, 88]], [[-46, 34], [-70, -12], [-126, 52]], [[-60, 6], [-66, -46], [-158, -2]], [[-66, -30], [-38, -76], [-160, -66]], [[-54, -58], [-6, -84], [-126, -122]], [[-26, -76], [28, -78], [-66, -150]], [[4, -80], [48, -60], [4, -134]]],
  avant: [[[-38, -66], [6, -84], [-14, 10]], [[-8, -82], [34, -80], [18, -6]], [[18, -82], [54, -62], [42, -2]], [[40, -72], [66, -38], [72, 2]]],
  cote: [[-50, -44], [-18, -66], [-30, 62]],
};
const meche = ([a, b, t], v = 0, i = 0, r = 13) => {
  const q = [t[0] + 7 * Math.sin(v * 2.1 + i * 1.7), t[1] + 6 * Math.cos(v * 1.7 + i * 2.3)], c = (p, s) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); return [p[0] + dx * .5 + dy / l * r * s, p[1] + dy * .5 - dx / l * r * s]; };
  const p = new Path2D(), k = Math.sign((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) || 1; p.moveTo(...a); p.quadraticCurveTo(...c(a, -k), ...q); p.quadraticCurveTo(...c(b, k * .35), ...b); p.closePath(); return p;
};

export function oeil(x, cx, cy, w, h, ouvert, energie, regard = 3) {
  x.save(); x.translate(cx, cy); const o = h * ouvert, e = new Path2D(); e.moveTo(-w, -o * .1); e.quadraticCurveTo(-w * .5, -o, w * .25, -o * .9); e.quadraticCurveTo(w, -o * .75, w, o * .1); e.quadraticCurveTo(w * .7, h * .95, -w * .15, h * .9); e.quadraticCurveTo(-w * .75, h * .7, -w, -o * .1); e.closePath();
  x.fillStyle = '#fffaf5'; x.fill(e); x.save(); x.clip(e);
  x.fillStyle = '#c9b8d8'; x.fillRect(-w, -h, w * 2, h - o * .45 > 0 ? h - o * .45 : 0);
  const g = x.createLinearGradient(0, -h, 0, h); g.addColorStop(0, '#5a1a3c'); g.addColorStop(.45, '#d9622a'); g.addColorStop(1, energie > .5 ? '#9ff6ff' : '#ffd25a');
  x.fillStyle = PAL.encre; x.beginPath(); x.ellipse(regard, 0, w * .66, h * .92, 0, 0, 7); x.fill(); x.fillStyle = g; x.beginPath(); x.ellipse(regard, 0, w * .57, h * .82, 0, 0, 7); x.fill();
  x.fillStyle = '#2a0f2e'; x.beginPath(); x.ellipse(regard, -h * .05, w * .25, h * .4, 0, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.ellipse(regard + w * .28, -h * .38, w * .2, h * .22, -.4, 0, 7); x.ellipse(regard - w * .26, h * .42, w * .1, h * .1, 0, 0, 7); x.fill(); x.restore();
  plume(x, [[-w * 1.25, o * .12], [-w * .6, -o * .82], [w * .25, -o * .98], [w * 1.08, -o * .45], [w * 1.06, o * .1]], h * .36); plume(x, [[-w * .5, h * .88], [w * .1, h * .98], [w * .75, h * .72]], h * .1);
  x.restore();
}
function visage(x, P, lw) {
  const v = P.vent, face = lisse([[-10, -72], [34, -68], [60, -34], [59, -8], [63, 12], [55, 36], [38, 62], [24, 70], [6, 60], [-22, 40], [-38, 12], [-46, -30]]);
  const ar = MECHES.arriere.map((m, i) => meche(m, v, i)), av = MECHES.avant.map((m, i) => meche(m, v * .8, i + 9, 9)), co = meche(MECHES.cote, v, 5, 8);
  const calotte = new Path2D(); calotte.ellipse(-8, -28, 64, 58, 0, 0, 7);
  x.lineJoin = 'miter'; x.miterLimit = 4; x.lineWidth = lw * 2; x.strokeStyle = PAL.encre; [...ar, calotte].forEach(p => x.stroke(p));
  [...ar, calotte].forEach(p => { x.fillStyle = PAL.cheveux[1]; x.fill(p); }); ar.forEach(p => piece(x, p, PAL.cheveux, { lw: 0, d: [4, -13] }));
  piece(x, face, PAL.peau, { lw, d: [12, -5] });
  x.save(); x.clip(face); x.fillStyle = PAL.peau[1]; x.translate(-3, 9); [...av, co].forEach(p => x.fill(p)); x.restore();
  const o = P.yeux, c = P.cri;
  oeil(x, 12, 6, 15.5, 17, o, P.energie); oeil(x, 48, 5, 9.5, 16, o, P.energie, 2);
  plume(x, [[-10, -20], [10, -20], [30, -8]], 7); plume(x, [[41, -8], [50, -17], [61, -19]], 6);
  plume(x, [[51, 21], [55, 27], [50, 28]], 2.6);
  if (c > .1) { const b = lisse([[24, 40, 1], [40, 37], [51, 39, 1], [48, 41 + 14 * c], [36, 43 + 15 * c]]); x.fillStyle = '#7a1c35'; x.lineWidth = 3; x.stroke(b); x.fill(b); x.save(); x.clip(b); x.fillStyle = '#fff'; x.fillRect(20, 34, 40, 8); x.fillStyle = '#f0787c'; x.beginPath(); x.ellipse(38, 45 + 15 * c, 12, 7, 0, 0, 7); x.fill(); x.restore(); }
  else plume(x, [[27, 45], [38, 46], [49, 41]], 3.4);
  plume(x, [[22, 27], [26, 32]], 2, '#d9707a'); plume(x, [[28, 26], [32, 31]], 2, '#d9707a');
  piece(x, co, PAL.cheveux, { lw: lw * .7, d: [5, -4] });
  av.forEach((p, i) => piece(x, p, i ? PAL.cheveux : PAL.meche, { lw: lw * .7, d: [4, -8] }));
  x.save(); x.clip(calotte); const cal = new Path2D(); cal.ellipse(-8, -34, 60, 50, 0, 0, 7); x.fillStyle = PAL.cheveux[0]; x.beginPath(); x.ellipse(4, -78, 58, 24, .1, 0, 7); x.fill(); x.restore();
  for (const [a, b, c, w] of [[-40, -50, -44, 9], [-22, -60, -30, 11], [2, -62, -6, 12], [26, -58, 22, 11], [46, -50, 46, 8]]) { plume(x, [[a, b], [c - 1, b + 12], [c, b + 24]], w, '#5fa9cc'); plume(x, [[a + 8, b + 2], [c + 7, b + 10], [c + 7, b + 16]], w * .5, '#5fa9cc'); }
}
export function eclair(x, a, b, w, r, c = PAL.energie) { // foudre dessinée : coeur blanc, bord coloré
  const n = 7, p = [], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; for (let i = 0; i <= n; i++) { const k = i / n, e = i && i < n ? (r() - .5) * l * .34 : 0; p.push([mix(a[0], b[0], k) - (b[1] - a[1]) / l * e, mix(a[1], b[1], k) + (b[0] - a[0]) / l * e]); }
  for (const [q, s] of [[c, 1], ['#fff', .45]]) { x.fillStyle = q; x.beginPath(); p.forEach((m, i) => { const e = w * s * (1 - i / n) + .8; i ? x.lineTo(m[0] + e, m[1] + e * .5) : x.moveTo(m[0], m[1]); }); [...p].reverse().forEach((m, i) => { const e = w * s * (i / n) + .8; x.lineTo(m[0] - e, m[1] - e * .5); }); x.closePath(); x.fill(); }
}
export const CONTOUR_BOTTE = [[-25, -66], [25, -66], [27, -22], [58, -6], [86, 12], [86, 30, 1], [-30, 30, 1], [-33, 0]];
export const CONTOUR_GANT = [[-14, -26], [22, -40], [96, -52], [104, -44, 1], [118, -46], [176, -46], [198, -28], [200, 20], [182, 44], [116, 44], [104, 40, 1], [92, 50], [20, 36], [-14, 24]];

export function dessinerPerso(x, P, lw = 4.5) {
  const A = articulations(P), { to } = A, R = hasard(P.graine ?? 1), local = (o, a, f) => { x.save(); x.translate(...o); x.rotate(a); f(); x.restore(); };
  const jambe = i => { const j = A.jambes[i], sombre = i ? c => [c[1], c[1]] : c => c;
    local(j.c, rad(j.pied), () => { piece(x, lisse(CONTOUR_BOTTE), sombre(PAL.bottes), { lw, d: [6, -12] }); x.fillStyle = PAL.noir[0]; x.fillRect(-30, 22, 115, 9); plume(x, [[-24, -34], [0, -28], [26, -34]], 5); });
    piece(x, membre([j.h, j.g, j.c], [[0, 60], [.5, 57], [.95, 44], [1.2, 50], [1.55, 54], [1.8, 34], [1.84, 26]]), i ? ['#c3adc4', '#8f7aa6'] : PAL.pantalon, { lw, d: [13, -8] });
    const g = j.g; plume(x, [plus(g, dir(P.cuisse[i] + 180), 30), g, plus(g, dir(j.s), 34)].map(p => [p[0] - 26, p[1]]), 5); plume(x, [plus(g, dir(j.s), 100), plus(plus(g, dir(j.s), 128), dir(j.s + 90), 30)], 5); };
  const queue = i => { const o = to(-24, 226 - i * 12), n = 6, p = []; for (let k = 0; k <= n; k++) { const s = k / n; p.push([o[0] - P.traine[0] * s * (i ? .82 : 1), o[1] - P.traine[1] * s + (18 + 60 * s) * s * Math.sin(P.vent * 2.4 - k * 1.05 + i * 1.6) + i * 40 * s]); }
    piece(x, membre(p, [[0, 18], [2, 32], [4.5, 38], [6, 30]]), i ? [PAL.echarpe[1], '#a83a35'] : PAL.echarpe, { lw, d: [2, -17] }); };
  // bras du fond, jambes, torse
  { const b = A.bras[1]; piece(x, membre([b.e, b.c, b.m], [[0, 34], [1, 27], [1.5, 28], [2, 19]]), [PAL.veste[1], PAL.veste[1]], { lw }); local(b.m, rad(-b.a), () => piece(x, lisse([[-20, -6], [18, -8], [27, 14], [20, 38], [-10, 40], [-25, 18]]), [PAL.peau[1], '#c9747a'], { lw })); }
  queue(1); jambe(1); queue(0);
  piece(x, lisse([[-44, 104], [48, 106], [56, 30], [58, -34], [-52, -40], [-50, 30]].map(p => to(...p))), PAL.noir, { lw, d: [10, -4] });
  jambe(0);
  piece(x, lisse([[-54, 34], [56, 34], [58, 6], [-58, 2]].map(p => to(...p))), PAL.bottes, { lw, d: [8, -8] });
  const veste = lisse([[-50, 210], [-16, 236], [40, 234], [70, 196], [76, 140], [62, 88, 1], [-56, 80, 1], [-66, 146]].map(p => to(p[0], p[1]).concat(p[2] ?? 0)));
  piece(x, veste, PAL.veste, { lw, d: [22, -10] });
  x.save(); x.clip(veste); x.fillStyle = PAL.creme[0]; x.fill(lisse([[-70, 98, 1], [80, 106, 1], [80, 80, 1], [-70, 72, 1]].map(p => to(...p).concat(1)))); x.fillStyle = PAL.creme[1]; x.fill(lisse([[-70, 98], [-14, 101], [-14, 76], [-70, 72]].map(p => to(...p).concat(1)))); x.restore();
  plume(x, [to(46, 232), to(56, 160), to(48, 90)], 6);
  // cou, tête, écharpe
  piece(x, membre([to(6, 212), A.tete], [[0, 26], [1, 24]]), [PAL.peau[1], PAL.peau[1]], { lw });
  local(A.tete, rad(P.tete), () => visage(x, P, lw));
  piece(x, lisse([[-52, 214], [-46, 252], [0, 262], [48, 254], [62, 226], [40, 200], [-14, 194]].map(p => to(...p))), PAL.echarpe, { lw, d: [6, -17] });
  plume(x, [to(-40, 232), to(4, 222), to(54, 236)], 6); plume(x, [to(-20, 206), to(16, 208), to(42, 216)], 4);
  // bras au gantelet
  const b = A.bras[0], G = P.gant; piece(x, membre([b.e, b.c], [[0, 42], [.5, 37], [1, 31]]), PAL.veste, { lw, d: [12, -8] });
  local(b.c, rad(90 - b.a), () => { x.scale(G, G); piece(x, lisse(CONTOUR_GANT), PAL.gant, { lw: lw / Math.sqrt(G), d: [6, -17], rebond: PAL.energie });
    plume(x, [[104, -44], [110, 0], [104, 40]], 7); for (const y of [-22, 0, 22]) plume(x, [[158, y], [180, y - 2], [199, y]], 5); plume(x, [[14, -34], [22, 0], [14, 32]], 6);
    x.fillStyle = PAL.encre; x.beginPath(); x.ellipse(62, -4, 24, 24, 0, 0, 7); x.fill(); x.fillStyle = PAL.energie; x.beginPath(); x.ellipse(62, -4, 17, 17, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(65, -8, 9, 9, 0, 0, 7); x.fill(); });
  const m = plus(b.c, dir(b.a), 130 * G); for (let i = 0; i < Math.round(P.energie * 9); i++) { const a = R() * 6.28, r = (60 + 60 * R()) * G; eclair(x, [m[0] + Math.cos(a) * 34 * G, m[1] + Math.sin(a) * 34 * G], [m[0] + Math.cos(a + .7) * r * (1 + P.energie), m[1] + Math.sin(a + .7) * r * (1 + P.energie)], 8, R); }
}

// ---------- décor peint ----------
export function peindreCiel(x, l, h) {
  const g = x.createLinearGradient(0, 0, 0, h); [[0, '#1d3f9e'], [.35, '#3f86dc'], [.62, '#8fd0f2'], [.8, '#ffe3c4'], [1, '#ffc9a0']].forEach(a => g.addColorStop(...a)); x.fillStyle = g; x.fillRect(0, 0, l, h);
  const r = hasard(7), nuage = (cx, cy, s) => { const p = new Path2D(), n = 26; for (let i = 0; i < n; i++) { const u = r() * 2 - 1, e = (1 - u * u), ry = s * (.13 + .2 * e * r()); p.moveTo(cx, cy); p.ellipse(cx + u * s * 1.15, cy - e * s * (.15 + 1.0 * r() ** 1.3), ry * 1.15, ry, 0, 0, 7); } p.rect(cx - s * 1.1, cy - s * .12, s * 2.2, s * .2);
    x.save(); x.fillStyle = '#8fa9dc'; x.fill(p); x.clip(p); x.translate(s * .05, -s * .08); x.fillStyle = '#cfdcf4'; x.fill(p); x.translate(s * .07, -s * .11); x.fillStyle = '#fffdf6'; x.fill(p); x.restore(); };
  for (let i = 0; i < 9; i++) nuage(l * (i + .3 + r() * .4) / 9, h * (.80 + .05 * r()), h * (.16 + .2 * r()));
  x.strokeStyle = '#ffffff'; for (let i = 0; i < 26; i++) { x.globalAlpha = .12 + .25 * r(); x.lineWidth = h * .003 * (1 + 3 * r()); const a = r() * l, b = h * r() * .4; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + l * .06, b - h * .02, a + l * .14, b - h * .01); x.stroke(); } x.globalAlpha = 1;
}
export const HERBE = ['#2f7f63', '#48a36a', '#86cf6c', '#d6ee8c'], ROCHE = ['#d9cfd6', '#7f7aa8'];

// ---------- effets ----------
export function dessinerImpact(x, age, avecEclats = false) { // origine : point de contact
  if (age < 0) return; const r = hasard(41), etoile = (R, n, creux, g) => { const q = hasard(g), p = new Path2D(); for (let i = 0; i < n * 2; i++) { const a = i / n / 2 * 6.283, e = R * (i % 2 ? creux : .65 + .6 * q()) * (Math.cos(a) > .2 ? 1.35 : 1); p[i ? 'lineTo' : 'moveTo'](Math.cos(a) * e, Math.sin(a) * e); } p.closePath(); return p; };
  const k = sortie(age / .45), im = Math.floor(age * 15);
  // fumée en boules cernées
  if (age > .12) { const F = []; for (let i = 0; i < 34; i++) { const a = r() * 6.283, v = .35 + .65 * r(), d = sortie((age - .1) / 1.1) * 1050 * v, s = (70 + 130 * r()) * Math.sin(Math.PI * borne((age - .08) / 1.75 * (.85 + .3 * r()) + .1)); if (s < 6) continue; const cx = Math.cos(a) * d + 200, cy = 470 - Math.abs(Math.sin(a)) * d * .62 - 110 * age * v, p = new Path2D(); for (let j = 0; j < 6; j++) { const b = j * 1.05 + a; p.moveTo(cx, cy); p.ellipse(cx + Math.cos(b) * s * .55, cy + Math.sin(b) * s * .5, s * .58, s * .54, 0, 0, 7); } F.push([p, s]); } x.lineWidth = 11; x.strokeStyle = '#6a4a86'; for (const [p] of F) x.stroke(p); for (const [p, s] of F) piece(x, p, PAL.fumee, { lw: 0, d: [s * .22, -s * .30] }); }
  // jet qui traverse la cible
  const j = 1 - doux(.35, .95, age); if (j > 0) for (const [c, e] of [[PAL.energie, 1], ['#fff', .6]]) { const q = hasard(90 + im), L = 1900 * k, w = 330 * j * e, p = new Path2D(); p.moveTo(-40, 0); for (let i = 1; i < 9; i++) p.lineTo(L * i / 9 + 60 * q(), -w * (.35 + .65 * i / 9) * (i % 2 ? 1.25 : .7)); p.lineTo(L * 1.1, 0); for (let i = 8; i > 0; i--) p.lineTo(L * i / 9 + 60 * q(), w * (.35 + .65 * i / 9) * (i % 2 ? .7 : 1.25)); p.closePath(); x.fillStyle = c; x.fill(p); }
  if (age < .5) { const R = 220 + 900 * k, vide = doux(.12, .5, age); for (const [c, e, g] of [[PAL.energie, 1, 3], ['#fff', .72, 4]]) { const p = etoile(R * e, 15, .42, g + im); if (vide > 0) p.addPath(etoile(R * vide * .98, 15, .55, g)); x.fillStyle = c; x.fill(p, 'evenodd'); } }
  // onde de choc : anneau écrasé, épais d'un côté
  if (age < 1) { const R = 1250 * sortie(age / .8), w = 80 * (1 - age); x.fillStyle = '#fff'; const p = new Path2D(); p.ellipse(0, 0, R * .36, R, .12, 0, 7); p.ellipse(w * .4, 0, Math.max(1, R * .36 - w * .7), Math.max(1, R - w), .12, 0, 7); x.fill(p, 'evenodd'); }
  if (age < 1.3) { const q = hasard(200 + im); for (let i = 0; i < 7; i++) { const a = q() * 6.283, d = 200 + 500 * k * q(); eclair(x, [Math.cos(a) * d, Math.sin(a) * d], [Math.cos(a) * (d + 380), Math.sin(a) * (d + 380)], 15 * (1.35 - age), q); } }
  if (avecEclats) for (let i = 0; i < 30; i++) { const a = -1.25 + 2.3 * r(), v = 500 + 1600 * r(), T = age, px = 160 + 260 * r() + Math.cos(a) * v * sortie(T / 1.6), py = -900 * r() + 250 + Math.sin(a) * v * .8 * T + 700 * T * T, s = 34 + 100 * r() ** 2, w = r() * 6 + T * (4 * r() - 2) * 2, p = []; for (let j = 0; j < 5; j++) { const b = w + j * 1.257, e = s * (j % 2 ? .55 : 1.2); p.push([px + Math.cos(b) * e, py + Math.sin(b) * e, 1]); } piece(x, lisse(p), i % 5 ? ['#7a52b8', PAL.cristal[1]] : [PAL.veine, '#a02878'], { lw: 5, d: [s * .3, -s * .3] }); }
}
// Lignes de vitesse en plein écran. genre : 'cote' (défilement) ou 'centre' (convergentes).
export function lignes(x, l, h, genre, force, graine, centre = [.5, .5], coul = '#fff') {
  const r = hasard(graine); x.fillStyle = coul;
  if (genre === 'cote') for (let i = 0; i < 34 * force; i++) { const v = r(), y = h * (v < .5 ? v * .62 : 1 - (1 - v) * .62), a = l * (r() * 1.4 - .4), n = l * (.3 + .8 * r()), w = h * (.0012 + .0035 * r()); x.globalAlpha = .35 + .5 * r(); x.beginPath(); x.moveTo(a, y); x.lineTo(a + n, y - w); x.lineTo(a + n * .9, y + w); x.fill(); }
  else for (let i = 0; i < 90 * force; i++) { const a = r() * 6.283, d = h * (.40 + .2 * r()) , w = .004 + .016 * r(), c = [centre[0] * l, centre[1] * h], D = h * 1.3; x.globalAlpha = .55 + .45 * r(); x.beginPath(); x.moveTo(c[0] + Math.cos(a) * d * .62, c[1] + Math.sin(a) * d); x.lineTo(c[0] + Math.cos(a - w) * D, c[1] + Math.sin(a - w) * D); x.lineTo(c[0] + Math.cos(a + w) * D, c[1] + Math.sin(a + w) * D); x.fill(); }
  x.globalAlpha = 1;
}

// ---------- chorégraphie : 3,7 s, trois plans, dessins tenus deux images ----------
export const T = { visage: 1.2, frappe: 1.9, choc: 65 / 30, fin: 3.7 };
export const course = { cuisse: [38, 22, -2, -32, -40, -10, 40, 56], genou: [16, 38, 30, 14, 58, 112, 106, 58] };
export const pose = o => ({ dos: 0, tete: 0, cuisse: [0, 0], genou: [5, 5], bras: [0, 0], coude: [10, 10], gant: 1.12, cri: 0, yeux: .8, energie: .4, traine: [420, 40], vent: 0, saut: 0, ...o });
export const POSES = {
  charge: pose({ dos: 6, tete: 4, cuisse: [-14, 26], genou: [10, 24], bras: [-12, -30], coude: [136, 40], yeux: .62, energie: 1, traine: [330, 150] }),
  arme: pose({ dos: 26, tete: 2, cuisse: [-6, 74], genou: [66, 92], bras: [-84, 58], coude: [30, 40], energie: 1, yeux: .7, traine: [360, 90] }),
  bond: pose({ dos: 52, tete: 22, cuisse: [-62, 40], genou: [22, 96], bras: [-108, 50], coude: [24, 30], energie: 1, cri: .7, traine: [560, 60], saut: 90 }),
  choc: pose({ dos: 38, tete: 14, cuisse: [-54, 64], genou: [4, 66], bras: [88, -62], coude: [2, 70], gant: 1.55, cri: 1, energie: 1, yeux: .85, traine: [600, 90] }),
  tenue: pose({ dos: 30, tete: 8, cuisse: [-50, 58], genou: [6, 58], bras: [84, -48], coude: [4, 60], gant: 1.4, cri: .5, energie: .5, traine: [430, 170] }),
};
const melange = (a, b, k) => Object.fromEntries(Object.keys(a).map(c => [c, Array.isArray(a[c]) ? a[c].map((v, i) => mix(v, b[c][i], k)) : mix(a[c], b[c], k)]));
export function choregraphie(t) {
  const im = Math.floor(t * 30 + .5), tq = Math.floor(im / 2) / 15, n = Math.round(tq * 15), v = tq * 5; // tq : animation « sur deux »
  const plan = im < T.visage * 30 ? 0 : im < T.frappe * 30 ? 1 : 2, age = (im - 65) / 30, imp = age < 0 ? 0 : [1, 1, 2, 2, 1, 1][im - 65] ?? 0; let P, x = 0;
  if (plan === 0) { const i = n % 8, j = (n + 4) % 8; P = pose({ dos: 27, tete: 6 + 2 * (n % 2), cuisse: [course.cuisse[i], course.cuisse[j]], genou: [course.genou[i], course.genou[j]], bras: [-58 + 6 * Math.sin(n * 1.57), 52 * Math.cos(j * .785 + Math.PI)], coude: [16, 82], saut: [0, 0, 16, 34][i % 4], energie: .35 + .4 * t, traine: [500, 100] }); x = -16 + 7.5 * t; }
  else if (plan === 1) { P = { ...POSES.charge }; P.yeux = tq < 1.5 ? .42 : .92; x = -5; }
  else { const a = tq; if (a < 2.0) { P = { ...POSES.arme }; x = -3.1; } else if (a < T.choc - .01) { P = melange(POSES.arme, POSES.bond, borne((a - 1.95) / .12)); x = mix(-3.1, -.55, borne((t - 1.98) / .17)); } else { P = melange(POSES.choc, POSES.tenue, doux(.35, 1.3, a - T.choc)); x = 0; } }
  P.vent = v; P.graine = 11 + n; P.cle = n;
  const y = (basPieds(P) + P.saut) / 500; // hauteur du bassin
  return { plan, P, x, y, age: Math.max(-1, imp ? .1 : Math.floor((im - 65) / 2) / 15), imp, n, tq, im };
}
// Point de contact du poing, en mètres.
export const CONTACT = (() => { const P = POSES.choc, b = articulations(P).bras[0]; return [(b.c[0] + 200 * P.gant) / 500, (basPieds(P) - b.c[1]) / 500]; })();
export const secousse = t => { t = Math.floor(t * 30 + .5) / 30; const a = t - T.choc; return a < 0 ? [0, 0] : [Math.sin(t * 91) * .16 * Math.exp(-a * 4.5), Math.cos(t * 77) * .13 * Math.exp(-a * 4.5)]; };
