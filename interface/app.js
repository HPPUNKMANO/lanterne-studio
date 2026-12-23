// Interface de Lanterne. Tout texte passe par h() (jamais de HTML assemblé à la main).
import { ecrans2d } from '/2d/ecran.js';
const $ = s => document.querySelector(s), page = $('#page'), dialogue = $('#dialogue');
function h(nom, attrs = {}, ...enfants) {
  const e = document.createElement(nom);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'vars') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
    else if (v === true) e.setAttribute(k, ''); else e.setAttribute(k, v);
  }
  e.append(...enfants.flat().filter(x => x != null && x !== false)); return e;
}
async function appel(url, corps) {
  let r; try { r = await fetch(url, corps === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) }); }
  catch { throw new Error('Lanterne ne répond plus. Ferme cette fenêtre et rouvre Lanterne depuis le Bureau.'); }
  const j = await r.json(); if (!r.ok) throw new Error(j.erreur ?? 'Erreur ' + r.status); return j;
}
let minuterie; const annoncer = t => { $('#annonce').textContent = t; clearTimeout(minuterie); minuterie = setTimeout(() => $('#annonce').textContent = '', 5000); };
const essayer = f => async (...a) => { try { await f(...a); } catch (e) { annoncer(e.message); } };
const nf = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d }), sec = s => nf(s) + ' s';
const taille = o => o < 1e6 ? nf(o / 1e3, 0) + ' Ko' : nf(o / 1e6) + ' Mo', quand = d => new Date(d).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
const orientation = m => m.hauteur > m.largeur ? 'vertical' : m.hauteur < m.largeur ? 'horizontal' : 'carré';
const media = (id, f, v) => '/media/' + id + '/' + f + '?v=' + Math.round(v);
const copier = texte => essayer(async () => {
  try { await navigator.clipboard.writeText(texte); } catch { throw new Error('Copie refusée par le navigateur : sélectionne le texte et fais Ctrl+C.'); }
  annoncer('Copié');
});
function ouvrirDialogue(classe, ...contenu) { dialogue.className = classe; dialogue.replaceChildren(...contenu); dialogue.showModal(); }
const fermer = () => dialogue.close();
const agrandir = (src, alt) => ouvrirDialogue('image', h('img', { src, alt }), h('div', { class: 'fin' }, h('a', { class: 'bouton', href: src, target: '_blank' }, 'Ouvrir en taille réelle'), h('button', { onclick: fermer }, 'Fermer')));

