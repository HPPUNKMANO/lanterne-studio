// Fabrique de textures : un générateur (module GLSL) -> cartes couleur, ORM+hauteur, normale, émission.
import * as THREE from 'three';
import { BRUIT } from './glsl.js';

const SOMMET = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const cam = new THREE.Camera();
const estCouleur = v => typeof v === 'string' && v[0] === '#';

export function passe(renderer, materiau, cible) {
  quad.material = materiau;
  const avant = renderer.getRenderTarget();
  renderer.setRenderTarget(cible);
  renderer.render(quad, cam);
  renderer.setRenderTarget(avant);
}

export class Atelier {
  constructor(renderer) { this.renderer = renderer; this.cache = new Map(); this.utilisees = new Map(); }

  async charger(id) {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error('Identifiant de texture invalide : ' + id);
    return (await import('/textures/' + id + '.js')).default;
  }

  // Donne { couleur, orm, normale, emission }. orm : R occlusion, G rugosité, B métal, A hauteur.
  // Une à la fois, dans l'ordre des demandes : le GPU reçoit toujours la même suite de travaux.
  texture(...a) { const r = (this.file ?? Promise.resolve()).then(() => this.preparer(...a)); this.file = r.catch(() => {}); return r; }
  async preparer(id, parametres = {}, { taille = 1024 } = {}) {
    const cle = id + JSON.stringify(parametres) + taille;
    if (this.cache.has(cle)) return this.cache.get(cle);
    const gen = await this.charger(id);
    for (const k in parametres) if (!(k in gen.parametres)) throw new Error(`Texture ${id} : paramètre inconnu "${k}"`);
    const p = { ...gen.parametres, ...parametres };
    if (!this.utilisees.has(id)) this.utilisees.set(id, p);
    const jeu = this.cuire(gen, p, taille);
    this.cache.set(cle, jeu);
    return jeu;
  }

  cuire(gen, p, taille) {
    const uniforms = { uGraine: { value: p.graine ?? 1 }, uPas: { value: 1 / taille }, uRelief: { value: p.relief ?? 1 } };
    let decl = '';
    for (const [k, v] of Object.entries(p)) {
      if (k === 'graine' || k === 'relief') continue;
      uniforms['p_' + k] = { value: estCouleur(v) ? new THREE.Color(v) : v };
      decl += `uniform ${estCouleur(v) ? 'vec3' : 'float'} p_${k};\n`;
    }
    const faire = (sortie, srgb) => {
      const cible = new THREE.WebGLRenderTarget(taille, taille, {
        colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, generateMipmaps: true, depthBuffer: false,
        minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
        anisotropy: 8,
      });
      const mat = new THREE.ShaderMaterial({
        uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: SOMMET,
        fragmentShader: `varying vec2 vUv; uniform float uPas, uRelief; ${BRUIT} ${decl}
        struct Matiere { vec3 couleur; float alpha, hauteur, rugosite, metal, ao; vec3 emission; };
        ${gen.glsl}
        Matiere lire(vec2 uv){ Matiere m; m.couleur=vec3(.5); m.alpha=1.; m.hauteur=.5; m.rugosite=.8; m.metal=0.; m.ao=1.; m.emission=vec3(0.); matiere(fract(uv),m); return m; }
        void main(){ ${sortie} }`,
      });
      passe(this.renderer, mat, cible);
      mat.dispose();
      return cible.texture;
    };
    return {
      id: gen.id,
      couleur: faire('Matiere m=lire(vUv); gl_FragColor=vec4(clamp(m.couleur,0.,1.),m.alpha);', true),
      orm: faire('Matiere m=lire(vUv); gl_FragColor=vec4(m.ao,m.rugosite,m.metal,m.hauteur);', false),
      normale: faire(`float e=uPas; float a=lire(vUv-vec2(e,0.)).hauteur,b=lire(vUv+vec2(e,0.)).hauteur,c=lire(vUv-vec2(0.,e)).hauteur,d=lire(vUv+vec2(0.,e)).hauteur;
        vec3 n=normalize(vec3((a-b)*uRelief*.03/e,(c-d)*uRelief*.03/e,1.)); gl_FragColor=vec4(n*.5+.5,1.);`, false),
      emission: gen.emission ? faire('gl_FragColor=vec4(lire(vUv).emission,1.);', true) : null,
    };
  }

  // Vignette de catalogue : échantillon à plat à gauche, sphère éclairée à droite.
  async vignette(id, moteur) {
    const t = await this.texture(id, this.utilisees.get(id) ?? {});
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#20242c');
    scene.environment = moteur.studio();
    const mat = new THREE.MeshStandardMaterial({ map: t.couleur, normalMap: t.normale, roughnessMap: t.orm, metalnessMap: t.orm, aoMap: t.orm,
      roughness: 1, metalness: 1, transparent: true, side: THREE.DoubleSide });
    if (t.emission) { mat.emissive.set('#fff'); mat.emissiveMap = t.emission; mat.emissiveIntensity = 2; }
    const plat = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), mat); plat.position.x = -1;
    const geo = new THREE.SphereGeometry(.9, 96, 64); echelleUV(geo, 3, 1.5);
    const boule = new THREE.Mesh(geo, mat); boule.position.x = 1;
    const l = new THREE.DirectionalLight('#fff4e0', 3); l.position.set(-2, 2.5, 2.5);
    scene.add(plat, boule, l);
    const c = new THREE.OrthographicCamera(-2, 2, 1, -1, .1, 10); c.position.z = 5;
    return moteur.capture(scene, c, 800, 400);
  }
}

export function echelleUV(geo, u, v) {
  const a = geo.attributes.uv;
  for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v);
  return geo;
}
