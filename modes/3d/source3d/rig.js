// Squelette, cinématique inverse, pistes d'animation, peau, fourrure et tissu simulé (calculé d'avance, donc reproductible).
import * as THREE from 'three';
import { matiere } from 'lanterne/matieres.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v3 = a => new THREE.Vector3(a[0], a[1], a[2]);
export { V3, v3 };
// Givre qui rampe depuis la poitrine (uGivre : 0 à 1), dans la pose de repos pour suivre le corps.
export const ENTETE_GIVRE = 'uniform float uGivre; float gvh(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); } float gvn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(gvh(i),gvh(i+vec3(1,0,0)),f.x),mix(gvh(i+vec3(0,1,0)),gvh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gvh(i+vec3(0,0,1)),gvh(i+vec3(1,0,1)),f.x),mix(gvh(i+vec3(0,1,1)),gvh(i+vec3(1,1,1)),f.x),f.y),f.z); }';
export const FIN_GIVRE = "{ float gf=gvn(vRep*9.)*.5+gvn(vRep*26.)*.32+gvn(vRep*71.)*.18, dz=length((vRep-vec3(0.,1.22,.22))*vec3(1.05,.72,.9)), q=uGivre*1.55-dz-.45*gf-.08, m=smoothstep(-.05,.07,q)*(vRep.y>1.60?.62:1.), bo=smoothstep(-.07,.0,q)*smoothstep(.10,.0,q); float ve=smoothstep(.10,.0,abs(gvn(vRep*14.+3.)-.5)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.16,.27,.62),vec3(.60,.74,.98),gf*.8+ve*.35),m*.85); roughnessFactor=mix(roughnessFactor,.24,m); metalnessFactor*=1.-m; totalEmissiveRadiance+=vec3(.10,.22,.75)*(bo*.9+m*ve*.22)*step(.01,uGivre); }";
export const matNoel = (amb, jeu, o = {}) => matSculpt(amb, jeu, { ...o, entete: ENTETE_GIVRE + (o.entete ?? ''), fin: (o.fin ?? '') + FIN_GIVRE });

export class Rig {
  constructor(repos) { // repos : { nom: [x,y,z] }
    this.noms = Object.keys(repos); this.repos = {}; this.os = {}; this.index = {};
    const bones = this.noms.map((n, i) => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; this.repos[n] = v3(repos[n]); this.os[n] = b; this.index[n] = i; b.p = V3(); b.q = new THREE.Quaternion(); return b; });
    this.squelette = new THREE.Skeleton(bones, this.noms.map(n => new THREE.Matrix4().makeTranslation(-repos[n][0], -repos[n][1], -repos[n][2])));
  }
  met(n, p, q) { const b = this.os[n]; b.p.copy(p); b.q.copy(q); b.matrixWorld.compose(p, q, V3(1, 1, 1)); }
  // l'os suit son parent, avec une rotation propre exprimée dans le repère de repos
  suit(n, parent, q) { const p = this.point(parent, this.repos[n]); const r = this.os[parent].q.clone(); if (q) r.multiply(q); this.met(n, p, r); }
  point(n, repos) { const b = this.os[n]; return repos.clone().sub(this.repos[n]).applyQuaternion(b.q).add(b.p); }
}
const base = (x, h) => { const X = x.clone().normalize(), Z = V3().crossVectors(X, h).normalize(), Y = V3().crossVectors(Z, X); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };
export const orienter = (d0, h0, d1, h1) => base(d1, h1).multiply(base(d0, h0).invert());
// Deux os : renvoie la rotation des deux segments et la position du coude.
export function ik(A, T, pole, l1, l2, d1, d2, plie) {
  const D = V3().subVectors(T, A); let L = D.length(); const u = D.clone().divideScalar(L || 1); L = Math.min(L, (l1 + l2) * .995); L = Math.max(L, Math.abs(l1 - l2) * 1.05 + .02);
  const a = (l1 * l1 + L * L - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), n = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
  const E = A.clone().addScaledVector(u, a).addScaledVector(n, h), F = A.clone().addScaledVector(u, L), s1 = V3().subVectors(E, A), s2 = V3().subVectors(F, E), ch = V3().crossVectors(s1, s2); if (ch.lengthSq() < 1e-8) ch.crossVectors(n.clone().negate(), u).negate();
  ch.normalize(); return { E, F, q1: orienter(d1, V3().crossVectors(d1, plie), s1, ch), q2: orienter(d2, V3().crossVectors(d2, plie), s2, ch) };
}
export const eul = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));

