# Nezumi

Jeu mobile de dés et de cartes, inspiré du genre de *Wa Chat Bi*. Chaque joueur lance ses dés, déclenche des cartes, et le premier qui se débarrasse de tous ses dés gagne.
On joue **en solo contre des souris pilotées par l'IA**, ou **en multijoueur, chacun sur son propre téléphone** (salon rejoint par un code).

Porteur du projet : Eric. Il répond en français et préfère le tutoiement. Il aime **voir des maquettes avant de valider** quoi que ce soit.

## Décisions prises (1er décembre 2026)

| Sujet | Décision |
|---|---|
| Nom | **Nezumi** (« souris » en japonais), écrit `NEZUMI` dans le logo, kana `ねずみ` |
| Héros | Des **souris** anthropomorphes, rondes et dodues. Pas de chats. |
| Rendu | **3D cinéma façon chibi** : grosse tête, petit corps dodu, costumes très détaillés, matières, lumière de film d'animation, décors riches en profondeur. Pas de vectoriel plat. |
| Logo | Piste « soleil levant », variante **C1** : oreilles de souris derrière un soleil rouge, nom blanc et indigo (`art/logo_c1.webp`) |
| Dés | 3 symboles : **fromage** ×3 (paie les cartes), **carte** ×1 (pioche), **dé offert** ×2 (donné à un adversaire) |
| Cartes | Nom **explicite** en gros (Croque-dé, Dé en plus, Retour à l'envoyeur…), nom **japonais** en petit sur l'illustration (Onigiri, Hanabi, Wagasa…). Liste dans `docs/REGLES.md` § 2 |

La charte graphique complète est dans [`docs/CHARTE.md`](docs/CHARTE.md).

## Règle d'originalité

On s'inspire du **genre** et de l'**ambiance** de Wa Chat Bi, jamais de ses personnages, de son nom, de son logo ni de ses visuels. Les images de référence d'Eric servent de référence de **style** uniquement.
Logo : ne pas utiliser de soleil à rayons (rappel du drapeau impérial japonais, mal perçu en Corée et en Chine).

## Casting (6 souris = 6 adversaires IA)

| Fichier | Héros | Pouvoir | Style de jeu de l'IA |
|---|---|---|---|
| `kiko_ninja` | Kiko, la ninja | Une fois par partie, prend la carte de son choix chez un adversaire (sauf un Dernier dé) | Rusée, vise le meneur |
| `taro_sumo` | Taro, le sumo | Trois fois par partie, refuse un dé (il repart chez celui qui l'a donné, ou reste au panier) | Prudente, encaisse |
| `yuzu_cheffe` | Yuzu, la cheffe sushi | Pioche +1 carte quand son lancer donne au moins 5 fromages | Collectionneuse de cartes |
| `bo_vagabond` | Bō, le vagabond | Relance un dé quand son lancer n'a donné aucun dé offert | Joueuse, prend des risques |
| `goda_sage` | Sensei Gōda, le vieux sage | Regarde la carte du dessus : la garde ou prend la suivante (une fois par tour) | La plus forte, calcule tout |
| `momo_the` | Momo, la marchande de thé | Paie 1 fromage pour prendre la carte du dessus de la défausse (une fois par tour) | Débutante, pour apprendre |

Les pouvoirs ont été précisés et équilibrés dans [`docs/REGLES.md`](docs/REGLES.md) (règles v1.1, simulées par `outils/simulation.py` et `jeu/tests/simulation.js`).

## Organisation du dépôt

- `art/` : visuels générés. `art/brut/` garde le PNG d'origine, `art/<nom>.webp` la version allégée, `art/journal.txt` l'historique des générations.
- `.github/images/generer.py` : prompts et appels à Gemini. Chaque image est une entrée du dictionnaire `IMAGES`.
- `.github/images/reference_style.png` et `reference_dodu.png` : les deux images de référence d'Eric (style uniquement).
- `.github/workflows/images.yml` : génère les images manquantes à chaque push qui touche `.github/images/`, ou à la demande (Actions › Images Nezumi › Run workflow, avec une liste de noms pour en refaire certaines).
- `docs/` : charte graphique (`CHARTE.md`), règles du jeu (`REGLES.md`) et documents de conception.
- `outils/simulation.py` : simulation d'équilibrage des règles (`python3 outils/simulation.py`). Toute modification des règles doit passer par lui.
- `jeu/` : prototype jouable (web app, solo contre l'IA). `moteur.js` contient les règles sans affichage, `ia.js` les souris IA, `ui.js` l'interface. Voir `jeu/README.md`. Le moteur et `outils/simulation.py` doivent appliquer les mêmes règles.
- `jeu/reseau.js` : multijoueur en ligne (hôte qui fait autorité, Firebase Realtime Database, projet Firebase séparé « nezumi »). Voir `docs/MULTIJOUEUR.md`. Règles de la base dans `firebase/regles.json`.
- `outils/preparer_images_jeu.py` : refait les images allégées de `jeu/img/` à partir de `art/`.

## Générer ou refaire une image

1. Ajouter ou modifier l'entrée dans `IMAGES` de `.github/images/generer.py` (prompt en anglais, format `9:16` pour les héros et décors, `1:1` pour les logos).
2. Pour refaire une image existante : lancer le workflow à la main avec son nom, ou supprimer son `.webp`.
3. Pousser. Le workflow dépose les images dans `art/` sur la même branche, en un commit `[skip ci]`.
4. Relire chaque image (planche contact) avant de l'utiliser ; relancer celles qui sont ratées.

La clé Gemini est le secret de dépôt `GEMINI_CLE`. Ne jamais l'écrire dans un fichier.

## Liens

- Planche d'idées validée : https://claude.ai/artifact/XmBVTMcZaNmX5R5iKvYwGv
- Planche récapitulative de la charte : https://claude.ai/artifact/Ggmqs6oiDyq2GY6TUktqbJ
