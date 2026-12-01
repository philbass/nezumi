# Règles de Nezumi

Version 1.1, validée par Eric le 1er décembre 2026, équilibrée par simulation : voir [§ 8](#8-équilibrage).
Les chiffres se règlent dans `outils/simulation.py` et dans le prototype (`jeu/moteur.js`) ; ce document et les deux moteurs doivent toujours dire la même chose.

Changements depuis la version 1, après les premières parties sur le prototype : la carte **Omamori** pour finir les parties, **7 dés** au départ au lieu de 5, **plus de Grignoter**, et les six pouvoirs rééquilibrés pour ces nouvelles règles (§ 7).

## 1. En bref

- **2 à 6 souris** autour d'une table basse. En solo, tu affrontes 1 à 5 souris pilotées par l'IA ; en multijoueur, chacun joue sur son téléphone.
- Chaque souris commence avec **7 dés** et **2 cartes**.
- À ton tour, tu lances tous tes dés : les **fromages** paient des cartes, les **cartes** font piocher, les **dés offerts** partent chez un adversaire.
- **La première souris qui n'a plus aucun dé gagne.** C'est comme vider sa main au Uno, mais avec des dés : on les donne aux autres ou on les jette dans le panier.
- Une partie dure **7 à 9 manches** (une manche = chaque souris joue une fois), soit une dizaine de minutes à 4.

## 2. Le matériel

### Le dé (6 faces)

| Face | Nombre | Effet |
|---|---|---|
| 🧀 Fromage | 3 | 1 fromage à dépenser ce tour-ci |
| 🃏 Carte | 1 | Pioche 1 carte |
| 🎁 Dé offert | 2 | Donne ce dé à un adversaire |

> Validé par Eric le 1er décembre 2026 : la charte prévoyait 5 faces (fromage ×3, carte ×1, dé offert ×1) ; la sixième est un **deuxième dé offert**. La simulation montre que c'est la version la plus vive : à 4 joueurs, 7,7 manches en moyenne, contre 10,7 avec une deuxième face carte et 10,1 avec un quatrième fromage.

### Le panier

Un panier posé au milieu de la table, plein de dés qui ne sont à personne. Jeter un dé dans le panier (Onigiri, Bentō, Omamori) le sort du jeu : c'est la meilleure façon de s'en débarrasser. Le Pétard et L'ombre du chat obligent un adversaire à en reprendre. Le panier ne se vide jamais.

### La pioche : 38 cartes, 11 sortes

| Carte | Coût | Ex. | Effet |
|---|---|---|---|
| **Onigiri** | 2 🧀 | 8 | Remets 1 de tes dés dans le panier. |
| **Bentō** | 3 🧀 | 4 | Remets 2 de tes dés dans le panier. |
| **Baluchon** | 2 🧀 | 4 | Donne 1 de tes dés à l'adversaire de ton choix. |
| **Pétard** | 2 🧀 | 3 | Un adversaire prend 1 dé dans le panier. |
| **L'ombre du chat** | 5 🧀 | 1 | Chaque adversaire prend 1 dé dans le panier. |
| **Sieste** | 4 🧀 | 2 | Un adversaire passe son prochain tour. |
| **Lanterne** | 1 🧀 | 3 | Vole 1 carte au hasard dans la main d'un adversaire. |
| **Thé vert** | 1 🧀 | 3 | Pioche 2 cartes. |
| **Éventail** | 1 🧀 | 3 | Relance jusqu'à 3 de tes fromages pas encore dépensés et applique les nouvelles faces. |
| **Omamori** | 0 | 3 | S'il ne te reste qu'**un seul dé**, jette-le dans le panier : tu gagnes. L'Ombrelle ne peut rien contre elle, et personne ne peut te la voler. |
| **Ombrelle** | 0 | 4 | **Réaction**, jouée hors de ton tour : quand un adversaire te donne un dé (dé offert ou Baluchon), renvoie-le-lui. |

Trois familles : se **délester** (Onigiri, Bentō, Baluchon, Omamori), **gêner** le meneur (Pétard, Ombre du chat, Sieste, Lanterne), **s'organiser** (Thé vert, Éventail, Ombrelle).

## 3. Mise en place

1. Chaque joueur choisit une souris (deux joueurs ne peuvent pas prendre la même).
2. Chacun reçoit 7 dés et 2 cartes.
3. Le premier joueur est tiré au sort ; on joue ensuite dans le sens des aiguilles d'une montre.

## 4. Déroulé d'un tour

1. **Lancer.** Lance tous tes dés.
2. **Dés offerts.** Pour chaque 🎁, donne ce dé à l'adversaire de ton choix (un même adversaire peut en recevoir plusieurs). Il peut le renvoyer avec une Ombrelle.
3. **Piocher.** Pour chaque 🃏, pioche 1 carte.
4. **Dépenser les fromages.** Additionne tes 🧀 : c'est ton budget du tour. Joue des cartes de ta main en payant leur coût, dans l'ordre que tu veux. Les fromages non dépensés sont perdus.
5. **Fin du tour.** Si tu as plus de 6 cartes, défausse jusqu'à 6.

Les dés restent chez toi d'un tour à l'autre : seul leur nombre compte.

## 5. Fin de la partie

- **Tu gagnes dès que tu n'as plus aucun dé**, à n'importe quel moment.
- Si ton dernier dé t'est renvoyé par une Ombrelle, tu ne gagnes pas : la partie continue.
- Si la pioche est vide, on mélange la défausse pour en refaire une.

## 6. Précisions

- **Ombrelle** : un dé renvoyé peut être renvoyé à son tour par une autre Ombrelle. Elle ne protège pas des dés pris dans le panier (Pétard, Ombre du chat).
- **Sieste** : la souris endormie ne lance pas ses dés et ne fait rien à son tour, mais peut toujours jouer une Ombrelle.
- **Bentō** avec un seul dé : tu remets ton dernier dé et tu gagnes.
- **Omamori** : elle se joue pendant ton tour, comme les autres cartes, et ne coûte rien. Avec 2 dés ou plus, tu ne peux pas la jouer : garde-la. Kiko et la Lanterne ne peuvent pas la voler.
- **Éventail** : les dés relancés appliquent leur nouvelle face (un 🎁 est donné, un 🃏 fait piocher, un 🧀 s'ajoute au budget).

## 7. Les six souris

Chaque souris a un pouvoir. En solo, chaque adversaire IA joue aussi avec un style qui lui est propre.

| Souris | Pouvoir | Style de l'IA | Niveau |
|---|---|---|---|
| **Kiko**, la ninja | **Une fois par partie**, pendant ton tour, regarde la main d'un adversaire et prends-y la carte de ton choix (sauf un Omamori). | Rusée : garde ses attaques pour le meneur, vole les Ombrelles. | ★★★ |
| **Taro**, le sumo | **Trois fois par partie**, refuse un dé. Si une souris te le donne, il repart chez elle ; si tu devais le prendre dans le panier, il y reste. | Prudente : garde ses Ombrelles, encaisse, avance lentement. | ★★ |
| **Yuzu**, la cheffe sushi | Quand ton lancer donne **au moins 5 🧀**, pioche 1 carte de plus. | Collectionneuse : joue Thé vert et Lanterne, garde une main pleine. | ★★ |
| **Bō**, le vagabond | Si ton lancer ne donne **aucun 🎁**, relance un de tes dés. | Joueuse : relance pour chercher le 🎁, prend des risques. | ★★★ |
| **Sensei Gōda**, le vieux sage | **Une fois par tour**, quand tu pioches grâce à un 🃏, regarde la carte du dessus : garde-la, ou glisse-la sous la pioche et prends la suivante. | La plus forte : compte les cartes jouées, joue au meilleur moment. | ★★★★ |
| **Momo**, la marchande de thé | **Une fois par tour**, paie 1 🧀 pour prendre la carte du dessus de la défausse. | Débutante : joue ses cartes dans l'ordre, cible au hasard. Idéale pour apprendre. | ★ |

Pourquoi ces pouvoirs (version 1.1). Avec 7 dés et l'Omamori, les pouvoirs de la version 1 ne tenaient plus : à 4 joueurs, Kiko et Yuzu gagnaient 25 à 30 % de parties de trop, Taro et Momo 15 à 30 % de moins que leur part. Les deux moteurs (Python et prototype) donnaient le même verdict.

- **Omamori impossible à voler** (règle générale) : Kiko et la Lanterne prenaient l'Omamori du meneur juste avant qu'il gagne. Kiko garde son vol au choix.
- **Yuzu** : 5 fromages au lieu de 3, car avec 7 dés elle atteignait 3 fromages presque à chaque tour.
- **Bō** : il ne relance que si son lancer n'a donné aucun dé offert. Sinon, plus de dés voulait dire plus de relances utiles.
- **Taro** : 3 refus au lieu de 2, et un dé refusé repart chez celui qui l'a donné, comme une Ombrelle.
- **Gōda** : il regarde une seule carte au lieu de deux. Avec plus de faces carte, son tri devenait trop fort en partie à plusieurs.
- **Momo** : elle prend la carte de la défausse au lieu de l'échanger. Avec 7 dés et sans Grignoter, l'échange ne suffisait plus.

## 8. Équilibrage

Le script `outils/simulation.py` fait jouer des milliers de parties entre souris pilotées par une même IA simple (elle cible toujours le meneur, garde ses Ombrelles, se déleste en priorité). Il mesure la durée des parties, l'avantage du premier joueur et la force de chaque pouvoir.

```
python3 outils/simulation.py               # rapport complet (≈ 10 s)
python3 outils/simulation.py --parties 20000
python3 outils/simulation.py --sans-pouvoirs
```

Résultats de la version 1.1 (10 000 parties par ligne) :

| Joueurs | Durée moyenne | 9 parties sur 10 en | Premier joueur | Souris la plus forte | La plus faible |
|---|---|---|---|---|---|
| 2 | 8,5 manches | 13 manches | 50 % | Momo 55 % (+10 %) | Gōda 47 % (−6 %) |
| 3 | 7,7 manches | 11 manches | 34 % | Taro 34 % (+3 %) | Momo 32 % (−5 %) |
| 4 | 7,3 manches | 11 manches | 26 % | Yuzu 26 % (+6 %) | Taro 24 % (−4 %) |
| 6 | 6,7 manches | 10 manches | 17 % | Yuzu 18 % (+8 %) | Momo 15 % (−8 %) |

En duel contre une souris sans pouvoir, chaque pouvoir gagne entre 51 % (Gōda) et 56 % (Momo) des parties : tous aident, aucun n'écrase.

Le moteur du prototype (`node jeu/tests/simulation.js`, IA à styles) donne des chiffres proches : 8,4 / 7,9 / 7,4 / 6,8 manches, et chaque souris entre 15 % et 19 % à 6 joueurs, 23 % et 27 % à 4.

Version 1, pour mémoire : 5 dés, Grignoter, pas d'Omamori ; 8,6 / 8,1 / 7,6 / 6,9 manches. Les fins de partie traînaient : une fois une souris à 1 dé, il fallait encore 5,2 manches en moyenne à 4 joueurs, contre 1,7 avec l'Omamori.

Ce que la simulation a appris :

- La **sixième face** est le réglage qui pèse le plus sur la durée (voir § 2).
- **Grignoter** a été retiré (idée d'Eric) : le Bentō fait mieux pour 3 fromages, et c'est une règle de moins à apprendre.
- **L'Omamori** règle les fins de partie qui tournaient en rond : le meneur à 1 dé recevait sans cesse des dés offerts.
- Les cartes qui **ajoutent des dés** (Pétard, Ombre du chat) rallongent nettement les parties : 7 exemplaires au départ, 4 aujourd'hui.
- **L'Ombrelle** est la carte la plus précieuse pour l'IA : elle bloque une victoire. Avec l'Omamori, c'est la carte qu'une IA doit garder le plus précieusement.
- Pas d'avantage au premier joueur.

Limites : l'IA du script est simple et toujours la même ; de vrais joueurs (et les IA à styles) joueront autrement. C'est un garde-fou pour repérer un pouvoir cassé ou une partie trop longue, pas une preuve. À refaire après les premières parties de test.

## 9. Pour l'application

- **Ombrelle en ligne** : quand tu reçois un dé et que tu as une Ombrelle, une bulle te propose de la jouer pendant 5 secondes, avec une option « toujours renvoyer ».
- **Minuteur** en multijoueur : 45 secondes par tour, après quoi l'app dépense les fromages à ta place (cartes de délestage d'abord).
- **Salon** : 2 à 6 joueurs, les places libres peuvent être prises par des souris IA.
- Aucune information cachée n'est partagée : seuls le nombre de dés et le nombre de cartes de chacun sont visibles.

## 10. Décisions

Validé par Eric le 1er décembre 2026 :

1. La sixième face du dé est un deuxième 🎁 dé offert.
2. La réserve s'appelle **le panier**.
3. Les noms des cartes sont gardés tels quels : Onigiri, Bentō, Baluchon, Pétard, L'ombre du chat, Sieste, Lanterne, Thé vert, Éventail, Ombrelle.
4. L'ombre du chat est gardée : les héros ne sont jamais des chats, mais un chat-menace en ombre chinoise fait partie du jeu.
5. Règles v1.1 : Omamori, 7 dés, plus de Grignoter, et rééquilibrage des pouvoirs (Eric a laissé le choix des pouvoirs à la simulation).
