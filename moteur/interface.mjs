// Interface web locale : voir les vidéos et les textures, lancer aperçus et exports. Rien ne sort de cet ordinateur.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import { RACINE, BIBLIO } from './chemins.mjs';
import { lireIndex } from './bibliotheque.mjs';
import { creerAtelier } from './atelier.mjs';
import { creer2d } from '../modes/2d/animate/serveur2d.mjs';

const executer = promisify(execFile), VIDEOS = path.join(RACINE, 'videos'), TRAVAIL = path.join(RACINE, '.travail');
const PAGES = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'], '/icone.png': ['icone.png', 'image/png'] };
// Change dès que le code du serveur change : une ancienne fenêtre restée ouverte n'est jamais réutilisée.
const VERSION = ['moteur/interface.mjs', 'moteur/atelier.mjs', 'modes/2d/animate/serveur2d.mjs', 'modes/2d/animate/ecriture.mjs'].map(n => Math.round(fs.statSync(path.join(RACINE, n)).mtimeMs)).join('-');
const TYPES = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const MORCEAU = 2 << 20; // réponse maximale à une demande partielle : le MP4 n'est jamais gardé ouvert, un export peut le remplacer
class Refus extends Error { constructor(code, message) { super(message); this.code = code; } }

const idValide = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,59}$/.test(id) && !/^(con|prn|aux|nul|com\d|lpt\d)$/.test(id);
const infos = f => { try { const s = fs.statSync(f); return s.isFile() ? s : null; } catch { return null; } };
function dossier(id) {
  if (!idValide(id)) throw new Refus(400, 'Nom de vidéo invalide.');
  const d = path.join(VIDEOS, id);
  if (!infos(path.join(d, 'video.js')) || fs.realpathSync(d) !== path.join(fs.realpathSync(VIDEOS), id)) throw new Refus(404, 'Cette vidéo n\'existe pas.');
  return d;
}

// ---- Lecture des vidéos
const mesures = new Map();
async function mesurer(f) {
  const s = infos(f); if (!s) return null;
  const cle = f + s.mtimeMs;
  if (!mesures.has(cle)) mesures.set(cle, executer('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,avg_frame_rate:format=duration', '-of', 'json', f], { windowsHide: true }).then(({ stdout }) => {
    const j = JSON.parse(stdout), v = j.streams.find(x => x.codec_type === 'video'), [a, b] = v.avg_frame_rate.split('/');
    return { largeur: v.width, hauteur: v.height, duree: Number(j.format.duration), ips: Math.round(a / b * 100) / 100, codecs: j.streams.map(x => x.codec_name) };
  }).catch(() => ({ illisible: true })));
  return { ...await mesures.get(cle), octets: s.size, date: s.mtimeMs };
}
const lister = d => { try { return fs.readdirSync(d); } catch { return []; } };
function derniereModification(d) {
  let m = 0;
  for (const f of [path.join(d, 'video.js'), ...['plans', 'textures'].flatMap(x => lister(path.join(d, x)).map(n => path.join(d, x, n)))]) m = Math.max(m, infos(f)?.mtimeMs ?? 0);
  return m;
}
async function lireVideo(id) {
  const d = dossier(id), f = path.join(d, 'video.js'), r = { id, titre: id, modifiee: derniereModification(d) };
  try {
    const v = (await import(pathToFileURL(f).href + '?m=' + infos(f).mtimeMs)).default;
    Object.assign(r, { titre: String(v.titre ?? id), prevu: { largeur: v.largeur, hauteur: v.hauteur, duree: v.duree, ips: v.ips ?? 30 },
      plans: (v.plans ?? []).map(p => ({ id: p.id, debut: p.debut, fin: p.fin })),
      publication: { titre: v.publication?.titre ?? v.titre ?? '', description: v.publication?.description ?? '', hashtags: v.publication?.hashtags ?? [] } });
  } catch (e) { r.erreur = 'Le fichier video.js contient une erreur : ' + e.message; }
  [r.final, r.essai] = await Promise.all([id, 'essai'].map(n => mesurer(path.join(d, 'sortie', n + '.mp4'))));
  r.planche = infos(path.join(d, 'planche.jpg'))?.mtimeMs ?? null;
  r.apercus = lister(path.join(d, 'apercus')).filter(n => /^t\d+\.\d\d\.png$/.test(n)).map(n => ({ fichier: n, temps: Number(n.slice(1, -4)), date: infos(path.join(d, 'apercus', n)).mtimeMs })).sort((a, b) => a.temps - b.temps);
  r.atelier = atelier.lire(id);
  if (r.atelier && !r.atelier.construite) { r.titre = r.atelier.fiche?.titre ?? 'Nouvelle vidéo'; r.publication = null; }
  r.vignette = r.final?.date ?? r.essai?.date ?? r.apercus[0]?.date ?? null;
  return r;
}
const vignettes = new Map();
async function vignette(id) {
  const d = dossier(id), film = [id, 'essai'].map(n => path.join(d, 'sortie', n + '.mp4')).find(infos);
  if (!film) { const a = lister(path.join(d, 'apercus')).filter(n => /^t\d+\.\d\d\.png$/.test(n)).sort()[0]; return a && path.join(d, 'apercus', a); }
  const s = infos(film), sortie = path.join(TRAVAIL, 'vignettes', id + '-' + Math.round(s.mtimeMs) + '.jpg');
  if (infos(sortie)) return sortie;
  if (!vignettes.has(sortie)) vignettes.set(sortie, (async () => {
    fs.mkdirSync(path.dirname(sortie), { recursive: true });
    const m = await mesurer(film), tmp = sortie.replace(/\.jpg$/, '.tmp.jpg');
    await executer('ffmpeg', ['-v', 'error', '-y', '-ss', String((m.duree || 0) * .35), '-i', film, '-frames:v', '1', '-vf', 'scale=-2:720', '-q:v', '3', tmp], { windowsHide: true });
    fs.renameSync(tmp, sortie); return sortie;
  })().finally(() => vignettes.delete(sortie)));
  return vignettes.get(sortie);
}

