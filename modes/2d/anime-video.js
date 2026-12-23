// Données communes aux essais anime (lu par Node et par la page) : durée, format, bande-son.
const son = [
  [0, 'nappe', { notes: ['E2', 'B2', 'E3'], duree: 1.2, attaque: .05, brillance: 1000, volume: .28 }],
  ...Array.from({ length: 9 }, (_, i) => [i * .133, 'cordes', { note: ['E3', 'B3', 'E4', 'G4', 'F#4', 'E4', 'B3', 'G4', 'B4'][i], volume: .32, pan: i % 2 ? .4 : -.4 }]),
  ...[0, .267, .533, .8, 1.067].map((t, i) => [t, 'tambour', { volume: .3, claque: .6, graine: 61 + i }]),
  [1.18, 'cuivres', { notes: ['E3', 'B3', 'G4'], duree: .35, volume: .4, eclat: 2600 }], [1.2, 'montee', { duree: .92, bas: 90, haut: 900, volume: .4 }], [1.35, 'foudre', { duree: .5, volume: .25 }],
  [1.95, 'souffle', { duree: .24, volume: .5 }], [2.167, 'deflagration', { duree: 1.5, volume: .6 }], [2.167, 'impact', { volume: .5 }], [2.25, 'glace', { duree: 1.2, volume: .4 }], [2.2, 'foudre', { duree: .7, volume: .3 }],
  [2.4, 'choeur', { notes: ['E3', 'B3', 'E4', 'G4'], duree: .8, attaque: .15, chute: .4, volume: .3 }], [2.4, 'cuivres', { notes: ['E2', 'E3', 'B3'], duree: .9, chute: .3, volume: .4 }],
];
export const essaiAnime = (lettre, nom) => ({ id: 'test-anime-' + lettre, titre: 'Essai anime ' + lettre.toUpperCase() + ' : ' + nom, largeur: 1080, hauteur: 1920, ips: 30, duree: 3.7,
  plans: [{ id: 'action', module: 'plans/action.js', debut: 0, fin: 3.8 }], textes: [], son, publication: { titre: 'Essai anime ' + lettre.toUpperCase(), description: 'Essai de style, non destiné à la publication.', hashtags: ['anime'] } });
