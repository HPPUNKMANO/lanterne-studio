// Essai B : décor 3D peint, personnage et effets dessinés en 2D posés dedans.
import * as THREE from 'three';
import { mix, doux, sortie } from 'lanterne/outils.js';
import { T, choregraphie, secousse } from 'lanterne/anime.js';
import { commun, PersoDessine, Effets, REGLAGES, majCommun, decor3D } from 'lanterne/anime-scene.js';

export async function creer(ctx) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, ctx.L / ctx.H, .05, 300), U = commun(), decor = decor3D(U, scene), perso = new PersoDessine(U), fx = new Effets(U, scene, false, true); scene.add(perso.mesh, perso.ombre);
  return { scene, camera, reglages: REGLAGES, maj(t) {
    const E = choregraphie(t), s = secousse(t); majCommun(U, E); decor.maj(E);
    let cx, cy, d, az, el, roulis; // cible, distance, azimut, hauteur de caméra
    if (E.plan === 0) { const k = doux(0, T.visage, t); cx = -16 + 7.5 * t + mix(-.1, .1, k); cy = mix(.95, 1.05, k); d = mix(6.4, 4.3, k); az = mix(.62, -.18, k); el = mix(.35, .9, k); roulis = mix(-.10, .04, k); }
    else if (E.plan === 1) { const k = sortie((t - T.visage) / .7); cx = E.x + .18; cy = E.y + mix(.52, .58, k); d = mix(1.8, 1.25, k); az = mix(.3, .06, k); el = cy - .1; roulis = mix(.12, .03, k); }
    else { const b = sortie((t - T.choc) / 1.35); cx = t < T.choc ? E.x + .85 : mix(.66, .42, b); cy = mix(1.05, 1.4, b); d = t < T.choc ? 6 : mix(4.8, 6.6, b); az = mix(-.32, .46, t < T.choc ? 0 : b); el = mix(.7, .42, b); roulis = mix(-.10, .09, b); }
    camera.position.set(cx + Math.sin(az) * d + s[0], el + s[1], Math.cos(az) * d); camera.up.set(Math.sin(roulis) * Math.cos(az), Math.cos(roulis), 0); camera.lookAt(cx + s[0], cy + s[1], 0); camera.updateMatrixWorld();
    perso.maj(E, E.plan === 1); perso.poser(E.x, E.y, 0, az * .8); fx.mesh.quaternion.copy(camera.quaternion); fx.mesh.position.set(1.15 - Math.sin(az) * .8, 1.15, -Math.cos(az) * .8); fx.maj(E, [.58, .5]);
  } };
}
