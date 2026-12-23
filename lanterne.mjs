#!/usr/bin/env node
// Lanterne : créer, prévisualiser, exporter des vidéos 2D/3D rendues image par image.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import { RACINE, BIBLIO, dossierVideo } from './moteur/chemins.mjs';
import { rendre } from './moteur/serveur.mjs';
import { synthetiser } from './moteur/sons.mjs';
import { enregistrer, lireIndex, catalogue } from './moteur/bibliotheque.mjs';
import { demarrer } from './moteur/interface.mjs';
import { piste } from './moteur/blocs/musique.mjs';
import { sourceRecette } from './moteur/blocs/recettes.mjs';

const AIDE = `Lanterne

  node lanterne.mjs interface [--port 8850] [--ouvrir]   interface web locale (ou double-clic sur lancer.bat)
  node lanterne.mjs nouveau <id> [--paysage] [--titre "..."]   crée videos/<id>/ (1080x1920, ou 1920x1080)
                              [--style 3d|anime --duree 20]   montage complet prêt à adapter (moteur/blocs/INDEX.md)
  node lanterne.mjs controle <id> [--duree 30]      portes obligatoires : durée, images blanches ou noires, textes, son, déterminisme
  node lanterne.mjs apercu <id> [--temps 1,4.5,9]   images fixes dans videos/<id>/apercus/
                              [--echelle 0.5] [--sous-images 4]
  node lanterne.mjs exporter <id>                   MP4 + textes de publication + planche, puis ajout des textures
                              [--echelle 0.5] [--sous-images 4]   essai rapide : fichier essai.mp4, rien n'est ajouté
  node lanterne.mjs son <id>                        écoute de la bande-son seule (videos/<id>/sortie/son.wav)
  node lanterne.mjs catalogue                       refait assets/catalogue.html et liste les textures
  node lanterne.mjs verifier                        contrôles automatiques (bibliothèque, déterminisme)`;

const [commande, ...suite] = process.argv.slice(2), options = {}, libres = [];
for (let i = 0; i < suite.length; i++) suite[i].startsWith('--') ? options[suite[i].slice(2)] = suite[i + 1] && !suite[i + 1].startsWith('--') ? suite[++i] : true : libres.push(suite[i]);
const nombre = (n, d) => { if (options[n] === undefined) return d; const v = Number(options[n]); if (!(v > 0)) throw new Error('Valeur invalide pour --' + n); return v; };

async function charger(id) {
  const d = dossierVideo(id), f = path.join(d, 'video.js');
  if (!fs.existsSync(f)) throw new Error('Vidéo introuvable : ' + f);
  const v = (await import(pathToFileURL(f).href + '?' + Date.now())).default, err = [];
  for (const c of ['largeur', 'hauteur', 'duree', 'plans']) if (!v[c]) err.push('champ manquant : ' + c);
  v.ips ??= 30;
  const pl = v.plans ?? [];
  if (pl.length && (pl[0].debut !== 0 || pl.at(-1).fin < v.duree)) err.push('les plans ne couvrent pas toute la durée');
  pl.forEach((p, i) => { if (i && p.debut > pl[i - 1].fin) err.push(`trou avant le plan ${p.id}`); if (i > 1 && p.debut < pl[i - 2].fin) err.push(`trois plans se superposent à ${p.id}`); });
  pl.forEach(p => { if (!p.module && !p.bloc) err.push(`plan ${p.id} : il manque « bloc » ou « module »`); if (p.bloc && !['3d', 'anime'].includes(p.bloc)) err.push(`plan ${p.id} : bloc « ${p.bloc} » inconnu (3d ou anime)`); if (p.bloc && p.id !== undefined && pl.filter(q => q.id === p.id).length > 1) err.push('deux plans s\'appellent ' + p.id); });
  pl.forEach((p, i) => { if (i && p.bloc && pl[i - 1].bloc === p.bloc && p.debut < pl[i - 1].fin) err.push(`plan ${p.id} : deux plans à bloc ne peuvent pas se superposer (coupe franche)`); });
  if (err.length) throw new Error('video.js : ' + err.join(' ; '));
  return { d, v };
}
const tacheDe = (id, v, images, extra = {}) => {
  const e = nombre('echelle', 1), pair = n => Math.round(n * e / 2) * 2;
  return { video: id, largeur: pair(v.largeur), hauteur: pair(v.hauteur), sousImages: options['sous-images'] ? nombre('sous-images') : undefined, images, ...extra };
};
function ff(args, entree) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { input: entree, maxBuffer: 1 << 28 });
  if (r.error) throw new Error('FFmpeg introuvable : ' + r.error.message);
  if (r.status) throw new Error('FFmpeg : ' + String(r.stderr).slice(-1500));
  return String(r.stderr);
}
const duree = ms => ms < 60000 ? (ms / 1000).toFixed(0) + ' s' : Math.floor(ms / 60000) + ' min ' + String(Math.round(ms % 60000 / 1000)).padStart(2, '0') + ' s';

