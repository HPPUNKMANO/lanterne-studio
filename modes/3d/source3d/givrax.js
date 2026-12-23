// Givrax : grand sorcier maigre, corps de glace noire, voiles d'ombre violette, bois de cristal. Personnage original.
import * as THREE from 'three';
import { sm, smax, sph, ell, cone, meche, meches, mailler, lin, melange, lisse, bruit3 } from './sdf.js';
import { peser, peau, matSculpt, V3, v3, cuireTissu } from './rig.js';
import { Corps } from './corps.js';
import { matiere } from 'lanterne/matieres.js';
import { hasard, fusionner } from 'lanterne/outils.js';
import { proches, neutre, matOeil } from './noel.js';

const U = .162, C = [0, 2.36, .09], T = (x, y, z) => [C[0] + x * U, C[1] + y * U, C[2] + z * U];
const J = { bassin: [0, 1.2, 0], dos: [0, 1.38, -.005], torse: [0, 1.62, -.01], cou: [0, 1.94, -.01], tete: [0, 2.17, .03], epaule: [.235, 1.855, -.02], coude: [.50, 1.47, -.05], poignet: [.75, 1.11, .0], hanche: [.095, 1.17, 0], genou: [.12, .64, .03], cheville: [.13, .11, -.03], orteil: [.145, .035, .14], oeil: [.34, .14, .58], uniteTete: U };

// Cristal effilé à facettes nettes : prisme à n côtés, pointe décentrée.
export function cristal(L, r, n = 6, graine = 1, base = .75) {
  const h = hasard(graine), P = [], N = [], anneau = (y, k) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * 6.28318, q = r * k * (.82 + .36 * Math.abs(Math.sin(i * 2.4 + graine))); return V3(Math.cos(a) * q, y * L, Math.sin(a) * q); });
  const A = anneau(0, base), B = anneau(.42 + .1 * h(), 1), D = anneau(.80, .52), pt = V3((h() - .5) * r * .5, L, (h() - .5) * r * .5), bas = V3(0, -r * .4, 0);
  const tri = (a, b, c) => { const m = V3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize(); for (const q of [a, b, c]) { P.push(q.x, q.y, q.z); N.push(m.x, m.y, m.z); } };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(A[i], B[i], A[j]); tri(A[j], B[i], B[j]); tri(B[i], D[i], B[j]); tri(B[j], D[i], D[j]); tri(D[i], pt, D[j]); tri(A[j], bas, A[i]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); return neutre(g);
}
const entre = (g, a, b) => { const d = v3(b).sub(v3(a)).normalize(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d)); g.translate(...a); return g; };
export const pic = (a, b, r, s = 1, n = 6, base) => entre(cristal(v3(a).distanceTo(v3(b)), r, n, s, base), a, b);

