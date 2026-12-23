// Cinq plans peints : la bourrasque, la course, le ravin, le saut, l'arrivée. Aucune 3D.
import { planPeint, toile, brosser, coup, forme, membre, nuage, rugueux, chemin, teinte } from '../../../modes/2d/peinture.js';
import { hasard, doux, mix, borne } from 'lanterne/outils.js';

const C = { peau: '#f0b58c', peauO: '#c9785f', cheveux: '#4a2338', cheveuxC: '#7a3448', veste: '#e4572e', vesteO: '#9c2f3a', short: '#2f3a68', shortO: '#1d2347', sac: '#c08a3e', sacO: '#86572a', chaussure: '#f4ead6', chaussureO: '#b9a98f', lettre: '#fff3dc', sceau: '#c62f3b' };
const degrade = (a, b) => { const A = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), B = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return u => '#' + A.map((v, i) => Math.round(mix(v, B[i], borne(u, 0, 1))).toString(16).padStart(2, '0')).join(''); };

function ciel() {
  const [c, x] = toile(1500, 2300), g = degrade('#3d5a9e', '#9bb8d8'), g2 = degrade('#9bb8d8', '#ffd9a0');
  const col = v => v < .45 ? g(v / .45) : g2((v - .45) / .4);
  for (let i = 0; i < 46; i++) { x.fillStyle = col(i / 46); x.fillRect(0, i * 50, 1500, 52); }
  brosser(x, 0, 0, 1500, 2300, (u, v) => col(v), { n: 1500, long: 210, larg: 56, angle: -.12, ecart: .25, graine: 5, alpha: .85 });
  nuage(x, 380, 700, 760, '#fff1d6', '#f2bfa6', '#9d8bb8', 11); nuage(x, 1150, 420, 560, '#f6ecdf', '#d9b9bd', '#7f86b8', 23); nuage(x, 1050, 1060, 820, '#ffe2b0', '#f09f86', '#a9789f', 31); nuage(x, 200, 1250, 620, '#ffd9a6', '#e88f80', '#9b6f98', 47);
  return c;
}
function monts() {
  const [c, x] = toile(2400, 900), r = hasard(8);
  for (const [y, coul, lum, amp, g] of [[330, '#7b7fb5', '#c9a6c0', 210, 1], [470, '#5d6a9e', '#a98aa8', 150, 2]]) {
    const pts = [[0, 900]]; for (let a = 0; a <= 2400; a += 200) pts.push([a, y - r() * amp], [a + 100, y + 40]); pts.push([2400, 900]);
    forme(x, pts, coul, { graine: g, amp: 9, traces: 130, angle: 1.05, larg: 40 });
    for (let i = 1; i < pts.length - 2; i += 2) forme(x, [pts[i], [pts[i][0] - 85, pts[i][1] + 120], [pts[i][0] - 12, pts[i][1] + 88]], lum, { graine: g * 31 + i, amp: 7, traces: 5 });
  }
  return c;
}
function arbre(x, a, b, t, g) {
  const r = hasard(g);
  membre(x, [a, b], [a + 8 * t, b - 150 * t], 34 * t, 16 * t, '#5a3348');
  for (const [coul, dy, k] of [['#24504f', 0, 1], ['#3d7a5a', -26, .78], ['#8cab5c', -52, .48], ['#d8c86a', -66, .22]])
    for (let i = 0; i < 90 * k; i++) { const q = r() * 6.283, d = Math.sqrt(r()) * 105 * t * k; coup(x, a + 8 * t + Math.cos(q) * d - (1 - k) * 30 * t, b - 190 * t + dy * t + Math.sin(q) * d * 1.05, 38 * t * (.5 + r()), 20 * t, -.6 + r() * .5, coul, r); }
}
// Prairie : le bord haut est à y = 260 (le personnage marche sur cette ligne, à peu près).
function prairie(graine, l, { coul = '#6f9a4f', haut = '#b7bd58', bas = '#2f5a4c', arbres = true, bord = null } = {}) {
  const [c, x] = toile(l, 900), r = hasard(graine), pts = [[0, 900]];
  for (let a = 0; a <= l; a += 160) pts.push([a, 260 + Math.sin(a * .004 + graine) * 26]); pts.push([l, 900]);
  if (arbres) for (let i = 0; i < l / 420; i++) arbre(x, 120 + i * 420 + r() * 200, 300, .5 + r() * .28, graine * 100 + i);
  forme(x, pts, coul, { graine, amp: 7, traces: 0 });
  x.save(); chemin(x, pts); x.clip();
  const g1 = degrade(haut, coul), g2 = degrade(coul, bas);
  brosser(x, 0, 230, l, 670, (u, v) => v < .3 ? g1(v / .3) : g2((v - .3) / .6), { n: l * .55, long: 90, larg: 26, angle: -.2, ecart: .4, graine: graine + 1 });
  x.restore();
  for (let i = 0; i < l * .9; i++) { const a = r() * l, p = r(), y = 265 + Math.sin(a * .004 + graine) * 26 + p * p * 620, h = 18 + p * 60; coup(x, a, y - h * .4, h, 4 + p * 7, -1.57 + .25 + (r() - .5) * .7, p < .25 ? haut : p < .7 ? '#8fae4e' : bas, r); }
  for (let i = 0; i < l * .07; i++) { const a = r() * l, p = r(), y = 290 + p * 520; for (let k = 0; k < 3; k++) coup(x, a + (r() - .5) * 9, y + (r() - .5) * 7, 10 + p * 14, 8 + p * 9, r() * 3, i % 3 ? '#e8603c' : '#fbe8b0', r); }
  return c;
}
function falaise(sens) { // bord de ravin ; sens 1 : le vide est à droite
  const [c, x] = toile(900, 1500);
  const P = (pts) => pts.map(([a, b]) => [sens > 0 ? a : 900 - a, b]);
  forme(x, P([[0, 300], [620, 268], [690, 330], [640, 520], [700, 760], [590, 1000], [640, 1500], [0, 1500]]), '#8a5261', { graine: 12, amp: 14, traces: 90, angle: 1.5, larg: 44 });
  forme(x, P([[380, 300], [660, 300], [610, 520], [660, 760], [540, 1010], [580, 1500], [430, 1500], [470, 900], [410, 620]]), '#5d3552', { graine: 14, amp: 16, traces: 40, angle: 1.55, larg: 30 });
  forme(x, P([[0, 270], [600, 240], [700, 300], [660, 372], [520, 352], [470, 420], [380, 360], [200, 372], [0, 360]]), '#7fa24e', { graine: 16, amp: 10, traces: 40, angle: -.2, larg: 26 });
  const r = hasard(18); for (let i = 0; i < 260; i++) { const a = r() * 640; coup(x, sens > 0 ? a : 900 - a, 280 - a * .05 + r() * 40, 20 + r() * 30, 6, -1.4 + (r() - .5), r() < .5 ? '#c4c45c' : '#5f8a45', r); }
  return c;
}
// Jambe à deux os : retourne le genou. s = +1 pour plier vers l'avant.
function genou(h, p, l1, l2, s) { let dx = p[0] - h[0], dy = p[1] - h[1], d = Math.min(Math.hypot(dx, dy), l1 + l2 - 1); const a = Math.atan2(dy, dx), b = Math.acos(borne((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); return [h[0] + Math.cos(a - b * s) * l1, h[1] + Math.sin(a - b * s) * l1]; }

function lettre(x, a, b, s, ang, flip = 1) {
  x.save(); x.translate(a, b); x.rotate(ang); x.scale(s, s * (.45 + .55 * Math.abs(flip)));
  forme(x, [[-62, -40], [62, -40], [62, 40], [-62, 40]], C.lettre, { graine: 41, amp: 1.5, traces: 6, larg: 14, angle: .2 });
  forme(x, [[-62, -40], [62, -40], [0, 8]], '#e9d3b0', { graine: 42, amp: 1.5, traces: 3 });
  forme(x, [[-14, -4], [0, -15], [14, -4], [9, 13], [-9, 13]], C.sceau, { graine: 43, amp: 2, traces: 2 });
  x.restore();
}
function tete(x, a, b, s, { vent = 0, oeil = 1, bouche = 0, incline = 0, t = 0 } = {}) {
  x.save(); x.translate(a, b); x.rotate(incline); x.scale(s, s);
  const m = k => Math.sin(t * 11 + k * 1.7) * 7 * vent;
  forme(x, [[-10, -76], [-70, -66], [-128 - 45 * vent, -30 + m(1)], [-104 - 20 * vent, -18], [-150 - 55 * vent, 18 + m(2)], [-100, 14], [-124 - 30 * vent, 62 + m(3)], [-72, 40], [-66, 78 + m(4)], [-30, 40], [20, -10]], C.cheveux, { graine: 51, amp: 3, traces: 16, angle: .3, larg: 12 });
  membre(x, [-6, 40], [-10, 96], 34, 36, C.peauO, { graine: 52 });
  forme(x, [[-52, -42], [-8, -66], [40, -50], [56, -12], [52, 2], [66, 16], [52, 24], [50, 44], [28, 66], [-10, 62], [-42, 34], [-56, 0]], C.peau, { graine: 53, amp: 1.2, traces: 5, ombre: teinte(C.peauO, 0, .0), larg: 18 });
  forme(x, [[-42, 34], [-10, 62], [28, 66], [8, 46], [-14, 40], [-30, 6], [-52, -10], [-56, 0]], C.peauO, { graine: 54, amp: 1.5, traces: 2 });
  forme(x, [[-62, -12], [-60, -58], [-20, -84], [30, -78], [62, -46], [66, -20], [40, -36], [30, -18], [14, -44], [-4, -26], [-14, -46], [-30, -6], [-40, 18]], C.cheveux, { graine: 55, amp: 2.5, traces: 10, angle: .5, larg: 11 });
  forme(x, [[-40, -68], [-6, -78], [30, -70], [6, -64], [-22, -56]], C.cheveuxC, { graine: 56, amp: 3, traces: 3 });
  forme(x, [[-66, -26], [-50, -76], [0, -92], [46, -76], [60, -52], [96, -48], [94, -36], [52, -34], [20, -52], [-30, -46]], C.veste, { graine: 57, amp: 1.5, traces: 6, larg: 12 }); // casquette
  forme(x, [[52, -36], [94, -36], [96, -46], [60, -52], [20, -54], [-30, -46], [20, -46]], C.vesteO, { graine: 58, amp: 1.2, traces: 2 });
  if (oeil > .25) { forme(x, [[24, -8], [40, -10], [42, 8], [28, 10]], '#2a1530', { graine: 59, amp: .8, traces: 0 }); x.fillStyle = '#fff6e8'; x.beginPath(); x.arc(37, -4, 3.6, 0, 7); x.fill(); }
  else { x.strokeStyle = '#2a1530'; x.lineWidth = 5; x.beginPath(); x.moveTo(20, 2); x.quadraticCurveTo(32, -10, 46, 2); x.stroke(); }
  x.strokeStyle = '#2a1530'; x.lineWidth = 5; x.beginPath(); x.moveTo(20, -20 - bouche * 4); x.quadraticCurveTo(34, -28, 48, -18 - (1 - bouche) * 2); x.stroke();
  if (bouche > .5) forme(x, [[30, 34], [52, 32], [46, 48], [34, 46]], '#7b2638', { graine: 60, amp: 1, traces: 0 });
  else { x.strokeStyle = '#8a3a48'; x.lineWidth = 4.5; x.beginPath(); x.moveTo(34, 37); x.quadraticCurveTo(43, 43, 52, 35); x.stroke(); }
  x.fillStyle = 'rgba(226,90,80,.35)'; x.beginPath(); x.ellipse(24, 24, 15, 9, 0, 0, 7); x.fill();
  x.restore();
}
// Corps entier de profil, pieds posés vers y = 0, face à droite.
// P : { bassin:[x,y], buste: angle, pieds:[[x,y],[x,y]], mains:[[x,y],[x,y]], vent, t }
function fille(x, P) {
  const { bassin: B, buste } = P, ep = [B[0] + Math.sin(buste) * 150, B[1] - Math.cos(buste) * 150];
  const jambe = (i, o) => { const pied = P.pieds[i], hanche = [B[0] + (i ? 14 : -10), B[1]], k = genou(hanche, pied, 118, 122, 1);
    membre(x, hanche, k, 66, 40, o ? C.shortO : C.short, { graine: 61 + i }); membre(x, [mix(hanche[0], k[0], .7), mix(hanche[1], k[1], .7)], k, 38, 34, o ? C.peauO : C.peau, { graine: 63 + i }); membre(x, k, pied, 36, 24, o ? C.peauO : C.peau, { graine: 65 + i });
    const ang = Math.atan2(pied[1] - k[1], pied[0] - k[0]) - 1.45; x.save(); x.translate(pied[0], pied[1]); x.rotate(borne(ang, -.7, 1));
    forme(x, [[-20, -18], [14, -20], [50, -2], [52, 14], [-20, 16]], o ? C.chaussureO : C.chaussure, { graine: 67 + i, amp: 1.5, traces: 4 }); forme(x, [[-20, 8], [52, 8], [52, 17], [-20, 18]], C.vesteO, { graine: 69, amp: 1, traces: 0 }); x.restore(); };
  const bras = (i, o) => { const main = P.mains[i], d = [ep[0] + (i ? 8 : -14), ep[1] + 24], k = genou(d, main, 88, 84, -1);
    membre(x, d, k, 46, 32, o ? C.vesteO : C.veste, { graine: 71 + i }); membre(x, k, main, 27, 20, o ? C.peauO : C.peau, { graine: 73 + i });
    forme(x, Array.from({ length: 8 }, (_, j) => [main[0] + Math.cos(j * .785) * 17, main[1] + Math.sin(j * .785) * 14]), o ? C.peauO : C.peau, { graine: 75, amp: 1.5, traces: 0 }); };
  bras(0, true); jambe(0, true);
  const n = (p, d, h) => [p[0] + Math.cos(buste) * d + Math.sin(buste) * h, p[1] + Math.sin(buste) * d - Math.cos(buste) * h];
  jambe(1, false);
  forme(x, [n(B, -52, -16), n(B, 46, -10), n(B, 40, 70), n(B, 52, 130), n(B, 24, 172), n(B, -30, 170), n(B, -58, 120), n(B, -52 - 26 * P.vent, 20 + Math.sin(P.t * 12) * 6 * P.vent)], C.veste, { graine: 77, amp: 2.5, traces: 26, angle: buste + 1.5, larg: 15, ombre: teinte(C.vesteO, 0, .92) });
  x.strokeStyle = C.sacO; x.lineWidth = 17; x.lineCap = 'round'; x.beginPath(); x.moveTo(...n(B, 8, 164)); x.lineTo(...n(B, -42, 14)); x.stroke();
  const sac = n(B, -62, 2 + Math.sin(P.t * 12 + 1) * 9 * P.vent);
  forme(x, [[sac[0] - 48, sac[1] - 30], [sac[0] + 30, sac[1] - 36], [sac[0] + 38, sac[1] + 40], [sac[0] - 40, sac[1] + 46]], C.sac, { graine: 78, amp: 3, traces: 9, ombre: teinte(C.sacO, 0, .9) });
  forme(x, [[sac[0] - 52, sac[1] - 34], [sac[0] + 34, sac[1] - 40], [sac[0] + 28, sac[1] - 6], [sac[0] - 8, sac[1] + 6], [sac[0] - 46, sac[1] - 2]], C.sacO, { graine: 79, amp: 2.5, traces: 4 });
  tete(x, ...n(B, 8, 244), 1.12, { vent: P.vent, t: P.t, incline: buste * .35, bouche: P.bouche ?? 0, oeil: P.oeil ?? 1 });
  bras(1, false);
}
function course(t, v = 1) {
  const f = t * 2.6 * v, pied = k => { const a = (f + k) % 1; return a < .45 ? [mix(120, -110, a / .45), 0] : [mix(-110, 120, doux(.45, 1, a)), -Math.sin((a - .45) / .55 * 3.1416) * 120]; };
  const saut = -Math.abs(Math.sin(f * 6.283)) * 22, bal = Math.sin(f * 6.283);
  return { bassin: [0, -212 + saut], buste: .3, pieds: [pied(.5), pied(0)], mains: [[40 + bal * 120, -250 + saut - Math.abs(bal) * 20], [40 - bal * 120, -250 + saut]], vent: 1, t, bouche: 1 };
}
// traits de vent peints
function vent(x, t, n, force, L, H) {
  const r = hasard(314);
  for (let i = 0; i < n; i++) { const y = r() * H, l = 120 + r() * 340, a = ((r() * (L + 900) + t * (900 + r() * 900)) % (L + 900)) - 450, s = hasard(1000 + i);
    coup(x, a, y + Math.sin(a * .006 + i) * 30, l, 5 + r() * 9, -.06 + Math.sin(a * .006 + i) * .18, '#fff6e2', s, force * (.25 + .4 * r())); }
}
function petales(x, t, L, H, n = 46) {
  const r = hasard(77);
  for (let i = 0; i < n; i++) { const v = 250 + r() * 500, a = ((r() * L + t * v) % (L + 80)) - 40, y = r() * H + Math.sin(t * (2 + r() * 3) + i) * 50; coup(x, a, y, 14 + r() * 16, 8 + r() * 8, t * (3 + r() * 4) + i, i % 3 ? '#f0764a' : '#fbe3a0', hasard(2000 + i), .95); }
}
const pose = (x, img, ox, oy, k = 1) => x.drawImage(img, ox, oy, img.width * k, img.height * k);
const boucle = (x, img, dx, y, L) => { const l = img.width; let a = -((dx % l) + l) % l; for (; a < L; a += l - 2) x.drawImage(img, a, y); };

export async function creer(ctx) {
  const CIEL = ciel(), MONTS = monts(), LOIN = prairie(3, 2400, { coul: '#6d9470', haut: '#c4b96a', bas: '#3f6a68' }), SOL = prairie(5, 2400, { arbres: false }), DEVANT = prairie(9, 2400, { coul: '#3d6a46', haut: '#7d9c48', bas: '#1f3f3a', arbres: false }), BORD = falaise(1), FACE = falaise(-1);
  const gros = (x, t) => { // 1 : la bourrasque
    const z = 1 + .06 * t / 2, part = doux(1.05, 2, t);
    x.save(); x.translate(540, 960); x.scale(z, z); x.translate(-540, -960);
    pose(x, CIEL, -200, -250); pose(x, MONTS, -700 - t * 8, 760, 1); x.drawImage(LOIN, -500 - t * 16, 1060, 2400 * 1.15, 900 * 1.15);
    const sx = 2.5; x.save(); x.translate(330, 2460); x.scale(sx, sx);
    const tend = doux(1.05, 1.4, t);
    fille(x, { bassin: [0, -212], buste: .04 + .16 * tend, pieds: [[-34, 0], [34, 0]], mains: [[-30, -185], [mix(112, 165, tend), mix(-300, -350, tend)]], vent: .12 + .88 * doux(.8, 1.3, t), t, oeil: (t > .55 && t < .68) ? 0 : 1, bouche: t > 1.2 ? 1 : 0 });
    x.restore();
    const lx = mix(330 + 118 * sx, 1500, part * part), ly = mix(2460 - 305 * sx, 520, part) + Math.sin(part * 8) * 90 * part;
    lettre(x, lx, ly, 1.7 - .6 * part, -.15 + part * 5, Math.cos(part * 13));
    x.restore(); vent(x, t, 40, doux(.7, 1.2, t), 1080, 1920); petales(x, t, 1080, 1920, 14 + Math.round(30 * doux(.9, 1.3, t)));
  };
  const courir = (x, t) => { // 2 : la course, caméra qui suit
    const d = t * 700;
    pose(x, CIEL, -120 - t * 14, -300); pose(x, MONTS, -300 - d * .08, 780); boucle(x, LOIN, d * .3, 990, 1080); boucle(x, SOL, d, 1230, 1080);
    x.save(); x.translate(430 + Math.sin(t * 1.4) * 40, 1540); x.scale(1.45, 1.45); fille(x, course(t)); x.restore();
    lettre(x, 900 + Math.sin(t * 3.1) * 80, 850 + Math.sin(t * 4.7) * 130, 1.05, Math.sin(t * 5) * .8, Math.cos(t * 9));
    boucle(x, DEVANT, d * 1.9, 1620, 1080); vent(x, t, 26, .8, 1080, 1920); petales(x, t, 1080, 1920);
  };
  const ravin = (x, t) => { // 3 : le ravin apparaît
    const k = doux(0, 1.5, t), z = mix(1.28, .96, k);
    x.save(); x.translate(540, 1100); x.scale(z, z); x.translate(-540 - 90 * k, -1100);
    pose(x, CIEL, -250, -330); pose(x, MONTS, -900, 860); x.globalAlpha = .9; x.drawImage(LOIN, -600, 1420, 2400 * .8, 900 * .8); x.globalAlpha = 1;
    pose(x, BORD, -330, 950); pose(x, FACE, 700, 930);
    const a = mix(-60, 300, doux(0, 1.1, t)); x.save(); x.translate(a, 1228); x.scale(.82, .82); fille(x, t < 1.05 ? course(t) : { bassin: [-20, -195], buste: -.16, pieds: [[20, 0], [92, 0]], mains: [[-110, -300], [-60, -330]], vent: .5, t, bouche: 1 }); x.restore();
    lettre(x, mix(520, 830, k), 760 + Math.sin(t * 4) * 70, .75, Math.sin(t * 5), Math.cos(t * 8));
    x.restore(); vent(x, t, 20, .7, 1080, 1920); petales(x, t, 1080, 1920, 30);
  };
  const saut = (x, t) => { // 4 : le saut, ralenti au sommet
    const u = t < .5 ? t * .75 : t < 1.6 ? .375 + (t - .5) * .22 : .617 + (t - 1.6) * .9, monte = Math.sin(borne(u, 0, 1) * 3.1416);
    pose(x, CIEL, -100 - t * 40, -130 - 140 * monte); pose(x, MONTS, -500 - t * 120, 1250 + 160 * monte);
    const r = hasard(5); for (let i = 0; i < 9; i++) nuage(x, ((r() * 1900 - t * 420 - 200) % 1900 + 1900) % 1900 - 300, 1650 + r() * 260 + 120 * monte, 380 + r() * 260, '#ffe8c6', '#eaa592', '#8d74a4', 60 + i);
    const a = mix(260, 640, u), b = 1360 - 300 * monte, attrape = doux(.55, 1.05, t);
    x.save(); x.translate(a, b); x.rotate(mix(.1, -.16, u)); x.scale(1.9, 1.9); x.translate(0, 100);
    fille(x, { bassin: [0, -212], buste: mix(.5, .12, attrape), pieds: [[-190 + 40 * u, -110], [mix(40, 120, attrape), mix(-10, -90, attrape)]], mains: [[-170, -330], [mix(70, 160, attrape), mix(-300, -440, attrape)]], vent: 1, t, bouche: 1, oeil: 1 });
    x.restore();
    const main = [a + 300 * 1, b - 560], lx = t < 1.05 ? mix(980, a + 318, attrape) : a + 318, ly = t < 1.05 ? mix(420, b - 440, attrape) : b - 440;
    lettre(x, lx, ly, 1.35, t < 1.05 ? t * 6 : -.35, t < 1.05 ? Math.cos(t * 9) : 1);
    if (t > 1.02 && t < 1.55) { const k = (t - 1.02) / .53, q = hasard(8); for (let i = 0; i < 16; i++) { const g = i / 16 * 6.283; coup(x, lx + Math.cos(g) * (90 + 190 * k), ly + Math.sin(g) * (90 + 190 * k), 90 * (1 - k), 14 * (1 - k) + 2, g, '#fff3c4', q, 1 - k); } }
    vent(x, t, 34, .9, 1080, 1920); petales(x, t, 1080, 1920, 36);
  };
  const arrivee = (x, t) => { // 5 : elle atterrit et serre la lettre
    const sol = doux(0, .28, t), choc = t > .28 ? Math.exp(-(t - .28) * 7) * Math.sin((t - .28) * 18) : 0, z = mix(1.12, 1, doux(0, 1.7, t));
    x.save(); x.translate(540, 1100); x.scale(z, z); x.translate(-540, -1100);
    pose(x, CIEL, -250, -200); const g = x.createRadialGradient(760, 1080, 20, 760, 1080, 620); g.addColorStop(0, 'rgba(255,236,170,.95)'); g.addColorStop(.18, 'rgba(255,200,120,.55)'); g.addColorStop(1, 'rgba(255,160,90,0)'); x.fillStyle = g; x.fillRect(-200, 300, 1500, 1500);
    pose(x, MONTS, -1100, 850); x.drawImage(LOIN, -900, 1130, 2400, 900); pose(x, SOL, -600, 1330);
    const fle = Math.max(0, choc) * 60 + (t > .28 && t < .6 ? 46 * (1 - (t - .28) / .32) : 0), calme = doux(.6, 1.1, t);
    x.save(); x.translate(470, mix(1250, 1660, sol * sol)); x.scale(1.35, 1.35);
    fille(x, { bassin: [0, -212 + fle], buste: mix(.3, .02, calme), pieds: [[mix(-110, -44, calme), 0], [mix(100, 40, calme), 0]], mains: [[mix(-140, 30, calme), mix(-300, -262, calme)], [mix(150, 62, calme), mix(-330, -276, calme)]], vent: 1 - .7 * calme, t, oeil: t > 1.0 ? 0 : 1, bouche: t < .7 ? 1 : 0 });
    if (calme > .6) lettre(x, 62, -282, .82, -.22);
    else lettre(x, mix(150, 62, calme), mix(-330, -282, calme), .82, -.22);
    x.restore();
    if (t > .28 && t < .95) { const k = (t - .28) / .67, q = hasard(21); for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1; coup(x, 480 + s * (60 + q() * 300 * k), 1665 - q() * 120 * k, 70 * (1 - k) + 8, 30 * (1 - k) + 3, s * .5, '#e9d9a0', q, .8 * (1 - k)); } }
    pose(x, DEVANT, -300, 1700);
    x.restore(); petales(x, t * .5, 1080, 1920, 34); vent(x, t, 12, .45, 1080, 1920);
  };
  const PLANS = [[0, gros], [2.1, courir], [4.6, ravin], [6.2, saut], [8.3, arrivee]];
  return planPeint(ctx, (x, t) => { let i = PLANS.length - 1; while (t < PLANS[i][0]) i--; const [d, f] = PLANS[i]; f(x, Math.max(0, t - d)); });
}
