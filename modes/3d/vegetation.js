// Végétation détaillée : branches ramifiées, feuilles modelées une par une (nervure, pli), sapins à aiguilles,
// herbe et fleurs. Tout est instancié, avec du vent. L'image ne dépend que du temps (amb.uT).
import * as THREE from 'three';
import { matiere } from 'lanterne/matieres.js';
import { hasard, fusionner } from 'lanterne/outils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HAUT = V(0, 1, 0);

// Vent : le bout (y local élevé) bouge, le pied reste fixe ; la phase dépend de la place de l'instance.
const vent = (force, raideur) => `
#ifdef USE_INSTANCING
{ vec3 pi=instanceMatrix[3].xyz; float ph=pi.x*.7+pi.z*.9+pi.y*.4; float k=pow(clamp(position.y,0.,1.),${raideur.toFixed(1)})*${force.toFixed(3)};
  float g=sin(uT*1.7+ph)*.7+sin(uT*4.1+ph*2.3)*.3; transformed.x+=g*k; transformed.z+=cos(uT*2.3+ph*1.3)*k*.6; }
#endif`;

// Feuille : contour en amande, pliée le long de la nervure, pétiole à l'origine, pointe vers +y (longueur 1).
function geoFeuille() {
  const n = 9, P = [], C = [], I = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, l = .34 * Math.sin(Math.PI * Math.pow(u, .72)) * (1 - .15 * u), dent = 1 + .07 * (i % 2), z = .10 * u * u;
    P.push(-l * dent, u, z + l * .35, 0, u, z, l * dent, u, z + l * .35);
    C.push(.86, .86, .86, 1.28, 1.28, 1.1, .96, .96, .96);
    if (i) { const a = (i - 1) * 3, b = i * 3; I.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function instances(geo, mat, matrices, teintes, ombre = true) {
  const m = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((q, i) => { m.setMatrixAt(i, q); if (teintes) m.setColorAt(i, teintes[i]); });
  m.castShadow = ombre; m.receiveShadow = true; m.frustumCulled = false; return m;
}
function branche(a0, b0, r0, r1, seg = 16) {
  const u = b0.clone().sub(a0).normalize(), a = a0.clone().addScaledVector(u, -r0 * .6), b = b0.clone().addScaledVector(u, r1 * .6); // les segments se recouvrent
  const d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, seg, Math.max(1, Math.round(L * 5)), true);
  const p = g.attributes.position; // écorce : le fût n'est pas un tube lisse
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.atan2(z, x), k = 1 + .05 * Math.sin(t * 5 + y * 2) + .03 * Math.sin(t * 8 - y * 4); p.setXYZ(i, x * k, y, z * k); }
  g.computeVertexNormals(); g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(HAUT, d.normalize())); g.translate(a.x, a.y, a.z); return g;
}
const ecorce = (amb, couleur) => matiere(amb, null, { color: couleur, roughness: .95, metalness: 0,
    entete: 'float eh(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float en(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(eh(i),eh(i+vec3(1,0,0)),f.x),mix(eh(i+vec3(0,1,0)),eh(i+vec3(1,1,0)),f.x),f.y),mix(mix(eh(i+vec3(0,0,1)),eh(i+vec3(1,0,1)),f.x),mix(eh(i+vec3(0,1,1)),eh(i+vec3(1,1,1)),f.x),f.y),f.z); }',
  // écorce : crevasses verticales, grain, relief par la normale, mousse au pied
  surface: '{ vec3 q=vMonde*vec3(26.,5.,26.); float n=en(q)*.65+en(q*2.7)*.35; float fente=1.-smoothstep(.0,.13,abs(n-.5)); diffuseColor.rgb*=(.7+.65*en(vMonde*9.))*(1.-.55*fente); float h=n-.6*fente; vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition); vec3 r1=cross(dy,normal), r2=cross(normal,dx); float det=dot(dx,r1); normal=normalize(abs(det)*normal-sign(det)*.035*(dFdx(h)*r1+dFdy(h)*r2)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.14,.035),smoothstep(.55,.75,en(vMonde*5.))*(1.-smoothstep(.2,1.3,vMonde.y))); }' });
const feuillage = (amb, force) => matiere(amb, null, { color: '#ffffff', vertexColors: true, side: THREE.DoubleSide, roughness: .72, metalness: 0, deforme: vent(force, 1.4),
  surface: '{ totalEmissiveRadiance+=diffuseColor.rgb*.09; }' }); // un peu de lumière traverse la feuille

