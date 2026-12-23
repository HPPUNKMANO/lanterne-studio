// Fabrique un humain réaliste (données MakeHuman, CC0) sans Blender : corps morphé + vêtements ajustés (.mhclo).
// node modes/3d/preparer-humain.mjs <recette.json> <sortie.json>
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { RACINE } from '../../moteur/chemins.mjs';

const E = path.join(RACINE, 'assets', 'personnages', 'extrait'), BASE = path.join(E, 'mpfb', 'data');
const lignes = f => fs.readFileSync(f, 'utf8').split(/\r?\n/);
function obj(f) {
  const v = [], vt = [], faces = []; let g = '';
  for (const l of lignes(f)) {
    const m = l.trim().split(/\s+/);
    if (m[0] === 'v') v.push([+m[1], +m[2], +m[3]]); else if (m[0] === 'vt') vt.push([+m[1], +m[2]]); else if (m[0] === 'g') g = m[1];
    else if (m[0] === 'f') faces.push({ g, s: m.slice(1).map(x => x.split('/').map(n => n - 1)) });
  }
  return { v, vt, faces };
}
const trouver = (dossier, ext) => fs.readdirSync(dossier).filter(n => n.endsWith(ext)).map(n => path.join(dossier, n))[0];
const relatif = f => '/' + path.relative(RACINE, f).split(path.sep).join('/');
function materiau(f) {
  const r = {};
  if (f && fs.existsSync(f)) for (const l of lignes(f)) { const m = l.trim().split(/\s+/); if (/^(diffuseTexture|normalmapTexture)$/.test(m[0])) { const t = path.resolve(path.dirname(f), m.slice(1).join(' ')); if (fs.existsSync(t)) r[m[0] === 'diffuseTexture' ? 'carte' : 'normale'] = relatif(t); } }
  return r;
}
// Maillage à plat (triangles) à partir de sommets et de faces.
function plat(v, vt, faces) {
  const pos = [], uv = [], ix = [], vus = new Map();
  for (const f of faces) {
    const k = f.s.map(([i, j]) => { const c = i + '/' + j; let n = vus.get(c); if (n === undefined) { n = vus.size; vus.set(c, n); pos.push(...v[i].map(x => +(x * .1).toFixed(5))); uv.push(...(vt[j] ?? [0, 0])); } return n; });
    for (let i = 1; i + 1 < k.length; i++) ix.push(k[0], k[i], k[i + 1]);
  }
  return { pos, uv, ix };
}