// Poids de peau : chaque os est une capsule [nom, A, B, rayon] ; mélange doux entre les plus proches.
export function peser(geo, rig, caps, douceur = .035, fonction) {
  const p = geo.attributes.position, n = p.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  const C = (caps ?? []).map(([nom, a, b, r]) => ({ i: rig.index[nom], a, d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], r })); C.forEach(c => c.l = c.d[0] ** 2 + c.d[1] ** 2 + c.d[2] ** 2 || 1);
  for (let q = 0; q < n; q++) { const x = p.getX(q), y = p.getY(q), z = p.getZ(q); let L = fonction?.(x, y, z)?.map(([nom, w]) => [rig.index[nom], w]);
    if (!L) { let m = 1e9; L = C.map(c => { const X = x - c.a[0], Y = y - c.a[1], Z = z - c.a[2], h = Math.min(1, Math.max(0, (X * c.d[0] + Y * c.d[1] + Z * c.d[2]) / c.l)), d = Math.hypot(X - c.d[0] * h, Y - c.d[1] * h, Z - c.d[2] * h) - c.r; m = Math.min(m, d); return [c.i, d]; }); L.forEach(e => e[1] = Math.exp((m - e[1]) / douceur)); }
    L.sort((a, b) => b[1] - a[1]); let s = 0; for (let k = 0; k < 4 && k < L.length; k++) s += L[k][1]; for (let k = 0; k < 4 && k < L.length; k++) { I[q * 4 + k] = L[k][0]; W[q * 4 + k] = L[k][1] / s; } }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); return geo;
}
export function peau(geo, mat, rig, ombre = true) { const m = new THREE.SkinnedMesh(geo, mat); m.frustumCulled = false; m.castShadow = ombre; m.receiveShadow = true; m.bind(rig.squelette, new THREE.Matrix4()); return m; }

// Matière projetée selon trois axes dans la pose de repos (pas besoin d'UV), relief compris, occlusion cuite.
export function matSculpt(amb, jeu, { echelle = 4, relief = 1, fin = '', couche = '', uniforms = {}, entete = '', enteteSommet = '', deforme = '', creux = '#1a0c14', ...reste } = {}) {
  const k = Array.isArray(echelle) ? echelle : [echelle, echelle, echelle], c = new THREE.Color(creux);
  return matiere(amb, null, { ...reste, uniforms: { tC: { value: jeu.couleur }, tO: { value: jeu.orm }, tN: { value: jeu.normale }, tE: { value: jeu.emission ?? null }, ...uniforms },
    enteteSommet: 'attribute float aoc; attribute vec3 teinte; varying vec3 vRep,vRn,vTe; varying float vAo;' + enteteSommet, deforme: 'vRep=position; vRn=normal; vTe=teinte; vAo=aoc;' + deforme,
    entete: 'varying vec3 vRep,vRn,vTe; varying float vAo; uniform sampler2D tC,tO,tN,tE;' + entete,
    surface: `vec3 tw=pow(abs(normalize(vRn)),vec3(5.)); tw/=tw.x+tw.y+tw.z; vec3 tq=vRep*vec3(${k.map(x => x.toFixed(3)).join()});
      vec3 cT=texture2D(tC,tq.zy).rgb*tw.x+texture2D(tC,tq.xz).rgb*tw.y+texture2D(tC,tq.xy).rgb*tw.z; vec4 oT=texture2D(tO,tq.zy)*tw.x+texture2D(tO,tq.xz)*tw.y+texture2D(tO,tq.xy)*tw.z;
      vec2 n1=texture2D(tN,tq.zy).xy*2.-1., n2=texture2D(tN,tq.xz).xy*2.-1., n3=texture2D(tN,tq.xy).xy*2.-1.;
      vec3 gT=(vec3(0.,n1.y,n1.x)*tw.x+vec3(n2.x,0.,n2.y)*tw.y+vec3(n3.x,n3.y,0.)*tw.z)*${relief.toFixed(3)};
      diffuseColor.rgb*=cT*vTe; roughnessFactor=oT.g; metalnessFactor=oT.b; float aoS=vAo*oT.r;
      { vec3 sX=dFdx(-vViewPosition), sY=dFdy(-vViewPosition), R1=cross(sY,normal), R2=cross(normal,sX); float dt=dot(sX,R1)*faceDirection; vec3 gr=sign(dt)*(-dot(gT,dFdx(vRep))*R1-dot(gT,dFdy(vRep))*R2); normal=normalize(abs(dt)*normal-gr); }
      ${couche}
      diffuseColor.rgb*=mix(vec3(${[c.r, c.g, c.b].map(x => x.toFixed(4)).join()})+.12,vec3(1.),smoothstep(0.,.85,aoS)); ${fin}` });
}
// Fourrure par couches : la même géométrie dessinée N fois, chaque couche un peu plus haute, trouée par le bruit.
export function fourrure(geo, amb, jeu, { couches = 14, longueur = .03, echelle = 9, couleur = '#ffffff', pesanteur = [0, -.6, 0], pre = '', eS = '' } = {}) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]);
  g.setAttribute('couche', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: couches }, (_, i) => (i + 1) / couches)), 1)); g.instanceCount = couches;
  const m = matNoel(amb, jeu, { echelle, relief: .0, color: couleur, creux: '#8088a8', enteteSommet: eS + 'attribute float couche; varying float vC;', entete: 'varying float vC;', 
    deforme: pre + `vC=couche; transformed+=(normal*couche+vec3(${pesanteur.map(x => x.toFixed(2)).join()})*couche*couche*.5)*${longueur.toFixed(4)};`,
    couche: 'if(oT.a<vC*.78+.1) discard; diffuseColor.rgb*=mix(.42,1.12,vC); roughnessFactor=.95; metalnessFactor=0.;', fin: 'totalEmissiveRadiance+=diffuseColor.rgb*.02;' });
  return [g, m];
}

