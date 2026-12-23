// Impacts : tout ce qui se passe QUAND un sort touche. Feu d'étoile, braises, givre, cristaux, vague de glace, anneaux de choc.
// Temps réel partout (voir temps.js) ; aucun état gardé d'une image à l'autre.
import * as THREE from 'three';
import { hasard, borne, doux, mix, sortie } from 'lanterne/outils.js';
import { matSculpt, V3, v3 } from './rig.js';
import { cristal } from './givrax.js';
import { OR, VIO, GIVRE, NEIGE, BLANC } from './effets.js';
import { B, neuf, SOUFFLE_FEU, LANCER, GEL, DEGEL } from './temps.js';
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const FEU = [1, .42, .08], FUMEE = [.13, .11, .16], GLACE = [.42, .62, 1], VAPEUR = [.50, .52, .66];
const quad = max => { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); for (const n of ['aA', 'aB', 'aC']) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; return g; };
const BR = 'float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }';

// Flammes : langues de feu face caméra, plantées sur un point et tirées vers le haut (ou à l'opposé du mouvement).
class Flammes {
  constructor(uT, max = 260) { this.max = max; this.g = quad(max); this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ ...PRE, uniforms: { uT },
    vertexShader: 'attribute vec4 aA,aB,aC; varying vec2 vQ; varying vec4 vB; void main(){ vQ=vec2(position.x*2.,position.y+.5); vB=aB; vec4 a=viewMatrix*vec4(aA.xyz,1.); vec3 u=(viewMatrix*vec4(aC.xyz,0.)).xyz; vec2 y=u.xy; float l=length(y); y=l>1e-3?y/l:vec2(0.,1.); vec2 x=vec2(y.y,-y.x); a.z+=.10; a.xy+=x*vQ.x*aA.w*.62+y*(vQ.y-.12)*aA.w*2.1; vB.y*=smoothstep(.3,1.2,-a.z); gl_Position=projectionMatrix*a; }',
    fragmentShader: 'varying vec2 vQ; varying vec4 vB; uniform float uT; ' + BR + ' void main(){ float y=vQ.y, s=vB.x*37.; float a=n(vec2(vQ.x*1.7+s,y*2.6-uT*3.4+s)), b=n(vec2(vQ.x*4.2-s,y*6.-uT*6.2)), q=a*.65+b*.35; float x=vQ.x+(q-.5)*1.5*y+(a-.5)*.3; float w=.80*pow(max(0.,1.-y),.75)*smoothstep(-.02,.22,y)+.001; float d=1.-abs(x)/w; float f=smoothstep(0.,.5,d+(q-.55)*.9)*smoothstep(1.,.6,y+(.5-q)*.5); float c=smoothstep(.25,1.,d)*smoothstep(.75,.05,y); vec3 k=mix(vec3(1.,.20,.02),vec3(1.25,.62,.13),c); k=mix(k,vec3(.45,.16,1.),vB.z); f*=vB.y; f*=.62+.55*smoothstep(.30,.62,b); gl_FragColor=vec4(k*f*.86,f*.42); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; }
  debut() { this.n = 0; }
  met(p, s, graine, f, haut, violet = 0) { if (this.n >= this.max || f <= .01 || s <= .005) return; const i = this.n++ * 4, A = this.g.attributes; A.aA.array.set([p.x, p.y, p.z, s], i); A.aB.array.set([graine, f, violet, 0], i); A.aC.array.set([haut.x, haut.y, haut.z, 0], i); }
  fin() { this.g.instanceCount = this.n; for (const k of ['aA', 'aB', 'aC']) this.g.attributes[k].needsUpdate = true; this.mesh.visible = this.n > 0; }
}
// Anneaux de choc face caméra : bord net, déchiré par le bruit.
class Anneaux {
  constructor(L) { this.L = L; this.g = quad(L.length); this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ ...PRE, vertexShader: 'attribute vec4 aA,aB,aC; varying vec2 vQ; varying vec4 vB; void main(){ vQ=position.xy*2.; vB=aB; vec4 a=viewMatrix*vec4(aA.xyz,1.); a.xy+=vQ*aA.w; vB.w*=smoothstep(.6,1.8,-a.z); gl_Position=projectionMatrix*a; }',
    fragmentShader: 'varying vec2 vQ; varying vec4 vB; ' + BR + ' void main(){ float r=length(vQ), a=atan(vQ.y,vQ.x), k=1.-vB.w; float q=n(vec2(a*3.+9.,3.))*.6+n(vec2(a*7.+40.,r*5.))*.4; float e=exp(-pow((r-.88-.06*(q-.5))*(24.+22.*q),2.))*(.15+.85*smoothstep(.25,.75,q))+exp(-pow((r-.70)*9.,2.))*q*q*.22; gl_FragColor=vec4(vB.rgb*e*1.5*vB.w*smoothstep(1.,.95,r),0.); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; }
  maj(t) { let n = 0; const A = this.g.attributes; for (const o of this.L) { const k = (t - o.t) / o.d; if (k <= 0 || k >= 1) continue; const r = o.r * (1 - (1 - k) ** 2.6); A.aA.array.set([...o.p, r], n * 4); A.aB.array.set([...o.c, (1 - k) ** 1.5], n * 4); n++; } this.g.instanceCount = n; A.aA.needsUpdate = A.aB.needsUpdate = true; this.mesh.visible = n > 0; }
}

export function creerImpacts({ scene, amb, N, G, E, T, poserN, poserG, mC, choc }) {
  Object.assign(amb.uBrT, { value: 0 }); const os = (P, n) => P.rig.os[n];
  // ---- points d'ancrage sur les corps (pose de repos) ----
  const K = G.J, R = N.J, m = (p, k) => [p[0] * k, p[1], p[2]], h = hasard(515);
  const segG = [['torse', [0, 1.55, 0], [0, 1.84, 0], .15, 3], ['dos', [0, 1.34, 0], [0, 1.52, 0], .11, 2]], segN = [['torse', [0, 1.20, 0], [0, 1.42, 0], .27, 3], ['dos', [0, 1.0, 0], [0, 1.15, 0], .29, 1.6], ['bassin', [0, .84, 0], [0, .96, 0], .29, 1]];
  for (const [c, k] of [['G', 1], ['D', -1]]) { segG.push(['clav' + c, m([.12, 1.88, 0], k), m(K.epaule, k), .06, 1.6], ['bras' + c, m(K.epaule, k), m(K.coude, k), .05, 1.4], ['avant' + c, m(K.coude, k), m(K.poignet, k), .045, 1.2], ['cuisse' + c, m(K.hanche, k), m(K.genou, k), .07, .8]); segN.push(['bras' + c, m(R.epaule, k), m(R.coude, k), .115, 2], ['avant' + c, m(R.coude, k), m(R.poignet, k), .095, 1.6], ['cuisse' + c, m(R.hanche, k), m(R.genou, k), .15, .8]); }
  const ancres = (S, n) => { const tot = S.reduce((s, e) => s + e[4], 0); return Array.from({ length: n }, () => { let q = h() * tot, s = S[0]; for (const e of S) { if ((q -= e[4]) <= 0) { s = e; break; } } const a = v3(s[1]), b = v3(s[2]), d = b.clone().sub(a).normalize(), u = V3(h() - .5, h() - .5, h() - .5).cross(d).normalize(); return { os: s[0], p: a.lerp(b, h()).addScaledVector(u, s[3]), u, g: h(), g2: h(), g3: h() }; }); };
  const aG = ancres(segG, 64), aN = ancres(segN, 78), pt = (P, a) => P.rig.point(a.os, a.p.clone());

  // ---- feu d'étoile sur Givrax ----
  const T1 = 15.24, T2 = 15.70, T3 = neuf(22.46), TF = neuf(23.98), IMP = [-4.75, .9, 0];
  // intensité de l'incendie : premier contact, second contact, étouffé d'un souffle ; puis à nouveau après le rayon
  const brule = t => { if (t < T1 || t > neuf(23.99)) return 0; if (t < B + 3) return (.45 * doux(T1, T1 + .15, t) + .55 * doux(T2, T2 + .25, t)) * (1 - doux(SOUFFLE_FEU - .02, SOUFFLE_FEU + .22, t)) + .10 * doux(SOUFFLE_FEU, SOUFFLE_FEU + .2, t) * (1 - doux(B + 1.8, B + 3, t)); return doux(T3 - .02, T3 + .15, t); };
  const flammes = new Flammes(amb.uBrT), HAUT = V3(0, 1, 0);
  // foyers posés sur la neige : [x, z, début, fin, taille]
  const sols = []; for (let i = 0; i < 16; i++) sols.push([-3.6 + (h() - .5) * 2.0, (h() - .5) * 1.8, T2 + .10 + .3 * h(), SOUFFLE_FEU + .25 * h(), .10 + .14 * h()]); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = .4 + 2.5 * Math.sqrt(h()); sols.push([IMP[0] + Math.cos(a) * r, Math.sin(a) * r, TF + .04 + r * .06, neuf(25.2) - .5 * h(), .16 + .22 * h()]); } for (let i = 0; i < 14; i++) { const a = h() * 6.28, r = .5 + 1.1 * h(); sols.push([3.6 + Math.cos(a) * r, Math.sin(a) * r, DEGEL + .05 + r * .08, DEGEL + .7 + .4 * h(), .09 + .10 * h()]); }

