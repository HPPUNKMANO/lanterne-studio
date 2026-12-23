// Techniques d'eau, d'air et de lumière. Tout dépend seulement du temps (amb.uT) et du décalage de sous-image (amb.uJit).
import * as THREE from 'three';
import { matiere, matiereLibre } from 'lanterne/matieres.js';
import { hasard } from 'lanterne/outils.js';
import { BRUIT3, melange } from './surfaces.js';
const C = c => new THREE.Color(c);

// [Shadow mapping] Soleil ou lune avec ombres portées douces. Appeler bouge(decalage) dans avantRendu : la pénombre vient des sous-images.
export function soleilDoux(scene, amb, { couleur = '#ffe0b0', force = 4, portee = 14, distance = 30, penombre = .5, carte = 2048, cible = [0, 0, 0] } = {}) {
  const l = new THREE.DirectionalLight(couleur, force), c = new THREE.Vector3(...cible), d = amb.uSoleil.value, a = new THREE.Vector3(-d.z, 0, d.x).normalize(), b = d.clone().cross(a); l.castShadow = true; l.shadow.mapSize.set(carte, carte); Object.assign(l.shadow.camera, { left: -portee, right: portee, top: portee, bottom: -portee, near: 1, far: distance * 2 + portee }); l.shadow.bias = -.0004; l.shadow.normalBias = .03; l.target.position.copy(c); scene.add(l, l.target);
  const bouge = ({ angle, rayon }) => { l.position.copy(c).addScaledVector(d, distance).addScaledVector(a, Math.cos(angle) * rayon * penombre).addScaledVector(b, Math.sin(angle) * rayon * penombre); amb.uJit.value = (angle / 6.283185 + rayon * .37) % 1; };
  bouge({ angle: 0, rayon: 0 }); return { lumiere: l, bouge };
}

