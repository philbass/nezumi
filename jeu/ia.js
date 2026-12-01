/*
 * Nezumi : souris pilotées par l'IA.
 *
 * Reprend l'IA de outils/simulation.py (cibler le meneur, garder les Ombrelles, se délester
 * en priorité) et la colore selon le style de chaque souris. La même IA sert à donner des
 * conseils au joueur humain (IA.conseil).
 */
(function (global) {
  "use strict";
  const { CARTES, REGLES } = global.Nezumi;

  // Réglages par souris : manière de choisir sa cible et bonus de valeur sur certaines cartes
  const STYLES = {
    kiko: { cible: "meneur", bonus: { petard: 1, sieste: 1, lanterne: 1.5 } },
    taro: { cible: "meneur", bonus: { ombrelle: 2 }, prudent: true },
    yuzu: { cible: "meneur", bonus: { the: 4, lanterne: 3 } },
    bo: { cible: "meneur", bonus: { eventail: 4, petard: 1 } },
    goda: { cible: "malin", bonus: {} },
    momo: { cible: "hasard", bonus: {}, debutante: true },
    conseil: { cible: "malin", bonus: {} },
  };

  function style(j) {
    return STYLES[j.heros] || STYLES.conseil;
  }

  function valeur(p, j, c) {
    const advs = p.adversaires(j);
    const m = Math.min(...advs.map((a) => a.des));
    const urgence = m <= 2 ? 2 : 0;
    const base = {
      bento: j.des >= 2 ? 10 : 6,
      onigiri: 8,
      omamori: 8.5,
      baluchon: 7,
      sieste: 3 + 3 * urgence,
      chat: 3 + 2 * urgence + p.joueurs.length - 2,
      petard: 3 + 2 * urgence,
      ombrelle: 9,
      lanterne: 2,
      the: 2,
      eventail: 1.5,
    }[c];
    return base + (style(j).bonus[c] || 0);
  }

  /** L'adversaire le plus proche de gagner. « malin » départage par le nombre de cartes (moins d'Ombrelles possibles). */
  function meneur(p, j, options, malin) {
    const advs = options.map((i) => p.joueurs[i]);
    const m = Math.min(...advs.map((a) => a.des));
    let pire = advs.filter((a) => a.des === m);
    if (malin) {
      const mc = Math.min(...pire.map((a) => a.main.length));
      pire = pire.filter((a) => a.main.length === mc);
    }
    return pire[p.hasardEntier(pire.length)].idx;
  }

  function choisirCible(p, j, q) {
    const s = style(j);
    if (q.raison === "lanterne" || q.raison === "kiko") {
      // la main la plus fournie (à égalité, le meneur)
      const advs = q.options.map((i) => p.joueurs[i]);
      const mx = Math.max(...advs.map((a) => a.main.length));
      return meneur(p, j, advs.filter((a) => a.main.length === mx).map((a) => a.idx), false);
    }
    if (s.cible === "hasard") return q.options[p.hasardEntier(q.options.length)];
    return meneur(p, j, q.options, s.cible === "malin");
  }

  function choisirAction(p, j, actions) {
    const s = style(j);
    // pouvoirs d'abord (Kiko, Momo), comme dans la simulation
    if (actions.some((a) => a.type === "kiko")) {
      const advs = p.adversaires(j).filter((a) => a.main.length);
      const cible = advs.reduce((x, y) => (y.main.length > x.main.length ? y : x));
      if (cible.main.length >= 3 || (cible.des <= 2 && cible.main.length)) return { type: "kiko" };
    }
    if (actions.some((a) => a.type === "momo")) {
      const pire = Math.min(...j.main.map((c) => valeur(p, j, c)));
      const dessus = p.defausse[p.defausse.length - 1];
      if (valeur(p, j, dessus) > pire + 0.5 + 2 * REGLES.momoCout) return { type: "momo" };
    }
    let cartes = actions.filter((a) => a.type === "carte");
    // Éventail : seulement s'il reste au moins 1 fromage à relancer après l'avoir payé
    cartes = cartes.filter((a) => a.carte !== "eventail" || p.fromages - 1 >= 1);
    if (cartes.length) {
      if (s.debutante) return cartes[0]; // joue ses cartes dans l'ordre
      cartes.sort((a, b) => valeur(p, j, b.carte) - valeur(p, j, a.carte) || CARTES[a.carte].cout - CARTES[b.carte].cout);
      return cartes[0];
    }
    if (actions.some((a) => a.type === "grignoter")) return { type: "grignoter" };
    return { type: "fin" };
  }

  function repondre(p, j, q) {
    switch (q.type) {
      case "lancer":
        return true;
      case "bo": {
        // relance un fromage quand il y en a assez, pour chercher un dé offert
        const nf = p.faces.filter((f) => f === "fromage").length;
        if (nf >= 2) return p.faces.indexOf("fromage");
        return null;
      }
      case "cible":
        return choisirCible(p, j, q);
      case "ombrelle":
        return true;
      case "taro":
        return style(j).prudent ? j.des <= 5 : j.des <= 4;
      case "goda": {
        let best = 0;
        q.cartes.forEach((c, i) => { if (valeur(p, j, c) > valeur(p, j, q.cartes[best])) best = i; });
        return best;
      }
      case "action":
        return choisirAction(p, j, q.actions);
      case "kiko": {
        let best = 0;
        q.cartes.forEach((c, i) => { if (valeur(p, j, c) > valeur(p, j, q.cartes[best])) best = i; });
        return best;
      }
      case "momo": {
        let pire = 0;
        j.main.forEach((c, i) => { if (valeur(p, j, c) < valeur(p, j, j.main[pire])) pire = i; });
        return pire;
      }
      case "defausse": {
        let pire = 0;
        j.main.forEach((c, i) => { if (valeur(p, j, c) < valeur(p, j, j.main[pire])) pire = i; });
        return pire;
      }
      default:
        return null;
    }
  }

  /** Cerveau d'une souris IA. delai(ms) laisse le temps de voir ce qu'elle fait. */
  function cerveau(delai) {
    return {
      async choisir(p, j, q) {
        if (delai && q.type !== "ombrelle" && q.type !== "taro") await delai(q.type === "action" ? 1 : 0.6);
        return repondre(p, j, q);
      },
    };
  }

  /** Ce que jouerait une souris raisonnable à la place du joueur humain. */
  function conseil(p, j, q) {
    const r = repondre(p, Object.assign(Object.create(Object.getPrototypeOf(j)), j, { heros: "conseil", main: j.main }), q);
    return r;
  }

  global.NezumiIA = { cerveau, conseil, valeur, STYLES };
})(typeof window !== "undefined" ? window : globalThis);
