// Plans 2D en papier découpé. parametres.acte : 'avant' (la mer monte) ou 'apres' (sous la mer).
import { Scene2D } from 'lanterne/calques.js';
import { hasard, doux, mix, sortie } from 'lanterne/outils.js';

const C = { nuit: ['#141a42', '#1b2454', '#243168', '#30417e', '#425695'], lune: '#f8e7c0', creme: '#f3e6cb', rouge: '#d8543c', rougeS: '#a93a2f', or: '#ffc65c', mer: ['#2c6f8e', '#1f5a7d', '#17466a', '#103455', '#0a2341'], encre: '#0c1330' };
const relief = (x, f, k = .45, dy = 7) => { x.shadowColor = `rgba(4,6,26,${k})`; x.shadowBlur = f; x.shadowOffsetY = dy; x.shadowOffsetX = 2; };
const plat = x => { x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = x.shadowOffsetX = 0; };
const poly = (x, pts, c) => { x.fillStyle = c; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.fill(); };

// Phare de papier : (cx, bas) = pied, H = hauteur totale.
function phare(x, cx, bas, H, lueur) {
  const u = H / 620, X = v => cx + v * u, Y = v => bas - v * u, larg = v => 74 - v * .068;
  relief(x, 10 * u);
  for (let i = 0; i < 6; i++) { const a = i * 72, b = a + 73; poly(x, [[X(-larg(a)), Y(a)], [X(larg(a)), Y(a)], [X(larg(b)), Y(b)], [X(-larg(b)), Y(b)]], i % 2 ? C.creme : C.rouge); }
  plat(x); poly(x, [[X(larg(0) * .35), Y(0)], [X(larg(0)), Y(0)], [X(larg(433)), Y(433)], [X(larg(433) * .35), Y(433)]], 'rgba(20,16,60,.20)');
  for (const v of [110, 250, 390]) { x.fillStyle = C.encre; x.beginPath(); x.roundRect(X(-13), Y(v + 44), 26 * u, 44 * u, [13 * u, 13 * u, 0, 0]); x.fill(); x.fillStyle = lueur; x.beginPath(); x.roundRect(X(-8), Y(v + 38), 16 * u, 34 * u, [8 * u, 8 * u, 0, 0]); x.fill(); }
  relief(x, 8 * u); poly(x, [[X(-52), Y(432)], [X(52), Y(432)], [X(68), Y(458)], [X(-68), Y(458)]], C.encre);
  x.fillStyle = C.encre; x.fillRect(X(-72), Y(468), 144 * u, 12 * u); plat(x);
  x.strokeStyle = C.encre; x.lineWidth = 5 * u; x.beginPath(); for (let i = -3; i <= 3; i++) { x.moveTo(X(i * 22), Y(466)); x.lineTo(X(i * 22), Y(498)); } x.moveTo(X(-69), Y(497)); x.lineTo(X(69), Y(497)); x.stroke();
  x.fillStyle = lueur; x.fillRect(X(-34), Y(556), 68 * u, 90 * u); x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.ellipse(X(0), Y(513), 16 * u, 26 * u, 0, 0, 7); x.fill();
  x.lineWidth = 6 * u; x.beginPath(); for (const k of [-34, -12, 12, 34]) { x.moveTo(X(k), Y(556)); x.lineTo(X(k), Y(466)); } x.stroke();
  relief(x, 8 * u); x.fillStyle = C.rougeS; x.beginPath(); x.moveTo(X(-46), Y(554)); x.quadraticCurveTo(X(-36), Y(600), X(0), Y(606)); x.quadraticCurveTo(X(36), Y(600), X(46), Y(554)); x.fill(); x.beginPath(); x.arc(X(0), Y(610), 9 * u, 0, 7); x.fill(); x.fillRect(X(-2), Y(645), 4 * u, 36 * u); plat(x);
}
// Rangée de vagues : crêtes recourbées, puis deux liserés de papier plus clair.
function vague(coul, pas, haut, sens = 1) {
  return (x, l, h) => {
    const trace = dy => { x.beginPath(); x.moveTo(-pas, h); for (let a = -pas; a <= l + pas; a += pas) { const y = 90 + dy, q = v => sens > 0 ? a + v * pas : a + pas - v * pas;
      if (a === -pas) x.lineTo(sens > 0 ? a : a, y + haut); if (sens > 0) { x.bezierCurveTo(q(.32), y + haut, q(.52), y + haut * .1, q(.80), y); x.bezierCurveTo(q(.93), y + haut * .02, q(.99), y + haut * .34, q(.87), y + haut * .46); x.bezierCurveTo(q(.90), y + haut * .8, q(.94), y + haut, q(1), y + haut); }
      else { x.bezierCurveTo(q(.94), y + haut, q(.90), y + haut * .8, q(.87), y + haut * .46); x.bezierCurveTo(q(.99), y + haut * .34, q(.93), y + haut * .02, q(.80), y); x.bezierCurveTo(q(.52), y + haut * .1, q(.32), y + haut, q(0), y + haut); } } x.lineTo(l + pas, h); x.closePath(); };
    x.fillStyle = coul[0]; trace(0); x.fill(); x.save(); trace(0); x.clip(); relief(x, 14, .35, -3); x.fillStyle = coul[1]; trace(34); x.fill(); x.fillStyle = coul[2]; trace(84); x.fill(); for (let i = 1; i < 7; i++) { x.fillStyle = coul[i % 3]; trace(84 + i * 190); x.fill(); } x.restore();
  };
}
const nuage = (c1, c2) => (x, l, h) => { const f = (dy, c, k) => { x.fillStyle = c; x.beginPath(); for (const [a, b, r] of [[.18, .72, .2], [.36, .5, .3], [.58, .42, .34], [.78, .66, .24]]) { x.moveTo(a * l, b * h); x.arc(a * l, (b + dy) * h, r * h * k, 0, 7); } x.rect(.12 * l, (.68 + dy) * h, .74 * l, .2 * h * k); x.fill(); }; f(0, c1, 1); x.save(); relief(x, 10, .25); f(.1, c2, .82); x.restore(); };
const meduse = (c1, c2, c3) => (x, l, h) => { const cx = l / 2, r = l * .36, y = h * .3; x.lineCap = 'round';
  for (let i = -3; i <= 3; i++) { x.strokeStyle = i % 2 ? c2 : c3; x.lineWidth = l * (i % 2 ? .035 : .055); x.beginPath(); x.moveTo(cx + i * r * .27, y); x.bezierCurveTo(cx + i * r * .3 + 26, y + h * .2, cx + i * r * .3 - 26, y + h * .36, cx + i * r * .34, y + h * (.62 - Math.abs(i) * .06)); x.stroke(); }
  relief(x, 8, .3); x.fillStyle = c1; x.beginPath(); x.moveTo(cx - r, y); x.bezierCurveTo(cx - r, y - r * 1.35, cx + r, y - r * 1.35, cx + r, y); for (let i = 0; i < 6; i++) x.quadraticCurveTo(cx + r - (i + .5) * r / 3, y + r * .24, cx + r - (i + 1) * r / 3, y); x.fill();
  plat(x); x.fillStyle = c2; for (const k of [-.5, 0, .5]) { x.beginPath(); x.ellipse(cx + k * r, y - r * (.42 - Math.abs(k) * .25), r * .12, r * .24, k * .7, 0, 7); x.fill(); } };
