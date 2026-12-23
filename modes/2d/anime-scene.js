// Style anime côté three.js : toiles dessinées, matière à aplats, contours, décor 3D peint, lignes de vitesse, images d'impact.
import * as THREE from 'three';
import { hasard, mix, borne } from '../../moteur/outils.js';
import { PAL, HERBE, ROCHE, T, CONTACT, peindreCiel, dessinerPerso, dessinerImpact, lignes, articulations } from './anime.js';

export const REGLAGES = { sousImages: 6, obturateur: .35, film: 0, halo: .42, seuil: .95, vignette: .16, grain: .008, saturation: 1.08 };
export const commun = () => ({ uImp: { value: 0 }, uPos: { value: new THREE.Vector3() }, uPow: { value: 0 }, uVent: { value: 0 } });
// Image d'impact : tout passe en deux tons d'encre. fond = 1 pour ce qui doit devenir uni.
const IMPACT = 'uniform float uImp; vec3 encre(vec3 c,float fond){ if(uImp<.5) return c; float v=fond>.5?1.:step(.40,dot(c,vec3(.3,.6,.1))); if(uImp>1.5) v=1.-v; return mix(vec3(.012,.006,.03),uImp>1.5?vec3(.75,.97,1.):vec3(1.),v); }';
const BRUIT = 'float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); } float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }';

export class Toile { // canvas redessiné seulement quand la clé change
  constructor(l, h, { repete } = {}) { this.c = new OffscreenCanvas(l, h); this.x = this.c.getContext('2d'); const t = this.tex = new THREE.CanvasTexture(this.c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repete) t.wrapS = THREE.MirroredRepeatWrapping; }
  dessiner(cle, f) { if (cle === this.cle) return this; this.cle = cle; const x = this.x; x.resetTransform(); x.globalAlpha = 1; x.clearRect(0, 0, this.c.width, this.c.height); f(x, this.c.width, this.c.height); this.tex.needsUpdate = true; return this; }
}
export const matToile = (U, tex, { fond = 0, gain = 1, profondeur = true, repete = 1, teinte } = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: profondeur, side: THREE.DoubleSide, uniforms: { ...U, t: { value: tex }, g: { value: gain } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: IMPACT + 'varying vec2 vUv; uniform sampler2D t; uniform float g; void main(){ vec4 c=texture2D(t,vec2(vUv.x*' + repete.toFixed(2) + ',vUv.y)); if(c.a<.01) discard; ' + (teinte ? 'c=vec4(' + teinte + ',c.a*.5*(1.-step(.5,uImp)));' : '') + ' gl_FragColor=vec4(encre(c.rgb*g,' + fond.toFixed(1) + '),c.a); }' });
export const panneau = (l, h, mat, ordre = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), mat); m.renderOrder = ordre; m.frustumCulled = false; return m; };

// Matière à deux tons ; pinceau = irrégularité de la frontière d'ombre et touches de peinture.
export function toon(U, [base, ombre], { pinceau = 0, seuil = 0, reflet = .35, corps = '', uniforms = {}, decl = '', fond = 0, instances = false, cote = THREE.FrontSide } = {}) {
  return new THREE.ShaderMaterial({ side: cote, uniforms: { ...U, ...uniforms, uA: { value: new THREE.Color(base) }, uB: { value: new THREE.Color(ombre) } },
    vertexShader: 'varying vec3 vN,vW,vL; uniform float uVent; void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vL=position; ' + (instances ? 'p=instanceMatrix*p; n=mat3(instanceMatrix)*n; p.x-=uv.y*uv.y*(.12+.07*sin(uVent*2.+p.x*1.7+p.z));' : '') + ' vec4 w=modelMatrix*p; vW=w.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: IMPACT + BRUIT + decl + 'varying vec3 vN,vW,vL; uniform vec3 uA,uB,uPos; uniform float uPow; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 v=normalize(cameraPosition-vW), L=normalize(vec3(.45,.75,.5)); float b=' + (pinceau ? '(n3(vW*vec3(3.,7.,3.))*.6+n3(vW*vec3(11.,23.,11.))*.4-.5)' : '0.') + ';'
      + 'float l=dot(n,L)+b*' + pinceau.toFixed(2) + '; vec3 A=uA,B=uB; { ' + corps + ' } vec3 c=mix(B,A,smoothstep(-.015,.015,l-(' + seuil.toFixed(2) + '))); c*=1.+b*' + (pinceau * .35).toFixed(2) + ';'
      + 'c+=A*' + reflet.toFixed(2) + '*smoothstep(.66,.70,1.-max(dot(n,v),0.))*step(.05,l);'
      + 'vec3 d=uPos-vW; float q=dot(n,normalize(d))*uPow/(.35+dot(d,d)*.9); c=mix(c,c*.55+vec3(.08,.62,.85)*.75,smoothstep(.34,.38,q)*.75); gl_FragColor=vec4(encre(c,' + fond.toFixed(1) + '),1.); }' });
}
export const matContour = (U, w) => new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...U, w: { value: w } },
  vertexShader: 'attribute vec3 nl; uniform float w; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*nl); p.xyz+=n*w*clamp(-p.z*.22,.3,3.); gl_Position=projectionMatrix*p; }',
  fragmentShader: IMPACT + 'void main(){ gl_FragColor=vec4(uImp>1.5?vec3(.75,.97,1.):vec3(.010,.006,.03),1.); }' });
