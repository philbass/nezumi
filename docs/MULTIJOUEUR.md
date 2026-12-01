# Multijoueur en ligne

Chacun joue sur son téléphone. Une personne crée un **salon** et partage son code de 4 lettres (ou le lien). Les autres le rejoignent, chacun choisit sa souris, et l'hôte complète la table avec des souris IA (2 à 6 souris en tout).

## Comment ça marche

- **L'hôte fait autorité.** Le téléphone qui crée le salon fait tourner le moteur de règles (`jeu/moteur.js`) et les souris IA. Les pouvoirs et les cartes sont donc exactement ceux du jeu solo.
- **Les invités** reçoivent chaque événement de la partie avec une photo de la table, rejouent les mêmes animations, et renvoient leurs choix quand c'est à eux.
- **Minuteur** (règle de `REGLES.md`, réglable dans le salon) : 45 secondes par tour, 15 secondes pour réagir (Retour à l'envoyeur, refus de Taro). Après, l'IA joue à la place du joueur.
- **Coupure** : un joueur qui ne donne plus signe de vie pendant 15 secondes est remplacé par une souris IA, qui lui rend la main dès son retour. Un invité qui recharge sa page ou rouvre l'appli revient dans la partie en cours (bouton « Revenir dans le salon »).
- **L'hôte doit garder l'appli ouverte** : si son téléphone se met en veille, la partie attend son retour (l'écran reste allumé pendant la partie quand le téléphone le permet).
- Les messages passent par **Firebase Realtime Database** (Google), sans serveur à maintenir. Seul `jeu/reseau.js` en dépend : le reste du jeu ne connaît pas Firebase.

| Fichier | Rôle |
|---|---|
| `jeu/reseau.js` | Salon, hôte, invités, minuteur, reprise après coupure, transports (Firebase, onglets du même navigateur, test). |
| `jeu/config.js` | La configuration publique du projet Firebase. Vide = mode essai. |
| `jeu/vendor/` | Le SDK Firebase 10.14.1 (compat), embarqué pour ne dépendre d'aucun autre site. |
| `firebase/regles.json` | Les règles de sécurité de la base, à coller dans la console Firebase. |
| `jeu/tests/reseau.js` | Parties complètes hôte + 2 invités + IA sur un faux réseau (retards, coupure, retour). |

## Mettre en ligne (une seule fois)

### 1. Créer le projet Firebase « nezumi »

Un projet séparé, pour ne toucher à aucun autre jeu ni projet.

1. Va sur <https://console.firebase.google.com> avec ton compte Google habituel.
2. **Créer un projet** (ou « Ajouter un projet ») › nom : `nezumi` › Continuer.
3. Google Analytics : **désactive-le** (inutile ici) › Créer le projet.
4. Dans le menu de gauche : **Créer › Realtime Database** › **Créer une base de données**.
5. Emplacement : **Belgique (europe-west1)** › Suivant › **Démarrer en mode verrouillé** › Activer.
6. Onglet **Règles** : efface tout, colle le contenu de [`firebase/regles.json`](../firebase/regles.json), puis **Publier**.
7. Roue ⚙ en haut à gauche › **Paramètres du projet** › en bas, « Vos applications » › icône **`</>`** (Web).
8. Surnom : `nezumi-web`, ne coche pas « Firebase Hosting » › **Enregistrer l'application**.
9. Copie le bloc `const firebaseConfig = { ... }` qui s'affiche et donne-le à Claude (ou colle les valeurs dans `jeu/config.js`).

Ces valeurs ne sont **pas secrètes** : elles disent seulement à quel projet parler. Ce sont les règles de l'étape 6 qui protègent la base (on ne peut écrire que des messages de salon, de taille limitée).

Le plan gratuit (Spark) suffit largement : 100 connexions simultanées, 1 Go stocké, 10 Go téléchargés par mois. Une partie à 4 représente quelques centaines de messages de moins de 2 Ko.

### 2. Publier le jeu

Le dépôt est public, donc GitHub Pages est gratuit : **Settings › Pages › Source : « GitHub Actions »**. Le workflow `pages.yml` publie ensuite `jeu/` à chaque fusion sur `main`, à l'adresse <https://philbass.github.io/nezumi/>.

## Essayer

- **Sans Firebase (mode essai)** : ouvre le jeu dans deux onglets du même navigateur. Dans le premier, « Jouer entre amis » › Créer un salon ; dans le second, saisis le code › Rejoindre.
- **Avec Firebase, à deux téléphones** : sur le premier, « Jouer entre amis » › Créer un salon › Partager le lien. Sur le second, ouvre le lien (ou tape le code) › Rejoindre. L'hôte ajoute éventuellement des souris IA, puis « Lancer la partie ».
- Tests automatiques : `node jeu/tests/reseau.js 20`.

## Limites connues du prototype

- Si l'hôte ferme l'appli, la partie s'arrête pour tout le monde (pas de changement d'hôte).
- Les mains de tous les joueurs voyagent dans chaque message. L'interface ne montre que la sienne, mais un joueur qui fouille dans les outils du navigateur pourrait tricher. Pour une vraie appli publique, il faudra une fonction serveur (Firebase Cloud Functions) qui fasse tourner le moteur.
- Pas de comptes joueurs : on se reconnaît au prénom saisi dans le salon.
- Les salons abandonnés restent dans la base (quelques Ko chacun). L'hôte efface le sien quand il quitte le salon.
