// Essai de personnage réaliste : Père Noël (corps et vêtements MakeHuman, sans Blender).
export default {
  id: 'essai-pere-noel', titre: 'Essai 3D : Père Noël réaliste', largeur: 1080, hauteur: 1920, ips: 30, duree: 6,
  plans: [{ id: 'pied', module: 'plans/studio.js', debut: 0, fin: 2.1 }, { id: 'buste', module: 'plans/studio.js', debut: 2.1, fin: 4.1, parametres: { vue: 'buste' } }, { id: 'visage', module: 'plans/studio.js', debut: 4.1, fin: 6.1, parametres: { vue: 'visage' } }],
  textes: [],
  son: [[0, 'nappe', { notes: ['C3', 'G3', 'E4'], duree: 6, volume: .45 }], [0.2, 'cloche', { note: 'G5', volume: .25, echo: .7 }]],
  publication: { titre: 'Essai personnage', description: 'Essai technique.', hashtags: ['3d'] },
};
