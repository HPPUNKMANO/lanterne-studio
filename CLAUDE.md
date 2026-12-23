# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Lanterne makes short videos (2D and 3D shots, 30 fps) from code. The user is a French speaker: answer, comment and write on-screen text in French. Identifiers are French too. They post the videos themselves: never publish or log in.

## Commands

No install, no dependency, no network. Needs Node 22+, FFmpeg/ffprobe in PATH and Chrome (override with `LANTERNE_CHROME`).

- `node lanterne.mjs interface [--port 8850] [--ouvrir] [--discret]`: local app. The user opens it with the desktop shortcut `Lanterne.lnk` (`conhost --headless node lanterne.mjs interface --ouvrir --discret`, no console window); `lancer.bat` is the fallback with a visible console
- `node lanterne.mjs nouveau <id> [--paysage] [--titre "..."]`: copy `modele/` to `videos/<id>/`
- `node lanterne.mjs apercu <id> --temps 1,4.5 [--echelle 0.5] [--sous-images 4]`: stills in `videos/<id>/apercus/`
- `node lanterne.mjs exporter <id>`: final MP4, publication text, `planche.jpg`, texture registration
- `node lanterne.mjs exporter <id> --echelle 0.334 --sous-images 3`: quick motion test (`essai.mp4`, library untouched)
- `node lanterne.mjs verifier [id]`: automated checks (library rules, byte-identical frames)
- `node lanterne.mjs nouveau <id> --style 3d|anime --duree N`: complete ready-made edit made of blocks, to adapt. **Read `moteur/blocs/INDEX.md` first, not the sources**
- `node lanterne.mjs controle <id> [--duree N]`: mandatory gates (exact duration, near-white/near-black/frozen passages, text zones, determinism, loudness). Uses `sortie/*.mp4` when newer than the video sources and `moteur/` and `modes/`, otherwise renders small frames. A video is done only when it passes
- `node lanterne.mjs catalogue`: rebuild `assets/catalogue.html`

## How a frame is made

`lanterne.mjs` starts a local server (`moteur/serveur.mjs`, 127.0.0.1, random port, one-time key) and its own headless Chrome. `moteur/principal.js` runs in that page, reads the task, imports `videos/<id>/video.js` and its shots, renders the requested frames and POSTs raw RGBA, which Node pipes into FFmpeg.

`moteur/moteur.js` has one central idea: **each frame is the average of N sub-frames** (`reglages.sousImages`), each with its own sub-pixel offset, shutter time, lens position and light position. Antialiasing, motion blur, depth of field and soft shadows all come from that. Then bloom, ACES, grading and grain; then `assembler` mixes two overlapping shots and lays the text on top.

- `glsl.js`: tileable noise; `traverse()` (absorption, scattering, light shafts); `caustiques()`
- `matieres.js`: `creerAmbiance` (uniforms shared by a shot), `matiere` (PBR plus GLSL hooks `deforme`/`surface`), `matiereLibre` (raw shader)
- `textures.js`: bakes a generator into `couleur`, `orm` (R occlusion, G roughness, B metal, A height), `normale`, `emission`
- `modes/2d/calques.js`: 2D shots as cut-paper layers drawn with Canvas 2D; units are pixels of the full-size video (use `ctx.ref`, not `ctx.L`)
- `textes.js`: text styles and TikTok/Shorts safe zones; warns about text that is out of zone or too brief
- `sons.mjs`: synthesised instruments, normalised to -14 LUFS at export

The headless Chrome keeps its own profile in `.travail/profil-N` (reused for its shader cache; its DNS is blocked, so it cannot reach the internet). `.travail/` is disposable.

## Blocks: same result whatever the model

Folders: `moteur/` (shared core), `modes/3d/` (3D shot, cameras, models), `modes/2d/` (anime and cut-paper), `assets/` (texture library: `textures/`, `index.json`, `catalogue.html`). In the browser `lanterne/x.js` means `moteur/x.js`, except `lanterne/calques.js` and `lanterne/anime*.js` (`modes/2d/`).

`moteur/blocs/` turns a video into data: a shot with `bloc: '3d'` or `bloc: 'anime'` (instead of `module`) is run by `plan-3d.js` / `plan-anime.js` from `parametres`. `INDEX.md` is the vocabulary and the recipe; `noms.js` holds the allowed names (unknown names fail with the list of valid ones); `modes/3d/camera.js` the camera moves; `musique.mjs` themes and automatic sound effects; `recettes.mjs` the starting edits. `modes/3d/source3d/` is a copy of the Noël fight's models: `videos/noel-contre-givrax*` keep their own files. Add a name to `noms.js` and `INDEX.md` together.

`moteur.js` lowers the exposure of a frame whose burnt share exceeds `reglages.protegeBlanc` (.22; 0 disables; ignored when `film` is 0).

## Keyword techniques (3D)

25 ready-made techniques (noise displacement, shell-texture fur, strand hair, subsurface scattering, clear coat, DLA frost, volumetric light, many lights…) are exported by `modes/3d/techniques.js` (sources in `modes/3d/techniques/`). **Read `modes/3d/TECHNIQUES.md`, not the sources**, and reuse them before writing a shader. `matiere(amb, jeu, { physique: true })` gives a `MeshPhysicalMaterial`. Demo: `videos/essai-techniques`.

