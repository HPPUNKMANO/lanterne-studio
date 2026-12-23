// Atelier : de l'idée à la vidéo. Pilote Claude Code en arrière-plan (abonnement de l'utilisateur, seulement après un clic).
// Suite : fiche courte -> accord -> fabrication (images de contrôle) -> aperçu animé -> retouches ou version finale.
// L'état de chaque vidéo est dans videos/<id>/atelier.json ; Claude ne peut écrire que dans videos/<id>/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { RACINE } from './chemins.mjs';

export const REGLAGES = { fiche: { modele: 'sonnet', effort: 'low' }, fabrication: { modele: 'opus', effort: 'medium' }, reparations: 2 };
const EN_COURS = ['fiche-en-cours', 'fabrication', 'apercu'];
const pause = ms => new Promise(a => setTimeout(a, ms));

const SCHEMA = { type: 'object', additionalProperties: false, required: ['titre', 'resume', 'moments', 'texte', 'son', 'remarque'], properties: {
  titre: { type: 'string' }, resume: { type: 'string' },
  moments: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['debut', 'fin', 'action'], properties: { debut: { type: 'number' }, fin: { type: 'number' }, action: { type: 'string' } } } },
  texte: { type: 'string' }, son: { type: 'string' }, remarque: { type: 'string' } } };

const STYLES = {
  '3d': 'entièrement en 3D (volumes, matières PBR, lumière). Aucun plan en dessin 2D ni en papier découpé.',
  anime: 'entièrement en style anime (dessin animé japonais). Aucun plan 3D réaliste ni en papier découpé.',
};
const cadre = a => 'Style : ' + STYLES[a.style] + '\nFormat : ' + (a.paysage ? 'horizontal 1920x1080' : 'vertical 1080x1920') + '\nDurée exacte : ' + a.duree + ' secondes';

function demandeFiche(a, changement) {
  return 'Tu prépares la fiche d\'une courte vidéo animée, fabriquée par code (three.js), pour quelqu\'un qui n\'est pas technicien. Écris en français simple, phrases courtes, sans jargon.\n\n'
    + cadre(a) + '\nIdée : ' + (a.idee || 'aucune ; invente une idée originale, visuelle et surprenante, qui accroche dès la première seconde.')
    + (changement ? '\n\nFiche actuelle :\n' + JSON.stringify(a.fiche) + '\n\nChangement demandé, à appliquer sans toucher au reste :\n' + changement : '')
    + '\n\nContraintes : pas de voix (seulement musique et bruitages synthétisés, et du texte à l\'écran si utile). Peu de personnages et de lieux : mieux vaut une scène superbe que cinq moyennes. Personnages originaux : si l\'idée cite un personnage protégé, crée un personnage original et dis-le dans « remarque ». '
    + 'Les moments (2 à 6) couvrent exactement 0 à ' + a.duree + ' s. « resume » : deux phrases au plus. « texte » : les mots affichés à l\'écran, ou « Aucun ». « son » : une phrase. « remarque » : vide, sauf si un personnage a été remplacé ou si une partie de l\'idée est impossible. Tutoie la personne.';
}

