// Horloge : la version 30 s insère DT secondes d'action nouvelle (brûlure, vague de givre, gel, dégel) à l'instant CUT.
// "ancien" = temps d'action de la version 20 s ; "neuf" = temps réel de cette version.
export const CUT = 16.6, DT = 5.2, B = CUT;
export const ancien = t => t <= CUT ? t : t < CUT + DT ? CUT : t - DT;
export const neuf = t => t > CUT ? t + DT : t;
// Impacts nouveaux, en temps réel.
export const SOUFFLE_FEU = B + 1.30, LANCER = B + 2.08, GEL = B + 2.64, DEGEL = B + 4.30;
