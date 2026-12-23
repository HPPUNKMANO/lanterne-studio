# Les 25 techniques à mots-clés (3D)

Source : deux Reels Instagram du 22/12/2026 (simualtions3d, 10 mots-clés ; prompting.atlas, 15 mots-clés). À lire à la place des sources.

**La règle des vidéos : « rends-le réaliste » ne dit rien. Nomme l'effet, dis exactement où il va, et ce qui ne doit pas changer.** Un effet à la fois, puis un aperçu.
Exemple : « Vernis (clear coat) verglacé sur les pavés de la place seulement ; ne touche ni aux maisons ni à la lumière. »

```js
import * as T from '../../../modes/3d/techniques.js'; // depuis videos/<id>/plans/
const mat = matiere(amb, jeu, T.melange(T.vernis({ gel: .34 }), T.neigeDessus({ quantite: .5 }))); // les surfaces s'additionnent
```
Exemples complets : `videos/essai-techniques/plans/cascade.js` (1 à 10) et `place.js` (11 à 25).

| # | Mot-clé | Dans Lanterne | À savoir |
|---|---|---|---|
| 1 | Noise displacement | `rocher(amb, jeu, {graine, rayon, force, mousse})`, `geoTerrain(hauteur(x,z), {taille})` | normales recalculées |
| 2 | Procedural modeling | `chaumiere(amb, {pierre, bois}, {graine, largeur, mousse, neige})` | `userData.cheminee`, `.fenetres`, `.allume` |
| 3 | Instanced foliage | `feuillu`, `sapin`, `herbe`, `fleurs` | déjà dans `vegetation.js` |
| 4 | PBR materials | `triplan(jeu, {echelle, teinte})` + `mousseDessus({quantite})` | avec `matiere(amb, null, …)` ; pas d'UV étirés |
| 5 | Shadow mapping | `soleilDoux(scene, amb, {couleur, force, portee})` | appeler `.bouge(d)` dans `avantRendu(_, d)` |
| 6 | Water shader | `eau(amb, geoRuban(points, {largeur}), {ecume: [[x,z,r]]})`, `cascade(amb, {largeur, hauteur})` | reflets : `scene.environment` ou `envMap` |
| 7 | Volumetric light | `rayons(amb, {force, loin})` puis `scene.add(r.objet)` | `r.suivre(camera)` à la fin de `maj` ; une seule lumière à ombres |
| 8 | Emissive lighting | `lueur(amb, {couleur, force, vacille, allume})` | ajouter une `PointLight` à côté |
| 9 | Particle systems | `particules(amb, 'fumee' \| 'embruns' \| 'lucioles' \| 'neige' \| 'poussiere', {p \| min, max})` | sans état : ne dépend que du temps |
| 10 | Bloom + color grading | `reglages: {...ETALONNAGES.cinema \| crepuscule \| hiver \| matin}` | le moteur fait le bloom |
| 11 | Shell texturing | `fourrure(amb, geo, {longueur, densite, racine, pointe, motif, taille})` | maillage lisse (`mailler` de `source3d/sdf.js`) |
| 12 | Strand based hair | `cheveux(amb, semer(geo, 15000, {filtre}), {longueur, chute, meches, peigne})` | vrais brins ; 5 000 à 20 000 |
| 13 | Cloth fuzz shading | `velours({couleur, lueur})` | texture `velours-ras` |
| 14 | Cable knit | `tricot()` | texture `tricot-torsade` |
| 15 | Subsurface scattering | `diffusion({couleur, force, lumiere})`, `sucre()` | bonbon, cire, peau, neige ; texture `sucre-orge` |
| 16 | Clear coat | `vernis({gel, rugosite})` | `gel` : la glace remplit les creux ; texture `paves-ronds` |
| 17 | Alpha mask | `sapinDecoupe(amb, jeu, {hauteur, rayon, neige})` | texture `rameau-aiguilles` |
| 18 | Snow accumulation shader | `neigeDessus({quantite, epaisseur})` | `uniforms.uNeige` s'anime : la neige monte |
| 19 | Environment mapping | `reflets(ctx, scene, [x,y,z])` puis `miroir(envMap)` | appeler quand la scène est finie |
| 20 | Holographic foil | `holographique({pas, saturation})` | texture `papier-holo` |
| 21 | Diffusion limited aggregation | `vitreGivree(amb, {l, h, graine})` | `userData.uGivre` 0→1 : le givre pousse |
| 22 | Refraction | `refraction({indice})`, `stalactites(amb, a, b, {nombre})` | double le temps de rendu du plan |
| 23 | Ridged multifractal | `montagnes(amb, {graine, hauteur, neige})` | `multifractal(x, z)` pour un terrain |
| 24 | Ray marching | `aurore(amb, {bas, haut, force})` | ciel nocturne seulement |
| 25 | MegaLights | `millelumieres(lampes, {parCase})` → `.options` (matières), `.ampoules(amb)`, `.uForce` (panne, rallumage) | version three.js : lampes sans ombres portées |

Pièges : `scene.add` de la neige avant `reflets` la fait apparaître dans la boule ; plusieurs plans dans la même scène = construire une seule fois (`commun ??= batir(ctx)`) ; toujours régler `amb.uJit` (fait par `soleilDoux().bouge`).
