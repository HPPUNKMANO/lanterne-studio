// Chaumière près d'une cascade, au crépuscule : les 10 mots-clés de la première vidéo.
import * as THREE from 'three';
import { creerAmbiance, matiere, matiereLibre } from 'lanterne/matieres.js';
import { trajet } from 'lanterne/outils.js';
import { bruit3, lisse } from '../../../modes/3d/source3d/sdf.js';
import * as T from '../../../modes/3d/techniques.js';

const lit = z => 1.5 + 1.0 * Math.sin(z * .3 + 2.6);
const sol = (x, z) => {
  const d = Math.abs(x - lit(z)), falaise = 1 - lisse(-10.2, -8.7, z + .8 * bruit3(x * .7, 2, 3)), coteau = lisse(6, 16, Math.abs(x)) * 2.4;
  let h = .35 + .16 * bruit3(x * .5, 0, z * .5) + .05 * bruit3(x * 1.9, 4, z * 1.9) + coteau * (1 + .3 * bruit3(x * .2, 7, z * .2)) + falaise * (4 + .8 * bruit3(x * .45, 9, z * .45));
  return h - (1 - lisse(1.0, 2.1, d + .25 * bruit3(x, 5, z))) * .95;
};
let commun;
async function batir(ctx) {
  const scene = new THREE.Scene(), amb = creerAmbiance({ densite: .007, absorbe: [.012, .010, .008], bas: '#7d6f7c', haut: '#5b7ba6', halo: '#ffb877', soleil: [-.62, .36, -.42] });
  const [roche, bois, mousse] = await Promise.all(['roche-marine', 'lambris-delave', 'mousse-coussin'].map(i => ctx.texture(i, i === 'lambris-delave' ? { bois: '#8a6f52', peinture: '#7b6148' } : {})));
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), matiereLibre(amb, { side: THREE.BackSide, depthWrite: false, entete: T.BRUIT3,
    fragment: 'vec3 d=normalize(vMonde-cameraPosition); float y=max(d.y,0.), s=max(dot(d,uSoleil),0.); vec3 c=mix(vec3(.95,.52,.30),vec3(.12,.20,.42),pow(y,.45)); c=mix(c,vec3(.40,.34,.46),.35*(1.-s)); vec2 q=d.xz/(d.y+.15)*1.3; float n=tF(vec3(q*1.4+uT*.01,1.)); c=mix(c,mix(vec3(.45,.33,.42),vec3(1.35,.72,.42),pow(s,2.)),smoothstep(.48,.72,n)*smoothstep(.0,.2,d.y)*.8); c+=vec3(1.4,.75,.35)*pow(s,24.); gl_FragColor=vec4(c,1.);' })));
  scene.environment = T.reflets(ctx, scene, [0, 2, 0]); scene.environmentIntensity = .75;
  // bruit de déplacement : sol, falaise, rochers
  const terre = new THREE.Mesh(T.geoTerrain(sol, { taille: 60, mailles: 260, centre: [0, -3] }), matiere(amb, null, T.melange(T.triplan(roche, { echelle: .38, teinte: '#cbbfa8', relief: 1.2 }), { uniforms: { tMo: { value: mousse.couleur } }, entete: 'uniform sampler2D tMo;', surface: '{ vec3 N=inverseTransformDirection(nonPerturbedNormal,viewMatrix); float s=smoothstep(.72,.88,N.y+.2*(tF(vMonde*1.7)-.5))*smoothstep(-.12,.12,vMonde.y); diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(tMo,vMonde.xz*.5).rgb*.8,s); roughnessFactor=mix(roughnessFactor,.95,s); if(vMonde.y<.05) { diffuseColor.rgb*=.5; roughnessFactor*=.4; } }' }))); terre.receiveShadow = terre.castShadow = true; scene.add(terre);
  const R = [[.1, 7.2, .5], [3.3, 6, .75], [-.6, 3.6, .55], [2.2, 3.1, .33], [3.9, 1.2, .8], [.25, -.4, .42], [3.7, -3.2, .65], [.0, -5.2, .7], [3.4, -7.1, .9], [-.7, -8, 1.0], [1.9, -6.6, .4], [4.9, -8.6, 1.3], [-2.4, -9.2, 1.3], [1.55, .9, .26]];
  R.forEach(([x, z, r], i) => { const m = T.rocher(amb, roche, { graine: i + 1, rayon: r, mousse: .5, echelle: .7, teinte: '#d3c9b4' }); m.position.set(x, sol(x, z) + r * .22, z); m.rotation.y = i * 1.7; scene.add(m); });
  // modélisation procédurale
  const maison = T.chaumiere(amb, { pierre: roche, bois }, { mousse: .42, eclat: 2.4 }); maison.position.set(-3.5, .3, -4.3); maison.rotation.y = .5; scene.add(maison); maison.updateMatrixWorld(true);
  for (let i = 0; i < 9; i++) { const u = i / 8, x = -2.9 + u * 2.4, z = -2.2 + u * 5.2 + Math.sin(u * 5) * .3, m = T.rocher(amb, roche, { graine: 40 + i, rayon: .33, aplati: .22, force: .25, mousse: .35, echelle: 1, detail: 40 }); m.position.set(x, sol(x, z) + .02, z); m.rotation.y = i; scene.add(m); }
  // feuillage instancié
  const pose = (o, x, z) => { o.position.set(x, sol(x, z) - .08, z); scene.add(o); };
  pose(T.feuillu(amb, { graine: 11, hauteur: 6.5, feuilles: 13000, couleurs: ['#c9861f', '#d9a62a', '#a85a1c', '#8a9a30'] }), 6.4, -4.6); pose(T.feuillu(amb, { graine: 23, hauteur: 6, feuilles: 9000 }), -7.6, -2.4); pose(T.feuillu(amb, { graine: 31, hauteur: 5, feuilles: 7000 }), -6.8, 3.2);
  [[-5, -10.8, 6], [-8.5, -10.5, 7.5], [5.4, -11, 6.5], [8.4, -9.2, 7], [-1.6, -11.6, 5], [10, -4, 6]].forEach(([x, z, h], i) => pose(T.sapin(amb, { graine: 41 + i, hauteur: h }), x, z));
  const berge = (x, z) => Math.abs(x - lit(z)) < 1.55 || Math.hypot(x + 3.5, z + 4.3) < 2.9 || sol(x, z) > 1.6 ? -3 : sol(x, z);
  scene.add(T.herbe(amb, { sol: berge, rayon: 12, brins: 42000, hauteur: .24, couleurs: ['#5b7a2c', '#7d9a33', '#a3a045', '#40602a'] }), T.fleurs(amb, { sol: berge, rayon: 9, nombre: 420 }));
  // eau
  const chute = [lit(-8.6) + .05, -8.05]; const pts = []; for (let z = -8.6; z <= 13; z += 1.2) pts.push([lit(z), .02, z]);
  const riv = T.eau(amb, T.geoRuban(pts, { largeur: 4 }), { vitesse: 1.1, ecume: [[chute[0], chute[1] + .5, 1.7], ...R.filter(r => Math.abs(r[0] - lit(r[1])) < 1.4).slice(0, 6).map(([x, z, r]) => [x, z, r * 1.1])], rives: .7 }); scene.add(riv);
  const casc = T.cascade(amb, { largeur: 1.9, hauteur: 4.15, avance: 1.1 }); casc.position.set(chute[0], .02, -9.15); scene.add(casc);
  // lumière : ombres, rayons, lampes
  const soleil = T.soleilDoux(scene, amb, { couleur: '#ffb068', force: 5, portee: 15, penombre: .35, cible: [0, 1, -2] }); scene.add(new THREE.HemisphereLight('#8ba6d8', '#5a4c38', 1.5));
  const rayons = T.rayons(amb, { force: .42, couleur: '#ffb673', loin: 24, plafond: 8.5, brume: .8 }); scene.add(rayons.objet);
  for (const f of maison.userData.fenetres.slice(0, 3)) { const l = new THREE.PointLight('#ff9a3c', 2.6, 5, 2); l.position.copy(maison.localToWorld(f.clone())); scene.add(l); }
  // particules
  scene.add(T.particules(amb, 'fumee', { p: maison.localToWorld(maison.userData.cheminee.clone()).toArray(), couleur: '#a8a3ab' }), T.particules(amb, 'embruns', { p: [chute[0], .1, chute[1]], zone: 2.2 }), T.particules(amb, 'lucioles', { min: [-5, .4, -4], max: [5, 2.4, 7], nombre: 170 }));
  return { scene, amb, soleil, rayons };
}
export async function creer(ctx) {
  const { scene, amb, soleil, rayons } = await (commun ??= batir(ctx)), vue = ctx.parametres.vue, camera = new THREE.PerspectiveCamera(42, ctx.L / ctx.H, .1, 600);
  const chemin = trajet({ large: [[0, [1.6, 2.5, 11.5], [-.4, 2.3, -4], 46], [3, [1.0, 2.1, 9.4], [-.5, 2.4, -4], 45]], maison: [[0, [1.0, 1.7, 1.6], [-3.1, 1.9, -4.2], 46], [2, [.3, 2.0, 1.1], [-3.2, 2.1, -4.3], 44]], eau: [[0, [2.6, .75, -.6], [1.4, 1.5, -9], 46], [2, [2.3, .95, -1.6], [1.5, 1.8, -9], 44]] }[vue]), t0 = { large: 2, maison: 5, eau: 7 }[vue];
  return { scene, camera, maj(t) { amb.uT.value = t + t0; chemin(camera, t); rayons.suivre(camera); }, avantRendu(_, d) { soleil.bouge(d); },
    reglages: { ...T.ETALONNAGES.crepuscule, sousImages: 8, exposition: 1.0, ouverture: .012 } };
}