// ---- Écran : accueil (l'idée, puis les vidéos)
const brouillon = { idee: '', forme: 'portrait', duree: 20 }, retouches = new Map();
function choix(nom, legende, options) {
  return h('fieldset', { class: 'choix' }, h('legend', {}, legende), h('div', {}, options.map(([v, n, note]) => h('label', {}, h('input', { type: 'radio', name: nom, value: v, checked: brouillon[nom] === v, onchange: () => { brouillon[nom] = v; } }), h('span', {}, n, note && h('small', {}, note))))));
}
function composeur() {
  const zone = h('textarea', { id: 'idee', rows: 3, maxlength: 4000, placeholder: 'Un renard en bois traverse une forêt la nuit. Chaque pas allume les champignons…', oninput: e => { brouillon.idee = e.target.value; } });
  zone.value = brouillon.idee;
  const erreur = h('p', { class: 'alerte', role: 'alert' });
  const envoyer = libre => async e => {
    e.preventDefault(); erreur.textContent = '';
    if (!libre && !brouillon.idee.trim()) { erreur.textContent = 'Écris ton idée, même en quelques mots. Ou clique sur « Surprends-moi ».'; zone.focus(); return; }
    const boutons = f.querySelectorAll('button'); boutons.forEach(b => { b.disabled = true; });
    try { const { id } = await appel('/api/atelier', { idee: libre ? '' : brouillon.idee, style: '3d', paysage: brouillon.forme === 'paysage', duree: brouillon.duree }); if (!libre) brouillon.idee = ''; location.hash = '#/video/' + id; }
    catch (x) { erreur.textContent = x.message; boutons.forEach(b => { b.disabled = false; }); }
  };
  const f = h('form', { class: 'composeur', onsubmit: envoyer(false) }, h('h1', {}, h('label', { for: 'idee' }, '3D : quelle vidéo on fait ?')), zone,
    h('div', { class: 'options' }, choix('forme', 'Format', [['portrait', 'Vertical', 'TikTok, Shorts'], ['paysage', 'Horizontal', 'YouTube']]), choix('duree', 'Durée', [10, 20, 30, 60].map(d => [d, d + ' s']))),
    erreur, h('div', { class: 'actions' }, h('button', { class: 'principal grand' }, 'Préparer ma vidéo'), h('button', { type: 'button', class: 'grand', onclick: envoyer(true) }, 'Surprends-moi')),
    h('p', { class: 'doux petit' }, 'Tu reçois d’abord une fiche courte à valider. La fabrication ne démarre qu’avec ton accord.'));
  return f;
}
async function ecranVideos() {
  const { videos } = await appel('/api/videos');
  return [composeur(), videos.length > 0 && h('section', { class: 'bloc' }, h('h2', {}, 'Mes vidéos'), h('ul', { class: 'videos' }, videos.map(v => {
    const m = v.final ?? v.essai, p = v.prevu ?? { largeur: 9, hauteur: 16 }, r = p.largeur / p.hauteur;
    return h('li', {}, h('a', { href: '#/video/' + v.id },
      h('div', { class: 'cadre', vars: { 'aspect-ratio': r } }, v.vignette ? h('img', { src: media(v.id, 'vignette.jpg', v.vignette), alt: '' }) : h('span', { class: 'doux' }, 'Pas encore d’image')),
      h('div', { class: 'texte', vars: { '--l': 'calc(min(320px, 46vh) * ' + r + ')' } }, h('h3', {}, v.titre), h('p', { class: 'doux' }, sec(m && !m.illisible ? m.duree : v.atelier && !v.atelier.construite ? v.atelier.duree : v.prevu?.duree ?? 0)), etat(v))));
  })))].filter(Boolean);
}
const ETATS = { 'fiche-en-cours': 'Fiche en préparation', fiche: 'Fiche à valider', fabrication: 'Claude la fabrique', apercu: 'Aperçu en cours', interrompu: 'En pause', erreur: 'Bloquée, à reprendre' };
const etat = v => { const a = v.atelier?.etat; return a && ETATS[a] ? h('p', { class: a === 'erreur' ? 'alerte' : 'retard' }, ETATS[a]) : v.erreur ? h('p', { class: 'alerte' }, 'À réparer') : !v.final ? h('p', { class: 'retard' }, v.essai ? 'Aperçu à regarder' : 'À fabriquer')
  : v.modifiee > v.final.date ? h('p', { class: 'retard' }, 'Modifiée depuis la version finale') : h('p', { class: 'doux' }, 'Prête à publier'); };