// Arbre feuillu. Renvoie un groupe posé à y = 0.
export function feuillu(amb, { graine = 1, hauteur = 5, couleurs = ['#3f7a2a', '#5d9632', '#86ad3c', '#2f6228'], feuilles = 9000, taille = .17 } = {}) {
  const r = hasard(graine), bois = [], bouts = [];
  const pousse = (a, dir, L, ray, niveau) => {
    const coude = a.clone().addScaledVector(dir, L * .5).add(V(r() - .5, r() * .4, r() - .5).multiplyScalar(L * .16));
    const b = coude.clone().addScaledVector(dir, L * .5).add(V(r() - .5, r() * .5, r() - .5).multiplyScalar(L * .14));
    bois.push(branche(a, coude, ray, ray * .82), branche(coude, b, ray * .82, ray * .62));
    if (niveau >= 3) { bouts.push([coude, b]); return; }
    const n = niveau === 0 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const tour = i / n * 6.283 + r() * 1.2, ecart = .55 + r() * .65;
      const lat = V(Math.cos(tour), 0, Math.sin(tour)), d = dir.clone().multiplyScalar(Math.cos(ecart)).addScaledVector(lat, Math.sin(ecart)).add(V(0, .25, 0)).normalize();
      pousse(i < 2 ? coude.clone().lerp(b, .4 + r() * .4) : b, d, L * (.66 + r() * .14), ray * .48, niveau + 1);
    }
    if (niveau > 0) bouts.push([coude, b]);
  };
  pousse(V(), V(0, 1, 0), hauteur * .36, hauteur * .045, 0);
  pousse(V(0, hauteur * .36, 0), V(.1, 1, -.05).normalize(), hauteur * .24, hauteur * .022, 2); // cime
  for (let i = 0; i < 6; i++) { const t = i / 6 * 6.283 + r(); bois.push(branche(V(Math.cos(t) * hauteur * .12, -.05, Math.sin(t) * hauteur * .12), V(0, hauteur * .07, 0), hauteur * .008, hauteur * .032, 6)); }
  const M = [], T = [], q = new THREE.Quaternion(), tons = couleurs.map(c => new THREE.Color(c));
  for (let i = 0; i < feuilles; i++) {
    const [a, b] = bouts[i % bouts.length];
    const p = a.clone().lerp(b, r() * 1.1).add(V(r() - .5, r() - .5, r() - .5).multiplyScalar(hauteur * .11));
    q.setFromEuler(new THREE.Euler((r() - .5) * 2.4 + .9, r() * 6.283, (r() - .5) * 1.6, 'YXZ'));
    const s = taille * (.65 + .7 * r()); M.push(new THREE.Matrix4().compose(p, q, V(s, s, s)));
    const haut = Math.min(1, Math.max(0, (p.y / hauteur - .35) * 1.4)); // plus clair en haut
    T.push(tons[Math.floor(r() * tons.length)].clone().multiplyScalar(.7 + .55 * haut + .15 * r()));
  }
  const g = new THREE.Group(), tronc = new THREE.Mesh(fusionner(bois), ecorce(amb, '#6a4a35')); tronc.castShadow = tronc.receiveShadow = true;
  g.add(tronc, instances(geoFeuille(), feuillage(amb, .16), M, T)); return g;
}
// Sapin : verticilles de branches qui retombent, chacune couverte d'aiguilles. neige : 0 à 1.
export function sapin(amb, { graine = 1, hauteur = 6, neige = 0, couleurs = ['#1d4a32', '#2a5f3c', '#163a2c'] } = {}) {
  const r = hasard(graine), bois = [branche(V(), V(0, hauteur, 0), hauteur * .035, .01, 10)], M = [], T = [], q = new THREE.Quaternion(), tons = couleurs.map(c => new THREE.Color(c)), blanc = new THREE.Color('#e8f0fb');
  for (let y = hauteur * .14, etage = 0; y < hauteur * .97; y += hauteur * .048, etage++) {
    const u = y / hauteur, portee = hauteur * .27 * Math.pow(1 - u, .8) + .12, n = 7;
    for (let i = 0; i < n; i++) {
      const t = i / n * 6.283 + etage * .9 + r() * .5, L = portee * (.8 + r() * .35), dir = V(Math.cos(t), 0, Math.sin(t)), cote = V(-dir.z, 0, dir.x);
      const point = k => V(dir.x * L * k, y + L * (.10 * k - .42 * k * k + .22 * k * k * k), dir.z * L * k);
      bois.push(branche(point(0), point(.55), .018 + L * .012, .012, 5), branche(point(.55), point(1), .012, .004, 4));
      const touffes = Math.round(L * 105);
      for (let j = 0; j < touffes; j++) {
        const k = .12 + .9 * r(), larg = (1 - k) * L * .34 + .05, c = (r() - .5) * 2;
        const p = point(k).addScaledVector(cote, c * larg); p.y -= Math.abs(c) * larg * .35;
        const vers = dir.clone().multiplyScalar(.7).addScaledVector(cote, c * .9).add(V(0, (r() - .6) * .8, 0)).normalize();
        q.setFromUnitVectors(HAUT, vers); q.multiply(new THREE.Quaternion().setFromAxisAngle(HAUT, r() * 6.283));
        const s = .12 + r() * .09; M.push(new THREE.Matrix4().compose(p, q, V(s, s, s)));
        const n0 = neige > 0 && r() < neige * (.25 + .6 * k);
        T.push(n0 ? blanc.clone().multiplyScalar(.85 + .2 * r()) : tons[Math.floor(r() * tons.length)].clone().multiplyScalar(.75 + .6 * k));
      }
    }
  }
  // touffe : cinq aiguilles fines en éventail
  const aig = []; for (let i = 0; i < 5; i++) { const g = new THREE.ConeGeometry(.045, 1, 3, 1, true); g.translate(0, .5, 0); g.rotateZ((i - 2) * .42); g.rotateY(i * 1.3); aig.push(g); }
  const touffe = fusionner(aig); touffe.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(touffe.attributes.position.count * 3).fill(1), 3));
  const g = new THREE.Group(), tronc = new THREE.Mesh(fusionner(bois), ecorce(amb, '#4c362b')); tronc.castShadow = tronc.receiveShadow = true;
  g.add(tronc, instances(touffe, feuillage(amb, .035), M, T)); return g;
}
// Brins d'herbe courbés, répartis sur un disque. sol(x, z) donne la hauteur du terrain.
export function herbe(amb, { graine = 3, rayon = 14, brins = 26000, sol = () => 0, couleurs = ['#4f7d2c', '#6d9a33', '#8fae45', '#3c6426'], hauteur = .32 } = {}) {
  const r = hasard(graine), g = new THREE.PlaneGeometry(1, 1, 1, 4); g.translate(0, .5, 0);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * (1 - y * .93), y, y * y * .35); }
  g.computeVertexNormals(); const col = []; for (let i = 0; i < p.count; i++) { const k = .55 + .75 * p.getY(i); col.push(k, k, k); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const M = [], T = [], q = new THREE.Quaternion(), tons = couleurs.map(c => new THREE.Color(c)); let touffe;
  for (let i = 0; i < brins; i++) {
    if (i % 6 === 0) { const a = r() * 6.283, d = rayon * Math.sqrt(r()); touffe = [Math.cos(a) * d, Math.sin(a) * d, tons[Math.floor(r() * tons.length)], .6 + r() * .8]; }
    const x = touffe[0] + (r() - .5) * .14, z = touffe[1] + (r() - .5) * .14, h = hauteur * touffe[3] * (.6 + .7 * r());
    q.setFromEuler(new THREE.Euler((r() - .5) * .5, r() * 6.283, (r() - .5) * .5, 'YXZ'));
    M.push(new THREE.Matrix4().compose(V(x, sol(x, z) - .02, z), q, V(.022 + r() * .018, h, h))); T.push(touffe[2].clone().multiplyScalar(.85 + .3 * r()));
  }
  return instances(g, feuillage(amb, .09), M, T, false);
}
// Fleurs : tige, six pétales creusés, cœur bombé.
export function fleurs(amb, { graine = 5, rayon = 9, nombre = 420, sol = () => 0, couleurs = ['#f6f1e4', '#f2c230', '#d9564a', '#8d6fd1'] } = {}) {
  const r = hasard(graine), G = new THREE.Group(), pet = [], P = [], C = [], tons = couleurs.map(c => new THREE.Color(c));
  for (let i = 0; i < nombre; i++) { const a = r() * 6.283, d = rayon * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d, h = .18 + r() * .22; P.push([x, sol(x, z), z, h, r() * 6.283, Math.floor(r() * tons.length)]); }
  const tige = new THREE.CylinderGeometry(.006, .009, 1, 4); tige.translate(0, .5, 0); tige.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(tige.attributes.position.count * 3).fill(1), 3));
  G.add(instances(tige, matiere(amb, null, { color: '#ffffff', vertexColors: true, roughness: .9, deforme: vent(.05, 2) }), P.map(([x, y, z, h]) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(), V(1, h, 1))), P.map(() => new THREE.Color('#4c7a2c')), false));
  const q = new THREE.Quaternion(), M = [], T = [], Mc = [];
  for (const [x, y, z, h, t, c] of P) {
    for (let k = 0; k < 6; k++) { q.setFromEuler(new THREE.Euler(1.2, t + k * 1.047, 0, 'YXZ')); M.push(new THREE.Matrix4().compose(V(x, y + h, z), q, V(.085, .075, .085))); T.push(tons[c]); }
    Mc.push(new THREE.Matrix4().compose(V(x, y + h + .012, z), new THREE.Quaternion(), V(.022, .014, .022)));
  }
  G.add(instances(geoFeuille(), matiere(amb, null, { color: '#ffffff', vertexColors: true, side: THREE.DoubleSide, roughness: .6 }), M, T, false));
  G.add(instances(new THREE.IcosahedronGeometry(1, 1), matiere(amb, null, { color: '#d99a12', roughness: .8 }), Mc, null, false));
  return G;
}