// [Water shader] Rides, écume et reflets. courant : 'uv' (le long d'un ruban) ou [x, z]. ecume : [[x, z, rayon], ...] (pied de cascade, rochers), 8 au plus.
export function eau(amb, geo, { couleur = '#0c2b2e', clair = '#3c7f78', courant = 'uv', vitesse = 1, vagues = 1, ecume = [], rives = .5, envMap = null, options = {} } = {}) {
  const E = Array.from({ length: 8 }, (_, i) => new THREE.Vector4(...(ecume[i] ?? [0, 0, 0]), 0)), uv = courant === 'uv', m = new THREE.Mesh(geo, matiere(amb, null, melange({ color: '#ffffff', roughness: .06, metalness: 0, envMap, uniforms: { uEa: { value: C(couleur) }, uEb: { value: C(clair) }, uEv: { value: new THREE.Vector4(uv ? 0 : courant[0], uv ? 1 : courant[1], vitesse, vagues) }, uEe: { value: E }, uEr: { value: rives } },
    enteteSommet: 'varying vec2 vEu;', deforme: 'vEu=uv;', entete: BRUIT3 + `varying vec2 vEu; uniform vec3 uEa,uEb; uniform vec4 uEv,uEe[8]; uniform float uEr;
      float eH(vec2 p,float t){ return tN(vec3(p*1.6,t*.5))*.5+tN(vec3(p*3.9+4.,t*.9))*.28+tN(vec3(p*9.+1.,t*1.4))*.14+tN(vec3(p*21.,t*2.))*.05; }`,
    surface: `{ vec2 p=${uv ? 'vec2(vEu.x*3.,vEu.y)' : 'vMonde.xz'}; vec2 av=uEv.xy*uEv.z*uT; vec2 q=p-av; float t=uT, e=.03, h=eH(q,t), hx=eH(q+vec2(e,0.),t)-h, hy=eH(q+vec2(0.,e),t)-h; float ec=0., pres=0.; for(int i=0;i<8;i++) if(uEe[i].z>0.){ float d=length(vMonde.xz-uEe[i].xy)/uEe[i].z; pres=max(pres,smoothstep(1.25,.25,d)); vec2 r=normalize(vMonde.xz-uEe[i].xy+1e-4); float o=sin(d*22.-uT*7.)*exp(-d*1.6)*.05; hx+=r.x*o*.35; hy+=r.y*o*.35; }
      float bord=${uv ? 'smoothstep(.62,1.,abs(vEu.x-.5)*2.)*uEr' : '0.'}; float mo=tF(vec3(q*2.6,uT*.35))*.62+tF(vec3(q*7.5+3.,uT*.6))*.38; ec=smoothstep(.62,.80,mo+pres*.42+bord*.30-.06+(h-.5)*.25); float dent=smoothstep(.0,.35,abs(tN(vec3(q*11.,uT*.5))-.5)*2.); ec*=mix(dent,1.,pres*.8);
      vec3 N=normalize(vec3(-hx/e*.16*uEv.w,1.,-hy/e*.16*uEv.w)); N=normalize(mix(N,vec3(0.,1.,0.),.0)); normal=normalize((viewMatrix*vec4(N,0.)).xyz); diffuseColor.rgb=mix(uEa,uEb,smoothstep(.35,.75,h)*.55+bord*.35); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.93,.95),ec); roughnessFactor=mix(.05,.7,ec); }` }, options))); m.receiveShadow = true; return m;
}
// Ruban posé le long de points [x, y, z] : lit de rivière, chemin. uv.y en mètres.
export function geoRuban(points, { largeur = 2, pas = .15, colonnes = 24 } = {}) {
  const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), n = Math.ceil(c.getLength() / pas), P = [], U = [], I = [], w = typeof largeur === 'function' ? largeur : () => largeur; for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), k = Math.hypot(t.x, t.z) || 1, l = w(i / n); for (let j = 0; j <= colonnes; j++) { const u = j / colonnes; P.push(p.x + t.z / k * (u - .5) * l, p.y, p.z - t.x / k * (u - .5) * l); U.push(u, i * pas); if (i && j) { const a = (i - 1) * (colonnes + 1) + j, b = i * (colonnes + 1) + j; I.push(a - 1, b - 1, a, a, b - 1, b); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); } return g;
}
// Cascade : trois nappes d'eau en chute, accélérées par la gravité. Haut en (0, hauteur, 0), chute vers +z.
export function cascade(amb, { largeur = 2, hauteur = 3, avance = .7, vitesse = 1, teinte = '#dff1f4' } = {}) {
  const G = new THREE.Group(); for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(1, 1, 40, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), u = .5 - p.getY(i), l = largeur * (1 + .10 * u - k * .06); p.setXYZ(i, x * l, hauteur * (1 - u * u * .9 - .1 * u), (avance * (.12 + .88 * u)) * (1 - .22 * (2 * x) ** 2) + k * .07 + .012 * Math.sin(x * 19 + k * 2)); } g.computeVertexNormals();
    const m = new THREE.Mesh(g, matiere(amb, null, { color: teinte, roughness: .35, transparent: true, depthWrite: k === 0, side: THREE.DoubleSide, uniforms: { uCk: { value: new THREE.Vector3(k, vitesse, largeur) } }, enteteSommet: 'varying vec2 vEu;', deforme: 'vEu=vec2(uv.x,1.-uv.y);', entete: BRUIT3 + 'varying vec2 vEu; uniform vec3 uCk;',
      surface: `{ float x=vEu.x*uCk.z, u=vEu.y; float s=sqrt(u+.04)*3.4-uT*2.3*uCk.y; float a=tN(vec3(x*7.,s*1.1,uCk.x*9.)), b=tN(vec3(x*19.,s*2.1,uCk.x*9.+4.)), c=tN(vec3(x*46.,s*4.,uCk.x*5.)); float f=a*.45+b*.35+c*.25; float dc=tN(vec3(vEu.y*5.-uT*1.6*uCk.y,uCk.x*7.,2.))-.5, bx=vEu.x+dc*.10; float bord=smoothstep(.02,.16,bx+(a-.5)*.14)*smoothstep(.98,.84,bx+(b-.5)*.14); float al=smoothstep(.34+.05*uCk.x,.66,f+u*.16)*bord; diffuseColor.rgb=mix(vec3(.10,.24,.26),diffuseColor.rgb,smoothstep(.38,.68,f+u*.12)); diffuseColor.a=uCk.x<.5?max(al,.86*bord):al*.8; totalEmissiveRadiance+=diffuseColor.rgb*.06; }` })); m.receiveShadow = true; m.renderOrder = 2 + k; G.add(m); } return G;
}

