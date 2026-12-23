// Effets : tout est fonction du temps d'action, jamais d'un état accumulé.
import * as THREE from 'three';
import { hasard, borne, doux, mix } from 'lanterne/outils.js';
import { neuf } from './identite.js';
import { matiereLibre } from 'lanterne/matieres.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const OR = [1, .56, .14], VIO = [.45, .14, 1], GIVRE = [.62, .55, 1], NEIGE = [.52, .60, .86], BLANC = [1, .9, .75];
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

// Particules balistiques calculées par la carte graphique. a : 0 = lumière pure, >0 = poudre opaque.
export class Gerbes {
  constructor(graine = 9) { this.h = hasard(graine); this.d = []; }
  emet({ t, duree = 0, n, pos, vit, vie = [.5, 1.2], taille = [.01, .03], couleur = OR, force = 4, frein = 2, chute = -4, file = .03, opaque = 0, croit = 0, reel = 0 }) { const h = this.h;
    for (let i = 0; i < n; i++) { const u = h(), t0 = t + duree * u, p = typeof pos === 'function' ? pos(t0, h) : pos, v = vit(h, t0), l = mix(vie[0], vie[1], h()), s = mix(taille[0], taille[1], h() ** 2); this.d.push([p[0], p[1], p[2], reel ? t0 : neuf(t0), v[0], v[1], v[2], l, couleur[0] * force, couleur[1] * force, couleur[2] * force, s, frein, chute, file, opaque, croit]); } }
  construit(amb) { const N = this.d.length, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = N; const B = [['aP', 0, 4], ['aV', 4, 4], ['aC', 8, 4], ['aK', 12, 4], ['aG', 16, 1]];
    for (const [nom, o, k] of B) { const a = new Float32Array(N * k); this.d.forEach((r, i) => { for (let j = 0; j < k; j++) a[i * k + j] = r[o + j]; }); g.setAttribute(nom, new THREE.InstancedBufferAttribute(a, k)); }
    const m = new THREE.ShaderMaterial({ ...PRE, uniforms: { uT: this.uTr = { value: 0 }, uLum: this.uLum = { value: V3(1, 1, 1) } }, vertexShader: `attribute vec4 aP,aV,aC,aK; attribute float aG; uniform float uT; varying vec2 vQ; varying vec4 vC; varying float vO,vS;
      void main(){ float T=uT-aP.w, k=T/aV.w; vQ=position.xy*2.; vC=aC; vO=aK.w; vS=fract(aP.x*17.3+aP.w*91.7); if(T<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float e=exp(-aK.x*T); vec3 p=aP.xyz+aV.xyz*(1.-e)/aK.x+vec3(0.,aK.y*T*T*.5,0.), v=aV.xyz*e+vec3(0.,aK.y*T,0.); if(aK.w<.5&&aK.y>0.) p+=.12*vec3(sin(T*3.+vS*40.),0.,cos(T*2.3+vS*70.)); if(p.y<.03){ p.y=.03; v*=.1; }
        float s=aC.w*(1.+aG*T); vec4 a=viewMatrix*vec4(p,1.), b=viewMatrix*vec4(p-v*aK.z,1.); vec2 d=a.xy-b.xy; float l=length(d); vec2 x=l>1e-4?d/l:vec2(0.,1.); vec2 y=vec2(-x.y,x.x); vec4 c=mix(b,a,position.y+.5); c.xy+=x*s*position.y*2.+y*s*position.x*2.; if(aK.w>.5){ c=a; c.xy+=position.xy*2.*s; }
        float f=min(1.,T/.03)*(1.-k); vC.rgb*=aK.w>.5?1.:f*f*.7+f*.3; vC.w=f*smoothstep(.25,1.1,-a.z); gl_Position=projectionMatrix*c; }`,
      fragmentShader: `varying vec2 vQ; varying vec4 vC; varying float vO,vS; uniform vec3 uLum; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float r=length(vQ); if(vO>.5){ float q=n(vQ*2.2+vS*50.)*.6+n(vQ*5.+vS*90.)*.4; float a=smoothstep(1.,.15,r+.55*(q-.5))*vC.w*.32*(vO-.5)*2.; gl_FragColor=vec4(vC.rgb*uLum*(.55+.6*q)*a,a); } else { float k=smoothstep(1.,.0,r); gl_FragColor=vec4(vC.rgb*k*k*vC.w,0.); } }` });
    const M = new THREE.Mesh(g, m); M.frustumCulled = false; M.renderOrder = 5; return M; }
}

