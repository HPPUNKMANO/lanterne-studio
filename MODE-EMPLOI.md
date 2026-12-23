# Lanterne : mode d'emploi

Lanterne a deux modes, à choisir à l'accueil : **3D** (la vidéo est fabriquée ici) et **2D animé** (les textes sont écrits ici, les images et la vidéo sont faites dans tes outils). Tu publies toi-même.

## Le plus simple : l'interface

Double-clique sur l'icône **Lanterne** du Bureau. L'application s'ouvre dans sa propre fenêtre.

### 2D animé

1. Écris ton idée en une phrase (un but + un obstacle), choisis la durée et le format, « Écrire mon film ».
2. Copie chaque prompt d'image dans ton outil d'images, puis importe le résultat (PNG, JPEG ou WebP, 25 Mo au plus).
3. Copie le prompt vidéo dans ton outil vidéo, en joignant les images dans l'ordre indiqué.
4. Importe la vidéo ou les clips (MP4 ou WebM, 500 Mo au plus) : ils se lisent à la suite.

L'écriture suit le skill « animated-short-film » et utilise ton abonnement Claude. Tes films sont dans `modes/2d/films/`.

### 3D

1. **Écris ton idée**, choisis le format et la durée, puis « Préparer ma vidéo ». Sans idée : « Surprends-moi ».
2. **Lis la fiche.** « C'est bon, fabrique-la », ou écris ce que tu veux changer.
3. **Attends.** Claude fabrique la vidéo ; les images apparaissent au fur et à mesure. Tu peux fermer la fenêtre, pas éteindre l'ordinateur.
4. **Regarde l'aperçu**, avec le son. Écris ce que tu veux changer, ou clique sur « Faire la version finale ».
5. **Publie** : ouvre le dossier, copie le titre, la description et les hashtags.

En cas d'arrêt, d'erreur ou de crédits épuisés, le bouton « Reprendre » continue le travail. La fiche, la fabrication et les changements utilisent ton abonnement Claude ; l'aperçu et la version finale, non. « Outils et détails », en bas d'une vidéo, contient les réglages avancés.

Si l'icône ne marche pas, double-clique sur `lancer.bat` dans ce dossier.

L'interface marche seulement sur cet ordinateur et ne publie rien. Pour supprimer une vidéo, supprime son dossier dans `videos/`.

## Avec des commandes

Ouvre un terminal dans ce dossier (`<dossier lanterne>`), puis :

| Je veux | Commande |
|---|---|
| Ouvrir l'interface | `node lanterne.mjs interface` |
| Créer une vidéo verticale | `node lanterne.mjs nouveau ma-video` |
| Créer une vidéo horizontale | `node lanterne.mjs nouveau ma-video --paysage` |
| Voir quelques images | `node lanterne.mjs apercu ma-video --temps 1,4,7` |
| Faire un essai rapide | `node lanterne.mjs exporter ma-video --echelle 0.334 --sous-images 3` |
| Faire la vraie vidéo | `node lanterne.mjs exporter ma-video` |
| Créer une vidéo déjà montée | `node lanterne.mjs nouveau ma-video --style 3d --duree 20` |
| Contrôler ma vidéo (durée, images, son) | `node lanterne.mjs controle ma-video` |
| Contrôler l'outil | `node lanterne.mjs verifier` |

## Où sont mes fichiers

- La vidéo : `videos/ma-video/sortie/ma-video.mp4`
- Le titre, la description et les hashtags à copier : `videos/ma-video/sortie/ma-video.txt`
- Une planche d'images pour vérifier d'un coup d'œil : `videos/ma-video/planche.jpg`

## Changer une vidéo

Les textes, les durées et le son sont dans `videos/ma-video/video.js`. Les décors sont dans `videos/ma-video/plans/` : demande le changement dans l'application, sous la vidéo.

## La bibliothèque de textures

Ouvre `assets/catalogue.html` dans ton navigateur. Après chaque vraie vidéo, les nouvelles textures y sont ajoutées toutes seules. Une texture déjà rangée n'est jamais remplacée. Un essai rapide n'ajoute rien.

## Avant de publier

Regarde la vidéo en entier, avec le son. Pendant l'export, laisse le PC branché et éveillé.
