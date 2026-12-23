// Démonstration des 25 techniques à mots-clés (modes/3d/TECHNIQUES.md). Données seulement.
const C = 'plans/cascade.js', N = 'plans/place.js';
export default {
  id: 'essai-techniques', titre: 'Essai : les 25 techniques', largeur: 1080, hauteur: 1920, ips: 30, duree: 16,
  plans: [
    { id: 'vallee', module: C, debut: 0, fin: 3, parametres: { vue: 'large' } },
    { id: 'chaumiere', module: C, debut: 3, fin: 5, parametres: { vue: 'maison' } },
    { id: 'eau', module: C, debut: 5, fin: 7, parametres: { vue: 'eau' } },
    { id: 'place', module: N, debut: 7, fin: 10, parametres: { vue: 'large' } },
    { id: 'lutin', module: N, debut: 10, fin: 11.5, parametres: { vue: 'lutin' } },
    { id: 'renne', module: N, debut: 11.5, fin: 12.8, parametres: { vue: 'renne' } },
    { id: 'bonhomme', module: N, debut: 12.8, fin: 14.2, parametres: { vue: 'bonhomme' } },
    { id: 'fenetre', module: N, debut: 14.2, fin: 16, parametres: { vue: 'fenetre' } },
  ],
  textes: [], musique: 'feerie',
  publication: { titre: 'Essai des 25 techniques', description: 'Essai technique.', hashtags: ['3d'] },
};