// ---- Un seul rendu à la fois
let tache = null, processus = null, numero = 0;
const EXPLICATIONS = [
  [/FFmpeg introuvable|spawn ffmpeg ENOENT/, 'FFmpeg n\'est pas installé ou n\'est pas trouvé sur cet ordinateur.'],
  [/Chrome introuvable/, 'Google Chrome n\'est pas trouvé sur cet ordinateur.'],
  [/Chrome s'est fermé/, 'Le moteur de rendu s\'est arrêté tout seul. Relance ; si cela recommence, redémarre l\'ordinateur.'],
  [/ENOSPC|No space left/i, 'Le disque est plein. Libère de la place, puis relance.'],
  [/EBUSY|EPERM|EACCES/, 'Un fichier est utilisé par un autre programme. Ferme la vidéo si elle est ouverte ailleurs, puis relance.'],
  [/rendu bloqué/, 'Le rendu n\'avance plus. L\'ordinateur était peut-être en veille : relance.'],
  [/page de rendu|video\.js|SyntaxError|is not defined|introuvable/, 'Un fichier de cette vidéo contient une erreur. Copie le détail et donne-le à Claude pour qu\'il le corrige.'],
];
const verrous = () => lister(TRAVAIL).filter(n => /^profil-\d+\.pid$/.test(n)).map(n => path.join(TRAVAIL, n));
function renduAilleurs() {
  return verrous().some(f => { try { const p = Number(fs.readFileSync(f, 'utf8')); if (Date.now() - infos(f).mtimeMs > 6 * 36e5) return false; process.kill(p, 0); return true; } catch { return false; } });
}
function lancer(type, id, args, total, apres) {
  if (processus) throw new Refus(409, 'Un rendu est déjà en cours (« ' + tache.video + ' »). Attends la fin ou annule-le.');
  if (!apres && renduAilleurs()) throw new Refus(409, 'Un rendu lancé dans un terminal est en cours. Attends qu\'il se termine.');
  const t = tache = { numero: ++numero, type, video: id, etat: 'en-cours', fait: 0, total, reste: null, debut: Date.now(), fin: null, journal: [], erreur: null };
  const p = processus = spawn(process.execPath, [path.join(RACINE, 'lanterne.mjs'), ...args], { cwd: RACINE, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let echec = '';
  const ligne = l => {
    if (!l.trim()) return;
    t.journal.push(l.trimEnd()); if (t.journal.length > 300) t.journal.shift();
    const m = l.match(/^\s+(\d+)\/(\d+)\s+\(.*reste (.+)\)/);
    if (m) { t.fait = Number(m[1]); t.total = Number(m[2]); t.reste = m[3]; } else if (type === 'apercu' && /\.png$/.test(l.trim())) t.fait++;
  };
  for (const flux of [p.stdout, p.stderr]) {
    let reste = ''; flux.setEncoding('utf8');
    flux.on('data', s => { if (flux === p.stderr) echec = (echec + s).slice(-6000); const l = (reste + s).split(/\r?\n/); reste = l.pop(); l.forEach(ligne); });
    flux.on('end', () => ligne(reste));
  }
  const terminer = code => {
    if (processus !== p) return;
    processus = null; t.fin = Date.now();
    if (t.annulee) {
      t.etat = 'annulee';
      for (const f of verrous()) try { if (Number(fs.readFileSync(f, 'utf8')) === p.pid) fs.rmSync(f); } catch {}
      if (type !== 'apercu') try { fs.rmSync(path.join(VIDEOS, id, 'sortie', (type === 'essai' ? 'essai' : id) + '.en-cours.mp4'), { force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
    } else if (code === 0) { t.etat = 'finie'; t.fait = t.total ?? t.fait; }
    else { const detail = echec.replace(/^\s*Échec : /, '').trim() || 'Arrêt avec le code ' + code; t.etat = 'echec'; t.erreur = { message: EXPLICATIONS.find(([r]) => r.test(detail))?.[1] ?? 'Le rendu a échoué. Copie le détail et donne-le à Claude.', detail }; }
    apres?.(t);
  };
  p.on('error', e => { echec = e.message; terminer(-1); });
  p.on('close', terminer);
  return t;
}
function arreter() {
  if (!processus) return false;
  tache.annulee = true;
  spawnSync('taskkill', ['/PID', String(processus.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); // seulement le rendu lancé ici
  return true;
}

const ESSAI = ['--echelle', '0.334', '--sous-images', '3'];
const atelier = creerAtelier({ Refus, dossier, lireVideo, rendu: { occupe: () => !!processus, arreter, essai: id => new Promise(fini => lancer('essai', id, ['exporter', id, ...ESSAI], null, fini)) } });
function nomLibre(idee) {
  const base = idee.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(m => m.length > 2).slice(0, 5).join('-').slice(0, 40).replace(/-+$/, '') || 'surprise';
  for (let n = 1; ; n++) { const id = n > 1 ? base + '-' + n : base; if (idValide(id) && !fs.existsSync(path.join(VIDEOS, id))) return id; }
}

// ---- Réponses HTTP
const json = (r, code, o) => r.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(o));
async function corpsJson(q) {
  if (!/^application\/json\b/.test(q.headers['content-type'] ?? '')) throw new Refus(415, 'Format de demande refusé.');
  const m = []; let n = 0;
  for await (const c of q) { if ((n += c.length) > 10000) throw new Refus(413, 'Demande trop longue.'); m.push(c); }
  let o; try { o = JSON.parse(Buffer.concat(m).toString('utf8') || '{}'); } catch { throw new Refus(400, 'Demande illisible.'); }
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Refus(400, 'Demande illisible.');
  return o;
}
async function envoyer(q, r, f, telecharger) {
  const s = f && infos(f);
  if (!s || !fs.realpathSync(f).startsWith(fs.realpathSync(RACINE) + path.sep)) throw new Refus(404, 'Fichier introuvable.');
  const etag = '"' + s.size + '-' + Math.round(s.mtimeMs) + '"', t = { 'content-type': TYPES[path.extname(f)], 'accept-ranges': 'bytes', etag, 'cache-control': 'no-cache' };
  if (telecharger) t['content-disposition'] = 'attachment; filename="' + path.basename(f) + '"';
  if (q.headers['if-none-match'] === etag) { r.writeHead(304, t).end(); return; }
  const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range ?? '');
  if (m && (m[1] || m[2]) && (!q.headers['if-range'] || q.headers['if-range'] === etag)) {
    const debut = m[1] ? Number(m[1]) : Math.max(0, s.size - Number(m[2]));
    let fin = m[1] && m[2] ? Math.min(Number(m[2]), s.size - 1) : s.size - 1;
    if (debut >= s.size || fin < debut) { r.writeHead(416, { 'content-range': 'bytes */' + s.size }).end(); return; }
    fin = Math.min(fin, debut + MORCEAU - 1);
    const b = Buffer.alloc(fin - debut + 1), h = await fs.promises.open(f);
    try { let lu = 0; while (lu < b.length) { const { bytesRead } = await h.read(b, lu, b.length - lu, debut + lu); if (!bytesRead) throw new Error('Fichier modifié pendant la lecture'); lu += bytesRead; } } finally { await h.close(); }
    r.writeHead(206, { ...t, 'content-range': 'bytes ' + debut + '-' + fin + '/' + s.size, 'content-length': b.length }).end(q.method === 'HEAD' ? undefined : b);
    return;
  }
  r.writeHead(200, { ...t, 'content-length': s.size });
  if (q.method === 'HEAD') { r.end(); return; }
  const flux = fs.createReadStream(f); flux.on('error', () => r.destroy()); r.on('close', () => flux.destroy()); flux.pipe(r);
}

const mode2d = creer2d({ Refus, json, corpsJson, envoyer, idValide });

async function lire(q, r, p, params) {
  let m;
  if (await mode2d.lire(q, r, p)) return;
  if (Object.hasOwn(PAGES, p)) { r.writeHead(200, { 'content-type': PAGES[p][1] + '; charset=utf-8', 'cache-control': 'no-store' }).end(fs.readFileSync(path.join(RACINE, 'interface', PAGES[p][0]))); return; }
  if (p === '/favicon.ico') { r.writeHead(204).end(); return; }
  if (p === '/api/etat') return json(r, 200, { app: 'lanterne', racine: RACINE, version: VERSION });
  if (p === '/api/tache') return json(r, 200, { tache, ...atelier.vif() });
  if (p === '/api/videos') {
    const ids = lister(VIDEOS).filter(id => { try { return !!dossier(id); } catch { return false; } });
    return json(r, 200, { videos: (await Promise.all(ids.map(lireVideo))).sort((a, b) => (b.final?.date ?? b.modifiee) - (a.final?.date ?? a.modifiee)) });
  }
  if (p === '/api/textures') return json(r, 200, { textures: lireIndex().textures.map(({ id, nom, motsCles, ajoutee, premiereVideo, parametres }) => ({ id, nom, motsCles, ajoutee, premiereVideo, parametres })) });
  if (m = p.match(/^\/api\/videos\/([^/]+)$/)) return json(r, 200, await lireVideo(m[1]));
  if (m = p.match(/^\/textures\/([^/]+)\.png$/)) { if (!idValide(m[1]) || !lireIndex().textures.some(t => t.id === m[1])) throw new Refus(404, 'Texture inconnue.'); return envoyer(q, r, path.join(BIBLIO, 'textures', m[1], 'apercu.png')); }
  if (m = p.match(/^\/media\/([^/]+)\/(final\.mp4|essai\.mp4|planche\.jpg|vignette\.jpg|apercus\/t\d+\.\d\d\.png)$/)) {
    const d = dossier(m[1]), f = m[2];
    return envoyer(q, r, f === 'final.mp4' ? path.join(d, 'sortie', m[1] + '.mp4') : f === 'essai.mp4' ? path.join(d, 'sortie', f) : f === 'vignette.jpg' ? await vignette(m[1]) : path.join(d, f), params.has('telecharger'));
  }
  throw new Refus(404, 'Page introuvable.');
}

async function agir(q, r, p) {
  const c = await corpsJson(q); let m;
  if (p === '/api/videos') {
    if (!idValide(c.id)) throw new Refus(400, 'Nom de dossier invalide : lettres minuscules sans accent, chiffres et tirets.');
    const titre = typeof c.titre === 'string' ? c.titre.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').trim() : '';
    if (!titre || titre.length > 100 || titre.startsWith('--')) throw new Refus(400, 'Écris un titre de 1 à 100 caractères.');
    if (fs.existsSync(path.join(VIDEOS, c.id))) throw new Refus(409, 'Une vidéo porte déjà ce nom. Choisis un autre titre.');
    await executer(process.execPath, [path.join(RACINE, 'lanterne.mjs'), 'nouveau', c.id, '--titre', titre, ...(c.paysage === true ? ['--paysage'] : [])], { cwd: RACINE, windowsHide: true });
    return json(r, 201, await lireVideo(c.id));
  }
  if (p === '/api/atelier') {
    const idee = typeof c.idee === 'string' ? c.idee.trim() : null;
    if (idee === null || idee.length > 4000) throw new Refus(400, 'Décris ton idée en 4 000 caractères au plus.');
    if (c.style !== '3d') throw new Refus(400, 'Ici on fabrique en 3D. Pour le 2D animé, passe par l\'écran « 2D animé ».');
    if (!(Number.isInteger(c.duree) && c.duree >= 3 && c.duree <= 90)) throw new Refus(400, 'Choisis une durée entre 3 et 90 secondes.');
    const id = nomLibre(idee);
    await executer(process.execPath, [path.join(RACINE, 'lanterne.mjs'), 'nouveau', id, '--style', c.style, '--duree', String(c.duree), ...(c.paysage === true ? ['--paysage'] : [])], { cwd: RACINE, windowsHide: true });
    atelier.commencer(id, { idee, style: c.style, paysage: c.paysage === true, duree: c.duree });
    return json(r, 201, { id });
  }
  if (m = p.match(/^\/api\/atelier\/([^/]+)\/(message|fabriquer|reprendre|arreter)$/)) {
    dossier(m[1]);
    if (m[2] === 'message') {
      const texte = typeof c.texte === 'string' ? c.texte.trim() : '';
      if (!texte || texte.length > 4000) throw new Refus(400, 'Écris ce que tu veux changer.');
      atelier.message(m[1], texte);
    } else atelier[m[2]](m[1]);
    return json(r, 202, { ok: true });
  }
  if (p === '/api/tache/annuler') { if (!arreter()) throw new Refus(409, 'Aucun rendu en cours.'); return json(r, 200, { ok: true }); }
  if (m = p.match(/^\/api\/videos\/([^/]+)\/(apercu|export|dossier)$/)) {
    const id = m[1], d = dossier(id);
    if (m[2] === 'dossier') { const s = path.join(d, 'sortie'); spawn('explorer.exe', [fs.existsSync(s) ? s : d], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); return json(r, 200, { ok: true }); }
    if (m[2] === 'export') {
      if (c.mode !== 'essai' && c.mode !== 'final') throw new Refus(400, 'Choisis un essai ou la version finale.');
      return json(r, 202, { tache: lancer(c.mode, id, ['exporter', id, ...(c.mode === 'essai' ? ESSAI : [])], null) });
    }
    const v = await lireVideo(id), t = c.temps ?? [];
    if (v.erreur) throw new Refus(422, v.erreur);
    if (!Array.isArray(t) || t.length > 20 || !t.every(x => typeof x === 'number' && x >= 0 && x <= v.prevu.duree)) throw new Refus(400, 'Indique au plus 20 instants, entre 0 et ' + v.prevu.duree + ' secondes.');
    return json(r, 202, { tache: lancer('apercu', id, ['apercu', id, '--echelle', '0.5', ...(t.length ? ['--temps', t.map(x => x.toFixed(2)).join(',')] : [])], t.length || v.plans.length) });
  }
  throw new Refus(404, 'Action inconnue.');
}

// Fenêtre d'application (sans onglets) si Chrome est là, sinon le navigateur habituel.
function ouvrirNavigateur(url) {
  const chrome = [process.env.LANTERNE_CHROME, ...['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].map(k => process.env[k] && path.join(process.env[k], 'Google', 'Chrome', 'Application', 'chrome.exe'))].find(f => f && infos(f));
  if (chrome) spawn(chrome, ['--app=' + url, '--window-size=1360,900'], { stdio: 'ignore', detached: true }).on('error', () => ouvrirParDefaut(url)).unref(); else ouvrirParDefaut(url);
}
const ouvrirParDefaut = url => spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();

export async function demarrer({ port: premier = 8850, ouvrir = false, discret = false } = {}) {
  let derniereDemande = Date.now();
  const serveur = http.createServer(async (q, r) => {
    derniereDemande = Date.now();
    const port = serveur.address().port, hotes = ['127.0.0.1:' + port, 'localhost:' + port], h = q.headers;
    r.setHeader('content-security-policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'");
    r.setHeader('x-content-type-options', 'nosniff'); r.setHeader('cross-origin-resource-policy', 'same-origin'); r.setHeader('referrer-policy', 'no-referrer');
    try {
      // Un autre site ouvert dans le navigateur ne doit ni lire ni commander Lanterne.
      if (!hotes.includes(h.host) || (h.origin !== undefined && h.origin !== 'http://' + h.host)) throw new Refus(403, 'Accès refusé.');
      if (['cross-site', 'same-site'].includes(h['sec-fetch-site']) && !(q.method === 'GET' && h['sec-fetch-mode'] === 'navigate' && q.url === '/')) throw new Refus(403, 'Accès refusé.');
      const i = q.url.indexOf('?'); let p; try { p = decodeURIComponent(i < 0 ? q.url : q.url.slice(0, i)); } catch { throw new Refus(400, 'Adresse illisible.'); }
      if (q.method === 'GET' || q.method === 'HEAD') await lire(q, r, p, new URLSearchParams(i < 0 ? '' : q.url.slice(i)));
      else if (q.method === 'POST') { if (!h.origin) throw new Refus(403, 'Accès refusé.'); if (!await mode2d.agir(q, r, p)) await agir(q, r, p); }
      else throw new Refus(405, 'Méthode refusée.');
    } catch (e) {
      if (!(e instanceof Refus)) console.error(e);
      if (r.headersSent) r.destroy(); else json(r, e instanceof Refus ? e.code : 500, { erreur: e instanceof Refus ? e.message : 'Erreur interne : ' + e.message });
    }
  });
  for (let port = premier; ; port++) {
    try { await new Promise((a, b) => { serveur.once('error', b); serveur.listen(port, '127.0.0.1', () => { serveur.off('error', b); a(); }); }); break; }
    catch (e) {
      if (!['EADDRINUSE', 'EACCES'].includes(e.code) || port >= premier + 50) throw e;
      const autre = await fetch('http://127.0.0.1:' + port + '/api/etat', { signal: AbortSignal.timeout(1500) }).then(x => x.json()).catch(() => null);
      if (autre?.app === 'lanterne' && autre.racine === RACINE && autre.version === VERSION) { console.log('Lanterne est déjà ouverte : http://127.0.0.1:' + port + '/'); if (ouvrir) ouvrirNavigateur('http://127.0.0.1:' + port + '/'); return; }
    }
  }
  const url = 'http://127.0.0.1:' + serveur.address().port + '/';
  console.log('Lanterne est ouverte : ' + url + '\nGarde cette fenêtre ouverte. Pour arrêter : Ctrl+C, ou ferme la fenêtre.');
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, () => { atelier.toutArreter(); mode2d.toutArreter(); arreter(); process.exit(0); });
  if (ouvrir) ouvrirNavigateur(url);
  // Lancée sans fenêtre noire : s'arrête seule une heure après la fermeture, jamais pendant un travail.
  if (discret) setInterval(() => { if (Date.now() - derniereDemande > 36e5 && !processus && !atelier.occupe() && !mode2d.occupe()) process.exit(0); }, 60000).unref();
}
