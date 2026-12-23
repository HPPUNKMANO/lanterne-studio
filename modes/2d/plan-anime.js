// Plan anime piloté par des données (bloc: 'anime') : décor 3D peint, héros et effets dessinés en 2D (essai B). Mode d'emploi : moteur/blocs/INDEX.md.
import * as THREE from 'three';
import { mix, doux, sortie, borne } from '../../moteur/outils.js';
import { PAL, T as TC, choregraphie, secousse, pose, POSES, course, basPieds } from './anime.js';
import { commun, PersoDessine, Effets, REGLAGES, majCommun, decor3D } from './anime-scene.js';
import { ACTIONS_ANIME, choisir } from '../../moteur/blocs/noms.js';

const TENUES = { attente: { dos: 4, tete: 2, cuisse: [-12, 16], genou: [8, 14], bras: [-14, 12], coude: [28, 24], energie: .35, traine: [300, 150] }, ...POSES };
let unique = null;
export async function creer(ctx) {
  const m = unique ??= (() => { const c = ctx.video.couleursAnime ?? {}; for (const k in c) { if (!(k in PAL)) throw new Error('couleursAnime : « ' + k + ' » inconnu. Choix possibles : ' + Object.keys(PAL).join(', ')); PAL[k] = c[k]; }
    const scene = new THREE.Scene(), U = commun(), decor = decor3D(U, scene), perso = new PersoDessine(U), fx = new Effets(U, scene, false, true); scene.add(perso.mesh, perso.ombre); return { scene, U, decor, perso, fx }; })();
  const { scene, U, decor, perso, fx } = m, p = ctx.plan, q = { action: 'course', ...p.parametres }, D = p.fin - p.debut, camera = new THREE.PerspectiveCamera(40, ctx.L / ctx.H, .05, 300);
  choisir(ACTIONS_ANIME, q.action, 'plan ' + p.id + ', action'); if (q.action === 'pose') choisir(TENUES, q.pose ?? 'attente', 'plan ' + p.id + ', pose');
  if (q.action === 'course' && D > 4) throw new Error('plan ' + p.id + ' : une course dure 4 s au plus (le décor s\'arrête), coupe-la en deux plans');
  const impact = q.impact ?? Math.min(.6, D * .3); if (q.action === 'frappe' && (impact < .2 || impact > D - .4)) throw new Error('plan ' + p.id + ' : impact entre 0.2 s et ' + (D - .4).toFixed(1) + ' s');
  const serre = q.camera === 'gros-plan' || q.action === 'visage';
  const etat = t => { const im = Math.floor(t * 30 + .5), tq = Math.floor(im / 2) / 15, n = Math.round(tq * 15);
    if (q.action === 'frappe') { const E = choregraphie(Math.max(TC.frappe, TC.choc + t - impact)); if (TC.choc + t - impact < TC.frappe) { E.n = n + 900; E.P.vent = tq * 5; E.P.cle = 'f' + n; } return E; }
    let P, x; if (q.action === 'course') { const i = n % 8, j = (n + 4) % 8; P = pose({ dos: 27, tete: 6 + 2 * (n % 2), cuisse: [course.cuisse[i], course.cuisse[j]], genou: [course.genou[i], course.genou[j]], bras: [-58 + 6 * Math.sin(n * 1.57), 52 * Math.cos(j * .785 + Math.PI)], coude: [16, 82], saut: [0, 0, 16, 34][i % 4], energie: Math.min(1, .35 + .4 * t), traine: [500, 100] }); x = -20 + 7.5 * t; }
    else { P = pose({ ...(q.action === 'visage' ? POSES.charge : TENUES[q.pose ?? 'attente']) }); if (q.action === 'visage') P.yeux = tq < D * .4 ? .42 : .92; else P.dos += 1.2 * Math.sin(tq * 3); if (q.cri) P.cri = q.cri; x = q.x ?? -8; }
    P.vent = tq * 5; P.graine = 11 + n; P.cle = q.action + (q.pose ?? '') + n; return { plan: q.action === 'course' ? 0 : 1, P, x, y: (basPieds(P) + P.saut) / 500, age: -1, imp: 0, n, tq, im }; };
  return { scene, camera, reglages: { ...REGLAGES, exposition: 1 }, maj(t) {
    const E = etat(t), k = borne(t / D), s = q.action === 'frappe' ? secousse(TC.choc + t - impact) : [0, 0]; majCommun(U, E); decor.maj(E); let cx, cy, d, az, el, r;
    if (q.action === 'frappe') { const u = TC.choc + t - impact, av = u < TC.choc, b = sortie((u - TC.choc) / 1.35), a0 = borne(t / Math.max(.1, impact)); cx = av ? E.x + .85 : mix(.66, .42, b); cy = mix(1.05, 1.4, b); d = av ? mix(6.6, 6, a0) : mix(4.8, 6.6, b); az = mix(-.32, .46, av ? 0 : b); el = mix(.7, .42, b); r = mix(-.10, .09, b); }
    else if (serre) { const e = sortie(k); cx = E.x + .18; cy = E.y + mix(.52, .58, e); d = mix(1.8, 1.25, e); az = mix(.3, .06, e); el = cy - .1; r = mix(.12, .03, e); }
    else if (q.action === 'course') { const e = doux(0, 1, k); cx = E.x + mix(-.1, .1, e); cy = mix(.95, 1.05, e); d = mix(6.4, 4.3, e); az = mix(.62, -.18, e); el = mix(.35, .9, e); r = mix(-.10, .04, e); }
    else { const e = doux(0, 1, k); cx = E.x + .1; cy = mix(1.05, 1.2, e); d = mix(5.6, 4.0, e); az = mix(.4, -.1, e); el = mix(.4, .8, e); r = mix(-.05, .03, e); }
    camera.position.set(cx + Math.sin(az) * d + s[0], el + s[1], Math.cos(az) * d); camera.up.set(Math.sin(r) * Math.cos(az), Math.cos(r), 0); camera.lookAt(cx + s[0], cy + s[1], 0); camera.updateMatrixWorld();
    perso.maj(E, serre); perso.poser(E.x, E.y, 0, az * .8); fx.mesh.quaternion.copy(camera.quaternion); fx.mesh.position.set(1.15 - Math.sin(az) * .8, 1.15, -Math.cos(az) * .8); fx.maj(E, [.58, .5]); fx.plein.visible = q.action !== 'pose' && q.lignes !== false;
  } };
}
