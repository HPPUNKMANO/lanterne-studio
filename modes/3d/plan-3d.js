// Plan 3D piloté par des données (bloc: '3d' dans video.js). Mode d'emploi : moteur/blocs/INDEX.md.
// Un seul monde pour toute la vidéo ; chaque plan y place ses acteurs, ses effets et sa caméra. Tout dépend du temps seulement.
import * as THREE from 'three';
import { creerAmbiance } from '../../moteur/matieres.js';
import { hasard, borne, doux, mix, sortie } from '../../moteur/outils.js';
import { creerNoel } from './source3d/noel.js';
import { creerGivrax, cristal } from './source3d/givrax.js';
import { creerDecor } from './source3d/decor.js';
import { pistes, V3 } from './source3d/rig.js';
import { NOEL, GIVRAX, lire } from './source3d/jeu.js';
import { neuf, B } from './source3d/temps.js';
import { Gerbes, Traits, Eclats, Rayon, ondes, Flammes, Anneaux, NEIGE } from './source3d/effets.js';
import { CAMERAS } from './camera.js';
import { ACTEURS, POSES, GENRES, EFFETS, HEURES, choisir } from '../../moteur/blocs/noms.js';

const PI2 = Math.PI / 2, cloche = (t, a, b, c, d) => doux(a, b, t) * (1 - doux(c, d, t));
const BLESSE = new Set(['impact', 'projectile', 'rayon']);
const COULEURS = { feu: { c: [1, .42, .08], c2: [1, .62, .2] }, glace: { c: [.42, .62, 1], c2: [.7, .8, 1] }, magie: { c: [.45, .14, 1], c2: [.7, .35, 1] }, etoile: { c: [1, .56, .14], c2: [1, .8, .4] } };
const LUNE = [-.52, .50, -.70];

let unique = null;
export async function creer(ctx) { const M = await (unique ??= construire(ctx)); return M.plan(ctx); }

