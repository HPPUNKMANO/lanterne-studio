// 2D animé : l'écriture, faite par Claude Code sur l'abonnement, en suivant le skill « animated-short-film ».
// Claude n'a AUCUN outil ici (--tools '') : il répond par un JSON. Aucune image ni vidéo n'est générée.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

export const SKILL = path.join(os.homedir(), '.claude', 'skills', 'animated-short-film', 'SKILL.md');
const MODELE = 'sonnet', EFFORT = 'medium';

const T = { type: 'string' };
const objet = p => ({ type: 'object', additionalProperties: false, required: Object.keys(p), properties: p });
const liste = items => ({ type: 'array', items });
export const SCHEMA = objet({
  titre: T, phrase: T, remarque: T, heros: T, monde: T, accessoires: T, premiere_image: T, montage: T, continuite: T, mouvement: T, audio: T,
  assets: liste(objet({ id: T, type: { type: 'string', enum: ['personnage', 'vehicule', 'lieu', 'objet'] }, nom: T, role: T, prompt: T })),
  scenes: liste(objet({ debut: { type: 'number' }, fin: { type: 'number' }, titre: T, action: T, son: T, plan: { type: 'string', enum: ['large', 'moyen'] }, lieu: T, vehicule: T, objets: liste(T), beat: T, camera: T, sound: T })),
});