// [Volumetric light] Rayons visibles dans l'air : l'espace devant la caméra est coupé en tranches qui lisent la vraie carte d'ombres.
// Une seule lumière à ombres dans la scène. Appeler suivre(camera) à la fin de maj(t).
export function rayons(amb, { tranches = 40, proche = 1, loin = 22, force = .5, couleur = '#ffd9a0', plafond = 9, brume = .5 } = {}) {
  const P = [], I = []; for (let i = tranches - 1, k = 0; i >= 0; i--, k += 4) { P.push(-1, -1, i, 1, -1, i, 1, 1, i, -1, 1, i); I.push(k, k + 1, k + 2, k, k + 2, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.ShadowMaterial({ blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthWrite: false }), U = { uRv: { value: new THREE.Vector4(proche, loin, tranches, force) }, uRt: { value: new THREE.Vector2(1, 1) }, uRc: { value: C(couleur) }, uRp: { value: new THREE.Vector2(plafond, brume) } };
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, amb, U); s.vertexShader = 'uniform vec4 uRv; uniform vec2 uRt; uniform float uJit; varying vec3 vRm; varying float vRd;\n' + s.vertexShader.replace('#include <begin_vertex>', 'float rk=(position.z+uJit)/uRv.z; float rd=uRv.x+(uRv.y-uRv.x)*rk*rk; vRd=rd; vec3 transformed=vec3(position.xy*uRt*rd,-rd); vRm=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = BRUIT3 + 'uniform vec4 uRv; uniform vec3 uRc,uSoleil; uniform vec2 uRp; uniform float uT; varying vec3 vRm; varying float vRd;\n' + s.fragmentShader.replace(/gl_FragColor = vec4\( color, opacity[^;]*;/, 'float ep=2.*(uRv.y-uRv.x)*sqrt(clamp((vRd-uRv.x)/(uRv.y-uRv.x),0.,1.))/uRv.z; float br=mix(1.,smoothstep(.30,.68,tF(vRm*.6+vec3(uT*.12,-uT*.03,uT*.07))),uRp.y); float ph=pow(max(0.,dot(normalize(vRm-cameraPosition),uSoleil)),3.)*2.2+.35; gl_FragColor=vec4(uRc*getShadowMask()*uRv.w*.1*ep*br*ph*smoothstep(uRp.x,uRp.x*.55,vRm.y)*exp(-vRd*.05),1.);').replace('#include <premultiplied_alpha_fragment>', ''); };
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 20; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false;
  return { objet: m, force: U.uRv.value, suivre(cam) { cam.updateMatrixWorld(); m.matrixWorld.copy(cam.matrixWorld); const t = Math.tan(cam.fov * Math.PI / 360) * 1.06; U.uRt.value.set(t * cam.aspect, t); } };
}

// [Particle systems] Panneaux face caméra, sans état : la place de chacun se calcule à partir du temps.
// genre : 'fumee' (source p), 'embruns' (source p, zone = largeur), 'lucioles' | 'neige' | 'poussiere' (dans la boîte min..max).
const GENRES = {
  fumee: { nombre: 60, taille: .28, couleur: '#8d8f98', vie: 6, add: false, pos: 'float a=fract(uT/uPv.x+aH.x); P=uPp+vec3((aH.y-.5)*.12,0.,(aH.z-.5)*.12)+vec3(.55*a*a+.22*a*sin(a*9.+aH.w*6.3),a*uPv.z,.18*a*sin(a*7.+aH.y*6.3)); s*=.45+2.6*a; vA=smoothstep(0.,.12,a)*pow(1.-a,1.6)*.33;' },
  embruns: { nombre: 160, taille: .22, couleur: '#e4f2f5', vie: 1.6, add: false, pos: 'float a=fract(uT/uPv.x*(.7+.6*aH.w)+aH.x); vec2 d=vec2(aH.y-.5,aH.z); P=uPp+vec3(d.x*uPv.y+d.x*a*.9,.05+a*(1.1+aH.w)-a*a*1.5,(.15+d.y*.9)*a); s*=.35+1.5*a; vA=smoothstep(0.,.1,a)*(1.-a)*.30;' },
  lucioles: { nombre: 120, taille: .035, couleur: '#ffe27a', vie: 5, add: true, pos: 'P=mix(uPa,uPb,aH.xyz)+vec3(sin(uT*.6+aH.w*40.),.5*sin(uT*.83+aH.x*50.),cos(uT*.52+aH.y*45.))*.45; vA=pow(.5+.5*sin(uT*1.7+aH.w*60.),4.)*7.+.05;' },
  neige: { nombre: 1500, taille: .022, couleur: '#eef4ff', vie: 1, add: false, pos: 'vec3 z=uPb-uPa; vec3 q=aH.xyz*z; q.y-=uT*(.55+.5*aH.w); q.x+=.25*sin(uT*.9+aH.w*40.)+uT*.12; q.z+=.2*cos(uT*.7+aH.x*40.); P=uPa+mod(q,z); s*=.6+.9*aH.w; vA=.85;' },
  poussiere: { nombre: 400, taille: .010, couleur: '#ffe9c4', vie: 1, add: true, pos: 'P=mix(uPa,uPb,aH.xyz)+vec3(sin(uT*.3+aH.w*40.),sin(uT*.21+aH.x*50.),cos(uT*.27+aH.y*45.))*.3; vA=.5+.5*sin(uT*.9+aH.w*60.);' },
};
export function particules(amb, genre, { p = [0, 0, 0], min = [-5, 0, -5], max = [5, 4, 5], zone = 1, hauteur = 3, graine = 1, ...o } = {}) {
  const G = GENRES[genre]; if (!G) throw new Error('particules : genre inconnu « ' + genre + ' » (' + Object.keys(GENRES).join(', ') + ')'); const n = o.nombre ?? G.nombre, r = hasard(graine), g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2)); g.setAttribute('aH', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => r()), 4)); g.instanceCount = n; const v = a => ({ value: new THREE.Vector3(...a) });
  const m = new THREE.Mesh(g, matiereLibre(amb, { transparent: true, depthWrite: false, blending: G.add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uPp: v(p), uPa: v(min), uPb: v(max), uPv: v([o.vie ?? G.vie, zone, hauteur]), uPc: { value: C(o.couleur ?? G.couleur).multiplyScalar(o.force ?? 1) }, uPs: { value: o.taille ?? G.taille } },
    enteteSommet: 'attribute vec4 aH; uniform vec3 uPp,uPa,uPb,uPv; uniform float uPs; varying float vA,vG;', sommet: `{ vec3 P=vec3(0.); float s=uPs; ${G.pos} vG=aH.w; vec3 dr=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), ha=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); transformed=P+(dr*position.x+ha*position.y)*s; }`,
    entete: BRUIT3 + 'varying float vA,vG; uniform vec3 uPc;', fragment: ['fumee', 'embruns'].includes(genre) ? 'vec2 q=vUv*2.-1.; float d=length(q); float n=tF(vec3(q*1.6+vG*50.,uT*.25+vG*9.)); float a=smoothstep(1.,.1,d+(n-.5)*1.1)*vA; gl_FragColor=vec4(uPc*(.65+.6*n),a);' : `float d=length(vUv*2.-1.); float a=exp(-d*d*${G.add ? '5.' : '3.'})*smoothstep(1.,.8,d); gl_FragColor=vec4(uPc${G.add ? '*vA,a' : ',a*vA'});` })); m.frustumCulled = false; m.renderOrder = 10; return m;
}

