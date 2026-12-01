# Charte graphique Nezumi

Version 1, validée par Eric le 1er décembre 2026.

## 1. Esprit

Un Japon de fantaisie vu **à hauteur de souris** : lanternes, bambous, cerisiers, grenier à riz, jardin de temple. Chaleureux, malicieux, généreux en détails.
Le ton est familial et taquin : on se refile ses dés, on se vole des cartes, on rit.

## 2. Logo

![Logo C1](../art/logo_c1.webp)

- Fichier de référence : `art/logo_c1.webp` (variante C1 « oreilles derrière le soleil »).
- Composition : soleil rouge plein, deux oreilles de souris grises (intérieur rose) qui dépassent en haut, kana `ねずみ` en blanc sur le soleil, mot `NEZUMI` en lettres blanches épaisses, extrusion indigo et liseré doré.
- Toujours sur fond clair ou sur une image assez sombre pour que le blanc ressorte. Pas de déformation, pas de contour ajouté, pas de rotation.
- À faire : version vectorielle propre (SVG) et déclinaisons monochromes, redessinées à partir de l'image.
- Icône d'application : piste C6 (Kiko devant le soleil sur fond indigo, `art/logo_c6.webp`) à reprendre dans la même lignée que C1.
- Interdit : soleil à rayons (rappel du drapeau impérial japonais).

## 3. Couleurs

| Rôle | Nom | Hex |
|---|---|---|
| Couleur signature (soleil, accents forts) | Rouge soleil | `#D02F29` |
| Texte du logo, fonds d'interface sombres | Indigo nuit | `#2B2F66` |
| Lettres du logo, cartes | Blanc | `#FFFFFF` |
| Boutons principaux, lanternes | Orange lanterne | `#F08A1C` (dégradé `#FFC36B` → `#F08A1C`) |
| Liserés, récompenses | Or | `#E8B04B` |
| Yeux des héros, états « prêt » | Turquoise | `#1FA9A9` |
| Cartes de jeu, fonds clairs | Crème papier | `#FFF4E2` |
| Bois, tables, cadres | Bois laqué | `#8A5A36` |

Texte sur fond : viser un contraste d'au moins 4,5:1 (texte crème ou blanc sur indigo, texte brun foncé `#3A1A00` sur orange).

## 4. Typographie

- Titres et chiffres de jeu : **Dela Gothic One** (Google Fonts), lettres épaisses qui rappellent le logo.
- Textes, boutons, règles : **M PLUS Rounded 1c** (Google Fonts), graisses 500 à 800. Arrondie, lisible, avec les kanas japonais.
- Le mot « Nezumi » dans l'interface s'affiche toujours avec l'image du logo, jamais retapé dans une police.

## 5. Personnages

![Kiko](../art/kiko_ninja.webp)

Règles communes à toutes les souris :

- Proportions chibi : grosse tête, petit corps rond et dodu, pattes courtes.
- Grandes oreilles rondes, intérieur rose ; **grands yeux turquoise brillants** ; petit nez rose ; deux petites dents ; longue queue fine et rose.
- Fourrure douce et détaillée, costumes riches (tissus superposés, cordes, bois, cuir), accessoires qui racontent le personnage.
- Rendu 3D façon film d'animation, lumière chaude avec liseré de contre-jour.
- Chaque héros a une couleur de pelage distincte pour être reconnu en petit : noir (Kiko), brun (Taro), blanc (Yuzu), gris (Bō), sable (Gōda), roux (Momo).
- Pour l'écran de présentation : debout, plein pied, sur une petite plateforme de pierre moussue, dans son décor.

Images de référence : `art/kiko_ninja.webp`, `taro_sumo.webp`, `yuzu_cheffe.webp`, `bo_vagabond.webp`, `goda_sage.webp`, `momo_the.webp`.

À produire ensuite, pour chaque souris et dans le même cadre : poses victoire, défaite, réflexion, attente ; versions détourées (fond transparent) pour l'animation en jeu ; portrait carré pour les avatars.

## 6. Décors

| Écran | Décor | Fichier |
|---|---|---|
| Accueil | Grenier à riz aux lanternes | `art/fond_grenier.webp` |
| Salon multijoueur | Jardin japonais de nuit, lucioles | `art/fond_jardin.webp` |
| Table de jeu | Table basse vue de dessus, centre dégagé | `art/fond_table.webp` |

Règles : rendu 3D peint, premier plan / plan moyen / arrière-plan pour la profondeur, lumière d'ambiance, aucun texte ni personnage dans le fond. Format vertical 9:16.

## 7. Interface

- **Boutons principaux** : pilule orange en dégradé (`#FFC36B` → `#F08A1C`), texte brun foncé, reflet clair en haut, ombre portée douce.
- **Boutons secondaires** : blanc vers gris très clair, même forme.
- **Panneaux** sur les décors : indigo translucide (`#2B2F66` à 60–80 %), coins arrondis de 12 à 16 px.
- **Cartes de jeu** : papier crème, coût en chiffre rouge (Dela Gothic One) en haut, légèrement inclinées en éventail dans la main.
- **Dés** : blanc porcelaine aux arêtes arrondies, symboles en relief : fromage jaune, carte orange, flèche bleue « dé offert ».
- **Avatars** : portrait rond cerclé de blanc ; pastille turquoise « Prêt », pastille orange « IA ».

## 8. Ce qu'on évite

- Le vectoriel plat à gros contour noir (essayé puis écarté).
- Les chats comme héros, et tout emprunt direct à Wa Chat Bi.
- Le soleil à rayons.
- Le texte incrusté dans les images de fond (les textes sont posés par l'interface).
