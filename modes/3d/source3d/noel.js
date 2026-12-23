// Le Père Noël : forgeron d'étoiles, manteau cramoisi, barbe à deux tresses. Dessin original.
import * as THREE from 'three';
import { sm, smax, sph, ell, cone, meche, meches, mailler, lin, melange, lisse, bruit3 } from './sdf.js';
import { peser, peau, matNoel as matSculpt, fourrure, V3, v3, cuireTissu, bourrelet } from './rig.js';
import { ancien } from './identite.js';
import { Corps } from './corps.js';
import { matiere } from 'lanterne/matieres.js';

const U = .15, C = [0, 1.79, .075], T = (x, y, z) => [C[0] + x * U, C[1] + y * U, C[2] + z * U];
const J = { bassin: [0, .93, 0], dos: [0, 1.06, 0], torse: [0, 1.26, 0], cou: [0, 1.56, .02], tete: [0, 1.66, .05], epaule: [.315, 1.475, -.005], coude: [.53, 1.21, -.015], poignet: [.73, .985, .03], hanche: [.13, .9, 0], genou: [.155, .5, .025], cheville: [.165, .115, -.02], orteil: [.18, .04, .15], oeil: [.35, .12, .66], uniteTete: U };

export async function creerNoel(ctx, amb) {
  const corps = new Corps(J, { main: { taille: 1.42 }, tete: T, chaines: { bonnet1: T(.05, 1.35, -.2), bonnet2: T(.5, 1.95, -.45), bonnet3: T(1.18, 1.5, -.6), barbe1: T(0, -1.0, .9), barbe2: T(0, -1.65, 1.15), barbe3: T(0, -2.2, 1.35) } }), rig = corps.rig, G = new THREE.Group();
  const [drap, poil, barbe, chair, cuir, brocart] = await Promise.all([ctx.texture('drap-cramoisi'), ctx.texture('fourrure-ivoire'), ctx.texture('barbe-argent'), ctx.texture('peau-hivernale'), ctx.texture('cuir-tanne'), ctx.texture('brocart-etoiles')]);
  const ajoute = (geo, mat, ombre = true) => { const m = peau(geo, mat, rig, ombre); G.add(m); return m; };
  const enUnites = f => (x, y, z) => f((x - C[0]) / U, (y - C[1]) / U, (z - C[2]) / U) * U;

  // ---- volumes ----
  const pli = (x, y, z) => { const b = Math.max(0, 1 - Math.hypot(x - J.coude[0], y - J.coude[1]) / .17); return .009 * b * Math.sin((x * .7 - y * .75) * 105 + 2 * bruit3(x * 14, y * 14, z * 14)) + .008 * bruit3(x * 9, y * 7, z * 9); };
  const torse = (x, y, z) => { x = Math.abs(x); let d = ell(x, y, z, 0, 1.35, -.005, .335, .27, .235); d = sm(d, ell(x, y, z, 0, 1.09, .05, .305, .24, .275), .12); d = sm(d, ell(x, y, z, 0, .93, .0, .29, .15, .24), .08); d = sm(d, cone(x, y, z, [.1, 1.52, -.02], [.32, 1.46, -.01], .11, .125), .09); return d; };
  const manche = (x, y, z) => { x = Math.abs(x); return sm(cone(x, y, z, J.epaule, J.coude, .13, .108), cone(x, y, z, J.coude, J.poignet, .11, .098), .05); };
  const manteau = (x, y, z) => { const X = Math.abs(x); return smax(sm(torse(X, y, z), manche(X, y, z), .07) + pli(X, y, z), .9 - y - .02, .02); };
  const cap = { torse: [['bassin', [0, .9, 0], [0, .97, 0], .27], ['dos', [0, 1.05, .02], [0, 1.16, .02], .27], ['torse', [-.08, 1.32, 0], [.08, 1.4, 0], .2]] };
  for (const [c, k] of [['G', 1], ['D', -1]]) { const m = p => [p[0] * k, p[1], p[2]]; cap['bras' + c] = [['clav' + c, m([.13, 1.49, 0]), m([.26, 1.49, 0]), .11], ['bras' + c, m([.36, 1.42, -.005]), m(J.coude), .11], ['avant' + c, m(J.coude), m([.715, 1.0, .028]), .1]]; }
  const capTout = [...cap.torse, ...cap.brasG, ...cap.brasD];
  const mDrap = matSculpt(amb, drap, { echelle: 3.2, relief: .55, creux: '#26040a', fin: 'totalEmissiveRadiance+=diffuseColor.rgb*pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.)*.10;' });
  ajoute(peser(mailler(manteau, { min: [-.92, .84, -.36], max: [.92, 1.7, .40], pas: .0125 }), rig, capTout, .03), mDrap);

  // ceinture, baudrier, bande de fourrure : décalages du volume du torse
  const coque = (e, l) => (x, y, z) => Math.abs(torse(x, y, z) - e) - l;
  const mCuir = matSculpt(amb, cuir, { echelle: 5, relief: .7 }), mOr = matSculpt(amb, brocart, { echelle: 0.01, relief: 0, creux: '#50300a', couche: 'diffuseColor.rgb=vec3(1.,.66,.24)*vTe; metalnessFactor=1.; roughnessFactor=.27+.2*oT.a;' });
  const ceint = (x, y, z) => { const a = coque(.012, .011)(x, y, z), h = Math.max(Math.abs(y - .985 + .02 * z) - .043, a), b = Math.max(coque(.012, .009)(x, y, z), Math.abs((x * .62 - (y - 1.28) * .78) ) - .03, 1.0 - y); return Math.min(smax(h, a, .008), b); };
  ajoute(peser(mailler(ceint, { min: [-.36, .92, -.3], max: [.36, 1.56, .4], pas: .009, ombre: (x, y, z) => Math.min(ceint(x, y, z), torse(x, y, z)) }), rig, cap.torse, .03), mCuir);
  let zb = .5; while (torse(0, .985, zb) > .02) zb -= .002;
  const etoile = (x, y, n, R, k) => { const a0 = Math.PI / n, r = Math.hypot(x, y); let a = Math.atan2(x, y); a = ((a + a0) % (2 * a0) + 2 * a0) % (2 * a0) - a0; return r * Math.cos(a) + Math.abs(r * Math.sin(a)) * k - R; };
  const boucle = (x, y, z) => { y -= .985; z -= zb; const r = Math.hypot(x, y); let d = Math.hypot(r - .066, z) - .0115; d = Math.min(d, smax(etoile(x, y, 8, .058, .7), Math.abs(z) - .012 + r * .13, .006)); return sm(d, sph(x, y, z, 0, 0, .008, .016), .006); };
  let mBoucle; { const g = mailler(boucle, { min: [-.09, .895, zb - .03], max: [.09, 1.075, zb + .04], pas: .0035, portee: .02 }); mBoucle = ajoute(peser(g, rig, null, 1, () => [['bassin', .5], ['dos', .5]]), mOr); }
  // fourrures
  const fur = (f, min, max, caps, o = {}) => { const g = peser(mailler(f, { min, max, pas: o.pas ?? .014, ombre: o.ombre ?? f, portee: .1 }), rig, caps, .03, o.poids); const base = matSculpt(amb, poil, { echelle: 6, relief: .3, creux: '#8088a8', color: '#c8c2cc' }); ajoute(g, base); const [gi, m] = fourrure(g, amb, poil, { longueur: .034, echelle: 5.5, couches: 14, ...o }); const s = ajoute(gi, m, false); return s; };
  const col = (x, y, z) => { const r = Math.hypot(x * .80, (z - .0) * 1.0), h = 1.6 - Math.max(-.02, z) * .5 + .25 * Math.max(0, -z), hf = 1.35 + 1.25 * Math.abs(x), w = lisse(.0, .1, z); return (1 - w) * Math.hypot(r - .185, (y - h) * .92) + w * Math.hypot(torse(x, y, z) - .022, (y - hf) * .8) - .062 - .012 * bruit3(x * 14, y * 14, z * 14); };
  const bande = (x, y, z) => { const r = Math.abs(torse(x, y, z) - .012); return z < 0 ? .2 : smax(Math.hypot(Math.max(0, Math.abs(x) - .026), r) - .02, y - 1.42, .03); };
  fur((x, y, z) => sm(col(x, y, z), smax(bande(x, y, z), .97 - y, .02), .03), [-.34, .93, -.3], [.34, 1.7, .4], cap.torse);
  const dA = v3(J.poignet).sub(v3(J.coude)).normalize(), pp = (u, k) => [k * (J.poignet[0] + dA.x * u), J.poignet[1] + dA.y * u, J.poignet[2] + dA.z * u];
  const manchette = (x, y, z) => { x = Math.abs(x); return sm(cone(x, y, z, pp(-.09, 1), pp(-.03, 1), .118, .122), 1e9, .01); };
  fur(manchette, [-.94, .82, -.2], [.94, 1.2, .24], null, { poids: x => [['avant' + (x > 0 ? 'G' : 'D'), 1]] });

  // jambes et bottes
  const capJ = []; for (const [c, k] of [['G', 1], ['D', -1]]) { const m = p => [p[0] * k, p[1], p[2]]; capJ.push(['cuisse' + c, m(J.hanche), m(J.genou), .1], ['tibia' + c, m(J.genou), m([.163, .2, -.01]), .085], ['pied' + c, m([.165, .09, -.04]), m([.176, .05, .08]), .06], ['orteil' + c, m([.18, .045, .17]), m([.183, .045, .22]), .05]); }
  const jambe = (x, y, z) => { x = Math.abs(x); return sm(cone(x, y, z, J.hanche, J.genou, .128, .098), cone(x, y, z, J.genou, J.cheville, .098, .085), .05) + .007 * bruit3(x * 12, y * 9, z * 12); };
  ajoute(peser(mailler(jambe, { min: [-.32, .3, -.18], max: [.32, 1.06, .2], pas: .016 }), rig, [...capJ, ['bassin', [-.05, 1, 0], [.05, 1, 0], .16]], .03), matSculpt(amb, drap, { echelle: 4, relief: .5, color: '#6b5560' }));
  const botte = (x, y, z) => { x = Math.abs(x); let d = cone(x, y, z, [.158, .44, .005], [.165, .13, -.02], .118, .092); d = sm(d, ell(x, y, z, .175, .075, .075, .078, .08, .175), .07); d = sm(d, ell(x, y, z, .166, .08, -.045, .072, .08, .08), .05); d += .006 * Math.sin(y * 95 + 2.5 * bruit3(x * 12, y * 9, z * 12)) * lisse(.3, .16, y) * lisse(.05, .13, y); d = smax(d, .022 - y, .012);
    const s = smax(ell(x, y, z, .173, .02, .04, .09, .5, .215), Math.abs(y - .019) - .017, .01); return Math.min(d, s); };
  ajoute(peser(mailler(botte, { min: [-.32, -.02, -.18], max: [.32, .5, .3], pas: .0115 }), rig, capJ, .025), mCuir);
  fur((x, y, z) => { x = Math.abs(x) - .157; const r = Math.hypot(x, z - .008); return Math.hypot(r - .112, y - .44) - .034; }, [-.34, .36, -.18], [.34, .52, .2], null, { poids: x => [['tibia' + (x > 0 ? 'G' : 'D'), 1]] });
  // gants
  const gant = symX(corps); ajoute(peser(mailler(gant, { min: [-1.05, .58, -.2], max: [1.05, 1.1, .3], pas: .0062, portee: .05 }), rig, null, .012, (x, y, z) => proches(x > 0 ? corps.capsMain('G') : corps.capsMain('D'), x, y, z, .011)), matSculpt(amb, cuir, { echelle: 7, relief: .5, color: '#d8b090' }));

  // ---- tête (en unités de tête) ----
  const B = .44; // hauteur des sourcils
  const visage = (x, y, z) => { const s = Math.abs(x); let d = ell(s, y, z, 0, .1, -.08, .92, 1.03, .98); d = sm(d, ell(s, y, z, 0, -.5, .2, .74, .6, .66), .3); d = sm(d, sph(s, y, z, .46, -.24, .58, .32), .22); d = sm(d, cone(s, y, z, [0, .43, .84], [.5, .4, .68], .15, .12), .16);
    d = smax(d, -sph(s, y, z, .355, .12, 1.0, .25), .14); d = sm(d, cone(s, y, z, [0, .34, .88], [0, -.02, 1.12], .1, .15), .16); d = sm(d, sph(s, y, z, 0, -.1, 1.2, .2), .08); d = sm(d, sph(s, y, z, .17, -.15, 1.06, .12), .06); d = smax(d, -sph(s, y, z, .085, -.25, 1.16, .045), .05);
    d = sm(d, cone(s, y, z, [0, -.70, .88], [.2, -.66, .82], .085, .05), .07); d = smax(d, -ell(s, y, z, 0, -.575, .86, .27, .035, .32), .035);
    d = sm(d, ell(s, y, z, .94, -.02, -.08, .1, .24, .17), .06); d -= .012 * Math.sin((y + .25 * s * s) * 42) * lisse(.52, .62, y) * lisse(.95, .75, y) * lisse(.3, .7, z); // rides du front
    d -= .010 * Math.sin(Math.atan2(y - .1, s - .3) * 16) * lisse(.62, .7, s) * lisse(.95, .8, s) * lisse(.35, .5, z) * lisse(-.25, 0, y); return d; };
  const cTete = (x, y, z) => { x = Math.abs(x); let k = [1, 1, 1]; const rouge = lin('#ff8b78'), nez = Math.max(0, 1 - Math.hypot(x, y + .1, z - 1.2) / .38), jo = Math.max(0, 1 - Math.hypot(x - .5, y + .2, z - .75) / .42); k = melange(k, rouge, Math.min(.6, nez * .8 + jo * .6)); const oe = Math.max(0, 1 - Math.hypot(x - .355, y - .1, z - .8) / .34); k = melange(k, lin('#b5786e'), oe * .75);
    const dedans = ell(x, y, z, 0, -.575, .80, .30, .075, .30); if (dedans < 0 && z < 1.02) k = melange(k, lin('#3a0d10'), lisse(1.0, .93, z)); else if (dedans < .09 && z > .8) k = melange(k, lin('#d4605a'), .6); return k; };
  const versMonde = g => { g.scale(U, U, U); g.translate(...C); return g; };
  const poidsTete = (x, y, z) => { const X = (x - C[0]) / U, Y0 = (y - C[1]) / U, Z = (z - C[2]) / U, a = Math.abs(X), c = X > 0 ? 'G' : 'D'; const av = lisse(.2, .8, Z), e = .025 + .35 * (1 - av) + .25 * lisse(.2, .6, a), j = lisse(-.575 + e, -.575 - e, Y0) * lisse(-.4, .3, Z), jo = .75 * Math.exp(-((a - .45) ** 2 + (Y0 + .25) ** 2) / .06) * av * (1 - j), so = .8 * Math.exp(-((a - .34) ** 2 / .06 + (Y0 - B) ** 2 / .018)) * av; const L = [['machoire', j], ['joue' + c, jo], ['sourcil' + c, so]]; L.push(['tete', Math.max(0, 1 - j - jo - so)]); return L; };
  const os = nom => () => [[nom, 1]];
  const mPeau = matSculpt(amb, chair, { echelle: [4.5, 4.5, 4.5], relief: .3, creux: '#5a1c14', fin: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.35,.22)*.07; { float mb=smoothstep(.16,.05,vTe.g); roughnessFactor=mix(roughnessFactor,1.,mb); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.012,.012),mb); }' });
  { const g = mailler(visage, { min: [-1.2, -1.3, -1.15], max: [1.2, .95, 1.5], pas: .032, teinte: cTete, portee: .3 }); ajoute(peser(versMonde(g), rig, null, 1, poidsTete), mPeau); }
  // yeux
  const yeux = [];
  const oeil = new THREE.SphereGeometry(.232 * U, 48, 32); oeil.rotateX(Math.PI / 2);
  for (const [c, k] of [['G', 1], ['D', -1]]) { const p = T(k * J.oeil[0], J.oeil[1], J.oeil[2]), g = oeil.clone(); g.translate(...p); const mo = matOeil(amb, p, .232 * U, k); yeux.push(mo); ajoute(peser(g, rig, null, 1, os('oeil' + c)), mo); 
    for (const [n, haut] of [['haut', 1], ['bas', 0]]) { const l = new THREE.SphereGeometry(.262 * U, 40, 20, 0, Math.PI * 2, 0, haut ? 1.24 : .98); if (!haut) l.rotateX(Math.PI); l.rotateX(haut ? -.02 : .02); epaissir(l); l.translate(...p); neutre(l, haut ? [.80, .62, .58] : [.86, .62, .56]); const mp = matSculpt(amb, chair, { echelle: 5, relief: .2, creux: '#5a1c14' }); mp.side = THREE.DoubleSide; ajoute(peser(l, rig, null, 1, os(n + c)), mp); } }
  // poils : sourcils, moustache, barbe, cheveux
  const h = (() => { let a = 5; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  const mBarbe = matSculpt(amb, barbe, { echelle: [4.2, 1.5, 4.2], relief: .55, creux: '#6c6a92', fin: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.9,.95,1.)*pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.5)*.08;' });
  { const L = []; for (const k of [1, -1]) for (let i = 0; i < 6; i++) { const u = i / 5, x = .10 + .46 * u; L.push(meche([[k * x, .40 + .06 * u - .04, .98 - .22 * u * u], [k * (x + .10), .52 + .06 * Math.sin(u * 3), 1.02 - .28 * u * u], [k * (x + .27), .52 + .03 * h() - .10 * u, .93 - .42 * u * u]], q => .085 * Math.sin(Math.PI * Math.min(1, .28 + q * .72)) ** .8 + .006, 5)); }
    const f = meches(L, .05); ajoute(peser(versMonde(mailler((x, y, z) => f(x, y, z), { min: [-1.0, .2, .3], max: [1.0, .8, 1.25], pas: .024, portee: .15, ombre: (x, y, z) => Math.min(f(x, y, z), visage(x, y, z)) })), rig, null, 1, x => [['sourcil' + (x > 0 ? 'G' : 'D'), 1]]), mBarbe); }
  { const L = [], R = (a, b, c) => q => (q < .25 ? a + (b - a) * q / .25 : b + (c - b) * ((q - .25) / .75) ** 1.4);
    for (const k of [1, -1]) for (let i = 0; i < 5; i++) { const u = i / 4; L.push(meche([[k * .03, -.36 - .10 * u, 1.10 - .02 * u], [k * (.25 + .05 * u), -.40 - .14 * u, 1.13 - .05 * u], [k * (.58 - .06 * u), -.60 - .20 * u, .98], [k * (.92 - .16 * u), -.62 - .26 * u, .84 + .03 * u], [k * (1.10 - .20 * u), -.40 - .30 * u, .84 + .04 * u]], R(.07, .125, .012), 9)); }
    const f = meches(L, .055); const p = (x, y, z) => { const a = Math.abs((x - C[0]) / U), c = x > 0 ? 'G' : 'D', q = lisse(.1, .7, a); return [['tete', 1 - .85 * q], ['joue' + c, .7 * q], ['machoire', .15 * q]]; };
    ajoute(peser(versMonde(mailler(f, { min: [-1.35, -1.15, .6], max: [1.35, -.15, 1.4], pas: .026, portee: .2, ombre: (x, y, z) => Math.min(f(x, y, z), visage(x, y, z)) })), rig, null, 1, p), mBarbe); }
  { const L = []; const R = (g, f) => q => g * Math.sin(Math.PI * Math.min(1, .32 + q * .68)) ** .7 + f;
    for (const [rang, n, long] of [[0, 13, 1], [1, 10, .8], [2, 8, .55]]) for (let i = 0; i < n; i++) { const u = (i / (n - 1) * 2 - 1), a = u * 1.62, x0 = Math.sin(a) * (.92 - .1 * rang), z0 = .12 + Math.cos(a) * (.70 + .05 * rang), y0 = -.80 + .82 * Math.abs(u) ** 2.2 - .05 * rang, l = long * (1.75 - .95 * Math.abs(u) ** 1.5) * (.92 + .16 * h()), tx = x0 * (.36 + .1 * h()), s = (h() - .5) * .28;
        L.push(meche([[x0, y0, z0], [x0 * 1.10 + s * .3, y0 - l * .3, z0 + .24], [x0 * .88 + s, y0 - l * .66, z0 * .85 + .56], [tx + s * .4, y0 - l, z0 * .7 + .78]], R(.17 - .012 * rang, .012), 9)); }
    // deux tresses cerclées d'or
    const tresse = (x, y, z) => { const s = Math.abs(x) - .30, u = (-1.35 - y) / 1.15; if (u < -.25 || u > 1.25) return 1; const zc = 1.36 + .06 * u, w = .145 - .04 * u, p = u * 17; let d = 9; for (let q = 0; q < 3; q++) { const f = p + q * 2.0944; d = sm(d, Math.hypot(s - Math.sin(f) * w * .62, z - zc - Math.sin(2 * f) * w * .34) - w * .56, .03); } return smax(d * .75, Math.abs(y + 1.92) - .60, .08); };
    const pointe = (x, y, z) => { const s = Math.abs(x) - .30; return cone(s, y, z, [0, -2.5, 1.42], [.02, -2.95, 1.42], .12, .012); };
    const m0 = meches(L, .022), bouche = (x, y, z) => ell(x, y, z, 0, -.53, .7, .37, .18, .9), masse = (x, y, z) => { let d = ell(x, y, z, 0, -.95, .40, .80, .72, .50); d = sm(d, cone(x, y, z, [0, -1.2, .75], [0, -1.95, 1.2], .42, .16), .2); return d; };
    const f = (x, y, z) => { let d = m0(x, y, z, masse(x, y, z) + .07); d = sm(d, tresse(x, y, z), .05); d = sm(d, pointe(x, y, z), .05); return smax(d, -bouche(x, y, z), .06); };
    const p = (x, y, z) => { const Y0 = (y - C[1]) / U, Z1 = (z - C[2]) / U, k = [Z1 > .55 && Math.abs(x) < .5 * U ? lisse(-.5, -.62, Y0) : lisse(-.2, -.9, Y0), lisse(-1.0, -1.7, Y0), lisse(-1.6, -2.2, Y0), lisse(-2.1, -2.7, Y0)]; return [['tete', 1 - k[0]], ['machoire', k[0] * (1 - k[1])], ['barbe1', k[1] * (1 - k[2])], ['barbe2', k[2] * (1 - k[3])], ['barbe3', k[3]]].filter(q => q[1] > .001); };
    ajoute(peser(versMonde(mailler(f, { min: [-1.25, -3.1, -.2], max: [1.25, .25, 1.85], pas: .034, portee: .3 })), rig, null, 1, p), mBarbe);
    const bague = (x, y, z) => { const s = Math.abs(x) - .30, r = Math.hypot(s, z - 1.42); return Math.min(smax(Math.abs(r - .145) - .022, Math.abs(y + 2.46) - .075, .02), Math.hypot(r - .16, y + 2.40) - .02, Math.hypot(r - .16, y + 2.52) - .02); };
    ajoute(peser(versMonde(mailler(bague, { min: [-.55, -2.65, 1.15], max: [.55, -2.28, 1.72], pas: .018, portee: .08 })), rig, null, 1, os('barbe3')), mOr);
    // cheveux sur les tempes et la nuque
    const Q = []; for (let i = 0; i < 17; i++) { const a = 1.25 + i / 16 * 3.78, x = Math.sin(a), z = Math.cos(a); Q.push(meche([[x * .95, .5, z * .95 - .06], [x * 1.08, .05, z * 1.05 - .06], [x * 1.04 + .1 * (h() - .5), -.45, z * 1.02 - .06], [x * 1.12, -.85 - .3 * h(), z * 1.15 - .08]], R(.17, .012), 7)); }
    const e = meches(Q, .06); ajoute(peser(versMonde(mailler(e, { min: [-1.4, -1.35, -1.45], max: [1.4, .7, .65], pas: .036, portee: .25 })), rig, null, 1, os('tete')), mBarbe); }
  // bonnet : bord de fourrure, étoffe qui retombe, grelot
  const calotte = [[0, .78, -.1], [.05, 1.3, -.2], [.2, 1.78, -.34], [.55, 2.0, -.5], [.98, 1.78, -.6], [1.26, 1.28, -.6], [1.36, .78, -.55]], rc = [.95, .78, .56, .42, .32, .23, .13];
  const etoffe = (x, y, z) => { let d = 9; for (let i = 0; i < 6; i++) d = sm(d, cone(x, y, z, calotte[i], calotte[i + 1], rc[i], rc[i + 1]), .12); d += .022 * Math.sin((y - z * .9) * 15 + 2 * bruit3(x * 2, y * 2, z * 2)) + .02 * bruit3(x * 3, y * 3, z * 3); return smax(d, .68 - y + .1 * z - Math.max(0, x - .8) * 4, .05); };
  const pB = (x, y, z) => { const X = (x - C[0]) / U, Y0 = (y - C[1]) / U, Z = (z - C[2]) / U, s = X > .75 ? 1.5 + (2 - Y0) : Math.max(0, Y0 - .78 + X * .7), k = [lisse(.5, 1.15, s), lisse(1.2, 1.7, s), lisse(1.9, 2.3, s)]; return [['tete', 1 - k[0]], ['bonnet1', k[0] * (1 - k[1])], ['bonnet2', k[1] * (1 - k[2])], ['bonnet3', k[2]]].filter(q => q[1] > .001); };
  ajoute(peser(versMonde(mailler(etoffe, { min: [-1.2, .4, -1.35], max: [1.7, 2.6, 1.05], pas: .042, portee: .3 })), rig, null, 1, pB), mDrap);
  { const f = (x, y, z) => { const r = Math.hypot(x, z + .08), Y0 = .86 + .10 * z + .02 * Math.sin(x * 5); return Math.hypot((r - .97) * 1.0, (y - Y0) * .74) - .185 - .035 * bruit3(x * 3.2, y * 3.2, z * 3.2); };
    const g = versMonde(mailler(f, { min: [-1.35, .2, -1.45], max: [1.35, 1.2, 1.3], pas: .05, portee: .25 })); peser(g, rig, null, 1, os('tete')); ajoute(g, matSculpt(amb, poil, { echelle: 6, relief: .3, creux: '#8088a8', color: '#c8c2cc' })); const [gi, m] = fourrure(g, amb, poil, { longueur: .032, echelle: 5.5, couches: 16 }); ajoute(gi, m, false); }
  { const p = [1.38, .56, -.54], f = (x, y, z) => { x -= p[0]; y -= p[1]; z -= p[2]; const r = Math.hypot(x, y, z); let d = Math.abs(r - .19) - .02; d = Math.max(d, -(Math.max(Math.abs(x) - .02, y + .02))); return Math.min(d, Math.hypot(Math.hypot(x, z) - .19, y) - .028, Math.hypot(x, y - .2, z) - .045); }; ajoute(peser(versMonde(mailler(f, { min: [1.1, .28, -.85], max: [1.7, .85, -.25], pas: .02, portee: .08 })), rig, null, 1, os('bonnet3')), mOr); }

  // basques du manteau : tissu simulé, galon brodé, ourlet de fourrure
  const uFeu = { value: 0 }, NUj = 42, NVj = 13, reposJ = []; for (let j = 0; j < NVj; j++) for (let i = 0; i < NUj; i++) { const a = .16 + i / (NUj - 1) * 5.963, k = j / (NVj - 1), e = 1 + .055 * k * Math.sin(a * 9); reposJ.push([Math.sin(a) * (.30 + .19 * k) * e, .965 - .60 * k, .012 + Math.cos(a) * (.262 + .2 * k) * e]); }
  const habille = (poser, t0, t1, vent) => {
    const M = new THREE.Matrix4(), cap2 = c => { const o = rig.os, a = o['cuisse' + c].p, b = o['tibia' + c].p, d = o['pied' + c].p; return [[a, b, .142], [b, d, .125]]; };
    const ti = cuireTissu({ uv: [7, 2], nu: NUj, nv: NVj, repos: reposJ, t0, t1, poser, vent, pesanteur: 11, iterations: 9, rappel: r => { const t = ancien(r); return t > 22.7 && t < 24.6 ? .07 : t > 13.4 && t < 15.6 ? .02 : .006; }, attaches: () => { M.compose(rig.os.bassin.p, rig.os.bassin.q, V3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-J.bassin[0], -J.bassin[1], -J.bassin[2])); return { origine: rig.os.bassin.p, q: rig.os.bassin.q, matrice: M, points: reposJ.slice(0, NUj).map(p => v3(p).applyMatrix4(M)) }; }, capsules: () => [...cap2('G'), ...cap2('D')] });
    const mJ = matiere(amb, drap, { side: THREE.DoubleSide, normale: .6, uniforms: { tB: { value: brocart.couleur }, tBo: { value: brocart.orm }, uFeu }, enteteSommet: 'varying vec2 vU;', deforme: 'vU=uv/vec2(7.,2.);', entete: 'varying vec2 vU; uniform sampler2D tB,tBo; uniform float uFeu;',
      surface: `{ float b=max(step(vU.y,.27),max(step(vU.x,.028),step(.972,vU.x))); float lis=smoothstep(.012,.0,abs(vU.y-.285)); vec2 q=vec2(vU.x*9.,vU.y*3.7*.25*4.); vec3 c=texture2D(tB,q*.5).rgb; vec4 o=texture2D(tBo,q*.5); if(gl_FrontFacing){ diffuseColor.rgb=mix(diffuseColor.rgb,c,b); roughnessFactor=mix(roughnessFactor,o.g,b); metalnessFactor=mix(metalnessFactor,o.b,b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.62,.2),lis); metalnessFactor=mix(metalnessFactor,1.,lis); roughnessFactor=mix(roughnessFactor,.32,lis); totalEmissiveRadiance+=vec3(1.,.55,.12)*uFeu*(o.b*b+lis)*1.6; } else diffuseColor.rgb*=vec3(.32,.2,.22); diffuseColor.rgb*=mix(.45,1.,smoothstep(1.,.8,vU.y)); }` });
    const j = new THREE.Mesh(ti.geo, mJ); j.frustumCulled = false; j.castShadow = j.receiveShadow = true; G.add(j);
    const { NU, NV, pos } = ti, nb = NU + 2 * (NV - 3), bo = bourrelet(nb, .034), lire = (i, o) => { const [u, w] = i < NV - 3 ? [0, i + 2] : i < NV - 3 + NU ? [i - (NV - 3), NV - 1] : [NU - 1, NV - 2 - (i - (NV - 3 + NU))]; const q = (w * NU + u) * 3; return o.set(pos[q], pos[q + 1], pos[q + 2]); };
    const pre = 'vRep=rep; vRn=vec3(0.,0.,1.);', eS = 'attribute vec3 rep;'; const bm = new THREE.Mesh(bo.geo, matSculpt(amb, poil, { echelle: 6, relief: 0, creux: '#8088a8', color: '#c8c2cc', deforme: pre, enteteSommet: eS })); const [gi, mf] = fourrure(bo.geo, amb, poil, { longueur: .034, echelle: 5.5, couches: 12, pre, eS }); const bf = new THREE.Mesh(gi, mf); bm.castShadow = true; bm.receiveShadow = bf.receiveShadow = true; bm.frustumCulled = bf.frustumCulled = false; G.add(bm, bf);
    return t => { ti.maj(t); bo.maj(lire); };
  };
  return { habille, uFeu, yeux, groupe: G, corps, rig, J, U, C, T, matieres: { drap: mDrap, or: mOr }, textures: { drap, poil, brocart } };
}
const symX = corps => (x, y, z) => corps.champMain(Math.abs(x), y, z);
export function proches(caps, x, y, z, douceur) { let m = 1e9; const L = caps.map(([n, a, b, r]) => { const d = cone(x, y, z, a, b, r, r); m = Math.min(m, d); return [n, d]; }); L.forEach(e => e[1] = Math.exp((m - e[1]) / douceur)); return L; }
export function neutre(g, c = [1, 1, 1]) { const n = g.attributes.position.count, t = new Float32Array(n * 3); for (let i = 0; i < n; i++) t.set(c, i * 3); g.setAttribute('teinte', new THREE.BufferAttribute(t, 3)); g.setAttribute('aoc', new THREE.BufferAttribute(new Float32Array(n).fill(.85), 1)); return g; }
function epaissir(g) { return g; }
export function matOeil(amb, p, r, k, { iris = ['#2f6fa8', '#8fd0ea'], blanc = '#e9e2da' } = {}) {
  const c = new THREE.Color(iris[0]), d = new THREE.Color(iris[1]), b = new THREE.Color(blanc), v = c => 'vec3(' + [c.r, c.g, c.b].map(x => x.toFixed(4)).join() + ')', uFeu = { value: 0 }, uTeinte = { value: new THREE.Color('#ffb52e') };
  const m = matiere(amb, null, { color: '#fff', roughness: .06, uniforms: { uFeu, uTeinte }, enteteSommet: 'varying vec3 vL;', deforme: `vL=(position-vec3(${p.map(x => x.toFixed(5)).join()}))/${r.toFixed(5)};`, entete: 'varying vec3 vL; uniform float uFeu; uniform vec3 uTeinte;',
    surface: `{ float q=length(vL.xy); float an=atan(vL.y,vL.x); float av=step(0.,vL.z); float st=.5+.5*sin(an*37.+sin(an*11.)*2.); vec3 ir=mix(${v(c)},${v(d)},smoothstep(.18,.42,q)*(.55+.45*st))*mix(1.,.35,smoothstep(.40,.47,q)); vec3 bl=${v(b)}*mix(vec3(1.),vec3(.85,.55,.5),smoothstep(.6,1.,q)*.6);
      vec3 co=mix(ir,bl,smoothstep(.455,.49,q)); co=mix(vec3(.004),co,smoothstep(.17,.20,q)); diffuseColor.rgb=mix(bl,co,av)*mix(.35,1.,smoothstep(.75,.25,vL.y)); totalEmissiveRadiance+=av*uTeinte*uFeu*(smoothstep(.5,.2,q)*(.4+st*.6)*4.+smoothstep(.95,.3,q)*.6); totalEmissiveRadiance+=av*vec3(1.)*smoothstep(.085,.05,length(vL.xy-vec2(${(-.15).toFixed(2)},.2)))*.8; }` });
  m.userData.uFeu = uFeu; m.userData.uTeinte = uTeinte; return m;
}