// Segments lumineux face caméra, réécrits à chaque sous-image (éclairs, spirales, traînées) + halos ronds.
export class Traits {
  constructor(max = 2400) { this.max = max; const g = this.g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); for (const n of ['aA', 'aB', 'aC']) g.setAttribute(n, this[n] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PRE, uniforms: {}, vertexShader: `attribute vec4 aA,aB,aC; varying vec2 vQ; varying vec4 vC; varying float vH; void main(){ vQ=position.xy*2.; vC=aC; vH=step(aB.w,-.5); vec4 a=viewMatrix*vec4(aA.xyz,1.);
        if(vH>.5){ vC.rgb*=smoothstep(.4,2.8,-a.z); a.xy+=vQ*aA.w; a.z+=aA.w*.25; gl_Position=projectionMatrix*a; return; } vec4 b=viewMatrix*vec4(aB.xyz,1.); a.z=min(a.z,-.06); b.z=min(b.z,-.06); vec2 d=b.xy/-b.z-a.xy/-a.z; float l=length(d); d=l>1e-5?d/l:vec2(1.,0.); vec4 c=mix(a,b,position.y+.5); float w=mix(aA.w,aB.w,position.y+.5); c.xy+=vec2(-d.y,d.x)*w*vQ.x+d*w*.4*vQ.y; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `varying vec2 vQ; varying vec4 vC; varying float vH; void main(){ if(vH>.5){ float r=length(vQ); float k=max(0.,1.-r); float e=vC.a*pow(max(0.,1.-abs(vQ.x*vQ.y)*60.)*k,2.); gl_FragColor=vec4(vC.rgb*(k*k*k*.6+.05/(r*r*18.+.05)*k+e),0.); return; } float x=abs(vQ.x), c=smoothstep(.34,.05,x); float g=pow(1.-x,3.); gl_FragColor=vec4(vC.rgb*g*.55+(vC.rgb*.4+.6*max(vC.r,max(vC.g,vC.b)))*c*vC.a,0.); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; }
  debut() { this.n = 0; }
  trait(a, b, wa, wb, c, f = 1, coeur = 1) { if (this.n >= this.max) return; const i = this.n++ * 4; this.aA.array.set([a.x, a.y, a.z, wa], i); this.aB.array.set([b.x, b.y, b.z, wb], i); this.aC.array.set([c[0] * f, c[1] * f, c[2] * f, coeur], i); }
  halo(p, r, c, f = 1, etoile = 0) { if (this.n >= this.max || f <= 0) return; const i = this.n++ * 4; this.aA.array.set([p.x, p.y, p.z, r], i); this.aB.array.set([0, 0, 0, -1], i); this.aC.array.set([c[0] * f, c[1] * f, c[2] * f, etoile], i); }
  // éclair : milieu déplacé, figé par tranches de 1/20 s
  eclair(a, b, graine, t, { ampleur = .25, largeur = .02, couleur = VIO, force = 8, branches = 2, n = 5 } = {}) { const h = hasard(Math.floor(t * 20) * 7919 + graine * 131 + 17), L = a.distanceTo(b); let P = [a.clone(), b.clone()], k = ampleur * L;
    for (let r = 0; r < n; r++) { const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const m = P[i - 1].clone().lerp(P[i], .5 + .2 * (h() - .5)); m.x += (h() - .5) * k; m.y += (h() - .5) * k; m.z += (h() - .5) * k; Q.push(m, P[i]); } P = Q; k *= .52; }
    const f = force * (.55 + .45 * h()); for (let i = 1; i < P.length; i++) this.trait(P[i - 1], P[i], largeur, largeur, couleur, f); 
    for (let q = 0; q < branches; q++) { const i = Math.floor(h() * P.length * .8), d = V3(h() - .5, h() - .5, h() - .5).multiplyScalar(L * .7).add(P[i]).addScaledVector(V3().subVectors(b, a), .15); this.eclair(P[i], d, graine + 50 + q, t, { ampleur, largeur: largeur * .5, couleur, force: force * .5, branches: 0, n: Math.max(2, n - 2) }); } }
  fin() { this.g.instanceCount = this.n; this.aA.needsUpdate = this.aB.needsUpdate = this.aC.needsUpdate = true; }
}