  // braises, fumée, étincelles tenaces : elles naissent sur le corps en mouvement
  const surG = (t, q) => { poserG(t); return pt(G, aG[Math.floor(q() * aG.length)]); }, surN = (t, q) => { poserN(t); return pt(N, aN[Math.floor(q() * aN.length)]); }, arr = (p, q, k = .06) => [p.x + (q() - .5) * k, p.y + (q() - .5) * k, p.z + (q() - .5) * k];
  const em = o => E.emet({ ...o, reel: 1 }), boule = (v, haut = 0) => q => { const a = q() * 6.283, c = q() * 2 - 1, s = Math.sqrt(1 - c * c), k = v * (.25 + .75 * q()); return [Math.cos(a) * s * k, Math.abs(c) * k * .9 + haut, Math.sin(a) * s * k]; }, disque = (v, y) => q => { const a = q() * 6.283, k = v * (.35 + .65 * q()); return [Math.cos(a) * k, y * q(), Math.sin(a) * k]; };
  const braises = (de, a, n, f, c = FEU, o = {}) => em({ t: de, duree: a - de, n, pos: (t, q) => arr(f(t, q), q), vit: q => [(q() - .5) * 1.1, .6 + 1.9 * q(), (q() - .5) * 1.1], vie: [.5, 1.5], taille: [.007, .020], couleur: c, force: 7, frein: 1.1, chute: .5, file: .03, ...o });
  const fumee = (de, a, n, f, c = FUMEE, s = 1) => em({ t: de, duree: a - de, n, pos: (t, q) => arr(f(t, q), q, .2), vit: q => [(q() - .5) * .5, .7 + 1.0 * q(), (q() - .5) * .5 - .2], vie: [.7, 1.6], taille: [.07 * s, .20 * s], couleur: c, force: .8, frein: .9, chute: .3, opaque: .8, croit: 1.6 });
  braises(T1, SOUFFLE_FEU, 1500, surG); fumee(T1 + .2, SOUFFLE_FEU, 100, surG); braises(T3, TF, 1400, surG); fumee(T3 + .1, TF, 34, surG);
  // gerbe dirigée : ce qui est arraché au point d'impact, dans l'axe du coup
  const gerbe = (t, p, ax, v, n, c, f = 9, o = {}) => em({ t, duree: .05, n, pos: (_, q) => arr(V3(...p), q, .12), vit: q => { const b = boule(v * .55)(q), k = v * (.2 + .8 * q()); return [b[0] + ax[0] * k, b[1] + ax[1] * k, b[2] + ax[2] * k]; }, vie: [.4, 1.5], taille: [.008, .026], couleur: c, force: f, frein: 1.9, chute: -5, file: .045, ...o });
  const neige = (t, p, v, n, s = 1, c = NEIGE, y = .6) => em({ t, duree: .07, n, pos: (_, q) => [p[0] + (q() - .5) * .7 * s, p[1], p[2] + (q() - .5) * .7 * s], vit: disque(v, v * y), vie: [.7, 1.7], taille: [.07 * s, .24 * s], couleur: c, force: .5, frein: 2.4, chute: -2.4, opaque: .9, croit: 1.3 });
  const P1 = [-2.45, 1.86, .05], Pb = [-3.0, 1.62, 0];
  gerbe(T1, P1, [-.6, .3, .2], 7, 700, FEU, 9); gerbe(T2, Pb, [-.8, .25, .2], 10, 1100, FEU, 9); gerbe(T2, Pb, [-.5, .5, 0], 6, 350, VIO, 9); neige(T1, [-3.1, .06, 0], 3.5, 40); neige(T2, [-3.3, .06, 0], 6, 90, 1.2);
  gerbe(T3, [-4.0, 1.5, 0], [-.9, .3, 0], 12, 1100, FEU, 9); neige(T3, [-4.4, .06, -.6], 6, 26, 1.0);
  gerbe(TF, IMP, [0, .9, 0], 13, 1100, FEU, 7, { vie: [.7, 2.2] }); neige(TF + .02, [-4.7, .05, 0], 9, 110, 1.4, [.62, .56, .60], 1.0); fumee(TF + .15, TF + 1.1, 70, (t, q) => V3(IMP[0] + (q() - .5) * 2.6, .15, (q() - .5) * 2.4), FUMEE, 1.8); braises(TF + .1, TF + 1.4, 1100, (t, q) => V3(IMP[0] + (q() - .5) * 4.5, .1 + .4 * q(), (q() - .5) * 4));
  // le souffle violet qui étouffe les flammes
  gerbe(SOUFFLE_FEU, [-4.3, 1.5, 0], [0, .2, 0], 9, 900, VIO, 9); gerbe(SOUFFLE_FEU, [-4.3, 1.5, 0], [0, .3, 0], 7, 500, FEU, 7); neige(SOUFFLE_FEU, [-4.3, .06, 0], 6, 80, 1.2); fumee(SOUFFLE_FEU, SOUFFLE_FEU + .5, 60, surG, FUMEE, 1.2);

