# Blocs : index (à lire à la place des sources)

Une vidéo à blocs = un seul fichier de données, `video.js`. Le moteur fournit personnages, village, effets, réactions, caméras, lumière, musique et bruitages. N'écris du code que si l'histoire sort de ce vocabulaire.

## Recette (dans l'ordre, sans sauter d'étape)
1. `node lanterne.mjs nouveau <id> --style 3d|anime --duree N [--paysage] [--titre "..."]` : un film complet de N secondes. (Dans l'application, c'est déjà fait.)
2. Lis `videos/<id>/video.js`, puis adapte les plans à l'histoire. Garde `duree` et `dureeDemandee`. Les plans se suivent sans trou ni superposition ; le dernier finit à `duree`.
3. Un plan = 1,2 à 3 s, une seule action, une caméra différente du plan d'avant. Alterne large et serré. Premier plan : quelque chose bouge dès l'image 0.
4. `node lanterne.mjs apercu <id> --temps <milieu de chaque plan et chaque impact> --echelle 0.3 --sous-images 3`. Regarde les images : visage visible, personnages entiers, effet lisible.
5. `node lanterne.mjs controle <id>`. Corrige chaque « ÉCHEC » et relance jusqu'à « Toutes les portes sont passées ».

## Plan 3D : `{ id, bloc: '3d', debut, fin, parametres }`
Les temps de `jeu`, `deplace` et `effets` partent du début du plan. x : droite, z : vers la caméra, en mètres ; place libre de -5 à 5.

| parametre | valeurs |
|---|---|
| `heure` | `nuit` (défaut), `orage`, `aube` |
| `acteurs` | `{ nom: { type, place: [x, z], jeu, regarde, deplace } }` ; un seul acteur de chaque type par plan |
| `type` | `pere-noel`, `sorcier-glace` |
| `jeu` | `[[t, pose], ...]` : `repos garde heros menace arme frappe frappe2 charge tir bouclier fatigue rage leve atterrit touche touche-fort a-terre liberation contemple` |
| `regarde` | un acteur (défaut), `camera`, `droite`, `gauche`, `fond`, ou un angle |
| `deplace` | `[[t, [x, z]], ...]` : il marche ou court jusque-là |
| `camera` | nom, ou `{ mouvement, sur: acteur, zoom, roulis }` |
| `sapin` | `false` : guirlandes du grand sapin éteintes (l'arbre reste visible) ; sinon allumé |
| `lumiere` | 1 par défaut ; 0.7 plus sombre, 1.3 plus clair |

Caméras. Deux personnages : `large`, `face-a-face`, `epaule`, `plongee`, `travelling-lateral`, `grue`. Un personnage : `gros-plan`, `taille`, `pied`, `contre-plongee`, `travelling-avant`, `orbite`, `suivi`.

Effets : `[t, nom, { ... }]`. `sur`, `de`, `a` : nom d'un acteur (`a` accepte aussi `[x, y, z]`). `genre` : `feu glace magie etoile` ; `force` : 0.3 à 1.8.
- `impact { sur | en: [x,y,z], genre, force }` : étincelles, éclats, fumée, onde, secousse, réaction du personnage
- `projectile { de, a, genre, duree: .35, force }` : boule puis impact à `t + duree`
- `rayon { de, a, genre, duree: .9 }`, `charge { sur, genre, duree }` (énergie dans les mains)
- `feu { sur, duree }` (corps en flammes), `eclairs { sur, genre, duree }`, `onde { sur, genre, force }` (au sol)
- `etincelles { sur | en, genre, duree }`, `allume-sapin`

Pour un tir : pose `arme` avant, `frappe` ou `tir` au même instant que l'effet. La cible réagit seule (`reaction: false` pour l'empêcher).

## Plan anime : `{ id, bloc: 'anime', debut, fin, parametres }`
Décor 3D peint, héros dessiné en 2D (garçon à l'écharpe et au gantelet).
- `{ action: 'course' }` (4 s au plus), `{ action: 'visage' }`, `{ action: 'frappe', impact: .6 }` (brise un cristal), `{ action: 'pose', pose: 'attente|charge|arme|bond|choc|tenue', cri: 0..1 }` ; `camera: 'gros-plan'` possible.
- Couleurs, dans `video.js` : `couleursAnime: { cheveux: ['#clair', '#ombre'], veste: [...], echarpe: [...], energie: '#...' }` (aussi `peau meche creme pantalon bottes gant`).

## Son
`musique: 'combat'` ou `[[debut, fin, theme], ...]` ; thèmes : `combat menace aventure feerie calme`. Les bruitages des effets sont automatiques. `son` : ajouts à la main.

## Textes
`{ debut, fin, y: .13, style: 'titre'|'phrase'|'note', contenu: 'Deux\n*mots*' }` : 6 mots au plus, .6 s + .2 s par mot au moins.

## Sortir du vocabulaire (en dernier recours)
- Autre décor : `decor3d: 'plans/decor.js'` dans `video.js`, exportant `async creerDecor(ctx, amb)` → `{ groupe, ciel }` (sol à y = 0). Personnages, effets et caméras marchent dedans.
- Autre personnage : acteur `{ module: 'plans/robot.js', hauteur: 1.7, place }`, exportant `async creerActeur(ctx, amb)` → `{ groupe, maj(T, { t, distance, coup }) }` (pieds à y = 0, face vers +z ; `coup` = secondes depuis le dernier coup reçu, ou null).
- Plan entier à la main : `{ id, module: 'plans/x.js', debut, fin }` ; voir CLAUDE.md et `modele/plans/`. L'image ne dépend que du temps.
- Matières : `assets/index.json`.
- Effets 3D par mot-clé (fourrure, cheveux, eau, cascade, rayons, neige qui se pose, givre, glace, velours, bonbon, papier holographique, aurore, montagnes, centaines de lampes, chaumière…) : `modes/3d/TECHNIQUES.md`. Ne les réécris pas.