// ---- Le panneau de suivi : une étape, une action évidente
const enTravail = a => ['fiche-en-cours', 'fabrication', 'apercu'].includes(a?.etat);
const ordre = (v, action, corps = {}) => essayer(async () => { await appel('/api/atelier/' + v.id + '/' + action, corps); await suivre(); await afficher(true); });
function demander(v, titre, exemple, bouton) {
  const zone = h('textarea', { rows: 2, maxlength: 4000, 'aria-label': titre, placeholder: exemple, oninput: e => retouches.set(v.id, e.target.value) }); zone.value = retouches.get(v.id) ?? '';
  return h('form', { class: 'demande', onsubmit: essayer(async e => { e.preventDefault(); if (!zone.value.trim()) { zone.focus(); return; } await appel('/api/atelier/' + v.id + '/message', { texte: zone.value }); retouches.delete(v.id); await suivre(); await afficher(true); }) }, h('h3', {}, titre), zone, h('button', {}, bouton));
}
function etapes(v) {
  const a = v.atelier, e = a?.etat, ajour = v.final && v.modifiee <= v.final.date;
  const n = !a || a.construite && !enTravail(a) ? ajour ? 4 : v.essai || v.final ? 3 : 1 : e === 'apercu' ? 2 : e?.startsWith('fiche') || !a.fiche ? 0 : 1;
  return h('ol', { class: 'etapes', 'aria-label': 'Avancement' }, ['Fiche', 'Fabrication', 'Aperçu', 'Version finale'].map((x, i) => h('li', { class: i < n ? 'faite' : i === n ? 'ici' : null, 'aria-current': i === n && 'step' }, x)));
}
function carteFiche(f) {
  return h('div', { class: 'carte' }, h('p', { class: 'resume' }, f.resume), h('ol', { class: 'moments' }, f.moments.map(m => h('li', {}, h('span', { class: 'doux' }, nf(m.debut) + ' à ' + sec(m.fin)), h('p', {}, m.action)))),
    h('dl', {}, h('dt', {}, 'À l’écran'), h('dd', {}, f.texte), h('dt', {}, 'Son'), h('dd', {}, f.son)), f.remarque && h('p', { class: 'retard' }, f.remarque));
}
function suiviVideo(v) {
  const a = v.atelier, e = a?.etat;
  if (enTravail(a)) return h('section', { class: 'suivi' }, h('div', { id: 'vif', role: 'status' }), h('progress', { 'aria-label': 'Travail en cours' }),
    h('p', { class: 'doux petit' }, e === 'fiche-en-cours' ? 'Moins d’une minute en général.' : 'Tu peux fermer la fenêtre : le travail continue tant que l’ordinateur reste allumé.'),
    h('button', { onclick: ordre(v, 'arreter') }, 'Arrêter'));
  if (e === 'fiche') return h('section', { class: 'suivi' }, carteFiche(a.fiche), h('div', { class: 'actions' }, h('button', { class: 'principal grand', onclick: ordre(v, 'fabriquer') }, 'C’est bon, fabrique-la')), creditsTexte(), demander(v, 'Changer quelque chose dans la fiche', 'Mets plus de suspense au début…', 'Refaire la fiche'));
  if (e === 'erreur' || e === 'interrompu') return h('section', { class: 'suivi' }, h('p', { class: e === 'erreur' ? 'alerte' : null }, a.erreur ?? 'Le travail a été arrêté avant la fin. Rien n’est perdu.'), h('div', { class: 'actions' }, h('button', { class: 'principal grand', onclick: ordre(v, 'reprendre') }, 'Reprendre')));
  const mot = a?.messages?.findLast(m => m.de === 'claude'), ajour = v.final && v.modifiee <= v.final.date;
  return h('section', { class: 'suivi' }, v.erreur && h('p', { class: 'alerte' }, v.erreur), ajour ? h('p', { class: 'resume' }, 'Ta vidéo est prête à publier. Le fichier est dans son dossier, les textes sont juste en dessous.') : mot && h('p', { class: 'mot' }, mot.texte),
    ajour && h('div', { class: 'actions' }, h('button', { class: 'principal grand', onclick: essayer(() => appel('/api/videos/' + v.id + '/dossier', {})) }, 'Ouvrir le dossier')),
    !ajour && h('div', { class: 'actions' }, h('button', { 'data-rendu': true, class: 'principal grand', onclick: essayer(() => v.final ? confirmerFinal(v) : demarrerRendu('/api/videos/' + v.id + '/export', { mode: 'final' })) }, 'Faire la version finale')),
    !ajour && h('p', { class: 'doux petit' }, 'Pleine qualité, plusieurs minutes, ordinateur branché. N’utilise pas tes crédits Claude.'),
    demander(v, 'Changer quelque chose', 'Le ciel plus sombre, et la fin plus lente…', 'Demander à Claude'), creditsTexte());
}
let credits = null, dernierVif = {};
const creditsTexte = () => h('p', { class: 'doux petit' }, 'Claude utilise ton abonnement.' + (credits?.part != null ? ' Déjà utilisé sur la période en cours : ' + Math.round(credits.part * 100) + ' %.' : ''));
function afficherVif(travaux) {
  dernierVif = travaux;
  const z = $('#vif'), t = z && travaux[location.hash.split('/')[2]]; if (!t) return;
  z.replaceChildren(h('strong', {}, t.etat === 'apercu' ? t.action : 'Claude ' + t.action[0].toLowerCase() + t.action.slice(1)), h('span', { class: 'doux' }, temps({ debut: t.debut })), t.phrase && h('p', {}, t.phrase));
}
async function rafraichirImage(id) {
  const v = await appel('/api/videos/' + id), a = v.apercus.reduce((x, y) => !x || y.date > x.date ? y : x, null), img = $('#derniere');
  if (a && !v.essai && location.hash === '#/video/' + id) { const src = media(id, 'apercus/' + a.fichier, a.date); if (img) { if (!img.src.endsWith(src)) img.src = src; } else await afficher(true); }
}

