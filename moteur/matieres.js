// Matières PBR branchées sur la fabrique de textures, le milieu traversé et les caustiques.
import * as THREE from 'three';
import { MILIEU, CAUSTIQUES } from './glsl.js';

const noir = () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };

// Uniformes communs à tout un plan 3D : une seule instance, partagée par toutes ses matières.
export function creerAmbiance(o = {}) {
  const C = c => new THREE.Color(c), V = v => new THREE.Vector3(...v);
  return {
    uT: { value: 0 }, uJit: { value: 0 }, uRayons: { value: o.rayons ?? 0 }, uDensite: { value: o.densite ?? 0 }, uAbsorbe: { value: V(o.absorbe ?? [0, 0, 0]) },
    uBas: { value: C(o.bas ?? '#000') }, uHaut: { value: C(o.haut ?? '#000') }, uHalo: { value: C(o.halo ?? '#000') },
    uSoleil: { value: V(o.soleil ?? [0, 1, 0]).normalize() }, uCaust: { value: o.caustiques ?? noir() }, uCaustForce: { value: o.forceCaustiques ?? 0 },
  };
}

const MONDE = `vec4 _m=vec4(transformed,1.);
#ifdef USE_INSTANCING
 _m=instanceMatrix*_m;
#endif
vMonde=(modelMatrix*_m).xyz;`;

// options.deforme : GLSL qui modifie "transformed". options.surface : GLSL après lecture des cartes
// (diffuseColor, roughnessFactor, metalnessFactor, normal modifiables). options.entete/uniforms : déclarations.
// options.physique : matière physique (vernis, velours, iridescence, réfraction) ; voir modes/3d/TECHNIQUES.md.
export function matiere(ambiance, jeu, options = {}) {
  const { deforme = '', surface = '', entete = '', enteteSommet = '', uniforms = {}, normale = 1, emission = 1, physique = false, ...reste } = options;
  const base = jeu ? { map: jeu.couleur, normalMap: jeu.normale, roughnessMap: jeu.orm, metalnessMap: jeu.orm, aoMap: jeu.orm, roughness: 1, metalness: 1 } : {};
  const m = new THREE[physique ? 'MeshPhysicalMaterial' : 'MeshStandardMaterial']({ ...base, ...reste });
  if (jeu) m.normalScale.setScalar(normale);
  if (jeu?.emission) { m.emissive.set('#fff'); m.emissiveMap = jeu.emission; m.emissiveIntensity = emission; }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, ambiance, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMonde; uniform float uT;\n' + enteteSommet)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + deforme)
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + MONDE);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMonde;\n' + MILIEU + CAUSTIQUES + entete)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + surface +
        `\n{ vec3 nM=inverseTransformDirection(normal,viewMatrix); totalEmissiveRadiance+=diffuseColor.rgb*caustiques(vMonde)*smoothstep(-.05,.6,dot(nM,uSoleil)); }`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=traverse(gl_FragColor.rgb,vMonde);');
  };
  m.customProgramCacheKey = () => deforme + surface + entete + enteteSommet;
  return m;
}

// Matière libre (lumière, vitres, ciel) qui connaît aussi le milieu. "fragment" doit remplir gl_FragColor.
export function matiereLibre(ambiance, { sommet = '', fragment, entete = '', enteteSommet = '', uniforms = {}, ...reste }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...ambiance, ...uniforms }, ...reste,
    vertexShader: `varying vec3 vMonde, vNorm, vLocal; varying vec2 vUv; uniform float uT; ${enteteSommet}
      void main(){ vUv=uv; vLocal=position; vec3 transformed=position; vec3 nn=normal; ${sommet}
      vec4 q=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        q=instanceMatrix*q; nn=mat3(instanceMatrix)*nn;
      #endif
      q=modelMatrix*q; vMonde=q.xyz; vNorm=normalize(mat3(modelMatrix)*nn); gl_Position=projectionMatrix*viewMatrix*q; }`,
    fragmentShader: `varying vec3 vMonde, vNorm, vLocal; varying vec2 vUv; ${MILIEU} ${CAUSTIQUES} ${entete} void main(){ ${fragment} }`,
  });
}