// Éclats de glace : trajectoires fermées, posés au sol après la chute.
export class Eclats {
  constructor(geo, mat) { this.geo = geo; this.mat = mat; this.L = []; }
  jette({ t, n, pos, vit, taille = [.03, .12], graine = 1, vie = 9, reel = 0 }) { if (!reel) t = neuf(t); const h = hasard(graine); for (let i = 0; i < n; i++) { const p = typeof pos === 'function' ? pos(h) : pos, v = vit(h, p), s = mix(taille[0], taille[1], h() ** 2.2), g = 9.8, y = Math.max(.02, p[1]), tc = (v[1] + Math.sqrt(v[1] * v[1] + 2 * g * y)) / g; this.L.push({ t, p, v, s, tc, vie: vie * (.7 + .5 * h()), ax: V3(h() - .5, h() - .5, h() - .5).normalize(), w: (h() - .5) * 26, f: [.45 + .5 * h(), .8 + 1.4 * h(), .45 + .5 * h()] }); } }
  construit() { this.m = new THREE.InstancedMesh(this.geo, this.mat, this.L.length); this.m.frustumCulled = false; this.m.castShadow = true; return this.m; }
  maj(t) { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V3(), S = V3(); let k = 0; for (const e of this.L) { const T = t - e.t; if (T < 0 || T > e.vie) continue; const u = Math.min(T, e.tc), d = (1 - Math.exp(-.6 * u)) / .6, s = e.s * borne((e.vie - T) / .6) * Math.min(1, T / .02 + .3); P.set(e.p[0] + e.v[0] * d, Math.max(.02, e.p[1] + e.v[1] * u - 4.9 * u * u), e.p[2] + e.v[2] * d); M.compose(P, Q.setFromAxisAngle(e.ax, 1 + e.w * u), S.set(s * e.f[0], s * e.f[1], s * e.f[2])); this.m.setMatrixAt(k++, M); } this.m.count = k; this.m.visible = k > 0; this.m.instanceMatrix.needsUpdate = true; }
}

// Rayon d'énergie de A vers B
export class Rayon {
  constructor(amb, c) { const g = new THREE.CylinderGeometry(1, 1, 1, 40, 60, true); g.translate(0, .5, 0); this.g = new THREE.Group(); this.u = { uR: { value: .2 }, uL: { value: 1 }, uF: { value: 1 }, uC: { value: V3(...c) } };
    const bruit = 'float h3(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); } float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }';
    for (const [k, f] of [[1, 0], [2.1, 1]]) { const m = new THREE.Mesh(g, matiereLibre(amb, { ...PRE, side: THREE.DoubleSide, uniforms: { ...this.u, uK: { value: k } }, enteteSommet: bruit + 'uniform float uR,uL,uK; varying float vY;', entete: bruit + 'uniform vec3 uC; uniform float uF,uL; varying float vY;',
      sommet: 'vY=position.y; float yy=position.y*uL; float w=n3(vec3(position.xz*1.6,yy*2.2-uT*16.))*.7+.3*n3(vec3(position.xz*3.,yy*6.-uT*30.)); float bo=smoothstep(0.,.05,position.y)*.75+.25; float r=uR*uK*(.55+.75*w)*bo; transformed.xz*=r; transformed.xz+=uR*.35*vec2(sin(yy*2.3-uT*21.),cos(yy*2.9-uT*17.))*smoothstep(0.,.1,position.y)*smoothstep(1.,.9,position.y); transformed.y*=uL;',
      fragment: `float pres=smoothstep(.5,2.3,length(cameraPosition-vMonde)); vec3 v=normalize(cameraPosition-vMonde); float fa=abs(dot(v,normalize(vNorm))); float s=n3(vec3(vUv.x*9.,vY*uL*3.-uT*24.,1.)); ${f ? 'float k=pow(fa,2.2)*(.12+.35*s*s); gl_FragColor=vec4(uC*k*uF*2.2,0.);' : 'float k=pow(fa,1.2); gl_FragColor=vec4((uC*(1.1+1.6*s)+vec3(1.,.95,.9)*pow(k,3.)*1.5)*k*uF*2.1,0.);'} gl_FragColor.rgb*=pres;` })); m.frustumCulled = false; m.renderOrder = 4; this.g.add(m); } }
  place(A, B, r, f) { this.g.visible = f > .01; const d = V3().subVectors(B, A), L = d.length(); this.g.position.copy(A); this.g.quaternion.setFromUnitVectors(V3(0, 1, 0), d.divideScalar(L || 1)); this.u.uL.value = L; this.u.uR.value = r; this.u.uF.value = f; }
}
// Onde de choc au sol et bulle
export function ondes(amb, liste) { const G = new THREE.Group(), g = new THREE.RingGeometry(.0, 1, 96, 24); g.rotateX(-Math.PI / 2); const M = liste.map(o => { const u = { uK: { value: 0 }, uC: { value: V3(...o.c) } }, m = new THREE.Mesh(g, matiereLibre(amb, { ...PRE, side: THREE.DoubleSide, uniforms: u, entete: 'uniform float uK; uniform vec3 uC; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }', sommet: 'transformed.y+=.5*exp(-pow((length(position.xz)-.88)*14.,2.))*.12;',
      fragment: 'float r=length(vLocal.xz), a=atan(vLocal.x,vLocal.z); float q=n(vec2(a*9.,r*6.-uK*3.))*.6+n(vec2(a*31.,r*14.))*.4; float b=exp(-pow((r-.90)*16.,2.))*(.5+q)+smoothstep(.2,.9,r)*smoothstep(.95,.85,r)*q*q*.55; gl_FragColor=vec4(uC*b*pow(1.-uK,1.6)*2.6,0.);' })); m.position.set(o.p[0], .05, o.p[1]); m.frustumCulled = false; m.renderOrder = 3; G.add(m); return { ...o, m, u }; });
  return { groupe: G, maj: t => { for (const o of M) { const k = (t - o.t) / o.d; o.m.visible = k > 0 && k < 1; if (!o.m.visible) continue; const r = o.r * (1 - (1 - k) ** 2.6); o.m.scale.set(r, 1.5, r); o.u.uK.value = k; } } }; }
