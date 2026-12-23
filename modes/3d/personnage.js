// Habille un humain préparé par preparer-humain.mjs : peau vivante, yeux, poils en géométrie, fourrure, vêtements ajustés.
// Tout est tiré de hasard(graine) : aucun état, l'image ne dépend que du temps.
import * as THREE from 'three';
import { matiere } from 'lanterne/matieres.js';
import { hasard } from 'lanterne/outils.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), BAS = V3(0, -1, 0);
async function image(url, couleur) { const t = await new THREE.TextureLoader().loadAsync(url); if (couleur) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }
// normales lissées à travers les coutures d'UV
function geometrie(p) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2)); g.setIndex(p.ix); g.computeVertexNormals();
  const n = g.attributes.normal, S = new Map(), cle = i => p.pos[3 * i] + ',' + p.pos[3 * i + 1] + ',' + p.pos[3 * i + 2];
  for (let i = 0; i < n.count; i++) { const k = cle(i), s = S.get(k) ?? S.set(k, V3(0, 0, 0)).get(k); s.add(V3(0, 0, 0).fromBufferAttribute(n, i)); }
  for (let i = 0; i < n.count; i++) { const s = S.get(cle(i)).clone().normalize(); n.setXYZ(i, s.x, s.y, s.z); }
  return g;
}

const BRUIT = `float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float b3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
void relief(inout vec3 n, float h, float k){ vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); vec3 r1=cross(py,n), r2=cross(n,px); float d=dot(px,r1); n=normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)*k); }
`;

