// Données seulement : ce fichier est lu par Node et par la page de rendu.
// Temps en secondes. Deux plans qui se recouvrent s'enchaînent avec "transition" : fondu, encre ou plongee.
export default {
  id: '__ID__', titre: 'Titre de travail', largeur: 1080, hauteur: 1920, ips: 30, duree: 8,
  plans: [
    { id: 'volume', module: 'plans/volume.js', debut: 0, fin: 4.6 },
    { id: 'papier', module: 'plans/papier.js', debut: 4, fin: 8, transition: 'encre' },
  ],
  // *mots* = couleur d'accent ; style : titre, phrase ou note ; y = hauteur (0 en haut, 1 en bas).
  textes: [
    { debut: 0, fin: 3.8, y: .13, style: 'titre', contenu: 'Une question\n*qui accroche ?*' },
    { debut: 4.5, fin: 7.8, y: .13, contenu: 'La réponse,\nen une phrase courte.' },
  ],
  // [temps, instrument, réglages] : nappe, lame, cloche, corne, impact, souffle, vagues, profondeur, bulles.
  son: [
    [0, 'nappe', { notes: ['D3', 'A3', 'F4'], duree: 3.6, volume: .45 }], [4, 'nappe', { notes: ['Bb2', 'F3', 'D4'], duree: 3.2, volume: .45 }],
    [0.05, 'lame', { note: 'D5', volume: .35 }], [1, 'lame', { note: 'F5', volume: .35, pan: .4 }], [2, 'lame', { note: 'A5', volume: .35, pan: -.4 }],
    [3.6, 'souffle', { duree: 1, volume: .4 }], [4.2, 'impact', { volume: .4 }],
  ],
  publication: { titre: 'Titre pour la plateforme', description: 'Deux phrases qui donnent envie.', hashtags: ['animation3D'] },
};
