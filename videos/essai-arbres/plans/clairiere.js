import * as THREE from 'three';
import { creerAmbiance, matiere, matiereLibre } from 'lanterne/matieres.js';
import { trajet } from 'lanterne/outils.js';
import { feuillu, sapin, herbe, fleurs } from '../../../modes/3d/vegetation.js';

const sol = (x, z) => .35 * Math.sin(x * .21) * Math.cos(z * .17) + .9 * Math.max(0, (Math.hypot(x, z) - 13) / 10);
export async function creer(ctx) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, ctx.L / ctx.H, .1, 500), vue = ctx.parametres.vue;
  const amb = creerAmbiance({ densite: .0055, absorbe: [.02, .02, .02], bas: '#c9d7c4', haut: '#8fb6e0', halo: '#ffdf9e', soleil: [-.55, .5, .35] });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), matiereLibre(amb, { side: THREE.BackSide, depthWrite: false,
    fragment: 'vec3 d=normalize(vMonde-cameraPosition); float y=max(d.y,0.); vec3 c=mix(vec3(.62,.72,.68),vec3(.16,.34,.66),pow(y,.55)); vec2 q=d.xz/(d.y+.12)*1.6; float f=0., a=.55; for(int i=0;i<5;i++){ f+=a*(sin(q.x+sin(q.y*1.3))*sin(q.y*.9+sin(q.x*.7))*.5+.5); q=mat2(1.6,1.2,-1.2,1.6)*q; a*=.52; } float nu=smoothstep(.50,.78,f)*smoothstep(.02,.16,d.y); c=mix(c,vec3(1.,.95,.88),nu*.85); c+=vec3(1.,.72,.35)*pow(max(dot(d,uSoleil),0.),14.)*.7; gl_FragColor=vec4(c,1.);' })));
  const g = new THREE.PlaneGeometry(160, 160, 160, 160); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, sol(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const terre = new THREE.Mesh(g, matiere(amb, null, { color: '#40602a', roughness: 1, surface: '{ float n=sin(vMonde.x*3.1+sin(vMonde.z*2.3)*2.)*sin(vMonde.z*3.7+sin(vMonde.x*1.9)*2.); diffuseColor.rgb*=.85+.3*n; }' })); terre.receiveShadow = true; scene.add(terre);
  const pose = (o, x, z, ry = 0, k = 1) => { o.position.set(x, sol(x, z) - .05, z); o.rotation.y = ry; o.scale.setScalar(k); scene.add(o); return o; };
  pose(feuillu(amb, { graine: 11, hauteur: 6.2, feuilles: 15000 }), -2.6, -2.5);
  pose(feuillu(amb, { graine: 23, hauteur: 5, feuilles: 8000, couleurs: ['#c9861f', '#d9a62a', '#a85a1c', '#8a9a30'] }), 4.6, -7, 1);
  pose(feuillu(amb, { graine: 37, hauteur: 5.5, feuilles: 6000 }), -9, -11, 2);
  pose(sapin(amb, { graine: 41, hauteur: 7 }), 2.6, -13);
  const s2 = sapin(amb, { graine: 43, hauteur: 5.4 }); pose(s2, 7.5, -10); pose(sapin(amb, { graine: 47, hauteur: 6, neige: .5 }), 10, -3, .5);
  for (let i = 0; i < 12; i++) { const a = -2.9 + i * .27, d = 22 + (i % 3) * 4; pose(sapin(amb, { graine: 60 + i % 3, hauteur: 6 + (i % 4) }), Math.sin(a + Math.PI) * d * 1.3, Math.cos(a + Math.PI) * d, i); }
  scene.add(herbe(amb, { sol, rayon: 14, brins: 30000 }), fleurs(amb, { sol, rayon: 8, nombre: 380 }));
  const soleil = new THREE.DirectionalLight('#ffdca0', 4.6); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); Object.assign(soleil.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 }); soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .04;
  scene.add(soleil, new THREE.HemisphereLight('#bcd4ff', '#5a6a35', 1.15));
  const chemin = trajet(vue === 'pres' ? [[0, [-.4, 2.6, 2.4], [-2.4, 3.3, -2.5], 40], [1.9, [-1.3, 2.9, 1.6], [-2.5, 3.5, -2.5], 38]]
    : vue === 'sapins' ? [[0, [5.5, .55, 1.5], [6.4, 1.8, -8], 46], [2, [4.6, 1.5, .2], [6.6, 2.4, -8], 44]]
    : [[0, [.8, 1.7, 11], [-.6, 2.6, -3], 44], [2.1, [-.3, 1.9, 9.2], [-1.2, 2.8, -3], 43]]);
  return {
    scene, camera,
    maj(t) { amb.uT.value = t + (vue === 'pres' ? 2.1 : vue === 'sapins' ? 4 : 0); chemin(camera, t); },
    avantRendu(_, { angle, rayon }) { soleil.position.set(-14 + Math.cos(angle) * rayon * .9, 13, 9 + Math.sin(angle) * rayon * .9); },
    reglages: { sousImages: 8, exposition: vue === 'pres' ? 1.45 : 1.05, halo: .35, ouverture: vue === 'pres' ? .018 : .02, vignette: .35, saturation: 1.08 },
  };
}