  // ---- vague de givre : une crête de lames qui court vers le Père Noël ----
  const X0 = -3.35, X1 = 3.0, front = t => mix(X0, X1, borne((t - LANCER) / (GEL - LANCER))), arrive = x => LANCER + (x - X0) / (X1 - X0) * (GEL - LANCER);
  const mGi = matSculpt(amb, G.textures.glace, { echelle: 3.4, relief: .35, creux: '#1a2a66', fin: 'diffuseColor.rgb=mix(vec3(.16,.26,.66),vec3(.42,.58,.92),smoothstep(.2,.9,oT.a)); roughnessFactor=.14; metalnessFactor=0.; totalEmissiveRadiance=vec3(.03,.06,.22)+vec3(.20,.34,.95)*pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.4)*.75;' });
  const lames = []; for (let i = 0; i < 92; i++) { const u = (i + h()) / 92, x = mix(-3.0, 2.72, u), l = .16 + .62 * u, z = (h() - .5) * 2 * l, s = (.30 + .75 * h()) * (.55 + .65 * u) * (1 - .45 * Math.abs(z)); lames.push({ x, z, s: x > 1.9 ? s * .62 : s, t: arrive(x) - .03 + .05 * h(), q: new THREE.Quaternion().setFromUnitVectors(HAUT, V3(.75 + .3 * h(), 1, z * .8).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(HAUT, h() * 6)) }); }
  const mL = new THREE.InstancedMesh(cristal(1, .13, 6, 33, 1.05), mGi, lames.length); mL.frustumCulled = false; mL.castShadow = mL.receiveShadow = true; scene.add(mL);
  em({ t: LANCER, duree: GEL - LANCER, n: 1500, pos: (t, q) => [front(t) - .3 * q(), .15 + .9 * q() ** 2, (q() - .5) * 1.5], vit: q => [3 + 5 * q(), .5 + 3.2 * q(), (q() - .5) * 4], vie: [.3, .9], taille: [.008, .022], couleur: GLACE, force: 7, frein: 2.4, chute: -4, file: .045 });
  em({ t: LANCER, duree: GEL - LANCER, n: 210, pos: (t, q) => [front(t), .08, (q() - .5) * 1.2], vit: q => [1.5 + 3 * q(), 1 + 2.4 * q(), (q() - .5) * 3], vie: [.6, 1.3], taille: [.08, .24], couleur: NEIGE, force: .5, frein: 2.2, chute: -2, opaque: .8, croit: 1.4 });
  gerbe(LANCER, [-3.5, .4, 0], [.6, .3, 0], 6, 500, VIO, 9);
  // le choc : givre en plein corps
  gerbe(GEL, [2.62, 1.2, 0], [.55, .4, .1], 9, 1300, GLACE, 8); gerbe(GEL, [2.62, 1.2, 0], [.2, .5, .3], 6, 450, VIO, 8); neige(GEL, [2.8, .3, 0], 6, 100, 1.2, NEIGE, .9);
  // glissade : la neige gicle derrière les bottes
  em({ t: GEL + .16, duree: .34, n: 130, pos: (t, q) => [mix(3.1, 3.75, sortie((t - GEL - .16) / .34)) + .2 * q(), .07, (q() - .5) * .7], vit: q => [2.4 * q(), 2.4 * q(), (q() - .5) * 3], vie: [.5, 1.2], taille: [.07, .22], couleur: NEIGE, force: .5, frein: 2.2, chute: -2.6, opaque: .9, croit: 1.2 });
  // froid qui coule du corps gelé, poussière de glace qui scintille
  em({ t: GEL + .15, duree: DEGEL - GEL - .2, n: 110, pos: (t, q) => arr(surN(t, q), q, .2), vit: q => [(q() - .5) * .5, -.35 - .3 * q(), (q() - .5) * .5], vie: [.6, 1.3], taille: [.07, .18], couleur: [.40, .50, .80], force: .45, frein: 1.2, chute: -.1, opaque: .62, croit: 1.4 });
  em({ t: GEL + .1, duree: DEGEL - GEL - .1, n: 420, pos: (t, q) => arr(surN(t, q), q, .3), vit: q => [(q() - .5) * .6, .3 * (q() - .5), (q() - .5) * .6], vie: [.4, 1.0], taille: [.006, .015], couleur: GLACE, force: 6, frein: 1, chute: -.6, file: .01 });
  // la chaleur revient, puis la glace vole en éclats
  braises(B + 3.98, DEGEL, 380, surN, OR); gerbe(DEGEL, [3.6, 1.2, 0], [0, .3, 0], 11, 1300, OR, 9); gerbe(DEGEL, [3.6, 1.2, 0], [0, .4, 0], 8, 700, GLACE, 7); neige(DEGEL, [3.6, .06, 0], 7, 100, 1.2); em({ t: DEGEL, duree: .55, n: 90, pos: (t, q) => arr(surN(t, q), q, .3), vit: q => [(q() - .5) * 1.4, .8 + 1.4 * q(), (q() - .5) * 1.4], vie: [.6, 1.3], taille: [.08, .22], couleur: VAPEUR, force: .5, frein: 1.4, chute: .3, opaque: .65, croit: 1.6 });

