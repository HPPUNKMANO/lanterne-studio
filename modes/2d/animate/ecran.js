// Écrans du 2D animé. Les outils communs (h, appel…) viennent de app.js.
const DUREES = [10, 15, 30, 60], brouillon = { idee: '', duree: 30, format: '16:9' };
const ETATS = { ecriture: 'Claude écrit', pret: 'Texte prêt', erreur: 'Bloqué, à reprendre', interrompu: 'En pause' };
let minuteur = null;

export function ecrans2d({ h, appel, essayer, copier, annoncer, sec, redessiner }) {
  const choix = (nom, legende, options) => h('fieldset', { class: 'choix' }, h('legend', {}, legende), h('div', {}, options.map(([v, n, note]) => h('label', {}, h('input', { type: 'radio', name: nom, value: v, checked: brouillon[nom] === v, onchange: () => { brouillon[nom] = v; } }), h('span', {}, n, note && h('small', {}, note))))));
  function formulaire() {
    const zone = h('textarea', { id: 'idee2d', rows: 2, maxlength: 600, placeholder: 'Une factrice doit porter une lettre au phare avant que la marée coupe la route.', oninput: e => { brouillon.idee = e.target.value; } });
    zone.value = brouillon.idee;
    const erreur = h('p', { class: 'alerte', role: 'alert' }), bouton = h('button', { class: 'principal grand' }, 'Écrire mon film');
    return h('form', { class: 'composeur', onsubmit: async e => {
      e.preventDefault(); erreur.textContent = '';
      if (!brouillon.idee.trim()) { erreur.textContent = 'Écris ton idée en une phrase : un but et un obstacle.'; zone.focus(); return; }
      bouton.disabled = true;
      try { const { id } = await appel('/api/2d/films', brouillon); brouillon.idee = ''; location.hash = '#/2d/' + id; }
      catch (x) { erreur.textContent = x.message; bouton.disabled = false; }
    } }, h('h1', {}, h('label', { for: 'idee2d' }, '2D animé : quelle histoire ?')), h('p', { class: 'doux' }, 'Une phrase : un but et un obstacle.'), zone,
      h('div', { class: 'options' }, choix('duree', 'Durée', DUREES.map(d => [d, d + ' s'])), choix('format', 'Format', [['16:9', 'Horizontal', '16:9'], ['9:16', 'Vertical', '9:16']])),
      erreur, h('div', { class: 'actions' }, bouton),
      h('p', { class: 'doux petit' }, 'Claude écrit les textes avec ton abonnement. Aucune image ni vidéo n’est générée : tu les fais dans les outils de ton choix, puis tu les importes ici.'));
  }
  async function liste() {
    const { films } = await appel('/api/2d/films');
    return [formulaire(), films.length > 0 && h('section', { class: 'bloc' }, h('h2', {}, 'Mes films 2D'), h('ul', { class: 'films' }, films.map(f => h('li', {}, h('a', { href: '#/2d/' + f.id }, h('h3', {}, f.titre), h('p', { class: 'doux' }, sec(f.duree) + ', ' + f.format + ', ' + (ETATS[f.etat] ?? f.etat)))))))].filter(Boolean);
  }

  const bloc = (titre, texte, ...suite) => h('div', { class: 'prompt' }, h('div', { class: 'tete' }, h('h3', {}, titre), h('button', { onclick: copier(texte), 'aria-label': 'Copier : ' + titre }, 'Copier')), h('pre', {}, texte), ...suite);
  const reglages = lignes => h('table', { class: 'reglages' }, h('tbody', {}, lignes.map(([a, b]) => h('tr', {}, h('th', {}, a), h('td', {}, b)))));
  const media = (f, x) => '/media2d/' + f.id + '/' + x.fichier + '?v=' + x.date;
  const retirer = (f, x, nom) => h('button', { class: 'lien petit', 'aria-label': 'Retirer ' + nom, onclick: essayer(async () => { await appel('/api/2d/films/' + f.id + '/retirer', { fichier: x.fichier }); await redessiner(); }) }, 'Retirer');
  function importer(f, cible, etiquette, accept, max) {
    const champ = h('input', { type: 'file', accept, multiple: cible === 'clip', 'aria-label': etiquette, onchange: essayer(async () => {
      try {
        for (const x of champ.files) {
          if (x.size > max) throw new Error(x.name + ' est trop lourd : ' + max / 1e6 + ' Mo au plus.');
          if (!accept.split(',').includes(x.type)) throw new Error(x.name + ' : type de fichier refusé.');
          annoncer('Import de ' + x.name + '…');
          const r = await fetch('/api/2d/films/' + f.id + '/importer/' + cible, { method: 'POST', headers: { 'content-type': x.type, 'x-nom': encodeURIComponent(x.name) }, body: x });
          if (!r.ok) throw new Error((await r.json()).erreur);
          annoncer(x.name + ' importé');
        }
      } finally { champ.value = ''; await redessiner(); }
    }) });
    return h('label', { class: 'bouton import' }, etiquette, champ);
  }
  function lecteur(f) {
    let i = 0;
    const video = h('video', { controls: true, playsinline: true, preload: 'metadata', src: media(f, f.clips[0]) });
    const boutons = f.clips.map((c, k) => h('button', { 'aria-pressed': String(k === 0), onclick: () => jouer(k) }, (k + 1) + '. ' + c.nom));
    function jouer(k) { i = k; video.src = media(f, f.clips[k]); boutons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === k))); video.play().catch(() => {}); }
    video.addEventListener('ended', () => { if (i + 1 < f.clips.length) jouer(i + 1); });
    video.addEventListener('error', () => annoncer('Ce clip ne peut pas être lu ici. Exporte-le en MP4 (H.264) depuis ton outil.'));
    return [video, h('ul', { class: 'clips' }, f.clips.map((c, k) => h('li', {}, boutons[k], retirer(f, c, c.nom)))), f.clips.length > 1 && h('p', { class: 'doux petit' }, 'Les clips se lisent à la suite, dans l’ordre.')].filter(Boolean);
  }

  async function film(id) {
    clearTimeout(minuteur);
    const f = await appel('/api/2d/films/' + id), t = f.texte;
    const entete = [h('h1', {}, t?.titre ?? 'Nouveau film 2D'), h('p', { class: 'doux' }, f.idee + ' (' + sec(f.duree) + ', ' + f.format + ')')];
    const ordre = action => essayer(async () => { await appel('/api/2d/films/' + id + '/' + action, {}); await redessiner(); });
    if (f.etat === 'ecriture') {
      const ecoule = h('span', { class: 'doux' }, '');
      const suivre = async () => {
        if (location.hash !== '#/2d/' + id) return;
        try { if ((await appel('/api/2d/films/' + id)).etat !== 'ecriture') return void redessiner(); } catch (e) { annoncer(e.message); }
        ecoule.textContent = Math.round((Date.now() - f.depuis) / 1000) + ' s'; minuteur = setTimeout(suivre, 1500);
      };
      minuteur = setTimeout(suivre, 1500);
      return [...entete, h('section', { class: 'suivi' }, h('p', { role: 'status' }, h('strong', {}, 'Claude écrit l’histoire et les prompts… '), ecoule), h('progress', { 'aria-label': 'Écriture en cours' }), h('p', { class: 'doux petit' }, 'Environ une minute en général.'), h('button', { onclick: ordre('arreter') }, 'Arrêter'))];
    }
    if (!t) return [...entete, h('section', { class: 'suivi' }, h('p', { class: f.erreur ? 'alerte' : null }, f.erreur ?? 'L’écriture a été arrêtée avant la fin.'), h('button', { class: 'principal grand', onclick: ordre('reprendre') }, 'Reprendre'))];

    const nom = new Map(t.assets.map((a, i) => [a.id, a.nom + ' (image ' + (i + 1) + ')']));
    const histoire = [t.phrase, ...t.scenes.map((s, i) => 'Scène ' + (i + 1) + ', ' + sec(s.debut) + ' à ' + sec(s.fin) + ' : ' + s.titre + '\nPlan ' + s.plan + '. Lieu : ' + nom.get(s.lieu) + (s.vehicule ? '. Véhicule : ' + nom.get(s.vehicule) : '') + (s.objets.length ? '. Objets : ' + s.objets.map(o => nom.get(o)).join(', ') : '') + '.\n' + s.action + '\nSon : ' + s.son)].join('\n\n');
    const GENRES = { personnage: 'Personnage', vehicule: 'Véhicule', lieu: 'Lieu', objet: 'Objet' };
    const manquantes = t.assets.filter(a => !f.images[a.id]).length;
    return [...entete, t.remarque && h('p', { class: 'retard' }, t.remarque),
      h('section', { class: 'bloc' }, h('h2', {}, '1. L’histoire'), bloc('Histoire scène par scène', histoire)),
      h('section', { class: 'bloc' }, h('h2', {}, '2. Les images à fabriquer'), h('p', { class: 'doux' }, 'Colle chaque prompt dans ton outil d’images, puis importe le résultat à côté.'),
        t.assets.map((a, i) => { const x = f.images[a.id]; return h('article', { class: 'asset' },
          bloc('Image ' + (i + 1) + ' · ' + GENRES[a.type] + ' : ' + a.nom, a.prompt, reglages([['Outil', 'un générateur d’images au choix (Nano Banana, GPT Image, Midjourney…)'], ['Type', 'image'], ['Format', a.type === 'lieu' ? f.format : 'libre, fond gris clair']])),
          h('div', { class: 'vue' }, x && h('img', { src: media(f, x), alt: a.nom }), importer(f, a.id, x ? 'Remplacer l’image' : 'Importer l’image', 'image/png,image/jpeg,image/webp', 25e6), x && retirer(f, x, a.nom))); })),
      h('section', { class: 'bloc' }, h('h2', {}, '3. Le prompt vidéo'), h('p', { class: manquantes ? 'retard' : 'doux' }, manquantes ? 'Fais d’abord les images : il en manque ' + manquantes + '. Joins-les à l’outil vidéo dans l’ordre ci-dessous.' : 'Toutes les images sont là. Joins-les à l’outil vidéo dans l’ordre ci-dessous.'),
        bloc('Prompt vidéo horodaté', t.promptVideo, reglages([['Outil', 'un générateur vidéo qui accepte plusieurs images (Seedance, Kling…)'], ['Type', 'image vers vidéo'], ['Format', f.format], ['Durée', sec(f.duree)], ['Références', h('ol', {}, t.assets.map(a => h('li', {}, a.nom)))]])),
        h('p', { class: 'doux petit' }, 'Ce prompt décrit les images demandées, pas encore les tiennes : vérifie qu’il leur correspond, et fais un essai avant d’en générer plusieurs. Si ton outil ne fait que de courtes durées, génère scène par scène et importe les clips dans l’ordre.')),
      h('section', { class: 'bloc' }, h('h2', {}, '4. Ta vidéo'), f.clips.length ? lecteur(f) : h('p', { class: 'doux' }, 'Importe ici la vidéo (ou les clips, un par scène) fabriquée dehors.'), h('div', { class: 'actions' }, importer(f, 'clip', 'Importer une vidéo', 'video/mp4,video/webm', 500e6)))].filter(Boolean);
  }
  return { liste, film, quitter: () => clearTimeout(minuteur) };
}
