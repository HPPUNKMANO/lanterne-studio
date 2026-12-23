// Techniques de surface. Chaque fonction renvoie des options pour matiere(amb, jeu, options) ; melange(...) les additionne.
import * as THREE from 'three';
import { matiereLibre } from 'lanterne/matieres.js';

// Bruit 3D dans le monde, 0..1 : aucune répétition visible, aucun étirement. gHaut : hauteur lue dans la texture.
export const BRUIT3 = `
#ifndef T_BRUIT3
#define T_BRUIT3
float gHaut=.5;
float tH(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float tN(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(tH(i),tH(i+vec3(1,0,0)),f.x),mix(tH(i+vec3(0,1,0)),tH(i+vec3(1,1,0)),f.x),f.y),mix(mix(tH(i+vec3(0,0,1)),tH(i+vec3(1,0,1)),f.x),mix(tH(i+vec3(0,1,1)),tH(i+vec3(1,1,1)),f.x),f.y),f.z); }
float tF(vec3 p){ float s=0.,a=.533; for(int i=0;i<4;i++){ s+=a*tN(p); p=p*2.07+vec3(3.1,7.7,1.3); a*=.5; } return s; }
#endif
`;
const REPERE = `vec3 N=inverseTransformDirection(normal,viewMatrix), Ng=inverseTransformDirection(nonPerturbedNormal,viewMatrix), V=normalize(cameraPosition-vMonde);`;
const versVue = 'normalize((viewMatrix*vec4(N,0.)).xyz)';
const LIRE_HAUTEUR = `
#ifdef USE_ROUGHNESSMAP
 gHaut=texture2D(roughnessMap,vRoughnessMapUv).a;
#endif
`;
const C = c => new THREE.Color(c);

export function melange(...liste) {
  const r = { entete: '', enteteSommet: '', deforme: '', surface: '', uniforms: {} };
  for (const { entete = '', enteteSommet = '', deforme = '', surface = '', uniforms = {}, ...reste } of liste) {
    if (!r.entete.includes(entete)) r.entete += '\n' + entete;
    if (!r.enteteSommet.includes(enteteSommet)) r.enteteSommet += '\n' + enteteSommet;
    r.deforme += '\n' + deforme; r.surface += '\n' + surface; Object.assign(r.uniforms, uniforms); Object.assign(r, reste);
  }
  return r;
}

// PBR projeté selon les trois axes du monde : pour rochers, murs, terrains (pas d'UV étirés). À passer avec jeu = null.
export function triplan(jeu, { echelle = .5, teinte = '#ffffff', relief = 1 } = {}) {
  return { roughness: 1, metalness: 0,
    uniforms: { tTc: { value: jeu.couleur }, tTn: { value: jeu.normale }, tTo: { value: jeu.orm }, uTri: { value: new THREE.Vector2(echelle, relief) }, uTriC: { value: C(teinte) } },
    entete: BRUIT3 + 'uniform sampler2D tTc,tTn,tTo; uniform vec2 uTri; uniform vec3 uTriC;',
    surface: `{ ${REPERE} vec3 w=pow(abs(Ng),vec3(5.)); w/=w.x+w.y+w.z; vec3 q=vMonde*uTri.x; vec2 a=q.zy,b=q.xz,c=q.xy;
      diffuseColor.rgb*=uTriC*(texture2D(tTc,a).rgb*w.x+texture2D(tTc,b).rgb*w.y+texture2D(tTc,c).rgb*w.z);
      vec4 o=texture2D(tTo,a)*w.x+texture2D(tTo,b)*w.y+texture2D(tTo,c)*w.z; gHaut=o.a; roughnessFactor*=o.g; diffuseColor.rgb*=mix(.45,1.,o.r);
      vec2 nx=(texture2D(tTn,a).xy*2.-1.)*uTri.y, ny=(texture2D(tTn,b).xy*2.-1.)*uTri.y, nz=(texture2D(tTn,c).xy*2.-1.)*uTri.y;
      N=normalize(Ng+vec3(0.,nx.y,nx.x)*w.x+vec3(ny.x,0.,ny.y)*w.y+vec3(nz.x,nz.y,0.)*w.z); normal=${versVue}; }` };
}

