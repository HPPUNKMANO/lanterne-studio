// Le phare au fond de l'eau. parametres.nuit : bioluminescence au lieu du jour.
import * as THREE from 'three';
import { creerAmbiance, matiere, matiereLibre } from 'lanterne/matieres.js';
import { echelleUV } from 'lanterne/textures.js';
import { hasard, trajet, fusionner, doux, mix } from 'lanterne/outils.js';
import { creerPhare, BLEU } from './phare3d.js';

const SURFACE = 25;
// Relief du fond, le même pour le sol, les roches et les algues.
const fond = (x, z) => { const d = Math.hypot(x, z); return .55 * Math.sin(x * .21 + 1) * Math.cos(z * .17) + .35 * Math.sin(x * .47 + z * .39) + .12 * Math.sin(x * 1.1 - z * .9) - .5 * Math.exp(-d * d / 14) + Math.max(0, d - 16) * .09; };

export async function creer(ctx) {
  const nuit = !!ctx.parametres.nuit, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, ctx.L / ctx.H, .1, 160), h = hasard(nuit ? 77 : 41);
  const [caust, sable, roche, tapis, lame] = await Promise.all([ctx.texture('caustiques-mer'), ctx.texture('sable-ondule'), ctx.texture('roche-marine'), ctx.texture('tapis-algal'), ctx.texture('laminaire', {}, { taille: 512 })]);
  const amb = creerAmbiance(nuit
    ? { densite: .05, absorbe: [.06, .032, .026], bas: '#020912', haut: '#0a3c66', halo: '#0a3354', soleil: [.25, 1, .3], caustiques: caust.couleur, forceCaustiques: .05, rayons: .012 }
    : { densite: .034, absorbe: [.062, .026, .024], bas: '#02222f', haut: '#2590ab', halo: '#5fb39c', soleil: [.42, 1, .38], caustiques: caust.couleur, forceCaustiques: 1.15, rayons: .07 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 32), matiereLibre(amb, { side: THREE.BackSide, depthWrite: false,
    fragment: `vec3 d=normalize(vMonde-cameraPosition); vec3 c=lumiereMilieu(d); if(d.y>.02){ float k=(${SURFACE}.-cameraPosition.y)/d.y; vec2 p=cameraPosition.xz+d.xz*k;
      vec2 e=p*.035+vec2(uT*.012,uT*.02); float a=texture2D(uCaust,e).r+texture2D(uCaust,e*1.9-uT*.02).r*.6; c+=uHaut*(a*2.2+.25)*exp(-uDensite*k*1.1)*smoothstep(.02,.75,d.y); }
      gl_FragColor=vec4(c+uHaut*faisceaux(d,40.),1.);` }));
  dome.frustumCulled = false; scene.add(dome);
  { const s = new THREE.Scene(); s.add(dome.clone()); scene.environment = ctx.moteur.environnement(s); scene.environmentIntensity = nuit ? 1.8 : 1.35; }

  const jour = new THREE.DirectionalLight(nuit ? '#4f8fd0' : '#fff3d8', nuit ? 1.2 : 3.9), dirJour = amb.uSoleil.value.clone();
  jour.castShadow = true; jour.shadow.mapSize.set(2048, 2048); jour.shadow.bias = -.0006; jour.shadow.normalBias = .03;
  Object.assign(jour.shadow.camera, { left: -13, right: 13, top: 17, bottom: -13, near: 1, far: 70 }); scene.add(jour, jour.target); jour.target.position.set(0, 6, 0);

  const phare = await creerPhare(ctx, amb, nuit ? { interieur: '#37c8dc', force: 1.5, lentille: BLEU, forceLentille: .25 } : { interieur: '#ffb066', force: 1.7, lentille: '#cfe8e0', forceLentille: .12 });
  phare.groupe.rotation.set(.03, 0, -.105); phare.groupe.position.y = -.5; scene.add(phare.groupe); phare.groupe.updateMatrixWorld(true);
  const lanterne = new THREE.Vector3(0, 15.25, 0).applyMatrix4(phare.groupe.matrixWorld);

  // Sol : trois matières mélangées selon la pente et un masque (texture splatting), relief en géométrie.
  const sol = new THREE.PlaneGeometry(90, 90, 260, 260); sol.rotateX(-Math.PI / 2);
  { const p = sol.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, fond(p.getX(i), p.getZ(i))); sol.computeVertexNormals(); }
  const mSol = matiere(amb, sable, { uniforms: { r1: { value: roche.couleur }, r2: { value: roche.orm }, v1: { value: tapis.couleur }, v2: { value: tapis.orm } },
    entete: 'uniform sampler2D r1,r2,v1,v2;', surface: `{ vec2 q=vMonde.xz; float hs=texture2D(roughnessMap,vRoughnessMapUv).a; vec4 ro=texture2D(r2,q*.19), al=texture2D(v2,q*.27+.4);
      float g=texture2D(r2,q*.023+.3).a, g2=texture2D(v2,q*.031).a, d=length(q); float kr=smoothstep(.0,.16,ro.a-hs+(g-.36)*2.2+smoothstep(5.,2.2,d)*.5);
      vec3 cr=texture2D(r1,q*.19).rgb; float ka=smoothstep(.0,.2,al.a-.45+(g2-.42)*1.8+kr*.12);
      diffuseColor.rgb=mix(diffuseColor.rgb,cr*(.5+.9*ro.r),kr); diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(v1,q*.27+.4).rgb*(.4+.7*al.r),ka); roughnessFactor=mix(roughnessFactor,.88,max(kr,ka)); }` });
  echelleUV(sol, 26, 26); const mS = new THREE.Mesh(sol, mSol); mS.receiveShadow = true; scene.add(mS);

  // Roches déplacées, couvertes d'algues sur le dessus.
  const mRoche = matiere(amb, roche, { uniforms: { v1: { value: tapis.couleur }, v2: { value: tapis.orm } }, entete: 'uniform sampler2D v1,v2;',
    surface: '{ vec3 nM=inverseTransformDirection(normal,viewMatrix); float a=texture2D(v2,vMonde.xz*.5).a; float k=smoothstep(.45,.75,nM.y*.7+a*.6); diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(v1,vMonde.xz*.5).rgb,k); }' });
  for (let i = 0; i < 26; i++) {
    const a = h() * 6.28, d = 3.6 + h() * 11, s = .35 + 1.25 * h() ** 2.4, g = new THREE.SphereGeometry(1, 56, 40), p = g.attributes.position, k = h() * 50;
    for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j); let r = 1; for (let o = 1; o < 5; o++) { const f = 1.3 * 1.9 ** o; r += .42 / 1.9 ** o * (1 - 2 * Math.abs(Math.sin(x * f + k + Math.sin(y * f * .7 + k * 2)) * Math.cos(z * f * .9 + k + y * f * .5))); } p.setXYZ(j, x * r, y * r * .72, z * r); }
    g.computeVertexNormals(); echelleUV(g, 3, 1.5); const m = new THREE.Mesh(g, mRoche), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (z > 5 && Math.abs(x) < 2.4) continue;
    m.position.set(x, fond(x, z) + s * .15, z); m.scale.setScalar(s); m.rotation.y = h() * 6; m.castShadow = m.receiveShadow = true; scene.add(m);
  }

  // Laminaires : rubans découpés par leur transparence, courbés par la houle.
  const ruban = new THREE.PlaneGeometry(.55, 1, 3, 26); ruban.translate(0, .5, 0); echelleUV(ruban, 1, 2);
  { const p = ruban.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * Math.min(1, .35 + y * 3) * Math.sqrt(Math.max(.002, 1 - y ** 4))); } }
  const NA = 150, algues = new THREE.InstancedMesh(ruban, matiere(amb, lame, { side: THREE.DoubleSide, alphaTest: .5, normale: .6,
    deforme: `float ph=instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.3, y=position.y; float w=sin(uT*.8+ph+y*2.6); transformed.x+=(.55*w+.35*sin(ph*3.))*y*y; transformed.z+=(.5*sin(uT*.63+ph*1.3+y*3.4)+.25*sin(y*21.+ph+uT*.9)*.35)*y;`,
    surface: 'totalEmissiveRadiance+=diffuseColor.rgb*uHaut*.55*pow(max(dot(normalize(vMonde-cameraPosition),uSoleil),0.),1.);' }), NA), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < NA; i++) { const c = Math.floor(i / 10), ca = [2.55, .55, 3.9, 5.4, 2.1, .15, 4.6, 3.1, 5.9, 1.2, 2.75, .8, 3.4, 5.1, 1.75][c], cd = [6.2, 6.6, 6, 7, 9.5, 8.4, 9, 11, 9.5, 12, 8.4, 9.6, 8, 11, 13][c], x = Math.cos(ca) * cd + (h() - .5) * 1.7, z = Math.sin(ca) * cd + (h() - .5) * 1.7, l = 3 + 5 * h();
    M.compose(new THREE.Vector3(x, fond(x, z) - .1, z), Q.setFromAxisAngle(Y, h() * 6.28), new THREE.Vector3(.7 + h() * .5, l, 1)); algues.setMatrixAt(i, M); }
  algues.frustumCulled = false; algues.receiveShadow = true; scene.add(algues);

  // Banc de poissons autour de la tour.
  const NP = 85, corps = new THREE.SphereGeometry(1, 20, 12); { const p = corps.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = Math.pow(Math.max(0, 1 - x * x), .1) * (x < 0 ? 1 - .45 * x * x : 1); p.setXYZ(i, x * .5, p.getY(i) * .16 * k, p.getZ(i) * .065 * k); } corps.computeVertexNormals(); }
  const plat = pts => { const s = new THREE.Shape(pts.map(q => new THREE.Vector2(...q))); return new THREE.ShapeGeometry(s, 4); };
  const gp = fusionner([corps, plat([[-.4, 0], [-.68, .17], [-.6, 0], [-.68, -.17]]), plat([[.12, .13], [-.12, .235], [-.2, .11]]), plat([[.05, -.13], [-.1, -.21], [-.12, -.11]])]);
  const poissons = new THREE.InstancedMesh(gp, matiere(amb, null, { color: '#ffffff', roughness: .32, metalness: .35, side: THREE.DoubleSide, enteteSommet: 'varying vec3 vL;', entete: 'varying vec3 vL;',
    deforme: 'vL=position; { float ph=instanceMatrix[3].w+float(gl_InstanceID)*1.7; transformed.z+=sin(uT*11.+ph+position.x*5.)*.07*(.35-position.x)*(.35-position.x)*1.6; }',
    surface: `{ float dos=smoothstep(-.05,.11,vL.y); vec3 c=mix(vec3(.72,.78,.76),vec3(.05,.20,.27),dos); c=mix(c,vec3(.95,.56,.10),smoothstep(.022,.008,abs(vL.y-.03))*step(-.5,vL.x)); c=mix(c,vec3(.75,.5,.12),step(vL.x,-.42));
      float o=length(vL.xy-vec2(.36,.03)); c=mix(c,vec3(.9),step(o,.032)); c=mix(c,vec3(.01),step(o,.02)); diffuseColor.rgb=c; }` }), NP);
  poissons.castShadow = true; poissons.frustumCulled = false; scene.add(poissons);
  const ban = Array.from({ length: NP }, () => ({ a: (h() + h() - 1) * 1.15, r: 3.5 + 1.6 * h(), y: (h() - .5) * 2.6, s: .34 + .22 * h(), p: h() * 6.28 }));
  const place = (b, t) => { const a = b.a + t * (nuit ? .22 : .34) + 1.1 + .06 * Math.sin(t * 1.3 + b.p), r = b.r + .25 * Math.sin(t * .7 + b.p); return new THREE.Vector3(Math.sin(a) * r + .4, (nuit ? 9.2 : 6.4) + b.y + .7 * Math.sin(a * 1.3) + .12 * Math.sin(t * 1.7 + b.p), Math.cos(a) * r); };
  const uns = new THREE.Vector3(1, 0, 0);

  // Particules en suspension : neige marine le jour, plancton lumineux la nuit.
  const NN = nuit ? 2600 : 1100, pos = new Float32Array(NN * 3), al = new Float32Array(NN); for (let i = 0; i < NN; i++) { pos.set([(h() - .5) * 26, h() * 20, (h() - .5) * 26 + 3], i * 3); al[i] = h(); }
  const gn = new THREE.BufferGeometry(); gn.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gn.setAttribute('al', new THREE.BufferAttribute(al, 1));
  const neige = new THREE.Points(gn, new THREE.ShaderMaterial({ uniforms: { ...amb, H: { value: ctx.H }, nuit: { value: nuit ? 1 : 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float al; uniform float uT,H,nuit; varying float vA; varying vec3 vMonde; void main(){ vec3 p=position; p.x+=.5*sin(uT*.3+al*40.); p.y=mod(p.y-uT*(.12+.1*al)*(nuit>.5?-.5:1.),20.); p.z+=.4*sin(uT*.23+al*70.); vMonde=p;
      vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; float s=(nuit>.5?.022+.05*al*al*al:.018+.018*al)*H/-v.z; gl_PointSize=clamp(s,1.5,H*.012); vA=min(1.,s/1.5)*smoothstep(.6,2.2,-v.z); vA*=nuit>.5?pow(.5+.5*sin(uT*(1.+3.*al)+al*90.),3.)*1.7+.12:.3; }`,
    fragmentShader: `varying float vA; varying vec3 vMonde; uniform float nuit; ${(await import('lanterne/glsl.js')).MILIEU} void main(){ float r=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,0.,r); vec3 c=nuit>.5?vec3(.10,.75,1.)*k*k*2.2:uHaut*k*.8; gl_FragColor=vec4(attenue(c,vMonde)*vA,1.); }` }));
  neige.frustumCulled = false; scene.add(neige);

  let meduses, gardienne, lampes = [], faisceau;
  if (nuit) {
    const cloche = (() => { const pts = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * 1.75; pts.push(new THREE.Vector2(Math.sin(a) * (1 - .06 * i / 26), Math.cos(a) * .78)); } return new THREE.LatheGeometry(pts, 72); })();
    const bras = []; for (let i = 0; i < 18; i++) { const large = i < 4, g = new THREE.PlaneGeometry(large ? .34 : .035, 1, 2, 30), a = i / (large ? 4 : 14) * 6.28, r = large ? .2 : .86; g.translate(0, -.5, 0); g.rotateY(a); g.translate(Math.sin(a) * r, 0, Math.cos(a) * r); bras.push(g); }
    const pulse = 'float ph=float(gl_InstanceID)*2.39; float bat=pow(.5+.5*sin(uT*2.3+ph),1.6);';
    const jaune = { uniforms: {}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
    const couleurs = `varying float vId, vBat; vec3 teinte(){ float k=fract(vId*.381); return k<.5?vec3(.10,.72,1.):k<.78?vec3(.62,.25,1.):vec3(1.,.28,.55); }`;
    const mCl = matiereLibre(amb, { ...jaune, enteteSommet: 'varying float vId,vBat;', entete: couleurs,
      sommet: pulse + `vId=float(gl_InstanceID); vBat=bat; float b=1.-smoothstep(-.1,.75,position.y); transformed.xz*=1.-.24*bat*b; transformed.y+=.14*bat*(1.-b)-.05*b; float an=atan(position.x,position.z); transformed.y+=.035*b*sin(an*14.+uT*2.);`,
      fragment: `vec3 v=normalize(cameraPosition-vMonde); float f=pow(1.-abs(dot(v,vNorm)),1.6); float an=atan(vLocal.x,vLocal.z), r=length(vLocal.xz); float cn=pow(.5+.5*cos(an*16.),18.)*smoothstep(.15,.5,r); float bord=smoothstep(-.02,-.13,vLocal.y); float perles=pow(.5+.5*cos(an*48.),4.)*bord;
        float go=smoothstep(.36,.2,abs(length(vLocal.xz-.32*vec2(sin(floor(an/1.5708+.5)*1.5708),cos(floor(an/1.5708+.5)*1.5708)))-.0)); vec3 c=teinte()*(.05+.85*f+.4*cn+.35*go)*(.7+.6*vBat)+mix(teinte(),vec3(1.),.45)*perles*1.8; gl_FragColor=vec4(attenue(c,vMonde)*1.35,1.);` });
    const mBr = matiereLibre(amb, { ...jaune, enteteSommet: 'varying float vId,vBat;', entete: couleurs,
      sommet: pulse + `vId=float(gl_InstanceID); vBat=bat; float y=-position.y; transformed.xz*=(1.-.2*bat*(1.-y))*(1.-.35*y); transformed.y*=2.7+sin(ph); transformed.x+=y*(.32*sin(uT*1.1+ph+y*5.+position.z*2.)); transformed.z+=y*(.28*cos(uT*.9+ph+y*4.+position.x*3.));`,
      fragment: `float y=1.-vUv.y; float e=1.-pow(abs(vUv.x*2.-1.),2.); vec3 c=teinte()*(1.-y)*(1.-y)*e*(.35+.5*pow(.5+.5*sin(y*40.-uT*4.),6.)); gl_FragColor=vec4(attenue(c,vMonde),1.);` });
    //        x     y    z   taille  montée
    meduses = [[-1.75, 7.0, 4.6, .6, .5], [1.9, 5.0, 5.0, .5, .6], [-3.4, 4.4, 2.6, .75, .35], [3.5, 11.2, 2.4, .8, .3], [-1.6, 12.4, 2.8, .5, .35], [2.2, 14.8, 3.6, .36, .22], [-5.2, 9.8, -1.5, .9, .3], [5.6, 7, -2.5, .8, .35], [1.5, 2.2, 5.6, .34, .5], [-1.2, 11.2, 5.2, .3, .34], [-6.5, 14, -3, .7, .3], [0, 0, 0, .66, 0]];
    const iC = new THREE.InstancedMesh(cloche, mCl, meduses.length), iB = new THREE.InstancedMesh(fusionner(bras), mBr, meduses.length);
    iC.frustumCulled = iB.frustumCulled = false; iC.renderOrder = 5; iB.renderOrder = 4; scene.add(iB, iC);
    gardienne = { iC, iB };
    for (const [c, k] of [['#3cc8ff', 22], ['#a060ff', 20], ['#ff5c8c', 9]]) { const l = new THREE.PointLight(c, k, 12, 1.7); lampes.push(l); scene.add(l); }
    const cl = new THREE.PointLight(BLEU, 26, 16, 1.6); cl.position.copy(lanterne); scene.add(cl); lampes.push(cl);
    const cone = new THREE.ConeGeometry(2.7, 17, 64, 1, true); cone.translate(0, -8.5, 0); cone.rotateZ(Math.PI / 2);
    faisceau = new THREE.Group(); faisceau.position.copy(lanterne);
    for (const s of [0, Math.PI]) { const m = new THREE.Mesh(cone, matiereLibre(amb, { ...jaune, side: THREE.FrontSide, uniforms: { k: { value: 0 } }, entete: 'uniform float k;',
      fragment: `vec3 v=normalize(cameraPosition-vMonde); float x=abs(vLocal.x); float e=pow(abs(dot(v,vNorm)),2.2); vec3 c=vec3(.12,.62,.85)*e*exp(-x*.2)*smoothstep(.3,1.6,x)*(.8+.35*texture2D(uCaust,vMonde.xy*.09+uT*.02).r); gl_FragColor=vec4(attenue(c,vMonde)*k*1.5,1.);` })); m.rotation.y = s; faisceau.add(m); }
    faisceau.renderOrder = 6; scene.add(faisceau);
  }

  if (nuit) phare.optique.visible = false; // la méduse a pris la place de l'optique
  const chemin = nuit
    ? trajet([[0, [1.7, 3.6, 12.6], [.2, 6.4, 0], 50], [1.7, [-.9, 8.2, 10.6], [.4, 9.6, 0], 48], [3.4, [.1, 14.4, 8.4], [1.35, 15.5, 0], 43], [5, [1.0, 15.0, 6.8], [1.5, 15.45, 0], 39]], .05)
    : trajet([[0, [-4.6, 1.5, 12.8], [.2, 8.6, 0], 56], [1.9, [-2.4, 3.4, 9.6], [.3, 7.4, 0], 50], [3.3, [-1.5, 6.2, 6.5], [.3, 6.5, 0], 44], [4.8, [-.75, 6.75, 5.3], [.35, 6.35, 0], 40]], .05);
  const e = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector3();
  return {
    scene, camera,
    maj(t) {
      amb.uT.value = t + (nuit ? 40 : 10); chemin(camera, t); dome.position.copy(camera.position);
      ban.forEach((b, i) => { const p = place(b, t), d = place(b, t + .05).sub(p).normalize(); q.setFromUnitVectors(uns, d); if (Math.abs(d.x) > .999) q.identity(); M.compose(p, base(d, q), v.setScalar(b.s)); poissons.setMatrixAt(i, M); });
      poissons.instanceMatrix.needsUpdate = true;
      if (nuit) {
        const allume = doux(1.2, 3.2, t);
        meduses.forEach(([x, y, z, s, vm], i) => {
          const der = i === meduses.length - 1;
          if (der) { v.copy(lanterne); v.y += -.02 + .07 * Math.sin(t * 1.15); e.set(.08 * Math.sin(t), 0, -.1); }
          else { v.set(x + .3 * Math.sin(t * .5 + i), y + vm * t + .1 * Math.sin(t * 2.3 + i * 2.39 - .6), z + .2 * Math.cos(t * .4 + i)); e.set(.22 * Math.sin(t * .4 + i * 2), 0, .25 * Math.cos(t * .37 + i)); }
          if (i < 3) lampes[i].position.copy(v);
          M.compose(v, q.setFromEuler(new THREE.Euler(e.x, e.y, e.z)), new THREE.Vector3(s, der ? s * .95 : s, s)); gardienne.iC.setMatrixAt(i, M);
          if (der) M.compose(v, q, new THREE.Vector3(s, s * .4, s)); gardienne.iB.setMatrixAt(i, M);
        });
        gardienne.iC.instanceMatrix.needsUpdate = gardienne.iB.instanceMatrix.needsUpdate = true;
        lampes[3].intensity = mix(3, 30, allume); phare.uForce.value = mix(.1, .9, allume);
        faisceau.rotation.set(0, .5 + t * .42, -.05); faisceau.children.forEach(m => m.material.uniforms.k.value = allume);
      }
    },
    avantRendu(_, { angle, rayon }) {
      amb.uJit.value = rayon * rayon; const a = angle, r = rayon * .9; // soleil étendu : pénombres douces
      jour.position.copy(jour.target.position).addScaledVector(dirJour, 32).add(e.set(Math.cos(a) * r, 0, Math.sin(a) * r));
    },
    reglages: nuit ? { sousImages: 14, exposition: 1.45, halo: 1.3, seuil: .7, vignette: .7, ouverture: .03, saturation: 1.08, ombres: [.004, .006, .022] }
      : { sousImages: 14, exposition: 1.15, halo: .7, seuil: 1, vignette: .6, ouverture: .025, saturation: 1.08, contraste: .12, ombres: [0, .008, .018] },
  };
}
// Oriente un poisson le long de sa nage en gardant le dos vers le haut.
const X = new THREE.Vector3(), Y2 = new THREE.Vector3(), Z = new THREE.Vector3(), B = new THREE.Matrix4();
function base(d, q) { X.copy(d); Z.crossVectors(X, Y2.set(0, 1, 0)).normalize(); Y2.crossVectors(Z, X); return q.setFromRotationMatrix(B.makeBasis(X, Y2, Z)); }
