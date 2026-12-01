# Prototype Nezumi (solo contre l'IA)

Petite web app sans installation ni compilation : on ouvre `index.html` sur un téléphone et on joue contre 1 à 5 souris IA.
Règles : version 1 de [`docs/REGLES.md`](../docs/REGLES.md).

| Fichier | Rôle |
|---|---|
| `moteur.js` | Les règles, sans aucun affichage. Il annonce ce qui se passe (événements) et pose des questions aux joueurs (décisions). C'est la partie à reprendre telle quelle pour le multijoueur, ou à transposer dans Unity / Godot. |
| `ia.js` | Les souris IA : l'IA de `outils/simulation.py`, colorée par le style de chaque souris. Elle sert aussi au bouton 💡 Conseil. |
| `ui.js`, `style.css`, `index.html` | L'interface : accueil, choix des souris, table de jeu, « Comment jouer », aides. |
| `img/` | Images allégées tirées de `art/` par `outils/preparer_images_jeu.py`. |
| `tests/simulation.js` | Fait jouer des milliers de parties IA contre IA et vérifie qu'on retrouve les durées de la simulation Python. |

## Jouer en local

```
cd jeu && python3 -m http.server 8000
```
puis ouvrir http://localhost:8000 (ou l'adresse de l'ordinateur depuis le téléphone, sur le même Wi-Fi).

## Vérifier le moteur

```
node jeu/tests/simulation.js 2000
```
Durées attendues : environ 8,6 / 8,1 / 7,6 / 6,9 manches à 2 / 3 / 4 / 6 joueurs.

## En ligne

Le workflow `.github/workflows/pages.yml` publie ce dossier sur GitHub Pages à chaque push sur `main`, une fois Pages activé (Settings › Pages › Source : GitHub Actions).
