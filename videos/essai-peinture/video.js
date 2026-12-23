// Essai 2D peint : la lettre emportée par le vent. Données seulement.
export default {
  id: 'essai-peinture', titre: 'Essai 2D peint : la lettre et le vent', largeur: 1080, hauteur: 1920, ips: 30, duree: 10,
  plans: [{ id: 'film', module: 'plans/film.js', debut: 0, fin: 10.1 }],
  textes: [],
  son: [
    [0, 'vagues', { duree: 10, volume: .25 }], [0, 'nappe', { notes: ['D3', 'A3', 'F#4'], duree: 4.6, volume: .45 }], [4.6, 'nappe', { notes: ['B2', 'F#3', 'D4'], duree: 2, volume: .45 }],
    [6.4, 'nappe', { notes: ['G2', 'D3', 'B3', 'A4'], duree: 3.6, volume: .5 }], [1.05, 'souffle', { duree: 1.1, volume: .7 }], [5.9, 'souffle', { duree: 1.3, volume: .6 }],
    ...[[2.2, 'D5'], [2.6, 'F#5'], [3, 'A5'], [3.4, 'F#5'], [3.8, 'B5'], [4.2, 'A5'], [7.35, 'D6'], [8.6, 'A5'], [9, 'D6']].map(([t, note]) => [t, 'lame', { note, volume: .34, echo: .6 }]),
    [8.3, 'impact', { volume: .35 }],
  ],
  publication: { titre: 'La lettre et le vent', description: 'Essai de style peint en 2D, fait par code.', hashtags: ['animation', 'peinture'] },
};
