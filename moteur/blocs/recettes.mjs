// Montages de départ complets (nouveau --style 3d|anime --duree N) : un film qui marche déjà, à adapter à l'histoire.
const r = x => Math.round(x * 100) / 100;
const N = (jeu, o = {}) => ({ type: 'pere-noel', place: [1.5, 0], jeu, ...o }), S = (jeu, o = {}) => ({ type: 'sorcier-glace', place: [-1.6, 0], jeu, ...o });
const PLANS_3D = {
  debut: [['arrivee', D => ({ heure: 'orage', acteurs: { mechant: S([[0, 'atterrit'], [r(D * .6), 'menace']]) }, camera: { mouvement: 'contre-plongee', sur: 'mechant' }, effets: [[.1, 'onde', { sur: 'mechant', genre: 'magie' }], [r(D * .55), 'eclairs', { sur: 'mechant', genre: 'magie', duree: r(D * .4) }]] })]],
  suite: [
    ['face-a-face', D => ({ acteurs: { heros: N([[0, 'heros'], [r(D * .5), 'garde']]), mechant: S([[0, 'menace']]) }, camera: 'large', effets: [] })],
    ['attaque', D => ({ acteurs: { heros: N([[0, 'garde']]), mechant: S([[0, 'arme'], [r(D * .3), 'frappe']]) }, camera: 'face-a-face', effets: [[r(D * .3), 'projectile', { de: 'mechant', a: 'heros', genre: 'glace' }]] })],
    ['charge', D => ({ acteurs: { heros: N([[0, 'garde'], [r(D * .35), 'charge']]), mechant: S([[0, 'menace']]) }, camera: { mouvement: 'taille', sur: 'heros' }, effets: [[r(D * .2), 'charge', { sur: 'heros', genre: 'etoile', duree: r(D * .75) }]] })],
    ['rayon', D => ({ acteurs: { heros: N([[0, 'charge'], [r(D * .2), 'tir']]), mechant: S([[0, 'garde']]) }, camera: 'face-a-face', effets: [[r(D * .2), 'rayon', { de: 'heros', a: 'mechant', genre: 'etoile', duree: r(D * .55) }]] })],
    ['brule', D => ({ acteurs: { mechant: S([[0, 'touche-fort'], [r(D * .75), 'rage']]) }, camera: { mouvement: 'pied', sur: 'mechant' }, effets: [[0, 'feu', { sur: 'mechant', duree: r(D * .75) }], [r(D * .75), 'onde', { sur: 'mechant', genre: 'magie' }]] })],
    ['colere', D => ({ heure: 'orage', acteurs: { mechant: S([[0, 'menace'], [r(D * .4), 'leve']]) }, camera: { mouvement: 'contre-plongee', sur: 'mechant' }, effets: [[r(D * .2), 'charge', { sur: 'mechant', genre: 'magie', duree: r(D * .75) }], [r(D * .3), 'eclairs', { sur: 'mechant', genre: 'magie', duree: r(D * .6) }]] })],
    ['riposte', D => ({ acteurs: { heros: N([[0, 'arme'], [r(D * .3), 'frappe']]), mechant: S([[0, 'garde']]) }, camera: { mouvement: 'epaule', sur: 'heros' }, effets: [[r(D * .3), 'projectile', { de: 'heros', a: 'mechant', genre: 'feu', force: 1.3 }]] })],
  ],
  fin: [
    ['chute', D => ({ acteurs: { mechant: S([[0, 'touche-fort'], [r(D * .45), 'a-terre']]) }, camera: { mouvement: 'plongee', sur: 'mechant' }, effets: [[.12, 'impact', { sur: 'mechant', genre: 'etoile', force: 1.6, reaction: false }]] })],
    ['paix', D => ({ heure: 'aube', acteurs: { heros: N([[0, 'contemple']], { place: [.3, .5], regarde: 'camera' }) }, camera: { mouvement: 'gros-plan', sur: 'heros' }, effets: [[.2, 'etincelles', { sur: 'heros', genre: 'etoile', duree: r(D * .8) }]] })],
    ['sapin', D => ({ heure: 'aube', acteurs: { heros: N([[0, 'heros']], { place: [0, 0], regarde: 'fond' }) }, camera: 'grue', effets: [[r(D * .2), 'allume-sapin']] })],
  ],
};
const PLANS_ANIME = {
  debut: [['course', () => ({ action: 'course' })]],
  suite: [['visage', () => ({ action: 'visage' })], ['frappe', D => ({ action: 'frappe', impact: r(Math.min(.6, D * .3)) })], ['garde', () => ({ action: 'pose', pose: 'arme' })], ['course-visage', () => ({ action: 'course', camera: 'gros-plan' })]],
  fin: [['finale', () => ({ action: 'pose', pose: 'attente' })]],
};
export function recette(style, duree) {
  const P = style === 'anime' ? PLANS_ANIME : PLANS_3D, n = Math.max(3, Math.round(duree / (style === 'anime' ? 2 : 2.4))), fin = P.fin.slice(-Math.max(1, Math.min(P.fin.length, n - 2))), L = [P.debut[0]];
  for (let i = 0; L.length < n - fin.length; i++) L.push(P.suite[i % P.suite.length]); L.push(...fin);
  const vus = {}, im = Math.round(duree * 30), bornes = L.map((_, i) => Math.round(im * i / L.length)).concat(im);
  return L.map(([nom, f], i) => { vus[nom] = (vus[nom] ?? 0) + 1; const debut = bornes[i] / 30, finP = bornes[i + 1] / 30; return { id: vus[nom] > 1 ? nom + '-' + vus[nom] : nom, bloc: style === 'anime' ? 'anime' : '3d', debut: Number(debut.toFixed(4)), fin: Number(finP.toFixed(4)), parametres: f(finP - debut) }; });
}
const ecrire = o => JSON.stringify(o).replace(/"([a-zA-Z_]\w*)":/g, '$1: ').replace(/","/g, '", "').replace(/,(?=[\[{a-z])/g, ', ').replace(/"/g, "'");
export const sourceRecette = ({ id, titre, l, h, style, duree }) => `// Données seulement. Vocabulaire et réglages : moteur/blocs/INDEX.md. Les temps des poses et des effets sont comptés depuis le début de leur plan.
export default {
  id: '${id}', titre: ${JSON.stringify(titre)}, largeur: ${l}, hauteur: ${h}, ips: 30, duree: ${duree}, dureeDemandee: ${duree},
  musique: ${style === 'anime' ? "'aventure'" : ecrire(duree > 9 ? [[0, r(duree * .75), 'combat'], [r(duree * .75), duree, 'feerie']] : 'combat')}, // combat, menace, aventure, feerie, calme
  plans: [
${recette(style, duree).map(p => '    ' + ecrire(p) + ',').join('\n')}
  ],
  // Exemple : { debut: 0, fin: 2.4, y: .13, style: 'titre', contenu: 'Il est\\n*revenu*' }
  textes: [],
  son: [], // bruitages en plus ; ceux des effets et la musique sont automatiques
  publication: { titre: ${JSON.stringify(titre)}, description: '', hashtags: ['animation3D'] },
};
`;