export async function creerGivrax(ctx, amb) {
  const corps = new Corps(J, { main: { taille: 1.42, griffes: true }, tete: T }), rig = corps.rig, G = new THREE.Group(), uFeu = { value: 0 };
  const [glace, amethyste, voile] = await Promise.all([ctx.texture('glace-noire'), ctx.texture('cristal-amethyste'), ctx.texture('voile-ombre')]);
  const ajoute = (geo, mat, ombre = true) => { const m = peau(geo, mat, rig, ombre); G.add(m); return m; };
  const versMonde = g => { g.scale(U, U, U); g.translate(...C); return g; }, os = nom => () => [[nom, 1]];
  const lueurE = (f, r = 'vec3(.28,.16,.75)') => `vec3 eT=texture2D(tE,tq.zy).rgb*tw.x+texture2D(tE,tq.xz).rgb*tw.y+texture2D(tE,tq.xy).rgb*tw.z; float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.); totalEmissiveRadiance+=eT*(${f}+uFeu*1.3)+${r}*fr*(.35+uFeu*.45); { float d1=length(vMonde-uPlaie), d2=length(vMonde-uPlaieB); float br=uBrule*(1.3*exp(-d1*d1*5.)+exp(-d2*d2*7.)+.12); float lu=max(eT.b,max(eT.r,eT.g)), pu=.75+.25*sin(vMonde.y*23.+vMonde.x*17.+uBrT*13.); totalEmissiveRadiance=mix(totalEmissiveRadiance,vec3(1.35,.40,.05)*(lu*2.2+.10)*pu,min(.95,br)); diffuseColor.rgb*=1.-.6*min(1.,br); }`;
  const mGlace = matSculpt(amb, glace, { echelle: 2.6, relief: .8, creux: '#020108', uniforms: { uFeu }, entete: 'uniform float uFeu,uBrule,uBrT; uniform vec3 uPlaie,uPlaieB;', fin: lueurE('.9') });
  const mCristal = matSculpt(amb, amethyste, { echelle: [6, 2.4, 6], relief: .25, creux: '#12062c', uniforms: { uFeu }, entete: 'uniform float uFeu,uBrule,uBrT; uniform vec3 uPlaie,uPlaieB;', fin: 'diffuseColor.rgb*=.85; ' + lueurE('.55', 'vec3(.55,.28,1.)') });
  const mChair = matSculpt(amb, glace, { echelle: 4.2, relief: .35, creux: '#140a30', uniforms: { uFeu }, entete: 'uniform float uFeu,uBrule,uBrT; uniform vec3 uPlaie,uPlaieB;', couche: 'vec3 pl=vTe*(.80+.45*oT.a); diffuseColor.rgb=pl; roughnessFactor=mix(.34,.5,oT.a); metalnessFactor=0.;', fin: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.015,.05),smoothstep(.02,.35,(1.-vTe.g)*.3)*0.); ' + lueurE('.35*smoothstep(.55,.25,vTe.g)', 'vec3(.22,.18,.6)') });

  // ---- corps de glace : cage thoracique, taille fine, membres à arêtes ----
  const tronc = (x, y, z) => { x = Math.abs(x); let d = ell(x, y, z, 0, 1.70, -.02, .185, .24, .135); d = sm(d, cone(x, y, z, [0, 1.5, -.01], [0, 1.2, 0], .105, .10), .12); d = sm(d, ell(x, y, z, 0, 1.17, 0, .15, .09, .11), .06); d = sm(d, cone(x, y, z, [.05, 1.86, -.02], J.epaule, .06, .072), .06); d = sm(d, cone(x, y, z, [0, 1.85, -.02], [0, 2.32, .055], .064, .06), .06);
    d = sm(d, cone(x, y, z, [.02, 1.80, .10], [.11, 1.74, .095], .035, .03), .06); d += .010 * Math.sin(y * 62 + x * 16) * lisse(.03, .10, x) * lisse(1.45, 1.55, y) * lisse(1.74, 1.66, y) * lisse(-.02, .05, z); d = smax(d, -cone(x, y, z, [0, 1.80, .15], [0, 1.34, .135], .018, .012), .03); return d; };
  const bras = (x, y, z) => { x = Math.abs(x); let d = cone(x, y, z, J.epaule, J.coude, .062, .04); d = sm(d, ell(x - .325, y - 1.72, z + .03, 0, 0, 0, .05, .11, .05), .05); d = sm(d, cone(x, y, z, J.coude, [.60, 1.33, -.03], .046, .054), .03); d = sm(d, cone(x, y, z, [.60, 1.33, -.03], J.poignet, .054, .031), .04); return sm(d, cone(x, y, z, J.coude, [.52, 1.50, -.13], .038, .008), .03); };
  const jambe = (x, y, z) => { x = Math.abs(x); let d = cone(x, y, z, J.hanche, J.genou, .092, .052); d = sm(d, cone(x, y, z, [.12, .60, .0], [.125, .42, -.025], .05, .062), .05); d = sm(d, cone(x, y, z, [.125, .42, -.025], J.cheville, .06, .036), .05); d = sm(d, cone(x, y, z, [.12, .66, .06], [.12, .78, .10], .035, .006), .03); d = sm(d, cone(x, y, z, J.cheville, [.142, .045, .1], .046, .038), .05); for (const e of [-.035, 0, .035]) d = sm(d, cone(x, y, z, [.142 + e * .6, .045, .1], [.148 + e * 1.5, .018, .25], .024, .004), .02); return d; };
  const capB = [], capJ = []; for (const [c, k] of [['G', 1], ['D', -1]]) { const m = p => [p[0] * k, p[1], p[2]]; capB.push(['clav' + c, m([.08, 1.86, -.02]), m([.19, 1.86, -.02]), .055], ['bras' + c, m([.26, 1.82, -.02]), m(J.coude), .05], ['avant' + c, m(J.coude), m([.73, 1.13, 0]), .045]); capJ.push(['cuisse' + c, m([.1, 1.1, 0]), m(J.genou), .07], ['tibia' + c, m(J.genou), m([.128, .2, -.03]), .05], ['pied' + c, m([.13, .09, -.03]), m([.14, .05, .07]), .04], ['orteil' + c, m([.145, .035, .15]), m([.148, .02, .25]), .03]); }
  const capT = [['bassin', [0, 1.12, 0], [0, 1.24, 0], .12], ['dos', [0, 1.36, 0], [0, 1.48, 0], .11], ['torse', [0, 1.6, 0], [0, 1.82, 0], .16], ['cou', [0, 1.98, 0], [0, 2.1, .02], .05], ['tete', [0, 2.22, .04], [0, 2.4, .07], .06]];
  const main = (x, y, z) => corps.champMain(Math.abs(x), y, z), poids = (caps, k) => (x, y, z) => proches(caps, x, y, z, k);
  ajoute(peser(mailler((x, y, z) => sm(sm(tronc(x, y, z), bras(x, y, z), .05), jambe(x, y, z), .05), { min: [-.86, -.02, -.24], max: [.86, 2.44, .32], pas: .0115 }), rig, [...capT, ...capB, ...capJ], .022), mGlace);
  ajoute(peser(mailler((x, y, z) => main(x, y, z), { min: [-1.2, .56, -.28], max: [1.2, 1.22, .36], pas: .0062, portee: .05 }), rig, null, 1, (x, y, z) => proches(x > 0 ? corps.capsMain('G') : corps.capsMain('D'), x, y, z, .009)), mGlace);

  // ---- tête : long visage taillé, pommettes hautes, menton en pointe ----
  const visage = (x, y, z) => { const s = Math.abs(x); let d = ell(s, y, z, 0, .28, -.12, .74, .92, .92); d = sm(d, ell(s, y, z, 0, -.42, .22, .47, .85, .46), .28); d = sm(d, cone(s, y, z, [.34, -.16, .62], [.62, .08, .22], .15, .12), .14); d = smax(d, -ell(s, y, z, .62, -.68, .55, .22, .42, .4), .22);
    d = sm(d, cone(s, y, z, [0, -1.0, .52], [0, -1.42, .72], .19, .055), .14); d = smax(d, -sph(s, y, z, .335, .13, .90, .235), .10); d = sm(d, cone(s, y, z, [.05, .24, .84], [.62, .52, .48], .10, .07), .09); d = sm(d, cone(s, y, z, [0, .30, .82], [0, -.28, 1.12], .075, .058), .09); d = sm(d, cone(s, y, z, [0, -.28, 1.12], [0, -.36, 1.02], .055, .05), .04); d = sm(d, sph(s, y, z, .075, -.34, .95, .062), .05);
    const yb = -.70 + .30 * s * s + .10 * s; d = sm(d, cone(s, y, z, [0, -.635, .76], [.24, -.60, .63], .055, .02), .06); d = sm(d, cone(s, y, z, [0, -.80, .77], [.17, -.765, .66], .065, .02), .06); d = smax(d, -Math.max(Math.hypot((y - yb), Math.max(0, .45 - z)) - .021 * lisse(.42, .2, s) - .003, s - .42), .02);
    d = sm(d, cone(s, y, z, [.0, .62, .66], [.0, 1.1, .3], .10, .05), .16); for (const q of [.17, .33]) d = sm(d, cone(s, y, z, [q, .74, .60 - q * .3], [q * 1.5, 1.12, .12], .05, .03), .10); d = sm(d, cone(s, y, z, [.70, .02, -.05], [1.12, .34, -.42], .13, .015), .08); return d; };
  const cT = (x, y, z) => { const s = Math.abs(x); let k = lin('#8d86c9'); k = melange(k, lin('#b9b6ea'), lisse(.5, 1.0, z) * lisse(-1.3, -.2, y)); const oe = Math.exp(-((s - .335) ** 2 + (y - .1) ** 2) / .06) * lisse(.3, .6, z); k = melange(k, lin('#1b0f3f'), Math.min(1, oe * 1.15)); k = melange(k, lin('#241a52'), lisse(.05, -.5, z)); k = melange(k, lin('#191040'), lisse(.75, 1.15, y)); k = melange(k, lin('#2c1c5c'), lisse(-1.05, -1.42, y) * .7);
    const yb = -.70 + .30 * s * s + .10 * s; k = melange(k, lin('#1a0b36'), Math.exp(-((y - yb) ** 2) / .0022) * lisse(.45, .3, s) * lisse(.4, .6, z)); k = melange(k, lin('#4c3a8c'), Math.exp(-((s - .56) ** 2 + (y + .55) ** 2) / .05) * .7); return k; };
  const pTete = (x, y, z) => { const X = (x - C[0]) / U, Y = (y - C[1]) / U, Z = (z - C[2]) / U, a = Math.abs(X), c = X > 0 ? 'G' : 'D', av = lisse(.1, .6, Z), yb = -.70 + .30 * a * a + .1 * a, e = .012 + .4 * lisse(.25, .55, a) + .5 * (1 - av), j = lisse(yb + e, yb - e, Y) * lisse(-.35, .15, Z), so = .85 * Math.exp(-((a - .33) ** 2 / .07 + (Y - .40) ** 2 / .016)) * av, jo = .7 * Math.exp(-((a - .40) ** 2 / .03 + (Y + .5) ** 2 / .05)) * av * (1 - j); return [['machoire', j], ['sourcil' + c, so], ['joue' + c, jo], ['tete', Math.max(0, 1 - j - so - jo)]]; };
  ajoute(peser(versMonde(mailler(visage, { min: [-1.25, -1.6, -1.15], max: [1.25, 1.4, 1.35], pas: .029, teinte: cT, portee: .28 })), rig, null, 1, pTete), mChair);
  for (const [c, k] of [['G', 1], ['D', -1]]) { const p = T(k * J.oeil[0], J.oeil[1], J.oeil[2]), g = new THREE.SphereGeometry(.215 * U, 40, 28); g.rotateX(Math.PI / 2); g.translate(...p); const mo = matOeil(amb, p, .215 * U, k, { iris: ['#5a18d8', '#e0a8ff'], blanc: '#2a1a55' }); mo.userData.fente = true; ajoute(peser(g, rig, null, 1, os('oeil' + c)), mo); corps['oeil' + c] = mo;
    for (const [n, haut] of [['haut', 1], ['bas', 0]]) { const l = new THREE.SphereGeometry(.244 * U, 36, 18, 0, Math.PI * 2, 0, haut ? 1.12 : 1.0); if (!haut) l.rotateX(Math.PI); l.translate(...p); neutre(l, lin(haut ? '#352663' : '#3b2b70')); const m = matSculpt(amb, glace, { echelle: 5, relief: .2, couche: 'diffuseColor.rgb=vTe*(.8+.4*oT.a); roughnessFactor=.45;' }); m.side = THREE.DoubleSide; ajoute(peser(l, rig, null, 1, os(n + c)), m); } }

  // ---- bois de cristal, couronne de piques, épaulières, collerette ----
  const parOs = {}, met = (nom, ...g) => (parOs[nom] ??= []).push(...g), t = T;
  for (const k of [1, -1]) { const a = (x, y, z) => t(k * x, y, z), q = k > 0 ? 0 : 3, s = i => 10 + i * 7 + q;
    met('tete', pic(a(.42, .85, -.02), a(1.15, 1.75, -.35), .22 * U, s(1)), pic(a(1.10, 1.66, -.33), a(1.72, 2.62, -.18), .19 * U, s(2)), pic(a(1.64, 2.48, -.2), a(1.62, 3.72, -.42), .15 * U, s(3)), pic(a(1.02, 1.62, -.3), a(1.10, 2.62, .28), .13 * U, s(4)), pic(a(1.66, 2.5, -.2), a(2.55, 3.02, .05), .13 * U, s(5)), pic(a(1.42, 2.2, -.24), a(2.32, 2.05, -.42), .11 * U, s(6)), pic(a(1.64, 3.0, -.3), a(1.18, 3.5, .02), .09 * U, s(7)), pic(a(.6, 1.05, -.1), a(.72, 1.60, .38), .09 * U, s(8)));
    for (let i = 0; i < 4; i++) met('tete', pic(a(.10 + i * .19, .98 - i * .10, -.05 - i * .16), a(.18 + i * .36, 1.62 - i * .24 + (i % 2) * .2, -.85 - i * .10), (.13 - i * .012) * U, s(9 + i)));
    const e = (x, y, z) => [k * x, y, z]; met('clav' + (k > 0 ? 'G' : 'D'), pic(e(.19, 1.88, -.03), e(.47, 2.12, -.10), .060, s(14)), pic(e(.23, 1.87, .02), e(.55, 1.97, .03), .050, s(15)), pic(e(.21, 1.89, -.07), e(.38, 2.24, -.22), .046, s(16)), pic(e(.26, 1.85, -.05), e(.52, 1.86, -.17), .040, s(17)), pic(e(.16, 1.89, .02), e(.30, 2.10, .09), .036, s(18)));
    for (let i = 0; i < 7; i++) { const an = 1.1 + i * .32, r0 = .10, r1 = .235 + .05 * (i % 2); met('torse', pic([k * Math.sin(an) * r0, 1.90, Math.cos(an) * r0 - .02], [k * Math.sin(an) * r1, 2.17 + .16 * Math.min(1, i / 4) + .06 * (i % 2), Math.cos(an) * r1 - .06], .030, s(20 + i))); }
    met('avant' + (k > 0 ? 'G' : 'D'), pic(e(.555, 1.41, -.07), e(.60, 1.56, -.24), .026, s(30)), pic(e(.61, 1.33, -.06), e(.68, 1.42, -.19), .021, s(31))); }
  for (const nom in parOs) ajoute(peser(fusionner(parOs[nom]), rig, null, 1, os(nom)), mCristal);
  met('dos', 0); const coeur = pic([0, 1.80, .095], [0, 1.60, .125], .036, 3); ajoute(peser(coeur, rig, null, 1, os('torse')), mCristal);

  // ---- voiles d'ombre : cape et robe ouverte ----
  const mVoile = (u, v, bas) => { const m = matiere(amb, voile, { side: THREE.DoubleSide, normale: .8, alphaTest: .5, uniforms: { uFeu }, enteteSommet: 'varying vec2 vU;', deforme: `vU=uv/vec2(${u.toFixed(2)},${v.toFixed(2)});`, entete: 'varying vec2 vU; uniform float uFeu,uBrule,uBrT; uniform vec3 uPlaie,uPlaieB;',
      surface: `{ float n=texture2D(map,vec2(vU.x*3.,.37)).a, d=texture2D(normalMap,vec2(vU.x*7.,vU.y*.6)).x+.5*texture2D(roughnessMap,vec2(vU.x*17.,vU.y*1.3)).a; float dent=abs(fract(vU.x*${bas.toFixed(1)}+.13*sin(vU.x*41.))*2.-1.); float lim=.02+.17*dent*dent+.10*(d-.7); if(vU.y<lim) discard; float b=smoothstep(.10,.0,vU.y-lim);
        diffuseColor.rgb*=mix(1.,.35,gl_FrontFacing?0.:1.); totalEmissiveRadiance+=mix(vec3(.32,.10,.95)*(.7+uFeu*2.),vec3(2.2,.70,.08),min(1.,uBrule))*b*b; totalEmissiveRadiance+=vec3(.16,.09,.45)*pow(1.-abs(dot(normalize(vViewPosition),normal)),3.)*.5; }` }); m.alphaTest = 0; return m; };
  const habille = (poser, t0, t1, vent) => {
    const M = new THREE.Matrix4(), O = rig.os, mat = nom => M.compose(O[nom].p, O[nom].q, V3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-rig.repos[nom].x, -rig.repos[nom].y, -rig.repos[nom].z)), caps = () => [[O.cuisseG.p, O.tibiaG.p, .10], [O.cuisseD.p, O.tibiaD.p, .10], [O.tibiaG.p, O.piedG.p, .08], [O.tibiaD.p, O.piedD.p, .08], [O.bassin.p, O.torse.p, .15], [O.torse.p, O.cou.p, .16]];
    const faire = (nom, nu, nv, repos, mt, p, uv) => { const at = repos.slice(0, nu), ti = cuireTissu({ uv, nu, nv, repos, t0, t1, poser, vent, pesanteur: p, iterations: 9, frein: .99, attaches: () => { mat(nom); return { origine: O[nom].p, matrice: M, points: at.map(q => v3(q).applyMatrix4(M)) }; }, capsules: caps }); const m = new THREE.Mesh(ti.geo, mt); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; G.add(m); return ti; };
    const RC = [], nc = 26, mc = 24; for (let j = 0; j < mc; j++) for (let i = 0; i < nc; i++) { const u = i / (nc - 1) * 2 - 1, k = j / (mc - 1), a = u * 1.75; RC.push([Math.sin(a) * (.26 + .42 * k), 1.90 - 1.80 * k + .02 * Math.cos(u * 9), -.03 - Math.cos(a) * (.13 + .35 * k) + .018 * Math.sin(u * 22)]); }
    const RR = [], nr = 34, mr = 15; for (let j = 0; j < mr; j++) for (let i = 0; i < nr; i++) { const k = j / (mr - 1), a = .42 + i / (nr - 1) * 5.443; RR.push([Math.sin(a) * (.135 + .27 * k), 1.20 - 1.02 * k, Math.cos(a) * (.115 + .28 * k)]); }
    const a = faire('torse', nc, mc, RC, mVoile(3, 3, 9), 6.5, [3, 3]), b = faire('bassin', nr, mr, RR, mVoile(3, 1.6, 13), 9, [3, 1.6]);
    return t => { a.maj(t); b.maj(t); };
  };
  return { habille, uFeu, groupe: G, corps, rig, J, U, C, T, textures: { glace, amethyste, voile }, mCristal, yeux: [corps.oeilG, corps.oeilD] };
}
