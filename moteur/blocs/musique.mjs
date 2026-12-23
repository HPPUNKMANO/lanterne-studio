// Bande-son automatique : v.musique (thèmes) et bruitages déduits des effets des plans à blocs. Données seulement, lues par Node.
import { THEMES, choisir } from './noms.js';
const GAMME = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], note = m => GAMME[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1), MIN = [0, 3, 7], MAJ = [0, 4, 7];
// tempo (noires par minute), accords [fondamentale MIDI, qualité], caractère
const PARTITIONS = {
  combat: { bpm: 132, accords: [[50, MIN], [46, MAJ], [43, MIN], [45, MAJ]], cordes: .20, tambour: .34, cuivres: .20, nappe: .12, choeur: .10 },
  menace: { bpm: 84, accords: [[50, MIN], [51, MAJ], [50, MIN], [44, MAJ]], cordes: .09, tambour: .22, cuivres: .13, nappe: .22, choeur: .14 },
  aventure: { bpm: 116, accords: [[48, MAJ], [55, MAJ], [57, MIN], [53, MAJ]], cordes: .18, tambour: .22, cuivres: .20, nappe: .14, choeur: 0 },
  feerie: { bpm: 96, accords: [[53, MAJ], [57, MIN], [58, MAJ], [48, MAJ]], cordes: .08, tambour: 0, cuivres: 0, nappe: .22, choeur: .10, cloches: .16, grelots: .10 },
  calme: { bpm: 72, accords: [[53, MAJ], [50, MIN], [58, MAJ], [48, MAJ]], cordes: 0, tambour: 0, cuivres: 0, nappe: .30, choeur: .06, lame: .16 },
};
export function musique(v) {
  const S = [], blocs = !v.musique ? [] : typeof v.musique === 'string' ? [[0, v.duree, v.musique]] : v.musique;
  for (const [a, b, nom] of blocs) { choisir(THEMES, nom, 'musique, thème'); if (!(b > a) || b > v.duree + .01) throw new Error('musique : passage ' + a + ' → ' + b + ' s impossible (vidéo de ' + v.duree + ' s)');
    const P = PARTITIONS[nom], n = 60 / P.bpm, mes = n * 4, N = Math.max(1, Math.round((b - a) / mes)), M = (b - a) / N, q = M / 4; // mesures ajustées pour tomber juste sur la coupe
    for (let i = 0; i < N; i++) { const t = a + i * M, [f, ac] = P.accords[i % 4], acc = ac.map(x => note(f + 12 + x)), der = i === N - 1, f0 = Math.min(1, .75 + i * .08);
      if (P.nappe) S.push([t, 'nappe', { notes: [note(f - 12), note(f), ...acc.slice(1)], duree: M * .95, attaque: i ? .2 : .06, chute: .6, brillance: nom === 'menace' ? 650 : 1000, volume: P.nappe }]);
      if (P.choeur && i % 2) S.push([t, 'choeur', { notes: acc, duree: M * .8, attaque: .3, chute: .5, volume: P.choeur * f0 }]);
      if (P.cordes) for (let k = 0; k < 16; k++) S.push([t + k * q / 4, 'cordes', { note: note(f + (k % 8 === 6 ? 12 : 0) + [0, ac[2], 12, ac[2], ac[1] + 12, ac[2], 12, ac[2]][k % 8]), volume: P.cordes * f0 * (k % 4 ? .75 : 1), pan: k % 2 ? .4 : -.4 }]);
      if (P.tambour) for (const [k, g] of nom === 'menace' ? [[0, 1], [1.5, .5]] : [[0, 1], [1, .5], [1.5, .7], [2, .9], [3, .6], [3.5, .8]]) S.push([t + k * q, 'tambour', { volume: P.tambour * g * f0, claque: .45, graine: 61 + i }]);
      if (P.cuivres && (i % 2 === 0 || der)) S.push([t, 'cuivres', { notes: [note(f), acc[0], acc[2]], duree: q * 1.4, volume: P.cuivres * f0, eclat: 2400 }]);
      if (P.cloches) for (const [k, x] of [[0, 2], [1, 1], [2, 0], [2.5, 1], [3, 2]]) S.push([t + k * q, 'cloche', { note: note(f + 24 + ac[x]), duree: 1.6, volume: P.cloches }]);
      if (P.grelots) for (let k = 0; k < 8; k++) S.push([t + k * q / 2, 'grelots', { graine: 91 + k, volume: P.grelots * (k % 2 ? .6 : 1) }]);
      if (P.lame) for (const [k, x] of [[0, 0], [1.5, 1], [3, 2]]) S.push([t + k * q, 'lame', { note: note(f + 24 + ac[x]), volume: P.lame, pan: x * .3 - .3 }]); } }
  return S;
}
export function bruitages(v) {
  const S = [], j = (t, n, o) => { if (t < v.duree - .05) S.push([Math.max(0, t), n, o]); };
  const choc = (t, g, f = 1) => { j(t, 'impact', { volume: .55 * f }); j(t, 'deflagration', { duree: 1.3, volume: .42 * f, graine: 131 + Math.round(t * 10) }); if (g === 'glace') j(t, 'glace', { duree: 1.2, volume: .5 * f }); if (g === 'magie') j(t, 'foudre', { duree: .6, volume: .32 * f }); if (g === 'feu') j(t, 'crepite', { duree: 1.3, volume: .4 * f }); if (g === 'etoile') j(t, 'cloche', { note: 'D6', duree: 1.4, volume: .16 * f }); };
  v.plans.forEach((p, i) => { const q = p.parametres ?? {}, D = p.fin - p.debut; if (!p.bloc) return; if (i && q.transitionSon !== false) j(p.debut - .12, 'souffle', { duree: .28, volume: .12, graine: 3 + i });
    if (p.bloc === 'anime' && q.action === 'frappe') { const t = p.debut + (q.impact ?? Math.min(.6, D * .3)); j(t - .5, 'montee', { duree: .5, bas: 90, haut: 900, volume: .3 }); choc(t, 'magie', 1.1); } if (p.bloc === 'anime' && q.action === 'course') for (let t = 0; t < D; t += .267) j(p.debut + t, 'tambour', { volume: .14, claque: .8, f0: 160, f1: 80, duree: .2, graine: 70 }); if (p.bloc === 'anime' && q.action === 'visage') j(p.debut + .1, 'montee', { duree: D - .1, bas: 70, haut: 520, volume: .22 });
    for (const [t0, nom, o = {}] of q.effets ?? []) { const t = p.debut + t0, g = o.genre ?? 'etoile', f = Math.min(1.6, o.force ?? 1);
      if (nom === 'impact') choc(t, g, f); else if (nom === 'projectile') { const d = o.duree ?? .35; j(t - .05, 'souffle', { duree: d + .1, volume: .4 }); choc(t + d, g, f); } else if (nom === 'rayon') { const d = o.duree ?? .9; j(t, 'rayon', { duree: d, volume: .28 }); choc(t + .12, g, .8 * f); }
      else if (nom === 'charge') j(t, 'montee', { duree: o.duree ?? .8, bas: 80, haut: 700, volume: .34 }); else if (nom === 'feu') j(t, 'crepite', { duree: o.duree ?? 1.2, volume: .5 }); else if (nom === 'eclairs') j(t, 'foudre', { duree: o.duree ?? 1, volume: .3 }); else if (nom === 'onde') { j(t, 'impact', { volume: .6 * f }); j(t, 'deflagration', { duree: 1.6, volume: .35 * f }); } else if (nom === 'etincelles') j(t, 'grelots', { duree: .5, volume: .2 }); else if (nom === 'allume-sapin') ['F5', 'A5', 'C6', 'F6'].forEach((n, k) => j(t + k * .13, 'cloche', { note: n, duree: 1.8, volume: .2 })); } });
  return S;
}
export const piste = v => [...musique(v), ...(v.bruitagesAuto === false ? [] : bruitages(v)), ...(v.son ?? [])];
