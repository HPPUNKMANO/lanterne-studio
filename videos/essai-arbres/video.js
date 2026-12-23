// Essai de détails 3D : arbres feuillus, sapins à aiguilles, herbe, fleurs, vent. Données seulement.
export default {
  id: 'essai-arbres', titre: 'Essai 3D : arbres et détails', largeur: 1080, hauteur: 1920, ips: 30, duree: 6,
  plans: [{ id: 'clairiere', module: 'plans/clairiere.js', debut: 0, fin: 2.1 }, { id: 'feuilles', module: 'plans/clairiere.js', debut: 2.1, fin: 4, parametres: { vue: 'pres' } }, { id: 'sapins', module: 'plans/clairiere.js', debut: 4, fin: 6.1, parametres: { vue: 'sapins' } }],
  textes: [],
  son: [[0, 'vagues', { duree: 6, volume: .2 }], [0, 'nappe', { notes: ['C3', 'G3', 'E4'], duree: 6, volume: .45 }], [1, 'lame', { note: 'G5', volume: .3, echo: .7 }], [2.6, 'lame', { note: 'E5', volume: .3, echo: .7 }], [4.3, 'lame', { note: 'C6', volume: .3, echo: .7 }]],
  publication: { titre: 'Essai de détails', description: 'Essai technique.', hashtags: ['3d'] },
};
