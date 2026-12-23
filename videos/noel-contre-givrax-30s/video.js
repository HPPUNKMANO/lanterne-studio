// La nuit de Givrax : duel entre le Père Noël et un sorcier de glace noire. 100 % 3D, sans texte ni parole.
import { son } from './plans/partition.js';
import { ORDRE, debuts, DUREE } from './plans/montage.js';
export default {
  id: 'noel-contre-givrax-30s', titre: 'La nuit de Givrax (30 s)', largeur: 1080, hauteur: 1920, ips: 30, duree: DUREE,
  plans: ORDRE.map(([id], i) => ({ id, module: 'plans/combat.js', debut: debuts[id], fin: i + 1 < ORDRE.length ? debuts[ORDRE[i + 1][0]] : DUREE + .1, parametres: { plan: id } })),
  textes: [], son,
  publication: {
    titre: 'Le Père Noël affronte le sorcier de glace noire ❄️⚡',
    description: 'Une nuit, Givrax tombe du ciel et éteint tout un village. Bois de cristal, griffes de glace, ombre violette : personne n’ose l’affronter. Sauf un vieux monsieur en manteau rouge, qui garde une étoile au creux du poing.\nPersonnages, décors, musique et bruitages entièrement fabriqués par code, en 3D.\nTu es #TeamNoël ou #TeamGivrax ?',
    hashtags: ['noel', 'perenoel', 'animation3D', 'combat', 'fantastique', 'hiver', 'threejs'],
  },
};