// [PBR] Mousse : pousse sur ce qui regarde le ciel et dans les creux. quantite 0..1.
export function mousseDessus({ quantite = .5, couleur = '#4d6b1f', sombre = '#1c2b0c' } = {}) {
  return { uniforms: { uMousse: { value: quantite }, uMousseA: { value: C(couleur) }, uMousseB: { value: C(sombre) } },
    entete: BRUIT3 + 'uniform float uMousse; uniform vec3 uMousseA,uMousseB;',
    surface: LIRE_HAUTEUR + `{ ${REPERE} float b=tF(vMonde*1.9), g=tN(vMonde*55.)*.5+tN(vMonde*130.)*.5; float s=uMousse<=0.?0.:smoothstep(0.,.22,Ng.y*.45+(b-.5)*1.5+(.5-gHaut)*.5+uMousse-.62);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(uMousseB,uMousseA,g*.8+.35*b),s); roughnessFactor=mix(roughnessFactor,.95,s); N=normalize(mix(N,Ng+(vec3(tN(vMonde*60.),tN(vMonde*60.+9.),tN(vMonde*60.+21.))-.5)*.9,s)); normal=${versVue}; }` };
}

// [Snow accumulation shader] La neige se pose sur les faces tournées vers le ciel. uniforms.uNeige est animable (0 = rien, 1 = tout blanc).
export function neigeDessus({ quantite = .6, epaisseur = .03, eclats = 1 } = {}) {
  const uNeige = { value: quantite };
  return { uniforms: { uNeige, uNeigeE: { value: new THREE.Vector2(epaisseur, eclats) } },
    enteteSommet: 'uniform float uNeige; uniform vec2 uNeigeE;',
    deforme: `{ vec3 nw=normal;
      #ifdef USE_INSTANCING
       nw=mat3(instanceMatrix)*nw;
      #endif
      nw=normalize(mat3(modelMatrix)*nw); transformed+=normal*uNeigeE.x*smoothstep(.95-uNeige,1.25-uNeige,nw.y); }`,
    entete: BRUIT3 + 'uniform float uNeige; uniform vec2 uNeigeE;',
    surface: LIRE_HAUTEUR + `{ ${REPERE} float b=tF(vMonde*2.6)*.6+tF(vMonde*13.)*.4, seuil=mix(1.35,-.25,uNeige); float s=smoothstep(seuil-.09,seuil+.09,Ng.y*.72+N.y*.28+(b-.5)*.75+(gHaut-.5)*.2);
      vec3 grain=vec3(tN(vMonde*38.),tN(vMonde*38.+7.),tN(vMonde*38.+17.))-.5; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.86,.97)*(.88+.18*b),s); roughnessFactor=mix(roughnessFactor,.88,s); metalnessFactor*=1.-s;
      N=normalize(mix(N,normalize(Ng+grain*.35),s)); normal=${versVue};
      vec3 k=floor(vMonde*150.); float h=tH(k); totalEmissiveRadiance+=vec3(.8,.9,1.)*s*uNeigeE.y*step(.985,h)*pow(max(0.,sin(h*900.+dot(V,vec3(47.,31.,59.)))),24.)*smoothstep(9.,2.,length(cameraPosition-vMonde))*1.5; }` };
}