  // ---- cristaux qui poussent sur le manteau ----
  const pousses = aN.filter(a => a.u.y > -.75).map(a => { const u = a.u.clone().add(V3(0, .35, .30)).normalize(); return { ...a, q: new THREE.Quaternion().setFromUnitVectors(HAUT, u).multiply(new THREE.Quaternion().setFromAxisAngle(HAUT, a.g * 6)), t: GEL + .06 + .85 * a.g2, s: .09 + .19 * a.g3 ** 1.6 }; });
  const mPo = new THREE.InstancedMesh(cristal(1, .17, 6, 12, 1), mGi, pousses.length * 2); mPo.frustumCulled = false; mPo.castShadow = true; scene.add(mPo);
  poserN(DEGEL - .01); const depart = pousses.map(a => pt(N, a).toArray());
  const eclats = { glace: mGi, liste: [
    { t: DEGEL, n: 120, pos: q => depart[Math.floor(q() * depart.length)], vit: (q, p) => { const dx = p[0] - 3.6, dz = p[2], l = Math.hypot(dx, dz) + .12, k = 2 + 6 * q(); return [dx / l * k, 1.2 + 4 * q(), dz / l * k]; }, taille: [.02, .13], graine: 81, vie: 3 },
    { t: DEGEL + .05, n: 110, pos: q => { const l = lames[Math.floor(lames.length * (.55 + .45 * q()))]; return [l.x, .3 * q() + .1, l.z]; }, vit: q => [-1 - 4 * q(), 1 + 3.5 * q(), (q() - .5) * 5], taille: [.03, .14], graine: 82, vie: 3 },
    { t: GEL, n: 44, pos: q => [2.5 + .5 * q(), .7 + .9 * q(), (q() - .5) * .8], vit: q => [(q() - .6) * 5, 1 + 3.5 * q(), (q() - .5) * 6], taille: [.02, .09], graine: 83, vie: 3 }],
    // morceaux de Givrax arrachés à chaque coup
    chair: [{ t: T1, n: 26, pos: P1, vit: q => [-1 - 3 * q(), 1 + 3 * q(), (q() - .4) * 5], taille: [.02, .07], graine: 84, vie: 3 }, { t: T2, n: 60, pos: Pb, vit: q => [-1.5 - 4.5 * q(), 1.2 + 3.6 * q(), (q() - .45) * 6], taille: [.02, .10], graine: 85, vie: 3 }, { t: T3, n: 70, pos: [-4.1, 1.5, 0], vit: q => [-1 - 5 * q(), 1 + 4 * q(), (q() - .45) * 6], taille: [.02, .10], graine: 86, vie: 3 }] };

