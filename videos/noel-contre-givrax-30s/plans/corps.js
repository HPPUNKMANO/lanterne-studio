// Corps articulé commun aux deux personnages : squelette, pose par cinématique inverse, mains et visage.
import * as THREE from 'three';
import { Rig, V3, v3, ik, eul, orienter } from './rig.js';
import { sm, smax, cone, ell } from './sdf.js';
const norm = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const BAS = V3(0, -1, 0);

export class Corps {
  // J : points de repos du côté gauche (+x) ; main : { taille, doigts, griffes }
  constructor(J, { main, tete, chaines = {} }) {
    this.J = J; const m = p => [-p[0], p[1], p[2]], R = { bassin: J.bassin, dos: J.dos, torse: J.torse, cou: J.cou, tete: J.tete, machoire: tete(0, -.15, -.05), sourcilG: tete(.36, .42, .85), sourcilD: tete(-.36, .42, .85), joueG: tete(.42, -.3, .7), joueD: tete(-.42, -.3, .7) };
    for (const [c, s] of [['G', 1], ['D', -1]]) {
      const k = p => s > 0 ? p : m(p); R['clav' + c] = k([J.epaule[0] * .3, J.epaule[1], J.epaule[2]]); R['bras' + c] = k(J.epaule); R['avant' + c] = k(J.coude); R['main' + c] = k(J.poignet);
      R['cuisse' + c] = k(J.hanche); R['tibia' + c] = k(J.genou); R['pied' + c] = k(J.cheville); R['orteil' + c] = k(J.orteil);
      R['oeil' + c] = tete(s * J.oeil[0], J.oeil[1], J.oeil[2]); R['haut' + c] = R['oeil' + c]; R['bas' + c] = R['oeil' + c];
    }
    // repère de la main : d vers les doigts, n sortant de la paume, v vers le pouce (devant)
    const d = norm([J.poignet[0] - J.coude[0], J.poignet[1] - J.coude[1], J.poignet[2] - J.coude[2]]), v = norm([-d[2] * d[0], -d[2] * d[1], 1 - d[2] * d[2]]), n = croix(d, v).map(x => x), T = main.taille; if (n[0] > 0) n.forEach((x, i) => n[i] = -x);
    this.M = { d, v, n, T }; const P = (u, a, b) => [0, 1, 2].map(i => J.poignet[i] + (d[i] * u + v[i] * a + n[i] * b) * T); this.local = P;
    this.doigts = (main.griffes ? [[-.034, .1, .13], [-.012, .108, .155], [.012, .108, .15], [.034, .1, .125]] : [[-.040, .096, .066], [-.0135, .103, .078], [.0135, .103, .076], [.040, .096, .066]]).map(([a, u, l], i) => ({ n: 'd' + i, A: P(u, a, .004), B: P(u + l * .52, a * 1.12, .009), C: P(u + l, a * 1.18, .02), r: main.griffes ? .0125 : .0205 }));
    this.doigts.push({ n: 'd4', A: P(.03, .042, .012), B: P(.066, .078, .024), C: P(.108, .088, .034), r: main.griffes ? .014 : .0225, pouce: true });
    for (const f of this.doigts) for (const [c, k] of [['G', p => p], ['D', m]]) { R[f.n + 'a' + c] = k(f.A); R[f.n + 'b' + c] = k(f.B); }
    this.griffes = main.griffes; for (const c in chaines) R[c] = chaines[c];
    this.rig = new Rig(R); const L = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    this.l = { b: L(J.epaule, J.coude), a: L(J.coude, J.poignet), c: L(J.hanche, J.genou), t: L(J.genou, J.cheville) };
  }
  // champ de distance de la main gauche
  champMain(x, y, z) {
    const { d, v, n, T } = this.M, J = this.J.poignet, X = x - J[0], Y = y - J[1], Z = z - J[2], u = (X * d[0] + Y * d[1] + Z * d[2]) / T, a = (X * v[0] + Y * v[1] + Z * v[2]) / T, b = (X * n[0] + Y * n[1] + Z * n[2]) / T, G = this.griffes;
    let r = G ? ell(u, a, b, .055, 0, 0, .066, .042, .019) : ell(u, a, b, .052, 0, 0, .066, .056, .031); r = sm(r, cone(u, a, b, [-.05, 0, 0], [.03, 0, 0], G ? .021 : .036, G ? .024 : .036), .03) * T;
    for (const f of this.doigts) { const k = f.r * T; r = sm(r, sm(cone(x, y, z, f.A, f.B, k * 1.05, k * .95), cone(x, y, z, f.B, f.C, k * .98, G ? k * .12 : k * .8), .006), (f.pouce ? .024 : .013) * T); if (G) r = sm(r, Math.hypot(x - f.B[0], y - f.B[1], z - f.B[2]) - k * 1.25, .01); }
    return r;
  }
  capsMain(c) { const k = c === 'G' ? p => p : p => [-p[0], p[1], p[2]], T = this.M.T, L = [['main' + c, k(this.local(-.02, 0, 0)), k(this.local(.075, 0, 0)), .045 * T]]; for (const f of this.doigts) L.push([f.n + 'a' + c, k(f.A.map((q, i) => q + (f.B[i] - q) * .2)), k(f.B), f.r * T], [f.n + 'b' + c, k(f.B), k(f.C), f.r * T]); return L; }