// [Cloth fuzz shading] Velours : bord duveteux et clair, plis sombres de face.
export function velours({ couleur = '#a3121c', lueur = '#ff8d86', duvet = 1 } = {}) {
  return { physique: true, color: couleur, roughness: .95, metalness: 0, sheen: 1, sheenColor: C(lueur), sheenRoughness: .38, uniforms: { uDuvet: { value: duvet }, uDuvetC: { value: C(lueur) } },
    entete: BRUIT3 + 'uniform float uDuvet; uniform vec3 uDuvetC;',
    surface: `{ ${REPERE} float f=pow(1.-abs(dot(Ng,V)),2.6), p=tN(vMonde*vec3(170.,90.,170.)), g=tF(vMonde*7.); diffuseColor.rgb*=.55+.55*g+.35*(p-.5); diffuseColor.rgb+=uDuvetC*f*(.25+.75*p)*.55*uDuvet;
      N=normalize(N+(vec3(tN(vMonde*120.),tN(vMonde*120.+5.),tN(vMonde*120.+11.))-.5)*.5); normal=${versVue}; }` };
}
// [Cable knit] À utiliser avec la texture « tricot-torsade ».
export const tricot = ({ lueur = '#ffe9d0' } = {}) => melange({ physique: true, sheen: .22, sheenColor: C(lueur), sheenRoughness: .6, normale: 1.2 }, { entete: BRUIT3, surface: `{ float p=tN(vMonde*210.); diffuseColor.rgb*=.82+.36*p; }` });

// [Subsurface scattering] La lumière entre, se colore et ressort : bonbon, cire, peau, feuille, neige. lumiere = couleur × force du soleil.
export function diffusion({ couleur = '#ff5a3c', force = 1, lumiere = '#ffe2c0' } = {}) {
  return { uniforms: { uSss: { value: C(couleur).multiplyScalar(force) }, uSssL: { value: C(lumiere) } }, entete: 'uniform vec3 uSss,uSssL;',
    surface: `{ ${REPERE} float nl=dot(Ng,uSoleil), enroule=max(0.,(nl+.6)/1.6)-max(0.,nl), derriere=pow(max(0.,dot(V,-normalize(uSoleil+Ng*.4))),3.), bord=pow(1.-abs(dot(Ng,V)),2.);
      totalEmissiveRadiance+=uSss*uSssL*(diffuseColor.rgb*.75+.25*uSss)*(enroule*1.1+derriere*2.2+bord*.35); }` };
}
export const sucre = o => melange({ physique: true, clearcoat: 1, clearcoatRoughness: .06 }, diffusion(o));

// [Clear coat] Vernis transparent par-dessus la matière. gel > 0 : la glace remplit les creux (pavés verglacés).
export function vernis({ gel = 0, rugosite = .05, force = 1 } = {}) {
  return { physique: true, clearcoat: force, clearcoatRoughness: rugosite, uniforms: { uGelC: { value: gel } }, entete: BRUIT3 + 'uniform float uGelC;',
    surface: LIRE_HAUTEUR + `{ ${REPERE} float g=uGelC<=0.?0.:smoothstep(.12,-.12,gHaut-uGelC-(tF(vMonde*1.4)-.5)*.5); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.45+vec3(.05,.085,.13),g*.8); roughnessFactor=mix(roughnessFactor,.07,g); N=normalize(mix(N,Ng,g*.93)); normal=${versVue}; }` };
}

// [Holographic foil] Réseau de diffraction : la couleur glisse avec l'angle. Belle avec la texture « papier-holo ».
export function holographique({ pas = 3.2, saturation = .85 } = {}) {
  return { physique: true, metalness: 1, roughness: .24, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 520], clearcoat: .6, clearcoatRoughness: .1,
    uniforms: { uHolo: { value: new THREE.Vector2(pas, saturation) } }, entete: BRUIT3 + 'uniform vec2 uHolo;',
    surface: LIRE_HAUTEUR + `{ ${REPERE} vec3 T=normalize(cross(Ng,vec3(.31,.93,.19))), B=cross(Ng,T); float a=gHaut*6.2832; vec3 G=T*cos(a)+B*sin(a); float u=dot(G,V+uSoleil)*uHolo.x+gHaut*2.; vec3 arc=.5+.5*cos(6.2832*(u+vec3(0.,.33,.67)));
      diffuseColor.rgb*=mix(vec3(.92),arc*1.25,uHolo.y); float e=pow(max(0.,dot(reflect(-V,normalize(N+G*.35)),uSoleil)),18.); totalEmissiveRadiance+=arc*(e*1.6+.05); }` };
}