## 2D mode (current)

« 2D animé » in the app runs on the `animated-short-film` skill (`.claude/skills/`): `modes/2d/animate/` writes story and prompts, the user generates media elsewhere and imports it. No paid API. The code-drawn painted 2D below was rejected by the user.

## Painted 2D (rejected, kept for old videos)

The user's « anime » style is painted 2D with no 3D: read `modes/2d/PEINTURE.md`. The `anime` block (3D decor) is the older style. Detailed 3D vegetation is in `modes/3d/vegetation.js` (example `videos/essai-arbres`), not yet used by the village block decor.

## Atelier: from idea to video, driven by the app

`moteur/atelier.mjs` runs Claude Code headless (`claude -p`, stream-json) on the user's subscription, only after a click. State per video: `videos/<id>/atelier.json`; a video without that file can still be edited from the app.

- Stages (`etat`): `fiche-en-cours` → `fiche` (user approves or asks a change) → `fabrication` → `apercu` (the app itself runs the quick export) → `pret`; also `erreur` and `interrompu`, both with a "Reprendre" button that resumes the same Claude session. A failed load, wrong duration, failed quick export or failed `controle` gate goes back to Claude, at most `REGLAGES.reparations` times.
- Models and effort are in `REGLAGES` (brief: sonnet low, no tools; build: opus medium).
- Permissions: `dontAsk` with writes limited to `videos/<id>/` and Bash limited to `apercu`, `son` and `controle` for that id. `--setting-sources project` and `--strict-mcp-config` keep the user's hooks, plugins and MCP servers out. Do not widen this.
- One build at a time; briefs can run alongside. The final export uses no Claude credits.
- `/api/etat` returns a version made from the mtimes of `interface.mjs` and `atelier.mjs`: after a change to either, relaunching starts a new server on the next free port instead of reusing the old one. With `--discret` the server exits after one hour without requests or work.

## Web front end

`moteur/interface.mjs` (server) and `interface/` (`index.html`, `style.css`, `app.js`; plain JS, no build). It only reads files and spawns `lanterne.mjs` with an argument array, so rendering logic stays in the CLI. It parses the CLI's progress lines (`  60/240  (... reste 11 s)`, `….png`) and the `Échec : ` prefix: keep those formats, or update `lancer()`.

- 127.0.0.1 only. Foreign Host, Origin and cross-site requests get 403; POST needs an Origin and JSON. Ids go through `dossier()`, files through fixed routes: add a route rather than serving a folder.
- One render at a time (409 otherwise), including renders started from a terminal (detected with `.travail/profil-N.pid`).
- MP4 range answers are capped at 2 MB and the file is never kept open, so an export can replace a video that is playing.
- In `app.js`, build the DOM with `h()`, never with HTML strings. No publishing feature.
- Thumbnails are cached in `.travail/vignettes/`. `captures/` holds screenshots of the interface.

## Rules

- **The image depends only on time.** No `Math.random`, `Date`, `performance.now` or state carried between frames in shots; use `hasard(seed)`. `verifier` checks this.
- `video.js` holds data only: Node imports it too. At most two shots may overlap.
- A shot exports `async creer(ctx)` and returns `{ scene, camera, maj(t), avantRendu?, pointNet?, reglages }`; `t` is local to the shot.
- When a shot uses light shafts, set `amb.uJit` in `avantRendu`, or they band.

## Texture library

A new texture is one file, `videos/<id>/textures/<texture-id>.js`, exporting `{ id, nom, motsCles, parametres, glsl }`; `glsl` defines `void matiere(vec2 uv, inout Matiere m)`. Hex parameters become `vec3 p_name`, numbers `float p_name`; `graine` (seed) and `relief` are reserved. Keep it tileable: noise periods must match the uv multiplier. Look in `assets/index.json` first and reuse with `ctx.texture('id', { overrides })`.

A full export registers every local texture used that the library lacks (`moteur/bibliotheque.mjs`). Deduplication is by content hash; same name with different content becomes `id-v2`. Never edit or delete existing entries by hand: other videos depend on them. The video's local file wins over the library, so old videos keep their look.

## Quality method

Build the base scene, then improve it one keyword at a time (procedural texture, color variation, peeling paint, interior mapping, displacement, splatting, alpha mask, decals, PBR, soft shadows, caustics, planar reflection, atmospheric scattering, emissive, bioluminescence). After each pass render stills **and look at them**; fix what looks fake before adding more. Frequent faults: stretched UVs on flat discs, a surface poking through a window plane, visible polygon silhouettes, regular patterns from products of sines, text over a bright object.

## Règles de l'utilisateur

- Demander « 3D ou 2D anime ? » avant chaque vidéo ; jamais les deux dans la même.
- Valider une courte fiche avant de construire ; dépenser le moins de crédits possible sans perdre en qualité.
- Les nouvelles textures vont dans la bibliothèque à chaque export (automatique).
- Personnages originaux (pas de personnage protégé).
- Travailler et créer des fichiers uniquement dans ce dossier `lanterne/`.