const regles = (id, a) => [
  'Règles :',
  '- Tu travailles sans personne en face : ne pose aucune question, décide. Le style, la durée et la fiche sont déjà validés, malgré ce que dit CLAUDE.md.',
  '- Tu ne peux écrire que dans videos/' + id + '/. Outils : Read, Write, Edit, Glob, Grep, et seulement ces commandes, une par appel, sans cd ni redirection : « node lanterne.mjs apercu ' + id + ' --temps 1,4 --echelle 0.4 --sous-images 4 », « node lanterne.mjs son ' + id + ' », « node lanterne.mjs controle ' + id + ' ».',
  '- Lis d\'abord moteur/blocs/INDEX.md et suis sa recette, dans l\'ordre. Ce que ses blocs savent faire se fait avec eux, dans video.js seul ; écris du code (decor3d, module) seulement pour ce que l\'histoire demande et qu\'ils n\'ont pas. N\'utilise jamais un personnage des blocs à la place de celui de la fiche.',
  '- La vidéo n\'est finie que si « controle » affiche « Toutes les portes sont passées ».',
  '- N\'exporte pas la vidéo : l\'application fait l\'aperçu animé et la version finale.',
  '- video.js ne contient que des valeurs écrites en toutes lettres, sans import. Remplis publication (titre, description, hashtags) en français.',
  '- Économise les crédits : lis seulement les fichiers du moteur utiles, réutilise les textures de assets/index.json et le code des vidéos existantes, 2 à 4 séries d\'images de contrôle. Regarde chaque image avec Read et corrige ce qui paraît faux (éléments qui se traversent, image vide ou brûlée, texte illisible).',
  a?.style === 'anime' ? '- Style anime = 2D PEINT, aucune 3D. N\'utilise pas le bloc « anime » : écris plans/film.js sur modèle de videos/essai-peinture/plans/film.js avec les outils de modes/2d/peinture.js (lis modes/2d/PEINTURE.md). Histoire : but, obstacle, réaction, récompense ; un plan toutes les 1,5 à 2,5 s ; personnage original.' : '',
  '- Avant chaque étape, écris une seule phrase courte et simple qui dit ce que tu fais, pour quelqu\'un qui ne connaît pas la technique.',
  '- À la fin, réponds en trois phrases courtes au plus, en tutoyant : ce qu\'on voit dans la vidéo et ce qui reste imparfait. Pas de nom de fichier, pas de jargon.',
].filter(Boolean).join('\n');
const demandeFabrication = (id, a) => 'Fabrique la vidéo du dossier videos/' + id + '/. Il contient un montage de départ, au bon style et à la bonne durée : adapte-le à la fiche et remplace ce qui n\'en fait pas partie.\n\n' + cadre(a) + '\nIdée de départ : ' + (a.idee || '(libre)') + '\nFiche validée :\n' + JSON.stringify(a.fiche, null, 1) + '\n\n' + regles(id, a);
const demandeRetouche = (id, a, texte) => 'Modifie la vidéo du dossier videos/' + id + '/. Changement demandé :\n' + texte + '\n\nNe change rien d\'autre. Si la durée change, ajoute « --duree <secondes> » à la commande controle.' + (a.session ? ' Les mêmes règles s\'appliquent.' : '\n\n' + regles(id, a));