// [Refraction] Verre et glace : on voit le décor déformé au travers.
export const refraction = ({ teinte = '#e6f5ff', indice = 1.31, epaisseur = .12, rugosite = .02 } = {}) => ({ physique: true, color: teinte, transmission: 1, ior: indice, thickness: epaisseur, roughness: rugosite, metalness: 0, attenuationColor: C('#9fd2f2'), attenuationDistance: .6, specularIntensity: 1, envMapIntensity: 2 });

// [Environment mapping] Photographie la scène réelle depuis « place » : à mettre dans envMap (boule, glace, eau). cacher : objets à exclure.
export function reflets(ctx, scene, place, cacher = []) {
  const vus = cacher.map(o => o.visible); cacher.forEach(o => o.visible = false); scene.updateMatrixWorld(true);
  const p = new THREE.PMREMGenerator(ctx.moteur.renderer), t = p.fromScene(scene, 0, .05, 600, { size: 512, position: new THREE.Vector3(...place) }).texture; p.dispose();
  cacher.forEach((o, i) => o.visible = vus[i]); return t;
}
export const miroir = (envMap, { teinte = '#e9edf5', rugosite = .03 } = {}) => ({ color: teinte, metalness: 1, roughness: rugosite, envMap, envMapIntensity: 1 });

