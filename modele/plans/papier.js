// Plan 2D de départ : collines de papier découpé et soleil. À remplacer.
import { Scene2D } from 'lanterne/calques.js';

export async function creer(ctx) {
  const { L, H } = ctx.ref, s = new Scene2D(L, H, await ctx.texture('papier-decoupe')), l = Math.round(L * 1.2);
  const ciel = s.calque(l, Math.round(H * 1.1), (x, a, b) => { x.fillStyle = '#23405f'; x.fillRect(0, 0, a, b); }, { ombre: 0 });
  const soleil = s.calque(420, 420, (x, a) => { x.fillStyle = '#ffc65c'; x.beginPath(); x.arc(a / 2, a / 2, a * .42, 0, 7); x.fill(); });
  const collines = ['#4f7f86', '#356673', '#214a5c'].map((c, i) => s.calque(l, Math.round(H * .6), (x, a, b) => {
    x.fillStyle = c; x.beginPath(); x.moveTo(0, b); for (let k = 0; k <= 80; k++) x.lineTo(k / 80 * a, 90 + 50 * Math.sin(k * .09 + i * 2) + 18 * Math.sin(k * .23 + i)); x.lineTo(a, b); x.fill(); }));
  return { scene: s.scene, camera: s.camera, reglages: { sousImages: 4, film: 0, halo: .3, seuil: .85, vignette: .35, grain: .018 },
    maj(t) { ciel.position.set(0, 0, 0); soleil.position.set(L * .18, -H * .12 + 22 * t, 0); collines.forEach((c, i) => c.position.set((i - 1) * 8 * t, -H * (.26 + .12 * i), 0)); } };
}