export function bouclier(amb) { const u = { uF: { value: 0 }, uI: { value: Array.from({ length: 7 }, () => new THREE.Vector4(0, 0, 1, -9)) } }, g = new THREE.SphereGeometry(1.45, 64, 48, 0, Math.PI * 2, 0, 1.15); g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, matiereLibre(amb, { ...PRE, side: THREE.DoubleSide, uniforms: u, entete: 'uniform float uF; uniform vec4 uI[7]; float et(vec2 p,float n,float r){ float a=atan(p.x,p.y),l=length(p),k=3.14159/n; a=mod(a+k,2.*k)-k; return l*cos(a)+abs(l*sin(a))*2.1-r; }',
    fragment: `vec3 v=normalize(cameraPosition-vMonde); float f=pow(1.-abs(dot(v,vNorm)),2.2); vec3 d=normalize(vLocal); vec2 p=d.xy/(1.+d.z)*2.1; float r=length(p); vec2 g=p*3.2; float row=floor(g.y); g.x+=.5*mod(row,2.); vec2 c=fract(g)-.5; float e=abs(et(c,8.,.40)); float l=smoothstep(.035,.0,e)*.55; l+=smoothstep(.03,.0,abs(et(p,8.,.80)))*1.1+smoothstep(.02,.0,abs(r-1.02))*1.4+smoothstep(.012,.0,abs(r-.93)); float im=0.; for(int i=0;i<7;i++){ float T=uT-uI[i].w; if(T>0.&&T<.7){ float q=acos(clamp(dot(d,normalize(uI[i].xyz)),-1.,1.)); im+=exp(-pow((q-T*2.4)*9.,2.))*exp(-T*5.)*1.6+exp(-q*q*30.)*exp(-T*9.)*2.; } }
      float bord=smoothstep(1.2,1.0,r); gl_FragColor=vec4((vec3(1.,.55,.13)*(f*.55+l*.75+.05)+vec3(1.,.8,.5)*im*(.25+l))*uF*bord*1.5,0.);` })); m.frustumCulled = false; m.renderOrder = 4; return { m, u }; }

// Flammes et anneaux de choc (repris du combat de Noël)
const quad = max => { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); for (const n of ['aA', 'aB', 'aC']) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; return g; };
const BR = 'float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }';

