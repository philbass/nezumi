# Prototype Nezumi (solo contre l'IA ou entre amis)

Petite web app sans installation ni compilation : on ouvre `index.html` sur un téléphone et on joue contre 1 à 5 souris IA, ou entre amis, chacun sur son téléphone (voir [`docs/MULTIJOUEUR.md`](../docs/MULTIJOUEUR.md)).
Règles : version 1 de [`docs/REGLES.md`](../docs/REGLES.md).

| Fichier | Rôle |
|---|---|
| `moteur.js` | Les règles, sans aucun affichage. Il annonce ce qui se passe (événements) et pose des questions aux joueurs (décisions). C'est la partie à reprendre telle quelle pour le multijoueur, ou à transposer dans Unity / Godot. |
| `reseau.js`, `config.js`, `vendor/` | Le multijoueur en ligne : salon à code, hôte qui fait tourner le moteur, invités, minuteur, reprise après coupure. Configuration Firebase dans `config.js`. |
| `ia.js` | Les souris IA : l'IA de `outils/simulation.py`, colorée par le style de chaque souris. Elle sert aussi au bouton 💡 Conseil. |
| `ui.js`, `style.css`, `index.html` | L'interface : accueil, choix des souris, table de jeu, « Comment jouer », aides. |
| `sons.js` | Les effets sonores, fabriqués à la volée avec Web Audio (koto, bloc de bois, taiko, clochettes, cris de souris propres à chaque héros) : aucun fichier son. `ui.js` les déclenche au rythme des animations (`sonEvenement`, `voler`, `reagir`). Bouton 🔊 sur la table et case « Sons » dans le menu. |
| `img/` | Images allégées tirées de `art/` par `outils/preparer_images_jeu.py`. |
| `img/poses/` | Les 5 poses de chaque souris (réfléchit, contente, aïe, victoire, défaite), tirées de `art/<héros>_<pose>.webp` par `outils/preparer_images_jeu.py poses`. En jeu, chaque souris prend la pose qui va avec ce qui lui arrive, avec un petit mouvement et une bulle (`reactionsEvenement` dans `ui.js`). |
| `img/partage.jpg` | Image d'aperçu quand on partage le lien (1200×630), faite par `node outils/partage/generer.js` à partir de `outils/partage/apercu.html`. Les balises `og:` et `twitter:` sont dans `index.html`. |
| `tests/simulation.js` | Fait jouer des milliers de parties IA contre IA et vérifie qu'on retrouve les durées de la simulation Python. |
| `tests/reseau.js` | Fait jouer des parties multijoueur complètes (hôte, 2 invités, IA) sur un faux réseau avec coupures. |

## Jouer en local

```
cd jeu && python3 -m http.server 8000
```
puis ouvrir http://localhost:8000 (ou l'adresse de l'ordinateur depuis le téléphone, sur le même Wi-Fi).

## Vérifier le moteur

```
node jeu/tests/simulation.js 2000
node jeu/tests/reseau.js 20
```
Durées attendues (règles v1.1 : 7 dés, Dernier dé, sans Grignoter) : environ 7,7 / 6,9 / 6,2 / 5,8 manches à 2 / 3 / 4 / 6 joueurs.

## En ligne

Le workflow `.github/workflows/pages.yml` publie ce dossier sur GitHub Pages à chaque push sur `main`, une fois Pages activé (Settings › Pages › Source : GitHub Actions).

## Écarts avec les règles v1 (validés par Eric le 1er décembre 2026 : règles v1.1)

Pour que la fin de partie ne tourne plus en rond (essai du 1er décembre) :
- **Dernier dé** (×3, gratuit, illustration Omamori) : s'il ne te reste qu'un dé, jette-le dans le panier, tu gagnes. Le Retour à l'envoyeur ne peut rien contre lui.
- **7 dés** au départ au lieu de 5, pour garder une partie d'une durée proche.
- **Plus de Grignoter** (idée d'Eric : le Double croque fait déjà mieux pour 3 fromages). Une règle de moins à apprendre ; les parties durent environ une demi-manche de plus.

En simulation à 4 joueurs, une fois qu'une souris est tombée à 1 dé, il fallait encore 5,2 manches en moyenne pour finir (66 % des fins duraient 4 manches ou plus) ; avec ces deux changements, 1,7 manche (19 %).

Pouvoirs rééquilibrés pour la v1.1 (même jour, voir `docs/REGLES.md` § 7) : le Dernier dé ne peut pas être volé, Yuzu pioche à 5 fromages, Bō ne relance que sans dé offert, Taro refuse 3 fois et renvoie le dé à l'expéditeur, Gōda regarde une seule carte, Momo prend la carte de la défausse sans en rendre.