// Points au hasard sur les triangles retenus, en proportion de leur surface.
function semer(g, garde, nombre, h) {
  const P = g.attributes.position, N = g.attributes.normal, ix = g.index.array, t = [], A = V3(), B = V3(), C = V3(), c = V3();
  let total = 0;
  for (let i = 0; i < ix.length; i += 3) {
    A.fromBufferAttribute(P, ix[i]); B.fromBufferAttribute(P, ix[i + 1]); C.fromBufferAttribute(P, ix[i + 2]); c.copy(A).add(B).add(C).divideScalar(3);
    if (!garde(c, i)) continue;
    total += B.clone().sub(A).cross(C.clone().sub(A)).length() / 2; t.push([i, total]);
  }
  return Array.from({ length: t.length ? nombre : 0 }, () => {
    const x = h() * total; let a = 0, b = t.length - 1; while (a < b) { const m = a + b >> 1; t[m][1] < x ? a = m + 1 : b = m; }
    const i = t[a][0]; let u = h(), v = h(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const lire = (S, k) => V3().fromBufferAttribute(S, ix[i + k]), melange = S => lire(S, 0).multiplyScalar(1 - u - v).addScaledVector(lire(S, 1), u).addScaledVector(lire(S, 2), v);
    return { p: melange(P), n: melange(N).normalize(), i };
  });
}

// Mèches : rubans effilés. "tracer(racine)" renvoie { points, largeur, normale, teinte }.
function meches(amb, racines, tracer, lumiere, interdit = null) {
  const pos = [], nor = [], tan = [], col = [], ix = [];
  for (const r of racines) {
    const { points: q, largeur, normale, teinte } = tracer(r), base = pos.length / 3;
    if (interdit && q.some(interdit)) continue; // poil isolé qui barrerait le visage
    for (let k = 0; k < q.length; k++) {
      const s = k / (q.length - 1), T = q[Math.min(k + 1, q.length - 1)].clone().sub(q[Math.max(k - 1, 0)]).normalize();
      const cote = T.clone().cross(normale).normalize().multiplyScalar(largeur * (1 - s * .85) / 2), c = .62 + .38 * Math.min(1, s * 1.8);
      for (const sens of [-1, 1]) { const v = q[k].clone().addScaledVector(cote, sens), n = normale.clone().addScaledVector(cote, sens * 500).normalize(); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); tan.push(T.x, T.y, T.z); col.push(teinte.r * c, teinte.g * c, teinte.b * c); }
      if (k) { const a = base + 2 * k - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [nom, d] of [['position', pos], ['normal', nor], ['tang', tan], ['color', col]]) g.setAttribute(nom, new THREE.Float32BufferAttribute(d, 3));
  g.setIndex(ix);
  const m = new THREE.Mesh(g, matiere(amb, null, { vertexColors: true, roughness: .72, side: THREE.DoubleSide, uniforms: { uLum: { value: lumiere } },
    enteteSommet: 'attribute vec3 tang; varying vec3 vTang;', deforme: 'vTang=normalize(normalMatrix*tang);', entete: 'varying vec3 vTang; uniform vec3 uLum;',
    // reflet allongé des cheveux (Kajiya-Kay) et un peu de lumière qui traverse ; la face arrière garde la même normale
    surface: '{ normal=normalize(vNormal); vec3 H=normalize((viewMatrix*vec4(uLum,0.)).xyz+normalize(vViewPosition)); float th=dot(normalize(vTang),H); totalEmissiveRadiance+=diffuseColor.rgb*(.07+.22*pow(max(0.,1.-th*th),40.)); }' }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

const BLANC = new THREE.Color('#f4f0e8'), IVOIRE = new THREE.Color('#e9dfcd'), GRIS = new THREE.Color('#cfccc6');
const teinteBlanche = h => { const x = h(); return (x < .6 ? BLANC : x < .82 ? IVOIRE : GRIS).clone().multiplyScalar(.9 + .14 * h()); };
const alea = (h, k) => V3(h() - .5, h() - .5, h() - .5).multiplyScalar(2 * k);

// Loft : surface ajustée autour d'un nuage de points (profil radial par secteur), pour ceinture, pans du manteau, bottes, revers.
function manchon(points, { axe = V3(0, 1, 0), centre, de, a, anneaux = 8, ep = .006, evase = 0, bande = .025, secteurs = 64 }) {
  const u = Math.abs(axe.y) > .9 ? V3(1, 0, 0) : V3(0, 1, 0).cross(axe).normalize(), v = axe.clone().cross(u).normalize();
  const profils = []; let avant = null;
  for (let j = 0; j <= anneaux; j++) {
    const s = de + (a - de) * j / anneaux, r = new Array(secteurs).fill(0);
    for (const p of points) { const d = p.clone().sub(centre), y = d.dot(axe); if (Math.abs(y - s) > bande) continue; const x = d.dot(u), z = d.dot(v), k = Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 1) * secteurs) % secteurs; r[k] = Math.max(r[k], Math.hypot(x, z)); }
    for (let t = 0; t < secteurs; t++) if (!r[t]) for (let e = 1; e < secteurs; e++) { const x = r[(t + e) % secteurs] || r[(t - e + secteurs) % secteurs]; if (x) { r[t] = x; break; } }
    let l = r.map((_, t) => Math.max(...[-2, -1, 0, 1, 2].map(e => r[(t + e + secteurs) % secteurs])));
    for (let n = 0; n < 6; n++) l = l.map((x, t) => (l[(t + secteurs - 1) % secteurs] + 2 * x + l[(t + 1) % secteurs]) / 4);
    l = l.map((x, t) => Math.max(x + ep, avant ? avant[t] + evase : 0)); if (evase) avant = l; profils.push({ s, l });
  }
  const pos = [], uv = [], ix = [], rangs = [];
  profils.forEach(({ s, l }, j) => { const rang = []; for (let t = 0; t <= secteurs; t++) { const ang = (t + .5) / secteurs * 2 * Math.PI, p = centre.clone().addScaledVector(axe, s).addScaledVector(u, Math.cos(ang) * l[t % secteurs]).addScaledVector(v, Math.sin(ang) * l[t % secteurs]); pos.push(p.x, p.y, p.z); uv.push(t / secteurs, j / anneaux); rang.push(p); } rangs.push(rang); });
  for (let j = 0; j < anneaux; j++) for (let t = 0; t < secteurs; t++) { const q = j * (secteurs + 1) + t, w = q + secteurs + 1; ix.push(q, w, q + 1, q + 1, w, w + 1); }
  const g = geometrie({ pos, uv, ix }), n = g.attributes.normal, mil = centre.clone().addScaledVector(axe, (de + a) / 2);
  if (V3().fromBufferAttribute(n, 0).dot(rangs[0][0].clone().sub(mil)) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.setIndex(ix); for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
  return { g, rangs };
}

export async function creerPersonnage(amb, donnees, { lumiere = V3(-.5, .6, .62).normalize(), rouge = '#a80f1c' } = {}) {
  const groupe = new THREE.Group(), R = donnees.reperes, h = hasard(2512), pieces = {};
  const yeux = R.yeux.map(p => V3(...p)), nez = V3(...R.nez), lh = V3(...R.levreHaut), lb = V3(...R.levreBas), oeilY = yeux[0].y;
  const joues = [-1, 1].map(s => V3(s * .047, oeilY - .037, nez.z - .048));
  const teinte = (o, couleur, force) => Object.assign(o, { uniforms: { uTeinte: { value: new THREE.Color(couleur) }, uForce: { value: force } } });
  const VELOURS = BRUIT + 'uniform vec3 uTeinte; uniform float uForce;';
  const velours = l => '{ float l=' + l + '; float g=b3(vMonde*700.), pli=b3(vMonde*vec3(28.,11.,28.)); diffuseColor.rgb=uTeinte*clamp(l*uForce,0.,1.25)*(.86+.28*g)*(.82+.36*pli); relief(normal,pli*.006+g*.00035,1.); float bord=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.); totalEmissiveRadiance+=uTeinte*bord*.42; roughnessFactor=.93; }';

  for (const p of donnees.pieces) {
    const s = p.style, o = { roughness: .8, metalness: 0, color: '#ffffff' };
    if (p.carte) o.map = await image(p.carte, true);
    if (p.normale) o.normalMap = await image(p.normale, false);
    if (s.alpha) Object.assign(o, { alphaTest: s.alpha, side: THREE.DoubleSide });
    if (p.nom === 'peau') Object.assign(o, {
      uniforms: { uNez: { value: nez }, uJ0: { value: joues[0] }, uJ1: { value: joues[1] }, uBouche: { value: lh.clone().add(lb).multiplyScalar(.5) } },
      entete: BRUIT + 'uniform vec3 uNez,uJ0,uJ1,uBouche;',
      surface: `{ float joue=exp(-pow(min(distance(vMonde,uJ0),distance(vMonde,uJ1))/.026,2.)), bout=exp(-pow(distance(vMonde,uNez)/.017,2.)), levre=exp(-pow(length((vMonde-uBouche)*vec3(.55,1.5,.8))/.012,2.));
        float tache=b3(vMonde*260.), grain=b3(vMonde*1100.);
        diffuseColor.rgb*=vec3(1.02,.98,.96)*(.93+.14*tache);
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.14,.68,.64),clamp(joue*1.+bout*.75,0.,1.)); diffuseColor.rgb*=mix(vec3(1.),vec3(1.05,.66,.66),levre);
        roughnessFactor=clamp(.56+.2*(b3(vMonde*420.)-.5)-.14*bout-.2*levre,.28,.75);
        relief(normal,grain*.00011+tache*.00016,1.);
        float rasant=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.5);
        totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.055,.014,.006)+vec3(.16,.028,.01)*rasant); }` });
    if (p.nom === 'yeux') Object.assign(o, { roughness: .05, alphaTest: .5, uniforms: { uLum: { value: lumiere } }, entete: 'uniform vec3 uLum;',
      surface: '{ vec3 V=normalize(vViewPosition), r=reflect(-V,normal), L=normalize((viewMatrix*vec4(uLum,0.)).xyz); diffuseColor.rgb*=.93; totalEmissiveRadiance+=vec3(1.,.96,.9)*(smoothstep(.965,.992,dot(r,L))*1.8+smoothstep(.985,.998,dot(r,normalize(vec3(.5,.1,1.))))*.6)+diffuseColor.rgb*.05; }' });
    if (p.nom === 'habit') { o.side = THREE.DoubleSide; teinte(o, rouge, 1.15); o.entete = VELOURS; o.surface = velours('.72+.45*dot(diffuseColor.rgb,vec3(.3,.59,.11))'); delete o.normalMap; }
    if (p.nom === 'bonnet') { o.side = THREE.DoubleSide; teinte(o, rouge, 1.); o.entete = VELOURS; o.surface = 'if(!(diffuseColor.g>.35 && diffuseColor.b>.3)) ' + velours('1.') + ' else diffuseColor.rgb=vec3(.85,.82,.76);'; }
    if (p.nom === 'chaussures') Object.assign(o, { color: '#1a1210', roughness: .34 });
    if (s.teinte && !o.uniforms) { teinte(o, s.teinte, s.force ?? 1.4); o.entete = 'uniform vec3 uTeinte; uniform float uForce;'; o.surface = 'diffuseColor.rgb=uTeinte*.6;'; }
    const g = geometrie(p); pieces[p.nom] = { g, p, map: o.map };
    if (p.nom === 'sourcils') continue; // ne sert qu'à semer les poils
    const m = new THREE.Mesh(g, matiere(amb, null, o)); m.castShadow = m.receiveShadow = true; groupe.add(m);
  }

  // profil avant (buste et cou) : les poils longs s'y posent au lieu de le traverser
  const devant = new Map();
  for (const nom of ['habit', 'peau']) { const q = pieces[nom].p.pos; for (let i = 0; i < q.length; i += 3) if (q[i + 1] > 1 && q[i + 1] < lb.y && Math.abs(q[i]) < .16) { const k = Math.round(q[i] * 60) + '_' + Math.round(q[i + 1] * 60); devant.set(k, Math.max(devant.get(k) ?? -9, q[i + 2])); } }
  const lisse = new Map(); // voisinage 3x3 : la surface d'appui ne fait pas de marches
  const front = p => { const i = Math.round(p.x * 60), j = Math.round(p.y * 60), k = i + '_' + j; let z = lisse.get(k); if (z === undefined) { let s = 0, n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const v = devant.get((i + a) + '_' + (j + b)); if (v !== undefined) { s += v; n++; } } lisse.set(k, z = n ? s / n + .002 : -9); } return z; };

  const visage = p => Math.abs(p.x) < .058 && p.z > .09 && p.y > lh.y + .012 && p.y < oeilY + .012;
  // ---- barbe ----
  const peau = pieces.peau.g;
  const zoneBarbe = c => { const x = Math.abs(c.x); if (x > .085 || c.z < .045 || c.y < lb.y - .042) return false;
    if (x < .04) return c.y < lb.y - .008; return c.y < lb.y - .006 + (x - .04) * 1.5 && c.z > .04; };
  // guides : les mèches voisines se rejoignent vers la pointe, ondulent ensemble
  const guides = semer(peau, zoneBarbe, 230, h).map(r => ({ p: r.p, phase: h() * 6.283, l: .85 + .3 * h(), d: alea(h, .25) }));
  const longueur = p => { const centre = Math.exp(-Math.pow(p.x / .05, 2)), bas = THREE.MathUtils.smoothstep(lb.y + .035 - p.y, 0, .075); return .028 + .038 * bas + .105 * centre * bas; };
  const cheveu = (r, G, L, depart, chute, onde, n = 11, serre = 0) => {
    const q = [r.p.clone().addScaledVector(r.n, -.001)], d = depart.clone().normalize(), pas = L / n, decal = V3();
    const c = r.p.clone(); let p = r.p.clone();
    for (let k = 1; k <= n; k++) {
      const s = k / n; d.addScaledVector(BAS, chute).normalize(); p.addScaledVector(d, pas);
      const amp = onde * s * Math.min(1, L / .09), w = Math.sin(s * 11 + G.phase) * amp, w2 = Math.cos(s * 11 + G.phase) * amp;
      decal.set(w, 0, w2); const v = p.clone().add(decal);
      const k2 = Math.min(1, s * 1.25); v.x += THREE.MathUtils.clamp(G.p.x - r.p.x, -.026, .026) * k2 * k2 * .93; v.z += THREE.MathUtils.clamp(G.p.z - r.p.z, -.022, .022) * k2 * k2 * .75;
      v.x *= 1 - serre * s * s;
      if (serre !== 0) { const dy = Math.max(0, lb.y - v.y), large = Math.max(.046, .096 - dy * dy * 1.1 - dy * .03) * (.78 + .26 * (Math.abs(r.p.x * 7919 + r.p.y * 3571) % 1)); const ax = Math.abs(v.x), seuil = large * .65; if (ax > seuil) v.x = Math.sign(v.x) * (seuil + (large - seuil) * Math.tanh((ax - seuil) / (large - seuil))); } // bord arrondi, sans cassure
      const f = front(v); if (v.y < lb.y - .02 && v.z < f + .006 + .012 * h()) { v.z = f + .006 + .012 * h(); p.z = v.z; }
      q.push(v);
    }
    return q;
  };
  const proche = (l, p) => { let b = l[0], m = 9; for (const g of l) { const d = g.p.distanceToSquared(p); if (d < m) { m = d; b = g; } } return b; };
  groupe.add(meches(amb, semer(peau, zoneBarbe, 19000, h), r => {
    const G = proche(guides, r.p), L = longueur(r.p) * G.l * (.75 + .4 * h()) * (1 - .3 * THREE.MathUtils.smoothstep(Math.abs(r.p.x), .035, .07));
    const depart = r.n.clone().multiplyScalar(.75).add(V3(-r.p.x * 3, -.7, .2)).add(G.d.clone().multiply(V3(.4, 1, 1))).add(alea(h, .1));
    return { points: cheveu(r, G, L, depart, .22, .0085, 14, .001 + .14 * THREE.MathUtils.smoothstep(Math.abs(r.p.x), .02, .07)), largeur: .00068, normale: r.n.clone().add(V3(0, .25, .6)).normalize(), teinte: teinteBlanche(h) };
  }, lumiere, visage));

  // ---- moustache : part du sillon sous le nez, s'ouvre en deux et retombe ----
  const zoneMoustache = c => Math.abs(c.x) < .024 && c.y > lh.y + .0025 - Math.abs(c.x) * .18 && c.y < nez.y - .0175 && c.z > lh.z - .016;
  const gm = semer(peau, zoneMoustache, 16, h).map(r => ({ p: r.p, phase: h() * 6.283, d: alea(h, .15) }));
  groupe.add(meches(amb, semer(peau, zoneMoustache, 3800, h), r => {
    const G = proche(gm, r.p), s = r.p.x < 0 ? -1 : 1, L = (.028 + .03 * Math.abs(r.p.x) / .024) * (.8 + .4 * h());
    const depart = V3(s * 1.5, -.12, .36).add(r.n.clone().multiplyScalar(.25)).add(G.d).add(alea(h, .09));
    return { points: cheveu(r, G, L, depart, .13, .0022, 10), largeur: .00052, normale: r.n.clone().add(V3(0, .3, .5)).normalize(), teinte: teinteBlanche(h) };
  }, lumiere, visage));

  // ---- cheveux (nuque, tempes) ----
  const zoneCheveux = c => c.y > oeilY - .075 && c.y < oeilY + .05 && (c.z < -.005 || (c.z < .035 && Math.abs(c.x) > .06 && c.y > oeilY + .01));
  groupe.add(meches(amb, semer(peau, zoneCheveux, 9000, h), r => {
    const G = { p: r.p, phase: Math.floor(r.p.x * 90) + Math.floor(r.p.z * 90) };
    return { points: cheveu(r, G, .05 + .05 * h(), r.n.clone().multiplyScalar(.5).add(V3(0, -.7, -.2)).add(alea(h, .09)), .2, .004, 8), largeur: .0009, normale: r.n, teinte: teinteBlanche(h) };
  }, lumiere, visage));

  // ---- sourcils blancs broussailleux, et quelques cils clairs ----
  groupe.add(meches(amb, semer(pieces.sourcils.g, () => true, 560, h), r => {
    const s = r.p.x < 0 ? -1 : 1, d = V3(s, .3 + .3 * h() - Math.abs(r.p.x) * 9, .24).add(alea(h, .2)).normalize(), L = .007 + .009 * h(), q = [r.p.clone().add(V3(0, .0015 + .0035 * Math.exp(-Math.pow((Math.abs(r.p.x) - .038) / .017, 2)), .0012))];
    for (let k = 1; k <= 4; k++) { d.y -= .1; q.push(q[k - 1].clone().addScaledVector(d, L / 4)); }
    return { points: q, largeur: .00028, normale: V3(0, .3, 1).normalize(), teinte: teinteBlanche(h).multiplyScalar(.9) };
  }, lumiere));

  // ---- fourrure ----
  const fourrure = (g, garde, nombre, L = .014) => groupe.add(meches(amb, semer(g, garde, nombre, h), r => {
    const d = r.n.clone().add(alea(h, .9)).add(V3(0, -.35, 0)).normalize(), l = L * (.6 + .8 * h()), m = r.p.clone().addScaledVector(d, l * .55);
    return { points: [r.p, m, m.clone().addScaledVector(d.add(alea(h, .5)).add(V3(0, -.3, 0)).normalize(), l * .45)], largeur: .0009, normale: r.n, teinte: (h() < .7 ? BLANC : IVOIRE).clone() };
  }, lumiere));
  const matFourrure = matiere(amb, null, { color: '#d9d3c7', roughness: 1, side: THREE.DoubleSide });
  const boudin = (chemin, rayon, ferme, nombre) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chemin, ferme), 160, rayon, 14, ferme), m = new THREE.Mesh(g, matFourrure); m.castShadow = m.receiveShadow = true; groupe.add(m); fourrure(g, () => true, nombre); };
  // bord du bonnet : là où sa texture est blanche
  { const { g, map } = pieces.bonnet, im = map.image, c = new OffscreenCanvas(im.width, im.height).getContext('2d'); c.drawImage(im, 0, 0); const d = c.getImageData(0, 0, im.width, im.height).data, uv = g.attributes.uv, ix = g.index.array;
    const blanc = (_, i) => { let u = 0, v = 0; for (let k = 0; k < 3; k++) { u += uv.getX(ix[i + k]) / 3; v += uv.getY(ix[i + k]) / 3; } const x = Math.min(im.width - 1, Math.floor(((u % 1) + 1) % 1 * im.width)), y = Math.min(im.height - 1, Math.floor((1 - (((v % 1) + 1) % 1)) * im.height)), o = 4 * (y * im.width + x); return d[o + 1] > 120 && d[o + 2] > 110; };
    fourrure(g, blanc, 9000, .011);
    g.computeBoundingBox(); const q = pieces.bonnet.p.pos; let haut = V3(0, -9, 0); for (let i = 0; i < q.length; i += 3) if (q[i + 1] > haut.y) haut.set(q[i], q[i + 1], q[i + 2]);
    const pompon = new THREE.Mesh(new THREE.SphereGeometry(.03, 32, 20), matFourrure); pompon.position.copy(haut); pompon.updateMatrix(); pompon.castShadow = true; groupe.add(pompon);
    fourrure(new THREE.SphereGeometry(.03, 32, 20).translate(haut.x, haut.y, haut.z), () => true, 2600, .012); }

  // ---- manteau long, ceinture, revers, bottes ----
  const bras = R.bras.map(b => [V3(...b.epaule), V3(...b.coude), V3(...b.poignet)]), seg = new THREE.Line3(), tmp = V3();
  const loinDesBras = p => bras.every(([e, c, w]) => seg.set(e, c).closestPointToPoint(p, true, tmp).distanceTo(p) > .075 && seg.set(c, w).closestPointToPoint(p, true, tmp).distanceTo(p) > .07);
  const habit = [], q = pieces.habit.p.pos; for (let i = 0; i < q.length; i += 3) habit.push(V3(q[i], q[i + 1], q[i + 2]));
  const tronc = habit.filter(p => p.y > .5 && p.y < 1.45 && Math.abs(p.x) < .235 && loinDesBras(p));
  const ceintureY = oeilY * .63, basY = ceintureY - .4;
  const maille = (g, o) => { const m = new THREE.Mesh(g, matiere(amb, null, o)); m.castShadow = m.receiveShadow = true; groupe.add(m); return m; };
  const tissu = () => { const o = teinte({ color: '#ffffff', roughness: .93, side: THREE.DoubleSide }, rouge, 1); o.entete = VELOURS; o.surface = velours('.86'); return o; };
  const jupe = manchon(tronc, { centre: V3(0, 0, .01), de: ceintureY + .004, a: basY, anneaux: 30, ep: .011, evase: .0017, bande: .022 });
  maille(jupe.g, tissu());
  boudin(jupe.rangs.at(-1).slice(0, -1), .028, true, 7000);
  const ceinture = manchon(jupe.rangs.slice(0, 7).flat(), { centre: V3(0, 0, .01), de: ceintureY - .062, a: ceintureY + .008, anneaux: 6, ep: .004, bande: .02 });
  maille(ceinture.g, { color: '#17100c', roughness: .38, side: THREE.DoubleSide, entete: BRUIT, surface: '{ float g=b3(vMonde*600.); relief(normal,g*.0004,1.); roughnessFactor=.3+.25*g; }' });
  const nez_ = ceinture.rangs[3].reduce((a, p) => p.z - Math.abs(p.x) > a.z - Math.abs(a.x) ? p : a);
  { const F = new THREE.Shape(), rect = (s, w, hh, r) => { s.moveTo(-w + r, -hh); s.lineTo(w - r, -hh); s.quadraticCurveTo(w, -hh, w, -hh + r); s.lineTo(w, hh - r); s.quadraticCurveTo(w, hh, w - r, hh); s.lineTo(-w + r, hh); s.quadraticCurveTo(-w, hh, -w, hh - r); s.lineTo(-w, -hh + r); s.quadraticCurveTo(-w, -hh, -w + r, -hh); };
    rect(F, .058, .05, .012); const trou = new THREE.Path(); rect(trou, .038, .03, .006); F.holes.push(trou);
    const b = maille(new THREE.ExtrudeGeometry(F, { depth: .006, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 3 }), { color: '#e2b44a', metalness: 1, roughness: .26 }); b.position.set(0, ceintureY - .027, nez_.z + .004); }
  // patte de fourrure sur le devant
  const avantA = y => { let z = -9; for (const p of tronc.concat(jupe.rangs.flat())) if (Math.abs(p.y - y) < .025 && Math.abs(p.x) < .035) z = Math.max(z, p.z); return z; };
  const ligne = (de, a) => Array.from({ length: 9 }, (_, i) => { const y = de + (a - de) * i / 8; return V3(0, y, avantA(y) + .004); });
  boudin(ligne(oeilY - .26, ceintureY + .024), .024, false, 3500);
  boudin(ligne(ceintureY - .082, basY + .02), .024, false, 3000);
  // revers des manches
  for (const [, coude, poignet] of bras) {
    const axe = poignet.clone().sub(coude).normalize(), L = poignet.distanceTo(coude), pres = habit.filter(p => p.distanceTo(poignet) < .14);
    const revers = manchon(pres, { axe, centre: coude, de: L - .085, a: L - .03, anneaux: 4, ep: .005, bande: .025, secteurs: 32 });
    maille(revers.g, { color: '#d9d3c7', roughness: 1, side: THREE.DoubleSide }); fourrure(revers.g, () => true, 3500);
  }
  // bottes montantes
  for (const s of [-1, 1]) {
    const jambe = habit.concat(pieces.chaussures ? [] : []).filter(p => p.x * s > .005 && p.y < .5), m = jambe.reduce((a, p) => a.add(p), V3()).divideScalar(jambe.length || 1);
    const botte = manchon(jambe, { centre: V3(m.x, 0, m.z), de: .09, a: .42, anneaux: 14, ep: .012, bande: .03, secteurs: 32 });
    maille(botte.g, { color: '#1a1210', roughness: .34, side: THREE.DoubleSide, entete: BRUIT, surface: '{ float g=b3(vMonde*350.), pli=b3(vMonde*vec3(20.,70.,20.)); relief(normal,g*.0005+pli*.003,1.); }' });
    boudin(botte.rangs.at(-1).slice(0, -1), .018, true, 1800);
  }
  return { groupe, oeilY, nez };
}