// ---- Écran : une vidéo
async function ecranVideo(id) {
  const [v, { textures }] = await Promise.all([appel('/api/videos/' + id), appel('/api/textures')]);
  const siennes = textures.filter(t => t.premiereVideo === id), forme = v.prevu ?? { largeur: 9, hauteur: 16 };
  const neuve = v.atelier && !v.atelier.construite, recente = v.apercus.reduce((x, y) => !x || y.date > x.date ? y : x, null);
  let version = v.final && !(v.essai && v.essai.date > v.final.date) ? 'final' : 'essai', lecteur = null;
  const ecran = h('div', { class: 'ecran' }), faits = h('dl', { class: 'faits' }), sous = h('div', { class: 'sous' });
  const montrer = () => {
    const m = v[version];
    lecteur = m && h('video', { vars: { '--r': forme.largeur / forme.hauteur }, controls: true, preload: 'metadata', playsinline: true, src: media(id, version + '.mp4', m.date), poster: media(id, 'vignette.jpg', v.vignette), 'aria-label': v.titre });
    lecteur?.addEventListener('error', () => annoncer('Cette vidéo ne peut pas être lue. Refais un export.'));
    ecran.replaceChildren(...[v.final && v.essai && h('div', { class: 'versions' }, [['essai', 'Aperçu'], ['final', 'Version finale']].map(([k, n]) => h('button', { 'aria-pressed': String(k === version), onclick: () => { version = k; montrer(); } }, n))),
      lecteur ?? (recente ? h('img', { id: 'derniere', src: media(id, 'apercus/' + recente.fichier, recente.date), alt: 'Dernière image fabriquée' }) : h('div', { class: 'rien', vars: { '--r': forme.largeur / forme.hauteur } }, 'Ta vidéo apparaîtra ici.')), sous].filter(Boolean));
    sous.replaceChildren(...[m && h('a', { class: 'petit', href: '/media/' + id + '/' + version + '.mp4?telecharger' }, 'Télécharger une copie'), h('button', { class: 'lien petit', onclick: essayer(async () => { await appel('/api/videos/' + id + '/dossier', {}); annoncer('Dossier ouvert dans l’Explorateur'); }) }, 'Ouvrir le dossier')].filter(Boolean));
    const lignes = m?.illisible ? [['État', 'Fichier vidéo illisible']] : m ? [['Durée', sec(m.duree)], ['Format', m.largeur + ' × ' + m.hauteur + ', ' + orientation(m)], ['Images par seconde', nf(m.ips)], ['Taille', taille(m.octets)], ['Fabriquée le', quand(m.date)]]
      : neuve ? [] : v.prevu ? [['Durée prévue', sec(v.prevu.duree)], ['Format prévu', v.prevu.largeur + ' × ' + v.prevu.hauteur + ', ' + orientation(v.prevu)], ['Modifiée le', quand(v.modifiee)]] : [];
    faits.replaceChildren(...lignes.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))));
  };
  montrer();
  const aller = t => { if (version !== 'final') { version = 'final'; montrer(); } const l = lecteur, f = () => { l.currentTime = t; }; l.readyState ? f() : l.addEventListener('loadedmetadata', f, { once: true }); l.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
  const instants = h('input', { type: 'text', id: 'instants', placeholder: 'Par exemple : 1 ; 4,5 ; 7', 'aria-label': 'Instants en secondes' });
  const apercu = essayer(async () => {
    const mots = instants.value.trim().split(/[;\s]+|,\s+/).filter(Boolean), temps = mots.map(x => Number(x.replace(',', '.')));
    if (temps.some(Number.isNaN)) throw new Error('Écris les instants en secondes, séparés par des points-virgules : 1 ; 4,5 ; 7');
    await demarrerRendu('/api/videos/' + id + '/apercu', { temps });
  });
  const pub = v.publication, tags = (pub?.hashtags ?? []).map(t => '#' + t).join(' ');
  const outils = !neuve && h('details', { class: 'outils' }, h('summary', {}, 'Outils et détails'), faits,
      h('div', { class: 'actions' }, h('button', { 'data-rendu': true, onclick: essayer(() => demarrerRendu('/api/videos/' + id + '/export', { mode: 'essai' })) }, 'Refaire l’aperçu'), h('button', { 'data-rendu': true, onclick: () => confirmerFinal(v) }, 'Refaire la version finale')),
      h('div', { class: 'actions' }, instants, h('button', { 'data-rendu': true, onclick: apercu }, 'Faire des images')),
      h('p', { class: 'doux petit' }, 'Instants en secondes. Laisse vide pour une image par plan.'));
  const suite = [h('h1', {}, v.titre), etapes(v), suiviVideo(v),
    pub && !enTravail(v.atelier) && h('section', {}, h('h2', {}, 'À coller en publiant'),
      [['Titre', pub.titre], ['Description', pub.description], ['Hashtags', tags]].map(([n, t]) => h('div', { class: 'champ' }, h('h3', {}, n), t && h('button', { onclick: copier(t), 'aria-label': 'Copier : ' + n }, 'Copier'), h('p', { class: t ? null : 'doux' }, t || 'Vide'))),
      h('button', { onclick: copier([pub.titre, pub.description, tags].filter(Boolean).join('\n\n')) }, 'Tout copier')),
    outils];
  const n = v.final && !v.final.illisible ? Math.ceil(Math.min(18, Math.ceil(v.final.duree)) / 6) * 6 : 0;
  const blocs = [h('div', { class: 'fiche' + (forme.largeur > forme.hauteur ? ' large' : '') }, ecran, h('div', { class: 'infos' }, suite.filter(Boolean))),
    v.planche && h('section', { class: 'bloc' }, h('div', { class: 'tete' }, h('h2', {}, 'Planche'), n > 0 && h('p', { class: 'doux' }, 'Clique sur une image pour aller à ce moment de la vidéo.'), h('button', { class: 'lien', onclick: () => agrandir(media(id, 'planche.jpg', v.planche), 'Planche') }, 'Agrandir')),
      h('div', { class: 'planche' }, h('img', { src: media(id, 'planche.jpg', v.planche), alt: 'Planche : images de la vidéo dans l’ordre' }),
        n > 0 && h('div', { class: 'grille', vars: { 'grid-template-columns': 'repeat(6, 1fr)' } }, Array.from({ length: n }, (_, i) => { const t = (i + .5) * v.final.duree / n; return h('button', { onclick: () => aller(t), 'aria-label': 'Aller à ' + sec(t) }, h('span', {}, sec(t))); })))),
    v.apercus.length > 0 && !neuve && h('section', { class: 'bloc', id: 'images' }, h('div', { class: 'tete' }, h('h2', {}, 'Images d’aperçu')), h('div', { class: 'apercus' }, v.apercus.map(a => { const src = media(id, 'apercus/' + a.fichier, a.date); return h('button', { onclick: () => agrandir(src, 'Image à ' + sec(a.temps)) }, h('img', { src, loading: 'lazy', alt: 'Image à ' + sec(a.temps) }), h('span', {}, nf(a.temps, 2) + ' s'), a.date < v.modifiee && h('span', { class: 'retard petit' }, ' (ancienne)')); }))),
    siennes.length > 0 && h('section', { class: 'bloc' }, h('div', { class: 'tete' }, h('h2', {}, 'Textures ajoutées par cette vidéo')), h('div', { class: 'series' }, siennes.map(t => h('a', { href: '#/textures/' + t.id }, h('img', { src: '/textures/' + t.id + '.png', alt: '', loading: 'lazy' }), t.nom))))].filter(Boolean);
  blocs.travail = enTravail(v.atelier) ? v.atelier.etat : ''; return blocs;
}
const confirmerFinal = v => ouvrirDialogue('', h('form', { method: 'dialog' }, h('h2', {}, 'Faire la version finale ?'),
  h('p', {}, v.final ? 'La nouvelle vidéo remplacera la version finale actuelle.' : 'La vidéo sera fabriquée en pleine qualité.'),
  h('p', { class: 'doux' }, 'Il faut plusieurs minutes, ordinateur branché et éveillé. Les nouvelles textures seront ajoutées à la bibliothèque.'),
  h('div', { class: 'fin' }, h('button', { type: 'button', onclick: fermer }, 'Annuler'), h('button', { type: 'button', class: 'principal', onclick: essayer(async () => { fermer(); await demarrerRendu('/api/videos/' + v.id + '/export', { mode: 'final' }); }) }, 'Lancer'))));

