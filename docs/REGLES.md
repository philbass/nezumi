# Règles de Nezumi

Version 1.1, validée par Eric le 1er décembre 2026, équilibrée par simulation : voir [§ 8](#8-équilibrage).
Les chiffres se règlent dans `outils/simulation.py` et dans le prototype (`jeu/moteur.js`) ; ce document et les deux moteurs doivent toujours dire la même chose.

Changements depuis la version 1, après les premières parties sur le prototype : la carte **Dernier dé** pour finir les parties, **7 dés** au départ au lieu de 5, **plus de Grignoter**, et les six pouvoirs rééquilibrés pour ces nouvelles règles (§ 7).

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

Un panier posé au milieu de la table, plein de dés qui ne sont à personne. Jeter un dé dans le panier (Croque-dé, Double croque, Dernier dé) le sort du jeu : c'est la meilleure façon de s'en débarrasser. Dé en plus et Alerte au chat obligent un adversaire à en reprendre. Le panier ne se vide jamais.

### La pioche : 38 cartes, 11 sortes

Chaque carte porte en gros un nom qui dit ce qu'elle fait, et en petit, sur l'illustration, un nom japonais.

| Carte | Illustration | Coût | Ex. | Effet |
|---|---|---|---|---|
| **Croque-dé** | 🍙 Onigiri | 2 🧀 | 8 | Remets 1 de tes dés dans le panier. |
| **Double croque** | 🍱 Bentō | 3 🧀 | 4 | Remets 2 de tes dés dans le panier. |
| **Refile-dé** | 🎒 Furoshiki | 2 🧀 | 4 | Donne 1 de tes dés à l'adversaire de ton choix. |
| **Dé en plus** | 🧨 Hanabi | 2 🧀 | 3 | Un adversaire prend 1 dé dans le panier. |
| **Alerte au chat !** | 🐈‍⬛ Neko no kage | 5 🧀 | 1 | Chaque adversaire prend 1 dé dans le panier. |
| **Sieste** | 💤 Hirune | 4 🧀 | 2 | Un adversaire passe son prochain tour. |
| **Chapardage** | 🏮 Chōchin | 1 🧀 | 3 | Vole 1 carte au hasard dans la main d'un adversaire. |
| **Double pioche** | 🍵 Matcha | 1 🧀 | 3 | Pioche 2 cartes. |
| **Relance** | 🪭 Sensu | 1 🧀 | 3 | Relance jusqu'à 3 de tes fromages pas encore dépensés et applique les nouvelles faces. |
| **Dernier dé** | 🧧 Omamori | 0 | 3 | S'il ne te reste qu'**un seul dé**, jette-le dans le panier : tu gagnes. Le Retour à l'envoyeur ne peut rien contre lui, et personne ne peut te le voler. |
| **Retour à l'envoyeur** | ☂️ Wagasa | 0 | 4 | **Réaction**, jouée hors de ton tour : quand un adversaire te donne un dé (dé offert ou Refile-dé), renvoie-le-lui. |

Trois familles : se **délester** (Croque-dé, Double croque, Refile-dé, Dernier dé), **gêner** le meneur (Dé en plus, Alerte au chat, Sieste, Chapardage), **s'organiser** (Double pioche, Relance, Retour à l'envoyeur).

## 3. Mise en place

1. Chaque joueur choisit une souris (deux joueurs ne peuvent pas prendre la même).
2. Chacun reçoit 7 dés et 2 cartes.
3. Le premier joueur est tiré au sort ; on joue ensuite dans le sens des aiguilles d'une montre.

## 4. Déroulé d'un tour

1. **Lancer.** Lance tous tes dés.
2. **Dés offerts.** Pour chaque 🎁, donne ce dé à l'adversaire de ton choix (un même adversaire peut en recevoir plusieurs). Il peut le renvoyer avec un Retour à l'envoyeur.
3. **Piocher.** Pour chaque 🃏, pioche 1 carte.
4. **Dépenser les fromages.** Additionne tes 🧀 : c'est ton budget du tour. Joue des cartes de ta main en payant leur coût, dans l'ordre que tu veux. Les fromages non dépensés sont perdus.
5. **Fin du tour.** Si tu as plus de 6 cartes, défausse jusqu'à 6.