// ---------- pistes ----------
const EASE = { d: u => u * u * (3 - 2 * u), l: u => u, v: u => u * u * u, s: u => 1 - (1 - u) ** 3, o: u => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2, D: u => u ** 3 * (u * (u * 6 - 15) + 10) };
// cles : [t, { canal: valeurs }, courbe]. Chaque canal a sa propre suite de clés.
export function pistes(depart, cles) {
  const P = {}; for (const c in depart) P[c] = [[-1e3, depart[c], 'l']];
  for (const [t, o, e = 'd'] of cles) for (const c in o) { const p = P[c]; if (!p) throw new Error('canal ' + c); const v = [...p.at(-1)[1]]; o[c].forEach((x, i) => { if (x !== null && x !== undefined) v[i] = x; }); if (t < p.at(-1)[0]) throw new Error('clé en désordre : ' + c + ' à ' + t); p.push([t, v, e]); }
  // une clé absente à un instant donné laisse le canal poursuivre : on part de la dernière clé posée
  const lire = (c, t) => { const p = P[c]; let i = p.length - 1; while (i > 0 && p[i][0] > t) i--; if (i === p.length - 1) return p[i][1]; const a = p[i], b = p[i + 1], t0 = Math.max(a[0], b[0] - (b[0] - a[0] > 900 ? .3 : 1e9)), k = EASE[b[2]](Math.min(1, Math.max(0, (t - t0) / (b[0] - t0)))); return a[1].map((x, j) => x + (b[1][j] - x) * k); };
  return lire;
}

