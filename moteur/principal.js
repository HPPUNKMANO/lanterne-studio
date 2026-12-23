// Page pilotée par lanterne.mjs : lit une tâche, calcule les images demandées, les renvoie une par une.
import * as THREE from 'three';
import { Moteur } from './moteur.js';
import { Textes } from './textes.js';

const cle = new URLSearchParams(location.search).get('cle');
const post = (chemin, corps, extra = {}) => fetch('/api/' + chemin, { method: 'POST', body: corps, headers: { 'x-cle': cle, ...extra } }).then(r => { if (!r.ok) throw new Error(chemin + ' ' + r.status); return r; });
const alarme = e => post('erreur', String(e?.stack ?? e)).catch(() => {});
addEventListener('error', e => alarme(e.error ?? e.message));
addEventListener('unhandledrejection', e => alarme(e.reason));
const cerr = console.error; console.error = (...a) => { cerr(...a); alarme(a.map(String).join(' ')); };

try {
  const tache = await (await fetch('/api/tache')).json();
  const video = tache.video ? (await import(`/videos/${tache.video}/video.js`)).default : null;
  const L = tache.largeur, H = tache.hauteur;
  const moteur = new Moteur({ largeur: L, hauteur: H, sousImages: tache.sousImages });
  const gl = moteur.gl, info = gl.getExtension('WEBGL_debug_renderer_info');
  const carte = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'inconnue';
  await post('journal', 'Carte graphique : ' + carte);

  if (tache.mode === 'vignettes') {
    for (const { id, parametres } of tache.textures) {
      moteur.atelier.utilisees.set(id, parametres);
      await post('vignette', await moteur.atelier.vignette(id, moteur), { 'x-id': id });
    }
    await post('fin', '{}');
  } else {
    const ips = video.ips ?? 30, plans = [];
    for (const p of video.plans) {
      const t0 = performance.now(), mod = await import(p.bloc ? `/modes/${p.bloc === '3d' ? '3d' : '2d'}/plan-${p.bloc}.js` : `/videos/${tache.video}/${p.module}`);
      const ctx = { THREE, moteur, L, H, video, plan: p, ref: { L: video.largeur, H: video.hauteur }, parametres: p.parametres ?? {}, texture: (id, q, o) => moteur.atelier.texture(id, q, o) };
      const plan = await mod.creer(ctx); plan.reglages = { ...plan.reglages, ...p.reglages };
      plan.camera.updateMatrixWorld();
      plans.push({ ...p, plan });
      await post('journal', `Plan « ${p.id} » prêt en ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    }
    // three.js calcule la sphère englobante d'un objet animé une seule fois, à sa première image, et s'en sert pour trier l'ordre de dessin :
    // l'image dépendait donc de la première image demandée. On la fige ici, au début de chaque plan, toujours dans le même ordre.
    const figes = new Set();
    for (const { plan } of plans) { plan.maj(0); plan.scene.updateMatrixWorld(); plan.scene.traverse(o => { if (figes.has(o)) return; figes.add(o); if (o.isSkinnedMesh || o.isInstancedMesh) o.computeBoundingSphere(); else if (o.geometry && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); }); }
    const textes = new Textes(L, H, video.textes ?? [], video.couleurs);
    for (const a of textes.alertes) await post('alerte', a);
    let envoi = Promise.resolve();
    for (let i = 0; i < tache.images.length; i++) {
      const image = tache.images[i], t = image / ips;
      // Pendant un recouvrement, le plan suivant arrive par-dessus le précédent.
      const actifs = plans.filter(p => t >= p.debut && t < p.fin);
      if (!actifs.length) throw new Error('Aucun plan à ' + t.toFixed(2) + ' s');
      const [a, b] = actifs.slice(-2);
      moteur.rendrePlan(a.plan, t - a.debut, ips, image, moteur.planA);
      if (b) moteur.rendrePlan(b.plan, t - b.debut, ips, image, moteur.planB);
      const k = b ? (t - b.debut + .5 / ips) / (a.fin - b.debut) : 0;
      const px = moteur.assembler(b, k, b?.transition, textes.dessiner(t));
      await envoi;
      envoi = post('image', px.slice(), { 'x-image': String(image) });
    }
    await envoi;
    const utilisees = [...moteur.atelier.utilisees].map(([id, parametres]) => ({ id, parametres }));
    if (tache.vignettes) for (const { id } of utilisees) await post('vignette', await moteur.atelier.vignette(id, moteur), { 'x-id': id });
    await post('fin', JSON.stringify({ utilisees, carte }));
  }
} catch (e) { await alarme(e); }
