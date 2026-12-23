// Techniques de forme : tout est construit par code, posé à y = 0, reproductible par « graine ».
import * as THREE from 'three';
import { matiere, matiereLibre } from 'lanterne/matieres.js';
import { hasard, fusionner, mix, borne } from 'lanterne/outils.js';
import { bruit3 } from '../source3d/sdf.js';
import { melange, triplan, mousseDessus, neigeDessus, refraction, lueur, BRUIT3 } from './surfaces.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HAUT = V(0, 1, 0), O = new THREE.Object3D();
const fbm3 = (x, y, z, n = 5) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * bruit3(x, y, z); x = x * 2.03 + 5; y = y * 2.03 + 9; z = z * 2.03 + 2; a *= .5; } return s; };
function semis(geo, mat, M, teintes) { const m = new THREE.InstancedMesh(geo, mat, M.length); M.forEach((q, i) => { m.setMatrixAt(i, q); if (teintes) m.setColorAt(i, teintes[i]); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }
const place = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.scale.set(sx, sy, sz); O.updateMatrix(); return O.matrix.clone(); };
const boite = (l, h, p, x = 0, y = 0, z = 0, rz = 0) => { const g = new THREE.BoxGeometry(l, h, p); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };

// [Noise displacement] Boule sculptée par du bruit : rocher. Les normales suivent le relief.
export function geoRocher({ graine = 1, rayon = 1, force = .45, detail = 72, aplati = .75 } = {}) {
  const g = new THREE.SphereGeometry(1, detail, detail >> 1), p = g.attributes.position, n = g.attributes.normal, a = V(), b = V(), c = V(), s = graine * 17.3;
  const f = (d, o) => { const q = fbm3(d.x * 1.3 + s, d.y * 1.3, d.z * 1.3, 5), cr = 1 - Math.abs(fbm3(d.x * 2.1, d.y * 2.1 + s, d.z * 2.1, 4)) * 2, pl = Math.round((fbm3(d.x * .9, d.y * .9, d.z * .9 + s, 2) + 1) * 3.5) / 3.5 - 1; const r = rayon * (1 + force * (q * .9 + cr * .22 + pl * .45)); return o.set(d.x * r, d.y * r * aplati, d.z * r); };
  for (let i = 0; i < p.count; i++) {
    const d = V(p.getX(i), p.getY(i), p.getZ(i)).normalize(), t = Math.abs(d.y) < .9 ? V(-d.z, 0, d.x).normalize() : V(1, 0, 0).addScaledVector(d, -d.x).normalize(), u = d.clone().cross(t), e = .02;
    f(d, a); f(d.clone().addScaledVector(t, e).normalize(), b); f(d.clone().addScaledVector(u, e).normalize(), c); b.sub(a); c.sub(a); b.cross(c).normalize(); if (b.dot(d) < 0) b.negate();
    p.setXYZ(i, a.x, a.y, a.z); n.setXYZ(i, b.x, b.y, b.z);
  }
  return g;
}
export const rocher = (amb, jeu, { mousse = .5, echelle = .5, teinte = '#ffffff', options = {}, ...o } = {}) => { const m = new THREE.Mesh(geoRocher(o), matiere(amb, null, melange(triplan(jeu, { echelle, teinte, relief: 1.2 }), mousse ? mousseDessus({ quantite: mousse }) : {}, options))); m.castShadow = m.receiveShadow = true; return m; };
// Terrain déplacé par une fonction hauteur(x, z). Maillage plus fin au centre.
export function geoTerrain(hauteur, { taille = 80, mailles = 220, centre = [0, 0] } = {}) {
  const g = new THREE.PlaneGeometry(2, 2, mailles, mailles); g.rotateX(-Math.PI / 2); const p = g.attributes.position, n = g.attributes.normal, e = .05, k = u => Math.sign(u) * (Math.abs(u) * .35 + .65 * u * u) * taille / 2;
  for (let i = 0; i < p.count; i++) { const x = k(p.getX(i)) + centre[0], z = k(p.getZ(i)) + centre[1], v = V(hauteur(x - e, z) - hauteur(x + e, z), 2 * e, hauteur(x, z - e) - hauteur(x, z + e)).normalize(); p.setXYZ(i, x, hauteur(x, z), z); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

// [Procedural modeling] Chaumière montée pièce par pièce : pierres, poutres, bardeaux, cheminée, porte, fenêtres.
// Renvoie un groupe ; userData : cheminee (sortie de fumée), fenetres (places des lampes), allume (uniforme 0..1).
export function chaumiere(amb, { pierre, bois }, { graine = 4, largeur: L = 4.4, profondeur: P = 3.4, hauteur: H = 2.2, toit: F = 2, mousse = .45, neige = 0, teintePierre = '#c9bda6', lumiere = '#ffab4a', eclat = 3, options = {} } = {}) {
  const r = hasard(graine), G = new THREE.Group(), pierres = [], tp = [], allume = { value: 1 }, w = L / 2, d = P / 2, pente = Math.atan2(F, w), dessus = neige ? neigeDessus({ quantite: neige, epaisseur: .05 }) : {};
  const ouv = [{ m: 0, x: -.95, y: 0, l: .95, h: 1.75 }, { m: 0, x: .95, y: .8, l: .85, h: .85 }, { m: 0, x: 0, y: 2.65, l: .6, h: .65 }, { m: 1, x: 0, y: .8, l: .85, h: .85 }, { m: 3, x: 0, y: .8, l: .85, h: .85 }];
  const murs = [[w * 2, u => V(u, 0, d), 0], [P, u => V(w, 0, -u), Math.PI / 2], [w * 2, u => V(-u, 0, -d), Math.PI], [P, u => V(-w, 0, u), -Math.PI / 2]];
  murs.forEach(([long, pos, ry], m) => { const pignon = m % 2 === 0, haut = pignon ? H + F - .12 : H; for (let y = 0; y < haut;) { const h = .2 + r() * .13, ym = y + h / 2, demi = ym > H ? w * (1 - (ym - H) / F) - .05 : long / 2 + .07; for (let u = -demi - r() * .2; u < demi;) { let l = .24 + r() * .34; let a = Math.max(u, -demi), b = Math.min(u + l, demi); u += l; for (const o of ouv) if (o.m === m && ym > o.y - .02 && ym < o.y + o.h + .02) { const g = o.x - o.l / 2 - .02, q = o.x + o.l / 2 + .02; if (a < g) b = Math.min(b, g); else if (b > q) a = Math.max(a, q); else b = a; } if (b - a < .05) continue; // la pierre est taillée au bord des ouvertures
    const q = pos((a + b) / 2); pierres.push(place(q.x, ym, q.z, (b - a) * .53, h * .54, .13 + r() * .05, (r() - .5) * .08, ry + (r() - .5) * .08, (r() - .5) * .07)); const k = .72 + r() * .5; tp.push(new THREE.Color(k * (1 + r() * .1), k, k * (.92 + r() * .1))); } y += h; } });
  // pierre arrondie : superellipsoïde bosselée
  const gp = new THREE.SphereGeometry(1, 20, 14), pp = gp.attributes.position; for (let i = 0; i < pp.count; i++) { const v = [pp.getX(i), pp.getY(i), pp.getZ(i)].map(a => Math.sign(a) * Math.abs(a) ** .42), k = 1 + .10 * bruit3(v[0] * 2 + 3, v[1] * 2, v[2] * 2); pp.setXYZ(i, v[0] * k, v[1] * k, v[2] * k); } gp.computeVertexNormals();
  const cx = w * .55, cz = -d * .35, yT = H + F * (1 - cx / w); for (let y = yT - .5; y < H + F + .75; y += .2) for (let k = 0; k < 4; k++) for (const s of [-.17, .17]) { const a = k * Math.PI / 2, c = Math.cos(a), q = Math.sin(a), u = s + (Math.round(y / .2) % 2 ? .06 : -.06); pierres.push(place(cx + c * .3 - q * u, y, cz + q * .3 + c * u, .1, .11, .19, 0, -a, 0)); const g = .55 + r() * .4; tp.push(new THREE.Color(g, g * .95, g * .9)); }
  const mPierre = matiere(amb, null, melange(triplan(pierre, { echelle: .8, teinte: teintePierre, relief: .9 }), mousse ? mousseDessus({ quantite: mousse }) : {}, dessus, options)); G.add(semis(gp, mPierre, pierres, tp));
  // mortier : noyau plein, derrière les pierres
  const noyau = new THREE.ExtrudeGeometry(new THREE.Shape([[-w, 0], [w, 0], [w, H], [0, H + F - .05], [-w, H]].map(q => new THREE.Vector2(...q))), { depth: P, bevelEnabled: false }); noyau.translate(0, 0, -d); const mo = new THREE.Mesh(noyau, matiere(amb, null, { color: '#4b4238', roughness: 1 })); mo.castShadow = mo.receiveShadow = true; G.add(mo, new THREE.Mesh(boite(.58, H + F + .7 - yT + .4, .58, cx, (yT + H + F + .5) / 2, cz), mo.material));
  // bardeaux : chaque latte a sa taille, son angle et sa teinte
  const bard = [], tb = [], long = Math.hypot(F, w) + .55, rangs = Math.round(long / .2); for (const s of [1, -1]) for (let i = 0; i <= rangs; i++) { const t = i / rangs * long; for (let z = -d - .42; z < d + .38;) { const l = .13 + r() * .13, e = t + (r() - .5) * .04; bard.push(place(s * (Math.cos(pente) * e + Math.sin(pente) * .13), H + F - Math.sin(pente) * e + Math.cos(pente) * .13 + r() * .012, z + l / 2, .36, .035 + r() * .018, l * .95, 0, 0, s * (-pente + .085 + (r() - .5) * .04))); const k = .55 + r() * .65; tb.push(new THREE.Color(k, k * .93, k * .86)); z += l; } }
  G.add(semis(new THREE.BoxGeometry(1, 1, 1, 6, 1, 3), matiere(amb, null, melange(triplan(bois, { echelle: 1.1, teinte: '#a58d78' }), mousse ? mousseDessus({ quantite: mousse * .95 }) : {}, dessus, options)), bard, tb));
  // charpente, encadrements, porte
  const B = [boite(.14, .14, P + 1, 0, H + F + .16, 0)]; for (const z of [1, -1]) for (const s of [1, -1]) B.push(boite(long, .2, .11, s * Math.cos(pente) * long / 2, H + F - Math.sin(pente) * long / 2 + .02, z * (d + .42), -s * pente)); for (let i = 0; i < 6; i++) for (const s of [1, -1]) B.push(boite(.5, .09, .09, s * (w + .12), H - .1, mix(-d + .1, d - .1, i / 5), -s * pente));
  const vitres = [], fen = []; for (const o of ouv) { const [, pos, ry] = murs[o.m], q = pos(o.x), y = o.y + o.h / 2, tourne = g => { g.rotateY(ry); g.translate(q.x, y, q.z); return g; }, c = .1; B.push(...[-1, 1].map(s => tourne(boite(c, o.h + .1, .3, s * o.l / 2, 0, .06))), tourne(boite(o.l + .36, .15, .36, 0, o.h / 2 + .05, .07)));
    if (o.y > 0) { B.push(tourne(boite(o.l + .28, .09, .42, 0, -o.h / 2 - .02, .1)), tourne(boite(.045, o.h, .05, 0, 0, .1)), tourne(boite(o.l, .045, .05, 0, 0, .1))); vitres.push(tourne(new THREE.PlaneGeometry(o.l, o.h).translate(0, 0, .05))); fen.push(V(0, 0, .85).applyAxisAngle(HAUT, ry).add(V(q.x, y, q.z))); }
    else { for (let i = 0; i < 5; i++) B.push(tourne(boite(o.l / 5 - .015, o.h, .09, (i - 2) * o.l / 5, 0, .08 + .012 * (i % 2)))); for (const s of [-.5, .5]) B.push(tourne(boite(o.l * .9, .1, .05, 0, s, .15))); B.push(tourne(new THREE.SphereGeometry(.045, 12, 8).translate(.3, -.02, .18))); } }
  const mb = new THREE.Mesh(fusionner(B.map(g => (g.deleteAttribute('uv'), g))), matiere(amb, null, melange(triplan(bois, { echelle: .9, teinte: '#8a6a50' }), dessus))); mb.castShadow = mb.receiveShadow = true; G.add(mb, new THREE.Mesh(fusionner(vitres), lueur(amb, { couleur: lumiere, force: eclat, vacille: .12, allume })));
  G.userData = { cheminee: V(cx, H + F + .95, cz), fenetres: fen, allume }; return G;
}

// [Ridged multifractal] Chaîne de montagnes : chaque octave ne s'ajoute que sur les crêtes de la précédente (arêtes nettes, vallées douces).
export const multifractal = (x, z, { octaves = 7, gain = 2, lacunarite = 2.07, graine = 0 } = {}) => { let s = (1 - Math.abs(bruit3(x, graine, z))) ** 2, r = s, f = 1, p = 1; for (let i = 1; i < octaves; i++) { f *= .5; x = x * lacunarite + 3.7; z = z * lacunarite + 1.9; p = borne(s * gain); s = (1 - Math.abs(bruit3(x, graine + i * 7.1, z))) ** 2 * p; r += s * f; } return r / 1.98; };
export function montagnes(amb, { graine = 1, rayon = [55, 190], hauteur = 48, frequence = .011, neige = .55, roche = ['#1b2130', '#4d566b'], angle = [-Math.PI, Math.PI], mailles = [380, 70], base = -2 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, ...mailles), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = mix(angle[0], angle[1], p.getX(i) + .5), v = p.getY(i) + .5, r = mix(rayon[0], rayon[1], v), x = Math.sin(a) * r, z = Math.cos(a) * r, e = multifractal(x * frequence, z * frequence, { graine: graine * 3.3 }); p.setXYZ(i, x, base + hauteur * Math.pow(v, .75) * (.12 + 1.25 * e * e) * (1 - .75 * borne((v - .7) / .3)), z); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, matiere(amb, null, { side: THREE.DoubleSide, roughness: .95, uniforms: { uRa: { value: new THREE.Color(roche[0]) }, uRb: { value: new THREE.Color(roche[1]) }, uNm: { value: neige } }, entete: BRUIT3 + 'uniform vec3 uRa,uRb; uniform float uNm; float tR(vec3 p){ float s=0.,a=.5,w=1.; for(int i=0;i<5;i++){ float b=1.-abs(tN(p)*2.-1.); b*=b*w; w=clamp(b*2.,0.,1.); s+=a*b; p=p*2.1+vec3(3.1,7.7,1.3); a*=.55; } return s; }',
    surface: `{ vec3 q=vMonde*vec3(.09,.13,.09); float r0=tR(q); vec3 gr=vec3(tR(q+vec3(.06,0.,0.)),tR(q+vec3(0.,.06,0.)),tR(q+vec3(0.,0.,.06)))-r0; vec3 N=inverseTransformDirection(normal,viewMatrix); N*=sign(N.y+1e-4); N=normalize(N-gr*2.4); normal=normalize((viewMatrix*vec4(N,0.)).xyz); float s=smoothstep(.10,-.10,.78-uNm*.5-N.y+.35*(.45-r0)); diffuseColor.rgb=mix(mix(uRa,uRb,r0*1.4),vec3(.78,.85,.98),s); }` })); m.frustumCulled = false; return m;
}

// Points au hasard sur une géométrie (triangles pondérés par leur aire). filtre(p, n) garde ou jette.
export function semer(geo, nombre, { graine = 1, filtre = () => true } = {}) {
  const r = hasard(graine), P = geo.attributes.position, N = geo.attributes.normal, I = geo.index ? geo.index.array : Array.from({ length: P.count }, (_, i) => i), cumul = [], t = [V(), V(), V()], res = []; let s = 0;
  for (let i = 0; i < I.length; i += 3) { t.forEach((v, k) => v.fromBufferAttribute(P, I[i + k])); s += t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).length(); cumul.push(s); }
  for (let e = 0; res.length < nombre && e < nombre * 60; e++) { const x = r() * s; let a = 0, b = cumul.length - 1; while (a < b) { const m = (a + b) >> 1; cumul[m] < x ? a = m + 1 : b = m; } let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const k = [1 - u - v, u, v], p = V(), n = V(), w = V(); for (let j = 0; j < 3; j++) { p.addScaledVector(w.fromBufferAttribute(P, I[a * 3 + j]), k[j]); n.addScaledVector(w.fromBufferAttribute(N, I[a * 3 + j]), k[j]); } n.normalize(); if (filtre(p, n)) res.push({ p, n }); }
  return res;
}

// [Shell texturing] Fourrure en couches : la même peau dessinée N fois, un peu plus loin, percée de poils. geo doit être un maillage lisse.
// motif : GLSL qui change pa (racine) et pb (pointe) selon vP0 (position locale) ; taille : expression GLSL 0..1 selon « position » (poil plus court par endroits).
export function fourrure(amb, geo, { couches = 36, longueur = .09, densite = 70, racine = '#4a2c18', pointe = '#b98a5a', chute = .5, motif = '', taille = '1.', options = {} } = {}) {
  const u = { uPo: { value: new THREE.Vector4(longueur, densite, chute, couches) }, uPa: { value: new THREE.Color(racine) }, uPb: { value: new THREE.Color(pointe) } }, G = new THREE.Group();
  const m = new THREE.InstancedMesh(geo, matiere(amb, null, melange({ roughness: .85, uniforms: u, enteteSommet: 'varying float vK; varying vec3 vP0,vN0; uniform vec4 uPo;', deforme: `vK=float(gl_InstanceID)/(uPo.w-1.); vP0=position; vN0=normal; float lp=uPo.x*(${taille}); transformed+=normal*lp*vK+(vec3(0.,-1.,0.)-normal*dot(vec3(0.,-1.,0.),normal))*lp*uPo.z*vK*vK+vec3(sin(uT*1.9+position.y*3.),0.,cos(uT*1.5+position.x*3.))*lp*.06*vK*vK;`,
    entete: BRUIT3 + 'varying float vK; varying vec3 vP0,vN0; uniform vec4 uPo; uniform vec3 uPa,uPb;',
    surface: `{ vec3 n=normalize(vN0), q=vP0*uPo.y+(tN(vP0*14.)-.5)*.8, b=floor(q-.5); float vif=-1., id=0.; for(int k=0;k<8;k++){ vec3 c=b+vec3(k&1,(k>>1)&1,k>>2), h=vec3(tH(c),tH(c+31.),tH(c+67.)); vec3 e=q-(c+.5+(h-.5)*.8); float z=dot(e,n); if(abs(z)>.75) continue; e-=n*z; float l=.55+.45*h.x, ray=.52*(1.-vK/l); float v=ray-length(e); if(v>vif){ vif=v; id=h.y; } }
      if(vK>0.&&vif<0.) discard; vec3 pb=uPb, pa=uPa; ${motif} float t=pow(vK,.8); diffuseColor.rgb=mix(pa,pb,t)*(.72+.5*id)*(.35+.65*smoothstep(0.,.55,vK)); vec3 V=normalize(cameraPosition-vMonde), Ng=inverseTransformDirection(normal,viewMatrix); totalEmissiveRadiance+=pb*pow(1.-abs(dot(Ng,V)),3.)*vK*.10; }` }, options)), couches);
  for (let i = 0; i < couches; i++) m.setMatrixAt(i, new THREE.Matrix4()); m.frustumCulled = false; m.receiveShadow = true;
  const ombre = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); ombre.castShadow = true; G.add(m, ombre); return G;
}