  const anneaux = new Anneaux([{ t: T1, d: .42, r: 1.5, p: P1, c: [1, .55, .16] }, { t: T2, d: .55, r: 2.4, p: Pb, c: [1, .50, .14] }, { t: T2 + .07, d: .6, r: 1.7, p: Pb, c: [.55, .22, 1] }, { t: SOUFFLE_FEU, d: .6, r: 2.8, p: [-4.3, 1.5, 0], c: [.55, .22, 1] }, { t: LANCER, d: .45, r: 1.6, p: [-3.5, .5, 0], c: [.5, .4, 1] }, { t: GEL, d: .5, r: 2.2, p: [2.75, 1.2, .1], c: [.40, .62, 1] }, { t: GEL + .08, d: .6, r: 1.5, p: [2.75, 1.2, .1], c: [.55, .3, 1] }, { t: DEGEL, d: .6, r: 3, p: [3.6, 1.2, 0], c: [1, .58, .18] }, { t: DEGEL + .07, d: .7, r: 2, p: [3.6, 1.2, 0], c: [.4, .62, 1] }, { t: T3, d: .55, r: 2.6, p: [-4.0, 1.5, 0], c: [1, .5, .14] }, { t: TF, d: .7, r: 5, p: IMP, c: [1, .55, .16] }, { t: TF + .1, d: .9, r: 3.4, p: IMP, c: [.55, .22, 1] }]);
  scene.add(flammes.mesh, anneaux.mesh);
  const M = new THREE.Matrix4(), un = V3(1, 1, 1);
  // givre sur le Père Noël : éclats qui passent le bouclier, contrecoup du rayon, puis gel complet
  const givre = t => Math.max(.26 * doux(13.0, 13.4, t) * (1 - doux(14.2, 15.4, t)), .56 * doux(GEL, GEL + .95, t) * (1 - doux(DEGEL - .06, DEGEL + .10, t)), .42 * doux(neuf(19.5), neuf(21.0), t) * (1 - doux(neuf(21.35), neuf(21.55), t)));

