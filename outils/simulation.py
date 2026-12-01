#!/usr/bin/env python3
"""Simulation d'équilibrage des règles de Nezumi.

Fait jouer des milliers de parties entre souris pilotées par une IA simple
(la même pour toutes) et mesure :
- le taux de victoire de chaque héros (un pouvoir trop fort ou trop faible saute aux yeux),
- l'avantage du premier joueur,
- la durée des parties (en manches, une manche = chaque joueur joue une fois).

Usage :
    python3 outils/simulation.py                 # rapport complet
    python3 outils/simulation.py --parties 20000 # plus précis
    python3 outils/simulation.py --sans-pouvoirs # référence : tout le monde sans pouvoir

Aucune dépendance : Python 3.8+ suffit. Les règles simulées sont celles de docs/REGLES.md ;
les chiffres (dés de départ, cartes, coûts) se règlent dans PARAMS et CARTES ci-dessous.
"""
import argparse
import random
from collections import Counter

# --------------------------------------------------------------------------- réglages
PARAMS = {
    "des_depart": 7,        # dés par joueur au début (v1 : 5)
    "main_depart": 2,       # cartes en main au début
    "main_max": 6,          # on défausse au-delà, en fin de tour
    "manches_max": 60,      # garde-fou : au-delà, partie nulle
    "grignoter": 0,         # Grignoter : ce nombre de fromages remet 1 dé dans le panier (0 = supprimé en v1.1 ; v1 : 3)
    "grignoter_max": 1,     # au plus ce nombre de fois par tour
}

# Faces du dé (6 faces) : 3 fromages, 1 carte, 2 dés offerts
FACES = ["fromage", "fromage", "fromage", "carte", "offert", "offert"]

# nom : (coût en fromages, exemplaires dans la pioche)
CARTES = {
    "onigiri":    (2, 8),   # remets 1 de tes dés dans le panier
    "bento":      (3, 4),   # remets 2 de tes dés dans le panier
    "baluchon":   (2, 4),   # donne 1 de tes dés à un adversaire
    "petard":     (2, 3),   # un adversaire prend 1 dé du panier
    "chat":       (5, 1),   # Alerte au chat : chaque adversaire prend 1 dé du panier
    "sieste":     (4, 2),   # un adversaire passe son prochain tour
    "lanterne":   (1, 3),   # vole 1 carte au hasard à un adversaire
    "the":        (1, 3),   # pioche 2 cartes
    "eventail":   (1, 3),   # relance jusqu'à 3 de tes fromages non dépensés
    "omamori":    (0, 3),   # s'il ne te reste qu'un dé, jette-le dans le panier : tu gagnes (v1.1)
    "ombrelle":   (0, 4),   # réaction : renvoie un dé qu'on te donne (gratuit, hors de ton tour)
}

# réglages des pouvoirs
POUVOIRS = {
    "taro_refus": 3,        # Taro refuse un dé reçu, ce nombre de fois par partie (v1 : 2)
    "momo_cout": 1,         # fromages payés par Momo pour échanger avec la défausse
    "kiko_au_choix": True,  # Kiko choisit la carte volée (sinon au hasard)
    "yuzu_seuil": 5,        # fromages nécessaires pour la carte bonus de Yuzu (v1 : 3)
    "taro_renvoi": True,    # le dé refusé par Taro repart chez celui qui l'a donné (v1 : au panier)
    "taro_seuil": 4,
    "bo_sans_offert": True,  # Bō ne relance que si son lancer n'a donné aucun dé offert (v1 : toujours)
    "momo_prendre": True,   # Momo prend la carte de la défausse sans en rendre une (v1 : échange)
    "goda_vues": 1,         # Gōda : 1 = regarde la carte du dessus, la garde ou la glisse sous la pioche ; 2+ = en regarde N, en garde 1 (v1 : 2)
    "omamori_protege": True,  # personne ne peut voler un Dernier dé (Kiko, Chapardage)         # cartes regardées par Gōda (il en garde 1)        # l'IA de Taro refuse quand il a au plus ce nombre de dés
}

HEROS = ["kiko", "taro", "yuzu", "bo", "goda", "momo", "aucun"]

# --------------------------------------------------------------------------- moteur


