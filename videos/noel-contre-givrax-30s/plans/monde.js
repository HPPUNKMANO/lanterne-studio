// Le monde complet, construit une seule fois et partagé par tous les plans. maj(ta) : ta = temps d'action.
import * as THREE from 'three';
import { creerAmbiance } from 'lanterne/matieres.js';
import { hasard, borne, doux, mix, sortie } from 'lanterne/outils.js';
import { creerNoel } from './noel.js';
import { creerGivrax, cristal, pic } from './givrax.js';
import { matSculpt, V3 } from './rig.js';
import { creerDecor, SAPIN, T_OR, T_SAPIN } from './decor.js';
import { NOEL, GIVRAX, lire } from './jeu.js';
import { Gerbes, Traits, Eclats, Rayon, ondes, bouclier, OR, VIO, GIVRE, NEIGE, BLANC } from './effets.js';
import { CUT, DT, B, ancien, neuf as versNeuf, SOUFFLE_FEU, LANCER, GEL, DEGEL } from './temps.js';
import { creerImpacts } from './impacts.js';
import { matiere } from 'lanterne/matieres.js';

let unique = null;
export const monde = ctx => unique ??= construire(ctx);
export const LUNE = [-.52, .50, -.70];
const cloche = (t, a, b, c, d) => doux(a, b, t) * (1 - doux(c, d, t));

