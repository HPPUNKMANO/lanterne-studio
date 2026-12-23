// Le même personnage en volume : mêmes articulations et mêmes poses que le dessin, aplats et contours.
import * as THREE from 'three';
import { PAL, MECHES, CONTOUR_BOTTE, CONTOUR_GANT, articulations, oeil, plume } from './anime.js';
import { toon, solide, Toile, normalesLisses } from './anime-scene.js';
const E = 1 / 500, bas = new THREE.Vector3(0, -1, 0);

export function perso3D(U) {
  const g = new THREE.Group(), M = Object.fromEntries(['peau', 'cheveux', 'meche', 'veste', 'creme', 'pantalon', 'bottes', 'echarpe', 'gant', 'noir'].map(k => [k, toon(U, PAL[k])])), W = .0062;
  const ajoute = (geo, m, w = W, p = g) => { const o = solide(U, geo, m, w); p.add(o); return o; };
  const fuseau = (l, pts, m) => ajoute(new THREE.LatheGeometry([[0, .001], ...pts, [1, .001]].map(([k, w]) => new THREE.Vector2(Math.max(.0001, w * E), -k * l * E)).reverse(), 22), m);
  const boule = (r, m, w) => ajoute(new THREE.SphereGeometry(r * E, 24, 16), m, w);
  const relief = (c, ep, m) => { const s = new THREE.Shape(); s.setFromPoints(new THREE.SplineCurve([...c, c[0]].map(p => new THREE.Vector2(p[0] * E, -p[1] * E))).getPoints(48)); const q = new THREE.ExtrudeGeometry(s, { depth: ep * E, bevelEnabled: true, bevelThickness: 14 * E, bevelSize: 9 * E, bevelOffset: -9 * E, bevelSegments: 3, curveSegments: 6 }); q.translate(0, 0, -ep * E / 2); return ajoute(q, m); };
  const pos = (o, p, z) => o.position.set(p[0] * E, -p[1] * E, z * E);
  const pose = (o, a, b, z, zb = z) => { pos(o, a, z); const d = new THREE.Vector3((b[0] - a[0]), -(b[1] - a[1]), zb - z).normalize(); o.quaternion.setFromUnitVectors(bas, d); };
  const jambes = [0, 1].map(() => ({ c: fuseau(225, [[.02, 48], [.2, 60], [.5, 56], [.85, 46], [.97, 38]], M.pantalon), g: boule(45, M.pantalon), s: fuseau(200, [[.02, 38], [.15, 46], [.5, 56], [.78, 44], [.86, 26]], M.pantalon), b: relief(CONTOUR_BOTTE, 34, M.bottes) }));
  const bras = [0, 1].map(i => ({ h: fuseau(150, [[.02, 26], [.12, 38], [.5, 34], [.9, 28]], M.veste), c: boule(29, M.veste), a: i ? fuseau(125, [[.02, 24], [.4, 28], [.9, 19]], M.veste) : relief(CONTOUR_GANT, 58, M.gant), m: i ? boule(27, M.peau) : null }));
  const gem = new THREE.Mesh(new THREE.SphereGeometry(20 * E, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(.35, 2.2, 2.8) })); gem.position.set(62 * E, 4 * E, 40 * E); bras[0].a.add(gem);
  for (const [x, y, l, h] of [[108, 0, 6, 84], [178, 22, 44, 5], [178, 0, 44, 5], [178, -22, 44, 5], [18, 0, 5, 58]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(l * E, h * E, 90 * E), M.noir); o.position.set(x * E, y * E, 0); bras[0].a.add(o); }
  const tronc = new THREE.Group(); g.add(tronc);
  const tour = (pts, m, ep = .72) => { const q = new THREE.LatheGeometry(pts.map(([y, w]) => new THREE.Vector2(Math.max(.0001, w * E), y * E)), 28); q.scale(ep, 1, 1); q.computeVertexNormals(); return ajoute(q, m, W, tronc); };
  tour([[-44, .1], [-40, 40], [0, 66], [30, 62], [44, 54]], M.pantalon); tour([[4, .1], [6, 69], [32, 67], [36, .1]], M.bottes); tour([[30, 54], [70, 50], [110, 56]], M.noir);
  tour([[80, .1], [80, 66], [104, 71], [105, .1]], M.creme); tour([[100, 60], [104, 69], [150, 82], [195, 88], [222, 62], [236, 30], [238, .1]], M.veste); const cou = tour([[210, 25], [270, 24]], M.peau, 1);
  const col = ajoute(new THREE.TorusGeometry(42 * E, 22 * E, 12, 28).rotateX(Math.PI / 2), M.echarpe, W, tronc); col.position.y = 232 * E; col.scale.set(1, 1.25, 1.12); col.rotation.z = -.12; const col2 = ajoute(new THREE.TorusGeometry(50 * E, 17 * E, 12, 28).rotateX(Math.PI / 2), M.echarpe, W, tronc); col2.position.set(4 * E, 212 * E, 0); col2.rotation.z = .16;
  // tête : visage dessiné de face, projeté sur le volume
  const tete = new THREE.Group(); g.add(tete); const T = new Toile(1024, 1024);
  const crane = new THREE.SphereGeometry(68 * E, 48, 40), p = crane.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i) / E, y = p.getY(i) / E, z = p.getZ(i) / E; if (y < 0) { const k = -y / 68; z *= 1 - .52 * k ** 1.7; x = x * (1 - .28 * k ** 2) + 14 * k; y *= 1.08; } if (x > 0) x *= .9; p.setXYZ(i, x * E, y * E, z * E); } crane.computeVertexNormals();
  ajoute(crane, toon(U, PAL.peau, { reflet: .1, seuil: -.12, uniforms: { vis: { value: T.tex } }, decl: 'uniform sampler2D vis;', corps: 'vec4 f=texture2D(vis,vec2(.5-vL.z/.30,.5+vL.y/.30)); if(vL.x>.0){ A=mix(A,f.rgb,f.a); B=mix(B,f.rgb*.92,f.a); }' }), W, tete);
  const calotte = ajoute(new THREE.SphereGeometry(73 * E, 32, 24, 0, 6.2832, 0, 1.75), M.cheveux, W, tete); calotte.rotation.z = .62; calotte.position.set(-6 * E, 6 * E, 0);
  const pointe = (a, t, r, m) => { const A = new THREE.Vector3(a[0] * E, -a[1] * E, a[2] * E), B = new THREE.Vector3(t[0] * E, -t[1] * E, t[2] * E), l = A.distanceTo(B), q = new THREE.ConeGeometry(r * E, l, 10, 6); q.translate(0, l / 2, 0); const c = q.attributes.position; for (let i = 0; i < c.count; i++) { const k = c.getY(i) / l; c.setX(i, c.getX(i) + Math.sin(k * Math.PI) * l * .10); } q.scale(1, 1, .8); q.computeVertexNormals(); const o = ajoute(q, m, W * .8, tete); o.position.copy(A); o.userData.q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return o; };
  const meches = []; MECHES.arriere.forEach(([a, b, t], i) => { for (const z of i === 6 ? [0] : [-1, 0, 1]) meches.push(pointe([(a[0] + b[0]) / 2 * .72, (a[1] + b[1]) / 2 * .72, z * 34], [t[0] * (z ? .86 : 1), t[1] * (z ? .9 : 1) + z * 6, z * 72], 30, M.cheveux)); });
  for (const [z, y, tz, r, m] of [[-56, -34, -62, 18, 0], [-38, -56, -40, 21, 0], [-14, -64, -10, 22, 0], [12, -64, 20, 22, 0], [36, -56, 44, 21, 1], [56, -34, 64, 18, 0]]) meches.push(pointe([34 - Math.abs(z) * .32, y, z], [72 - Math.abs(tz) * .42, Math.abs(z) > 50 ? 44 : -8 + (Math.abs(z) % 7) * 2, tz], r, m ? M.meche : M.cheveux));
  // écharpe : deux rubans épais recalculés à chaque dessin
  const N = 22, S = 10, rubans = [0, 1].map(() => { const q = new THREE.BufferGeometry(), n = (N + 1) * S, ix = []; for (const k of ['position', 'normal']) q.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3)); for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S; ix.push(a, a + S, b, b, a + S, b + S); } q.setIndex(ix); const o = ajoute(q, M.echarpe); return o; });
  let cle;
  return { groupe: g, tete, maj(Et) {
    g.position.set(Et.x, Et.y, 0); if (cle === Et.n + '/' + Et.plan) return; cle = Et.n + '/' + Et.plan; const P = Et.P, A = articulations(P);
    A.jambes.forEach((j, i) => { const z = i ? -36 : 36, J = jambes[i]; pose(J.c, j.h, j.g, z, z * 1.15); pos(J.g, j.g, z * 1.15); pose(J.s, j.g, j.c, z * 1.15); pos(J.b, j.c, z * 1.15); J.b.rotation.z = -j.pied * Math.PI / 180; });
    A.bras.forEach((b, i) => { const z = i ? -84 : 84, z2 = i ? -112 : 108, B = bras[i]; pose(B.h, b.e, b.c, z, z2); pos(B.c, b.c, z2); if (i) { pose(B.a, b.c, b.m, z2, z2 + 12); pos(B.m, b.m, z2 + 12); } else { pos(B.a, b.c, z2); B.a.rotation.set(0, 0, (b.a - 90) * Math.PI / 180); B.a.scale.setScalar(P.gant); } });
    tronc.rotation.z = -P.dos * Math.PI / 180; pos(tete, A.tete, 0); tete.rotation.z = -P.tete * Math.PI / 180;
    meches.forEach((o, i) => { o.quaternion.copy(o.userData.q); o.rotateZ(.07 * Math.sin(P.vent * 2.1 + i * 1.3)); });
    T.dessiner(P.yeux + '/' + P.cri + '/' + P.energie, x => { const k = 1024 / 150; x.setTransform(k, 0, 0, k, 512, 512); x.save(); x.translate(27, 8); oeil(x, 0, 0, 14.5, 16, P.yeux, P.energie, 0); x.restore(); x.save(); x.translate(-27, 8); x.scale(-1, 1); oeil(x, 0, 0, 14.5, 16, P.yeux, P.energie, 0); x.restore();
      for (const s of [-1, 1]) plume(x, [[s * 10, -7], [s * 26, -17], [s * 44, -18]], 6.5); plume(x, [[1, 25], [4, 30], [0, 31]], 2.4); const c = P.cri; if (c > .1) { x.fillStyle = PAL.encre; x.beginPath(); x.ellipse(0, 45 + 3 * c, 11.5, 3 + 9 * c, 0, 0, 7); x.fill(); x.fillStyle = '#8a2038'; x.beginPath(); x.ellipse(0, 45 + 3 * c, 9.5, 1.5 + 8.5 * c, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(-7, 45 - 5 * c, 14, 3); } else plume(x, [[-10, 45], [0, 47], [10, 44]], 3); });
    rubans.forEach((o, r) => { const q = o.geometry, a = q.attributes.position, n = q.attributes.normal, d = A.to(-30, 226 - r * 12), pt = s => [d[0] - P.traine[0] * s * (r ? .82 : 1), d[1] - P.traine[1] * s + (18 + 60 * s) * s * Math.sin(P.vent * 2.4 - s * 6.3 + r * 1.6) + r * 40 * s, (r ? -30 : 24) * (1 + s) + 34 * s * Math.sin(P.vent * 1.7 - s * 5 + r)];
      for (let i = 0; i <= N; i++) { const s = i / N, c = pt(s), e = pt(s + .02), l = Math.hypot(e[0] - c[0], e[1] - c[1]), nx = -(e[1] - c[1]) / l, ny = (e[0] - c[0]) / l, w = (i === N ? .01 : 1) * (18 + 20 * Math.sin(Math.min(1, s * 1.3) * 1.57)); for (let j = 0; j < S; j++) { const b = j / S * 6.2832, C = Math.cos(b), Z = Math.sin(b), k = i * S + j; a.setXYZ(k, (c[0] + nx * C * w) * E, -(c[1] + ny * C * w) * E, (c[2] + Z * 9) * E); const L = Math.hypot(C * .35, Z); n.setXYZ(k, nx * C * .35 / L, -ny * C * .35 / L, Z / L); } }
      normalesLisses(q); a.needsUpdate = n.needsUpdate = true; q.attributes.nl.needsUpdate = true; });
  } };
}
