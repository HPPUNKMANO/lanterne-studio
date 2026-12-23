// Bibliothèque de textures : on ajoute, on n'écrase jamais.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { BIBLIO, trouverTexture } from './chemins.mjs';

export const empreinte = source => crypto.createHash('sha256').update(source.replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 16);
export const lireIndex = (biblio = BIBLIO) => { const f = path.join(biblio, 'index.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { version: 1, textures: [] }; };
const ecrire = (f, s) => { fs.writeFileSync(f + '.tmp', s); fs.renameSync(f + '.tmp', f); };

// utilisees : [{id, parametres}] ; vignettes : Map id -> PNG. Renvoie { ajoutees, connues }.
export async function enregistrer({ video, utilisees, vignettes, biblio = BIBLIO, date = new Date(), chercher = trouverTexture }) {
  fs.mkdirSync(path.join(biblio, 'textures'), { recursive: true });
  const index = lireIndex(biblio), ajoutees = [], connues = [];
  for (const { id, parametres } of utilisees) {
    const t = chercher(id, video, biblio);
    if (!t) throw new Error('Texture introuvable : ' + id);
    if (t.origine === 'bibliotheque') { connues.push(id); continue; }
    const source = fs.readFileSync(t.fichier, 'utf8'), h = empreinte(source);
    const meme = index.textures.find(e => e.empreinte === h);
    if (meme) { connues.push(meme.id); continue; }
    const png = vignettes.get(id);
    if (!png?.length) throw new Error('Vignette manquante : ' + id);
    // Même nom mais contenu différent : nouvelle entrée numérotée, l'ancienne reste intacte.
    let nom = id, n = 2;
    while (index.textures.some(e => e.id === nom) || fs.existsSync(path.join(biblio, 'textures', nom))) nom = id + '-v' + n++;
    const gen = (await import(pathToFileURL(t.fichier).href + '?h=' + h)).default, d = path.join(biblio, 'textures', nom);
    fs.mkdirSync(d);
    fs.writeFileSync(path.join(d, 'generateur.js'), nom === id ? source : source.replace(/id:\s*(['"])[a-z0-9-]+\1/, "id: '" + nom + "'"), { flag: 'wx' });
    fs.writeFileSync(path.join(d, 'apercu.png'), png, { flag: 'wx' });
    index.textures.push({ id: nom, nom: gen.nom, motsCles: gen.motsCles, ajoutee: date.toISOString().slice(0, 10), premiereVideo: video, parametres: gen.parametres,
      reglagesUtilises: parametres, empreinte: h, generateur: `textures/${nom}/generateur.js`, apercu: `textures/${nom}/apercu.png` });
    ecrire(path.join(biblio, 'index.json'), JSON.stringify(index, null, 2));
    ajoutees.push(nom);
  }
  catalogue(biblio);
  return { ajoutees, connues };
}

export function catalogue(biblio = BIBLIO) {
  const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), { textures } = lireIndex(biblio);
  ecrire(path.join(biblio, 'catalogue.html'), `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lanterne, textures</title>
<style>:root{color-scheme:dark}body{margin:0;background:#12161d;color:#e9e4d8;font:16px/1.5 Bahnschrift,Segoe UI,sans-serif;padding:40px clamp(16px,4vw,64px)}
h1{font:700 34px Georgia,serif;margin:0}input{margin:20px 0 28px;width:min(100%,420px);box-sizing:border-box;padding:10px 14px;font:inherit;color:inherit;background:#1b212b;border:1px solid #3a4454;border-radius:6px}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:32px 24px}article[hidden]{display:none}img{width:100%;display:block;border-radius:6px;background:#20242c}
h2{font:700 20px Georgia,serif;margin:12px 0 2px}p{margin:0;color:#aab3c0}code{color:#ffc65c;user-select:all}details{margin-top:6px;color:#aab3c0}pre{white-space:pre-wrap;margin:6px 0;font-size:13px}</style>
<h1>Textures de Lanterne</h1><p>${textures.length} textures calculées par code. Ce fichier est régénéré à chaque export.</p>
<input type="search" placeholder="Chercher : rouille, eau, papier…" aria-label="Chercher une texture">
<main>${textures.map(t => `<article data-q="${e([t.id, t.nom, ...t.motsCles].join(' ').toLowerCase())}"><img loading="lazy" src="${e(t.apercu)}" alt="Aperçu : ${e(t.nom)}">
<h2>${e(t.nom)}</h2><code>${e(t.id)}</code><p>${e(t.motsCles.join(', '))}</p><p>Ajoutée le ${e(t.ajoutee)} avec « ${e(t.premiereVideo)} »</p>
<details><summary>Paramètres</summary><pre>${e(JSON.stringify(t.parametres, null, 1))}</pre></details></article>`).join('\n')}</main>
<script>document.querySelector('input').oninput=e=>{const m=e.target.value.toLowerCase().split(/\\s+/);for(const a of document.querySelectorAll('article'))a.hidden=!m.every(x=>a.dataset.q.includes(x))}</script></html>`);
}