async function nouveau(id) {
  const d = dossierVideo(id);
  if (fs.existsSync(d)) throw new Error('Ce dossier existe déjà : ' + d);
  fs.cpSync(path.join(RACINE, 'modele'), d, { recursive: true });
  const f = path.join(d, 'video.js'), [l, h] = options.paysage ? [1920, 1080] : [1080, 1920];
  if (options.style !== undefined) {
    if (!['3d', 'anime'].includes(options.style)) throw new Error('--style attend 3d ou anime');
    fs.rmSync(path.join(d, 'plans'), { recursive: true, force: true });
    fs.writeFileSync(f, sourceRecette({ id, titre: typeof options.titre === 'string' ? options.titre : 'Titre de travail', l, h, style: options.style, duree: nombre('duree', 20) }));
    console.log(`Créé : ${d}\nMontage prêt à adapter : video.js (vocabulaire dans moteur/blocs/INDEX.md).\nEnsuite : node lanterne.mjs apercu ${id}, puis node lanterne.mjs controle ${id}`); return;
  }
  let source = fs.readFileSync(f, 'utf8').replace('__ID__', id).replace('largeur: 1080, hauteur: 1920', `largeur: ${l}, hauteur: ${h}`);
  if (typeof options.titre === 'string') for (const t of ["'Titre de travail'", "'Titre pour la plateforme'"]) source = source.replace(t, () => JSON.stringify(options.titre));
  fs.writeFileSync(f, source);
  console.log(`Créé : ${d}\nÀ modifier : video.js (textes, plans, son) et plans/.\nEnsuite : node lanterne.mjs apercu ${id}`);
}