// Les deux verrous de style sont recopiés du skill mot pour mot : Claude ne peut ni les changer ni les oublier.
export function verrous(skill) {
  const citation = titre => (skill.split('### ' + titre)[1]?.match(/(?:^>.*\r?\n)+/m)?.[0] ?? '').replace(/^>\s?/gm, '').replace(/\s+/g, ' ').trim();
  const v = { ouverture: citation('Opening style lock'), fermeture: citation('Closing style lock'),
    vehicule: (skill.match(/- Vehicles: "([^"]+)"/)?.[1] ?? '').replace(/\s+/g, ' ') };
  if (!v.ouverture || !v.fermeture) throw new Error('Les verrous de style sont introuvables dans le skill « animated-short-film ».');
  return v;
}

export const demande = (skill, f) => `Tu appliques le skill ci-dessous à la lettre pour écrire un court film peint. Tu ne génères aucune image ni vidéo, tu n'as aucun outil : tu réponds uniquement par le JSON demandé.

<skill>
${skill}
</skill>

Différences avec le déroulé normal du skill (elles priment) :
- Personne ne répondra : ne pose aucune question. L'utilisateur n'a pas d'images de référence. Livre tout d'un coup : histoire, prompts d'images, matière du prompt vidéo (le prompt vidéo doit donc décrire les images telles que tes prompts les demandent).
- Règles de l'utilisateur : UN seul héros (le seul personnage, un seul « asset » de type personnage) ; au plus UN véhicule et exactement UN lieu par scène ; uniquement des plans larges ou moyens (aucun gros plan, aucun insert de détail, même si le skill en propose).
- Personnages originaux : si l'idée cite un personnage protégé, crées-en un original et dis-le dans « remarque » (vide sinon).

Champs :
- En FRANÇAIS simple : titre ; phrase (but, obstacle, réaction, récompense, en une phrase) ; remarque ; nom de chaque asset ; titre, action et son de chaque scène.
- En ANGLAIS (ce sont des textes pour les générateurs) : heros (une phrase d'identité fixe) ; monde (palette, heure, géographie) ; accessoires (nombre, emplacement, état) ; premiere_image ; montage ; continuite ; mouvement ; audio (sons du monde, sans voix) ; role et prompt de chaque asset ; beat (l'action causale de la scène, sans horodatage), camera et sound de chaque scène.
- assets : 1 personnage, puis le véhicule s'il y en a un, puis les lieux, puis les objets importants ; 8 au plus. « id » court en minuscules sans accent. « prompt » : prompt complet prêt à coller dans un outil d'images, sur le modèle des fiches de la section 3.
- scenes : de 0 à ${f.duree} secondes exactement, sans trou ni chevauchement. « lieu » = id d'un lieu ; « vehicule » = id du véhicule, ou chaîne vide ; « objets » = ids des objets présents.

Demande :
- Idée : ${f.idee}
- Durée : ${f.duree} secondes
- Format : ${f.format === '9:16' ? '9:16 vertical (1080x1920)' : '16:9 horizontal (1920x1080)'}`;

// Vérifie les règles sur la réponse : renvoie le premier défaut, ou null.
export function defaut(j, duree) {
  if (!j?.titre || !Array.isArray(j.assets) || !Array.isArray(j.scenes) || !j.scenes.length) return 'la réponse est vide ou incomplète';
  const type = new Map(j.assets.map(a => [a.id, a.type]));
  if (type.size !== j.assets.length || j.assets.length > 8 || j.assets.some(a => !/^[a-z0-9][a-z0-9-]{0,29}$/.test(a.id) || !a.prompt?.trim())) return 'la liste des images est mal formée';
  if (j.assets.filter(a => a.type === 'personnage').length !== 1) return 'il faut exactement un héros';
  let t = 0;
  for (const [i, s] of j.scenes.entries()) {
    if (Math.abs(s.debut - t) > .05 || !(s.fin > s.debut)) return 'les horaires des scènes ne se suivent pas';
    t = s.fin;
    if (type.get(s.lieu) !== 'lieu') return 'la scène ' + (i + 1) + ' n\'a pas un lieu valide';
    if (s.vehicule && type.get(s.vehicule) !== 'vehicule') return 'la scène ' + (i + 1) + ' a un véhicule inconnu';
    if (s.plan !== 'large' && s.plan !== 'moyen') return 'la scène ' + (i + 1) + ' n\'est ni un plan large ni un plan moyen';
    if (/close[- ]?up|macro/i.test(s.camera)) return 'la scène ' + (i + 1) + ' demande un gros plan';
    if (!Array.isArray(s.objets) || s.objets.some(o => type.get(o) !== 'objet')) return 'la scène ' + (i + 1) + ' cite un objet inconnu';
  }
  return Math.abs(t - duree) > .05 ? 'l\'histoire dure ' + t + ' s au lieu de ' + duree + ' s' : null;
}

const n = x => Number(x).toFixed(1);
export function promptVideo(j, v) {
  const nom = new Map(j.assets.map((a, i) => [a.id, 'Reference ' + (i + 1)]));
  return [
    v.ouverture,
    j.assets.map((a, i) => 'Reference ' + (i + 1) + ': ' + a.role).join('\n'),
    'Exact first frame: ' + j.premiere_image,
    'Hero: ' + j.heros + ' Props: ' + j.accessoires,
    'World: ' + j.monde,
    'Editing: ' + j.montage,
    j.scenes.map(s => n(s.debut) + '-' + n(s.fin) + 's: ' + (s.plan === 'large' ? 'Wide shot' : 'Medium shot') + ', location ' + nom.get(s.lieu) + (s.vehicule ? ', vehicle ' + nom.get(s.vehicule) : '') + '. ' + s.beat + ' Camera: ' + s.camera + ' Sound: ' + s.sound).join('\n'),
    'Continuity: exactly one hero, the same from first to last frame. At most one vehicle and one location per shot. Wide and medium shots only. ' + j.continuite,
    'Motion: ' + j.mouvement,
    'Audio: ' + j.audio,
    v.fermeture + (j.assets.some(a => a.type === 'vehicule') && v.vehicule ? ' ' + v.vehicule : ''),
  ].join('\n\n');
}

// Lance Claude. Renvoie { promesse, arreter }. cwd : un dossier de Lanterne, mêmes options restreintes que la fiche de l'atelier.
export function ecrire(film, cwd) {
  let p = null, arret = false;
  const arreter = () => { arret = true; if (p?.pid) spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); };
  const promesse = (async () => {
    let skill; try { skill = fs.readFileSync(SKILL, 'utf8'); } catch { throw new Error('Le skill « animated-short-film » n\'est pas installé (' + SKILL + ').'); }
    const v = verrous(skill);
    const env = { ...process.env };
    for (const k of Object.keys(env)) if (k === 'CLAUDECODE' || k.startsWith('CLAUDE_CODE_')) delete env[k];
    const local = path.join(os.homedir(), '.local', 'bin', 'claude.exe');
    const fin = await new Promise((bon, mauvais) => {
      p = spawn(fs.existsSync(local) ? local : 'claude', ['-p', '--output-format', 'stream-json', '--verbose', '--setting-sources', 'project', '--strict-mcp-config', '--permission-mode', 'dontAsk',
        '--no-session-persistence', '--model', MODELE, '--effort', EFFORT, '--tools', '', '--json-schema', JSON.stringify(SCHEMA)], { cwd, env, windowsHide: true });
      let sortie = '', err = '';
      p.stdin.on('error', () => {}); p.stdin.end(demande(skill, film));
      p.stdout.setEncoding('utf8'); p.stdout.on('data', s => { sortie += s; });
      p.stderr.setEncoding('utf8'); p.stderr.on('data', s => { err = (err + s).slice(-3000); });
      p.on('error', e => mauvais(new Error(e.code === 'ENOENT' ? 'Claude Code n\'est pas trouvé sur cet ordinateur.' : e.message)));
      p.on('close', () => {
        p = null;
        const r = sortie.split('\n').map(l => { try { return JSON.parse(l); } catch { return null; } }).findLast(x => x?.type === 'result');
        if (arret) return mauvais(new Error('arrêt'));
        if (r && !r.is_error && r.subtype === 'success') return bon(r);
        const d = String(r?.result ?? '') + ' ' + (r?.errors ?? []).join(' ') + ' ' + err;
        mauvais(new Error(/limit reached|usage limit|hit your .*limit/i.test(d) ? 'Tes crédits Claude sont épuisés pour le moment. Clique sur « Reprendre » plus tard.'
          : /log ?in|authenticat|OAuth/i.test(d) ? 'Claude n\'est plus connecté. Ouvre Claude Code une fois, connecte-toi, puis clique sur « Reprendre ».' : 'Claude s\'est arrêté avant la fin. ' + d.trim().slice(0, 300)));
      });
    });
    const j = fin.structured_output, pb = defaut(j, film.duree);
    if (pb) throw new Error('Le texte reçu ne respecte pas les règles (' + pb + '). Clique sur « Reprendre ».');
    return { ...j, promptVideo: promptVideo(j, v) };
  })();
  return { promesse, arreter };
}