// ---- Écran : textures
const simple = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
async function ecranTextures(cherche = '') {
  const [{ textures }, { videos }] = await Promise.all([appel('/api/textures'), appel('/api/videos')]), titres = new Map(videos.map(v => [v.id, v.titre]));
  const champ = h('input', { type: 'search', class: 'recherche', placeholder: 'Chercher : rouille, eau, papier…', 'aria-label': 'Chercher une texture', value: cherche }), compte = h('p', { class: 'doux', role: 'status' });
  const cartes = textures.map(t => { const src = '/textures/' + t.id + '.png'; return { q: simple([t.id, t.nom, ...t.motsCles, titres.get(t.premiereVideo) ?? t.premiereVideo].join(' ')), e: h('article', {},
    h('button', { class: 'image', 'aria-label': 'Agrandir ' + t.nom, onclick: () => agrandir(src, t.nom) }, h('img', { src, alt: '', loading: 'lazy' })), h('h2', {}, t.nom), h('code', {}, t.id),
    h('div', { class: 'mots' }, t.motsCles.map(m => h('button', { class: 'lien', onclick: () => { champ.value = m; filtrer(); scrollTo(0, 0); } }, m))),
    h('p', { class: 'doux petit' }, 'Première vidéo : ', titres.has(t.premiereVideo) ? h('a', { href: '#/video/' + t.premiereVideo }, titres.get(t.premiereVideo)) : t.premiereVideo, ', le ' + new Date(t.ajoutee + 'T12:00').toLocaleDateString('fr-FR', { dateStyle: 'long' })),
    h('details', {}, h('summary', {}, 'Réglages'), h('pre', {}, Object.entries(t.parametres).map(([k, v]) => k + ' : ' + v).join('\n')))) }; });
  const filtrer = () => { const m = simple(champ.value).split(/\s+/).filter(Boolean); let n = 0; for (const c of cartes) if (!(c.e.hidden = !m.every(x => c.q.includes(x)))) n++;
    compte.textContent = !textures.length ? 'La bibliothèque est vide. Elle se remplit à chaque export final.' : !n ? 'Aucune texture ne correspond. Essaie un autre mot.' : n + (n > 1 ? ' textures' : ' texture') + (m.length ? ' sur ' + textures.length : ''); };
  champ.addEventListener('input', filtrer); filtrer();
  return [h('h1', {}, 'Bibliothèque de textures'), champ, compte, h('div', { class: 'textures' }, cartes.map(c => c.e))];
}