const poisson = (c1, c2) => (x, l, h) => { x.fillStyle = c2; x.beginPath(); x.moveTo(l * .3, h * .5); x.lineTo(l * .05, h * .18); x.lineTo(l * .13, h * .5); x.lineTo(l * .05, h * .82); x.fill(); x.fillStyle = c1; x.beginPath(); x.moveTo(l * .95, h * .5); x.quadraticCurveTo(l * .6, h * .02, l * .22, h * .5); x.quadraticCurveTo(l * .6, h * .98, l * .95, h * .5); x.fill(); x.fillStyle = c2; x.fillRect(l * .5, h * .27, l * .06, h * .46); x.fillStyle = C.encre; x.beginPath(); x.arc(l * .8, h * .44, h * .06, 0, 7); x.fill(); };
const bateau = (x, l, h) => { relief(x, 6); poly(x, [[l * .5, h * .1], [l * .72, h * .56], [l * .28, h * .56]], '#e4d6b8'); poly(x, [[l * .5, h * .1], [l * .72, h * .56], [l * .5, h * .56]], '#c9b997'); poly(x, [[l * .06, h * .46], [l * .5, h * .62], [l * .94, h * .46], [l * .74, h * .9], [l * .26, h * .9]], '#fff6e2'); plat(x); poly(x, [[l * .5, h * .62], [l * .94, h * .46], [l * .74, h * .9], [l * .5, h * .9]], '#e0d2b4'); };
const herbe = (c, n, haut, g) => (x, l, h) => { const r = hasard(g); for (let i = 0; i < n; i++) { const a = (i + r() * .7) / n * l, H = haut * (.55 + .6 * r()), k = (r() - .5) * 90; x.fillStyle = c[i % c.length]; relief(x, 7, .3); x.beginPath(); x.moveTo(a - 20, h); x.bezierCurveTo(a - 32 + k, h - H * .4, a + 34 - k, h - H * .7, a + k, h - H); x.bezierCurveTo(a + 62 - k, h - H * .66, a + 8 + k, h - H * .36, a + 26, h); x.fill(); } plat(x); };
const etoile = (x, a, b, r) => { x.beginPath(); for (let i = 0; i < 8; i++) { const k = i % 2 ? r * .32 : r, t = i * Math.PI / 4; x.lineTo(a + Math.cos(t) * k, b + Math.sin(t) * k); } x.fill(); };

