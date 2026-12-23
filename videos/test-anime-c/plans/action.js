// Essai C : tout en 3D, aplats et contours. La caméra tourne vraiment autour du personnage.
import * as THREE from 'three';
import { mix, doux, sortie, hasard } from 'lanterne/outils.js';
import { T, choregraphie, secousse, eclair } from 'lanterne/anime.js';
import { commun, Effets, REGLAGES, majCommun, decor3D, poing, Toile, matToile, panneau } from 'lanterne/anime-scene.js';
import { perso3D } from 'lanterne/anime-perso3d.js';

export async function creer(ctx) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, ctx.L / ctx.H, .05, 300), U = commun(), decor = decor3D(U, scene), perso = perso3D(U), fx = new Effets(U, scene, false, true); scene.add(perso.groupe);
  const foudre = new Toile(512, 512), arcs = panneau(1.3, 1.3, matToile(U, foudre.tex, { gain: 1.5, profondeur: false }), 55), tache = new Toile(256, 128).dessiner(1, x => { x.fillStyle = '#000'; x.beginPath(); x.ellipse(128, 64, 120, 58, 0, 0, 7); x.fill(); }), ombre = panneau(1.5, .62, matToile(U, tache.tex, { teinte: 'vec3(.03,.05,.14)' }), 5); ombre.rotation.x = -Math.PI / 2; scene.add(arcs, ombre);
  return { scene, camera, reglages: REGLAGES, maj(t) {
    const E = choregraphie(t), s = secousse(t); majCommun(U, E); U.uPow.value *= E.plan === 1 ? .3 : .6; decor.maj(E); perso.maj(E); ombre.position.set(E.x, .02, 0);
    let cx, cy, d, az, el, roulis;
    if (E.plan === 0) { const k = doux(0, T.visage, t); cx = -16 + 7.5 * t + .05; cy = mix(.9, 1.05, k); d = mix(5.2, 4.2, k); az = mix(1.15, .15, k); el = mix(.3, 1, k); roulis = mix(-.14, .04, k); }
    else if (E.plan === 1) { const k = sortie((t - T.visage) / .7); cx = E.x + .07; cy = E.y + mix(.56, .6, k); d = mix(1.75, 1.15, k); az = mix(.45, .8, k); el = cy - .08; roulis = mix(.14, .03, k); }
    else { const b = sortie((t - T.choc) / 1.35); cx = t < T.choc ? E.x + .85 : mix(.66, .42, b); cy = mix(1.05, 1.4, b); d = t < T.choc ? 6 : mix(4.8, 6.6, b); az = mix(-.5, .5, t < T.choc ? 0 : b); el = mix(.7, .42, b); roulis = mix(-.12, .10, b); }
    camera.position.set(cx + Math.sin(az) * d + s[0], el + s[1], Math.cos(az) * d); camera.up.set(Math.sin(roulis) * Math.cos(az), Math.cos(roulis), 0); camera.lookAt(cx + s[0], cy + s[1], 0); camera.updateMatrixWorld();
    foudre.dessiner(E.n, x => { const r = hasard(E.P.graine); x.translate(256, 256); for (let i = 0; i < Math.round(E.P.energie * 9); i++) { const a = r() * 6.28, q = 90 + 130 * r(); eclair(x, [Math.cos(a) * 50, Math.sin(a) * 50], [Math.cos(a + .7) * q, Math.sin(a + .7) * q], 8, r); } });
    arcs.position.copy(poing(E)); arcs.quaternion.copy(camera.quaternion); fx.mesh.quaternion.copy(camera.quaternion); fx.mesh.position.set(1.15 - Math.sin(az), 1.15, -Math.cos(az)); fx.maj(E, [.58, .5]);
  } };
}
