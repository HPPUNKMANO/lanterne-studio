// Noms admis par les blocs. Lu par la page et par Node (contrôle avant rendu). Aucune image ici.
// poses : instant de la chorégraphie d'origine où la pose est tenue ([t] ancienne horloge, [t, 1] passage ajouté).
export const ACTEURS = {
  'pere-noel': { taille: 1.75, poses: { repos: [6.9], garde: [8.4], heros: [6.9], menace: [8.4], arme: [14.63], frappe: [14.90], frappe2: [15.30], charge: [18.08], tir: [19.4], bouclier: [13.3], fatigue: [21.1], rage: [21.5], leve: [23.4], atterrit: [4.72], touche: [2.80, 1], 'touche-fort': [3.12, 1], 'a-terre': [24.6], liberation: [4.35, 1], contemple: [26.7] } },
  'sorcier-glace': { taille: 2.1, poses: { repos: [5.6], garde: [14.4], heros: [4.3], menace: [3.8], arme: [12.45], frappe: [12.7], frappe2: [15.2], charge: [17.9], tir: [19.0], bouclier: [22.4], fatigue: [16.9], rage: [1.32, 1], leve: [11.4], atterrit: [.78], touche: [15.36], 'touche-fort': [15.78], 'a-terre': [23.3], liberation: [1.32, 1], contemple: [9.4] } },
};
export const POSES = Object.fromEntries(Object.keys(ACTEURS['pere-noel'].poses).map(n => [n, 1]));
export const GENRES = { feu: 1, glace: 1, magie: 1, etoile: 1 };
export const EFFETS = { impact: 1, projectile: 1, rayon: 1, charge: 1, feu: 1, eclairs: 1, onde: 1, etincelles: 1, 'allume-sapin': 1 };
export const HEURES = { nuit: [0, .35], orage: [0, 1], aube: [1, 0] };
export const ACTIONS_ANIME = { course: 1, visage: 1, frappe: 1, pose: 1 };
export const THEMES = { combat: 1, menace: 1, aventure: 1, feerie: 1, calme: 1 };
export function choisir(table, nom, quoi) { if (!Object.hasOwn(table, nom ?? '')) throw new Error(quoi + ' : « ' + nom + ' » inconnu. Choix possibles : ' + Object.keys(table).join(', ')); return table[nom]; }