export function normalesLisses(g) { // normales moyennées par position : contour sans déchirure
  const p = g.attributes.position, n = g.attributes.normal, S = new Map(), cle = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2e3)).join();
  for (let i = 0; i < p.count; i++) { const k = cle(i), s = S.get(k) ?? S.set(k, [0, 0, 0]).get(k); s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); }
  const a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) a.set(S.get(cle(i)), i * 3); g.setAttribute('nl', new THREE.BufferAttribute(a, 3)); return g;
}
export function solide(U, geo, mat, w = .008) { const m = new THREE.Mesh(normalesLisses(geo), mat); m.frustumCulled = false; if (w) { const c = new THREE.Mesh(geo, matContour(U, w)); c.frustumCulled = false; m.add(c); } return m; }

// Personnage dessiné : une toile, posée sur un panneau. ech = pixels par unité de dessin.
export class PersoDessine {
  constructor(U) { this.toile = new Toile(2048, 1664); this.mesh = panneau(1, 1, matToile(U, this.toile.tex), 50); this.ombre = panneau(1, 1, matToile(U, this.toile.tex, { teinte: 'vec3(.03,.05,.14)' }), 5); }
  maj(E, gros) { // gros plan : même dessin, cadré serré
    const e = gros ? 2.9 : 1.15, o = gros ? [900, 1400] : [1090, 800], l = 2048 / e / 500, h = 1664 / e / 500;
    this.toile.dessiner(E.P.cle + (gros ? 'g' : '') + E.plan, x => { x.setTransform(e, 0, 0, e, ...o); dessinerPerso(x, E.P, gros ? 2.4 : 4.6); });
    this.mesh.scale.set(l, h, 1); this.ombre.visible = !gros; this.decal = [(1024 - o[0]) / e / 500, (o[1] - 832) / e / 500]; this.pieds = o; this.e = e;
  }
  poser(x, y, z = 0, yaw = 0) { const [a, b] = this.decal; this.mesh.rotation.set(0, yaw, 0); this.mesh.position.set(x + a * Math.cos(yaw), y + b, z - a * Math.sin(yaw));
    const o = this.ombre; o.rotation.set(-Math.PI / 2, 0, 0); o.scale.set(this.mesh.scale.x, this.mesh.scale.y * .42, 1); o.position.set(x + a, .02, z - (y + b) * .42 + .06); }
}
// Effets dessinés (choc) et lignes plein écran, communs aux trois essais.
export class Effets {
  constructor(U, scene, eclats2D, profondeur = false) {
    this.eclats = eclats2D; this.choc = new Toile(2048, 2048); this.mesh = panneau(8, 8, matToile(U, this.choc.tex, { gain: 1.25, profondeur }), 45); this.mesh.position.set(CONTACT[0], CONTACT[1], .1);
    this.ecran = new Toile(810, 1440); const m = matToile(U, this.ecran.tex, { profondeur: false }); m.vertexShader = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy*2.,0.,1.); }'; this.plein = panneau(1, 1, m, 90); scene.add(this.mesh, this.plein);
  }
  maj(E, centre = [.5, .5]) {
    this.mesh.visible = E.plan === 2 && E.age >= 0; if (this.mesh.visible) this.choc.dessiner(E.age + '/' + E.imp, x => { x.setTransform(.512, 0, 0, .512, 1024, 1024); dessinerImpact(x, E.age, this.eclats && !E.imp); });
    const g = E.n * 13 + E.imp; this.ecran.dessiner(E.n + '/' + E.imp + '/' + E.plan, (x, l, h) => {
      if (E.imp) lignes(x, l, h, 'centre', 1.7, g, centre, E.imp === 1 ? '#000' : '#fff');
      else if (E.plan === 0) lignes(x, l, h, 'cote', 1, g);
      else if (E.plan === 1) lignes(x, l, h, 'centre', .75, g, [.56, .42]);
      else if (E.age < 0) lignes(x, l, h, 'cote', 1.7, g); else if (E.age < .55) lignes(x, l, h, 'centre', 1 - E.age, g, centre); });
  }
}