  return { eclats, brule, front,
    sol: [{ t: T2, d: .9, r: 5, p: [-3.1, 0], c: [1, .5, .12] }, { t: SOUFFLE_FEU, d: 1, r: 6, p: [-4.3, 0], c: [.5, .22, 1] }, { t: LANCER, d: .7, r: 4, p: [-3.5, 0], c: [.45, .35, 1] }, { t: GEL, d: .9, r: 5, p: [2.8, 0], c: [.35, .55, 1] }, { t: DEGEL, d: 1.1, r: 8, p: [3.6, 0], c: [1, .55, .15] }],
    souffles: [[SOUFFLE_FEU, -4.6, 0, 50], [GEL, 1.9, 0, 70, .5], [DEGEL, 3.6, 0, 45]],
    // appelée quand les deux corps sont posés
    maj(t) {
      amb.uBrT.value = t; const f = brule(t), vac = .86 + .14 * Math.sin(t * 31) * Math.sin(t * 19); amb.uBrule.value = f * vac; amb.uGivre.value = givre(t);
      amb.uPlaie.value.copy(G.rig.point('torse', V3(.02, 1.70, .13))); amb.uPlaieB.value.copy(G.rig.point('clavG', V3(.24, 1.88, .02)));
      flammes.debut();
      if (f > .01 && G.groupe.visible) { const v = V3(), a0 = os(G, 'torse').p.clone(); aG.forEach((a, i) => { const seuil = a.g2 * .85, k = borne((f - seuil * .8) / .25) * (t < T2 && a.os !== 'clavG' && a.os !== 'avantG' && a.os !== 'brasG' && a.os !== 'mainG' ? .35 : 1); if (k <= 0) return; const cy = (t * (1.1 + a.g) + a.g3 * 7) % 1, s = (.09 + .15 * a.g) * (.65 + .5 * Math.sin(cy * 3.14)) * k, p = pt(G, a); v.set(Math.sin(t * 5 + i) * .18 - .12, 1, Math.cos(t * 4 + i * 2) * .18).addScaledVector(a.u, .25); flammes.met(p, s, a.g3 + i * .13, .85 * k, v); }); void a0; }
      for (const [x, z, d, e, s] of sols) if (t > d && t < e) { const k = doux(d, d + .15, t) * (1 - doux(e - .35, e, t)); flammes.met(V3(x, .03, z), s * k * (.85 + .15 * Math.sin(t * 17 + x * 9)), Math.abs(x * z) % 1, .8 * k, HAUT); }
      // ailes de feu qui sortent du manteau quand la glace cède
      const ch = doux(DEGEL - .04, DEGEL + .05, t) * (1 - doux(DEGEL + .35, DEGEL + .75, t)); if (ch > .01) aN.forEach((a, i) => { if (i % 2 || a.p.z > .12) return; flammes.met(pt(N, a), (.13 + .14 * a.g) * ch, a.g3, .7 * ch, V3(a.u.x * .5, 1, a.u.z * .5)); });
      flammes.fin(); anneaux.maj(t);
      mL.visible = t > LANCER - .05 && t < DEGEL + 1; if (mL.visible) { lames.forEach((l, i) => { const u = borne((t - l.t) / .13), k = (u <= 0 ? 0 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2) * (1 - doux(DEGEL + .02 + Math.max(0, 3 - l.x) * .05, DEGEL + .14 + Math.max(0, 3 - l.x) * .05, t)); M.compose(V3(l.x, -.05, l.z), l.q, V3(l.s, l.s * Math.max(k, 1e-3), l.s).multiplyScalar(k > .002 ? 1 : 1e-4)); mL.setMatrixAt(i, M); }); mL.instanceMatrix.needsUpdate = true; }
      mPo.visible = t > GEL && t < DEGEL; if (mPo.visible) { let k = 0; pousses.forEach((a, i) => { const s = a.s * sortie((t - a.t) / .28); if (s <= .002) return; const o = os(N, a.os), p = pt(N, a), q = o.q.clone().multiply(a.q); M.compose(p, q, V3(s, s, s)); mPo.setMatrixAt(k++, M); if (i % 2) { const q2 = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, .4).normalize(), .7)); M.compose(p, q2, un.clone().multiplyScalar(s * .6)); mPo.setMatrixAt(k++, M); } }); mPo.count = k; mPo.instanceMatrix.needsUpdate = true; }
    },
    // lumières et éclairs du passage nouveau : renvoie [doré, violet, froid]
    lumieres(t) { const p = os(G, 'torse').p, q = os(N, 'torse').p, f = brule(t) * (t < neuf(23.9) ? 1 : 0), vac = .8 + .2 * Math.sin(t * 37) * Math.sin(t * 23); const L = { feu: f > .02 ? [p.clone().add(V3(.55, .25, .75)), [1, .46, .12], 30 * f * vac] : null, froid: null };
      if (t > LANCER - .1 && t < GEL + .05) L.froid = [V3(front(t) + .2, .8, .5), GLACE, 12]; else if (t >= GEL + .05 && t < DEGEL) L.froid = [q.clone().add(V3(-1.0, .3, .9)), [.45, .60, 1], 13]; if (t > B + 3.95 && t < DEGEL + .8) L.feu = [q.clone().add(V3(-1.1, .1, 1.1)), OR, 5 * doux(B + 3.95, DEGEL, t) * (1 - doux(DEGEL + .3, DEGEL + .8, t)) + 1.5];
      const s = (a, n) => hasard(Math.floor(t * 20) * 61 + n)();
      // arcs violets qui mordent le Père Noël : au contact du givre, et pendant la poussée du rayon
      const mord = Math.max(doux(GEL, GEL + .04, t) * (1 - doux(GEL + .25, GEL + .5, t)), .7 * doux(neuf(19.8), neuf(20.6), t) * (1 - doux(neuf(21.3), neuf(21.42), t))); if (mord > .02) for (let i = 0; i < 4; i++) { const a = aN[Math.floor(s(0, i) * aN.length)], b = aN[Math.floor(s(0, i + 9) * aN.length)]; T.eclair(pt(N, a), pt(N, b), 300 + i, t, { ampleur: .3, largeur: .008, force: 6 * mord, branches: 1, n: 4 }); }
      if (t > SOUFFLE_FEU - .1 && t < SOUFFLE_FEU + .5) { const k = 1 - doux(SOUFFLE_FEU, SOUFFLE_FEU + .5, t); for (let i = 0; i < 6; i++) { const a = i * 1.05 + s(0, i) * 2; T.eclair(p.clone(), V3(p.x + Math.cos(a) * 1.7, p.y + Math.sin(a) * 1.3, Math.sin(a * 2) * .9), 320 + i, t, { ampleur: .22, largeur: .014, force: 8 * k }); } }
      if (t > B + 1.6 && t < LANCER) { const k = doux(B + 1.6, LANCER - .05, t); for (const c of ['G', 'D']) { const w = os(G, 'main' + c).p; T.halo(w, .45, [.42, .40, 1], 1.8 * k, 0); T.eclair(w, p.clone().add(V3(0, 1.0, 0)), c === 'G' ? 331 : 337, t, { largeur: .013, force: 8 * k, ampleur: .3 }); } }
      return L; } };
}
