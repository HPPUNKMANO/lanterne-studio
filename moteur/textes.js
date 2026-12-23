// Textes à l'écran, dessinés en 2D. *mot* = couleur d'accent. Chaque mot monte à son tour.
import * as THREE from 'three';
import { borne, sortie, doux } from './outils.js';

// Zones sûres (fractions de l'image) : boutons de TikTok/Shorts à droite, légende en bas, onglets en haut.
export const ZONES = { portrait: { g: .065, d: .845, h: .115, b: .72 }, paysage: { g: .06, d: .94, h: .07, b: .9 } };
export const STYLES = {
  titre: { police: 'Georgia', poids: 700, taille: .098, interligne: 1.1 },
  phrase: { police: 'Georgia', poids: 700, taille: .074, interligne: 1.16 },
  note: { police: 'Bahnschrift', poids: 500, taille: .043, interligne: 1.3 },
};

export class Textes {
  constructor(L, H, liste, couleurs = {}) {
    this.L = L; this.H = H; this.liste = liste; this.c = { texte: '#fff6e2', accent: '#ffc65c', ombre: '#050b18', ...couleurs };
    this.toile = new OffscreenCanvas(L, H); this.x = this.toile.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.toile);
    this.texture.premultiplyAlpha = true; this.texture.generateMipmaps = false; this.texture.minFilter = THREE.LinearFilter;
    this.zone = ZONES[H > L ? 'portrait' : 'paysage'];
    this.alertes = [];
    this.pages = liste.map(t => this.composer(t));
  }
  composer(t) {
    const s = STYLES[t.style ?? 'phrase'], base = Math.min(this.L, this.H), taille = Math.round(s.taille * base * (t.echelle ?? 1)), x = this.x;
    x.font = `${s.poids} ${taille}px "${s.police}", serif`;
    const g = this.zone.g * this.L, largeur = (this.zone.d - this.zone.g) * this.L, lignes = [];
    for (const brut of t.contenu.split('\n')) {
      let ligne = { mots: [], l: 0 }, accent = false;
      for (let mot of brut.split(' ')) {
        if (mot.startsWith('*')) { accent = true; mot = mot.slice(1); }
        const fin = /\*[.,!?…]*$/.test(mot); mot = mot.replace('*', '');
        const l = x.measureText(mot).width, e = x.measureText(' ').width;
        if (ligne.mots.length && ligne.l + e + l > largeur) { lignes.push(ligne); ligne = { mots: [], l: 0 }; }
        const px = ligne.mots.length ? ligne.l + e : 0;
        ligne.mots.push({ mot, px, accent }); ligne.l = px + l;
        if (fin) accent = false;
      }
      lignes.push(ligne);
    }
    const pas = taille * s.interligne, haut = (t.y ?? .16) * this.H, bas = haut + lignes.length * pas;
    if (haut < this.zone.h * this.H || bas > this.zone.b * this.H || lignes.some(l => l.l > largeur)) this.alertes.push(`Texte hors zone sûre : « ${t.contenu.replace('\n', ' ')} »`);
    const nb = t.contenu.split(/\s+/).filter(m => /[\p{L}\d]/u.test(m)).length;
    if ((t.fin - t.debut) < .6 + nb * .2) this.alertes.push(`Texte trop bref (${(t.fin - t.debut).toFixed(1)} s pour ${nb} mots) : « ${t.contenu.replace('\n', ' ')} »`);
    return { ...t, police: x.font, taille, pas, haut, g, largeur, lignes };
  }
  dessiner(temps) {
    const x = this.x; x.clearRect(0, 0, this.L, this.H); x.textBaseline = 'alphabetic';
    for (const p of this.pages) {
      if (temps < p.debut || temps >= p.fin) continue;
      const depart = doux(p.fin - .22, p.fin, temps); let n = 0;
      x.font = p.police;
      p.lignes.forEach((l, i) => {
        const x0 = p.centre ? p.g + (p.largeur - l.l) / 2 : p.g;
        for (const m of l.mots) {
          // Le tout premier texte est visible dès l'image 0 : c'est l'accroche.
          const k = p.debut === 0 ? 1 : borne((temps - p.debut - n * .055) / .38), e = sortie(k); n++;
          if (k <= 0) continue;
          x.globalAlpha = Math.min(1, k * 1.8) * (1 - depart);
          const py = p.haut + p.taille * .86 + i * p.pas + (1 - e) * p.taille * .55 - depart * p.taille * .25;
          x.shadowColor = this.c.ombre; x.shadowBlur = p.taille * .34; x.shadowOffsetY = p.taille * .03;
          x.fillStyle = m.accent ? this.c.accent : this.c.texte;
          x.lineJoin = 'round'; x.lineWidth = p.taille * .09; x.strokeStyle = this.c.ombre + 'b0';
          x.strokeText(m.mot, x0 + m.px, py);
          x.shadowBlur = 0; x.shadowOffsetY = 0; x.fillText(m.mot, x0 + m.px, py);
        }
      });
    }
    x.globalAlpha = 1; this.texture.needsUpdate = true;
    return this.texture;
  }
}
