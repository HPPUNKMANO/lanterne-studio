// 2D animé : routes et données (modes/2d/films/<id>/). Ne touche jamais à videos/ ni au mode 3D.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ecrire } from './ecriture.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url)), FILMS = path.join(ICI, '..', 'films');
const PAGES = { '/2d/ecran.js': ['ecran.js', 'text/javascript'], '/2d/ecran.css': ['ecran.css', 'text/css'] };
const CLIPS_MAX = 20;
const debute = (b, ...o) => o.every((x, i) => x === null || b[i] === x);
export const TYPES_IMPORT = {
  'image/png': { ext: 'png', genre: 'image', signe: b => debute(b, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) },
  'image/jpeg': { ext: 'jpg', genre: 'image', signe: b => debute(b, 0xff, 0xd8, 0xff) },
  'image/webp': { ext: 'webp', genre: 'image', signe: b => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' },
  'video/mp4': { ext: 'mp4', genre: 'clip', signe: b => b.toString('latin1', 4, 8) === 'ftyp' },
  'video/webm': { ext: 'webm', genre: 'clip', signe: b => debute(b, 0x1a, 0x45, 0xdf, 0xa3) },
};
export const TAILLE_MAX = { image: 25e6, clip: 500e6 };

export function creer2d({ Refus, json, corpsJson, envoyer, idValide }) {
  const travaux = new Map();
  function dossier(id) {
    if (!idValide(id)) throw new Refus(400, 'Nom de film invalide.');
    const d = path.join(FILMS, id);
    if (!fs.existsSync(path.join(d, 'film.json')) || fs.realpathSync(d) !== path.join(fs.realpathSync(FILMS), id)) throw new Refus(404, 'Ce film n\'existe pas.');
    return d;
  }
  const charger = id => JSON.parse(fs.readFileSync(path.join(dossier(id), 'film.json'), 'utf8'));
  function sauver(id, f) {
    const c = path.join(FILMS, id, 'film.json'), s = JSON.stringify(f, null, 1);
    try { fs.writeFileSync(c + '.tmp', s); fs.renameSync(c + '.tmp', c); } catch { fs.writeFileSync(c, s); fs.rmSync(c + '.tmp', { force: true }); } // OneDrive peut tenir le fichier un instant
  }
  const importsDe = id => path.join(dossier(id), 'imports');
  const fichiers = id => { try { return fs.readdirSync(importsDe(id)); } catch { return []; } };
  const dateDe = (id, n) => Math.round(fs.statSync(path.join(importsDe(id), n)).mtimeMs);
  function lireFilm(id) {
    const f = charger(id), t = travaux.get(id), noms = fichiers(id);
    if (f.etat === 'ecriture' && !t) f.etat = 'interrompu';
    f.id = id; f.depuis = t?.debut ?? null;
    f.images = Object.fromEntries(noms.map(n => [/^image-([a-z0-9-]+)\.(png|jpg|webp)$/.exec(n)?.[1], n]).filter(([a]) => a).map(([a, n]) => [a, { fichier: n, date: dateDe(id, n) }]));
    f.clips = noms.map(n => [Number(/^clip-(\d+)\.(mp4|webm)$/.exec(n)?.[1]), n]).filter(([i]) => i).sort((a, b) => a[0] - b[0]).map(([i, n]) => ({ numero: i, fichier: n, date: dateDe(id, n), nom: f.nomsClips?.[n] ?? n }));
    delete f.nomsClips;
    return f;
  }

  function lancer(id) {
    if (travaux.size) throw new Refus(409, 'Claude écrit déjà un film. Attends la fin ou arrête-le.');
    const f = charger(id); f.etat = 'ecriture'; f.erreur = null; sauver(id, f);
    const t = ecrire(f, ICI); t.debut = Date.now(); travaux.set(id, t);
    t.promesse.then(texte => ({ etat: 'pret', texte }), e => ({ etat: e.message === 'arrêt' ? 'interrompu' : 'erreur', erreur: e.message === 'arrêt' ? null : e.message }))
      .then(fin => sauver(id, { ...charger(id), ...fin })).catch(e => console.error(e)).finally(() => travaux.delete(id));
  }

  function creer(c) {
    const idee = typeof c.idee === 'string' ? c.idee.trim() : '';
    if (!idee || idee.length > 600) throw new Refus(400, 'Écris ton idée en une phrase : un but et un obstacle (600 caractères au plus).');
    if (c.format !== '16:9' && c.format !== '9:16') throw new Refus(400, 'Choisis le format : 16:9 ou 9:16.');
    if (![10, 15, 30, 60].includes(c.duree)) throw new Refus(400, 'Choisis une durée : 10, 15, 30 ou 60 secondes.');
    if (travaux.size) throw new Refus(409, 'Claude écrit déjà un film. Attends la fin ou arrête-le.');
    const base = idee.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(m => m.length > 2).slice(0, 5).join('-').slice(0, 40).replace(/-+$/, '') || 'film';
    let id = base;
    for (let n = 2; fs.existsSync(path.join(FILMS, id)) || !idValide(id); n++) id = base + '-' + n;
    fs.mkdirSync(path.join(FILMS, id, 'imports'), { recursive: true });
    sauver(id, { idee, format: c.format, duree: c.duree, cree: Date.now(), etat: 'ecriture' });
    lancer(id);
    return id;
  }

  // Corps brut : un seul fichier, type annoncé ET signature vérifiés, taille comptée au fil de l'eau.
  async function importer(q, r, id, cible) {
    const refuser = (code, m) => { q.resume(); r.setHeader('connection', 'close'); throw new Refus(code, m); };
    const type = TYPES_IMPORT[q.headers['content-type']], genre = cible === 'clip' ? 'clip' : 'image';
    if (!type || type.genre !== genre) refuser(415, genre === 'clip' ? 'Choisis une vidéo MP4 ou WebM.' : 'Choisis une image PNG, JPEG ou WebP.');
    const f = charger(id), d = importsDe(id), max = TAILLE_MAX[genre], trop = 'Fichier trop lourd : ' + max / 1e6 + ' Mo au plus.';
    if (genre === 'image' && !f.texte?.assets.some(a => a.id === cible)) refuser(404, 'Cette image ne fait pas partie du film.');
    if (Number(q.headers['content-length']) > max) refuser(413, trop);
    const clips = lireFilm(id).clips;
    if (genre === 'clip' && clips.length >= CLIPS_MAX) refuser(409, 'Il y a déjà ' + CLIPS_MAX + ' clips.');
    fs.mkdirSync(d, { recursive: true });
    const tmp = path.join(d, 'envoi-' + process.pid + '-' + Date.now() + '.tmp'), h = await fs.promises.open(tmp, 'wx');
    let taille = 0, tete = Buffer.alloc(0), ok = false;
    try {
      for await (const m of q) {
        if ((taille += m.length) > max) throw new Refus(413, trop);
        if (tete.length < 12) tete = Buffer.concat([tete, m.subarray(0, 12 - tete.length)]);
        await h.write(m);
      }
      if (taille < 12 || !type.signe(tete)) throw new Refus(415, 'Ce fichier n\'est pas du type annoncé.');
      ok = true;
    } finally { await h.close(); if (!ok) fs.rmSync(tmp, { force: true }); }
    const numero = 1 + Math.max(0, ...fs.readdirSync(d).flatMap(n => [Number(/^clip-(\d+)\./.exec(n)?.[1] ?? 0)]), ...Object.keys(f.nomsClips ?? {}).map(n => Number(/\d+/.exec(n)[0])));
    const nom = genre === 'clip' ? 'clip-' + numero + '.' + type.ext : 'image-' + cible + '.' + type.ext;
    if (genre === 'image') for (const e of ['png', 'jpg', 'webp']) retirer(id, 'image-' + cible + '.' + e);
    fs.renameSync(tmp, path.join(d, nom));
    if (genre === 'clip') {
      let original = ''; try { original = decodeURIComponent(q.headers['x-nom'] ?? '').replace(/[\p{Cc}]/gu, '').slice(0, 80); } catch {}
      const x = charger(id); x.nomsClips = { ...x.nomsClips, [nom]: original || nom }; sauver(id, x);
    }
    json(r, 201, { fichier: nom });
  }
  // Rien n'est jamais effacé : un fichier remplacé ou retiré va dans imports/retires/.
  function retirer(id, nom) {
    const d = importsDe(id), source = path.join(d, nom);
    if (!fs.existsSync(source)) return false;
    fs.mkdirSync(path.join(d, 'retires'), { recursive: true });
    fs.renameSync(source, path.join(d, 'retires', Date.now() + '-' + nom));
    return true;
  }

  return {
    occupe: () => travaux.size > 0,
    toutArreter: () => { for (const t of travaux.values()) t.arreter(); },
    async lire(q, r, p) {
      let m;
      if (Object.hasOwn(PAGES, p)) r.writeHead(200, { 'content-type': PAGES[p][1] + '; charset=utf-8', 'cache-control': 'no-store' }).end(fs.readFileSync(path.join(ICI, PAGES[p][0])));
      else if (p === '/api/2d/films') {
        let ids = []; try { ids = fs.readdirSync(FILMS); } catch {}
        json(r, 200, { films: ids.flatMap(id => { try { const f = lireFilm(id); return [{ id, titre: f.texte?.titre ?? f.idee, etat: f.etat, duree: f.duree, format: f.format, cree: f.cree }]; } catch { return []; } }).sort((a, b) => b.cree - a.cree) });
      } else if (m = p.match(/^\/api\/2d\/films\/([^/]+)$/)) json(r, 200, lireFilm(m[1]));
      else if (m = p.match(/^\/media2d\/([^/]+)\/(image-[a-z0-9-]+\.(?:png|jpg|webp)|clip-\d+\.(?:mp4|webm))$/)) await envoyer(q, r, path.join(importsDe(m[1]), m[2]));
      else return false;
      return true;
    },
    async agir(q, r, p) {
      let m;
      if (!p.startsWith('/api/2d/')) return false;
      if (m = p.match(/^\/api\/2d\/films\/([^/]+)\/importer\/([a-z0-9-]+)$/)) { dossier(m[1]); await importer(q, r, m[1], m[2]); return true; }
      const c = await corpsJson(q);
      if (p === '/api/2d/films') json(r, 201, { id: creer(c) });
      else if (m = p.match(/^\/api\/2d\/films\/([^/]+)\/(reprendre|arreter|retirer)$/)) {
        const [, id, action] = m; dossier(id);
        if (action === 'reprendre') { if (charger(id).etat === 'pret') throw new Refus(409, 'Ce film est déjà écrit.'); lancer(id); }
        else if (action === 'arreter') { const t = travaux.get(id); if (!t) throw new Refus(409, 'Claude n\'écrit pas ce film.'); t.arreter(); }
        else if (!/^(image-[a-z0-9-]+\.(png|jpg|webp)|clip-\d+\.(mp4|webm))$/.test(c.fichier) || !retirer(id, c.fichier)) throw new Refus(404, 'Fichier introuvable.');
        json(r, 202, { ok: true });
      } else throw new Refus(404, 'Action inconnue.');
      return true;
    },
  };
}
