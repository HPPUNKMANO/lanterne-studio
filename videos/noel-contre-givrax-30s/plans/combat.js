// Un plan du combat : même monde pour tous, seule la mise en scène change (voir montage.js).
import * as THREE from 'three';
import { trajet } from 'lanterne/outils.js';
import { LANCER } from './temps.js';
import { monde } from './monde.js';
import { PLANS, SECOUSSES, action } from './montage.js';
export async function creer(ctx) {
  const D = PLANS[ctx.parametres.plan], W = await monde(ctx), camera = new THREE.PerspectiveCamera(45, ctx.L / ctx.H, .05, 900), chemin = trajet(D.cam.map(c => c.slice(0, 4)), .006), v = a => new THREE.Vector3(...a), droit = new THREE.Vector3();
  const roulis = t => { const c = D.cam; let i = 0; while (i < c.length - 2 && t > c[i + 1][0]) i++; const k = Math.min(1, Math.max(0, (t - c[i][0]) / (c[i + 1][0] - c[i][0]))), u = k * k * (3 - 2 * k); return (c[i][4] ?? 0) + ((c[i + 1][4] ?? 0) - (c[i][4] ?? 0)) * u; };
  const net = () => { const { N, G, os } = W, face = (P, z) => P.rig.point('tete', v(P.T(0, 0, z))); return { N: () => os(N, 'torse'), G: () => os(G, 'torse'), Nt: () => face(N, .8), Gt: () => face(G, .7), No: () => face(N, .9), Go: () => face(G, .8), Nm: () => W.paume(N, 'D', .09, .15), C: () => new THREE.Vector3(W.choc(W.ancien(ta)), 1.6, 0), V: () => new THREE.Vector3(ta < LANCER ? -3.7 : Math.min(1.2, -3.35 + (ta - LANCER) * 11), .9, .2), I: () => new THREE.Vector3(-4.2, 1.2, .4), S: () => new THREE.Vector3(1.5, 5, -10) }[D.net]().clone(); };
  let ta = 0;
  return { scene: W.scene, camera, maj(t) {
      ta = action(ctx.parametres.plan, t); Object.assign(W.etat, { foyer: v(D.foyer), cle: D.cle, cleCouleur: D.cleCouleur, cleForce: D.cleForce, appoint: D.appoint }); W.maj(ta); chemin(camera, t); if (D.suivi) { const c = D.suivi; let i = 0; while (i < c.length - 2 && t > c[i + 1][0]) i++; const k = Math.min(1, Math.max(0, (t - c[i][0]) / (c[i + 1][0] - c[i][0]))), f = c[i][1] + (c[i + 1][1] - c[i][1]) * k * k * (3 - 2 * k), fov = camera.fov; camera.lookAt(camera.userData.cible.lerp(W.os(W.N, 'torse'), f)); camera.fov = fov; } { const P = { N: W.N, G: W.G }[D.attache]; if (P) { const a = P.rig.point('tete', v(P.T(...camera.position.toArray()))), q = camera.fov, c = P.rig.point('tete', v(P.T(...camera.userData.cible.toArray()))); camera.position.copy(a); camera.up.set(0, 1, 0); camera.lookAt(c); camera.fov = q; camera.updateProjectionMatrix(); } }
      let s = .004; for (const [t0, f, k] of SECOUSSES) if (ta > t0) { const rt = tempsVideo(D.temps, t) - tempsVideo(D.temps, inverse(D.temps, t0)); s += f * Math.exp(-Math.max(0, rt) * k); } if (W.ancien(ta) > 18.36 && W.ancien(ta) < 22.5) s += .010;
      camera.updateMatrixWorld(); droit.set(Math.sin(t * 71) + Math.sin(t * 113 + 1), Math.sin(t * 83 + 2) + Math.sin(t * 131), 0).multiplyScalar(s * .5 * Math.min(1, .15 + camera.position.distanceTo(net()) / 6)).applyQuaternion(camera.quaternion); camera.position.add(droit); camera.rotateZ(roulis(t) + s * .25 * Math.sin(t * 67)); if (camera.position.y < .12) camera.position.y = .12;
    }, pointNet: net, reglages: { sousImages: 10, obturateur: .36, ouverture: D.ouv, halo: .62, seuil: 1.1, vignette: .42, grain: .022, contraste: .12, saturation: 1.06, ...D.r } };
}
const tempsVideo = (c, t) => t, inverse = (c, ta) => { if (ta <= c[0][1]) return -9; for (let i = 0; i < c.length - 1; i++) if (ta <= c[i + 1][1]) return c[i][0] + (ta - c[i][1]) * (c[i + 1][0] - c[i][0]) / (c[i + 1][1] - c[i][1]); return 99; };