// ---------- tissu ----------
// attaches(i) -> point de la rangée haute pour la pose courante ; capsules() -> [[A,B,r]]
export function cuireTissu({ nu, nv, repos, attaches, capsules, poser, t0, t1, ips = 60, uv: echUV = [1, 1], vent, pesanteur = 9.8, iterations = 10, frein = .985, rappel = null }) {
  const n = nu * nv, X = new Float32Array(n * 3), O = new Float32Array(n * 3), C = [], T = Math.round((t1 - t0) * ips) + 1, B = new Float32Array(T * n * 3), id = (i, j) => j * nu + i;
  const L0 = (a, b) => Math.hypot(repos[a][0] - repos[b][0], repos[a][1] - repos[b][1], repos[a][2] - repos[b][2]), lie = (a, b, k) => C.push([a, b, L0(a, b), k]);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (i + 1 < nu) lie(id(i, j), id(i + 1, j), .9); if (j + 1 < nv) lie(id(i, j), id(i, j + 1), 1); if (i + 1 < nu && j + 1 < nv) { lie(id(i, j), id(i + 1, j + 1), .35); lie(id(i + 1, j), id(i, j + 1), .35); } if (i + 2 < nu) lie(id(i, j), id(i + 2, j), .25); if (j + 2 < nv) lie(id(i, j), id(i, j + 2), .25); }
  let av = null, qa = null, repose = 0; const sous = 2, dt = 1 / ips / sous;
  const pas = t => { poser(t); const at = attaches(), cap = capsules();
    if (!av) { const M = at.origine; for (let q = 0; q < n; q++) { const p = v3(repos[q]).applyMatrix4(at.matrice); X.set([p.x, p.y, p.z], q * 3); } O.set(X); }
    else { const dx = at.origine.x - av.x, dy = at.origine.y - av.y, dz = at.origine.z - av.z; const tourne = at.q && qa && at.q.angleTo(qa) > .9; if (tourne) { for (let q = 0; q < n; q++) { const p = v3(repos[q]).applyMatrix4(at.matrice); X.set([p.x, p.y, p.z], q * 3); } O.set(X); repose = 50; } else if (Math.hypot(dx, dy, dz) > .6) for (let q = 0; q < n; q++) { X[q * 3] += dx; O[q * 3] += dx; X[q * 3 + 1] += dy; O[q * 3 + 1] += dy; X[q * 3 + 2] += dz; O[q * 3 + 2] += dz; } }
    av = at.origine.clone(); qa = at.q?.clone();
    for (let q = nu; q < n; q++) { const w = vent(t, X[q * 3], X[q * 3 + 1], X[q * 3 + 2], q); for (let a = 0; a < 3; a++) { const x = X[q * 3 + a], v = Math.max(-.12, Math.min(.12, (x - O[q * 3 + a]) * frein)); O[q * 3 + a] = x; X[q * 3 + a] = x + v + (w[a] - (a === 1 ? pesanteur : 0)) * dt * dt; } }
    const rk = rappel ? rappel(t) : 0; if (rk > 0) for (let q = nu; q < n; q++) { const p = v3(repos[q]).applyMatrix4(at.matrice), P = [p.x, p.y, p.z]; for (let a = 0; a < 3; a++) { const d = (P[a] - X[q * 3 + a]) * rk; X[q * 3 + a] += d; O[q * 3 + a] += d; } }
    for (let i = 0; i < nu; i++) { const p = at.points[i]; X.set([p.x, p.y, p.z], i * 3); O.set([p.x, p.y, p.z], i * 3); }
    for (let r = 0; r < iterations; r++) {
      for (const [a, b, l, k] of C) { const A = a * 3, D = b * 3, x = X[D] - X[A], y = X[D + 1] - X[A + 1], z = X[D + 2] - X[A + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, wa = a < nu ? 0 : 1, wb = b < nu ? 0 : 1; if (!(wa + wb)) continue; const f = (d - l) / d * k / (wa + wb); X[A] += x * f * wa; X[A + 1] += y * f * wa; X[A + 2] += z * f * wa; X[D] -= x * f * wb; X[D + 1] -= y * f * wb; X[D + 2] -= z * f * wb; }
      if (r % 3 === 2 || r === iterations - 1) for (let q = nu; q < n; q++) { const Q = q * 3; if (X[Q + 1] < .03) { X[Q + 1] = .03; O[Q] += (X[Q] - O[Q]) * .5; O[Q + 2] += (X[Q + 2] - O[Q + 2]) * .5; }
        for (const [A, D, rr] of cap) { const ax = D.x - A.x, ay = D.y - A.y, az = D.z - A.z, px = X[Q] - A.x, py = X[Q + 1] - A.y, pz = X[Q + 2] - A.z, h = Math.min(1, Math.max(0, (px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az))), x = px - ax * h, y = py - ay * h, z = pz - az * h, d = Math.sqrt(x * x + y * y + z * z) || 1e-6; if (d < rr) { const f = (rr - d) / d; X[Q] += x * f; X[Q + 1] += y * f; X[Q + 2] += z * f; } } }
    } };
  for (let r = 0; r < 60; r++) pas(t0);
  for (let i = 0; i < T; i++) { for (let s = 0; s < sous; s++) pas(t0 + (i + (s + 1) / sous - 1) / ips); while (repose > 0) { repose--; pas(t0 + i / ips); } B.set(X, i * n * 3); }
  // maillage lissé : deux fois plus fin que la simulation (Catmull-Rom)
  const NU = (nu - 1) * 2 + 1, NV = (nv - 1) * 2 + 1, pos = new Float32Array(NU * NV * 3), geo = new THREE.BufferGeometry(), uv = [], ix = [];
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { uv.push(i / (NU - 1) * echUV[0], (1 - j / (NV - 1)) * echUV[1]); if (i + 1 < NU && j + 1 < NV) { const a = j * NU + i; ix.push(a, a + 1, a + NU, a + 1, a + NU + 1, a + NU); } }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); geo.setIndex(ix);
  const tmp = new Float32Array(n * 3), dem = new Float32Array(NU * nv * 3), cr = (a, b, c, d) => (-a + 9 * b + 9 * c - d) / 16;
  const maj = t => { const x = Math.min(T - 1.001, Math.max(0, (t - t0) * ips)), i = Math.floor(x), k = x - i, a = i * n * 3, b = a + n * 3; for (let q = 0; q < n * 3; q++) tmp[q] = B[a + q] + (B[b + q] - B[a + q]) * k;
    for (let j = 0; j < nv; j++) for (let u = 0; u < NU; u++) for (let c = 0; c < 3; c++) { const g = u >> 1, S = m => tmp[(j * nu + Math.min(nu - 1, Math.max(0, m))) * 3 + c]; dem[(j * NU + u) * 3 + c] = u & 1 ? cr(S(g - 1), S(g), S(g + 1), S(g + 2)) : S(g); }
    for (let w = 0; w < NV; w++) for (let u = 0; u < NU; u++) for (let c = 0; c < 3; c++) { const g = w >> 1, S = m => dem[(Math.min(nv - 1, Math.max(0, m)) * NU + u) * 3 + c]; pos[(w * NU + u) * 3 + c] = w & 1 ? cr(S(g - 1), S(g), S(g + 1), S(g + 2)) : S(g); }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.attributes.normal.needsUpdate = true; };
  maj(t0); return { geo, maj, NU, NV, pos };
}
// Bourrelet qui suit une suite de points d'un tissu (ourlet de fourrure).
export function bourrelet(points, rayon, rad = 10) {
  const n = points, g = new THREE.BufferGeometry(), N = n * (rad + 1), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), rep = new Float32Array(N * 3), ix = [];
  for (let i = 0; i < n; i++) for (let j = 0; j <= rad; j++) { rep.set([i * .05, j / rad * .3, 0], (i * (rad + 1) + j) * 3); if (i + 1 < n && j < rad) { const a = i * (rad + 1) + j, b = a + rad + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aoc', new THREE.BufferAttribute(new Float32Array(N).fill(1), 1)); g.setAttribute('teinte', new THREE.BufferAttribute(new Float32Array(N * 3).fill(1), 3)); g.setAttribute('rep', new THREE.BufferAttribute(rep, 3)); g.setIndex(ix);
  const T = V3(), H = V3(), A = V3(), B = V3(), D = V3();
  const maj = lire => { H.set(0, 1, .01); for (let i = 0; i < n; i++) { lire(Math.max(0, i - 1), A); lire(Math.min(n - 1, i + 1), B); T.subVectors(B, A).normalize(); lire(i, A); H.addScaledVector(T, -H.dot(T)).normalize(); B.crossVectors(T, H); const r = rayon * (i === 0 || i === n - 1 ? .35 : 1);
    for (let j = 0; j <= rad; j++) { const a = j / rad * 6.28318; D.copy(H).multiplyScalar(Math.cos(a)).addScaledVector(B, -Math.sin(a)); const q = (i * (rad + 1) + j) * 3; pos[q] = A.x + D.x * r; pos[q + 1] = A.y + D.y * r; pos[q + 2] = A.z + D.z * r; nor[q] = D.x; nor[q + 1] = D.y; nor[q + 2] = D.z; } }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; };
  return { geo: g, maj };
}
