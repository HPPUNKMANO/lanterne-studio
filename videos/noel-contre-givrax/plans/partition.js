// Musique originale et bruitages, calés sur le montage. Données seulement (lu par Node et par la page).
import { debuts as D, quand as Q, DUREE } from './montage.js';
const son = [], GAIN = { choeur: .30, nappe: .42, rayon: .34, cuivres: .42, deflagration: .60, cordes: .62, tambour: .60 }, j = (t, nom, o) => son.push([Math.max(0, t), nom, { ...o, volume: (o.volume ?? .5) * (GAIN[nom] ?? .5) }]);
// ---------- musique ----------
// 1. Menace : ré grave, cluster de cordes, choeur
j(0, 'nappe', { notes: ['D2', 'A2', 'D3', 'Eb3'.replace('Eb', 'D#')], duree: 2.5, attaque: .15, brillance: 700, volume: .5 });
j(0, 'montee', { duree: .58, bas: 90, haut: 900, volume: .5 });
j(D.reveil - .1, 'choeur', { notes: ['D3', 'F3', 'A3', 'G#3'], duree: 1.0, attaque: .4, chute: .4, volume: .75, echo: .8 });
j(D.reveil, 'cuivres', { notes: ['D2', 'G#2'], duree: .9, attaque: .4, eclat: 900, volume: .5 });
// 2. Arrivée du Père Noël : appel de cors qui grimpe
const Ar = Q('arrivee', 4.61); [[0, 'D3', .24], [.27, 'A3', .15], [.45, 'C4', .15], [.63, 'E4', .5]].forEach(([t, n, d], i) => { j(Ar + t, 'cuivres', { notes: [n], duree: d, volume: .62, eclat: 2800, echo: .5 }); j(Ar + t, 'cuivres', { notes: [n.replace(/\d/, k => k - 1)], duree: d, volume: .4, eclat: 1500 }); });
j(Ar, 'nappe', { notes: ['D2', 'A2', 'D3', 'A3'], duree: 1.2, attaque: .05, chute: .6, brillance: 1300, volume: .45 });
// 3. Face à face : pouls qui s'accélère
j(D.face, 'nappe', { notes: ['D2', 'D3', 'A3', 'A#3'], duree: D.orage - D.face, attaque: .4, chute: .5, brillance: 600, volume: .42 });
{ let t = D.face + .1, d = .40; while (t < D.orage - .05) { j(t, 'tambour', { volume: .42, claque: .15, f0: 90, f1: 42 }); j(t + .13, 'tambour', { volume: .24, claque: .1, f0: 80, f1: 40 }); t += d; d *= .93; } }
for (let i = 0; i < 11; i++) j(D.face + .1 + i * .18, 'cordes', { note: ['D4', 'D4', 'D#4', 'D4'][i % 4], volume: .12 + .014 * i, pan: i % 2 ? .5 : -.5, brillance: 1800 });
// 4. Combat : ostinato en ré mineur, 120 à la noire, doubles croches
const motifs = [['D3', 'A3', 'D4', 'A3', 'F3', 'A3', 'D4', 'E4'], ['A#2', 'F3', 'A#3', 'F3', 'D3', 'F3', 'A#3', 'C4'], ['G2', 'D3', 'G3', 'D3', 'A#2', 'D3', 'G3', 'A3'], ['A2', 'E3', 'A3', 'E3', 'C#3', 'E3', 'A3', 'C#4']];
const ostinato = (de, a, ordre, vol) => { let i = 0; for (let t = de; t < a - .06; t += .125, i++) { const m = motifs[ordre[Math.floor(i / 8) % ordre.length]]; j(t, 'cordes', { note: m[i % 8], volume: vol, pan: i % 2 ? .4 : -.4 }); if (i % 4 === 0) j(t, 'tambour', { volume: i % 8 ? .30 : .52, graine: 61 + i % 5 }); if (i % 8 === 6) j(t, 'tambour', { volume: .26, f0: 190, f1: 90, duree: .5 }); if (i % 8 === 0) j(t, 'cuivres', { notes: [m[0].replace(/\d/, k => k - 1), m[0]], duree: .2, volume: .5, eclat: 2400 }); } };
j(D.orage, 'choeur', { notes: ['D3', 'F3', 'A#3', 'E4'], duree: .85, attaque: .5, chute: .3, volume: .8, echo: .7 }); j(D.orage, 'montee', { duree: D.bouclier - D.orage, bas: 60, haut: 620, volume: .5 });
ostinato(D.bouclier, D.chargeN, [0, 1, 3], .34);
j(D.bouclier + .55, 'nappe', { notes: ['A#2', 'F3', 'D4', 'A4'], duree: 1.1, attaque: .1, chute: .5, brillance: 1500, volume: .4 });
[[D.touche, ['A#2', 'F3', 'D4']], [D.touche + .5, ['A2', 'E3', 'C#4']]].forEach(([t, n]) => j(t, 'cuivres', { notes: n, duree: .32, volume: .55 }));
// 5. Charge puis choc des rayons : accords qui montent
const T0 = Q('chargeG', 18.27); j(D.chargeN, 'montee', { duree: T0 - D.chargeN - .06, bas: 55, haut: 880, volume: .62 }); j(D.chargeN, 'nappe', { notes: ['D2', 'A2', 'E3', 'G3'], duree: 1.1, attaque: .9, chute: .25, brillance: 1200, volume: .5 });
for (let i = 0; i < 12; i++) j(D.chargeN + (T0 - D.chargeN) * (1 - (1 - i / 12) ** 1.4), 'tambour', { volume: .15 + .03 * i, f0: 170, f1: 80, duree: .4 });
const acc = [[T0, ['D3', 'A3', 'D4', 'F4'], D.rictus], [D.rictus, ['D#3', 'A#3', 'D#4', 'G4'], D.sursaut], [D.sursaut, ['C3', 'G3', 'D#4', 'G4'], Q('sursaut', 21.38)], [Q('sursaut', 21.38), ['F3', 'C4', 'F4', 'A4'], D.deborde], [D.deborde, ['G3', 'D4', 'G4', 'B4'], D.bond]];
acc.forEach(([t, n, f], i) => { j(t, 'choeur', { notes: n, duree: f - t, attaque: .08, chute: .3, volume: .95, echo: .6 }); j(t, 'cuivres', { notes: n.slice(0, 3).map(x => x.replace(/\d/, k => k - 1)), duree: f - t - .1, attaque: .05, volume: .62, eclat: 2400 }); j(t, 'tambour', { volume: .6 }); });
{ let i = 0; for (let t = T0; t < D.bond - .05; t += .125, i++) { const a = acc.findLast(q => t >= q[0] - .01) ?? acc[0]; j(t, 'cordes', { note: a[1][[0, 2, 1, 3][i % 4]], volume: .28, pan: i % 2 ? .5 : -.5 }); if (i % 4 === 0) j(t, 'tambour', { volume: .42 }); } }
// 6. Le bond : tout se suspend, une voix tenue, un battement de coeur
j(D.bond + .15, 'choeur', { notes: ['A4', 'E5'], duree: .8, attaque: .4, chute: .25, volume: .34, echo: 1 }); j(D.bond + .42, 'tambour', { volume: .5, claque: .05, f0: 80, f1: 38 }); j(D.bond + .58, 'tambour', { volume: .32, claque: .05, f0: 80, f1: 38 }); j(D.bond + .9, 'tambour', { volume: .55, claque: .05, f0: 80, f1: 38 });
const FIN = Q('brise', 23.98); j(FIN - .75, 'montee', { duree: .74, bas: 110, haut: 1500, volume: .6 });
j(FIN, 'cuivres', { notes: ['D2', 'A2', 'D3', 'F#3', 'A3'], duree: .9, volume: .8, eclat: 3000, echo: .7 }); j(FIN, 'choeur', { notes: ['D4', 'F#4', 'A4'], duree: .9, attaque: .04, chute: .8, volume: .8, echo: .9 });
// 7. Paix : ré majeur, cloches et boîte à musique (mélodie originale)
const P = D.paix; j(P - .5, 'nappe', { notes: ['D3', 'A3', 'E4', 'F#4'], duree: 1.1, attaque: .5, chute: .6, brillance: 1300, volume: .5 }); j(P + .65, 'nappe', { notes: ['G2', 'D3', 'B3', 'F#4'], duree: .6, attaque: .25, chute: .6, brillance: 1300, volume: .5 }); j(D.noel, 'nappe', { notes: ['A2', 'E3', 'C#4', 'E4'], duree: .55, attaque: .2, chute: .4, brillance: 1500, volume: .5 });
[[0, 'A4'], [.3, 'F#5'], [.6, 'E5'], [.9, 'B4'], [1.2, 'D5'], [1.65, 'G5'], [1.95, 'F#5'], [2.25, 'E5'], [2.55, 'A5'], [2.85, 'C#6']].forEach(([t, n], i) => j(P + .05 + t * .62, 'lame', { note: n, volume: .42, pan: i % 2 ? .4 : -.4, echo: .8 }));
const ET = Q('noel', 28.42); j(ET, 'cloche', { note: 'D5', volume: .6, echo: .9 }); j(ET + .02, 'cloche', { note: 'D4', volume: .55, echo: .8 }); j(ET + .35, 'cloche', { note: 'A4', volume: .42, echo: .9 }); j(ET + .7, 'cloche', { note: 'F#5', volume: .36, echo: .9 });
j(ET, 'nappe', { notes: ['D2', 'A2', 'D3', 'F#3', 'A3', 'D4'], duree: DUREE - ET - .5, attaque: .08, chute: .8, brillance: 1900, volume: .75 }); j(ET, 'choeur', { notes: ['D4', 'F#4', 'A4', 'D5'], duree: .8, attaque: .15, chute: .5, volume: .7, echo: 1 }); j(ET, 'cuivres', { notes: ['D3', 'A3', 'F#4'], duree: .7, attaque: .12, eclat: 1500, volume: .45 });
for (let i = 0; i < 22; i++) { const t = P + .4 + i * .2; if (t < DUREE - .3) j(t, 'grelots', { volume: i % 2 ? .22 : .36, graine: 91 + i, pan: i % 2 ? .3 : -.3 }); }
['D6', 'F#6', 'A6', 'E6', 'D6', 'A5', 'F#6', 'A6'].forEach((n, i) => j(ET + .1 + i * .11, 'lame', { note: n, volume: .26, duree: 1.2, pan: i % 2 ? .7 : -.7, echo: .9 }));