// [Ray marching] Aurore boréale : le regard traverse des rideaux de lumière, échantillon par échantillon.
export const aurore = (amb, { bas = '#2dffa0', haut = '#8a3dff', force = 1, pas = 44, rayon = 380, direction = 0 } = {}) => { const m = new THREE.Mesh(new THREE.SphereGeometry(rayon, 48, 32), matiereLibre(amb, { side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uAa: { value: C(bas) }, uAb: { value: C(haut) }, uAf: { value: new THREE.Vector2(force, direction) } }, entete: BRUIT3 + `uniform vec3 uAa,uAb; uniform vec2 uAf;
    float rideau(vec2 p){ float c=cos(uAf.y), s=sin(uAf.y); p=mat2(c,-s,s,c)*p; vec2 w=vec2(tF(vec3(p*.32,uT*.05)),tF(vec3(p*.32+9.,uT*.05)))-.5; p+=w*3.4; float l=abs(fract(p.y*.42+.15*sin(p.x*.7+uT*.12))-.5)*2.; float v=.35+.9*tN(vec3(p.x*3.2,p.y*.4,uT*.35)); return pow(1.-l,9.)*v*smoothstep(.30,.62,tF(vec3(p*.21+3.,uT*.02))); }`,
  fragment: `vec3 d=normalize(vMonde-cameraPosition), c=vec3(0.); if(d.y>.015){ float j=fract(tH(vec3(gl_FragCoord.xy,1.))+uJit); for(int i=0;i<${pas};i++){ float k=(float(i)+j)/${pas.toFixed(1)}, y=.85+k*1.15; vec2 q=d.xz/(d.y+.09)*y; float r=rideau(q*1.25); vec3 t=mix(uAa,uAb,smoothstep(.05,.8,k)); c+=t*r*exp(-k*3.2)*smoothstep(0.,.05,k); } c*=${(15 / pas).toFixed(4)}*smoothstep(.02,.22,d.y)*uAf.x; } gl_FragColor=vec4(c,1.);` })); m.frustumCulled = false; m.renderOrder = -.5; return m; };

// [Bloom + color grading] Réglages de plan prêts à l'emploi : reglages: { ...ETALONNAGES.cinema, exposition: 1.1 }.
export const ETALONNAGES = {
  cinema: { halo: .75, seuil: .9, contraste: .22, saturation: 1.08, ombres: [-.012, .006, .022], lumieres: [.022, .008, -.018], vignette: .5, grain: .022 },
  crepuscule: { halo: .95, seuil: .75, contraste: .18, saturation: 1.12, ombres: [.004, .002, .03], lumieres: [.03, .008, -.022], vignette: .55, grain: .022 },
  hiver: { halo: 1, seuil: .8, contraste: .16, saturation: 1.05, ombres: [-.008, .004, .032], lumieres: [.02, .008, -.008], vignette: .5, grain: .02 },
  matin: { halo: .55, seuil: 1.05, contraste: .1, saturation: 1.05, ombres: [.008, .010, .018], lumieres: [.018, .010, -.012], vignette: .3, grain: .018 },
};
