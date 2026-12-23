// Serveur local + Chrome sans fenêtre. Rend une tâche et transmet chaque image à "surImage".
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { RACINE, trouverTexture } from './chemins.mjs';

const TYPES = { '.js': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.png': 'image/png' };

export function trouverChrome() {
  const c = [process.env.LANTERNE_CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => p && fs.existsSync(p));
  if (!c) throw new Error('Chrome introuvable. Indiquer son chemin dans la variable LANTERNE_CHROME.');
  return c;
}

const attendre = ms => new Promise(a => setTimeout(a, ms));
// Chrome tient « lockfile » ouvert tant que le profil sert ; un Chrome lancé trop tôt s'arrête avec le code 21 (profil occupé).
async function profilLibre(d, delai) {
  const f = path.join(d, 'lockfile');
  for (const fin = Date.now() + delai; ; await attendre(100)) {
    try { fs.rmSync(f, { force: true }); return true; } catch {}
    if (Date.now() > fin) return false;
  }
}
// Profil Chrome réservé à Lanterne, gardé d'un rendu à l'autre (cache des shaders). Un second si deux rendus tournent.
async function reserverProfil() {
  for (let i = 1; i < 9; i++) {
    const d = path.join(RACINE, '.travail', 'profil-' + i), verrou = d + '.pid';
    if (fs.existsSync(verrou)) { try { process.kill(Number(fs.readFileSync(verrou, 'utf8')), 0); continue; } catch {} }
    fs.mkdirSync(d, { recursive: true }); fs.rmSync(verrou, { force: true });
    try { fs.writeFileSync(verrou, String(process.pid), { flag: 'wx' }); } catch { continue; } // un autre rendu vient de le prendre
    if (!await profilLibre(d, 3000)) { fs.rmSync(verrou, { force: true }); continue; }
    return { profil: d, liberer: () => fs.rmSync(verrou, { force: true }) };
  }
  throw new Error('Trop de rendus en même temps.');
}

export async function rendre(tache, { surImage = async () => {}, surJournal = console.log, silenceMax = 180000 } = {}) {
  const cle = crypto.randomBytes(16).toString('hex'), vignettes = new Map(), alertes = [];
  let finir, echouer; const fini = new Promise((a, b) => { finir = a; echouer = b; });
  let dernier = Date.now();
  const corps = async q => { const m = []; for await (const c of q) m.push(c); return Buffer.concat(m); };
  const serveur = http.createServer(async (q, r) => {
    dernier = Date.now();
    try {
      const url = new URL(q.url, 'http://127.0.0.1'), p = decodeURIComponent(url.pathname);
      if (q.headers.host !== '127.0.0.1:' + serveur.address().port) { r.writeHead(403).end(); return; }
      if (p === '/api/tache') { r.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(tache)); return; }
      if (p.startsWith('/api/')) {
        if (q.method !== 'POST' || q.headers['x-cle'] !== cle) { r.writeHead(403).end(); return; }
        const b = await corps(q);
        switch (p.slice(5)) {
          case 'image': await surImage(b, Number(q.headers['x-image'])); break;
          case 'vignette': vignettes.set(q.headers['x-id'], b); break;
          case 'journal': surJournal('  ' + b); break;
          case 'alerte': alertes.push(String(b)); surJournal('  ATTENTION : ' + b); break;
          case 'erreur': echouer(new Error('Erreur dans la page de rendu :\n' + b)); break;
          case 'fin': finir(JSON.parse(b)); break;
        }
        r.writeHead(200).end('ok'); return;
      }
      if (p === '/favicon.ico') { r.writeHead(204).end(); return; }
      let f;
      const tex = p.match(/^\/textures\/([a-z0-9-]+)\.js$/);
      if (tex) f = trouverTexture(tex[1], tache.video)?.fichier;
      else if (/^\/(moteur|modes|vendor|videos|assets)\//.test(p) || p === '/') f = path.resolve(RACINE, '.' + (p === '/' ? '/moteur/page.html' : p));
      if (!f || !(f + path.sep).startsWith(RACINE + path.sep) || !fs.existsSync(f)) { r.writeHead(404).end('introuvable'); surJournal('  404 ' + p); return; }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(fs.readFileSync(f));
    } catch (e) { echouer(e); r.writeHead(500).end(); }
  });
  await new Promise(a => serveur.listen(0, '127.0.0.1', a));
  const { profil, liberer } = await reserverProfil();
  let chrome, essais = 0;
  const lancer = () => { chrome = spawn(trouverChrome(), ['--headless=new', '--user-data-dir=' + profil, '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu',
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync',
    '--disable-default-apps', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--mute-audio', '--window-size=400,300',
    `http://127.0.0.1:${serveur.address().port}/?cle=${cle}`], { stdio: 'ignore', windowsHide: true });
  chrome.on('error', echouer);
  chrome.on('exit', async c => {
    if (c === 21 && essais++ < 3) { await profilLibre(profil, 5000); if (!termine) lancer(); return; }
    echouer(new Error('Chrome s\'est fermé (code ' + c + ')'));
  }); };
  let termine = false; lancer();
  const garde = setInterval(() => { if (Date.now() - dernier > silenceMax) echouer(new Error('Aucune image depuis ' + silenceMax / 1000 + ' s : rendu bloqué.')); }, 2000);
  try { return { ...(await fini), vignettes, alertes }; }
  finally {
    termine = true; clearInterval(garde); chrome.removeAllListeners('exit');
    spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' }); // seulement le Chrome lancé ici
    serveur.closeAllConnections(); serveur.close();
    await profilLibre(profil, 10000); liberer();
  }
}