// ---------- bruitages ----------
const boum = (t, v, d = 2.4, g = 131) => j(t, 'deflagration', { duree: d, volume: v, graine: g, echo: .4 }), whoosh = (t, d, v, o = {}) => j(t, 'souffle', { duree: d, volume: v, pic: .7, ...o }), glace = (t, v, o = {}) => j(t, 'glace', { volume: v, echo: .5, ...o }), arc = (t, v, d = .5, g = 101) => j(t, 'foudre', { duree: d, volume: v, graine: g });
whoosh(0, .75, .8, { bas: 400, haut: 5200, pic: .78 }); const I0 = Q('chute', .63); boum(I0, .95); glace(I0 + .05, .7, { duree: 1.6, nombre: 70 }); arc(I0 + .02, .5, .9); for (let i = 0; i < 6; i++) glace(I0 + .12 + i * .1, .22, { nombre: 8, duree: .3, graine: 140 + i }); j(I0 + .2, 'souffle', { duree: 1.5, bas: 120, haut: 900, pic: .15, volume: .7, graine: 8 });
arc(Q('reveil', 3.1), .3, .8, 104); glace(D.reveil + .5, .16, { nombre: 14, duree: .9, grave: .2, graine: 151 });
whoosh(D.arrivee - .1, .6, .8, { bas: 300, haut: 3800, pic: .85, graine: 14 }); boum(Ar, .9, 2.2, 133); j(Ar + .08, 'souffle', { duree: 1.0, bas: 150, haut: 1200, pic: .15, volume: .6, graine: 21 }); j(Ar + .02, 'grelots', { duree: .5, volume: .5 }); j(Ar + 1.05, 'grelots', { duree: .3, volume: .25, graine: 95 });
j(D.face, 'souffle', { duree: 3.6, bas: 250, haut: 900, pic: .4, volume: .32, graine: 33 }); j(Q('yeuxN', 8.2), 'cloche', { note: 'D6', volume: .16, duree: 1.2 }); j(Q('yeuxN', 8.15), 'souffle', { duree: .5, bas: 500, haut: 2600, volume: .35 }); arc(Q('yeuxG', 9.0), .28, .5, 107); glace(Q('yeuxG', 9.1), .2, { nombre: 12, duree: .5, grave: .1, graine: 153 });
for (let i = 0; i < 5; i++) arc(D.orage + .15 + i * .17, .28 + .03 * i, .3, 160 + i); for (let i = 0; i < 7; i++) glace(Q('orage', 10.78 + i * .11), .2, { nombre: 7, duree: .25, grave: .2, graine: 170 + i }); j(D.orage + .3, 'deflagration', { duree: 1.8, volume: .3, graine: 135 });
whoosh(Q('bouclier', 12.50), .5, .9, { bas: 300, haut: 5000, pic: .5 }); j(Q('bouclier', 12.84), 'cloche', { note: 'A4', volume: .32, duree: 2, echo: .6 }); j(Q('bouclier', 12.8), 'rayon', { duree: 1.6, f: 146, monte: 1.05, volume: .22 });
[12.95, 13.03, 13.09, 13.17, 13.22, 13.29, 13.36].forEach((t, i) => { const v = Q('bouclier', t); glace(v, .55, { duree: 1.3, nombre: 34, graine: 180 + i }); j(v, 'impact', { volume: .5, duree: .7 }); j(v, 'lame', { note: ['A5', 'E5', 'D6', 'C6', 'A5', 'F5', 'D5'][i], volume: .26, duree: .9 }); });
for (const [t, g] of [[15.06, 5], [15.40, 6]]) { const v = Q('touche', t); whoosh(v - .16, .42, .9, { bas: 350, haut: 4200, pic: .45, graine: g }); j(v, 'impact', { volume: .6, duree: .8 }); }
const H1 = Q('touche', 15.24), H2 = Q('touche', 15.70); boum(H1, .5, 1.2, 136); glace(H1, .5, { graine: 190 }); whoosh(H1 + .02, .3, .5); boum(H2, .85, 2, 137); glace(H2, .6, { nombre: 60, graine: 191 }); j(H2 + .1, 'souffle', { duree: .9, bas: 200, haut: 1500, pic: .3, volume: .6, graine: 41 });
arc(D.chargeG + .1, .3, .6, 201); arc(D.chargeN + .5, .15, .4, 202);
boum(T0 + .1, .85, 2.2, 138); j(T0, 'rayon', { duree: D.bond - T0 - .05, f: 73.4, monte: 1.5, volume: .5 }); j(T0, 'rayon', { duree: D.bond - T0 - .05, f: 110, monte: 1.36, volume: .3, graine: 125 }); for (let i = 0; i < 8; i++) arc(T0 + .3 + i * .42, .24, .35, 210 + i);
boum(Q('sursaut', 21.45), .7, 1.6, 139); whoosh(Q('sursaut', 21.3), .5, .7, { bas: 300, haut: 4500 }); boum(Q('deborde', 22.46), .8, 1.8, 140);
whoosh(Q('bond', 22.80), .8, .9, { bas: 250, haut: 3600, pic: .35 }); j(D.bond + .45, 'souffle', { duree: .9, bas: 300, haut: 900, pic: .5, volume: .3 }); whoosh(D.bond + .9, .55, 1, { bas: 300, haut: 6000, pic: .9, graine: 17 });
boum(FIN, 1.25, 3.4, 141); j(FIN, 'impact', { volume: .9, f0: 140, f1: 28, duree: 2 }); glace(FIN + .02, 1, { duree: 2.2, nombre: 130, graine: 195 }); glace(FIN + .5, .4, { duree: 1.8, nombre: 60, grave: .1, graine: 196 }); glace(FIN + 1.0, .25, { duree: 1.6, nombre: 40, grave: 0, graine: 197 });
whoosh(Q('noel', 27.6), .9, .45, { bas: 500, haut: 3800, pic: .8 }); j(P, 'souffle', { duree: 4.5, bas: 200, haut: 600, pic: .4, volume: .16, graine: 51 });
export { son };