// [Strand based hair] Vrais brins courbés : cheveux, barbe, crinière. racines : semer(...) ou [{ p, n }].
// peigne(p, n) donne la direction de départ ; meches : nombre de mèches vers lesquelles les pointes se rassemblent.
export function cheveux(amb, racines, { longueur = .5, variation = .35, chute = .7, boucle = .03, epaisseur = .0035, meches = 60, serre = .7, couleurs = ['#efe6d8', '#cfc1ad'], reflet = '#fff3dc', graine = 1, peigne = (p, n) => n, segments = 12 } = {}) {
  const r = hasard(graine), n = racines.length, g = new THREE.PlaneGeometry(1, 1, 1, segments); g.translate(0, .5, 0); const P = new Float32Array(n * 3), D = new Float32Array(n * 3), R = new Float32Array(n * 4), M = new Float32Array(n * 3), T = couleurs.map(c => new THREE.Color(c)), guides = Array.from({ length: Math.min(meches, n) }, () => racines[Math.floor(r() * n)]);
  const m = new THREE.InstancedMesh(g, matiere(amb, null, { side: THREE.DoubleSide, roughness: .55, uniforms: { uCh: { value: new THREE.Vector4(longueur, chute, boucle, epaisseur) }, uCs: { value: serre }, uCr: { value: new THREE.Color(reflet) } },
    enteteSommet: `attribute vec3 aP,aD,aM; attribute vec4 aR; uniform vec4 uCh; uniform float uCs; varying vec3 vTan; varying float vH; vec3 brin(float t){ float L=uCh.x*aR.x; vec3 d=normalize(aD); vec3 c=normalize(cross(d,vec3(.3,.1,1.))); vec3 q=aP+d*L*t*(1.-.45*uCh.y*t)+vec3(0.,-1.,0.)*L*uCh.y*t*t*.75; q+=aM*uCs*t*t*(1.-.35*t); float a=t*(9.+5.*aR.y)+aR.z*6.28; q+=(c*sin(a)+cross(c,d)*cos(a))*uCh.z*t; q.x+=sin(uT*1.6+aP.y*4.)*.03*L*t*t; return q; }`,
    deforme: `{ float t=position.y; vec3 a=brin(t), b=brin(t+.04); vec3 ta=normalize(b-a); vec3 oeil=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; vec3 co=normalize(cross(ta,oeil-a)); transformed=a+co*position.x*uCh.w*(1.-.8*t*t); vTan=mat3(modelMatrix)*ta; vH=t; }`,
    entete: 'varying vec3 vTan; varying float vH; uniform vec3 uCr;',
    surface: `{ vec3 T=normalize(vTan), V=normalize(cameraPosition-vMonde); vec3 Nh=normalize(V-T*dot(V,T)); normal=normalize((viewMatrix*vec4(normalize(Nh+uSoleil*.35),0.)).xyz); diffuseColor.rgb*=.38+.62*smoothstep(0.,.5,vH); vec3 H=normalize(uSoleil+V); float th=dot(T,H), s=sqrt(max(0.,1.-th*th)), th2=dot(normalize(T-Nh*.12),H), s2=sqrt(max(0.,1.-th2*th2)); totalEmissiveRadiance+=uCr*(pow(s,120.)*.16+diffuseColor.rgb*pow(s2,28.)*.16)*smoothstep(0.,.3,vH); }` }), n);
  racines.forEach(({ p, n: no }, i) => { const d = peigne(p, no); let g0 = guides[0], best = 1e9; for (const q of guides) { const e = q.p.distanceToSquared(p); if (e < best) { best = e; g0 = q; } } P.set([p.x, p.y, p.z], i * 3); D.set([d.x + (r() - .5) * .16, d.y + (r() - .5) * .16, d.z + (r() - .5) * .16], i * 3); M.set([g0.p.x - p.x, g0.p.y - p.y, g0.p.z - p.z], i * 3); R.set([1 - variation * r(), r(), r(), r()], i * 4); m.setMatrixAt(i, new THREE.Matrix4()); m.setColorAt(i, T[Math.floor(r() * T.length)].clone().multiplyScalar(.8 + .35 * r())); });
  for (const [k, a, s] of [['aP', P, 3], ['aD', D, 3], ['aM', M, 3], ['aR', R, 4]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, s)); m.frustumCulled = false; m.receiveShadow = true; return m;
}