$('#nouvelle').addEventListener('click', () => { if (location.hash.length > 2) location.hash = '#/'; else scrollTo(0, 0); });

// ---- Rendu en cours
let suivi = null, cachee = 0, derniere = null, dernierEtat = null;
const NOMS = { apercu: 'Images d’aperçu', essai: 'Aperçu', final: 'Version finale' };
async function demarrerRendu(url, corps) { const { tache } = await appel(url, corps); dernierEtat = tache.numero + tache.etat; afficherRendu(tache); suivre(); }
function afficherRendu(t) {
  const z = $('#rendu'), actif = t?.etat === 'en-cours';
  for (const b of document.querySelectorAll('[data-rendu]')) { b.disabled = actif; b.title = actif ? 'Un rendu est déjà en cours' : ''; }
  z.hidden = !t || (!actif && (t.numero === cachee || (t.etat !== 'echec' && t.type !== 'apercu' && location.hash === '#/video/' + t.video))); if (z.hidden) return;
  const cle = JSON.stringify([location.hash, t.numero, t.etat, t.fait, t.journal.length]); if (cle === derniere) { const m = $('#rendu .temps'); if (m) m.textContent = temps(t); return; } derniere = cle;
  const ouvert = !!$('#rendu details')?.open, pct = t.total ? Math.floor(t.fait / t.total * 100) : 0;
  const phrase = actif ? (!t.fait ? 'Préparation des décors…' : t.total && t.total - t.fait < 30 && t.type !== 'apercu' ? 'Assemblage de la vidéo…' : t.fait + ' images sur ' + t.total + (t.reste ? ', reste environ ' + t.reste : ''))
    : t.etat === 'finie' ? 'Terminé' : t.etat === 'annulee' ? 'Annulé' : t.erreur.message;
  z.replaceChildren(h('div', { class: 'ligne' }, h('div', { class: 'etat' }, h('strong', {}, NOMS[t.type]), h('p', { class: t.etat === 'echec' ? 'alerte' : null }, phrase)), h('span', { class: 'temps doux' }, temps(t)),
      actif ? h('button', { onclick: essayer(() => appel('/api/tache/annuler', {})) }, 'Annuler le rendu') : [t.etat === 'finie' && (location.hash !== '#/video/' + t.video ? h('a', { class: 'bouton', href: '#/video/' + t.video }, 'Voir la vidéo') : t.type === 'apercu' && h('button', { onclick: () => $('#images')?.scrollIntoView() }, 'Voir les images')), t.erreur && h('button', { onclick: copier(t.erreur.detail) }, 'Copier le détail'), h('button', { onclick: () => { cachee = t.numero; afficherRendu(t); } }, 'Fermer')]),
    ...(actif ? [t.fait ? h('progress', { max: 100, value: pct, 'aria-label': 'Avancement' }) : h('progress', { 'aria-label': 'Préparation' })] : []),
    h('details', { open: ouvert }, h('summary', {}, 'Détail technique'), h('pre', {}, t.erreur?.detail ?? t.journal.join('\n'))));
}
const temps = t => { const s = Math.round(((t.fin ?? Date.now()) - t.debut) / 1000); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s'; };
let etatVu = '', tour = 0;
const signature = travaux => { const id = location.hash.split('/')[2]; return estListe() ? Object.entries(travaux).map(([k, t]) => k + t.etat).join() : id + (travaux[id]?.etat ?? ''); };
async function suivre() {
  clearTimeout(suivi); let attente = 4000;
  try {
    const r = await appel('/api/tache'), { tache } = r, travaux = r.travaux ?? {}, avant = dernierEtat; dernierEtat = tache && tache.numero + tache.etat; credits = r.credits; afficherRendu(tache); afficherVif(travaux);
    const s = signature(travaux), id = location.hash.split('/')[2], change = etatVu !== s; etatVu = s;
    if (tache?.etat === 'en-cours' || Object.keys(travaux).length) attente = 1000;
    const rendue = tache && tache.etat !== 'en-cours' && avant && avant !== dernierEtat && (location.hash === '#/video/' + tache.video || estListe());
    // Ne jamais redessiner sous les doigts de quelqu'un qui écrit.
    if ((change || rendue) && /^#\/(video\/|3d$)/.test(location.hash) && document.activeElement?.tagName !== 'TEXTAREA') await afficher(true);
    else if (travaux[id]?.etat === 'fabrication' && ++tour % 6 === 0) await rafraichirImage(id);
  } catch (e) { annoncer(e.message); }
  clearTimeout(suivi); suivi = setTimeout(suivre, attente);
}

// ---- Accueil : d'abord choisir le mode. Les deux ne se mélangent jamais.
const accueil = () => [h('h1', {}, 'On fait quoi ?'), h('div', { class: 'modes' }, [['3d', '3D', 'Une vidéo en volumes, fabriquée ici.'], ['2d', '2D animé', 'Histoire et prompts écrits ici, images et vidéo faites dehors, lues ici.']].map(([k, n, note]) => h('a', { href: '#/' + k }, h('h2', {}, n), h('p', { class: 'doux' }, note))))];
const deux = ecrans2d({ h, appel, essayer, copier, annoncer, sec, redessiner: () => afficher(true) });
const estListe = () => location.hash === '#/3d';

// ---- Navigation
let passage = 0;
async function afficher(surPlace) {
  const n = ++passage, [, ecran, id] = location.hash.split('/'), y = scrollY; let contenu;
  try { deux.quitter();
    contenu = await (ecran === 'video' ? ecranVideo(id) : ecran === 'textures' ? ecranTextures(id) : ecran === '3d' ? ecranVideos() : ecran === '2d' ? id ? deux.film(id) : deux.liste() : accueil()); }
  catch (e) { contenu = [h('h1', {}, 'Impossible d’afficher cet écran'), h('p', { class: 'vide alerte' }, e.message)]; }
  if (n !== passage) return;
  document.querySelectorAll('nav a').forEach((a, i) => (ecran === 'textures') === (i === 1) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  page.replaceChildren(...contenu); if (ecran === 'video') { etatVu = id + (contenu.travail ?? ''); afficherVif(dernierVif); } document.title = page.querySelector('h1').textContent + ' (Lanterne)';
  if (surPlace === true) scrollTo(0, y); else { scrollTo(0, 0); page.focus({ preventScroll: true }); suivre(); if (ecran === '3d') $('#idee')?.focus({ preventScroll: true }); }
}
// Une ancienne fenêtre parle à un ancien serveur : le dire au lieu d'échouer.
if (!(await appel('/api/etat').catch(() => ({ version: 1 }))).version) { page.replaceChildren(h('h1', {}, 'Lanterne a été mise à jour'), h('p', { class: 'vide' }, 'Ferme cette fenêtre et ouvre Lanterne avec son icône sur le Bureau.')); await new Promise(() => {}); }
addEventListener('hashchange', () => { if (dialogue.open) fermer(); afficher(); });
await afficher();
