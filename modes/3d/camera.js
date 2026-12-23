// Mouvements de caméra prêts à l'emploi. Chaque fonction reçoit k (0 à 1, avancée dans le plan) et la scène mesurée, et renvoie { pos, cible, champ, roulis }.
import * as THREE from 'three';
import { mix, doux } from '../../moteur/outils.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), D = 11;
// Recul nécessaire pour qu'une boîte l x h tienne dans l'image, avec sa marge ; au-delà de D mètres on élargit le champ.
const cadrer = (c, az, el, l, h, a, zoom = 1) => { const T = .384, b = Math.max(l / 2 / (T * a), h / 2 / T) * zoom, d = Math.min(D, b), champ = 2 * Math.atan(T * b / d) * 180 / Math.PI; return { pos: V(c.x + Math.sin(az) * Math.cos(el) * d, c.y + Math.sin(el) * d, c.z + Math.cos(az) * Math.cos(el) * d), cible: c.clone(), champ }; };
export const CAMERAS = {
  'large': (k, s) => cadrer(V(s.milieu.x, 2.0, s.milieu.z), mix(.30, .06, k), mix(.0, .04, k), s.etendue + 1.7, 3.6, s.a, mix(1.08, .96, k)),
  'face-a-face': (k, s) => cadrer(V(s.milieu.x, 1.85, s.milieu.z), mix(-.05, .05, k), -.02, s.etendue + 1.4, 3, s.a, mix(1.04, .94, k)),
  'gros-plan': (k, s) => cadrer(s.tete, s.cap * .55 + mix(.10, -.06, k), .02, .95, 1.05, s.a, mix(1.12, .92, k)),
  'taille': (k, s) => cadrer(V(s.torse.x, s.torse.y + .12, s.torse.z), s.cap * .45 + mix(.12, -.05, k), .03, 1.7, 2.1, s.a, mix(1.08, .94, k)),
  'pied': (k, s) => cadrer(V(s.sol.x, s.sol.y + 1.05, s.sol.z), s.cap * .4 + mix(.18, -.04, k), .04, 2.4, 2.9, s.a, mix(1.06, .95, k)),
  'contre-plongee': (k, s) => { const r = cadrer(V(s.tete.x, s.tete.y - .35, s.tete.z), s.cap * .5 + mix(.22, .02, k), 0, 1.9, 2.5, s.a, mix(1.1, .92, k)); r.pos.y = .32; r.roulis = mix(.06, -.03, k); return r; },
  'plongee': (k, s) => cadrer(V(s.milieu.x, .8, s.milieu.z), mix(.35, .1, k), mix(.75, .55, k), s.etendue + 2, 3.4, s.a, mix(1, .92, k)),
  'travelling-avant': (k, s) => { const e = doux(0, 1, k); return cadrer(V(s.torse.x, mix(1.1, s.torse.y + .15, e), s.torse.z), s.cap * .45 * e + mix(.25, 0, k), .04, mix(4.6, 1.5, e), mix(4, 1.9, e), s.a); },
  'travelling-lateral': (k, s) => { const r = cadrer(V(s.milieu.x, 1.2, s.milieu.z), .1, .04, s.etendue + 1.9, 3, s.a), x = mix(-.9, .9, k); r.pos.x += x; r.cible.x += x * .45; return r; },
  'orbite': (k, s) => cadrer(V(s.torse.x, s.torse.y - .05, s.torse.z), mix(-.75, .75, doux(-.1, 1.1, k)), .08, 2.3, 2.8, s.a),
  'epaule': (k, s) => { const d = s.autre.clone().sub(s.tete).setY(0).normalize(), c = V(-d.z, 0, d.x); if (c.z < 0) c.negate(); const p = s.tete.clone().addScaledVector(d, -1.9 + .15 * k).addScaledVector(c, .95).add(V(0, .22, 0)); return { pos: p, cible: s.autre.clone().addScaledVector(c, .1).add(V(0, -.35, 0)), champ: 46 }; },
  'grue': (k, s) => { const e = doux(0, 1, k); return cadrer(V(s.milieu.x, mix(1.2, 3.4, e), s.milieu.z), mix(.2, 0, k), mix(.02, .28, e), mix(s.etendue + 2, 7.5, e), mix(3.2, 8, e), s.a); },
  'suivi': (k, s) => { const r = cadrer(V(s.sol.x, s.sol.y + 1.1, s.sol.z), .35, .06, 2.6, 3.1, s.a); return r; },
};
