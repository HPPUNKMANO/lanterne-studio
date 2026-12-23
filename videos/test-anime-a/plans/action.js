// Essai A : 2D pur. Banc-titre : calques peints à plusieurs profondeurs, caméra sans rotation autour du sujet.
import * as THREE from 'three';
import { hasard, mix, doux, sortie } from 'lanterne/outils.js';
import { PAL, HERBE, ROCHE, T, CONTACT, choregraphie, secousse, peindreCiel, piece, lisse, plume } from 'lanterne/anime.js';
import { commun, Toile, matToile, panneau, PersoDessine, Effets, REGLAGES, majCommun } from 'lanterne/anime-scene.js';

export async function creer(ctx) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, ctx.L / ctx.H, .05, 300), U = commun();
  const calque = (l, h, px, z, x, y, ordre, dessin, o) => { const t = new Toile(px, Math.round(px * h / l)).dessiner(1, dessin), m = panneau(l, h, matToile(U, t.tex, { profondeur: false, ...o }), ordre); m.position.set(x, y, z); scene.add(m); return m; };
  const brins = (x, r, x0, y0, h, n, c) => { x.fillStyle = c; for (let i = 0; i < n; i++) { const a = x0 + (r() - .5) * h * 1.6, k = h * (.5 + .6 * r()), b = (r() - .7) * h * .7; x.beginPath(); x.moveTo(a - h * .06, y0); x.quadraticCurveTo(a, y0 - k * .5, a + b, y0 - k); x.quadraticCurveTo(a + h * .05, y0 - k * .4, a + h * .07, y0); x.fill(); } };
  calque(120, 60, 3072, -70, -4, 20, 0, peindreCiel, { fond: 1 });
  calque(90, 14, 3072, -45, -4, 3.4, 1, (x, l, h) => { const r = hasard(3); for (const [c, o, y0, a] of [['#a4d3e2', '#83b6d6', .38, .2], ['#7fc4bd', '#5a9fb4', .55, .16]]) { const p = [[0, h, 1]]; for (let i = 0; i <= 26; i++) p.push([l * i / 26, h * (y0 + a * (r() - .5) * 2)]); p.push([l, h, 1]); piece(x, lisse(p), [c, o], { lw: 0, d: [26, 30] }); } }, { fond: 1 });
  const ruine = (x, r, cx, bas, w, H) => { const p = lisse([[cx - w, bas, 1], [cx - w * .86, bas - H, 1], [cx - w * .2, bas - H - w * .4 * r(), 1], [cx + w * .3, bas - H + w * .3 * r(), 1], [cx + w * .86, bas - H, 1], [cx + w, bas, 1]]); piece(x, p, ROCHE, { lw: 4, d: [w * .75, -4] }); for (const k of [-.4, .05, .5]) plume(x, [[cx + w * k, bas - H * .95], [cx + w * k, bas - H * .5], [cx + w * k * 1.05, bas - 8]], 4, '#8b84b0'); for (const y of [0, H]) piece(x, lisse([[cx - w * 1.35, bas - y, 1], [cx - w * 1.3, bas - y - w * .5, 1], [cx + w * 1.3, bas - y - w * .5, 1], [cx + w * 1.35, bas - y, 1]]), ROCHE, { lw: 4, d: [w * 1.1, -5] }); };
  calque(40, 10, 4096, -9, -4, 4.4, 2, (x, l, h) => { const r = hasard(12); x.fillStyle = HERBE[1]; x.fillRect(0, h * .9, l, h); for (let i = 0; i < 13; i++) ruine(x, r, l * (i + .2 + .5 * r()) / 13, h * .93, 30 + 16 * r(), h * (.16 + .45 * r())); for (let i = 0; i < 240; i++) brins(x, r, l * i / 240, h * .95, 34, 4, HERBE[1 + i % 2]); }, { fond: 0 });
  calque(60, 12, 16, -9, -4, -5.8, 2, (x, l, h) => { x.fillStyle = HERBE[1]; x.fillRect(0, 0, l, h); }, { fond: 1 });
  // sol : touches de peinture qui s'agrandissent vers le bas, chemin clair sous les pieds
  calque(34, 5, 4096, -.6, -5, -1.35, 3, (x, l, h) => { const r = hasard(21), g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, HERBE[1]); g.addColorStop(.12, HERBE[2]); g.addColorStop(.6, HERBE[1]); g.addColorStop(1, HERBE[0]); x.fillStyle = g; x.fillRect(0, h * .05, l, h);
    for (let i = 0; i < 500; i++) { const v = r() ** 1.5, y = h * (.06 + .94 * v), w = 30 + 240 * v; x.globalAlpha = .55; x.fillStyle = HERBE[Math.floor(r() * 4)]; x.beginPath(); x.ellipse(r() * l, y, w, 2 + 13 * v, 0, 0, 7); x.fill(); } x.globalAlpha = 1;
    const p = [], q = []; for (let i = 0; i <= 60; i++) { p.push([l * i / 60, h * (.185 + .018 * r())]); q.push([l * i / 60, h * (.40 + .03 * r())]); } piece(x, lisse([...p, ...q.reverse()]), ['#f0d8b6', '#cba48f'], { lw: 0, d: [0, -12] });
    for (let i = 0; i < 160; i++) { const y = h * (.21 + .17 * r()), a = r() * l, w = 12 + 60 * r(); plume(x, [[a, y], [a + w, y + 2], [a + w * 2, y]], 5, '#c39a86'); }
    for (let i = 0; i < 300; i++) brins(x, r, l * i / 300, h * (.19 + .01 * r()), 36, 4, HERBE[i % 3 + 1]); for (let i = 0; i < 380; i++) brins(x, r, l * r(), h * (.43 + .5 * r()), 60, 4, HERBE[i % 4]); }, { fond: 1 });
  // cible de cristal
  const cible = calque(3, 4, 900, -.05, CONTACT[0] + .72, 1.8, 6, (x, l, h) => { const C = (cx, w, H, a, c) => { x.save(); x.translate(cx, h * .955); x.rotate(a); const F = [[-w, 0, 1], [-w * .8, -H, 1], [-w * .1, -H - w * 1.3, 1], [w * .7, -H + w * .1, 1], [w, 0, 1]]; piece(x, lisse(F), c, { lw: 7, d: [0, 0] }); x.fillStyle = PAL.cristal[1]; x.fill(lisse([[-w, 0, 1], [-w * .8, -H, 1], [-w * .1, -H - w * 1.3, 1], [-w * .3, -H + w * .3, 1], [-w * .35, 0, 1]])); x.fillStyle = '#9a72d6'; x.fill(lisse([[w * .35, 0, 1], [w * .3, -H + w * .5, 1], [w * .7, -H + w * .1, 1], [w, 0, 1]])); plume(x, [[-w * .3, -H * .9], [w * .1, -H * .7], [-w * .1, -H * .45], [w * .25, -H * .2]], 13, PAL.veine); x.restore(); }; C(l * .66, 100, 520, .2, ['#4f3285', '']); C(l * .26, 80, 400, -.24, ['#4f3285', '']); C(l * .45, 150, 860, .03, ['#5f3d9c', '']); C(l * .72, 70, 260, .4, ['#5f3d9c', '']); });
  const avant = calque(40, 2.2, 4096, 1.7, -4, -.55, 70, (x, l, h) => { const r = hasard(31); for (let i = 0; i < 170; i++) if (r() > .35) brins(x, r, l * i / 170, h * 1.02, h * .62 * (.5 + r() * .5), 6, ['#123f4c', '#1b5a57', '#0e3044'][i % 3]); });
  const perso = new PersoDessine(U), fx = new Effets(U, scene, true); perso.mesh.material.depthTest = perso.ombre.material.depthTest = false; perso.ombre.renderOrder = 5; scene.add(perso.mesh, perso.ombre);
  return { scene, camera, reglages: REGLAGES, maj(t) {
    const E = choregraphie(t), s = secousse(t); majCommun(U, E); perso.maj(E, E.plan === 1); perso.poser(E.x, E.y); cible.visible = E.plan === 2 && (E.age < 0 || E.imp > 0); avant.visible = !E.imp && E.plan !== 1;
    let x, y, d, roulis;
    if (E.plan === 0) { const k = t / T.visage; x = -16 + 7.5 * t + mix(-.35, .12, k); y = mix(.72, 1.02, k); d = mix(6.2, 4.3, k); roulis = mix(-.09, .05, k); }
    else if (E.plan === 1) { const k = sortie((t - T.visage) / .7); x = E.x + mix(.16, .2, k); y = E.y + mix(.52, .58, k); d = mix(1.75, 1.22, k); roulis = mix(.12, .03, k); }
    else { const a = t - T.frappe, b = sortie((t - T.choc) / 1.3); x = t < T.choc ? E.x + .85 : mix(.66, .42, b); y = mix(1.05, 1.4, b); d = t < T.choc ? 6 : mix(4.8, 6.9, b); roulis = mix(-.10, .10, b); }
    camera.position.set(x + s[0], y + s[1], d); camera.rotation.set(0, 0, roulis); camera.updateMatrixWorld(); fx.maj(E, [.6, .5]);
  } };
}