const geste = (nom, e = {}) => {
  const f = String(e.file_path ?? '').replaceAll('\\', '/');
  if (nom === 'Read') return /\.(png|jpg)$/.test(f) ? 'Regarde les images et cherche les défauts' : 'Étudie les outils et les vidéos existantes';
  if (nom === 'Glob' || nom === 'Grep') return 'Étudie les outils et les vidéos existantes';
  if (nom === 'Bash') return /apercu/.test(e.command) ? 'Fabrique des images de contrôle' : /controle/.test(e.command) ? 'Contrôle la durée, les images et le son' : /\bson\b/.test(e.command) ? 'Prépare le son' : 'Vérifie la vidéo';
  if (nom === 'Write' || nom === 'Edit') return /\/textures\//.test(f) ? 'Crée une matière' : /video\.js$/.test(f) ? 'Règle le montage, les textes et le son' : 'Construit les décors et l\'animation';
  return null;
};
const heure = s => new Date(s * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export function creerAtelier({ Refus, dossier, lireVideo, rendu }) {
  const travaux = new Map(); let credits = null;
  const fichier = id => path.join(dossier(id), 'atelier.json');
  const charger = id => { try { return JSON.parse(fs.readFileSync(fichier(id), 'utf8')); } catch { return null; } };
  function modifier(id, f) { const a = charger(id) ?? { messages: [], construite: true }; f(a); const c = fichier(id); const s = JSON.stringify(a, null, 1);
    try { fs.writeFileSync(c + '.tmp', s); fs.renameSync(c + '.tmp', c); } catch { fs.writeFileSync(c, s); fs.rmSync(c + '.tmp', { force: true }); } // OneDrive peut tenir le fichier un instant
    return a; }
  const dire = (id, de, texte) => modifier(id, a => { a.messages.push({ de, texte, date: Date.now() }); });

  function claude(id, t, { args, demande, session }) {
    return new Promise((bon, mauvais) => {
      const env = { ...process.env, BASH_DEFAULT_TIMEOUT_MS: '600000', BASH_MAX_TIMEOUT_MS: '900000' };
      for (const k of Object.keys(env)) if (k === 'CLAUDECODE' || k.startsWith('CLAUDE_CODE_')) delete env[k];
      const local = path.join(os.homedir(), '.local', 'bin', 'claude.exe');
      const p = t.p = spawn(fs.existsSync(local) ? local : 'claude', ['-p', '--output-format', 'stream-json', '--verbose', '--setting-sources', 'project', '--strict-mcp-config', '--permission-mode', 'dontAsk', ...(session ? ['--resume', session] : []), ...args], { cwd: RACINE, env, windowsHide: true });
      let fin = null, err = '', reste = '';
      p.stdin.on('error', () => {}); p.stdin.end(demande);
      const ligne = l => {
        let j; try { j = JSON.parse(l); } catch { return; }
        if (j.type === 'system' && j.subtype === 'init') t.surSession?.(j.session_id);
        else if (j.type === 'rate_limit_event') { const i = j.rate_limit_info ?? {}, u = i.unifiedWindows?.five_hour; credits = { part: u?.utilization ?? null, retour: u?.resetsAt ?? i.resetsAt ?? null, bloque: i.status === 'rejected' }; }
        else if (j.type === 'assistant') for (const c of j.message?.content ?? []) {
          if (c.type === 'text' && c.text.trim()) t.phrase = c.text.trim().slice(0, 400);
          else if (c.type === 'tool_use') t.action = geste(c.name, c.input) ?? t.action;
        } else if (j.type === 'result') fin = j;
      };
      p.stdout.setEncoding('utf8'); p.stdout.on('data', s => { const l = (reste + s).split('\n'); reste = l.pop(); l.forEach(ligne); });
      p.stderr.setEncoding('utf8'); p.stderr.on('data', s => { err = (err + s).slice(-3000); });
      p.on('error', e => mauvais(new Error(e.code === 'ENOENT' ? 'Claude Code n\'est pas trouvé sur cet ordinateur.' : e.message)));
      p.on('close', () => {
        ligne(reste); t.p = null;
        if (t.arret) return mauvais(new Error('arrêt'));
        if (fin && !fin.is_error && fin.subtype === 'success') return bon(fin);
        const d = String(fin?.result ?? '') + ' ' + (fin?.errors ?? []).join(' ') + ' ' + err;
        const e = new Error(credits?.bloque || /limit reached|usage limit|hit your .*limit/i.test(d) ? 'Tes crédits Claude sont épuisés pour le moment.' + (credits?.retour ? ' Ils reviennent vers ' + heure(credits.retour) + '.' : '') + ' Rien n\'est perdu : clique ensuite sur « Reprendre ».'
          : /log ?in|authenticat|OAuth/i.test(d) ? 'Claude n\'est plus connecté. Ouvre Claude Code une fois, connecte-toi, puis clique sur « Reprendre ».' : 'Claude s\'est arrêté avant la fin. ' + d.trim().slice(0, 300));
        e.sessionPerdue = /No conversation found/i.test(d); mauvais(e);
      });
    });
  }

  function travailler(id, etat, f) {
    if (travaux.has(id)) throw new Refus(409, 'Claude travaille déjà sur cette vidéo. Attends la fin ou arrête-le.');
    if (etat !== 'fiche-en-cours') for (const [autre, t] of travaux) if (t.etat !== 'fiche-en-cours') throw new Refus(409, 'Une autre vidéo est en fabrication (« ' + autre + ' »). Une seule à la fois, pour que ton PC reste fluide.');
    const t = { etat, debut: Date.now(), action: etat === 'fiche-en-cours' ? 'Écrit la fiche' : 'Se met au travail', phrase: '', p: null, arret: false };
    const etape = e => { t.etat = e; modifier(id, a => { a.etat = e; a.erreur = null; }); };
    travaux.set(id, t); etape(etat);
    f(t, etape).catch(e => { try { modifier(id, a => { a.etat = t.arret ? 'interrompu' : 'erreur'; a.erreur = t.arret ? null : e.message; }); } catch (x) { console.error(x); } }).finally(() => travaux.delete(id));
  }

  function faireFiche(id, changement) {
    travailler(id, 'fiche-en-cours', async t => {
      const a = charger(id), r = await claude(id, t, { demande: demandeFiche(a, changement), args: ['--no-session-persistence', '--model', REGLAGES.fiche.modele, '--effort', REGLAGES.fiche.effort, '--tools', '', '--json-schema', JSON.stringify(SCHEMA)] });
      if (!r.structured_output?.titre) throw new Error('La fiche reçue est vide. Clique sur « Reprendre ».');
      modifier(id, x => { x.fiche = r.structured_output; x.etat = 'fiche'; x.changement = null; });
    });
  }

  // Renvoie null si l'aperçu animé est fait, sinon le problème à donner à Claude.
  async function apercuAnime(id, t, etape) {
    etape('apercu'); t.action = 'Fabrique l\'aperçu animé'; t.phrase = '';
    while (rendu.occupe()) { t.action = 'Attend la fin du rendu en cours'; await pause(1500); if (t.arret) throw new Error('arrêt'); }
    t.action = 'Fabrique l\'aperçu animé'; t.rendu = true;
    const r = await rendu.essai(id).finally(() => { t.rendu = false; });
    if (r.etat === 'annulee') { t.arret = true; throw new Error('arrêt'); }
    return r.etat === 'finie' ? null : r.erreur.detail;
  }

  // Portes objectives après l'aperçu (sans crédits Claude). Renvoie null si tout passe, sinon la liste des défauts.
  function controler(id, t, duree) {
    t.action = 'Contrôle la durée, les images et le son';
    return new Promise((bon, mauvais) => { let s = ''; const p = t.p = spawn(process.execPath, [path.join(RACINE, 'lanterne.mjs'), 'controle', id, '--duree', String(duree)], { cwd: RACINE, windowsHide: true }); for (const f of [p.stdout, p.stderr]) { f.setEncoding('utf8'); f.on('data', x => { s += x; }); }
      p.on('error', mauvais); p.on('close', c => { t.p = null; if (t.arret) return mauvais(new Error('arrêt')); bon(c ? s.slice(s.lastIndexOf('Échec : ')).trim() : null); }); });
  }

  function fabriquer(id, demande, { neuve = false, seulementApercu = false } = {}) {
    travailler(id, 'fabrication', async (t, etape) => {
      const permis = ['Write(videos/' + id + '/**)', 'Edit(videos/' + id + '/**)', ...['apercu', 'son', 'controle'].map(c => 'Bash(node lanterne.mjs ' + c + ' ' + id + '*)')];
      t.surSession = s => modifier(id, a => { a.session = s; });
      let reponse = null;
      for (let essai = 0; ; essai++) {
        if (!seulementApercu || essai) {
          if (essai) etape('fabrication');
          modifier(id, a => { a.demande = demande; });
          const lancer = session => claude(id, t, { demande, session, args: ['--model', REGLAGES.fabrication.modele, '--effort', REGLAGES.fabrication.effort, '--tools', 'Bash,Read,Write,Edit,Glob,Grep', '--allowedTools', ...permis] });
          const r = await lancer(charger(id).session).catch(e => { if (!e.sessionPerdue) throw e; modifier(id, a => { a.session = null; }); demande += '\n\n' + regles(id, charger(id)); return lancer(null); });
          reponse ??= r.result;
        }
        const a = charger(id), v = await lireVideo(id);
        const probleme = v.erreur ?? (neuve && Math.abs(v.prevu.duree - a.duree) > .5 ? 'La vidéo dure ' + v.prevu.duree + ' s au lieu de ' + a.duree + ' s.' : null) ?? await apercuAnime(id, t, etape) ?? (neuve || a.session ? await controler(id, t, neuve ? a.duree : v.prevu.duree) : null);
        if (!probleme) break;
        if (essai >= REGLAGES.reparations) throw new Error('La vidéo contient encore une erreur après ' + essai + ' réparations. Clique sur « Reprendre » pour que Claude réessaie.');
        demande = 'L\'application a trouvé un problème. Corrige-le, puis termine :\n' + String(probleme).slice(0, 4000); t.action = 'Répare une erreur';
      }
      modifier(id, a => { a.etat = 'pret'; a.construite = true; a.demande = null; if (reponse) a.messages.push({ de: 'claude', texte: reponse, date: Date.now() }); });
    });
  }

  return {
    occupe: () => travaux.size > 0,
    // Ce que l'interface sonde chaque seconde.
    vif: () => ({ travaux: Object.fromEntries([...travaux].map(([id, t]) => [id, { etat: t.etat, debut: t.debut, action: t.action, phrase: t.phrase }])), credits }),
    lire(id) {
      const a = charger(id); if (!a) return null;
      const { style, duree, idee, etat, fiche, messages, erreur, construite } = a;
      return { style, duree, idee, fiche, messages, erreur, construite: !!construite, etat: EN_COURS.includes(etat) && !travaux.has(id) ? 'interrompu' : etat };
    },
    commencer(id, { idee, style, paysage, duree }) {
      modifier(id, a => Object.assign(a, { idee, style, paysage, duree, construite: false, messages: idee ? [{ de: 'toi', texte: idee, date: Date.now() }] : [] }));
      faireFiche(id);
    },
    message(id, texte) {
      const a = charger(id) ?? { construite: true, messages: [] };
      if (travaux.has(id)) throw new Refus(409, 'Claude travaille encore. Attends la fin ou arrête-le.');
      if (!a.construite && a.etat === 'fiche') { modifier(id, x => { x.changement = texte; }); faireFiche(id, texte); }
      else if (!a.construite) throw new Refus(409, 'Clique d\'abord sur « Reprendre ».');
      else fabriquer(id, demandeRetouche(id, a, texte));
      dire(id, 'toi', texte);
    },
    fabriquer(id) {
      const a = charger(id); if (!a?.fiche || a.etat !== 'fiche') throw new Refus(409, 'La fiche n\'est pas prête.');
      fabriquer(id, demandeFabrication(id, a), { neuve: true });
    },
    reprendre(id) {
      const a = charger(id); if (!a) throw new Refus(409, 'Rien à reprendre.');
      if (!a.fiche && !a.construite) return faireFiche(id);
      if (a.changement) return faireFiche(id, a.changement);
      if (!a.demande && a.construite) return fabriquer(id, '', { seulementApercu: true });
      const debut = a.demande ?? demandeFabrication(id, a);
      fabriquer(id, a.session ? 'Tu as été interrompu. Regarde où en sont les fichiers, puis termine ce travail :\n' + debut.replace(/^Tu as été interrompu\.[^\n]*\n/, '') : debut, { neuve: !a.construite });
    },
    arreter(id) {
      const t = travaux.get(id); if (!t) throw new Refus(409, 'Claude ne travaille pas sur cette vidéo.');
      t.arret = true; if (t.p) spawnSync('taskkill', ['/PID', String(t.p.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); if (t.rendu) rendu.arreter();
    },
    toutArreter() { for (const t of travaux.values()) { t.arret = true; if (t.p) spawnSync('taskkill', ['/PID', String(t.p.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } },
  };
}