async function construire(ctx) {
  const plans = ctx.video.plans.filter(p => p.bloc === '3d'), scene = new THREE.Scene(), fin = ctx.video.duree + .2;
  const amb = creerAmbiance({ densite: .0075, absorbe: [.004, .003, .002], bas: '#101a3a', haut: '#141d44', halo: '#24305e', soleil: LUNE });
  Object.assign(amb, { uAube: { value: 0 }, uOrage: { value: 0 }, uGel: { value: 0 }, uOnde: { value: 0 }, uGivre: { value: 0 }, uBrule: { value: 0 }, uBrT: { value: 0 }, uSapin: { value: 999 }, uPlaie: { value: V3(0, -9, 0) }, uPlaieB: { value: V3(0, -9, 0) } });
  const perso = ctx.video.decor3d, decor = perso ? await (await import('/videos/' + ctx.video.id + '/' + perso)).creerDecor(ctx, amb) : await creerDecor({ ...ctx, lune: LUNE }, amb);
  scene.add(decor.groupe);
  const env = {}; for (const h in HEURES) { const [aube, orage] = HEURES[h]; if (!plans.some(p => (p.parametres?.heure ?? 'nuit') === h)) continue; amb.uAube.value = aube; amb.uOrage.value = orage;
    const s = new THREE.Scene(); s.add(decor.ciel ? decor.ciel.clone() : new THREE.HemisphereLight()); s.add(new THREE.Mesh(new THREE.CircleGeometry(300, 32).rotateX(-PI2).translate(0, -6, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(aube ? '#6d5a66' : '#3a4670').multiplyScalar(.5) }))); env[h] = ctx.moteur.environnement(s); }
  const cle = new THREE.DirectionalLight('#a9c1ff', 2.6); cle.castShadow = true; cle.shadow.mapSize.set(2048, 2048); cle.shadow.bias = -.0004; cle.shadow.normalBias = .02; Object.assign(cle.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 60 });
  const appoint = new THREE.DirectionalLight('#5a68c8', .7), pts = Array.from({ length: 4 }, () => new THREE.PointLight('#fff', 0, 0, 1.8)); scene.add(cle, cle.target, appoint, appoint.target, ...pts);

  // ---------- mise en scène : poses et déplacements de chaque plan, en temps local ----------
  const scenes = new Map(plans.map(p => [p.id, preparer(p)]));
  function preparer(p) {
    const q = p.parametres ?? {}, A = {}, D = p.fin - p.debut, noms = Object.keys(q.acteurs ?? {}); if (!noms.length) throw new Error('plan ' + p.id + ' : acteurs manquants');
    for (const n of noms) { const a = q.acteurs[n]; if (!a.module) choisir(ACTEURS, a.type, 'plan ' + p.id + ', acteur ' + n + ', type'); if (noms.some(m => m !== n && !a.module && q.acteurs[m].type === a.type)) throw new Error('plan ' + p.id + ' : deux acteurs du même type, un seul de chaque est possible'); A[n] = { nom: n, ...a, place: a.place ?? [0, 0], coups: [] }; }
    for (const e of q.effets ?? []) { const [t, nom, o = {}] = e; choisir(EFFETS, nom, 'plan ' + p.id + ', effet'); if (o.genre) choisir(GENRES, o.genre, 'plan ' + p.id + ', effet ' + nom + ', genre'); if (t < 0 || t > D) throw new Error('plan ' + p.id + ' : effet « ' + nom + ' » à ' + t + ' s, hors du plan (' + D.toFixed(2) + ' s, temps local)');
      for (const c of ['sur', 'de', 'a']) if (typeof o[c] === 'string' && !A[o[c]]) throw new Error('plan ' + p.id + ' : effet « ' + nom + ' », acteur inconnu « ' + o[c] + ' »');
      const cible = o.a ?? (nom === 'impact' ? o.sur : null); if (BLESSE.has(nom) && typeof cible === 'string' && o.reaction !== false) A[cible].coups.push({ t: t + (nom === 'projectile' ? o.duree ?? .35 : nom === 'rayon' ? .12 : 0), force: o.force ?? 1, de: o.de }); }
    const lieu = (a, t) => { const L = a.deplace ? [[0, a.place], ...a.deplace] : [[0, a.place]]; let i = 0; while (i < L.length - 1 && t >= L[i + 1][0]) i++; if (i === L.length - 1) return [...L[i][1], 0]; const [t0, u] = L[i], [t1, v] = L[i + 1], k = borne((t - t0) / Math.max(.05, t1 - t0)), e = k * k * (3 - 2 * k); return [mix(u[0], v[0], e), mix(u[1], v[1], e), Math.hypot(v[0] - u[0], v[1] - u[1]) * e]; };
    for (const n of noms) { const a = A[n], autre = noms.find(m => m !== n), R = a.regarde ?? (autre && a.type ? autre : 'camera');
      const cap = typeof R === 'number' ? () => R : R === 'camera' ? () => 0 : R === 'droite' ? () => PI2 * .8 : R === 'gauche' ? () => -PI2 * .8 : R === 'fond' ? () => 2.9 : A[R] ? t => { const u = lieu(a, t), v = lieu(A[R], t); return Math.atan2(v[0] - u[0], v[1] - u[1]) * .82; } : (() => { throw new Error('plan ' + p.id + ' : regarde « ' + R + ' » inconnu (camera, droite, gauche, fond, un acteur ou un angle)'); })();
      a.root = t => { const [x, z, d] = lieu(a, t); let X = x, Z = z; for (const c of a.coups) if (t > c.t && a.recul !== false) { const v = A[c.de] ? lieu(A[c.de], c.t) : [x > 0 ? -9 : 9, z], l = Math.hypot(x - v[0], z - v[1]) || 1, k = .45 * c.force * sortie((t - c.t) / .45); X += (x - v[0]) / l * k; Z += (z - v[1]) / l * k; } return { x: X, z: Z, d, cap: cap(t) }; };
      if (a.module) continue;
      // poses : [temps d'arrivée, nom]. Un coup reçu ajoute seul sa réaction, sauf si une pose est déjà prévue à ce moment.
      const jeu = (a.jeu ?? [[0, 'repos']]).map(([t, nom]) => { choisir(POSES, nom, 'plan ' + p.id + ', acteur ' + n + ', pose'); return [t, nom]; }); if (jeu[0][0] > 0) jeu.unshift([0, 'repos']);
      for (const c of a.coups) if (!jeu.some(([t]) => t > c.t - .05 && t < c.t + .8)) { const av = jeu.filter(([t]) => t <= c.t).at(-1)[1]; jeu.push([c.t + .10, c.force > 1.2 ? 'touche-fort' : 'touche'], [c.t + (c.force > 1.2 ? 1.1 : .8), ['charge', 'tir', 'arme', 'frappe'].includes(av) ? 'garde' : av]); }
      jeu.sort((u, v) => u[0] - v[0]); let av = pose(a.type, jeu[0][1]), tp = 0; const K = []; for (const [t, nom] of jeu.slice(1)) { const vif = ['frappe', 'frappe2', 'tir'].includes(nom), choc = nom.startsWith('touche'), d = vif ? .16 : choc ? .10 : .38, v = pose(a.type, nom); if (t - d > tp) K.push([t - d, av, 'l']); K.push([Math.max(t, tp + .01), v, vif ? 'v' : choc ? 's' : 'd']); av = v; tp = Math.max(t, tp + .01); }
      a.piste = pistes(pose(a.type, jeu[0][1]), K); }
    return { p, q, A, noms, D };
  }
  function pose(type, nom) { const T = ACTEURS[type].poses, t = T[nom] ?? T.repos, P = lire(type === 'pere-noel' ? NOEL : GIVRAX, t[1] ? B + t[0] : neuf(t[0]), { net: 1 }); P.r = [0, 0, 0, 0]; return P; }

  // ---------- acteurs ----------
  const planA = T => { let s = null; for (const x of scenes.values()) if (T >= x.p.debut - 1e-6) s = x; return s ?? scenes.values().next().value; };
  const acteurDe = (s, type) => Object.values(s.A).find(a => a.type === type);
  const poseDe = (type, T, s = planA(T)) => { const a = acteurDe(s, type), t = T - s.p.debut; if (!a) return { ...pose(type, 'repos'), r: [0, 0, 0, 0] }; const P = lire(a.piste, t), r = a.root(t), g = type === 'pere-noel' ? 1 : 2; P.r = [r.x, 0, r.z, r.cap];
    // marche : les pieds avancent avec la distance parcourue
    const v = (a.root(t + .04).d - a.root(t - .04).d) / .08, m = doux(.15, .8, Math.abs(v)); if (m > 0) { const ph = r.d * 3.6 / (type === 'pere-noel' ? .8 : 1), am = Math.min(.42, .16 + Math.abs(v) * .07); for (const [c, o] of [['pg', 0], ['pd', Math.PI]]) { P[c][2] = mix(P[c][2], Math.sin(ph + o) * am, m); P[c][1] = mix(P[c][1], .115 + Math.max(0, Math.cos(ph + o)) * .16, m); P[c][4] = mix(P[c][4], -Math.sin(ph + o) * .35 + .1, m); } P.b[1] += m * (-.03 + .035 * Math.cos(ph * 2)); P.b[3] += m * .10; }
    const q = Math.sin(T * (g === 1 ? 2.1 : 1.5)); P.s[0] += .014 * q; P.b[1] += .004 * q; const ef = P.e[0] > .9 ? .008 : 0; for (const c of ['mg', 'md']) { P[c][1] += .009 * Math.sin(T * 2.1 + g) + ef * Math.sin(T * 61 + g) * Math.sin(T * 43); P[c][0] += ef * Math.sin(T * 57 + g * 3); } P.h[1] += .02 * Math.sin(T * .9 + g);
    const cl = (T + g * 1.3) % 3.1; P.f[2] = Math.max(P.f[2], Math.max(0, 1 - Math.abs(cl - 1.5) / .09)); return P; };
  const C = {}; for (const type in ACTEURS) if ([...scenes.values()].some(s => acteurDe(s, type))) { const c = C[type] = await (type === 'pere-noel' ? creerNoel : creerGivrax)(ctx, amb); scene.add(c.groupe);
    c.met = (T, s) => c.corps.poser(poseDe(type, T, s)); const zero = V3(), tete = T => { c.corps.poser(poseDe(type, T)); return c.rig.os.tete.p.clone(); }, saut = (a, b) => a.distanceTo(b) > 1 ? zero : a.clone().sub(b);
    c.entier = (T, s) => { if (type === 'pere-noel') { const p0 = tete(T), v = [.07, .14, .22].map(d => saut(p0, tete(T - d))), a = V3(.03 * Math.sin(T * 3.1), 0, .035 * Math.sin(T * 2.3 + 1)), w = v.map((q, i) => q.addScaledVector(a, i + 1).clone()); for (const q of w) if (q.length() > .9) q.setLength(.9); c.met(T, s); c.corps.souple(['bonnet1', 'bonnet2', 'bonnet3'], ['tete', 'tete'], 0, w, -1.9); c.corps.souple(['barbe1', 'barbe2', 'barbe3'], ['machoire', 'torse'], .45, w, -1.1); } else c.met(T, s); };
    c.tissu = c.habille(T => c.met(T), 0, fin, (T, x, y, z, q) => { const f = 1 + .8 * Math.sin(T * 1.3 + x * .5); return [1.2 * Math.sin(T * 2.7 + z * 3), 1.2 * Math.max(0, Math.sin(T * 3 + q)), -2.4 * f + 1.6 * Math.sin(T * 3.7 + x * 4 + y * 2)]; }); }
  const libres = new Map(); for (const s of scenes.values()) for (const a of Object.values(s.A)) if (a.module && !libres.has(a.module)) { const o = await (await import('/videos/' + ctx.video.id + '/' + a.module)).creerActeur(ctx, amb); scene.add(o.groupe); libres.set(a.module, o); }
  // points utiles d'un acteur à l'instant T
  const points = (s, n, T) => { const a = s.A[n], t = T - s.p.debut, r = a.root(t); if (a.module) { const h = a.hauteur ?? 1.7; return { sol: V3(r.x, 0, r.z), tete: V3(r.x, h * .9, r.z), torse: V3(r.x, h * .62, r.z), mains: [V3(r.x, h * .6, r.z)], cap: r.cap }; }
    const c = C[a.type]; c.met(T, s); const o = c.rig.os; return { sol: V3(r.x, 0, r.z), tete: o.tete.p.clone().add(V3(0, .10, 0)), torse: o.torse.p.clone(), mains: [o.mainG.p.clone(), o.mainD.p.clone()], cap: r.cap, os: o }; };
  const calme = (s, n, T) => { const L = [-.18, 0, .18].map(d => points(s, n, Math.min(s.p.fin - .001, Math.max(s.p.debut, T + d)))), m = f => L.reduce((u, p) => u.add(f(p)), V3()).multiplyScalar(1 / 3); return { sol: m(p => p.sol), tete: m(p => p.tete), torse: m(p => p.torse), cap: L[1].cap }; };

  // neige qui tombe pendant toute la vidéo
  { const E = new Gerbes(31), n = Math.round(260 * (fin + 7)); if (!perso) E.emet({ t: -7, duree: fin + 7, n, pos: (_, q) => [(q() - .5) * 16, 5 + 3 * q(), -5 + 13 * q()], vit: q => [(q() - .5) * .4, -.75 - .5 * q(), (q() - .5) * .4], vie: [6, 9], taille: [.006, .017], couleur: NEIGE, force: 1.5, frein: .02, chute: 0, file: .004 }); if (n && !perso) { scene.add(E.construit()); amb.neige = E.uTr; } }
  const cristaux = cristal(1, .28, 6, 7, 1), mats = Object.fromEntries(Object.entries(COULEURS).map(([g, k]) => [g, new THREE.MeshStandardMaterial({ color: g === 'glace' ? '#9fc4ff' : g === 'magie' ? '#5a2a9a' : '#3a2a26', roughness: .25, emissive: new THREE.Color(...k.c), emissiveIntensity: g === 'glace' ? .12 : .4 })]));

  const groupes = [];
  return { plan(cx) {
    const s = scenes.get(cx.plan.id), { p, q, D } = s, T0 = p.debut, G = new THREE.Group(); groupes.push(G); scene.add(G); const E = new Gerbes(77 + groupes.length), anneaux = [], sols = [], chocs = [], feux = [], traits = [], rayons = [], jets = {};
    const heure = q.heure ?? 'nuit'; choisir(HEURES, heure, 'plan ' + p.id + ', heure'); const [aube, orage] = HEURES[heure];
    const ou = (v, T, y = 'torse') => Array.isArray(v) ? V3(...v) : points(s, v, T)[y];
    const em = (T, o) => E.emet({ ...o, t: T }), boule = v => h => { const a = h() * 6.283, c = h() * 2 - 1, r = Math.sqrt(1 - c * c), k = v * (.25 + .75 * h()); return [Math.cos(a) * r * k, Math.abs(c) * k * .9 + .5, Math.sin(a) * r * k]; };
    const impact = (T, P, genre, f = 1, qui = null) => { const k = COULEURS[genre], P0 = [P.x, P.y, P.z], pr = h => P0.map(v => v + (h() - .5) * .16);
      em(T, { duree: .05, n: Math.round(900 * f), pos: (_, h) => pr(h), vit: boule(8 * Math.sqrt(f)), vie: [.4, 1.4], taille: [.008, .025], couleur: k.c, force: 8, frein: 1.9, chute: -5, file: .045 });
      em(T, { duree: .06, n: Math.round(260 * f), pos: (_, h) => pr(h), vit: boule(4.5), vie: [.6, 1.7], taille: [.008, .02], couleur: k.c2, force: 8, frein: 1.5, chute: -2, file: .03 });
      em(T, { duree: .25, n: Math.round(46 * f), pos: (_, h) => pr(h), vit: h => [(h() - .5) * 2.2, .6 + 1.3 * h(), (h() - .5) * 2.2], vie: [.6, 1.5], taille: [.08, .22], couleur: genre === 'glace' ? [.42, .48, .66] : [.15, .12, .17], force: .8, frein: 1.4, chute: .3, opaque: .8, croit: 1.5 });
      em(T, { duree: .07, n: Math.round(70 * f), pos: (_, h) => [P.x + (h() - .5) * .8, .06, P.z + (h() - .5) * .8], vit: h => { const a = h() * 6.283, v = 5 * (.35 + .65 * h()); return [Math.cos(a) * v, 3 * h(), Math.sin(a) * v]; }, vie: [.7, 1.6], taille: [.07, .24], couleur: NEIGE, force: .5, frein: 2.4, chute: -2.4, opaque: .9, croit: 1.3 });
      (jets[genre] ??= new Eclats(cristaux, mats[genre])).jette({ t: T, n: Math.round(46 * f), pos: h => pr(h), vit: h => { const v = boule(5)(h); v[1] += 1.5; return v; }, taille: [.02, .09], graine: Math.round(T * 100) + 5, vie: 2.5, reel: 1 });
      anneaux.push({ t: T, d: .5, r: 1.7 * f, p: P0, c: k.c }, { t: T + .07, d: .6, r: 1.15 * f, p: P0, c: k.c2 }); sols.push({ t: T, d: .9, r: 4.5 * f, p: [P.x, P.z], c: k.c }); chocs.push({ t: T, f, P, c: k.c2 });
      if (qui && genre === 'feu') feux.push({ qui, a: T, b: T + 1.3 }); if (qui && genre !== 'feu') traits.push({ sorte: 'arcs', qui, a: T, b: T + .9, k, f: .8 }); };
    for (const [t, nom, o = {}] of q.effets ?? []) { const T = T0 + t, genre = o.genre ?? 'etoile', k = COULEURS[genre], f = borne(o.force ?? 1, .3, 1.8), d = o.duree;
      if (nom === 'impact') impact(T, ou(o.sur ?? o.en, T), genre, f, typeof o.sur === 'string' ? o.sur : null);
      else if (nom === 'projectile') { const dd = d ?? .35, a = Array.isArray(o.de) ? V3(...o.de) : points(s, o.de, T).mains.sort((u, v) => v.y - u.y)[0], b = ou(o.a, T + dd); traits.push({ sorte: 'boule', a: T, b: T + dd, A: a, B: b, k, f }); em(T, { duree: dd, n: Math.round(700 * f), pos: (x, h) => { const u = borne((x - T) / dd), c = a.clone().lerp(b, u); return [c.x + (h() - .5) * .12, c.y + (h() - .5) * .12, c.z + (h() - .5) * .12]; }, vit: boule(1.4), vie: [.25, .8], taille: [.007, .02], couleur: k.c, force: 7, frein: 1.5, chute: -.6, file: .03 }); impact(T + dd, b, genre, f, typeof o.a === 'string' ? o.a : null); }
      else if (nom === 'rayon') { const dd = d ?? .9, r = new Rayon(amb, k.c), u = { a: T, b: T + dd, de: o.de, vers: o.a, r, f, k }; r.g.visible = false; G.add(r.g); rayons.push(u); impact(T + .12, ou(o.a, T + .12), genre, f, typeof o.a === 'string' ? o.a : null); em(T + .15, { duree: Math.max(.1, dd - .15), n: Math.round(1300 * f), pos: (x, h) => { const c = ou(o.a, x); return [c.x + (h() - .5) * .3, c.y + (h() - .5) * .3, c.z + (h() - .5) * .3]; }, vit: boule(6), vie: [.3, .9], taille: [.007, .022], couleur: k.c, force: 8, frein: 2, chute: -4, file: .04 }); }
      else if (nom === 'charge') { const dd = d ?? .8; traits.push({ sorte: 'charge', qui: o.sur, a: T, b: T + dd, k, f }); em(T, { duree: dd, n: Math.round(420 * f), pos: (x, h) => { const c = points(s, o.sur, x).mains[0], a = h() * 6.283, r = .3 + .5 * h(); return [c.x + Math.cos(a) * r, c.y + (h() - .5) * .8, c.z + Math.sin(a) * r]; }, vit: h => [(h() - .5) * .5, .5 + h(), (h() - .5) * .5], vie: [.3, .7], taille: [.006, .016], couleur: k.c, force: 7, frein: 1, chute: .5, file: .02 }); }
      else if (nom === 'feu') { const dd = d ?? 1.2; feux.push({ qui: o.sur, a: T, b: T + dd }); em(T, { duree: dd, n: Math.round(700 * dd), pos: (x, h) => { const c = points(s, o.sur, x).torse; return [c.x + (h() - .5) * .6, c.y - .5 + h(), c.z + (h() - .5) * .4]; }, vit: h => [(h() - .5) * 1.1, .8 + 1.9 * h(), (h() - .5) * 1.1], vie: [.5, 1.4], taille: [.007, .02], couleur: COULEURS.feu.c, force: 7, frein: 1.1, chute: .5, file: .03 }); }
      else if (nom === 'eclairs') traits.push({ sorte: 'arcs', qui: o.sur, a: T, b: T + (d ?? 1), k, f });
      else if (nom === 'onde') { const c = ou(o.sur ?? o.en, T, 'sol'); sols.push({ t: T, d: 1.1, r: 8 * f, p: [c.x, c.z], c: k.c }, { t: T + .1, d: 1.4, r: 11 * f, p: [c.x, c.z], c: k.c.map(v => v * .5) }); chocs.push({ t: T, f: f * .7, P: V3(c.x, .6, c.z), c: k.c2 }); em(T, { duree: .07, n: Math.round(160 * f), pos: (_, h) => [c.x + (h() - .5) * .6, .06, c.z + (h() - .5) * .6], vit: h => { const a = h() * 6.283, v = 7 * (.4 + .6 * h()); return [Math.cos(a) * v, 3 * h(), Math.sin(a) * v]; }, vie: [.8, 1.9], taille: [.09, .3], couleur: NEIGE, force: .5, frein: 2.3, chute: -2, opaque: .9, croit: 1.3 }); }
      else if (nom === 'etincelles') { const c = ou(o.sur ?? o.en, T); em(T, { duree: d ?? 1, n: Math.round(300 * f * (d ?? 1)), pos: (_, h) => [c.x + (h() - .5) * 1.6, c.y - .8 + 1.8 * h(), c.z + (h() - .5) * 1.6], vit: h => [(h() - .5) * .3, .15 + .4 * h(), (h() - .5) * .3], vie: [.7, 1.8], taille: [.006, .016], couleur: k.c2, force: 6, frein: 1, chute: .1, file: .004 }); }
    }
    const part = E.d.length ? E.construit() : null; if (part) G.add(part); const An = anneaux.length ? new Anneaux(anneaux) : null; if (An) G.add(An.mesh); const On = sols.length ? ondes(amb, sols) : null; if (On) G.add(On.groupe); for (const j of Object.values(jets)) G.add(j.construit());
    const Tr = new Traits(1200), Fl = new Flammes(amb.uBrT, 160); G.add(Tr.mesh, Fl.mesh); const h0 = hasard(404), langues = Array.from({ length: 46 }, () => [h0(), h0(), h0(), h0()]), HAUT = V3(0, 1, 0);

    const cam = { mouvement: 'taille', ...(typeof q.camera === 'string' ? { mouvement: q.camera } : q.camera) }; choisir(CAMERAS, cam.mouvement, 'plan ' + p.id + ', caméra'); const sujet = cam.sur ?? s.noms[0]; if (!s.A[sujet]) throw new Error('plan ' + p.id + ' : caméra sur un acteur inconnu « ' + sujet + ' »'); const autre = s.noms.find(n => n !== sujet); if (cam.mouvement === 'epaule' && !autre) throw new Error('plan ' + p.id + ' : la caméra « epaule » demande deux acteurs');
    const camera = new THREE.PerspectiveCamera(42, cx.L / cx.H, .05, 900), gros = cam.mouvement === 'gros-plan'; let net = V3();
    return { scene, camera, pointNet: () => net, reglages: { sousImages: 10, obturateur: .30, ouverture: gros ? .012 : .006, halo: .6, seuil: 1.1, vignette: .4, grain: .02, contraste: .12, saturation: 1.06, exposition: aube ? 1.08 : 1.18, ...(aube ? { ombres: [.012, .004, .010], lumieres: [.02, .008, -.01] } : {}) },
      maj(t) {
        const T = T0 + t; for (const g of groupes) g.visible = g === G; amb.uT.value = T; amb.uBrT.value = T; if (amb.neige) amb.neige.value = T; amb.uAube.value = aube; amb.uOrage.value = orage; const al = (q.effets ?? []).find(e => e[1] === 'allume-sapin'); amb.uSapin.value = al ? t - al[0] : q.sapin === false ? -9 : 999; scene.environment = env[heure]; scene.environmentIntensity = aube ? 1.25 : 1.15;
        // caméra
        const c0 = calme(s, sujet, T), tous = s.noms.map(n => calme(s, n, T)), xs = tous.map(o => o.sol.x), zs = tous.map(o => o.sol.z), a2 = autre ? calme(s, autre, T).tete : null;
        const v = CAMERAS[cam.mouvement](borne(t / D), { ...c0, autre: a2, a: cx.L / cx.H, milieu: V3((Math.min(...xs) + Math.max(...xs)) / 2, 0, (Math.min(...zs) + Math.max(...zs)) / 2), etendue: Math.max(...xs) - Math.min(...xs) });
        if (cam.zoom) v.pos.sub(v.cible).multiplyScalar(1 / cam.zoom).add(v.cible); let sec = .003; for (const c of chocs) if (T > c.t) sec += .11 * c.f * Math.exp(-(T - c.t) * 5.5); v.pos.y = Math.max(.15, v.pos.y); const loin = Math.min(1, .2 + v.pos.distanceTo(v.cible) / 6);
        camera.fov = v.champ; camera.position.copy(v.pos).add(V3((Math.sin(T * 71) + Math.sin(T * 113 + 1)) * sec * .5 * loin, (Math.sin(T * 83 + 2) + Math.sin(T * 131)) * sec * .5 * loin, 0)); camera.up.set(0, 1, 0); camera.lookAt(v.cible); camera.rotateZ((cam.roulis ?? v.roulis ?? 0) + sec * .2 * Math.sin(T * 67)); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); net = ['large', 'face-a-face', 'grue', 'plongee', 'epaule'].includes(cam.mouvement) ? v.cible : c0.tete;
        // lumière : la clé éclaire toujours le visage du sujet, le contre-jour détache la silhouette
        const f = v.cible, dc = camera.position.clone().sub(f).setY(0).normalize(), cote = V3(dc.z, 0, -dc.x); if (cote.x > 0) cote.negate(); cle.position.copy(f).addScaledVector(dc, 9).addScaledVector(cote, 8).add(V3(0, 11, 0)); cle.target.position.set(f.x, 1, f.z); cle.target.updateMatrixWorld(); cle.color.set(aube ? '#fff0dc' : '#b4c6ff'); cle.intensity = (aube ? 2.7 : 2.3) * (q.lumiere ?? 1); appoint.position.copy(f).addScaledVector(dc, -9).addScaledVector(cote, -6).add(V3(0, 6, 0)); appoint.target.position.copy(f); appoint.target.updateMatrixWorld(); appoint.color.set(aube ? '#ffb48a' : '#7f86ff'); appoint.intensity = aube ? 1.0 : 1.3;
        // lueurs, traits, flammes (points mesurés avant de poser les corps pour de bon)
        Tr.debut(); Fl.debut(); const L = []; let brule = 0;
        for (const c of chocs) { const u = T - c.t; if (u >= 0 && u < .7) { const g = (1 - u / .7) ** 2; L.push([c.P.clone().add(V3(0, .2, .7)), c.c, 26 * c.f * g]); if (u < .22) Tr.halo(c.P, .9 * c.f, c.c, 1.6 * (1 - u / .22), .8); } }
        for (const o of traits) { if (T < o.a || T > o.b) continue; const u = (T - o.a) / (o.b - o.a);
          if (o.sorte === 'boule') { const a = o.A.clone().lerp(o.B, u), b = o.A.clone().lerp(o.B, Math.max(0, u - .25)); Tr.trait(b, a, .02, .13 * o.f, o.k.c, 5, 1); Tr.halo(a, .55 * o.f, o.k.c, 2, .7); L.push([a.clone().add(V3(0, .1, .4)), o.k.c, 16 * o.f]); }
          if (o.sorte === 'charge') { const g = cloche(u, 0, .7, .92, 1) * o.f; for (const m of points(s, o.qui, T).mains) { Tr.halo(m, .16 + .32 * g, o.k.c, .9 * g, .8); for (let i = 0; i < 10; i++) { const a = i * .628 + T * 9, r = .10 + .22 * g; Tr.trait(m.clone().add(V3(Math.cos(a) * r, Math.sin(a * 1.3) * r, Math.sin(a) * r)), m.clone().add(V3(Math.cos(a + .5) * r, Math.sin(a * 1.3 + .6) * r, Math.sin(a + .5) * r)), .003, .008, o.k.c, 6 * g); } L.push([m.clone().add(V3(0, .1, .35)), o.k.c, 3 * g]); } }
          if (o.sorte === 'arcs' && s.A[o.qui].type) { const g = Math.min(1, (1 - u) * 2) * o.f, w = points(s, o.qui, T).os, N = ['tete', 'mainG', 'torse', 'mainD', 'avantG', 'avantD', 'cuisseG', 'cuisseD']; for (let i = 0; i < 4; i++) { const h = hasard(Math.floor(T * 20) * 53 + i * 7), a = w[N[Math.floor(h() * 8)]].p.clone(), b = w[N[Math.floor(h() * 8)]].p.clone(); if (a.distanceTo(b) > .1) Tr.eclair(a.add(V3(0, .08, .1)), b.add(V3(0, 0, .1)), i + 20, T, { ampleur: .22, largeur: .008, couleur: o.k.c, force: 7 * g, branches: 1, n: 4 }); } } }
        for (const r of rayons) { const g = cloche(T, r.a, r.a + .10, r.b - .12, r.b); r.r.g.visible = g > .01; if (g <= .01) continue; const m = Array.isArray(r.de) ? [V3(...r.de)] : points(s, r.de, T).mains, a = m.reduce((u, w) => u.add(w), V3()).multiplyScalar(1 / m.length), b = ou(r.vers, T), e = a.clone().lerp(b, borne((T - r.a) / .11)); r.r.place(a, e, .085 * r.f, g * .55); Tr.halo(e, .7 * r.f, r.k.c2, 1.5 * g, .8); Tr.halo(a, .3, r.k.c, .5 * g, .3); L.push([e.clone().add(V3(0, .2, .6)), r.k.c2, 12 * g], [a.clone().add(V3(0, .1, .5)), r.k.c, 2.5 * g]); }
        for (const o of feux) { const g = cloche(T, o.a, o.a + .15, o.b - .35, o.b); if (g <= .01) continue; const a = s.A[o.qui]; if (!a.type) continue; brule = Math.max(brule, g); const w = points(s, o.qui, T).os, S = [['torse', 'cou'], ['dos', 'torse'], ['brasG', 'avantG'], ['avantG', 'mainG'], ['brasD', 'avantD'], ['avantD', 'mainD'], ['bassin', 'dos'], ['cuisseG', 'tibiaG'], ['cuisseD', 'tibiaD']], e = a.type === 'pere-noel' ? .24 : .13; langues.forEach(([x, y, z, r], i) => { const [m, n] = S[i % S.length], c = w[m].p.clone().lerp(w[n].p, x).add(V3((y - .5) * e * 2, 0, (z - .3) * e * 1.6)); Fl.met(c, (.10 + .13 * r) * g * (.85 + .15 * Math.sin(T * 13 + i)), r, .85 * g, HAUT); }); L.push([points(s, o.qui, T).torse.add(V3(0, .3, .8)), COULEURS.feu.c2, 9 * g * (.85 + .15 * Math.sin(T * 27))]); }
        Tr.fin(); Fl.fin(); L.sort((a, b) => b[2] - a[2]); pts.forEach((l, i) => { const o = L[i]; l.intensity = o ? Math.min(30, o[2]) : 0; if (o) { l.position.copy(o[0]); l.color.setRGB(...o[1]); } });
        if (part) E.uTr.value = T; An?.maj(T); On?.maj(T); for (const j of Object.values(jets)) j.maj(T);
        // corps
        for (const type in C) { const c = C[type], a = acteurDe(s, type); c.groupe.visible = !!a; if (!a) continue; c.entier(T, s); c.tissu(T); const e = poseDe(type, T, s).e[0]; c.uFeu.value = e * (.8 + .2 * Math.sin(T * 13)); for (const y of c.yeux ?? []) { y.userData.uFeu.value = type === 'pere-noel' ? e * .3 : .35 + e * .55; if (type !== 'pere-noel') y.userData.uTeinte.value.set('#a24dff'); } }
        for (const [m, o] of libres) { const a = Object.values(s.A).find(x => x.module === m); o.groupe.visible = !!a; if (!a) continue; const r = a.root(t); o.groupe.position.set(r.x, 0, r.z); o.groupe.rotation.y = r.cap; o.maj?.(T, { t, distance: r.d, coup: a.coups.filter(c => t > c.t).map(c => t - c.t).at(-1) ?? null }); }
      } };
  } };
}
