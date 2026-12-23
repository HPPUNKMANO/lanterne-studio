// Synthèse sonore : aucune banque, tout est calculé. Une piste = [t, instrument, réglages].
const F = 48000, TAU = Math.PI * 2;
function alea(g) { let a = g >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }; }
const NOTES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const hz = n => { if (typeof n === 'number') return n; const m = /^([A-G])([#b]?)(\d)$/.exec(n); return 440 * 2 ** ((NOTES[m[1]] + (m[2] === '#') - (m[2] === 'b') + 12 * (m[3] - 4) - 9) / 12); };
const env = (t, a, d, r) => t < 0 || t > d ? 0 : Math.min(1, t / a) * Math.min(1, (d - t) / r);
// Filtre à état variable : renvoie [grave, bande].
const filtre = () => { let b = 0, g = 0; return (x, fc, q = .7) => { const f = Math.tan(Math.PI * Math.min(fc, F * .45) / F), k = 1 / q, a = 1 / (1 + f * (f + k)), h = (x - g - (f + k) * b) * a, bb = f * h + b, l = f * bb + g; b = f * h + bb; g = f * bb + l; return [l, bb]; }; };

const INSTRUMENTS = {
  // accord tenu, trois voix légèrement désaccordées par note, filtre qui respire
  nappe({ notes, duree = 4, attaque = .8, chute = 1.4, brillance = 900 }, put) {
    const f1 = filtre(), f2 = filtre(), n = (duree + chute) * F, v = notes.map(hz);
    for (let i = 0; i < n; i++) { const t = i / F; let g = 0, d = 0;
      v.forEach((f, j) => { for (let k = -1; k <= 1; k++) { const p = f * (1 + k * .0032) * t + j * .37 + k * .21, s = 2 * (p % 1) - 1, m = Math.sin(TAU * p); g += (s * .35 + m * .5) * (k <= 0 ? 1 : .35); d += (s * .35 + m * .5) * (k >= 0 ? 1 : .35); } });
      const e = env(t, attaque, duree + chute, chute) / v.length * .5, fc = brillance * (1 + .35 * Math.sin(t * .9));
      put(i, f1(g, fc)[0] * e, f2(d, fc)[0] * e); } },
  // lame de boîte à musique : partiels inharmoniques
  lame({ note, duree = 2.2, pan = 0 }, put) { const f = hz(note);
    for (let i = 0; i < duree * F; i++) { const t = i / F, s = Math.sin(TAU * f * t) * Math.exp(-t * 2.4) + .32 * Math.sin(TAU * f * 3.01 * t) * Math.exp(-t * 6) + .14 * Math.sin(TAU * f * 6.27 * t) * Math.exp(-t * 14);
      const e = Math.min(1, t / .002) * Math.min(1, (duree - t) / .1); put(i, s * e * (1 - pan) * .5, s * e * (1 + pan) * .5); } },
  cloche({ note, duree = 5 }, put) { const f = hz(note), P = [[.5, .5, .7], [1, 1, 1], [1.19, .5, 1.3], [1.5, .35, 1.6], [2, .55, 1.9], [2.74, .3, 2.8], [3.76, .2, 4], [5.1, .12, 6]];
    for (let i = 0; i < duree * F; i++) { const t = i / F; let g = 0, d = 0; for (const [r, a, k] of P) { const e = a * Math.exp(-t * k); g += e * Math.sin(TAU * f * r * t); d += e * Math.sin(TAU * f * r * 1.0012 * t); }
      const e = Math.min(1, t / .003) * Math.min(1, (duree - t) / .3) * .35; put(i, g * e, d * e); } },
  // corne de brume lointaine
  corne({ note = 'D2', duree = 1.8 }, put) { const f = hz(note), a = filtre();
    for (let i = 0; i < duree * F; i++) { const t = i / F, ff = f * (1 - .02 * Math.exp(-t * 5)); let s = 0; for (let h = 1; h < 9; h++) s += Math.sin(TAU * ff * h * t + h) / h; s = a(s, 420, .8)[0] * env(t, .18, duree, .6) * .6; put(i, s, s); } },
  impact({ duree = 1.6, f0 = 95, f1 = 34 }, put) { let p = 0; const b = alea(5), l = filtre();
    for (let i = 0; i < duree * F; i++) { const t = i / F; p += (f1 + (f0 - f1) * Math.exp(-t * 9)) / F; const s = Math.sin(TAU * p) * Math.exp(-t * 2.8) + l(b(), 300)[0] * Math.exp(-t * 14) * 1.2; const e = Math.min(1, t / .004) * Math.min(1, (duree - t) / .2); put(i, s * e, s * e); } },
  // souffle filtré qui monte puis redescend, d'une oreille à l'autre
  souffle({ duree = 1.2, bas = 250, haut = 3200, pic = .6, graine = 3 }, put) { const a = alea(graine), b = alea(graine + 9), x = filtre(), y = filtre();
    for (let i = 0; i < duree * F; i++) { const k = i / F / duree, m = k < pic ? k / pic : (1 - k) / (1 - pic), fc = bas * (haut / bas) ** m, e = m * m * .9; put(i, x(a(), fc, 1.2)[1] * e * (1.2 - k * .7), y(b(), fc, 1.2)[1] * e * (.5 + k * .7)); } },
  vagues({ duree = 6, graine = 11, force = 1, periode = 3.6 }, put) { const a = alea(graine), b = alea(graine + 1), x = filtre(), y = filtre();
    for (let i = 0; i < duree * F; i++) { const t = i / F, m = .35 + .65 * Math.max(0, Math.sin(TAU * t / periode)) ** 1.6, n = .35 + .65 * Math.max(0, Math.sin(TAU * t / periode - .7)) ** 1.6, e = env(t, .5, duree, .8) * .3 * force; put(i, x(a(), 300 + 1700 * m)[0] * m * e, y(b(), 300 + 1700 * n)[0] * n * e); } },
  // ronflement grave et étouffé, comme sous l'eau
  profondeur({ duree = 6, graine = 21 }, put) { const a = alea(graine), b = alea(graine + 1), x = filtre(), y = filtre();
    for (let i = 0; i < duree * F; i++) { const t = i / F, e = env(t, .5, duree, 1) * .9, fc = 150 + 60 * Math.sin(t * .8); put(i, x(a(), fc, .9)[0] * e, y(b(), fc * 1.1, .9)[0] * e); } },
  bulles({ duree = 1.5, nombre = 14, graine = 31 }, put) { const a = alea(graine);
    for (let k = 0; k < nombre; k++) { const t0 = (a() * .5 + .5) ** 1.5 * duree, f = 380 + 700 * (a() * .5 + .5), l = .05 + .05 * (a() * .5 + .5), p = a() * .7, o = Math.floor(t0 * F); let ph = 0;
      for (let i = 0; i < l * F; i++) { const u = i / F / l; ph += f * (1 + u * .9) / F; const s = Math.sin(TAU * ph) * Math.sin(Math.PI * u) ** 2 * .22; put(o + i, s * (1 - p), s * (1 + p)); } } },
  // ---------- combat et orchestre (ajoutés pour « noel-contre-givrax ») ----------
  // grand tambour : peau grave, claquement, souffle de la caisse
  tambour({ duree = 1.3, f0 = 130, f1 = 52, claque = .5, graine = 61 }, put) { let p = 0; const b = alea(graine), l = filtre(), c = filtre();
    for (let i = 0; i < duree * F; i++) { const t = i / F; p += (f1 + (f0 - f1) * Math.exp(-t * 26)) / F; const n = b(), s = Math.sin(TAU * p) * Math.exp(-t * 5.5) + .35 * Math.sin(TAU * p * 1.59) * Math.exp(-t * 11) + c(n, 1900, .8)[1] * Math.exp(-t * 60) * claque * 2 + l(n, 240)[0] * Math.exp(-t * 9) * .9; const e = Math.min(1, t / .002) * Math.min(1, (duree - t) / .1); put(i, s * e * .9, s * e * .9); } },
  // cuivres : dents de scie dont l'éclat suit l'attaque
  cuivres({ notes, duree = .6, attaque = .03, chute = .25, eclat = 2600 }, put) { const f1 = filtre(), f2 = filtre(), v = notes.map(hz), n = (duree + chute) * F;
    for (let i = 0; i < n; i++) { const t = i / F, vib = 1 + .003 * Math.sin(TAU * 5.2 * t) * Math.min(1, t / .5); let g = 0, d = 0; v.forEach((f, j) => { for (const k of [-1, 1]) { const s = 2 * ((f * vib * (1 + k * .0025) * t + j * .31 + k * .2) % 1) - 1; if (k < 0) { g += s; d += s * .5; } else { d += s; g += s * .5; } } });
      const e = env(t, attaque, duree + chute, chute) / Math.sqrt(v.length) * .34, fc = 260 + eclat * Math.min(1, t / (attaque * 2.5)) * (.45 + .55 * Math.exp(-t * 2.2)); put(i, Math.tanh(f1(g, fc, .9)[0] * 1.3) * e, Math.tanh(f2(d, fc, .9)[0] * 1.3) * e); } },
  // cordes piquées, pour les ostinatos
  cordes({ note, duree = .16, pan = 0, brillance = 2600 }, put) { const f = hz(note), a = filtre(), b = alea(71);
    for (let i = 0; i < duree * F; i++) { const t = i / F; let s = 0; for (let k = -2; k <= 2; k++) s += 2 * ((f * (1 + k * .0028) * t + k * .173 + 1) % 1) - 1; s = a(s * .3 + b() * .12 * Math.exp(-t * 50), brillance * (.35 + .65 * Math.exp(-t * 14)), 1)[0]; const e = Math.min(1, t / .006) * Math.exp(-t * 7) * Math.min(1, (duree - t) / .03) * .8; put(i, s * e * (1 - pan * .7), s * e * (1 + pan * .7)); } },
  // choeur sans paroles : une voyelle ouverte
  choeur({ notes, duree = 2, attaque = .35, chute = .8 }, put) { const v = notes.map(hz), n = (duree + chute) * F, Fo = [[700, 7, 1], [1150, 9, .55], [2700, 11, .22]], fg = Fo.map(filtre), fd = Fo.map(filtre), b = alea(83);
    for (let i = 0; i < n; i++) { const t = i / F; let g = 0, d = 0; v.forEach((f, j) => { for (let k = 0; k < 4; k++) { const s = 2 * ((f * (1 + (k - 1.5) * .0042) * t + .0032 * f / 5 * Math.sin(TAU * (4.6 + k * .35) * t + j + k) / 6.28 + j * .37 + k * .29 + 1) % 1) - 1; if (k & 1) { g += s; d += s * .35; } else { d += s; g += s * .35; } } }); const q = b() * .5; let G = 0, D = 0; Fo.forEach(([fc, r, a], k) => { G += fg[k](g + q, fc, r * .5)[1] * a; D += fd[k](d + q, fc, r * .5)[1] * a; }); const e = env(t, attaque, duree + chute, chute) / Math.sqrt(v.length) * .30; put(i, G * e, D * e); } },
  // grelots secoués
  grelots({ duree = .25, graine = 91, pan = 0 }, put) { const b = alea(graine), P = Array.from({ length: 11 }, () => [4200 + 5200 * (b() * .5 + .5), b() * 3, .5 + .5 * (b() * .5 + .5), (b() * .5 + .5) * .03]);
    for (let i = 0; i < duree * F; i++) { const t = i / F; let s = 0; for (const [f, p, a, r] of P) if (t > r) s += Math.sin(TAU * f * t + p) * a * Math.exp(-(t - r) * 22); s *= .12 * Math.min(1, (duree - t) / .05); put(i, s * (1 - pan), s * (1 + pan)); } },
  // glace qui éclate : craquement puis pluie d'éclats
  glace({ duree = 1.4, nombre = 46, graine = 97, grave = 1 }, put) { const b = alea(graine), c = filtre(), l = filtre(); for (let i = 0; i < .35 * F; i++) { const t = i / F, n = b(), s = c(n, 3800, .8)[1] * Math.exp(-t * 26) * 1.1 + l(n, 420)[0] * Math.exp(-t * 20) * grave; put(i, s, s); }
    for (let k = 0; k < nombre; k++) { const t0 = (b() * .5 + .5) ** 2.2 * duree * .8, f = 1700 + 5200 * (b() * .5 + .5) ** 1.4, a = .20 * (1 - t0 / duree) * (.4 + .6 * (b() * .5 + .5)), p = b() * .8, o = Math.floor(t0 * F), d = .05 + .16 * (b() * .5 + .5); for (let i = 0; i < d * F; i++) { const t = i / F, s = (Math.sin(TAU * f * t) + .5 * Math.sin(TAU * f * 2.41 * t)) * Math.exp(-t * 34) * a * Math.min(1, t / .0006); put(o + i, s * (1 - p), s * (1 + p)); } } },
  // arc électrique
  foudre({ duree = .5, graine = 101, f = 90 }, put) { const b = alea(graine), h = filtre(), g = filtre(); let on = 1, z = 0; for (let i = 0; i < duree * F; i++) { const t = i / F; if (--z <= 0) { on = b() > -.15 ? .4 + .6 * Math.abs(b()) : .05; z = 90 + 900 * Math.abs(b()); } const c = Math.sign(Math.sin(TAU * f * t * (1 + .1 * Math.sin(t * 40)))) * .5 + b(), e = Math.min(1, t / .002) * Math.exp(-t * 2.4 / duree) * Math.min(1, (duree - t) / .06) * on; put(i, h(c, 3300, 1.1)[1] * e * .8, g(c, 2600, 1.1)[1] * e * .8); } },
  // énergie qui s'accumule : hauteur, souffle et battement montent jusqu'au bout puis coupent net
  montee({ duree = 1.6, bas = 70, haut = 560, graine = 111 }, put) { const b = alea(graine), h = filtre(), g = filtre(); let p = 0, q = 0; for (let i = 0; i < duree * F; i++) { const t = i / F, k = t / duree, f = bas * (haut / bas) ** (k * k); p += f / F; q += (5 + 26 * k * k) / F; const n = b(), s = ((2 * (p % 1) - 1) * .3 + (2 * ((p * 1.503) % 1) - 1) * .2) * (.6 + .4 * Math.sin(TAU * q)), e = k ** 1.7 * Math.min(1, (duree - t) / .015) * .8; const fc = 300 + 6500 * k ** 2; put(i, (h(s + n * .35, fc, 1.2)[0]) * e, (g(s + n * .35, fc * .9, 1.2)[0]) * e); } },
  // rayon tenu : bourdon saturé et grésillant
  rayon({ duree = 2, f = 73, graine = 121, monte = 1.2 }, put) { const b = alea(graine), h = filtre(), g = filtre(); let p = 0; for (let i = 0; i < duree * F; i++) { const t = i / F, k = t / duree, ff = f * (1 + (monte - 1) * k); p += ff / F; const s = Math.tanh(2.2 * ((2 * (p % 1) - 1) + .7 * (2 * ((p * 1.007 + .3) % 1) - 1) + .6 * Math.sin(TAU * p * .5))), n = b() * (.5 + .5 * Math.abs(Math.sin(TAU * 23 * t))), e = env(t, .04, duree, .12) * .5, fc = 700 + 1500 * k + 500 * Math.sin(TAU * 11 * t); put(i, h(s * .6 + n * .5, fc, 1.6)[0] * e, g(s * .6 + n * .5, fc * 1.15, 1.6)[0] * e); } },
  // feu qui crépite : souffle rauque et petites détonations sèches (ajouté pour « noel-contre-givrax-30s »)
  crepite({ duree = 1.5, graine = 151, densite = 26 }, put) { const b = alea(graine), l = filtre(), h = filtre(); for (let i = 0; i < duree * F; i++) { const t = i / F, n = b(), e = env(t, .08, duree, .3), m = .7 + .3 * Math.sin(TAU * 7.3 * t) * Math.sin(TAU * 3.1 * t), s = (l(n, 420 + 160 * Math.sin(TAU * 2.2 * t), .8)[0] * .9 + h(n, 2400, .8)[1] * .16) * m * e; put(i, s, s); }
    for (let k = 0; k < duree * densite; k++) { const o = Math.floor((b() * .5 + .5) * duree * .92 * F), a = .12 + .4 * Math.abs(b()) ** 3, p = b() * .7, f = 900 + 2600 * Math.abs(b()), d = .012 + .02 * Math.abs(b()); for (let i = 0; i < d * F; i++) { const t = i / F, s = (b() * .7 + Math.sin(TAU * f * t)) * Math.exp(-t * 260) * a * Math.min(1, t / .0004) * Math.min(1, (d - t) / .003); put(o + i, s * (1 - p), s * (1 + p)); } } },
  // déflagration : basse qui plonge, grondement, souffle
  deflagration({ duree = 3, graine = 131, force = 1 }, put) { const b = alea(graine), l = filtre(), m = filtre(), x = alea(graine + 1); let p = 0; for (let i = 0; i < duree * F; i++) { const t = i / F, n = b(); p += (26 + 120 * Math.exp(-t * 7)) / F; const s = Math.tanh(1.8 * Math.sin(TAU * p)) * Math.exp(-t * 1.6), gr = l(n, 190 + 2600 * Math.exp(-t * 6))[0] * Math.exp(-t * 2.1) * 1.5, c = m(x(), 5200, .7)[1] * Math.exp(-t * 38) * .8; const e = Math.min(1, t / .0015) * Math.min(1, (duree - t) / .3) * force; put(i, (s + gr + c) * e * .8, (s + gr * .85 + c) * e * .8); } },
};

// piste : [[t, instrument, { volume, echo, ...réglages }]]. Renvoie un WAV 48 kHz stéréo 16 bits.
export function synthetiser(piste, duree) {
  const N = Math.ceil(duree * F), G = new Float32Array(N), D = new Float32Array(N), eg = new Float32Array(N), ed = new Float32Array(N);
  for (const [t0, nom, o = {}] of piste) {
    const ins = INSTRUMENTS[nom]; if (!ins) throw new Error('Instrument inconnu : ' + nom + ' (connus : ' + Object.keys(INSTRUMENTS).join(', ') + ')');
    const v = o.volume ?? .5, r = o.echo ?? .3, d = Math.round(t0 * F);
    ins(o, (i, g, dr) => { i += d; if (i < 0 || i >= N) return; G[i] += g * v; D[i] += dr * v; eg[i] += g * v * r; ed[i] += dr * v * r; });
  }
  // Réverbération : 8 lignes à retard croisées (matrice de Householder), aigus amortis.
  const tailles = [1557, 1899, 2137, 2473, 2917, 3331, 3761, 4259], L = tailles.map(n => new Float32Array(n)), pos = tailles.map(() => 0), am = tailles.map(() => 0);
  for (let i = 0; i < N; i++) {
    const v = L.map((l, k) => { am[k] += .42 * (l[pos[k]] - am[k]); return am[k]; }), s = v.reduce((a, b) => a + b, 0) / 4;
    for (let k = 0; k < 8; k++) { L[k][pos[k]] = (k & 1 ? ed[i] : eg[i]) + (v[k] - s) * .87; pos[k] = (pos[k] + 1) % tailles[k]; }
    G[i] += (v[0] + v[2] + v[4] + v[6]) * .5; D[i] += (v[1] + v[3] + v[5] + v[7]) * .5;
  }
  const b = Buffer.alloc(44 + N * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(F, 24); b.writeUInt32LE(F * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { const f = Math.min(1, i / 400, (N - i) / (F * .35)); b.writeInt16LE(Math.round(Math.tanh(G[i] * f * .8) * 32000), 44 + i * 4); b.writeInt16LE(Math.round(Math.tanh(D[i] * f * .8) * 32000), 46 + i * 4); }
  return b;
}