// [Alpha mask] Sapin de rameaux découpés dans une texture (« rameau-aiguilles ») : silhouette d'aiguilles, très peu de triangles.
export function sapinDecoupe(amb, jeu, { graine = 1, hauteur: Ht = 4, rayon = 1.35, etages = 16, neige = .5, options = {} } = {}) {
  const r = hasard(graine), M = [], T = [], G = new THREE.Group(), c = new THREE.PlaneGeometry(1, 1, 4, 5); c.translate(0, .5, 0); { const p = c.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, x, y, -.55 * x * x - .22 * y * y); } c.rotateX(Math.PI / 2); c.scale(1, -1, 1); const I = c.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; c.computeVertexNormals(); }
  for (let e = 0; e < etages; e++) { const k = e / (etages - 1), y = Ht * (.1 + .84 * k), R = rayon * Math.pow(1 - k, .85) + .16, nb = Math.max(4, Math.round(17 * (1 - k * .65))); for (let i = 0; i < nb; i++) for (const s of [0, 1]) { const a = (i + r() * .6 + s * .5) / nb * 6.283 + e * 1.3, l = R * (.85 + r() * .3) * (s ? .78 : 1); O.position.set(0, y + (r() - .5) * .1 + s * .07, 0); O.rotation.set(.34 + r() * .2 - k * .8, a, (r() - .5) * 1.1, 'YXZ'); O.scale.set(l * .85, l, l); O.updateMatrix(); M.push(O.matrix.clone()); O.rotation.order = 'XYZ'; const t = .7 + r() * .5; T.push(new THREE.Color(t, t, t)); } }
  const mat = matiere(amb, jeu, melange({ side: THREE.DoubleSide, alphaTest: .32, normale: .6 }, neige ? neigeDessus({ quantite: neige, epaisseur: 0, eclats: .6 }) : {}, options)); G.add(semis(c, mat, M, T));
  const t = new THREE.Mesh(new THREE.CylinderGeometry(.015, Ht * .028, Ht * .97, 10), matiere(amb, null, { color: '#3a271b', roughness: 1 })); t.position.y = Ht * .485; t.castShadow = true; G.add(t); return G;
}

