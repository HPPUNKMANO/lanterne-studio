// Plan 3D de départ : un galet sur du sable, soleil bas. À remplacer.
import * as THREE from 'three';
import { creerAmbiance, matiere } from 'lanterne/matieres.js';
import { echelleUV } from 'lanterne/textures.js';
import { trajet } from 'lanterne/outils.js';

export async function creer(ctx) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, ctx.L / ctx.H, .1, 100);
  const [sable, roche] = await Promise.all([ctx.texture('sable-ondule'), ctx.texture('roche-marine')]);
  const amb = creerAmbiance({ densite: .05, absorbe: [.05, .05, .05], bas: '#8a5f52', haut: '#5f7fa8', halo: '#ffb070', soleil: [-.6, .5, -.4] });
  scene.background = new THREE.Color('#77707f'); scene.environment = ctx.moteur.studio(); scene.environmentIntensity = .7;
  const sol = new THREE.Mesh(echelleUV(new THREE.PlaneGeometry(60, 60), 14, 14), matiere(amb, sable)); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true;
  const galet = new THREE.Mesh(echelleUV(new THREE.SphereGeometry(1, 96, 64), 3, 1.5), matiere(amb, roche)); galet.scale.y = .72; galet.position.y = .48; galet.castShadow = galet.receiveShadow = true;
  const l = new THREE.DirectionalLight('#ffd9ac', 4); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.normalBias = .03;
  scene.add(sol, galet, l);
  const chemin = trajet([[0, [-2.2, 1.5, 6.5], [0, 1, 0], 42], [4.6, [1.4, 1.1, 4.8], [0, .8, 0], 40]]);
  return {
    scene, camera,
    maj(t) { amb.uT.value = t; chemin(camera, t); galet.rotation.y = t * .15; },   // jamais Math.random ni Date ici
    avantRendu(_, { angle, rayon }) { l.position.set(-6 + Math.cos(angle) * rayon * .5, 5, -2.5 + Math.sin(angle) * rayon * .5); }, // pénombre douce
    reglages: { sousImages: 8, exposition: 1, halo: .6, ouverture: .03 },
  };
}
