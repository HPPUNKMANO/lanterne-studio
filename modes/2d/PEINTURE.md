# 2D peint (style « anime » demandé par l'utilisateur) : aucune 3D

Exemple complet à copier : `videos/essai-peinture/` (`video.js` + `plans/film.js`). Outils : `modes/2d/peinture.js`.

## Méthode (d'après .claude/skills/animated-short-film)
1. Une phrase : **but, obstacle, réaction, récompense**. 4 à 6 plans pour 10 à 30 s ; bouger dès l'image 0.
2. Un héros original décrit une fois (silhouette, couleurs, un accessoire), identique d'un plan à l'autre.
3. Peinture en mouvement : aplats épais, plans d'ombre francs, coups de brosse visibles, bords irréguliers, fonds lâches. Jamais de rendu 3D lisse ni de contour net de dessin vectoriel.

## Outils
- `planPeint(ctx, (x, t) => …)` : le plan entier ; `x` est un Canvas 2D en pixels de la vidéo finale.
- `forme`, `membre` (corps), `coup`, `brosser` (matière), `nuage`, `toile` (décor peint une seule fois, puis posé avec `drawImage`).
- Tout hasard passe par `hasard(graine)` ; jamais Math.random.

## Vérifier
`apercu` au milieu de chaque plan, **regarder les images**, puis `exporter` et `controle`.

Le skill d'origine n'écrit que des textes pour un générateur d'images ou de vidéo (payant). Ne l'utiliser ainsi que si l'utilisateur le demande.
