/*
 * Nezumi : moteur de règles (version 1.1 : v1 de docs/REGLES.md + Omamori, 7 dés, sans Grignoter).
 *
 * Aucun accès à l'écran ici : le moteur décrit ce qui se passe (événements) et pose des
 * questions aux joueurs (décisions). L'interface et l'IA se branchent dessus, ce qui permet
 * de le réutiliser tel quel pour le multijoueur, ou de le transposer dans Unity/Godot.
 *
 *   const partie = new Nezumi.Partie({ joueurs, ecouteur, graine });
 *   const gagnant = await partie.jouer();
 *
 * joueurs  : [{ heros: "kiko", cerveau }]  où  cerveau.choisir(partie, joueur, question) → Promise<réponse>
 * ecouteur : (evenement) → Promise          appelé à chaque événement (animation, journal)
 */
(function (global) {
  "use strict";

  const REGLES = {
    desDepart: 7, // règles v1.1 (validées le 1er décembre 2026) : 7 au lieu de 5
    mainDepart: 2,
    mainMax: 6,
    grignoter: 0, // fromages pour remettre 1 dé dans le panier, une fois par tour (0 = pas de Grignoter ; v1 : 3)
    omamoriMax: 1, // l'Omamori ne se joue que si tu as au plus ce nombre de dés
    faces: ["fromage", "fromage", "fromage", "carte", "offert", "offert"],
    taroRefus: 3, // v1.1 : 3 refus, le dé refusé repart chez celui qui l'a donné (v1 : 2, au panier)
    momoCout: 1, // v1.1 : Momo prend la carte du dessus de la défausse sans en rendre (v1 : échange)
    yuzuSeuil: 5, // v1.1 : 5 fromages (v1 : 3)
  };

  // nom : nom affiché en gros (dit ce que fait la carte) ; jp, kana : nom japonais, sur l'illustration
  // famille : delester | gener | organiser
  const CARTES = {
    onigiri: { nom: "Croque-dé", jp: "Onigiri", kana: "おにぎり", cout: 2, ex: 8, icone: "🍙", famille: "delester", texte: "Remets 1 de tes dés dans le panier." },
    bento: { nom: "Double croque", jp: "Bentō", kana: "べんとう", cout: 3, ex: 4, icone: "🍱", famille: "delester", texte: "Remets 2 de tes dés dans le panier." },
    baluchon: { nom: "Refile-dé", jp: "Furoshiki", kana: "ふろしき", cout: 2, ex: 4, icone: "🎒", famille: "delester", cible: true, texte: "Donne 1 de tes dés à la souris de ton choix." },
    petard: { nom: "Dé en plus", jp: "Hanabi", kana: "はなび", cout: 2, ex: 3, icone: "🧨", famille: "gener", cible: true, texte: "Une souris prend 1 dé dans le panier." },
    chat: { nom: "Alerte au chat !", jp: "Neko no kage", kana: "ねこのかげ", cout: 5, ex: 1, icone: "🐈‍⬛", famille: "gener", texte: "Chaque adversaire prend 1 dé dans le panier." },
    sieste: { nom: "Sieste", jp: "Hirune", kana: "ひるね", cout: 4, ex: 2, icone: "💤", famille: "gener", cible: true, texte: "Une souris passe son prochain tour." },
    lanterne: { nom: "Chapardage", jp: "Chōchin", kana: "ちょうちん", cout: 1, ex: 3, icone: "🏮", famille: "gener", cible: true, texte: "Vole 1 carte au hasard à une souris." },
    the: { nom: "Double pioche", jp: "Matcha", kana: "まっちゃ", cout: 1, ex: 3, icone: "🍵", famille: "organiser", texte: "Pioche 2 cartes." },
    eventail: { nom: "Relance", jp: "Sensu", kana: "せんす", cout: 1, ex: 3, icone: "🪭", famille: "organiser", texte: "Relance jusqu'à 3 de tes fromages pas encore dépensés." },
    omamori: { nom: "Dernier dé", jp: "Omamori", kana: "おまもり", cout: 0, ex: 3, icone: "🧧", famille: "delester", texte: "S'il ne te reste qu'un dé, jette-le dans le panier : tu gagnes. On ne peut pas te la voler." },
    ombrelle: { nom: "Retour à l'envoyeur", jp: "Wagasa", kana: "わがさ", cout: 0, ex: 4, icone: "☂️", famille: "organiser", reaction: true, texte: "Réaction : quand on te donne un dé, renvoie-le." },
  };

  const FAMILLES = {
    delester: "Se délester",
    gener: "Gêner",
    organiser: "S'organiser",
  };

  const HEROS = {
    kiko: { nom: "Kiko", titre: "la ninja", image: "kiko_ninja", niveau: 3,
      pouvoir: "Une fois par partie, pendant ton tour, regarde la main d'une souris et prends-y la carte de ton choix (sauf un Dernier dé).",
      style: "Rusée : garde ses attaques pour le meneur." },
    taro: { nom: "Taro", titre: "le sumo", image: "taro_sumo", niveau: 2,
      pouvoir: "Trois fois par partie, refuse un dé : s'il vient d'une souris, il repart chez elle ; s'il vient du panier, il y reste.",
      style: "Prudent : encaisse et avance lentement." },
    yuzu: { nom: "Yuzu", titre: "la cheffe sushi", image: "yuzu_cheffe", niveau: 2,
      pouvoir: "Quand ton lancer donne au moins 5 🧀, pioche 1 carte de plus.",
      style: "Collectionneuse : aime la Double pioche et le Chapardage." },
    bo: { nom: "Bō", titre: "le vagabond", image: "bo_vagabond", niveau: 3,
      pouvoir: "Si ton lancer ne donne aucun dé offert, relance un de tes dés.",
      style: "Joueur : prend des risques." },
    goda: { nom: "Sensei Gōda", titre: "le vieux sage", image: "goda_sage", niveau: 4,
      pouvoir: "Une fois par tour, quand tu pioches grâce à un 🃏, regarde la carte du dessus : garde-la, ou glisse-la sous la pioche et prends la suivante.",
      style: "La plus forte : calcule tout." },
    momo: { nom: "Momo", titre: "la marchande de thé", image: "momo_the", niveau: 1,
      pouvoir: "Une fois par tour, paie 1 🧀 pour prendre la carte du dessus de la défausse.",
      style: "Débutante : idéale pour apprendre." },
  };

  // Générateur pseudo-aléatoire reproductible (mulberry32)
  function hasard(graine) {
    let a = (graine >>> 0) || 1;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class Fin {
    constructor(gagnant) { this.gagnant = gagnant; }
  }

  class Joueur {
    constructor(idx, heros, cerveau, humain) {
      this.idx = idx;
      this.heros = heros;
      this.cerveau = cerveau;
      this.humain = !!humain;
      this.des = REGLES.desDepart;
      this.main = [];
      this.pouvoirUtilise = false; // Kiko
      this.refus = heros === "taro" ? REGLES.taroRefus : 0;
      this.passe = false; // Sieste
    }
    get nom() { return HEROS[this.heros] ? HEROS[this.heros].nom : "Souris"; }
  }

  class Partie {
    constructor({ joueurs, ecouteur, graine, premier }) {
      this.alea = hasard(graine != null ? graine : Math.floor(Math.random() * 2 ** 31));
      this.ecouteur = ecouteur || (() => Promise.resolve());
      this.joueurs = joueurs.map((j, i) => new Joueur(i, j.heros, j.cerveau, j.humain));
      this.pioche = [];
      for (const [id, c] of Object.entries(CARTES)) for (let k = 0; k < c.ex; k++) this.pioche.push(id);
      this.melanger(this.pioche);
      this.defausse = [];
      this.joues = {}; // cartes jouées ou défaussées depuis le début (pour Gōda)
      this.manche = 0;
      this.premier = premier != null ? premier : Math.floor(this.alea() * this.joueurs.length);
      this.actif = null;
      this.phase = "attente";
      this.faces = []; // faces du lancer en cours
      this.fromages = 0; // budget restant
      this.grignote = false;
      this.momoFait = false;
      this.boFait = false;
      this.gagnant = null;
      for (const j of this.joueurs) for (let k = 0; k < REGLES.mainDepart; k++) this.tirerPour(j);
    }

    // ------------------------------------------------------------------ outils
    hasardEntier(n) { return Math.floor(this.alea() * n); }
    choisirAuHasard(liste) { return liste[this.hasardEntier(liste.length)]; }
    melanger(t) {
      for (let i = t.length - 1; i > 0; i--) {
        const k = this.hasardEntier(i + 1);
        [t[i], t[k]] = [t[k], t[i]];
      }
      return t;
    }
    adversaires(j) { return this.joueurs.filter((a) => a !== j); }
    face() { return this.choisirAuHasard(REGLES.faces); }
    compter(face) { return this.faces.filter((f) => f === face).length; }

    async emettre(evt) {
      await this.ecouteur(Object.assign({ manche: this.manche }, evt));
    }

    async demander(j, question) {
      return j.cerveau.choisir(this, j, question);
    }

    tirer() {
      if (!this.pioche.length) {
        if (!this.defausse.length) return null;
        this.pioche = this.melanger(this.defausse);
        this.defausse = [];
        this.emettre({ type: "melange" });
      }
      return this.pioche.pop();
    }

    tirerPour(j) {
      const c = this.tirer();
      if (c) j.main.push(c);
      return c;
    }

    /** Cartes qu'on peut voler à j (Kiko, Lanterne) : tout sauf l'Omamori. */
    volables(j) { return j.main.filter((c) => c !== "omamori"); }

    defausser(id) {
      this.defausse.push(id);
      this.joues[id] = (this.joues[id] || 0) + 1;
    }

    verifier(j) {
      if (j.des <= 0) throw new Fin(j);
    }

    // ------------------------------------------------------------------ dés qui changent de main
    async donner(src, cible, via) {
      src.des -= 1;
      cible.des += 1;
      await this.emettre({ type: "don", src: src.idx, cible: cible.idx, via });
      if (cible.main.includes("ombrelle") && (await this.demander(cible, { type: "ombrelle", src: src.idx, via }))) {
        cible.main.splice(cible.main.indexOf("ombrelle"), 1);
        this.defausser("ombrelle");
        await this.emettre({ type: "ombrelle", qui: cible.idx, vers: src.idx });
        await this.donner(cible, src, "ombrelle"); // src peut le renvoyer à son tour
        return;
      }
      if (await this.taroRefuse(cible, "don")) {
        cible.des -= 1; // le dé repart chez celui qui l'a donné
        src.des += 1;
        await this.emettre({ type: "refus", qui: cible.idx, reste: cible.refus, vers: src.idx });
      }
      this.verifier(src);
    }

    async penalite(cible) {
      if (await this.taroRefuse(cible, "panier")) {
        await this.emettre({ type: "refus", qui: cible.idx, reste: cible.refus, panier: true });
        return;
      }
      cible.des += 1;
      await this.emettre({ type: "panier_prend", qui: cible.idx });
    }

    async taroRefuse(j, origine) {
      if (j.heros !== "taro" || j.refus <= 0) return false;
      if (!(await this.demander(j, { type: "taro", origine }))) return false;
      j.refus -= 1;
      return true;
    }

    // ------------------------------------------------------------------ partie
    async jouer() {
      try {
        await this.emettre({ type: "debut_partie", premier: this.premier });
        for (;;) {
          this.manche += 1;
          await this.emettre({ type: "manche" });
          for (let k = 0; k < this.joueurs.length; k++) {
            await this.tour(this.joueurs[(this.premier + k) % this.joueurs.length]);
          }
        }
      } catch (e) {
        if (!(e instanceof Fin)) throw e;
        this.gagnant = e.gagnant;
        this.phase = "finie";
        await this.emettre({ type: "victoire", qui: e.gagnant.idx });
        return e.gagnant;
      }
    }

    async tour(j) {
      this.actif = j;
      this.faces = [];
      this.fromages = 0;
      this.grignote = this.momoFait = this.boFait = false;
      this.phase = "debut";
      await this.emettre({ type: "debut_tour", qui: j.idx });
      if (j.passe) {
        j.passe = false;
        await this.emettre({ type: "endormi", qui: j.idx });
        this.phase = "fin";
        await this.emettre({ type: "fin_tour", qui: j.idx });
        return;
      }

      // 1. lancer
      this.phase = "lancer";
      await this.demander(j, { type: "lancer" });
      this.faces = Array.from({ length: j.des }, () => this.face());
      await this.emettre({ type: "lancer", qui: j.idx, faces: this.faces.slice() });
      if (j.heros === "bo" && !this.faces.includes("offert")) {
        this.phase = "bo";
        const i = await this.demander(j, { type: "bo" });
        if (i != null && i >= 0 && i < this.faces.length) {
          const avant = this.faces[i];
          this.faces[i] = this.face();
          this.boFait = true;
          await this.emettre({ type: "relance", qui: j.idx, index: i, avant, apres: this.faces[i] });
        }
      }

      // 2. dés offerts
      this.phase = "offerts";
      const offerts = this.compter("offert");
      for (let k = 0; k < offerts; k++) {
        this.offertsRestants = offerts - k;
        const cible = await this.choisirCible(j, "offert", this.adversaires(j));
        await this.donner(j, cible, "offert");
      }
      this.offertsRestants = 0;

      // 3. pioche
      this.phase = "pioche";
      let n = this.compter("carte");
      if (j.heros === "goda" && n > 0) {
        n -= 1;
        let c = this.tirer();
        if (c) {
          const garde = await this.demander(j, { type: "goda", cartes: [c] });
          if (!garde) {
            this.pioche.unshift(c); // sous la pioche
            c = this.tirer();
          }
          j.main.push(c);
          await this.emettre({ type: "pioche", qui: j.idx, n: 1, goda: true, garde: !!garde });
        }
      }
      let tirees = 0;
      for (let k = 0; k < n; k++) if (this.tirerPour(j)) tirees++;
      if (tirees) await this.emettre({ type: "pioche", qui: j.idx, n: tirees });
      if (j.heros === "yuzu" && this.compter("fromage") >= REGLES.yuzuSeuil && this.tirerPour(j)) {
        await this.emettre({ type: "pioche", qui: j.idx, n: 1, yuzu: true });
      }

      // 4. dépenser les fromages
      this.phase = "depense";
      this.fromages = this.compter("fromage");
      for (;;) {
        const action = await this.demander(j, { type: "action", actions: this.actions(j) });
        if (!action || action.type === "fin") break;
        await this.executer(j, action);
      }

      // 5. fin du tour
      this.phase = "fin";
      while (j.main.length > REGLES.mainMax) {
        let i = await this.demander(j, { type: "defausse", trop: j.main.length - REGLES.mainMax });
        if (!(i >= 0 && i < j.main.length)) i = 0;
        const c = j.main.splice(i, 1)[0];
        this.defausser(c);
        await this.emettre({ type: "defausse", qui: j.idx, carte: c });
      }
      await this.emettre({ type: "fin_tour", qui: j.idx });
    }

    async choisirCible(j, raison, options) {
      if (options.length === 1) return options[0];
      const idx = await this.demander(j, { type: "cible", raison, options: options.map((a) => a.idx) });
      return this.joueurs[idx] && options.includes(this.joueurs[idx]) ? this.joueurs[idx] : options[0];
    }

    // ------------------------------------------------------------------ actions de la phase « dépenser »
    /** Peut-on jouer cette carte maintenant ? → { ok, raison } */
    peutJouer(j, id) {
      const c = CARTES[id];
      if (this.actif !== j || this.phase !== "depense") return { ok: false, raison: "Pas maintenant : attends la phase « dépenser » de ton tour." };
      if (c.reaction) return { ok: false, raison: "Le Retour à l'envoyeur se joue tout seul quand une souris te donne un dé." };
      if (c.cout > this.fromages) return { ok: false, raison: `Il faut ${c.cout} 🧀, tu en as ${this.fromages}.` };
      if (id === "lanterne" && !this.adversaires(j).some((a) => this.volables(a).length)) return { ok: false, raison: "Personne n'a de carte à voler." };
      if (id === "omamori" && j.des > REGLES.omamoriMax) return { ok: false, raison: `Elle ne marche que quand il te reste ${REGLES.omamoriMax} ${REGLES.omamoriMax > 1 ? "dés" : "dé"} ou moins.` };
      if (id === "eventail" && this.fromages - c.cout < 1) return { ok: false, raison: "Il ne te resterait aucun fromage à relancer." };
      return { ok: true };
    }

    actions(j) {
      const liste = [];
      const vues = new Set();
      j.main.forEach((id, index) => {
        if (vues.has(id)) return;
        vues.add(id);
        if (this.peutJouer(j, id).ok) liste.push({ type: "carte", carte: id, index });
      });
      if (REGLES.grignoter && !this.grignote && this.fromages >= REGLES.grignoter) liste.push({ type: "grignoter" });
      if (this.peutMomo(j)) liste.push({ type: "momo" });
      if (this.peutKiko(j)) liste.push({ type: "kiko" });
      liste.push({ type: "fin" });
      return liste;
    }

    peutMomo(j) {
      return j.heros === "momo" && !this.momoFait && this.fromages >= REGLES.momoCout && this.defausse.length > 0 && this.phase === "depense";
    }

    peutKiko(j) {
      return j.heros === "kiko" && !j.pouvoirUtilise && this.adversaires(j).some((a) => this.volables(a).length) && this.phase === "depense";
    }

    async executer(j, a) {
      if (a.type === "grignoter") {
        if (!REGLES.grignoter || this.grignote || this.fromages < REGLES.grignoter) return;
        this.grignote = true;
        this.fromages -= REGLES.grignoter;
        j.des -= 1;
        await this.emettre({ type: "grignoter", qui: j.idx });
        this.verifier(j);
      } else if (a.type === "momo") {
        if (!this.peutMomo(j)) return;
        this.momoFait = true;
        this.fromages -= REGLES.momoCout;
        const prise = this.defausse.pop();
        j.main.push(prise);
        await this.emettre({ type: "momo", qui: j.idx, prise });
      } else if (a.type === "kiko") {
        if (!this.peutKiko(j)) return;
        const cible = await this.choisirCible(j, "kiko", this.adversaires(j).filter((x) => this.volables(x).length));
        const cartes = this.volables(cible);
        let i = await this.demander(j, { type: "kiko", cible: cible.idx, cartes: cartes.slice() });
        if (!(i >= 0 && i < cartes.length)) i = 0;
        j.pouvoirUtilise = true;
        const c = cible.main.splice(cible.main.indexOf(cartes[i]), 1)[0];
        j.main.push(c);
        await this.emettre({ type: "vol", qui: j.idx, cible: cible.idx, carte: c, kiko: true });
      } else if (a.type === "carte") {
        let i = a.index;
        if (j.main[i] !== a.carte) i = j.main.indexOf(a.carte);
        if (i < 0 || !this.peutJouer(j, a.carte).ok) return;
        j.main.splice(i, 1);
        this.fromages -= CARTES[a.carte].cout;
        this.defausser(a.carte);
        await this.effet(j, a.carte);
      }
    }

    async effet(j, id) {
      const advs = this.adversaires(j);
      if (id === "onigiri" || id === "bento" || id === "omamori") {
        const n = Math.min(id === "bento" ? 2 : 1, j.des);
        j.des -= n;
        await this.emettre({ type: "carte", qui: j.idx, carte: id, n });
        this.verifier(j);
      } else if (id === "baluchon") {
        const c = await this.choisirCible(j, id, advs);
        await this.emettre({ type: "carte", qui: j.idx, carte: id, cible: c.idx });
        await this.donner(j, c, "baluchon");
      } else if (id === "petard") {
        const c = await this.choisirCible(j, id, advs);
        await this.emettre({ type: "carte", qui: j.idx, carte: id, cible: c.idx });
        await this.penalite(c);
      } else if (id === "chat") {
        await this.emettre({ type: "carte", qui: j.idx, carte: id });
        for (const a of advs) await this.penalite(a);
      } else if (id === "sieste") {
        const c = await this.choisirCible(j, id, advs);
        c.passe = true;
        await this.emettre({ type: "carte", qui: j.idx, carte: id, cible: c.idx });
      } else if (id === "lanterne") {
        const c = await this.choisirCible(j, id, advs.filter((a) => this.volables(a).length));
        const v = this.volables(c);
        const x = c.main.splice(c.main.indexOf(v[this.hasardEntier(v.length)]), 1)[0];
        j.main.push(x);
        await this.emettre({ type: "carte", qui: j.idx, carte: id, cible: c.idx });
        await this.emettre({ type: "vol", qui: j.idx, cible: c.idx, carte: x });
      } else if (id === "the") {
        let n = 0;
        if (this.tirerPour(j)) n++;
        if (this.tirerPour(j)) n++;
        await this.emettre({ type: "carte", qui: j.idx, carte: id });
        if (n) await this.emettre({ type: "pioche", qui: j.idx, n });
      } else if (id === "eventail") {
        const k = Math.min(3, this.fromages);
        this.fromages -= k;
        const faces = Array.from({ length: k }, () => this.face());
        await this.emettre({ type: "carte", qui: j.idx, carte: id });
        await this.emettre({ type: "eventail", qui: j.idx, faces });
        for (const f of faces) if (f === "fromage") this.fromages += 1;
        let n = 0;
        for (const f of faces) if (f === "carte" && this.tirerPour(j)) n++;
        if (n) await this.emettre({ type: "pioche", qui: j.idx, n });
        for (const f of faces) {
          if (f !== "offert") continue;
          const c = await this.choisirCible(j, "offert", advs);
          await this.donner(j, c, "offert");
        }
      }
    }
  }

  global.Nezumi = { REGLES, CARTES, FAMILLES, HEROS, Partie, hasard };
})(typeof window !== "undefined" ? window : globalThis);