  poser(P) {
    const g = this.rig, J = this.J, [rx, ry, rz, cap] = P.r, Y = eul(0, cap, 0), loc = (x, y, z) => V3(x, y, z).applyQuaternion(Y).add(V3(rx, ry, rz)), dir = (x, y, z) => V3(x, y, z).applyQuaternion(Y), b = P.b, s = P.s, h = P.h;
    g.met('bassin', loc(J.bassin[0] + b[0], J.bassin[1] + b[1], J.bassin[2] + b[2]), Y.clone().multiply(eul(b[3], b[5], b[4])));
    g.suit('dos', 'bassin', eul(s[0] * .5, s[2] * .5, s[1] * .5)); g.suit('torse', 'dos', eul(s[0] * .5, s[2] * .5, s[1] * .5));
    g.suit('cou', 'torse', eul(h[0] * .4, h[2] * .4, h[1] * .4)); g.suit('tete', 'cou', eul(h[0] * .6, h[2] * .6, h[1] * .6));
    const f = P.f, un = V3(1, 1, 1);
    g.suit('machoire', 'tete', eul(f[0] * .42, 0, 0));
    for (const [c, k] of [['G', 1], ['D', -1]]) {
      const M = c === 'G' ? P.mg : P.md, F = c === 'G' ? P.pg : P.pd, T = loc(M[0], M[1], M[2]), h0 = this.griffes ? 1.15 : 1;
      const S0 = g.point('torse', g.repos['bras' + c]), haut = Math.max(-.25, Math.min(1, (T.y - S0.y) / (this.l.b + this.l.a))); g.suit('clav' + c, 'torse', eul(0, -k * .12 * Math.max(0, V3().subVectors(T, S0).applyQuaternion(Y.clone().invert()).z), k * haut * .5));
      const S = g.point('clav' + c, g.repos['bras' + c]), m = p => k > 0 ? v3(p) : V3(-p[0], p[1], p[2]), dB = V3().subVectors(g.repos['avant' + c], g.repos['bras' + c]), dA = V3().subVectors(g.repos['main' + c], g.repos['avant' + c]);
      const A = ik(S, T, dir(k * (.75 + (M[11] ?? 0)), -.7, -.55), this.l.b, this.l.a, dB, dA, V3(0, 0, 1)); g.met('bras' + c, S, A.q1); g.met('avant' + c, A.E, A.q2);
      const d0 = m(this.M.d), n0 = m(this.M.n), D = dir(M[3], M[4], M[5]), N = dir(M[6], M[7], M[8]), li = Math.max(0, 1 - D.length()); D.addScaledVector(d0.clone().applyQuaternion(A.q2), li + .001); N.addScaledVector(n0.clone().applyQuaternion(A.q2), li + .001); g.met('main' + c, A.F, orienter(d0, n0, D, N));
      this.doigts.forEach((D, i) => { const curl = M[9], ec = M[10] ?? 0, da = v3(D.B).sub(v3(D.A)).normalize(), ax = V3().crossVectors(da, v3(this.M.n)).normalize(); if (k < 0) { ax.y *= -1; ax.z *= -1; } const lat = m(this.M.n).normalize();
        const a = D.pouce ? curl * .75 : curl * (1.35 + .06 * i), w = D.pouce ? curl * 1.0 : curl * 1.75; const q = new THREE.Quaternion().setFromAxisAngle(ax, a); if (ec) q.premultiply(new THREE.Quaternion().setFromAxisAngle(lat, k * ec * (D.pouce ? .5 : (i - 1.5) * .22)));
        g.suit(D.n + 'a' + c, 'main' + c, q); g.suit(D.n + 'b' + c, D.n + 'a' + c, new THREE.Quaternion().setFromAxisAngle(ax, w)); });
      const H = g.point('bassin', g.repos['cuisse' + c]), K = loc(F[0], F[1], F[2]), qp = Y.clone().multiply(eul(F[4], F[3], 0)), B = ik(H, K, dir(k * .12 + Math.sin(F[3]) * .8, .05, 1), this.l.c, this.l.t, V3().subVectors(g.repos['tibia' + c], g.repos['cuisse' + c]), V3().subVectors(g.repos['pied' + c], g.repos['tibia' + c]), V3(0, 0, -1));
      g.met('cuisse' + c, H, B.q1); g.met('tibia' + c, B.E, B.q2); g.met('pied' + c, B.F, qp); g.suit('orteil' + c, 'pied' + c, eul(-Math.max(0, F[4]) * .8, 0, 0));
      // visage : f = [mâchoire, sourcils (-1 colère, +1 surprise), paupières fermées, sourire, regard x, regard y]
      const u = this.J.uniteTete, qt = g.os.tete.q, dec = (n, x, y, z, q) => { g.suit(n, 'tete', q); const o = g.os[n]; g.met(n, o.p.clone().add(V3(x * u, y * u, z * u).applyQuaternion(qt)), o.q); };
      dec('sourcil' + c, f[1] < 0 ? k * f[1] * .05 : 0, f[1] < 0 ? f[1] * .1 : f[1] * .14, 0, eul(0, 0, f[1] < 0 ? -k * f[1] * .42 : -k * f[1] * .10)); dec('joue' + c, k * f[3] * .05, f[3] * .25, f[3] * .04);
      g.suit('oeil' + c, 'tete', eul(-f[5] * .45, f[4] * .5, 0)); const ferme = Math.min(1, Math.max(0, f[2] + (f[1] < 0 ? -f[1] * .16 : 0))); g.suit('haut' + c, 'tete', eul(ferme * 1.15, 0, f[1] < 0 ? k * f[1] * -.22 : 0)); g.suit('bas' + c, 'tete', eul(-Math.max(ferme * .25, f[3] * .42), 0, 0));
    }
  }
  // chaîne souple (bonnet, barbe) : v = déplacements en retard de la tête
  souple(noms, parents, melange, retards, gain) { const g = this.rig, q0 = g.os[parents[0]].q.clone().slerp(g.os[parents[1]].q, melange); let p = null;
    noms.forEach((n, i) => { const w = BAS.clone().addScaledVector(retards[Math.min(i, retards.length - 1)], gain * (i + 1) / noms.length); const q = new THREE.Quaternion().setFromUnitVectors(BAS, w.normalize()).multiply(q0); g.met(n, i ? g.point(noms[i - 1], g.repos[n]) : g.point(parents[0], g.repos[n]), q); }); }
}
export const symetrique = f => (x, y, z) => f(Math.abs(x), y, z);
