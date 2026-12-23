// Le phare englouti : 18,4 s, vertical. Données seulement (lu par Node et par la page de rendu).
export default {
  id: 'phare-englouti', titre: 'Le phare englouti', largeur: 1080, hauteur: 1920, ips: 30, duree: 18.4,
  plans: [
    { id: 'conte', module: 'plans/papier.js', debut: 0, fin: 4.7, parametres: { acte: 'avant' } },
    { id: 'surface', module: 'plans/surface.js', debut: 4.2, fin: 7.7, transition: 'encre' },
    { id: 'jour', module: 'plans/sous-marin.js', debut: 7.2, fin: 11.9, transition: 'plongee' },
    { id: 'nuit', module: 'plans/sous-marin.js', debut: 11.2, fin: 16.1, transition: 'fondu', parametres: { nuit: true } },
    { id: 'fin', module: 'plans/papier.js', debut: 15.5, fin: 18.4, transition: 'encre', parametres: { acte: 'apres' } },
  ],
  textes: [
    { debut: 0, fin: 2.5, y: .125, style: 'titre', contenu: 'Et si un phare restait allumé\n*sous la mer ?*' },
    { debut: 2.65, fin: 4.45, y: .125, contenu: 'Un soir, la mer\nest montée.' },
    { debut: 4.75, fin: 7.3, y: .125, contenu: 'Elle a avalé la tour,\n*étage par étage.*' },
    { debut: 7.9, fin: 11.1, y: .125, echelle: .95, contenu: 'La peinture s’écaille.\nLes poissons ont pris\n*les chambres.*' },
    { debut: 11.7, fin: 15.4, y: .125, echelle: .84, contenu: 'En pleine eau,\n*3 animaux sur 4*\npeuvent luire.' },
    { debut: 15.9, fin: 19, y: .125, contenu: 'Le phare a changé\n*de gardien.*' },
  ],
  son: [
    [0, 'vagues', { duree: 7.6, volume: .95 }], [0, 'corne', { note: 'D2', duree: 1.7, volume: .17, echo: .9 }], [0.02, 'cloche', { note: 'D4', volume: .3, echo: .6 }],
    [0, 'nappe', { notes: ['D3', 'A3', 'F4'], duree: 3.8, volume: .46 }], [3.8, 'nappe', { notes: ['Bb2', 'F3', 'D4', 'A4'], duree: 3.4, volume: .46, brillance: 1200 }],
    [7.2, 'nappe', { notes: ['G2', 'D3', 'Bb3', 'F4'], duree: 4, volume: .5, brillance: 700 }], [11.2, 'nappe', { notes: ['D2', 'A3', 'C4', 'E4'], duree: 4.3, volume: .52, brillance: 1100, attaque: 1.2 }],
    [15.5, 'nappe', { notes: ['Bb2', 'F3', 'A3', 'D4'], duree: 1.6, volume: .46 }], [17.0, 'nappe', { notes: ['D3', 'A3', 'D4', 'F#4'], duree: 1.2, attaque: .3, volume: .46 }],
    ...[[0.5, 'D5'], [.95, 'F5'], [1.4, 'A5'], [2.3, 'E5'], [2.75, 'D5'], [3.2, 'A4'], [4.4, 'F5'], [4.85, 'D5'], [5.3, 'A5'], [5.75, 'F5'], [6.2, 'C5'], [6.65, 'D5']].map(([t, note], i) => [t, 'lame', { note, volume: .36, pan: i % 2 ? .4 : -.4, echo: .5 }]),
    ...[[8.0, 'D5'], [8.9, 'Bb4'], [9.8, 'F5'], [10.7, 'A4']].map(([t, note], i) => [t, 'lame', { note, volume: .32, pan: i % 2 ? .4 : -.4, echo: .9 }]),
    ...[[11.8, 'E5'], [12.25, 'A5'], [12.7, 'C6'], [13.15, 'E6'], [13.6, 'D6'], [14.05, 'A5'], [14.5, 'E5'], [14.95, 'A5'], [15.9, 'F5'], [16.35, 'A5'], [16.8, 'D6'], [17.25, 'F#5']].map(([t, note], i) => [t, 'lame', { note, volume: .36, pan: i % 2 ? .5 : -.5, echo: .8 }]),
    [3.7, 'souffle', { duree: 1.0, volume: .4 }], [6.4, 'souffle', { duree: 1.3, bas: 150, haut: 2200, pic: .75, volume: .6 }], [7.42, 'impact', { volume: .5 }], [7.4, 'bulles', { duree: 2.4, nombre: 30, volume: .5 }],
    [7.2, 'profondeur', { duree: 8.6, volume: .6 }], [10.3, 'bulles', { duree: 1.2, nombre: 8, graine: 8, volume: .3 }], [12.3, 'cloche', { note: 'A3', volume: .22, echo: .9 }], [13.0, 'impact', { f0: 60, f1: 30, duree: 2.2, volume: .5 }], [14.3, 'bulles', { duree: 1, nombre: 9, graine: 5, volume: .3 }],
    [15.0, 'souffle', { duree: 1.0, volume: .35, graine: 9 }], [15.5, 'vagues', { duree: 2.9, volume: .3, graine: 40 }], [16.9, 'corne', { note: 'D2', duree: 1.4, volume: .15, echo: .9 }],
  ],
  publication: {
    titre: 'Et si un phare restait allumé… sous la mer ? 🌊',
    description: 'Un petit conte en papier découpé et en 3D : la mer avale un phare, les poissons s’installent, et la nuit une méduse reprend la lampe.\nLe phare est inventé, mais le chiffre est vrai : au large de la Californie, environ 76 % des individus observés en pleine eau, entre 0 et 3 900 m, appartiennent à des groupes capables de produire leur propre lumière. C’est une capacité : ils n’ont pas été vus en train de briller (Martini et Haddock, Scientific Reports, 2017).\nImages et son entièrement fabriqués par code.\nTu aurais gardé la lampe allumée, toi ?',
    hashtags: ['océan', 'bioluminescence', 'phare', 'animation3D', 'conte', 'merveilles', 'apprendresurtiktok'],
  },
};