Les dés restent chez toi d'un tour à l'autre : seul leur nombre compte.

## 5. Fin de la partie

- **Tu gagnes dès que tu n'as plus aucun dé**, à n'importe quel moment.
- Si ton dernier dé t'est renvoyé par un Retour à l'envoyeur, tu ne gagnes pas : la partie continue.
- Si la pioche est vide, on mélange la défausse pour en refaire une.

## 6. Précisions

- **Retour à l'envoyeur** : un dé renvoyé peut être renvoyé à son tour par un autre Retour à l'envoyeur. Il ne protège pas des dés pris dans le panier (Dé en plus, Alerte au chat).
- **Sieste** : la souris endormie ne lance pas ses dés et ne fait rien à son tour, mais peut toujours jouer un Retour à l'envoyeur.
- **Double croque** avec un seul dé : tu remets ton dernier dé et tu gagnes.
- **Dernier dé** : il se joue pendant ton tour, comme les autres cartes, et ne coûte rien. Avec 2 dés ou plus, tu ne peux pas le jouer : garde-le. Kiko et le Chapardage ne peuvent pas le voler.
- **Relance** : les dés relancés appliquent leur nouvelle face (un 🎁 est donné, un 🃏 fait piocher, un 🧀 s'ajoute au budget).

## 7. Les six souris

Chaque souris a un pouvoir. En solo, chaque adversaire IA joue aussi avec un style qui lui est propre.

| Souris | Pouvoir | Style de l'IA | Niveau |
|---|---|---|---|
| **Kiko**, la ninja | **Une fois par partie**, pendant ton tour, regarde la main d'un adversaire et prends-y la carte de ton choix (sauf un Dernier dé). | Rusée : garde ses attaques pour le meneur, vole les Retours à l'envoyeur. | ★★★ |
| **Taro**, le sumo | **Trois fois par partie**, refuse un dé. Si une souris te le donne, il repart chez elle ; si tu devais le prendre dans le panier, il y reste. | Prudente : garde ses Retours à l'envoyeur, encaisse, avance lentement. | ★★ |
| **Yuzu**, la cheffe sushi | Quand ton lancer donne **au moins 5 🧀**, pioche 1 carte de plus. | Collectionneuse : joue Double pioche et Chapardage, garde une main pleine. | ★★ |
| **Bō**, le vagabond | Si ton lancer ne donne **aucun 🎁**, relance un de tes dés. | Joueuse : relance pour chercher le 🎁, prend des risques. | ★★★ |
| **Sensei Gōda**, le vieux sage | **Une fois par tour**, quand tu pioches grâce à un 🃏, regarde la carte du dessus : garde-la, ou glisse-la sous la pioche et prends la suivante. | La plus forte : compte les cartes jouées, joue au meilleur moment. | ★★★★ |
| **Momo**, la marchande de thé | **Une fois par tour**, paie 1 🧀 pour prendre la carte du dessus de la défausse. | Débutante : joue ses cartes dans l'ordre, cible au hasard. Idéale pour apprendre. | ★ |

Pourquoi ces pouvoirs (version 1.1). Avec 7 dés et le Dernier dé, les pouvoirs de la version 1 ne tenaient plus : à 4 joueurs, Kiko et Yuzu gagnaient 25 à 30 % de parties de trop, Taro et Momo 15 à 30 % de moins que leur part. Les deux moteurs (Python et prototype) donnaient le même verdict.

- **Dernier dé impossible à voler** (règle générale) : Kiko et le Chapardage prenaient le Dernier dé du meneur juste avant qu'il gagne. Kiko garde son vol au choix.
- **Yuzu** : 5 fromages au lieu de 3, car avec 7 dés elle atteignait 3 fromages presque à chaque tour.
- **Bō** : il ne relance que si son lancer n'a donné aucun dé offert. Sinon, plus de dés voulait dire plus de relances utiles.
- **Taro** : 3 refus au lieu de 2, et un dé refusé repart chez celui qui l'a donné, comme un Retour à l'envoyeur.
- **Gōda** : il regarde une seule carte au lieu de deux. Avec plus de faces carte, son tri devenait trop fort en partie à plusieurs.
- **Momo** : elle prend la carte de la défausse au lieu de l'échanger. Avec 7 dés et sans Grignoter, l'échange ne suffisait plus.

## 8. Équilibrage

Le script `outils/simulation.py` fait jouer des milliers de parties entre souris pilotées par une même IA simple (elle cible toujours le meneur, garde ses Retours à l'envoyeur, se déleste en priorité). Il mesure la durée des parties, l'avantage du premier joueur et la force de chaque pouvoir.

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

Version 1, pour mémoire : 5 dés, Grignoter, pas de Dernier dé ; 8,6 / 8,1 / 7,6 / 6,9 manches. Les fins de partie traînaient : une fois une souris à 1 dé, il fallait encore 5,2 manches en moyenne à 4 joueurs, contre 1,7 avec le Dernier dé.

Ce que la simulation a appris :

- La **sixième face** est le réglage qui pèse le plus sur la durée (voir § 2).
- **Grignoter** a été retiré (idée d'Eric) : le Double croque fait mieux pour 3 fromages, et c'est une règle de moins à apprendre.
- **Le Dernier dé** règle les fins de partie qui tournaient en rond : le meneur à 1 dé recevait sans cesse des dés offerts.
- Les cartes qui **ajoutent des dés** (Dé en plus, Alerte au chat) rallongent nettement les parties : 7 exemplaires au départ, 4 aujourd'hui.
- **Le Retour à l'envoyeur** est la carte la plus précieuse pour l'IA : il bloque une victoire. Avec le Dernier dé, c'est la carte qu'une IA doit garder le plus précieusement.
- Pas d'avantage au premier joueur.

Limites : l'IA du script est simple et toujours la même ; de vrais joueurs (et les IA à styles) joueront autrement. C'est un garde-fou pour repérer un pouvoir cassé ou une partie trop longue, pas une preuve. À refaire après les premières parties de test.

## 9. Pour l'application

- **Retour à l'envoyeur en ligne** : quand tu reçois un dé et que tu as un Retour à l'envoyeur, une bulle te propose de la jouer pendant 5 secondes, avec une option « toujours renvoyer ».
- **Minuteur** en multijoueur : 45 secondes par tour, après quoi l'app dépense les fromages à ta place (cartes de délestage d'abord).
- **Salon** : 2 à 6 joueurs, les places libres peuvent être prises par des souris IA.
- Aucune information cachée n'est partagée : seuls le nombre de dés et le nombre de cartes de chacun sont visibles.

## 10. Décisions

Validé par Eric le 1er décembre 2026 :

1. La sixième face du dé est un deuxième 🎁 dé offert.
2. La réserve s'appelle **le panier**.
3. ~~Les noms des cartes sont gardés tels quels.~~ Remplacé par la décision 6.
4. La carte au chat (Alerte au chat !, illustration Neko no kage) est gardée : les héros ne sont jamais des chats, mais un chat-menace en ombre chinoise fait partie du jeu.
5. Règles v1.1 : Dernier dé, 7 dés, plus de Grignoter, et rééquilibrage des pouvoirs (Eric a laissé le choix des pouvoirs à la simulation).
6. Noms des cartes (1er décembre 2026) : chaque carte prend un nom qui dit son action, affiché en gros (Croque-dé, Double croque, Refile-dé, Dé en plus, Alerte au chat !, Sieste, Chapardage, Double pioche, Relance, Dernier dé, Retour à l'envoyeur). Le nom japonais reste en petit sur l'illustration ; les cartes qui n'en avaient pas en reçoivent un (Furoshiki, Hanabi, Neko no kage, Hirune, Chōchin, Matcha, Sensu, Wagasa).