class Fin(Exception):
    """Levée dès qu'un joueur n'a plus de dés."""

    def __init__(self, gagnant):
        self.gagnant = gagnant


class Joueur:
    def __init__(self, idx, heros, p):
        self.idx = idx
        self.heros = heros
        self.des = p["des_depart"]
        self.main = []
        self.pouvoir_utilise = False   # pour les pouvoirs « une fois par partie »
        self.refus = POUVOIRS["taro_refus"] if heros == "taro" else 0
        self.passe = False             # Sieste


class Partie:
    def __init__(self, heros, p=PARAMS, cartes=CARTES, faces=FACES, rng=None):
        self.p, self.cartes, self.faces = p, cartes, faces
        self.rng = rng or random.Random()
        self.joueurs = [Joueur(i, h, p) for i, h in enumerate(heros)]
        self.pioche = [c for c, (_, n) in cartes.items() for _ in range(n)]
        self.rng.shuffle(self.pioche)
        self.defausse = []
        for j in self.joueurs:
            for _ in range(p["main_depart"]):
                self.piocher(j)

    # ---- outils
    def adversaires(self, j):
        return [a for a in self.joueurs if a is not j]

    def meneur(self, j):
        """L'adversaire le plus proche de gagner (le moins de dés)."""
        advs = self.adversaires(j)
        m = min(a.des for a in advs)
        return self.rng.choice([a for a in advs if a.des == m])

    def tirer(self):
        if not self.pioche:
            if not self.defausse:
                return None
            self.pioche, self.defausse = self.defausse, []
            self.rng.shuffle(self.pioche)
        return self.pioche.pop()

    def piocher(self, j):
        c = self.tirer()
        if c:
            j.main.append(c)

    def volables(self, j):
        if POUVOIRS["omamori_protege"]:
            return [c for c in j.main if c != "omamori"]
        return list(j.main)

    def verifier(self, j):
        if j.des <= 0:
            raise Fin(j)

    # ---- dés qui changent de main
    def donner(self, src, cible):
        """src donne un de ses dés à cible ; cible peut le renvoyer (Retour à l'envoyeur, Taro)."""
        src.des -= 1
        cible.des += 1
        if "ombrelle" in cible.main:
            cible.main.remove("ombrelle")
            self.defausse.append("ombrelle")
            self.donner(cible, src)          # le dé repart ; src peut le renvoyer à son tour
            return
        if cible.refus and cible.des <= POUVOIRS["taro_seuil"] + 1:
            cible.refus -= 1                   # Taro refuse le dé
            cible.des -= 1
            if POUVOIRS["taro_renvoi"]:        # variante : il repart chez l'expéditeur
                src.des += 1
        self.verifier(src)

    def penalite(self, cible):
        """cible prend 1 dé du panier (Pétard, Chat). Taro peut refuser."""
        if cible.refus and cible.des <= POUVOIRS["taro_seuil"]:
            cible.refus -= 1
            return
        cible.des += 1

    # ---- un tour
    def lancer(self, n):
        return Counter(self.rng.choice(self.faces) for _ in range(n))

    def tour(self, j):
        if j.passe:
            j.passe = False
            return
        r = self.lancer(j.des)
        if j.heros == "bo" and r["fromage"] >= 2 and not (POUVOIRS["bo_sans_offert"] and r["offert"]):      # Bō relance un dé par tour
            r["fromage"] -= 1
            r += self.lancer(1)
        # 1. dés offerts
        for _ in range(r["offert"]):
            self.donner(j, self.meneur(j))
        # 2. cartes
        nb_cartes = r["carte"]
        if j.heros == "goda" and nb_cartes and POUVOIRS["goda_vues"] == 1:  # variante : aperçu
            c = self.tirer()
            if c and self.valeur(j, c) < 5:
                self.pioche.insert(0, c)                  # sous la pioche
                c = self.tirer()
            if c:
                j.main.append(c)
            nb_cartes -= 1
        if j.heros == "goda" and nb_cartes and POUVOIRS["goda_vues"] >= 2:  # Gōda : regarde 2, garde 1
            nb_cartes -= 1
            vues = [c for c in (self.tirer() for _ in range(POUVOIRS["goda_vues"])) if c]
            if vues:
                vues.sort(key=lambda c: self.valeur(j, c), reverse=True)
                j.main.append(vues[0])
                self.pioche[0:0] = vues[1:]               # l'autre sous la pioche
        for _ in range(nb_cartes):
            self.piocher(j)
        fromages = r["fromage"]
        if j.heros == "yuzu" and fromages >= POUVOIRS["yuzu_seuil"]:  # Yuzu : +1 carte
            self.piocher(j)
        cout = POUVOIRS["momo_cout"]
        if j.heros == "momo" and self.defausse and j.main and fromages >= cout:  # Momo : échange
            pire = min(j.main, key=lambda c: self.valeur(j, c))
            if POUVOIRS["momo_prendre"]:
                if self.valeur(j, self.defausse[-1]) >= 2 + 2 * cout:
                    fromages -= cout
                    j.main.append(self.defausse.pop())
            elif self.valeur(j, self.defausse[-1]) > self.valeur(j, pire) + 0.5 + 2 * cout:
                fromages -= cout
                j.main.remove(pire)
                j.main.append(self.defausse.pop())
                self.defausse.append(pire)
        if j.heros == "kiko" and not j.pouvoir_utilise:  # Kiko : vole 1 carte, 1 fois
            cible = max(self.adversaires(j), key=lambda a: len(a.main))
            if len(cible.main) >= 3 or (cible.des <= 2 and cible.main):
                j.pouvoir_utilise = True
                volables = self.volables(cible)
                if not volables:
                    j.pouvoir_utilise = False
                elif POUVOIRS["kiko_au_choix"]:
                    c = max(volables, key=lambda c: self.valeur(j, c))
                else:
                    c = self.rng.choice(volables)
                if volables:
                    cible.main.remove(c)
                    j.main.append(c)
        # 3. jouer des cartes avec les fromages, puis grignoter avec le reste
        fromages = self.acheter(j, fromages)
        g = self.p["grignoter"]
        for _ in range(self.p["grignoter_max"] if g else 0):
            if fromages < g:
                break
            fromages -= g
            j.des -= 1
            self.verifier(j)
        # 4. fin de tour
        while len(j.main) > self.p["main_max"]:
            pire = min(j.main, key=lambda c: self.valeur(j, c))
            j.main.remove(pire)
            self.defausse.append(pire)

    # ---- IA : valeur d'une carte pour le joueur j, maintenant
    def valeur(self, j, c):
        m = min(a.des for a in self.adversaires(j))
        urgence = 2 if m <= 2 else 0
        return {
            "bento": 10 if j.des >= 2 else 6,
            "onigiri": 8,
            "baluchon": 7,
            "sieste": 3 + 3 * urgence,
            "chat": 3 + 2 * urgence + len(self.joueurs) - 2,
            "petard": 3 + 2 * urgence,
            "ombrelle": 9,   # on la garde en main : la carte la plus précieuse (elle bloque une victoire)
            "lanterne": 2,
            "the": 2,
            "eventail": 1.5,
            "omamori": 20 if j.des <= 1 else 12,  # à garder précieusement pour la fin
        }[c]

    def acheter(self, j, fromages):
        while True:
            jouables = [c for c in set(j.main)
                        if c != "ombrelle" and self.cartes[c][0] <= fromages
                        and (c != "omamori" or j.des <= 1)]
            if not jouables:
                return fromages
            c = max(jouables, key=lambda c: (self.valeur(j, c), -self.cartes[c][0]))
            if c == "eventail" and fromages - 1 < 1:
                jouables.remove(c)
                if not jouables:
                    return fromages
                c = max(jouables, key=lambda c: self.valeur(j, c))
            j.main.remove(c)
            self.defausse.append(c)
            fromages -= self.cartes[c][0]
            fromages = self.jouer(j, c, fromages)

    def jouer(self, j, c, fromages):
        if c in ("onigiri", "omamori"):
            j.des -= 1
            self.verifier(j)
        elif c == "bento":
            j.des -= min(2, j.des)
            self.verifier(j)
        elif c == "baluchon":
            self.donner(j, self.meneur(j))
        elif c == "petard":
            self.penalite(self.meneur(j))
        elif c == "chat":
            for a in self.adversaires(j):
                self.penalite(a)
        elif c == "sieste":
            self.meneur(j).passe = True
        elif c == "lanterne":
            advs = [a for a in self.adversaires(j) if self.volables(a)]
            if advs:
                a = max(advs, key=lambda a: len(a.main))
                x = self.rng.choice(self.volables(a))
                a.main.remove(x)
                j.main.append(x)
        elif c == "the":
            self.piocher(j)
            self.piocher(j)
        elif c == "eventail":
            k = min(3, fromages)
            fromages -= k
            r = self.lancer(k)
            fromages += r["fromage"]
            for _ in range(r["carte"]):
                self.piocher(j)
            for _ in range(r["offert"]):
                self.donner(j, self.meneur(j))
        return fromages

    def jouer_partie(self):
        """Renvoie (index du gagnant ou None, nombre de manches)."""
        try:
            for manche in range(1, self.p["manches_max"] + 1):
                for j in self.joueurs:
                    self.tour(j)
        except Fin as f:
            return f.gagnant.idx, manche
        return None, self.p["manches_max"]