async function construire(ctx) {
  const scene = new THREE.Scene(), amb = creerAmbiance({ densite: .0075, absorbe: [.004, .003, .002], bas: '#101a3a', haut: '#141d44', halo: '#24305e', soleil: LUNE });
  Object.assign(amb, { uAube: { value: 0 }, uOrage: { value: 0 }, uGel: { value: 0 }, uOnde: { value: 0 }, uGivre: { value: 0 }, uBrule: { value: 0 }, uBrT: { value: 0 }, uPlaie: { value: V3(0, -9, 0) }, uPlaieB: { value: V3(0, -9, 0) } });
  let decal = null; const neuf = t => decal === null ? versNeuf(t) : t + decal; // le décor garde l'ancienne horloge, les corps la nouvelle
  const [N, G, D] = [await creerNoel(ctx, amb), await creerGivrax(ctx, amb), await creerDecor({ ...ctx, lune: LUNE }, amb)];
  scene.add(N.groupe, G.groupe, D.groupe);
  const envi = (aube, orage) => { amb.uAube.value = aube; amb.uOrage.value = orage; const s = new THREE.Scene(); s.add(D.ciel.clone()); const b = new THREE.Mesh(new THREE.CircleGeometry(300, 32).rotateX(-Math.PI / 2).translate(0, -6, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(aube ? '#6d5a66' : '#3a4670').multiplyScalar(.5) })); s.add(b); return ctx.moteur.environnement(s); };
  const envNuit = envi(0, .6), envOr = envi(1, 0);

  // lumières
  const lune = new THREE.DirectionalLight('#a9c1ff', 2.6); lune.castShadow = true; lune.shadow.mapSize.set(2048, 2048); lune.shadow.bias = -.0004; lune.shadow.normalBias = .02; Object.assign(lune.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 60 }); scene.add(lune, lune.target);
  const appoint = new THREE.DirectionalLight('#5a68c8', .7); scene.add(appoint, appoint.target);
  const P = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#fff', 0, 0, 1.8); scene.add(l); return l; });

  // ---- jeu ----
  const tremble = (t, k, g) => Math.sin(t * 61 + g) * Math.sin(t * 43 + g * 2) * k;
  const effort = t => cloche(t, 18.3, 18.5, 22.3, 22.5) * (.6 + .9 * doux(20, 21.2, t));
  const poseNr = t => { const p = lire(NOEL, t); const e = effort(ancien(t)) * .012 + .010 * cloche(t, GEL + .5, GEL + .8, DEGEL - .05, DEGEL), r = Math.sin(t * 2.1); p.s[0] += .012 * r; p.b[1] += .004 * r; for (const [c, g] of [['mg', 1], ['md', 5]]) { p[c][1] += .008 * Math.sin(t * 2.1 + .5) + tremble(t, e, g); p[c][0] += tremble(t, e, g + 9); } p.h[0] += tremble(t, e, 3) * .8;
    // clignement
    for (const b of [6.7, versNeuf(26.15)]) p.f[2] = Math.max(p.f[2], Math.max(0, 1 - Math.abs(t - b) / .09)); return p; };
  const poseN = t => poseNr(neuf(t));
  const poseGr = t => { const p = lire(GIVRAX, t); const e = effort(ancien(t)) * .012 + cloche(t, 10.6, 11, 12, 12.4) * .012 + cloche(t, 15.8, 16.2, SOUFFLE_FEU - .2, SOUFFLE_FEU) * .014, r = Math.sin(t * 1.5); p.s[0] += .018 * r; p.h[1] += .025 * Math.sin(t * .9); for (const [c, g] of [['mg', 2], ['md', 7]]) { p[c][1] += .02 * Math.sin(t * 1.5 + g) + tremble(t, e, g); p[c][9] += .12 * Math.sin(t * 2.3 + g) * (1 - Math.min(1, effort(ancien(t)))); } for (const b of [6.2]) p.f[2] = Math.max(p.f[2], Math.max(0, 1 - Math.abs(t - b) / .09)); return p; };
  const poseG = t => poseGr(neuf(t));
  const Z = V3(), tN = t => { N.corps.poser(poseN(t)); return N.rig.os.tete.p.clone(); }, tG = t => { G.corps.poser(poseG(t)); };
  const saut = (a, b) => (a.distanceTo(b) > 1.6 ? Z : a.clone().sub(b));
  const poserN = (t, souple) => { let v = [Z, Z, Z]; if (souple) { const p0 = tN(t); v = [.07, .14, .22].map(d => saut(p0, tN(t - d)).multiplyScalar(1)); } N.corps.poser(poseN(t)); const a = V3(.03 * Math.sin(t * 3.1), 0, .035 * Math.sin(t * 2.3 + 1)); const w = v.map((q, i) => q.clone().addScaledVector(a, i + 1)); for (const q of w) if (q.length() > .9) q.setLength(.9); N.corps.souple(['bonnet1', 'bonnet2', 'bonnet3'], ['tete', 'tete'], 0, w, -1.9); N.corps.souple(['barbe1', 'barbe2', 'barbe3'], ['machoire', 'torse'], .45, w, -1.1); };
  const rafale = (t, x, z, liste) => { let X = 0, Y = 0, Zz = 0; for (const [t0, px, pz, f, c = .35] of liste) { const T = t - t0; if (T < 0 || T > c) continue; const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz) + .3, k = f * (1 - T / c) / (1 + d * .35); X += dx / d * k; Zz += dz / d * k; Y += k * .5; } return [X, Y, Zz]; };
  const souffles = [[.64, -3.1, 0, 60], [4.62, 2.9, 0, 60], [12.95, 1.5, 0, 34], [15.24, -2.2, 0, 40], [15.7, -2.5, 0, 60], [18.35, -.6, 0, 50, .5], [21.45, 1.2, 0, 40, .5], [22.5, -3.4, 0, 70, .5], [23.98, -4.5, 0, 80, .4]];
  const soufflesR = [...souffles.map(([t, ...r]) => [versNeuf(t), ...r]), [SOUFFLE_FEU, -4.6, 0, 50], [GEL, 1.9, 0, 70, .5], [DEGEL, 3.6, 0, 45]];
  const vent = (tr, x, y, z, q) => { const t = ancien(tr); const f = 1 + .8 * Math.sin(tr * 1.3 + x * .5), r = rafale(tr, x, z, soufflesR), c = cloche(t, 18.3, 18.6, 22.3, 22.6) * (x > 0 ? 9 : -9) * (.7 + .5 * Math.sin(t * 17 + q)), m = cloche(t, 10, 10.6, 12.2, 12.6) * 6 + cloche(t, 16.9, 17.4, 18.1, 18.3) * 6; return [r[0] + c + 1.2 * Math.sin(tr * 2.7 + z * 3), r[1] + m * (.5 + .5 * Math.sin(t * 9 + q * .7)) + 1.2 * Math.max(0, Math.sin(tr * 3 + q)), r[2] - 3.2 * f + 1.6 * Math.sin(tr * 3.7 + x * 4 + y * 2)]; };
  const majN = N.habille(t => N.corps.poser(poseNr(t)), 3.9, 30.3 + DT, vent), majG = G.habille(t => G.corps.poser(poseGr(t)), 0, 24.2 + DT, vent);

  // points remarquables (pose seule, sans tissu)
  const paume = (P0, c, u = .09, n = .05) => { const M = P0.corps.M, k = c === 'G' ? 1 : -1, q = P0.corps.local(u, 0, n); return P0.rig.point('main' + c, V3(q[0] * k, q[1], q[2])); };
  const milieu = (P0, n = .1) => paume(P0, 'G', .09, n).add(paume(P0, 'D', .09, n)).multiplyScalar(.5);
  const ptN = t => { N.corps.poser(poseN(t)); return milieu(N, .12); }, ptG = t => { G.corps.poser(poseG(t)); return milieu(G, .14); };
  const os = (P0, n) => P0.rig.os[n].p;

  // ---- collision des rayons ----
  const choc = t => t < 19.4 ? mix(-.6, -.35, doux(18.4, 19.4, t)) + .1 * Math.sin(t * 7) : t < 21.35 ? mix(-.35, 1.45, doux(19.4, 21.0, t)) + .05 * Math.sin(t * 9) : mix(1.45, -3.35, borne((t - 21.35) / 1.1) ** 2.2);
  // javelots de glace
  const h = hasard(77), jav = Array.from({ length: 7 }, (_, i) => { const a = (i - 3) * .42, dep = V3(-3.35 - .25 * Math.abs(i - 3) * .3, 3.25 - .16 * Math.abs(i - 3) ** 1.5, a * 1.15), t0 = 12.56 + i * .028, t1 = [12.95, 13.03, 13.09, 13.17, 13.22, 13.29, 13.36][[3, 1, 5, 0, 6, 2, 4][i]]; const arr = V3(1.22 + .1 * h(), 1.35 + (h() - .5) * 1.0, (h() - .5) * 1.3); return { i, dep, arr, t0: Math.min(t0, t1 - .32), t1, naiss: 10.75 + i * .11 }; });
  const orbes = [{ t0: 14.86, t1: 15.24, a: V3(2.1, 1.45, 0), b: V3(-2.25, 1.88, .05), r: .15 }, { t0: 15.28, t1: 15.70, a: V3(2.0, 1.48, 0), b: V3(-2.85, 1.62, 0), r: .2 }];
  const mC = matSculpt(amb, G.textures.amethyste, { echelle: [5, 2, 5], relief: .2, creux: '#1a0a3a', fin: 'vec3 eT=texture2D(tE,tq.zy).rgb*tw.x+texture2D(tE,tq.xz).rgb*tw.y+texture2D(tE,tq.xy).rgb*tw.z; totalEmissiveRadiance+=eT*1.1+vec3(.5,.25,1.)*pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.)*.9;' });
  const gJ = cristal(1.35, .12, 6, 4, .25); gJ.translate(0, -.7, 0); const mJav = new THREE.InstancedMesh(gJ, mC, 7); mJav.frustumCulled = false; mJav.castShadow = true; scene.add(mJav);
  // piques sortis du sol
  const piques = []; { const p = (x, z, s, t, inc = .5, cx = -3.1, cz = 0) => { const a = Math.atan2(x - cx, z - cz); piques.push({ x, z, s, t, fin: 24.1, q: new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(Math.sin(a) * inc, 1, Math.cos(a) * inc).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), h() * 6)) }); };
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + h() * .2, r = 1.75 + h() * 1.3; if (Math.abs(Math.sin(a)) < .42 && Math.cos(a) > 0) continue; p(-3.1 + Math.cos(a) * r, Math.sin(a) * r, (.5 + .9 * h()) * (Math.sin(a) > .1 ? .42 : 1), .68 + r * .05 + h() * .08, .55); } for (let i = 0; i < 22; i++) { const a = h() * 6.28, r = 3.4 + h() * 2.4; const x = -3.1 + Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(z) < 1.5 && x > -4) continue; p(x, z, (.3 + .6 * h()) * (z > .3 ? .5 : 1), .85 + r * .04, .35); } }
  const mP = new THREE.InstancedMesh(cristal(1, .15, 6, 9, 1.1), mC, piques.length); mP.frustumCulled = false; mP.castShadow = mP.receiveShadow = true; scene.add(mP);

  const T0 = new Traits();
  // ---- particules ----
  const E = new Gerbes(31), boule = (v, haut = 0) => q => { const a = q() * 6.283, c = q() * 2 - 1, s = Math.sqrt(1 - c * c), k = v * (.25 + .75 * q()); return [Math.cos(a) * s * k, Math.abs(c) * k * .9 + haut, Math.sin(a) * s * k]; }, disque = (v, haut) => q => { const a = q() * 6.283, k = v * (.35 + .65 * q()); return [Math.cos(a) * k, haut * q(), Math.sin(a) * k]; };
  const poudre = (t, p, v, n, s = 1, duree = .05, c = NEIGE) => E.emet({ t, duree, n, pos: (_, q) => [p[0] + (q() - .5) * .6 * s, p[1], p[2] + (q() - .5) * .6 * s], vit: disque(v, v * .55), vie: [.9, 2.2], taille: [.10 * s, .34 * s], couleur: c, force: .55, frein: 2.6, chute: -.5, opaque: 1, croit: 1.3 });
  const etinc = (t, p, v, n, c, f = 9, o = {}) => E.emet({ t, duree: .03, n, pos: p, vit: boule(v, 1), vie: [.35, 1.3], taille: [.008, .024], couleur: c, force: f, frein: 2.2, chute: -5, file: .035, ...o });
  // neige qui tombe
  E.emet({ reel: 1, t: -9, duree: 40 + DT, n: 5900, pos: (_, q) => { const k = 3 + 13 * q(); const a = q() * 6.28; return [Math.cos(a) * k * (q() < .5 ? .5 : 1), 5.5 + q() * 1.5, Math.sin(a) * k * (q() < .5 ? .5 : 1)]; }, vit: q => [.4 * (q() - .5), -1.0 - .5 * q(), -.35], vie: [5, 8], taille: [.010, .022], couleur: [.75, .85, 1], force: .55, frein: .0001, chute: -.0001, file: .012 });
  E.emet({ t: 24.4, duree: 6, n: 1500, pos: (_, q) => [(q() - .5) * 15, 1 + q() * 6, (q() - .6) * 15], vit: q => [.3 * (q() - .5), -.35 - .3 * q(), .2 * (q() - .5)], vie: [2.5, 5], taille: [.012, .030], couleur: OR, force: 3.2, frein: .001, chute: -.001, file: .004 });
  const gG = t => { G.corps.poser(poseG(t)); return os(G, 'torse').clone(); }, gN = t => { N.corps.poser(poseN(t)); return os(N, 'torse').clone(); };
  const traine = (de, a, n, f, c, s = 1) => E.emet({ t: de, duree: a - de, n, pos: (t0, q) => { const p = f(t0); return [p.x + (q() - .5) * .5 * s, p.y + (q() - .5) * .7 * s, p.z + (q() - .5) * .5 * s]; }, vit: boule(1.2 * s), vie: [.4, 1.3], taille: [.010, .032], couleur: c, force: 8, frein: 1.8, chute: -1, file: .04 });
  traine(.02, .62, 900, gG, VIO); poudre(.64, [-3.1, .1, 0], 9, 150, 1.7, .08); etinc(.64, [-3.1, .3, 0], 9, 700, VIO); etinc(.64, [-3.1, .3, 0], 7, 300, GIVRE, 6);
  traine(4.0, 4.6, 1200, gN, OR); poudre(4.62, [2.9, .1, 0], 9, 170, 1.7, .08, [.72, .58, .5]); etinc(4.62, [2.9, .25, 0], 9, 900, OR); etinc(4.62, [2.9, .25, 0], 5, 250, BLANC, 9);
  const montee = (de, a, n, x, c, r = 1.2) => E.emet({ t: de, duree: a - de, n, pos: (_, q) => { const an = q() * 6.28, k = .3 + r * q(); return [x + Math.cos(an) * k, .05 + .3 * q(), Math.sin(an) * k]; }, vit: q => [(q() - .5) * .6, 1.2 + 2.4 * q(), (q() - .5) * .6], vie: [.7, 1.8], taille: [.007, .018], couleur: c, force: 6, frein: .8, chute: .2, file: .03 });
  montee(4.7, 9.2, 700, 2.9, OR); montee(2.0, 4.3, 400, -3.1, VIO); montee(8.7, 12.4, 1000, -3.1, VIO, 1.6); montee(13.9, 15.3, 260, 2.9, OR); montee(16.9, 18.3, 700, 2.9, OR, 1.5); montee(16.9, 18.3, 700, -4.3, VIO, 1.5); montee(18.3, 22.4, 900, 2.9, OR, 1.2); montee(18.3, 22.4, 900, -4.2, VIO, 1.2);
  const attire = (de, a, n, f, c, r) => E.emet({ t: de, duree: a - de, n, pos: (t0, q) => { const p = f(t0 + .3), d = boule(1)(q), l = Math.hypot(...d); E._d = d.map(x => x / l * r * (q() < .5 ? -1 : 1)); return [p.x + E._d[0], Math.max(.1, p.y + E._d[1]), p.z + E._d[2]]; }, vit: () => E._d.map(x => -x * 2.9), vie: [.3, .42], taille: [.008, .018], couleur: c, force: 8, frein: 1.2, chute: 0.001, file: .05 });
  attire(10.6, 12.2, 900, t => V3(-3.2, 3.0, 0), VIO, 1.6); attire(17.0, 17.95, 1100, ptN, OR, 1.3); attire(17.0, 17.95, 1100, ptG, VIO, 1.4);
  for (const j of jav) { const a = j.arr.toArray(); etinc(j.t1, a, 6, 90, GIVRE, 7); etinc(j.t1, a, 5, 70, OR, 8); poudre(j.t1, a, 2.2, 9, .7, .02, [.5, .48, .72]); }
  for (const o of orbes) { etinc(o.t1, o.b.toArray(), 9, 700, OR, 10); etinc(o.t1, o.b.toArray(), 6, 250, VIO, 9); poudre(o.t1, o.b.toArray(), 4, 50, 1, .03, [.7, .5, .55]); traine(o.t0, o.t1, 320, t => o.a.clone().lerp(o.b, borne((t - o.t0) / (o.t1 - o.t0))), OR, .5); }
  E.emet({ t: 15.78, duree: .5, n: 160, pos: (t0, q) => [mix(-3.3, -4.3, sortie((t0 - 15.78) / .5)) + .3 * q(), .08, (q() - .5) * .5], vit: q => [2.5 * q(), 2.2 * q(), (q() - .5) * 3], vie: [.6, 1.5], taille: [.08, .26], couleur: NEIGE, force: .55, frein: 2.2, chute: -2, opaque: 1, croit: 1.2 });
  E.emet({ t: 18.36, duree: 4.0, n: 5200, pos: t0 => [choc(t0), 1.62, 0], vit: q => { const v = boule(8)(q); v[0] *= .45; v[1] = (q() - .35) * 9; return v; }, vie: [.3, 1.0], taille: [.008, .024], couleur: OR, force: 9, frein: 2.4, chute: -4, file: .04 });
  E.emet({ t: 18.36, duree: 4.0, n: 4200, pos: t0 => [choc(t0) - .1, 1.62, 0], vit: q => { const v = boule(8)(q); v[0] *= .45; v[1] = (q() - .35) * 9; return v; }, vie: [.3, 1.0], taille: [.008, .024], couleur: VIO, force: 10, frein: 2.4, chute: -4, file: .04 });
  E.emet({ t: 18.4, duree: 4.0, n: 420, pos: t0 => [choc(t0), .06, 0], vit: disque(5, 2.5), vie: [.7, 1.5], taille: [.12, .34], couleur: NEIGE, force: .45, frein: 2.5, chute: -1, opaque: .8, croit: 1.4 });
  etinc(22.46, [-3.4, 1.6, 0], 13, 1500, OR, 10); poudre(22.46, [-3.4, .1, -.8], 6, 34, 1.2, .06, [.8, .62, .5]);
  poudre(22.8, [2.5, .1, 0], 5, 110, 1.2, .05); traine(22.85, 23.98, 1700, t => { N.corps.poser(poseN(t)); return paume(N, 'G'); }, OR, .8);
  const IMP = [-4.75, .9, 0]; etinc(23.98, IMP, 15, 1300, OR, 6, { vie: [.5, 1.9] }); etinc(23.98, IMP, 11, 1300, VIO, 10, { vie: [.5, 1.7] }); etinc(24.05, IMP, 6, 900, GIVRE, 6, { vie: [.8, 2.4], chute: -2 }); poudre(24.0, [-4.6, .1, 0], 11, 150, 1.7, .1, [.85, .66, .52]);
  const etoileMonte = t => { const k = doux(27.55, 28.4, t); return ptEt.clone().lerp(D.cime, k).add(V3(Math.sin(k * 9) * .5 * (1 - k), Math.sin(k * 3.14) * 1.5, Math.cos(k * 9) * .5 * (1 - k) * k)); };
  N.corps.poser(poseN(27.55)); const ptEt = paume(N, 'G', .09, .12);
  traine(27.55, 28.42, 800, etoileMonte, OR, .5); etinc(28.42, D.cime.toArray(), 7, 700, OR, 9, { vie: [.6, 1.8], chute: -2 });
  const I = creerImpacts({ scene, amb, N, G, E, T: T0, mC, choc, poserN: t => N.corps.poser(poseNr(t)), poserG: t => G.corps.poser(poseGr(t)) });
  const mE = E.construit(amb); scene.add(mE);

  // ---- éclats de glace ----
  const mGl = matSculpt(amb, G.textures.glace, { echelle: 3, relief: .5, creux: '#06040f', fin: 'vec3 eT=texture2D(tE,tq.zy).rgb*tw.x+texture2D(tE,tq.xz).rgb*tw.y+texture2D(tE,tq.xy).rgb*tw.z; totalEmissiveRadiance+=eT*1.3+vec3(.35,.22,.9)*pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.5)*.7;' });
  const gE = cristal(1.4, .6, 5, 21, .8); gE.translate(0, -.7, 0); const eC = new Eclats(gE, mC), eN = new Eclats(gE, mGl);
  jav.forEach((j, i) => eC.jette({ t: j.t1, n: 20, pos: q => [j.arr.x + (q() - .5) * .3, j.arr.y + (q() - .5) * .3, j.arr.z + (q() - .5) * .3], vit: q => [-1.5 - 4 * q(), 1 + 3.5 * q(), (q() - .5) * 6], taille: [.02, .11], graine: 40 + i, vie: 3 }));
  eC.jette({ t: 15.24, n: 24, pos: [-2.3, 1.9, 0], vit: q => [(q() - .7) * 4, 1 + 3 * q(), (q() - .5) * 5], taille: [.02, .07], graine: 61, vie: 3 }); eC.jette({ t: 15.7, n: 34, pos: [-2.9, 1.7, 0], vit: q => [(q() - .4) * 5, 1 + 4 * q(), (q() - .5) * 6], taille: [.02, .09], graine: 62, vie: 3 });
  G.corps.poser(poseG(23.98)); const pts = ['tete', 'torse', 'dos', 'bassin', 'avantG', 'avantD', 'mainG', 'mainD', 'brasG', 'brasD', 'tibiaG', 'tibiaD', 'cuisseG', 'cuisseD'].map(n => os(G, n).clone());
  eN.jette({ t: 23.98, n: 330, pos: q => { const p = pts[Math.floor(q() * pts.length)]; return [p.x + (q() - .5) * .35, p.y + (q() - .5) * .35, p.z + (q() - .5) * .35]; }, vit: (q, p) => { const dx = p[0] + 4.4 + (q() - .5) * 1.6, dy = p[1] - .4, dz = p[2] + (q() - .5) * 1.8, l = Math.hypot(dx, dy, dz) + .1, k = 2.5 + 8 * q() ** 1.6; return [dx / l * k, Math.abs(dy / l) * k * .8 + 1.5, dz / l * k]; }, taille: [.03, .22], graine: 71, vie: 8 });
  eC.jette({ t: 23.98, n: 200, pos: q => { const p = pts[Math.floor(q() * 5)]; return [p.x + (q() - .5) * .6, p.y + .3 * q(), p.z + (q() - .5) * .6]; }, vit: q => { const a = q() * 6.28, k = 2 + 8 * q(); return [Math.cos(a) * k, 2 + 5 * q(), Math.sin(a) * k]; }, taille: [.03, .17], graine: 72, vie: 8 });
  const eG = new Eclats(gE, I.eclats.glace); for (const o of I.eclats.liste) eG.jette({ ...o, reel: 1 }); for (const o of I.eclats.chair) eN.jette({ ...o, reel: 1 }); scene.add(eC.construit(), eN.construit(), eG.construit());

  const O = ondes(amb, [...I.sol, ...[{ t: .63, d: 1.1, r: 9, p: [-3.1, 0], c: [.5, .22, 1] }, { t: .72, d: 1.5, r: 13, p: [-3.1, 0], c: [.25, .1, .6] }, { t: 4.61, d: 1.1, r: 9, p: [2.9, 0], c: [1, .55, .15] }, { t: 4.70, d: 1.5, r: 13, p: [2.9, 0], c: [.6, .28, .06] }, { t: 18.36, d: .8, r: 6, p: [-.6, 0], c: [1, .5, .5] }, { t: 21.45, d: .8, r: 6, p: [2.4, 0], c: [1, .55, .15] }, { t: 22.46, d: .8, r: 7, p: [-3.4, 0], c: [1, .55, .15] }, { t: 23.98, d: 1.2, r: 14, p: [-4.6, 0], c: [1.3, .7, .2] }, { t: 24.1, d: 1.7, r: 22, p: [-4.6, 0], c: [.9, .42, .1] }].map(o => ({ ...o, t: versNeuf(o.t) }))]); scene.add(O.groupe);
  const bcl = bouclier(amb); bcl.m.position.set(2.55, 1.32, 0); bcl.m.rotation.y = -Math.PI / 2; scene.add(bcl.m); jav.forEach((j, i) => { const d = j.arr.clone().sub(bcl.m.position).applyQuaternion(bcl.m.quaternion.clone().invert()).normalize(); if (d.z < .5) d.z = .8; bcl.u.uI.value[i].set(d.x, d.y, d.z, j.t1); });
  const rO = new Rayon(amb, OR), rV = new Rayon(amb, VIO); scene.add(rO.g, rV.g); const T = T0; scene.add(T.mesh);

  // étoile d'or à huit branches, tenue en main
  const gEt = (() => { const L = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, l = i % 2 ? .62 : 1; L.push(pic([0, 0, 0], [Math.sin(a) * l, Math.cos(a) * l, 0], .16, i, 4, .9)); } for (const s of [1, -1]) L.push(pic([0, 0, 0], [0, 0, s * .4], .2, 3, 4, .9)); const { mergeGeo } = { mergeGeo: null }; return L; })();
  const mEt = new THREE.MeshStandardMaterial({ color: '#ffc45a', metalness: .8, roughness: .25, emissive: '#ff9a20', emissiveIntensity: 2.2 }), etoile = new THREE.Group(); for (const g of gEt) etoile.add(new THREE.Mesh(g, mEt)); scene.add(etoile);

  const eclats = [[.64, V3(-2.0, 1.2, 1.0), VIO, 130, .28], [4.62, V3(1.5, 1.0, 1.6), OR, 32, .25], ...jav.map(j => [j.t1, j.arr.clone().add(V3(-.3, 0, .4)), [.8, .5, .8], 22, .10]), [15.24, V3(-1.9, 1.9, .4), OR, 80, .16], [15.70, V3(-2.4, 1.6, .5), OR, 120, .20], [18.36, V3(-.6, 1.7, .5), [1, .6, .8], 260, .25], [21.45, V3(1.2, 1.7, 1.2), OR, 16, .25], [22.46, V3(-3.1, 1.7, .9), OR, 120, .22], [23.98, V3(-4.1, 1.4, .8), [1, .6, .25], 60, .28], [28.42, D.cime.clone().add(V3(0, 0, 1.6)), OR, 300, .8]];
  const eclatsR = [[SOUFFLE_FEU, V3(-3.6, 1.7, 1), VIO, 110, .22], [LANCER, V3(-3.0, .8, .9), [.5, .4, 1], 100, .18], [GEL, V3(2.1, 1.3, 1), [.45, .6, 1], 24, .20], [DEGEL, V3(2.3, 1.3, 1.7), OR, 60, .22]];
  const couleur = (l, c) => l.color.setRGB(...c), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), HY = V3(0, 1, 0);

  const etat = { ta: 0 };
  function maj(tr) {
    const ta = ancien(tr); decal = tr - ta; amb.uT.value = ta; E.uTr.value = tr; const F = Math.floor(ta * 30);
    const aube = doux(24.3, 26, ta), orage = doux(-.5, .7, ta) * (1 - .3 * cloche(ta, 4.6, 5, 9, 9.6)) * (1 - doux(24, 24.6, ta));
    amb.uAube.value = aube; amb.uOrage.value = orage; amb.uGel.value = ta < .63 ? 0 : 6.8 * sortie((ta - .63) / 1.5) + .8 * doux(10, 12, ta) - 14 * doux(24.0, 24.9, ta); amb.uOnde.value = ta < 24 ? 0 : (ta - 24) * 17;
    scene.environment = ta > 24.6 ? envOr : envNuit; scene.environmentIntensity = ta > 24.6 ? 1.25 : 1.15 - .25 * cloche(ta, 10, 10.6, 12.2, 12.8);
    appoint.color.set(aube > .5 ? '#ff9c5a' : '#5a68c8'); appoint.intensity = mix(.7, 1.6, aube); 
    // personnages
    poserN(ta, true); N.groupe.visible = ta > 4.0; if (N.groupe.visible) majN(tr); G.groupe.visible = ta < 23.985; tG(Math.min(ta, 24)); if (G.groupe.visible) majG(tr);
    const pN = poseN(ta), pG = poseG(ta), eN1 = pN.e[0], eG1 = pG.e[0]; N.uFeu.value = eN1 * (.8 + .2 * Math.sin(ta * 13)); G.uFeu.value = eG1 * (.75 + .25 * Math.sin(ta * 11 + 1)) + 6 * cloche(ta, 23.93, 23.98, 24, 24.1);
    N.yeux?.forEach(m => m.userData.uFeu.value = eN1 * .45); G.yeux.forEach(m => { m.userData.uFeu.value = .35 + eG1 * .55; m.userData.uTeinte.value.set('#a24dff'); });
    const oN = os(N, 'torse'), foyer = etat.foyer ?? V3(); lune.position.set(LUNE[0] * 26, LUNE[1] * 26 + 5, LUNE[2] * 26).add(foyer); if (etat.cle) lune.position.set(...etat.cle).add(foyer); lune.target.position.copy(foyer); lune.target.updateMatrixWorld(); lune.color.set(etat.cleCouleur ?? '#a9c1ff'); lune.intensity = etat.cleForce ?? 2.6; appoint.position.copy(foyer).add(V3(...(etat.appoint ?? [4, 3, 8]))); appoint.target.position.copy(foyer); appoint.target.updateMatrixWorld();
    // javelots
    let k = 0; for (const j of jav) { if (ta < j.naiss || ta > j.t1) continue; const p = V3(), d = V3(), g = doux(j.naiss, j.naiss + .55, ta), u = borne((ta - j.t0) / (j.t1 - j.t0)), dep = j.dep.clone().add(V3(0, .05 * Math.sin(ta * 3 + j.i), 0)); if (u <= 0) { const ar = .35 * doux(12.3, 12.5, ta); p.copy(dep).add(V3(-ar, .1 * ar, 0)); d.subVectors(j.arr, dep).normalize().lerp(V3(0, 1, 0), 1 - doux(11.3, 12.0, ta)); } else { p.lerpVectors(dep, j.arr, u ** 1.5); d.subVectors(j.arr, dep); } d.normalize(); M.compose(p, Q.setFromUnitVectors(HY, d).multiply(new THREE.Quaternion().setFromAxisAngle(HY, ta * 3 + j.i)), V3(g, g, g)); mJav.setMatrixAt(k++, M); j.p = p; j.d = d; } mJav.count = k; mJav.visible = k > 0; mJav.instanceMatrix.needsUpdate = true;
    piques.forEach((p, i) => { const g = p.s * sortieE((ta - p.t) / .22) * (1 - doux(p.fin + Math.hypot(p.x + 4.6, p.z) * .05, p.fin + .25 + Math.hypot(p.x + 4.6, p.z) * .05, ta)); M.compose(V3(p.x, -.06, p.z), p.q, V3(p.s, Math.max(1e-4, g) * 1.35, p.s).multiplyScalar(g > .001 ? 1 : 1e-4)); mP.setMatrixAt(i, M); }); mP.visible = ta > .6 && ta < 25.2; mP.instanceMatrix.needsUpdate = true;
    eC.maj(tr); eN.maj(tr); eG.maj(tr); O.maj(tr); I.maj(tr);
    bcl.u.uF.value = cloche(ta, 12.78, 12.9, 13.6, 13.85) * .5; bcl.m.visible = bcl.u.uF.value > .01; bcl.m.scale.setScalar(.6 + .4 * sortie((ta - 12.78) / .16));
    // traits, halos, rayons
    T.debut(); const mn = milieu(N, .12), mg = milieu(G, .14), nD = paume(N, 'D', .05, 0), nG = paume(N, 'G', .05, 0), gG_ = paume(G, 'G'), gD_ = paume(G, 'D');
    let L1 = [mn, OR, 0], L2 = [os(G, 'torse').clone().add(V3(.5, .5, .4)), VIO, G.groupe.visible ? 2 + 3 * eG1 : 0], L3 = [Z, OR, 0], L4 = [Z, OR, 0];
    if (ta < .64) { const p = os(G, 'torse'), a = gG(ta - .16).clone(); tG(ta); T.trait(a, p.clone(), .5, .16, VIO, 5, 1); T.halo(p, 1.3, VIO, 4, 0); for (let i = 0; i < 3; i++) T.eclair(p.clone(), V3(-3.1 + (i - 1) * 1.4, 0, (i % 2) * 1.2 - .4), i + 3, ta, { largeur: .03, force: 9 }); L2[2] = 60; L2[0] = p.clone(); }
    if (ta > .6 && ta < 1.5) for (let i = 0; i < 5; i++) if (hasard(Math.floor(ta * 20) * 31 + i)() > .35 + (ta - .6) * .6) { const a = i * 1.26 + Math.floor(ta * 10); T.eclair(V3(-3.1, .1, 0), V3(-3.1 + Math.cos(a) * 3.4, .05, Math.sin(a) * 3.4), i + 9, ta, { ampleur: .16, largeur: .018, force: 9 }); }
    // arcs qui courent sur Givrax quand il se charge
    if (G.groupe.visible && eG1 > .9) for (let i = 0; i < 4; i++) { const b = ['tete', 'mainG', 'torse', 'mainD', 'avantG', 'avantD'], q = hasard(Math.floor(tr * 20) * 53 + i * 7), A = os(G, b[Math.floor(q() * 6)]).clone(), B = os(G, b[Math.floor(q() * 6)]).clone(); if (A.distanceTo(B) > .1) T.eclair(A.add(V3(0, .1, .08)), B, i + 20, tr, { ampleur: .22, largeur: .008, force: 6 * Math.min(1, eG1 - .6), branches: 1, n: 4 }); }
    if (ta > 10.3 && ta < 12.6) { const f = cloche(ta, 10.3, 11, 12.45, 12.6), c = V3(-3.25, 3.1, 0); T.halo(c, 1.4 * f + .2, VIO, 1.2 * f, 0); for (const p of [gG_, gD_]) { T.eclair(p, c.clone().add(V3(0, .2 * Math.sin(ta * 9), .3 * Math.cos(ta * 7))), p === gG_ ? 31 : 37, ta, { largeur: .02, force: 10 * f }); T.halo(p, .4, VIO, 2 * f, 0); } if (Math.floor(ta * 7) % 3 === 0) T.eclair(V3(-6 + 3 * Math.sin(F), 14, -5), c, 41, ta, { ampleur: .12, largeur: .05, force: 12 * f, n: 6 }); L2 = [c.clone().add(V3(.7, -.3, .8)), VIO, 40 * f]; }
    if (ta > 3.0 && ta < 4.3) for (const p of [gG_, gD_]) { const f = cloche(ta, 3, 3.5, 4, 4.3); T.halo(p, .4, VIO, 2.5 * f, 0); T.eclair(p, os(G, 'tete').clone().add(V3(0, .5, 0)), p === gG_ ? 51 : 57, ta, { largeur: .010, force: 6 * f, ampleur: .3 }); }
    if (ta > 3.95 && ta < 4.64) { const p = os(N, 'torse').clone(), a = tN(ta - .13).clone(); poserN(ta, true); T.trait(a, p, .5, .16, OR, 1.6, 1); T.halo(p, 1.4, OR, 1.2, .5); L1 = [p.clone().add(V3(-1.3, .5, 1.3)), OR, 40]; }
    if (ta > 4.6 && ta < 9.5) L1 = [V3(1.7, .6, 1.0), OR, 14 * (1 - doux(4.7, 7, ta)) + 4 + 8 * eN1];
    for (const o of orbes) { if (ta > o.t0 && ta < o.t1) { const u = (ta - o.t0) / (o.t1 - o.t0), p = o.a.clone().lerp(o.b, u), q = o.a.clone().lerp(o.b, Math.max(0, u - .22)); T.trait(q, p, .02, o.r * .9, OR, 6, 1); const pr = borne(u * 2.4 - .25); T.halo(p, o.r * 6, OR, .7 + 1.5 * pr, .8); L3 = [p.clone().add(V3(0, .1, .5)), OR, 2 + 24 * pr]; } }
    const poing = (p, f) => { T.halo(p, .38 * f + .1, OR, 1.7 * f, .5); L1 = [p.clone().add(V3(-.2, .1, .3)), OR, 22 * f]; };
    if (ta > 14.2 && ta < 14.9) poing(nG, doux(14.2, 14.7, ta)); if (ta > 14.9 && ta < 15.3) poing(nD, doux(14.9, 15.1, ta)); if (ta >= 15.3 && ta < 16.2) L1 = [V3(2.2, 1.6, .5), OR, 8];
    if (ta > 12.78 && ta < 13.9) L1 = [V3(1.5, 1.4, .7), OR, 44 * bcl.u.uF.value];
    // charge des rayons
    const c1 = cloche(ta, 16.95, 18.0, 18.2, 18.3); if (c1 > 0) { T.halo(mn, .2 + .5 * c1, OR, 1.4 * c1, 1); T.halo(mg, .2 + .6 * c1, VIO, 2.4 * c1, 0); for (let i = 0; i < 26; i++) { const a = i * .52 + ta * 9, r = (.16 + .20 * Math.sin(i * 1.7)) * (.4 + c1), d = i / 26 * 6.28; const f = (w, C, p) => { const A = V3(Math.cos(a) * r, Math.sin(a) * Math.cos(d) * r, Math.sin(a) * Math.sin(d) * r), B = V3(Math.cos(a + .5) * r, Math.sin(a + .5) * Math.cos(d) * r, Math.sin(a + .5) * Math.sin(d) * r); T.trait(p.clone().add(A), p.clone().add(B), .003, .009, C, 7 * c1); }; f(1, OR, mn); f(1, VIO, mg); } for (let i = 0; i < 3; i++) T.eclair(mg, mg.clone().add(V3(Math.sin(i * 2 + F) * .9, Math.cos(i * 3 + F * 2) * .9, .5)), 60 + i, ta, { largeur: .01, force: 8 * c1 }); L1 = [mn.clone().add(V3(-.3, .1, .5)), OR, 22 * c1]; L2 = [mg.clone().add(V3(.3, .1, .5)), VIO, 22 * c1]; }
    const rf = cloche(ta, 18.25, 18.36, 22.42, 22.5), cx = choc(ta), C0 = V3(cx, 1.62 + .03 * Math.sin(ta * 21), .03 * Math.sin(ta * 17)); if (rf > .01) { const u = borne((ta - 18.25) / .11), A = mix(mn.x, cx, u), B = mix(mg.x, cx, u), puiss = 1 + .6 * doux(21.35, 21.6, ta); rO.place(mn, V3(A, C0.y, C0.z), .13 * puiss, rf); rV.place(mg, V3(B, C0.y, C0.z), .13 * (1 + .35 * doux(19.5, 20.8, ta)) * (1 - .4 * doux(21.4, 22.2, ta)), rf); T.halo(mn, .45, OR, 1.1 * rf, .3); T.halo(mg, .5, VIO, 1.3 * rf, 0);
      if (u >= 1) { const b = 1 + .15 * Math.sin(ta * 47); T.halo(C0, 1.6 * b, [1, .50, .5], 1.25 * rf, 1.3); T.halo(C0, .5 * b, BLANC, 2 * rf, 0); for (let i = 0; i < 7; i++) { const q = hasard(Math.floor(ta * 20) * 97 + i), a = q() * 6.28, l = .8 + 1.6 * q(), e = V3(C0.x + (q() - .5) * 1.4, Math.max(.05, C0.y + Math.sin(a) * l), Math.cos(a) * l); T.eclair(C0, e, 70 + i, ta, { largeur: .014, force: 10, couleur: i % 2 ? OR : VIO }); }
        for (const [p, c, s] of [[mn, OR, 1], [mg, VIO, -1]]) { const n = 34; for (let w = 0; w < 2; w++) for (let i = 0; i < n; i++) { const g = u => { const a = u * 12 - ta * 22 * 1 + w * 3.14, r = .24 * Math.min(1, u * 8) * (1 + .3 * Math.sin(u * 30 + ta * 9)); return p.clone().lerp(C0, u).add(V3(0, Math.sin(a) * r, Math.cos(a) * r)); }; T.trait(g(i / n), g((i + 1) / n), .008, .008, c, 6 * rf); } } }
      L3 = [C0.clone().add(V3(0, .3, .7)), [1, .58, .62], 40 * rf * (.85 + .15 * Math.sin(ta * 50))]; L1 = [mn.clone().add(V3(-.45, .2, .6)), OR, 6 * rf]; L2 = [mg.clone().add(V3(.25, .25, .35)), VIO, 15 * rf]; } else { rO.g.visible = rV.g.visible = false; }
    // comète finale
    const co = cloche(ta, 22.8, 23.2, 23.97, 24.0), pc = paume(N, 'G', .06, 0); etoile.visible = false; if (co > 0) { etoile.visible = true; etoile.position.copy(pc); etoile.rotation.set(0, Math.PI / 2 + Math.sin(ta * 2) * .3, ta * 6); etoile.scale.setScalar(.42 * co); T.halo(pc, 1.7 * co, OR, 2 * co, 2.2); N.corps.poser(poseN(ta - .1)); const q = paume(N, 'G', .06, 0); N.corps.poser(poseN(ta - .2)); const q2 = paume(N, 'G', .06, 0); poserN(ta, true); if (q.distanceTo(pc) < 3) { T.trait(q, pc, .16, .3, OR, 4 * co); T.trait(q2, q, .02, .16, OR, 3 * co); } L1 = [pc.clone().add(V3(-.7, -.2, 1.2)), OR, 70 * co]; }
    if (ta > 23.9 && ta < 24.5) { const f = 1 - doux(24.0, 24.45, ta); T.halo(V3(...IMP), 3.6 * f, [1, .72, .4], (ta > 23.97 ? .8 : 0) * f * f, 1.6); }
    // épilogue : l'étoile dans la paume, puis au sommet du sapin
    if (ta > 25.02) { const p = ta < 27.55 ? paume(N, 'G', .09, .13 + .015 * Math.sin(ta * 3)) : etoileMonte(ta), pose = doux(28.35, 28.6, ta), s = mix(.085, .62, doux(27.6, 28.45, ta)); etoile.visible = true; etoile.position.copy(p); etoile.rotation.set(0, ta < 27.55 ? Math.sin(ta) * .5 : 0, (1 - pose) * ta * 1.5); etoile.scale.setScalar(s); T.halo(p, s * mix(3.4, 5.5, pose), OR, mix(1.0, 2.2, doux(27.5, 28.4, ta)), 1.2); L1 = [p.clone().add(ta < 27.55 ? V3(.1, .08, .22) : V3(0, .2, 1)), OR, mix(1.6, 40, doux(27.5, 28.4, ta))]; L2 = [V3(-1.5, 2.6, 3.2), [1, .62, .38], 9 * doux(25, 25.3, ta)]; L3 = [V3(SAPIN[0], 4, SAPIN[1] + 4), [1, .5, .2], 26 * doux(28.5, 29.3, ta)]; }
    for (const [t0, p, c, a, d] of eclats) if (ta >= t0 && ta < t0 + d * 5) { const f = a * Math.exp(-(ta - t0) / d); if (f > L4[2]) L4 = [p, c, f]; }
    for (const [t0, p, c, a, d] of eclatsR) if (tr >= t0 && tr < t0 + d * 5) { const f = a * Math.exp(-(tr - t0) / d); if (f > L4[2]) L4 = [p, c, f]; }
    { const L = I.lumieres(tr); if (L.feu && L.feu[2] > L3[2]) L3 = L.feu; if (L.froid) L1 = L.froid; }
    [L1, L2, L3, L4].forEach(([p, c, f], i) => { P[i].position.copy(p); couleur(P[i], c); P[i].intensity = f * [.20, .22, .30, .30][i]; }); const lu = E.uLum.value; lu.set(.6, .6, .6); lu.x += (L4[1][0] * L4[2] + L3[1][0] * L3[2]) * .0025; lu.y += (L4[1][1] * L4[2] + L3[1][1] * L3[2]) * .0025; lu.z += (L4[1][2] * L4[2] + L3[1][2] * L3[2]) * .0025;
    T.fin();
  }
  return { ancien, scene, amb, N, G, D, maj, etat, os, choc, paume };
}
const sortieE = x => { x = borne(x); return x <= 0 ? 0 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2; };