const recette = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), corps = obj(path.join(BASE, '3dobjs', 'base.obj')), V = corps.v.map(p => [...p]);
for (const [nom, poids] of recette.formes) {
  const f = path.join(BASE, 'targets', nom + '.target.gz');
  for (const l of zlib.gunzipSync(fs.readFileSync(f)).toString().split(/\r?\n/)) { const m = l.trim().split(/\s+/); if (m.length === 4 && m[0] !== '#') { const i = +m[0]; for (let k = 0; k < 3; k++) V[i][k] += poids * +m[k + 1]; } }
}
// Pose : bras baissés le long du corps (poids CC0 du squelette « game engine » de MakeHuman).
const RIG = path.join(BASE, 'rigs', 'standard'), os = JSON.parse(fs.readFileSync(path.join(RIG, 'rig.game_engine.json'), 'utf8')), pds = JSON.parse(fs.readFileSync(path.join(RIG, 'weights.game_engine.json'), 'utf8')).weights;
const centre = ids => [0, 1, 2].map(k => ids.reduce((s, i) => s + V[i][k], 0) / ids.length);
const joint = b => centre([...new Set(corps.faces.filter(f => f.g === os[b].head.cube_name).flatMap(f => f.s.map(c => c[0])))]);
const tourne = (p, c, a, i, j, k) => { const x = p[i] - c[i], y = p[j] - c[j], co = Math.cos(a * k), si = Math.sin(a * k), q = [...p]; q[i] = c[i] + x * co - y * si; q[j] = c[j] + x * si + y * co; return q; };
const bras = ['l', 'r'].map(c => {
  const haut = new Float32Array(V.length), avant = new Float32Array(V.length), re = new RegExp('^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky).*_' + c + '$');
  for (const [nom, l] of Object.entries(pds)) if (re.test(nom)) for (const [i, w] of l) { haut[i] = Math.min(1, haut[i] + w); if (!nom.startsWith('upperarm')) avant[i] = Math.min(1, avant[i] + w); }
  const epaule = joint('upperarm_' + c), coude = joint('lowerarm_' + c), poignet = joint('hand_' + c);
  const angle = Math.atan2(Math.abs(poignet[0] - epaule[0]), epaule[1] - poignet[1]) - (recette.ecartBras ?? .26);
  return { haut, avant, epaule, coude, poignet, a: c === 'l' ? -angle : angle };
});
const poser = (p, poids) => { // poids : [[sommet de base, coefficient]]
  for (const b of bras) {
    const h = poids.reduce((s, [i, k]) => s + k * b.haut[i], 0), a = poids.reduce((s, [i, k]) => s + k * b.avant[i], 0);
    if (a > .001) p = tourne(p, b.coude, recette.coude ?? .22, 1, 2, -a);
    if (h > .001) p = tourne(p, b.epaule, b.a, 0, 1, h);
  }
  return p;
};
// Subdivision de Catmull-Clark (UV interpolées par face) : silhouettes et visage lisses.
function subdiviser(v, vt, faces) {
  const moy = l => [0, 1, 2].map(k => l.reduce((s, p) => s + p[k], 0) / l.length), muv = l => [0, 1].map(k => l.reduce((s, p) => s + p[k], 0) / l.length);
  const aretes = new Map(), autour = new Map(), cle = (a, b) => a < b ? a + '_' + b : b + '_' + a, nv = [], nvt = [], ids = new Map();
  const F = faces.map(f => moy(f.s.map(c => v[c[0]])));
  faces.forEach((f, n) => f.s.forEach(([a], k) => { const b = f.s[(k + 1) % f.s.length][0], c = cle(a, b); (aretes.get(c) ?? aretes.set(c, { a, b, f: [] }).get(c)).f.push(n); (autour.get(a) ?? autour.set(a, { f: [], e: new Set() }).get(a)).f.push(n); }));
  for (const [c, e] of aretes) { autour.get(e.a).e.add(c); (autour.get(e.b) ?? autour.set(e.b, { f: [], e: new Set() }).get(e.b)).e.add(c); }
  const ajoute = (k, p) => ids.get(k) ?? (ids.set(k, nv.length), nv.push(p()) - 1);
  const sommet = i => ajoute('v' + i, () => {
    const { f, e } = autour.get(i), E = [...e].map(c => aretes.get(c)), bord = E.filter(x => x.f.length !== 2), autre = x => v[x.a === i ? x.b : x.a], n = E.length;
    if (bord.length >= 2) return moy([v[i], v[i], v[i], v[i], v[i], v[i], autre(bord[0]), autre(bord[1])]);
    const Fm = moy(f.map(x => F[x])), Rm = moy(E.map(x => moy([v[x.a], v[x.b]])));
    return [0, 1, 2].map(k => (Fm[k] + 2 * Rm[k] + (n - 3) * v[i][k]) / n);
  });
  const arete = (a, b) => ajoute('e' + cle(a, b), () => { const e = aretes.get(cle(a, b)); return e.f.length === 2 ? moy([v[a], v[b], F[e.f[0]], F[e.f[1]]]) : moy([v[a], v[b]]); });
  const uv = u => { nvt.push(u); return nvt.length - 1; }, sortie = [];
  faces.forEach((f, n) => {
    const m = f.s.length, c = ajoute('f' + n, () => F[n]), U = f.s.map(([, j]) => vt[j] ?? [0, 0]), uc = uv(muv(U)), um = f.s.map((_, k) => uv(muv([U[k], U[(k + 1) % m]]))), uk = U.map(uv);
    f.s.forEach(([a], k) => { const p = (k + m - 1) % m; sortie.push({ g: f.g, s: [[sommet(a), uk[k]], [arete(a, f.s[(k + 1) % m][0]), um[k]], [c, uc], [arete(f.s[p][0], a), um[p]]] }); });
  });
  return { v: nv, vt: nvt, faces: sortie };
}
const lisse = (v, vt, faces) => { const s = subdiviser(v, vt, faces); return plat(s.v, s.vt, s.faces); };