// [Refraction] Rangée de stalactites de glace entre a et b.
export function stalactites(amb, a, b, { nombre = 14, longueur = [.12, .55], rayon = .035, graine = 1, envMap = null, options = {} } = {}) {
  const r = hasard(graine), L = []; for (let i = 0; i < nombre; i++) { const k = (i + .5 + (r() - .5) * .6) / nombre, l = mix(...longueur, r() ** 1.8), ra = rayon * (.6 + .6 * r()) * (.6 + l), pr = Array.from({ length: 17 }, (_, j) => { const u = j / 16; return new THREE.Vector2(Math.max(.0008, ra * Math.pow(1 - u, .8) * (1 + .13 * Math.sin(u * 26 + i) + .06 * Math.sin(u * 61))), -u * l); }).reverse(), g = new THREE.LatheGeometry(pr, 18); g.translate(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)); L.push(g); }
  const m = new THREE.Mesh(fusionner(L), matiere(amb, null, melange(refraction(), { envMap }, options))); return m;
}

// [Diffusion-limited aggregation] Givre : des grains errent au hasard et se collent au premier cristal touché. Renvoie une texture :
// R ordre d'arrivée (0 = premier), G cristal, B halo de buée. Croissance animable avec « uGivre » 0..1.
export function textureGivre({ graine = 1, taille: N = 300, grains = 19000, bords = 'bas gauche droite haut', secs = .55 } = {}) {
  const r = hasard(graine), A = new Int32Array(N * N).fill(-1), poser = (x, y, o) => { A[y * N + x] = o; }; let ordre = 0;
  for (let i = 0; i < N; i++) { if (bords.includes('bas') && r() < secs) poser(i, 0, 0); if (bords.includes('haut') && r() < secs * .5) poser(i, N - 1, 0); if (bords.includes('gauche') && r() < secs) poser(0, i, 0); if (bords.includes('droite') && r() < secs) poser(N - 1, i, 0); }
  const pris = (x, y) => x >= 0 && y >= 0 && x < N && y < N && A[y * N + x] >= 0;
  for (let g = 0; g < grains; g++) { let x = Math.floor(r() * N), y = Math.floor(r() * N); if (pris(x, y)) continue; for (let p = 0; p < 60000; p++) { if (pris(x + 1, y) || pris(x - 1, y) || pris(x, y + 1) || pris(x, y - 1)) { poser(x, y, ++ordre); break; } const d = Math.floor(r() * 4); x = Math.min(N - 1, Math.max(0, x + (d === 0) - (d === 1))); y = Math.min(N - 1, Math.max(0, y + (d === 2) - (d === 3))); } }
  const D = new Uint8Array(N * N * 4), lire = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? -1 : A[y * N + x];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let o = lire(x, y), c = o >= 0 ? 1 : 0, h = 0, pr = o >= 0 ? o : 1e9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const q = lire(x + i, y + j); if (q >= 0) { h += Math.exp(-(i * i + j * j) / 9); if (Math.abs(i) + Math.abs(j) < 3) pr = Math.min(pr, q); if (o < 0) o = q; } } const k = (y * N + x) * 4; D[k] = pr < 1e9 ? pr / Math.max(1, ordre) * 255 : o >= 0 ? o / Math.max(1, ordre) * 255 : 255; D[k + 1] = c * 255; D[k + 2] = Math.min(255, h * 16); D[k + 3] = 255; }
  const t = new THREE.DataTexture(D, N, N); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// Vitre givrée à poser devant une fenêtre (l × h mètres, face vers +z).
export function vitreGivree(amb, { l = 1, h = 1, quantite = 1, teinte = '#dcecff', eclat = .55, ...o } = {}) {
  const uGivre = { value: quantite }, m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), matiereLibre(amb, { transparent: true, depthWrite: false, uniforms: { tGv: { value: textureGivre(o) }, uGivre, uGvC: { value: new THREE.Color(teinte).multiplyScalar(eclat) } }, entete: BRUIT3 + 'uniform sampler2D tGv; uniform float uGivre; uniform vec3 uGvC;',
    fragment: 'vec4 g=texture2D(tGv,vUv); float la=smoothstep(uGivre+.02,uGivre-.06,g.r); float dx=texture2D(tGv,vUv+vec2(.0035,.0035)).g-g.g; float c=smoothstep(.18,.62,g.g)*la, b=g.b*la; float e=step(.97,tH(floor(vec3(vUv*230.,3.))))*c; gl_FragColor=vec4(uGvC*(.75+.35*c-.45*dx+e*2.5),clamp(c*.92+b*.42,0.,.96));' })); m.renderOrder = 5; m.userData.uGivre = uGivre; return m;
}