// ---------- décor 3D peint (essais B et C) ----------
export function decor3D(U, scene) {
  const r = hasard(5), ciel = new Toile(3072, 1536, { repete: true }).dessiner(1, peindreCiel), dome = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 92, 48, 1, true), matToile(U, ciel.tex, { fond: 1, repete: 6 })); dome.position.y = 28; dome.rotation.y = Math.PI / 6; dome.renderOrder = -10; dome.material.side = THREE.BackSide; dome.material.depthTest = false; dome.material.transparent = false; scene.add(dome);
  const col = c => new THREE.Color(c), H = HERBE.map(col);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), toon(U, [HERBE[2], HERBE[1]], { fond: 1, reflet: 0, uniforms: { h0: { value: H[0] }, chemin: { value: col('#ecd3b0') }, ch2: { value: col('#cba48f') } }, decl: 'uniform vec3 h0,chemin,ch2;',
    corps: 'float g=n3(vec3(vW.x*.35,0.,vW.z*.8)),e=n3(vec3(vW.x*5.,2.,vW.z*16.)),q=g+.22*e; l=1.; A=mix(uB,uA,step(.55,q)); A=mix(A,h0,step(q,.36)*.7); A=mix(A,uA*1.12,step(.86,q)); float p=abs(vW.z+.1+.5*n3(vec3(vW.x*.6,5.,1.)))-.62-.35*e; if(p<0.) A=mix(chemin,ch2,step(.62,n3(vec3(vW.x*2.2,3.,vW.z*9.)))); else if(p<.07) A=h0; float lo=smoothstep(12.,75.,length(vW.xz-cameraPosition.xz)); A=mix(A,vec3(.42,.74,.78),lo*.75);' }));
  scene.add(sol);
  // collines lointaines
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20), toon(U, i % 2 ? ['#7fc4bd', '#5a9fb4'] : ['#93cfd6', '#74aecb'], { pinceau: .5, reflet: 0, fond: 1 })); m.position.set(Math.cos(a) * 68, -3, Math.sin(a) * 68); m.scale.set(16 + 8 * r(), 6 + 9 * r(), 16); scene.add(m); }
  // rochers et colonnes en ruine
  const roche = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .22 * Math.sin(x * 5.1 + y * 2.3) * Math.cos(z * 4.3 - y * 3.1); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; }, mr = toon(U, ROCHE, { pinceau: .9, seuil: .12 });
  for (let i = 0; i < 44; i++) { const x = -20 + 32 * r(), loin = r(), z = i % 6 ? -(2.6 + 13 * loin) : 2.6 + 1.6 * r(), s = z > 0 ? .16 + .14 * r() : .25 + .9 * r() * (.5 + loin); if (z > 0 && x > -4) continue; const m = solide(U, roche(new THREE.IcosahedronGeometry(1, 3)), mr, .012); m.scale.set(s * 1.3, s, s); m.rotation.y = r() * 6; m.position.set(x, s * .35, z); scene.add(m); }
  for (let i = 0; i < 11; i++) { const h = 1.6 + 4.2 * r(), g = new THREE.Group(), x = -19 + i * 2.9 + r(), z = -(4 + 4.5 * r()); const f = solide(U, new THREE.CylinderGeometry(.36, .42, h, 14, 6), mr, .012), b = solide(U, new THREE.BoxGeometry(1.15, .3, 1.15), mr, .012), c = solide(U, new THREE.BoxGeometry(1.05, .28, 1.05), mr, .012); f.position.y = h / 2; b.position.y = .15; c.position.y = h; g.add(f, b, c); g.position.set(x, 0, z); g.rotation.z = (r() - .5) * .16; scene.add(g); }
  // herbes : lames instanciées, trois tons
  const lame = new THREE.BufferGeometry(); lame.setAttribute('position', new THREE.Float32BufferAttribute([-.035, 0, 0, .035, 0, 0, -.02, .22, 0, .022, .22, 0, 0, .42, 0], 3)); lame.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, .5, 1, .5, .5, 1], 2)); lame.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); lame.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  for (const [k, c] of [HERBE[0], HERBE[2], HERBE[3]].entries()) { const n = 5200, m = new THREE.InstancedMesh(lame, toon(U, [c, c], { instances: true, reflet: 0, cote: THREE.DoubleSide, fond: 1 }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); for (let i = 0; i < n; i++) { const z = r() < .72 ? -(1.05 + 9 * r() ** 1.7) : .85 + 3 * r(), s = .45 + .75 * r(); e.set(0, (r() - .5) * 1.6, (r() - .5) * .5); M.compose(new THREE.Vector3(-22 + 34 * r(), 0, z), q.setFromEuler(e), new THREE.Vector3(s, s * (z > 0 ? .42 : .8), s)); m.setMatrixAt(i, M); } m.frustumCulled = false; scene.add(m); }
  // cible : bloc de cristal noir, puis éclats en 3D
  const mc = toon(U, ['#6b45a8', PAL.cristal[1]], { reflet: .5, corps: 'float ve=abs(n3(vL*vec3(4.,1.6,4.)+3.)-.5); if(ve<.022){ A=vec3(1.5,.16,.62); B=A; }' }), bloc = new THREE.Group();
  [[0, 0, 0, 1, 2.9, .05], [.62, 0, -.3, .7, 1.9, -.22], [-.2, 0, -.62, .7, 2.1, .2], [.4, 0, .5, .5, 1.1, -.3]].forEach(([x, , z, s, h, a]) => { const g = new THREE.CylinderGeometry(.34 * s, .56 * s, h, 6, 1).toNonIndexed(); g.computeVertexNormals(); const p = new THREE.ConeGeometry(.34 * s, .7 * s, 6).toNonIndexed(); p.computeVertexNormals(); const m = solide(U, g, mc, .012), q = solide(U, p, mc, .012); m.position.set(x, h / 2 - .1, z); q.position.y = h / 2 + .35 * s; m.rotation.z = -a; m.add(q); bloc.add(m); });
  bloc.position.set(CONTACT[0] + .5, 0, 0); scene.add(bloc);
  const eclats = []; for (let i = 0; i < 46; i++) { const g = new THREE.TetrahedronGeometry(.09 + .24 * r() ** 2).toNonIndexed(); g.scale(1, 1.6, 1); g.computeVertexNormals(); const m = solide(U, g, mc, .01), a = -.9 + 1.9 * r(); m.userData = { p: [CONTACT[0] + .3 + .7 * r(), .2 + 2.6 * r(), (r() - .5) * .9], v: [2 + 5 * r(), 1 + 4.5 * r(), Math.sin(a) * 4 + 1], w: [r() * 9, r() * 9] }; scene.add(m); eclats.push(m); }
  return { maj(E) { bloc.visible = E.age < 0 || E.imp > 0; const a = E.age; eclats.forEach(m => { m.visible = a >= 0 && !E.imp; if (!m.visible) return; const { p, v, w } = m.userData, k = (1 - Math.exp(-a * 1.7)) / 1.7; m.position.set(p[0] + v[0] * k, Math.max(.08, p[1] + v[1] * k - 2.6 * a * a), p[2] + v[2] * k); m.rotation.set(w[0] * k * 1.3, w[1] * k, 0); }); } };
}
// Position du gantelet dans le monde, source de la lumière d'énergie.
export const poing = E => { const b = articulations(E.P).bras[0], g = 130 * E.P.gant, a = b.a * Math.PI / 180; return new THREE.Vector3(E.x + (b.c[0] + Math.sin(a) * g) / 500, E.y - (b.c[1] + Math.cos(a) * g) / 500, .22); };
export function majCommun(U, E) { U.uImp.value = E.imp; U.uVent.value = E.tq * 5; U.uPos.value.copy(poing(E)); U.uPow.value = E.P.energie * (E.plan === 2 && E.age >= 0 ? 1.6 : .8); }
