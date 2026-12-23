// Le phare en volume, partagé par la surface et le fond. Base à y=0, lanterne vers y=15.
import * as THREE from 'three';
import { matiere, matiereLibre } from 'lanterne/matieres.js';
import { echelleUV } from 'lanterne/textures.js';
import { hasard } from 'lanterne/outils.js';

export const rayon = y => 2.35 - .078 * y + .5 * Math.exp(-y * .9);
export const BLEU = '#54e6ff';

export async function creerPhare(ctx, amb, { interieur = '#ffb45e', force = 1, lentille = '#ffd9a0', forceLentille = 6 } = {}) {
  const [rouge, blanc, metal, coulure, lambris, roche] = await Promise.all([
    ctx.texture('peinture-ecaillee', { teinte: '#b2392c', usure: .36 }, { taille: 2048 }),
    ctx.texture('peinture-ecaillee', { teinte: '#d9d3c0', usure: .43, graine: 6 }, { taille: 2048 }),
    ctx.texture('metal-corrode'), ctx.texture('coulures-rouille'), ctx.texture('lambris-delave'), ctx.texture('roche-marine')]);
  const groupe = new THREE.Group(), pose = (geo, mat, y = 0, ombre = true) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = ombre; groupe.add(m); return m; };
  const mR = matiere(amb, rouge, { envMapIntensity: .8, normale: .75 }), mB = matiere(amb, blanc, { envMapIntensity: .8, normale: .75 }), mM = matiere(amb, metal), mP = matiere(amb, roche, { color: '#b9ad98' });
  const anneau = (y0, y1, mat) => {
    const pts = []; for (let i = 0; i <= 12; i++) { const y = y0 + (y1 - y0) * i / 12; pts.push(new THREE.Vector2(rayon(y), y)); }
    const g = new THREE.LatheGeometry(pts, 128), uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, p.getY(i) / 2.9);
    return pose(g, mat);
  };
  anneau(-1, 1.6, mP); anneau(1.6, 4.6, mR); anneau(4.6, 7.6, mB); anneau(7.6, 10.6, mR); anneau(10.6, 13.4, mB);
  // Profil tourné ; "v" suit la longueur réelle du profil pour ne pas étirer la texture.
  const tour = (pts, mat, u = 6) => {
    const g = new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), 96), uv = g.attributes.uv, n = pts.length, s = [0];
    for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, s[i % n] / 1.4);
    return pose(g, mat);
  };
  tour([[1.32, 13.05], [1.45, 13.3], [1.95, 13.62], [2.12, 13.66], [2.12, 13.86], [2.05, 13.9]], mM);           // encorbellement
  for (const [r0, r1, y, s] of [[.9, 2.08, 13.9, -1], [1.0, 2.0, 13.63, 1]]) { const g = new THREE.RingGeometry(r0, r1, 96, 6), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 1.6, p.getY(i) / 1.6); g.rotateX(s * Math.PI / 2); pose(g, mM, y); }
  tour([[2.5, 1.5], [2.56, 1.56], [2.56, 1.7], [2.3, 1.78]], mM);                                                          // cordon du bas
  for (const h of [14.3, 14.75]) { const g = new THREE.TorusGeometry(2.02, .026, 8, 96); g.rotateX(Math.PI / 2); pose(echelleUV(g, 12, 1), mM, h); }
  const poteaux = new THREE.InstancedMesh(new THREE.CylinderGeometry(.022, .026, .9, 8), mM, 26), M = new THREE.Matrix4();
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; poteaux.setMatrixAt(i, M.makeTranslation(Math.cos(a) * 2.02, 14.32, Math.sin(a) * 2.02)); }
  poteaux.castShadow = true; poteaux.frustumCulled = false; groupe.add(poteaux);
  tour([[1.12, 13.9], [1.12, 14.35], [1.17, 14.38], [1.17, 14.45], [1.02, 14.46]], mM);                                     // muret
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, m = pose(new THREE.BoxGeometry(.06, 1.75, .07), mM, 15.3); m.position.x = Math.cos(a) * 1.05; m.position.z = Math.sin(a) * 1.05; m.rotation.y = -a; }
  { const g = new THREE.TorusGeometry(1.05, .03, 8, 60); g.rotateX(Math.PI / 2); pose(g, mM, 15.35); }
  { // coupole galbée, nervures, boule d'aération et paratonnerre
    const pts = [[1.02, 16.1], [1.3, 16.11], [1.35, 16.15], [1.35, 16.2], [1.28, 16.23]];
    for (let i = 1; i <= 16; i++) { const a = i / 16 * 1.45; pts.push([1.24 * Math.cos(a) + .02, 16.25 + .98 * Math.sin(a)]); }
    pts.push([.13, 17.28], [.13, 17.36]); for (let i = 1; i < 12; i++) { const a = i / 12 * Math.PI; pts.push([.11 + .15 * Math.sin(a), 17.53 - .17 * Math.cos(a)]); }
    pts.push([.05, 17.78], [.022, 17.82], [.014, 18.6], [0, 18.62]); tour(pts, mM, 5);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, c = []; for (let i = 0; i <= 14; i++) { const b = i / 14 * 1.42, r = 1.255 * Math.cos(b) + .02; c.push(new THREE.Vector3(Math.cos(a) * r, 16.25 + .995 * Math.sin(b), Math.sin(a) * r)); } pose(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 20, .02, 6), mM); }
  }

  // Vitrage : reflets de bord et voile de sel.
  const verre = pose(new THREE.CylinderGeometry(1.03, 1.03, 1.65, 64, 1, true), matiereLibre(amb, { transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { sel: { value: blanc.orm } }, entete: 'uniform sampler2D sel;',
    fragment: `vec3 v=normalize(cameraPosition-vMonde); float f=pow(1.-abs(dot(v,vNorm)),3.); float s=texture2D(sel,vUv*vec2(3.,.8)).a; vec3 c=lumiereMilieu(reflect(-v,vNorm))*1.3;
      gl_FragColor=vec4(traverse(c+.02,vMonde),.05+.5*f+.16*smoothstep(.5,.75,s));` }), 15.3, false);
  verre.renderOrder = 3;

  // Optique : anneaux de verre autour d'un cœur lumineux.
  const uForce = { value: forceLentille }, uTeinte = { value: new THREE.Color(lentille) };
  const optique = pose(new THREE.SphereGeometry(.44, 64, 48), matiereLibre(amb, { uniforms: { uForce, uTeinte }, entete: 'uniform float uForce; uniform vec3 uTeinte;',
    fragment: `vec3 v=normalize(cameraPosition-vMonde); float y=vLocal.y/.44, an=atan(vLocal.x,vLocal.z); float a=pow(.5+.5*sin(y*34.*(1.+.35*y*y)),1.6); float k=dot(v,vNorm); float mont=smoothstep(.985,.995,cos(fract(an*8./6.28318)*6.28318)); float coeur=exp(-dot(cross(v,vLocal/.44),cross(v,vLocal/.44))*9.); vec3 c=uTeinte*uForce*(.03+.17*k*k*a+.9*coeur*(.35+.65*a))*(1.-.85*mont)+lumiereMilieu(reflect(-v,vNorm))*(1.-k)*.7;
      gl_FragColor=vec4(traverse(c,vMonde),1.);` }), 15.2, false);
  optique.scale.y = 1.25;

  // Fenêtres : une seule surface plane, la pièce derrière est calculée par lancer de rayon (interior mapping).
  const uInt = { value: new THREE.Color(interieur).multiplyScalar(force) };
  const fenetres = [[3.2, .2], [6.1, -.42], [6.1, 1.2], [9.1, .16], [11.9, -.3], [11.9, 1.0]], cadre = matiere(amb, roche, { color: '#d6cbb4' });
  fenetres.forEach(([y, a], i) => {
    const g = new THREE.Group(), r = rayon(y) + .012, l = .78, h = 1.18; g.position.set(Math.sin(a) * (r + .015), y, Math.cos(a) * (r + .015)); g.rotation.set(-.078, a, 0, 'YXZ');
    const barre = (w, hh, x, yy, d = .26) => { const m = new THREE.Mesh(echelleUV(new THREE.BoxGeometry(w, hh, d), .4, .4), cadre); m.position.set(x, yy, 0); m.castShadow = m.receiveShadow = true; g.add(m); };
    barre(.13, h + .1, -l / 2 - .05, 0); barre(.13, h + .1, l / 2 + .05, 0); barre(l + .36, .13, 0, -h / 2 - .06, .42); barre(l + .3, .16, 0, h / 2 + .08, .34);
    for (const [w, hh, x, yy] of [[.045, h, 0, 0], [l, .045, 0, .16], [l, .045, 0, -.24]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, .05), mM); m.position.set(x, yy, .07); m.castShadow = true; g.add(m); }
    const vitre = new THREE.Mesh(new THREE.PlaneGeometry(l, h), matiereLibre(amb, { uniforms: { bois: { value: lambris.couleur }, uInt, num: { value: i } }, entete: 'uniform sampler2D bois; uniform vec3 uInt; uniform float num; varying vec3 vCam;', enteteSommet: 'varying vec3 vCam;',
      sommet: 'vCam=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;',
      fragment: `vec3 D=vec3(1.15,.95,2.1); vec3 o=vLocal, d=normalize(vLocal-vCam);
        vec3 t3=(vec3(sign(d.x)*D.x,sign(d.y)*D.y,-D.z)-o)/d; float t=min(t3.x,min(t3.y,t3.z)); vec3 p=o+d*t; vec3 c; vec3 n;
        if(t==t3.z){ c=texture2D(bois,p.xy*.45+num*.3).rgb; n=vec3(0.,0.,1.); vec2 q=p.xy-vec2(.35,.1); float cad=max(abs(q.x)/.3,abs(q.y)/.38); c=mix(c,vec3(.10,.07,.04),step(cad,1.)); c=mix(c,vec3(.45,.42,.3)*(.7+.5*texture2D(bois,q*2.).r),step(cad,.82)); }
        else if(t==t3.x){ c=texture2D(bois,p.zy*.45+.2+num*.17).rgb; n=vec3(-sign(d.x),0.,0.); }
        else { c=texture2D(bois,p.xz*.5).rgb*(d.y<0.?.55:.4); n=vec3(0.,-sign(d.y),0.); }
        vec3 L=vec3(-.35,.5,-1.15); vec3 l=L-p; c*=uInt*(.12+1.5*max(dot(n,normalize(l)),0.)/(.35+dot(l,l)));
        // silhouette d'un poisson qui passe au milieu de la pièce
        float tm=(-.8-o.z)/d.z; vec3 m=o+d*tm; float ph=uT*.33+num*2.1; m.x+=.95*sin(ph); m.y+=.12*sin(uT*.8+num); float sens=cos(ph)>0.?1.:-1.; vec2 f=vec2(m.x*sens,m.y);
        float corps=length(f/vec2(.3,.12+.03*f.x))-1.; float q=max(abs(f.y)-(f.x-.2)*.75,max(.2-f.x,f.x-.44)); float s=min(corps*.12,q); c=mix(c,uInt*vec3(.05,.035,.03),smoothstep(.012,-.012,s)*step(tm,t));
        // ampoule suspendue
        float tl=(L.z-o.z)/d.z; vec3 b=o+d*tl; float rb=length(b.xy-L.xy); c+=uInt*(smoothstep(.09,.06,rb)*3.+.035/(.02+rb*rb)*.12);
        vec3 v=normalize(cameraPosition-vMonde); float fr=.04+.96*pow(1.-max(dot(v,vNorm),0.),5.); float sale=texture2D(bois,vUv*.7+num*.2).g; vec3 r=lumiereMilieu(reflect(-v,vNorm));
        c=mix(c*(.65+.5*sale),r,fr*.8)+r*.02; gl_FragColor=vec4(traverse(c,vMonde),1.);` }));
    vitre.position.z = .012; g.add(vitre); groupe.add(g);
  });

  // Décalques : coulures de rouille sous les fenêtres et l'encorbellement.
  const mC = matiere(amb, coulure, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, normale: .4 });
  const bande = (y1, y0, a, larg) => { const g = new THREE.CylinderGeometry(rayon(y1) + .012, rayon(y0) + .012, y1 - y0, 48, 8, true, a - larg / 2, larg); echelleUV(g, Math.max(1, Math.round(larg / .55)), 1); const m = pose(g, mC, (y0 + y1) / 2, false); m.receiveShadow = true; m.renderOrder = 1; };
  bande(13.35, 11, 0, Math.PI * 2 - .001); fenetres.forEach(([y, a], i) => bande(y - .62, y - 2.3 - (i % 3) * .3, a + .03, .5));

  // Balanes accrochées au bas de la tour.
  const h = hasard(12), N = 900, bal = new THREE.InstancedMesh(new THREE.CylinderGeometry(.35, 1, .8, 9, 1, true), matiere(amb, null, { color: '#b3aa96', roughness: .9, side: THREE.DoubleSide }), N), q = new THREE.Quaternion(), haut = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
  for (let i = 0; i < N; i++) { const y = -.6 + 5.4 * h() ** 2.2, a = Math.floor(h() * 14) * .45 + h() * h() * .5, s = .025 + .05 * h(); n.set(Math.sin(a), 0, Math.cos(a)); q.setFromUnitVectors(haut, n);
    M.compose(new THREE.Vector3(n.x * (rayon(y) + s * .3), y, n.z * (rayon(y) + s * .3)), q, new THREE.Vector3(s, s, s)); bal.setMatrixAt(i, M); }
  bal.receiveShadow = true; bal.frustumCulled = false; groupe.add(bal);
  return { groupe, optique, uForce, uTeinte, uInt, verre };
}