async function apercu(id) {
  const { d, v } = await charger(id), sortie = path.join(d, 'apercus');
  const temps = options.temps ? String(options.temps).split(',').map(Number) : v.plans.map(p => (p.debut + p.fin) / 2);
  const images = temps.map(t => Math.min(Math.round(v.duree * v.ips) - 1, Math.max(0, Math.round(t * v.ips))));
  if (images.some(Number.isNaN)) throw new Error('--temps attend des secondes séparées par des virgules');
  fs.mkdirSync(sortie, { recursive: true });
  const tache = tacheDe(id, v, images), debut = Date.now();
  await rendre(tache, { surImage: async (px, i) => {
    const f = path.join(sortie, `t${(i / v.ips).toFixed(2).padStart(5, '0')}.png`);
    ff(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${tache.largeur}x${tache.hauteur}`, '-i', '-', '-vf', 'vflip,format=rgb24', '-frames:v', '1', f], px);
    console.log('  ' + f);
  } });
  console.log(`${images.length} image(s) en ${duree(Date.now() - debut)}`);
}

function bandeSon(v, dossier) {
  const wav = path.join(dossier, 'son.wav');
  fs.writeFileSync(wav, synthetiser(piste(v), v.duree));
  return wav;
}
// Deux passages : mesure puis correction, pour viser -14 LUFS sans pomper.
function filtreVolume(wav) {
  const m = JSON.parse(ff(['-i', wav, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).match(/\{[^{}]*"input_i"[^{}]*\}/)[0]);
  if (!Number.isFinite(Number(m.input_i))) return 'anull';
  return `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`;
}

async function exporter(id) {
  const { d, v } = await charger(id), sortie = path.join(d, 'sortie'), essai = !!(options.echelle || options['sous-images']);
  fs.mkdirSync(sortie, { recursive: true });
  const total = Math.round(v.duree * v.ips), images = Array.from({ length: total }, (_, i) => i), tache = tacheDe(id, v, images, { mode: 'export', vignettes: !essai });
  const nom = essai ? 'essai' : id, tmp = path.join(sortie, nom + '.en-cours.mp4'), final = path.join(sortie, nom + '.mp4');
  console.log(`Export de « ${v.titre} » : ${total} images ${tache.largeur}x${tache.hauteur}`);
  const wav = bandeSon(v, sortie), debut = Date.now();
  const enc = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${tache.largeur}x${tache.hauteur}`, '-r', String(v.ips), '-i', '-', '-i', wav,
    '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-af', filtreVolume(wav), '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-profile:v', 'high',
    '-g', String(v.ips * 2), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', String(v.duree), '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'pipe'] });
  let errEnc = ''; enc.stderr.on('data', b => errEnc += b); enc.stdin.on('error', () => {});
  const finEnc = new Promise((a, b) => { enc.on('error', b); enc.on('close', c => c ? b(new Error('FFmpeg : ' + errEnc.slice(-1500))) : a()); });
  finEnc.catch(() => {});
  let attendue = 0, res;
  try {
    res = await rendre(tache, { surImage: async (px, i) => {
      if (i !== attendue++) throw new Error('Image reçue dans le désordre : ' + i);
      if (enc.exitCode !== null) throw new Error('FFmpeg s\'est arrêté : ' + errEnc);
      if (!enc.stdin.write(px)) await Promise.race([once(enc.stdin, 'drain'), finEnc]);
      if (attendue % 30 === 0) { const e = Date.now() - debut; console.log(`  ${attendue}/${total}  (${(e / attendue / 1000).toFixed(2)} s par image, reste ${duree(e / attendue * (total - attendue))})`); }
    } });
  } catch (e) { enc.stdin.destroy(); enc.kill(); throw e; }
  enc.stdin.end(); await finEnc;
  if (attendue !== total) throw new Error(`Il manque des images : ${attendue}/${total}`);
  // On relit le fichier avant de le déclarer bon.
  const pr = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_name,width,height,nb_read_frames,duration', '-of', 'json', tmp]);
  const [vi, au] = ['h264', 'aac'].map(c => JSON.parse(pr.stdout).streams.find(s => s.codec_name === c));
  if (!vi || !au || Number(vi.nb_read_frames) !== total || vi.width !== tache.largeur || vi.height !== tache.hauteur) throw new Error('MP4 non conforme : ' + pr.stdout);
  fs.renameSync(tmp, final);
  const ecoule = Date.now() - debut;
  console.log(`\nVidéo : ${final}\n${vi.width}x${vi.height}, ${total} images, ${v.duree} s, H.264/AAC, ${(fs.statSync(final).size / 1e6).toFixed(1)} Mo. Rendu : ${duree(ecoule)} (${(ecoule / total / 1000).toFixed(2)} s par image)`);
  if (essai) { console.log('Essai : la bibliothèque n\'est pas modifiée.'); return; }
  const col = 6, lig = Math.ceil(Math.min(18, Math.ceil(v.duree)) / col);
  ff(['-i', final, '-vf', `fps=${col * lig}/${v.duree},scale=${v.hauteur > v.largeur ? 300 : 480}:-2,tile=${col}x${lig}:padding=8:margin=8:color=0x12161d`, '-frames:v', '1', '-q:v', '3', path.join(d, 'planche.jpg')]);
  const p = v.publication ?? {};
  fs.writeFileSync(path.join(sortie, id + '.txt'), `TITRE\n${p.titre ?? v.titre}\n\nDESCRIPTION\n${p.description ?? ''}\n\nHASHTAGS\n${(p.hashtags ?? []).map(h => '#' + h).join(' ')}\n`);
  const { ajoutees, connues } = await enregistrer({ video: id, utilisees: res.utilisees, vignettes: res.vignettes });
  console.log(`Planche : ${path.join(d, 'planche.jpg')}\nPublication : ${path.join(sortie, id + '.txt')}\n\nBibliothèque : ${ajoutees.length} texture(s) ajoutée(s)${ajoutees.map(a => '\n  + ' + a).join('')}\n  déjà connues : ${connues.length ? connues.join(', ') : 'aucune'}\nCatalogue : ${path.join(BIBLIO, 'catalogue.html')}`);
}

// Mêmes images, octet pour octet, dans deux Chrome et deux ordres. Même un écart invisible cache un état gardé d'une image à l'autre.
async function determinisme(id, v, choix) {
  const e0 = options.echelle; options.echelle = '.25'; const S = []; let alertes = [];
  try { for (const images of [choix, [...choix].reverse()]) { const m = {}; ({ alertes } = await rendre(tacheDe(id, v, images), { surJournal: () => {}, surImage: async (b, i) => { m[i] = Buffer.from(b); } })); S.push(m); } } finally { options.echelle = e0; }
  let pire = 0, part = 0; for (const i of choix) { const [a, b] = [S[0][i], S[1][i]]; if (!a || !b || a.length !== b.length) return { bon: false, texte: 'image ' + i + ' absente', alertes }; let n = 0; if (!a.equals(b)) for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) { n++; pire = Math.max(pire, Math.abs(a[k] - b[k])); } part = Math.max(part, n / a.length); }
  return { bon: !pire, texte: pire ? `écart de ${pire}/255 au plus, sur ${(part * 100).toFixed(4)} % de l'image` : 'octet pour octet', alertes };
}
const recent = (f, d) => { if (!fs.existsSync(f)) return false; const t = fs.statSync(f).mtimeMs, vieux = x => fs.statSync(x).isDirectory() ? fs.readdirSync(x).every(y => vieux(path.join(x, y))) : fs.statSync(x).mtimeMs <= t; return ['video.js', 'plans', 'textures'].map(x => path.join(d, x)).filter(x => fs.existsSync(x)).concat(path.join(RACINE, 'moteur'), path.join(RACINE, 'modes')).every(vieux); };