const pieces = [], caches = new Set();
for (const p of recette.pieces) {
  const d = path.join(E, p.dossier), clo = trouver(d, '.mhclo'), o = lignes(clo), ech = [1, 1, 1], poids = []; let mode = '', fobj, mat;
  for (const l of o) {
    const m = l.trim().split(/\s+/);
    if (!m[0] || m[0] === '#') continue;
    const a = { x_scale: 0, y_scale: 1, z_scale: 2 }[m[0]];
    if (a !== undefined) ech[a] = Math.abs(V[+m[1]][a] - V[+m[2]][a]) / +m[3];
    else if (m[0] === 'obj_file') fobj = path.join(d, m[1]); else if (m[0] === 'material') mat = path.join(d, m[1]);
    else if (m[0] === 'verts') mode = 'v'; else if (m[0] === 'delete_verts') mode = 'd'; else if (m[0] === 'weights') mode = '';
    else if (mode === 'v' && /^\d/.test(m[0])) poids.push(m.map(Number));
    else if (mode === 'd' && /^\d/.test(m[0])) for (let i = 0; i < m.length; i++) { if (m[i + 1] === '-') { for (let n = +m[i]; n <= +m[i + 2]; n++) caches.add(n); i += 2; } else caches.add(+m[i]); }
  }
  const maille = obj(fobj ?? trouver(d, '.obj'));
  const v = poids.map(w => w.length === 1 ? poser(V[w[0]], [[w[0], 1]]) : poser([0, 1, 2].map(k => w[3] * V[w[0]][k] + w[4] * V[w[1]][k] + w[5] * V[w[2]][k] + (w[6 + k] ?? 0) * ech[k]), [[w[0], w[3]], [w[1], w[4]], [w[2], w[5]]]));
  if (v.length !== maille.v.length) throw new Error(p.dossier + ' : ' + v.length + ' sommets ajustés pour ' + maille.v.length);
  if (p.allonge) { // barbe longue : tout ce qui est sous la bouche descend et avance
    const ys = v.map(q => q[1]), h = Math.max(...ys), b = Math.min(...ys), seuil = b + (h - b) * .45;
    for (const q of v) if (q[1] < seuil) { const e = seuil - q[1]; q[1] = seuil - e * p.allonge; q[2] += e * (p.allonge - 1) * .25; }
  }
  if (p.materiau) mat = path.join(E, p.materiau);
  pieces.push({ nom: p.nom, ...lisse(v, maille.vt, maille.faces), ...materiau(mat ?? trouver(d, '.mhmat')), style: p.style ?? {} });
}
const peau = materiau(path.join(E, recette.peau));
const Vp = V.map((p, i) => poser(p, [[i, 1]]));
pieces.unshift({ nom: 'peau', ...lisse(Vp, corps.vt, corps.faces.filter(f => f.g === 'body' && !f.s.some(([i]) => caches.has(i)))), ...peau, style: { peau: true } });
let bas = Infinity; for (const p of pieces) for (let i = 1; i < p.pos.length; i += 3) if (p.pos[i] < bas) bas = p.pos[i];
for (const p of pieces) for (let i = 1; i < p.pos.length; i += 3) p.pos[i] = +(p.pos[i] - bas).toFixed(5);
// Repères (en mètres) pour habiller le personnage : poils, fourrure, rougeurs.
const metre = p => [+(p[0] * .1).toFixed(5), +(p[1] * .1 - bas).toFixed(5), +(p[2] * .1).toFixed(5)];
const fort = nom => { let best = 0, id = 0; for (const l of zlib.gunzipSync(fs.readFileSync(path.join(BASE, 'targets', nom + '.target.gz'))).toString().split(/\r?\n/)) { const m = l.trim().split(/\s+/); if (m.length === 4 && m[0] !== '#') { const d = Math.hypot(+m[1], +m[2], +m[3]); if (d > best && Math.abs(V[+m[0]][0]) < .02) { best = d; id = +m[0]; } } } return metre(V[id]); };
const reperes = {
  levreHaut: fort('mouth/mouth-upperlip-middle-up'), levreBas: fort('mouth/mouth-lowerlip-middle-down'), nez: fort('nose/nose-point-up'),
  yeux: ['l', 'r'].map(c => metre(centre([...new Set(corps.faces.filter(f => f.g === 'helper-' + c + '-eye').flatMap(f => f.s.map(x => x[0])))]))),
};
// les articulations des bras suivent la pose
reperes.bras = bras.map(b => { const q = p => metre(tourne(p, b.epaule, b.a, 0, 1, 1)); return { epaule: metre(b.epaule), coude: q(b.coude), poignet: q(tourne(b.poignet, b.coude, recette.coude ?? .22, 1, 2, -1)) }; });
fs.writeFileSync(process.argv[3], JSON.stringify({ reperes, pieces }));
console.log(pieces.map(p => p.nom + ' ' + (p.ix.length / 3) + ' tri ' + (p.carte ? '' : '(SANS CARTE)')).join('\n'));
console.log(JSON.stringify(reperes));
