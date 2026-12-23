// Studio de portrait : lumière douce, fond de guirlandes floues, personnage de modes/3d/personnage.js.
import * as THREE from 'three';
import { creerAmbiance, matiere, matiereLibre } from 'lanterne/matieres.js';
import { trajet, hasard } from 'lanterne/outils.js';
import { creerPersonnage } from '../../../modes/3d/personnage.js';

export async function creer(ctx) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, ctx.L / ctx.H, .05, 60), vue = ctx.parametres.vue;
  const amb = creerAmbiance({ bas: '#20242c', haut: '#3a4a66', halo: '#ffb070', soleil: [-.5, .6, .6] });
  scene.environment = ctx.moteur.studio(); scene.environmentIntensity = .32;
  const donnees = await (await fetch('/videos/' + ctx.video.id + '/perso.json')).json();
  const lumiere = new THREE.Vector3(-.5, .42, .75).normalize();
  const perso = await creerPersonnage(amb, donnees, { lumiere });
  scene.add(perso.groupe);
  // fond : dégradé chaud et lumières lointaines qui deviennent des disques doux avec la profondeur de champ
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), matiereLibre(amb, { side: THREE.BackSide, depthWrite: false,
    fragment: 'vec3 d=normalize(vMonde); float k=exp(-pow((d.y+.02)*4.,2.)); gl_FragColor=vec4(mix(vec3(.006,.009,.018),vec3(.05,.022,.014),k),1.);' }));
  scene.add(ciel);
  const h = hasard(7), tons = ['#ffb04a', '#ffd9a0', '#ff5a3a', '#7ad6a0', '#ffc46a'].map(c => new THREE.Color(c).multiplyScalar(2.4)), boule = new THREE.SphereGeometry(1, 16, 10);
  for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(boule, new THREE.MeshBasicMaterial({ color: tons[Math.floor(h() * 5)] })); m.position.set((h() - .5) * 7, .2 + h() * 2.6, -3.5 - h() * 4); m.scale.setScalar(.016 + .022 * h()); scene.add(m); }
  const sol = new THREE.Mesh(new THREE.CircleGeometry(12, 64).rotateX(-Math.PI / 2), matiere(amb, null, { color: '#2c2124', roughness: .8, surface: 'float lame=floor(vMonde.x*7.), veine=noise_(vec2(vMonde.x*90.,vMonde.z*5.+lame*13.)); diffuseColor.rgb*=(.7+.55*veine)*(1.-.5*step(.97,fract(vMonde.x*7.))); roughnessFactor=.6+.3*veine;',
    entete: 'float noise_(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5), b=fract(sin(dot(i+vec2(1,0),vec2(12.9,78.2)))*43758.5), c=fract(sin(dot(i+vec2(0,1),vec2(12.9,78.2)))*43758.5), d=fract(sin(dot(i+vec2(1,1),vec2(12.9,78.2)))*43758.5); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }' })); sol.receiveShadow = true; scene.add(sol);
  const y = perso.oeilY;
  const cle = new THREE.DirectionalLight('#ffdfc2', 2.3); cle.castShadow = true; cle.shadow.mapSize.set(2048, 2048);
  const d = vue === 'visage' ? .4 : vue === 'buste' ? .75 : 1.5, vise = vue === 'pied' || !vue ? .9 : y - (vue === 'buste' ? .25 : .08);
  Object.assign(cle.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: .5, far: 12 }); cle.shadow.normalBias = .004; cle.shadow.bias = -.0001; cle.target.position.set(0, vise, 0);
  const contre = new THREE.DirectionalLight('#9cc0ff', 2.6); contre.position.set(2.4, 2.8, -2.2);
  const contre2 = new THREE.DirectionalLight('#ffb27a', 1.4); contre2.position.set(-2.6, 2, -1.8);
  const douce = new THREE.DirectionalLight('#ffd9c4', .75); douce.position.set(2.2, 1.4, 2.4);
  scene.add(cle, cle.target, contre, contre2, douce);
  const chemin = trajet(vue === 'visage' ? [[0, [-.24, y - .02, 1.27], [0, y - .066, .02], 25], [2, [.07, y - .01, 1.17], [0, y - .066, .02], 24.5]]
    : vue === 'buste' ? [[0, [.7, y - .12, 2.15], [0, y - .24, 0], 30], [2, [.4, y - .1, 2], [0, y - .22, 0], 30]]
    : [[0, [-1.1, 1.15, 4.9], [0, .9, 0], 30], [2.1, [-.55, 1.12, 4.6], [0, .91, 0], 30]], .008);
  return {
    scene, camera,
    maj(t) { amb.uT.value = t; chemin(camera, t); },
    avantRendu(_, { angle, rayon }) { // source large : pénombres douces
      cle.position.copy(lumiere).multiplyScalar(4).add(cle.target.position); cle.position.x += Math.cos(angle) * rayon * .55; cle.position.y += Math.sin(angle) * rayon * .55; },
    reglages: { sousImages: 14, exposition: 1.02, halo: .3, ouverture: vue === 'visage' ? .009 : .007, vignette: .42 },
  };
}