// Flammes : langues de feu face caméra, plantées sur un point et tirées vers le haut (ou à l'opposé du mouvement).
export class Flammes {
  constructor(uT, max = 260) { this.max = max; this.g = quad(max); this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ ...PRE, uniforms: { uT },
    vertexShader: 'attribute vec4 aA,aB,aC; varying vec2 vQ; varying vec4 vB; void main(){ vQ=vec2(position.x*2.,position.y+.5); vB=aB; vec4 a=viewMatrix*vec4(aA.xyz,1.); vec3 u=(viewMatrix*vec4(aC.xyz,0.)).xyz; vec2 y=u.xy; float l=length(y); y=l>1e-3?y/l:vec2(0.,1.); vec2 x=vec2(y.y,-y.x); a.z+=.10; a.xy+=x*vQ.x*aA.w*.62+y*(vQ.y-.12)*aA.w*2.1; vB.y*=smoothstep(.3,1.2,-a.z); gl_Position=projectionMatrix*a; }',
    fragmentShader: 'varying vec2 vQ; varying vec4 vB; uniform float uT; ' + BR + ' void main(){ float y=vQ.y, s=vB.x*37.; float a=n(vec2(vQ.x*1.7+s,y*2.6-uT*3.4+s)), b=n(vec2(vQ.x*4.2-s,y*6.-uT*6.2)), q=a*.65+b*.35; float x=vQ.x+(q-.5)*1.5*y+(a-.5)*.3; float w=.80*pow(max(0.,1.-y),.75)*smoothstep(-.02,.22,y)+.001; float d=1.-abs(x)/w; float f=smoothstep(0.,.5,d+(q-.55)*.9)*smoothstep(1.,.6,y+(.5-q)*.5); float c=smoothstep(.25,1.,d)*smoothstep(.75,.05,y); vec3 k=mix(vec3(1.,.20,.02),vec3(1.25,.62,.13),c); k=mix(k,vec3(.45,.16,1.),vB.z); f*=vB.y; f*=.62+.55*smoothstep(.30,.62,b); gl_FragColor=vec4(k*f*.86,f*.42); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; }
  debut() { this.n = 0; }
  met(p, s, graine, f, haut, violet = 0) { if (this.n >= this.max || f <= .01 || s <= .005) return; const i = this.n++ * 4, A = this.g.attributes; A.aA.array.set([p.x, p.y, p.z, s], i); A.aB.array.set([graine, f, violet, 0], i); A.aC.array.set([haut.x, haut.y, haut.z, 0], i); }
  fin() { this.g.instanceCount = this.n; for (const k of ['aA', 'aB', 'aC']) this.g.attributes[k].needsUpdate = true; this.mesh.visible = this.n > 0; }
}
// Anneaux de choc face caméra : bord net, déchiré par le bruit.
export class Anneaux {
  constructor(L) { this.L = L; this.g = quad(L.length); this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ ...PRE, vertexShader: 'attribute vec4 aA,aB,aC; varying vec2 vQ; varying vec4 vB; void main(){ vQ=position.xy*2.; vB=aB; vec4 a=viewMatrix*vec4(aA.xyz,1.); a.xy+=vQ*aA.w; vB.w*=smoothstep(.6,1.8,-a.z); gl_Position=projectionMatrix*a; }',
    fragmentShader: 'varying vec2 vQ; varying vec4 vB; ' + BR + ' void main(){ float r=length(vQ), a=atan(vQ.y,vQ.x), k=1.-vB.w; float q=n(vec2(a*3.+9.,3.))*.6+n(vec2(a*7.+40.,r*5.))*.4; float e=exp(-pow((r-.88-.06*(q-.5))*(24.+22.*q),2.))*(.15+.85*smoothstep(.25,.75,q))+exp(-pow((r-.70)*9.,2.))*q*q*.22; gl_FragColor=vec4(vB.rgb*e*1.5*vB.w*smoothstep(1.,.95,r),0.); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; }
  maj(t) { let n = 0; const A = this.g.attributes; for (const o of this.L) { const k = (t - o.t) / o.d; if (k <= 0 || k >= 1) continue; const r = o.r * (1 - (1 - k) ** 2.6); A.aA.array.set([...o.p, r], n * 4); A.aB.array.set([...o.c, (1 - k) ** 1.5], n * 4); n++; } this.g.instanceCount = n; A.aA.needsUpdate = A.aB.needsUpdate = true; this.mesh.visible = n > 0; }
}