# --------------------------------------------------------------------------- campagne

def campagne(nb_joueurs, parties, pouvoirs=True, graine=1, p=PARAMS, faces=FACES):
    rng = random.Random(graine * 1000 + nb_joueurs)
    vic, jouees = Counter(), Counter()
    siege = Counter()
    durees, nulles = [], 0
    for _ in range(parties):
        heros = rng.sample(HEROS[:-1], nb_joueurs) if pouvoirs else ["aucun"] * nb_joueurs
        g, manches = Partie(heros, p=p, faces=faces, rng=rng).jouer_partie()
        for h in heros:
            jouees[h] += 1
        if g is None:
            nulles += 1
            continue
        vic[heros[g]] += 1
        siege[g] += 1
        durees.append(manches)
    durees.sort()
    return {
        "taux": {h: vic[h] / jouees[h] for h in jouees},
        "siege": [siege[i] / parties for i in range(nb_joueurs)],
        "moy": sum(durees) / len(durees),
        "med": durees[len(durees) // 2],
        "p90": durees[int(len(durees) * 0.9)],
        "nulles": nulles / parties,
    }


def duels(parties, graine=7):
    """Chaque héros contre une souris sans pouvoir, sièges alternés : mesure la force brute du pouvoir."""
    rng = random.Random(graine)
    print(f"Duels contre une souris sans pouvoir ({parties} parties chacun, 50 % = pouvoir inutile)")
    res = {}
    for h in HEROS[:-1]:
        v = 0
        for k in range(parties):
            heros = [h, "aucun"] if k % 2 == 0 else ["aucun", h]
            g, _ = Partie(heros, rng=rng).jouer_partie()
            v += g is not None and heros[g] == h
        res[h] = v / parties
    print("   " + "  ".join(f"{h} {t:.0%}" for h, t in sorted(res.items(), key=lambda x: -x[1])))
    print()


def rapport(parties, pouvoirs):
    print(f"Nezumi : {parties} parties simulées par nombre de joueurs"
          f"{'' if pouvoirs else ' (sans pouvoirs)'}\n")
    for n in (2, 3, 4, 6):
        r = campagne(n, parties, pouvoirs)
        juste = 1 / n
        print(f"== {n} joueurs  (part équitable : {juste:.0%})")
        print(f"   durée : {r['moy']:.1f} manches en moyenne, médiane {r['med']},"
              f" 9 parties sur 10 en {r['p90']} ou moins ; nulles {r['nulles']:.1%}")
        print("   par siège : " + "  ".join(f"J{i+1} {t:.0%}" for i, t in enumerate(r["siege"])))
        if pouvoirs:
            print("   par héros : " + "  ".join(
                f"{h} {t:.0%} ({(t/juste-1):+.0%})" for h, t in sorted(r["taux"].items(), key=lambda x: -x[1])))
        print()


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--parties", type=int, default=5000)
    ap.add_argument("--sans-pouvoirs", action="store_true")
    a = ap.parse_args()
    if not a.sans_pouvoirs:
        duels(a.parties)
    rapport(a.parties, not a.sans_pouvoirs)