// [MegaLights] Des centaines de vraies petites lampes : chaque pixel ne calcule que les plus proches (grille 3D). Sans ombres portées.
// lampes : [{ p:[x,y,z], couleur, force, portee, scintille }]. « uForce » s'anime (panne puis rallumage). Une seule grille par matière.
// Si une coupure nette apparaît dans la lumière : baisse « portee » ou monte « parCase » (trop de lampes par case).
export function millelumieres(lampes, { cellule = .5, parCase = 24 } = {}) {
  const n = lampes.length, L = new Float32Array(n * 8), c = new THREE.Color(), uForce = { value: 1 }, a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], portee = l => l.portee ?? 2.5, force = l => l.force ?? .25;
  lampes.forEach((l, i) => { const r = portee(l); for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], l.p[k] - r); b[k] = Math.max(b[k], l.p[k] + r); } c.set(l.couleur ?? '#ffb45e').multiplyScalar(force(l)); L.set([...l.p, r], i * 4); L.set([c.r, c.g, c.b, l.scintille ?? 0], (n + i) * 4); });
  const [nx, ny, nz] = a.map((v, k) => Math.max(1, Math.ceil((b[k] - v) / cellule))), G = new Float32Array(nx * parCase * ny * nz).fill(-1);
  if (nx * parCase > 8192 || ny * nz > 8192 || n > 8192) throw new Error('millelumieres : zone trop grande, augmente « cellule »');
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const o = [x, y, z].map((v, k) => a[k] + (v + .5) * cellule), P = [];
    lampes.forEach((l, k) => { const d = Math.max(0, Math.hypot(l.p[0] - o[0], l.p[1] - o[1], l.p[2] - o[2]) - cellule * .87); if (d < portee(l)) P.push([k, force(l) / (.05 + d * d)]); });
    P.sort((p, q) => q[1] - p[1]).slice(0, parCase).forEach(([k], m) => { G[((z * ny + y) * nx + x) * parCase + m] = k; });
  }
  const T = (d, l, h, f) => { const t = new THREE.DataTexture(d, l, h, f, THREE.FloatType); t.needsUpdate = true; return t; };
  const uniforms = { tMl: { value: T(L, n, 2, THREE.RGBAFormat) }, tMg: { value: T(G, nx * parCase, ny * nz, THREE.RedFormat) }, uMg: { value: new THREE.Vector4(...a, cellule) }, uMlF: uForce };
  const options = { uniforms, entete: 'uniform sampler2D tMl,tMg; uniform vec4 uMg; uniform float uMlF;',
    surface: `{ ${REPERE} ivec3 k=ivec3(floor((vMonde-uMg.xyz)/uMg.w)); vec3 dif=vec3(0.), spe=vec3(0.); float br=mix(90.,6.,roughnessFactor); if(uMlF>0.&&all(greaterThanEqual(k,ivec3(0)))&&all(lessThan(k,ivec3(${nx},${ny},${nz})))) for(int i=0;i<${parCase};i++){
      float id=texelFetch(tMg,ivec2(k.x*${parCase}+i,k.z*${ny}+k.y),0).r; if(id<0.) break; vec4 a=texelFetch(tMl,ivec2(int(id),0),0), b=texelFetch(tMl,ivec2(int(id),1),0); vec3 d=a.xyz-vMonde; float r2=dot(d,d); if(r2>a.w*a.w) continue;
      float w=1.-r2*r2/(a.w*a.w*a.w*a.w); vec3 l=d*inversesqrt(r2+1e-5), q=b.rgb*w*w/(r2+.03)*(1.-b.a*(.5+.5*sin(uT*5.+id*2.4))); dif+=q*max(0.,dot(N,l)); spe+=q*pow(max(0.,dot(N,normalize(l+V))),br)*(br+4.)*.04*step(0.,dot(Ng,l)); }
      totalEmissiveRadiance+=uMlF*(dif*diffuseColor.rgb*(1.-metalnessFactor)*.6+spe*mix(vec3(.35),diffuseColor.rgb,metalnessFactor)); }` };
  // Les ampoules visibles, qui scintillent en même temps que leur lumière.
  const ampoules = (amb, { taille = .035, eclat = 5 } = {}) => {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), matiereLibre(amb, { uniforms: { uMlF: uForce, uEc: { value: eclat } }, enteteSommet: 'varying float vI;', sommet: 'vI=float(gl_InstanceID);', entete: 'varying float vI; uniform float uMlF,uEc; uniform sampler2D tMl;',
      fragment: 'vec4 b=texelFetch(tMl,ivec2(int(vI+.5),1),0); vec3 c=b.rgb/max(.001,max(b.r,max(b.g,b.b))); float f=abs(dot(vNorm,normalize(cameraPosition-vMonde))); gl_FragColor=vec4(c*(.04+uMlF*uEc*(.35+.65*f)*(1.-b.a*(.5+.5*sin(uT*5.+floor(vI+.5)*2.4)))),1.);' }), n);
    m.material.uniforms.tMl = uniforms.tMl; const M = new THREE.Matrix4(); lampes.forEach((l, i) => m.setMatrixAt(i, M.makeScale(taille, taille, taille).setPosition(...l.p))); m.frustumCulled = false; return m;
  };
  return { options, ampoules, uForce };
}
// [Emissive lighting] Surface qui éclaire : fenêtre, lanterne, braise. vacille 0..1 (flamme). uniforms.uAllume : 0 éteint, 1 allumé.
export const lueur = (amb, { couleur = '#ffb052', force = 4, vacille = 0, allume = { value: 1 } } = {}) => matiereLibre(amb, { uniforms: { uLu: { value: C(couleur).multiplyScalar(force) }, uVa: { value: vacille }, uAllume: allume }, entete: BRUIT3 + 'uniform vec3 uLu; uniform float uVa,uAllume;',
  fragment: 'float c=smoothstep(.95,.1,length((vUv-.5)*vec2(1.5,1.3))); float v=1.-uVa*tN(vec3(uT*9.,vMonde.xz*3.)); gl_FragColor=vec4(uLu*(.35+.65*c)*v*uAllume+vec3(.01,.012,.02),1.);' });