// Portes objectives, identiques quel que soit le modèle qui a écrit la vidéo.
async function controle(id) {
  const rates = [], dire = (bon, nom, aide) => { console.log((bon ? '  OK     ' : '  ÉCHEC  ') + nom + (bon || !aide ? '' : '\n         -> ' + aide)); if (!bon) rates.push(nom + (aide ? ' -> ' + aide : '')); }, noter = t => console.log('  note   ' + t);
  const { d, v } = await charger(id), PAS = .2; console.log('Contrôle de « ' + v.titre + ' »');
  let demandee = options.duree ? nombre('duree') : v.dureeDemandee; if (!options.duree) try { demandee = JSON.parse(fs.readFileSync(path.join(d, 'atelier.json'), 'utf8')).duree ?? demandee; } catch {}
  if (demandee) dire(Math.abs(v.duree - demandee) < .5 / v.ips, `durée : ${v.duree} s pour ${demandee} s demandées`, 'règle duree et la fin du dernier plan sur ' + demandee); else noter('durée demandée inconnue (ajoute --duree) : ' + v.duree + ' s');
  const noir = v.plans.at(-1).fin >= v.duree - 1e-6; if (!noir) dire(false, 'le dernier plan couvre la fin');
  // images : dans un MP4 plus récent que les sources s'il existe, sinon rendu réduit
  const film = [id, 'essai'].map(n => path.join(d, 'sortie', n + '.mp4')).find(f => recent(f, d)), M = [];
  const mesurer = (px, pas) => { let b = 0, n = 0, s = 0; const N = px.length / pas, ech = new Uint8Array(Math.ceil(N / 7)); for (let i = 0, k = 0; i < px.length; i += pas, k++) { const l = (.2126 * px[i] + .7152 * px[i + 1] + .0722 * px[i + 2]) / 255; if (l > .92) b++; if (l < .035) n++; s += l; if (k % 7 === 0) ech[k / 7] = l * 255; } M.push({ blanc: b / N, noir: n / N, moy: s / N, ech }); };
  if (film) {
    const l = 90, h = Math.round(90 * v.hauteur / v.largeur / 2) * 2, r = spawnSync('ffmpeg', ['-v', 'error', '-i', film, '-vf', `fps=${1 / PAS},scale=${l}:${h}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 29 }); if (r.status) throw new Error('FFmpeg : ' + r.stderr); for (let i = 0; i + l * h * 3 <= r.stdout.length; i += l * h * 3) mesurer(r.stdout.subarray(i, i + l * h * 3), 3);
    const p = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', film]).stdout); dire(Math.abs(Number(p.format.duration) - v.duree) < .06, `fichier ${path.basename(film)} : ${Number(p.format.duration).toFixed(2)} s`);
  } else { const e0 = options.echelle, s0 = options['sous-images']; options.echelle = '.17'; options['sous-images'] = '2'; try { await rendre(tacheDe(id, v, Array.from({ length: Math.floor(v.duree / PAS) }, (_, i) => Math.round(i * PAS * v.ips))), { surJournal: () => {}, surImage: async b => mesurer(b, 4) }); } finally { options.echelle = e0; options['sous-images'] = s0; } }
  dire(M.length > 0, `la vidéo se charge et se dessine (${M.length} images mesurées${film ? '' : ', rendu réduit'})`);
  const suites = f => { const L = []; let a = -1; for (let i = 0; i <= M.length; i++) { if (i < M.length && f(M[i], i)) { if (a < 0) a = i; } else if (a >= 0) { if (i - a > 1) L.push(`${(a * PAS).toFixed(1)}-${(i * PAS).toFixed(1)} s`); a = -1; } } return L; };
  const bl = suites(m => m.blanc > .45), no = suites(m => m.noir > .97 || m.moy < .012), fige = suites((m, i) => i > 4 && [1, 2, 3, 4, 5].every(k => { let s = 0; for (let j = 0; j < m.ech.length; j++) s += Math.abs(m.ech[j] - M[i - k].ech[j]); return s / m.ech.length < .25; }));
  dire(!bl.length, 'aucun passage presque blanc' + (bl.length ? ' : ' + bl.join(', ') : ` (pire image : ${Math.round(Math.max(...M.map(m => m.blanc)) * 100)} %)`), 'baisse la force des effets, « lumiere » ou l\'exposition du plan');
  dire(!no.length, 'aucun passage presque noir' + (no.length ? ' : ' + no.join(', ') : ''), 'éclaire la scène ou vérifie que la caméra regarde le sujet');
  dire(!fige.length, 'aucun passage figé' + (fige.length ? ' : ' + fige.join(', ') : ''), 'ajoute un mouvement de caméra, une pose ou un effet');
  const n = Math.round(v.duree * v.ips), det = await determinisme(id, v, [.12, .37, .62, .85].map(k => Math.floor(n * k)));
  dire(det.bon, 'déterminisme : ' + det.texte, 'cherche Math.random, Date ou une valeur gardée d\'une image à l\'autre'); dire(!det.alertes.length, 'textes dans la zone sûre et assez longs à lire' + (det.alertes.length ? ' : ' + det.alertes.join(' ; ') : ''), 'raccourcis le texte, change y (0.10 à 0.62) ou allonge sa durée');
  const P = piste(v); if (!P.length) dire(false, 'la vidéo a du son', 'ajoute « musique » ou des entrées dans « son »'); else {
    const w = path.join(RACINE, '.travail', 'controle-' + process.pid + '.wav'); try { fs.writeFileSync(w, synthetiser(P, v.duree)); const s = ff(['-i', w, '-af', filtreVolume(w) + ',ebur128=peak=true,silencedetect=n=-50dB:d=1.5', '-f', 'null', '-']), fin = s.slice(s.lastIndexOf('Summary:')), I = Number(fin.match(/I:\s*(-?[\d.]+)/)?.[1]), C = Number(fin.match(/Peak:\s*(-?[\d.]+)/)?.[1]);
      dire(Math.abs(I + 14) <= 1.5 && C <= -.5, `volume : ${I} LUFS, crête ${C} dB`, 'vise -14 LUFS : retire les silences ou les pics isolés'); dire(!/silence_start/.test(s), 'aucun silence de plus de 1,5 s', 'prolonge la musique'); } finally { fs.rmSync(w, { force: true }); } }
  if (rates.length) throw new Error(rates.length + ' porte(s) non passée(s) :\n- ' + rates.join('\n- ')); console.log('Toutes les portes sont passées. Il reste à regarder les images.');
}

async function verifier() {
  let ratees = 0; const ok = (nom, bon) => { console.log((bon ? '  OK     ' : '  ÉCHEC  ') + nom); if (!bon) ratees++; };
  const base = path.join(RACINE, '.travail', 'verif-' + process.pid), local = path.join(base, 'locale'), biblio = path.join(base, 'biblio');
  try {
    console.log('Bibliothèque (dans un dossier temporaire)');
    fs.mkdirSync(local, { recursive: true });
    const gen = (id, val) => fs.writeFileSync(path.join(local, id + '.js'), `export default { id: '${id}', nom: 'Essai ${id}', motsCles: ['essai'], parametres: { a: ${val} }, glsl: 'void matiere(vec2 uv, inout Matiere m){}' };`);
    const chercher = (id, _, b) => { const l = path.join(local, id + '.js'), g = path.join(b, 'textures', id, 'generateur.js'); return fs.existsSync(l) ? { fichier: l, origine: 'video' } : fs.existsSync(g) ? { fichier: g, origine: 'bibliotheque' } : null; };
    const vignettes = new Map(['un', 'deux', 'copie'].map(i => [i, Buffer.from('png-' + i)]));
    const go = (video, ...ids) => enregistrer({ video, biblio, chercher, vignettes, utilisees: ids.map(id => ({ id, parametres: {} })) });
    gen('un', 1); gen('deux', 2);
    let r = await go('v1', 'un', 'deux'); ok('les textures nouvelles sont ajoutées', r.ajoutees.join() === 'un,deux' && lireIndex(biblio).textures.length === 2);
    const lire = () => fs.readFileSync(path.join(biblio, 'textures', 'un', 'generateur.js'), 'utf8') + JSON.stringify(lireIndex(biblio).textures[0]), avant = lire();
    r = await go('v2', 'un', 'deux'); ok('un second export n\'ajoute rien', !r.ajoutees.length && lireIndex(biblio).textures.length === 2);
    fs.copyFileSync(path.join(local, 'un.js'), path.join(local, 'copie.js'));
    r = await go('v2', 'copie'); ok('un contenu identique sous un autre nom est reconnu', !r.ajoutees.length);
    gen('un', 99); r = await go('v3', 'un'); ok('même nom, contenu différent : ajouté sous « un-v2 »', r.ajoutees.join() === 'un-v2');
    ok('l\'entrée d\'origine est intacte', lire() === avant);
    fs.rmSync(path.join(local, 'deux.js')); r = await go('v4', 'deux'); ok('une texture prise dans la bibliothèque n\'est pas dupliquée', !r.ajoutees.length);
    ok('le catalogue contient toutes les entrées', (fs.readFileSync(path.join(biblio, 'catalogue.html'), 'utf8').match(/<article/g) ?? []).length === 3);
    console.log('Bibliothèque réelle');
    const idx = lireIndex().textures;
    ok(`${idx.length} entrées, fichiers présents, noms uniques`, new Set(idx.map(t => t.id)).size === idx.length && idx.every(t => fs.existsSync(path.join(BIBLIO, t.generateur)) && fs.statSync(path.join(BIBLIO, t.apercu)).size > 2000));
    const id = libres[0] ?? fs.readdirSync(path.join(RACINE, 'videos')).find(x => fs.existsSync(path.join(RACINE, 'videos', x, 'video.js')));
    if (id) {
      console.log('Déterminisme (vidéo ' + id + ')');
      const { v } = await charger(id), n = Math.round(v.duree * v.ips), r = await determinisme(id, v, [.12, .37, .62, .85].map(k => Math.floor(n * k)));
      ok('mêmes images dans un autre ordre et un autre Chrome : ' + r.texte, r.bon);
    }
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
  if (ratees) throw new Error(ratees + ' contrôle(s) en échec');
  console.log('Tout est bon.');
}

try {
  switch (commande) {
    case 'interface': await demarrer({ port: nombre('port', 8850), ouvrir: !!options.ouvrir, discret: !!options.discret }); break;
    case 'nouveau': await nouveau(libres[0]); break;
    case 'apercu': await apercu(libres[0]); break;
    case 'exporter': await exporter(libres[0]); break;
    case 'son': { const { d, v } = await charger(libres[0]), s = path.join(d, 'sortie'); fs.mkdirSync(s, { recursive: true }); console.log(bandeSon(v, s)); break; }
    case 'catalogue': catalogue(); for (const t of lireIndex().textures) console.log(t.id.padEnd(24) + t.nom); break;
    case 'controle': await controle(libres[0]); break;
    case 'verifier': await verifier(); break;
    default: console.log(AIDE); if (commande) process.exitCode = 1;
  }
} catch (e) { console.error('\nÉchec : ' + e.message); process.exitCode = 1; }
