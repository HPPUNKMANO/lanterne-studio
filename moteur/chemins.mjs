import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BIBLIO = path.join(RACINE, 'assets');
export const dossierVideo = id => {
  if (!/^[a-z0-9-]+$/.test(id ?? '')) throw new Error('Identifiant de vidéo invalide (minuscules, chiffres, tirets) : ' + id);
  return path.join(RACINE, 'videos', id);
};
// Une texture locale à la vidéo passe avant celle de la bibliothèque : une ancienne vidéo ne change donc jamais d'aspect.
export function trouverTexture(id, video, biblio = BIBLIO) {
  const locale = video && path.join(RACINE, 'videos', video, 'textures', id + '.js');
  if (locale && fs.existsSync(locale)) return { fichier: locale, origine: 'video' };
  const b = path.join(biblio, 'textures', id, 'generateur.js');
  return fs.existsSync(b) ? { fichier: b, origine: 'bibliotheque' } : null;
}