export async function creer(ctx) {
  const { L, H } = ctx.ref, apres = ctx.parametres.acte === 'apres', papier = await ctx.texture('papier-decoupe'), s = new Scene2D(L, H, papier), LX = 2400;
  const ciel = (x, l, h) => { const mx = l * .68, my = h * .42, r = hasard(4); x.fillStyle = C.nuit[0]; x.fillRect(0, 0, l, h);
    [980, 720, 500, 320].forEach((R, i) => { relief(x, 34, .38, 0); x.fillStyle = C.nuit[i + 1]; x.beginPath(); for (let a = 0; a <= 120; a++) { const t = a / 120 * Math.PI * 2, q = R * (1 + .018 * Math.sin(t * 7 + i) + .012 * Math.sin(t * 13 + i * 2)); x.lineTo(mx + Math.cos(t) * q, my + Math.sin(t) * q); } x.fill(); });
    relief(x, 40, .3, 0); x.fillStyle = C.lune; x.beginPath(); x.arc(mx, my, 138, 0, 7); x.fill(); plat(x); x.fillStyle = 'rgba(214,180,120,.35)'; for (const [a, b, q] of [[-50, -40, 30], [40, 30, 42], [60, -60, 18], [-30, 70, 20]]) { x.beginPath(); x.arc(mx + a, my + b, q, 0, 7); x.fill(); }
    x.fillStyle = '#f7e3b0'; for (let i = 0; i < 46; i++) { const a = r() * l, b = r() * h * .55; if (Math.hypot(a - mx, b - my) > 230) etoile(x, a, b, 4 + 9 * r() * r()); } };
  const rangs = [[C.mer[0], '#3a86a3', '#4a9cb4'], [C.mer[1], '#296d92', '#3580a3'], [C.mer[2], '#205880', '#2a6a94'], [C.mer[3], '#17446c', '#1f5480'], [C.mer[4], '#0f2f54', '#153c66']];

  if (!apres) {
    const fond = s.calque(1240, 2080, ciel, { ombre: 0 });
    const n1 = s.calque(620, 260, nuage('#5a6ba6', '#7383ba')), n2 = s.calque(520, 220, nuage('#6c7cb4', '#8b99c9'));
    const loin = s.calque(LX, 900, vague(rangs[0], 200, 46), { ombre: 20 });
    const k = { ouv: { value: 1 }, f: { value: 1 } };
    const rai = [0, 1].map(() => s.lumiere(2600, 900, 'float x=vUv.x; float d=abs(p.y)/(.025+.62*x); c=vec3(1.,.78,.38)*(1.-smoothstep(.55,1.,d))*exp(-x*2.1)*.75*f;', { f: { value: 1 } }));
    const roc = s.calque(1300, 1500, (x, l, h) => { relief(x, 22); const f = (d, c) => poly(x, [[0, h], [0, 830 + d], [120, 800 + d], [190, 742 + d], [330, 716 + d], [470, 720 + d], [560, 768 + d], [640, 790 + d], [700, 900 + d], [800, 960 + d], [860, 1100 + d], [980, 1180 + d], [1040, h]], c); f(0, '#4b4a7c'); f(60, '#3b3b6b'); f(150, '#2d2f5b'); f(280, '#22264d'); phare(x, 350, 728, 640, C.or); });
    const lum = s.lumiere(900, 900, 'float r=length(p); c=vec3(1.,.72,.32)*(.5*exp(-r*5.5)+.7*exp(-r*22.))*(1.-smoothstep(.7,1.,r))*f;', { f: { value: 1 } });
    const v = [1, 2].map(i => s.calque(LX, 1500, vague(rangs[i], [0, 260, 320][i], [0, 74, 96][i], i % 2 ? -1 : 1), { ombre: 26 }));
    const nef = s.calque(230, 200, bateau, { ombre: 14 });
    v.push(...[3, 4].map(i => s.calque(LX, 2100, vague(rangs[i], [0, 0, 0, 390, 470][i], [0, 0, 0, 118, 140][i], i % 2 ? -1 : 1), { ombre: 30 })));
    return { scene: s.scene, camera: s.camera, reglages: { sousImages: 4, film: 0, halo: .35, seuil: .82, vignette: .35, grain: .018, contraste: .1 },
      maj(t) {
        const monte = doux(1.8, 5.0, t), z = 1 + .05 * sortie(t / 4.5), px = (z - 1); s.camera.zoom = z; s.camera.position.set(-10 * t, 0, 0); s.camera.updateProjectionMatrix();
        fond.position.set(-9 * t, 0, 0); n1.position.set(330 - 26 * t, 700, 0); n2.position.set(-330 + 20 * t, 90, 0);
        loin.position.set(40 * Math.sin(t * .7), -560 + 8 * Math.sin(t * 1.6) + monte * 240, 0);
        roc.position.set(60, -330, 0); const lx = 60 - 650 + 350, ly = -330 + 750 - 728 + 640 / 620 * 513;
        const a = t * 1.25 + .5, c = Math.cos(a);
        rai.forEach((m, i) => { const q = i ? -c : c, e = Math.sign(q) * Math.max(.12, Math.abs(q)); m.scale.set(e, .55 + .45 * Math.abs(q), 1); m.position.set(lx + 1300 * e, ly, 0); m.rotation.z = 0; m.material.side = 2; m.material.uniforms.f.value = (.25 + .75 * Math.abs(q)); });
        lum.position.set(lx, ly, 0); lum.material.uniforms.f.value = .9 + .1 * Math.sin(t * 5);
        [-420, -560, -1010, -1190].forEach((y, i) => { const d = i % 2 ? 1 : -1; v[i].position.set(d * (70 * Math.sin(t * (.8 + .1 * i) + i) + 26 * t), y - 170 + 16 * Math.sin(t * 1.7 + i * 1.3) + monte * [900, 1150, 1440, 1560][i], 0); });
        const ny = v[1].position.y + 750 - 60; nef.position.set(250 - 34 * t, ny + 10 * Math.sin(t * 2.1), 0); nef.rotation.z = .13 * Math.sin(t * 1.9 + .6);
      } };
  }
  const fond = s.calque(1240, 2080, (x, l, h) => { ciel(x, l, h); }, { ombre: 0 });
  const nef = s.calque(250, 216, bateau, { ombre: 14 });
  const surf = s.calque(LX, 2000, vague(['#2f86a0', '#1f6585', '#19567a'], 240, 58), { ombre: 26 });
  const bandes = [['#15496d', 0], ['#113d60', 250], ['#0d3152', 520], ['#0a2745', 800]].map(([c, d], i) => s.calque(1400, 1500, (x, l, h) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let a = 0; a <= 100; a++) x.lineTo(a / 100 * l, 70 + 34 * Math.sin(a * .09 + i * 1.7) + 16 * Math.sin(a * .21 + i)); x.lineTo(l, h); x.fill(); }, { ombre: 34, force: .42 }));
  const rai = [0, 1].map(() => s.lumiere(2300, 800, 'float x=vUv.x; float d=abs(p.y)/(.03+.6*x); c=vec3(.16,.80,.95)*(1.-smoothstep(.5,1.,d))*exp(-x*2.2)*.62*f;', { f: { value: 1 } }));
  const tour = s.calque(560, 960, (x, l, h) => phare(x, l / 2, h - 40, 800, '#7af0ff'));
  const sable = s.calque(1400, 700, (x, l, h) => { const f = (d, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let a = 0; a <= 100; a++) x.lineTo(a / 100 * l, 120 + d + 40 * Math.sin(a * .06 + 1 + d) + 10 * Math.sin(a * .2)); x.lineTo(l, h); x.fill(); }; relief(x, 16); f(0, '#4d5a86'); f(70, '#3c4874'); f(170, '#2d3862'); });
  const lum = s.lumiere(1100, 1100, 'float r=length(p); c=vec3(.22,.85,1.)*(.5*exp(-r*5.)+.6*exp(-r*20.))*(1.-smoothstep(.7,1.,r))*f;', { f: { value: 1 } });
  const teintes = [['#7af0ff', '#d6fbff', '#38b8dc'], ['#c79bff', '#efe0ff', '#8f62e0'], ['#ff9fb4', '#ffe3e6', '#e0647f']];
  const med = [[330, 60, .9, 0], [-400, -60, .62, 1], [395, -330, .55, 2], [-330, 190, .4, 0], [150, 40, .34, 1]].map(([a, b, k, c]) => { const g = s.calque(300, 460, meduse(...teintes[c]), { ombre: 16 }); g.scale.setScalar(k); g.userData.p = [a, b]; const h = s.lumiere(620 * k, 620 * k, 'float r=length(p); c=vec3(.2,.6,.8)*.28*exp(-r*3.2)*(1.-smoothstep(.6,1.,r));'); return [g, h]; });
  const pois = [0, 1, 2, 3, 4, 5, 6].map(i => { const g = s.calque(150, 84, poisson(i % 2 ? '#ffb84f' : '#ff7a5c', '#fff0d2'), { ombre: 10 }); g.scale.setScalar(.62 + .1 * (i % 3)); return g; });
  const h1 = s.calque(1400, 760, herbe(['#1f6b6a', '#2a8076', '#185a60'], 13, 420, 3), { ombre: 22 }), h2 = s.calque(1400, 760, herbe(['#0f3a4e', '#134659', '#0c3044'], 9, 520, 8), { ombre: 30 });
  return { scene: s.scene, camera: s.camera, reglages: { sousImages: 4, film: 0, halo: .45, seuil: .78, vignette: .4, grain: .018, contraste: .1 },
    maj(t) {
      s.camera.zoom = 1.07 - .05 * sortie(t / 3.2); s.camera.updateProjectionMatrix();
      fond.position.set(0, 330, 0); surf.position.set(50 * Math.sin(t * .8), -520 + 8 * Math.sin(t * 1.6), 0);
      nef.position.set(-250 + 40 * t, 432 + 9 * Math.sin(t * 2), 0); nef.rotation.z = .1 * Math.sin(t * 1.8);
      bandes.forEach((b, i) => b.position.set(14 * Math.sin(t * .5 + i), 190 - 750 + 70 - i * 235 + 6 * Math.sin(t + i), 0));
      sable.position.set(0, -905, 0); tour.position.set(-40, -270, 0); tour.rotation.z = -.105;
      const r = 480 - 40 - 800 / 620 * 513, lx = -40 - Math.sin(.105) * r * 1 + 0, ly = -270 - r * Math.cos(.105), LXX = lx, c = Math.cos(t * 1.1 + .3);
      rai.forEach((m, i) => { const q = i ? -c : c, e = Math.sign(q) * Math.max(.12, Math.abs(q)); m.scale.set(e, .55 + .45 * Math.abs(q), 1); m.position.set(LXX + 1150 * e, ly, 0); m.material.side = 2; m.material.uniforms.f.value = .3 + .7 * Math.abs(q); });
      lum.position.set(LXX, ly, 0); lum.material.uniforms.f.value = .9 + .12 * Math.sin(t * 2.3);
      med.forEach(([g, hal], i) => { const [a, b] = g.userData.p, y = b + 34 * t + 12 * Math.sin(t * 2.4 + i), x = a + 14 * Math.sin(t * .8 + i * 2), k = g.userData.k ??= g.scale.x, bat = .06 * Math.sin(t * 4.2 + i * 1.7); g.position.set(x, y, 0); g.scale.set(k * (1 - bat), k * (1 + bat), 1); g.rotation.z = .1 * Math.sin(t * .9 + i); hal.position.set(x, y + 90 * k, 0); });
      pois.forEach((g, i) => { g.position.set(-620 + 175 * t + (i * 137) % 420 - 60, -470 + (i * 83) % 260 + 10 * Math.sin(t * 3 + i), 0); g.rotation.z = .08 * Math.sin(t * 4 + i); });
      h1.position.set(8 * Math.sin(t * .9), -640, 0); h1.rotation.z = .012 * Math.sin(t * 1.1); h2.position.set(-14 * Math.sin(t * .8), -770, 0); h2.rotation.z = .016 * Math.sin(t + 1);
    } };
}
