/*
 * Nezumi : multijoueur en ligne (salon, hôte qui fait autorité, invités).
 *
 * Le téléphone qui crée le salon est l'HÔTE : il fait tourner le moteur (moteur.js) et les souris IA.
 * Les autres téléphones sont des INVITÉS : ils reçoivent chaque événement avec une photo de la partie
 * (instantané), rejouent les animations, et renvoient leurs réponses quand le moteur leur pose une question.
 *
 * Tout passe par un « transport » qui diffuse des messages à tout le salon :
 *   { envoyer(msg), surMessage(fn), surConnexion(fn), fermer() }
 * - firebase : Firebase Realtime Database (en ligne, téléphones différents)
 * - local    : BroadcastChannel (onglets du même navigateur, pour essayer sans compte)
 * - memoire  : pour les tests automatiques (node jeu/tests/reseau.js)
 *
 * Ce fichier n'affiche rien : l'interface (ui.js) se branche par des fonctions de rappel.
 */
(function (global) {
  "use strict";
  const { Partie, HEROS } = global.Nezumi;
  const IA = global.NezumiIA;

  const MINUTEUR = { tour: 45000, reaction: 15000 }; // règles : 45 s par tour, puis l'IA joue à ta place
  const REACTIONS = ["ombrelle", "taro"];
  const PING = 4000; // un invité donne signe de vie toutes les 4 s
  const ABSENT = 15000; // sans nouvelles depuis 15 s : absent (l'IA joue pour lui)
  const PLACES_MAX = 6;
  const ANNULE = { annule: true };

  const LETTRES = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // ni I ni O, pour ne pas les confondre avec 1 et 0
  function nouveauCode() {
    let c = "";
    for (let k = 0; k < 4; k++) c += LETTRES[Math.floor(Math.random() * LETTRES.length)];
    return c;
  }
  const codeValide = (c) => /^[A-Z]{4}$/.test(c || "");
  const nouvelId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  /** Nom affiché d'un joueur : le prénom saisi pour un humain, sinon le nom de sa souris (texte sûr pour du HTML). */
  function nomAffiche(heros, pseudo, humain) {
    const p = humain && pseudo ? String(pseudo).trim() : "";
    if (p) return p.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    return HEROS[heros] ? HEROS[heros].nom : "Souris";
  }

  // ------------------------------------------------------------------ instantanés
  /** Photo de la partie, envoyée avec chaque événement. */
  function instantane(p) {
    return {
      manche: p.manche,
      premier: p.premier,
      actif: p.actif ? p.actif.idx : null,
      phase: p.phase,
      faces: p.faces.slice(),
      fromages: p.fromages,
      offertsRestants: p.offertsRestants || 0,
      defausse: p.defausse.slice(),
      pioche: p.pioche.length,
      gagnant: p.gagnant ? p.gagnant.idx : null,
      joueurs: p.joueurs.map((j) => ({
        id: j.id || null,
        pseudo: j.pseudo || "",
        heros: j.heros,
        humain: j.humain,
        absent: !!j.absent,
        des: j.des,
        main: j.main.slice(),
        volables: p.volables ? p.volables(j).length : j.main.length,
        refus: j.refus,
        passe: j.passe,
        pouvoirUtilise: j.pouvoirUtilise,
      })),
    };
  }

  /** Reproduit la partie chez l'invité, dans un objet qui a les méthodes du moteur (peutJouer, adversaires…).
   *  Les mains des autres sont remplacées par des cartes cachées (null). Mise à jour sur place. */
  function appliquer(miroir, inst, moiId) {
    if (!miroir || miroir.joueurs.length !== inst.joueurs.length) {
      miroir = Object.create(Partie.prototype);
      miroir.ecouteur = () => Promise.resolve();
      miroir.joues = {};
      miroir.alea = Math.random; // pour l'IA du bouton Conseil (départager des égalités)
      // les mains des autres sont cachées : on sait seulement combien de leurs cartes peuvent être volées
      miroir.volables = (j) => (j.id === moiId ? j.main.filter((c) => c !== "omamori") : new Array(j.volables || 0).fill(null));
      miroir.joueurs = inst.joueurs.map((_, i) => ({ idx: i }));
    }
    inst.joueurs.forEach((x, i) => {
      const j = miroir.joueurs[i];
      Object.assign(j, x);
      j.idx = i;
      j.nom = nomAffiche(x.heros, x.pseudo, x.humain);
      if (x.id !== moiId) j.main = x.main.map(() => null);
    });
    for (const k of ["manche", "premier", "phase", "fromages", "offertsRestants"]) miroir[k] = inst[k];
    miroir.faces = inst.faces.slice();
    miroir.defausse = inst.defausse.slice();
    miroir.pioche = new Array(inst.pioche).fill(null);
    miroir.actif = inst.actif == null ? null : miroir.joueurs[inst.actif];
    miroir.gagnant = inst.gagnant == null ? null : miroir.joueurs[inst.gagnant];
    if (miroir.gagnant) miroir.phase = "finie";
    return miroir;
  }

  // ------------------------------------------------------------------ hôte
  class Hote {
    /**
     * ui : { salon(etatSalon), invite(texte) }   (facultatif)
     * Le joueur de l'hôte est la place 0.
     */
    constructor({ transport, id, pseudo, heros, code, ui }) {
      this.transport = transport;
      this.id = id || nouvelId();
      this.code = code;
      this.ui = ui || {};
      this.places = [{ id: this.id, type: "hote", heros: heros || "yuzu", pseudo: pseudo || "", vu: Date.now() }];
      this.minuteur = true;
      this.etat = "salon"; // salon | partie | fin
      this.n = 0; // numéro du dernier message de partie (événement ou question)
      this.pid = null; // identifiant de la partie en cours
      this.qseq = 0;
      this.attentes = new Map(); // id du joueur → question en attente
      this.limiteTour = {};
      this.partie = null;
      transport.surMessage((m) => this.recevoir(m));
      if (transport.surErreur) transport.surErreur((e) => this.ui.erreur && this.ui.erreur(e));
      this.veille = setInterval(() => this.surveiller(), 2000);
      this.dernierSalon = 0;
      this.diffuserSalon();
    }

    envoyer(m) {
      m.de = this.id;
      try { this.transport.envoyer(m); } catch (e) { /* hors ligne : Firebase renverra plus tard */ }
    }

    // ---------------------------------------------------------------- salon
    herosLibres() {
      const pris = new Set(this.places.map((p) => p.heros));
      return Object.keys(HEROS).filter((h) => !pris.has(h));
    }
    absent(pl) { return pl.type === "humain" && (pl.parti || Date.now() - pl.vu > ABSENT); }

    etatSalon() {
      return {
        t: "salon",
        code: this.code,
        etat: this.etat,
        pid: this.pid,
        n: this.n,
        minuteur: this.minuteur,
        places: this.places.map((p, i) => ({ id: p.id, type: p.type, heros: p.heros, pseudo: p.pseudo, absent: this.absent(p), idx: i })),
      };
    }

    diffuserSalon() {
      this.dernierSalon = Date.now();
      const s = this.etatSalon();
      this.envoyer(s);
      if (this.ui.salon) this.ui.salon(s);
    }

    surveiller() {
      let change = false;
      for (const pl of this.places.slice()) {
        if (pl.type !== "humain") continue;
        const abs = this.absent(pl);
        if (abs !== !!pl.etaitAbsent) {
          pl.etaitAbsent = abs;
          change = true;
          if (this.partie) {
            const j = this.partie.joueurs.find((x) => x.id === pl.id);
            if (j) j.absent = abs;
            if (abs && this.ui.invite) this.ui.invite(`${pl.pseudo || HEROS[pl.heros].nom} ne répond plus : une souris IA joue à sa place.`);
            if (!abs && this.ui.invite) this.ui.invite(`${pl.pseudo || HEROS[pl.heros].nom} est de retour.`);
          }
          if (abs) {
            const a = this.attentes.get(pl.id);
            if (a) a.parIA();
          }
        }
        // dans le salon, un invité parti depuis longtemps libère sa place
        if (this.etat !== "partie" && abs && Date.now() - pl.vu > ABSENT * 2) {
          this.places.splice(this.places.indexOf(pl), 1);
          change = true;
        }
      }
      if (change || Date.now() - this.dernierSalon > 5000) this.diffuserSalon();
    }

    ajouterIA(heros) {
      if (this.etat === "partie" || this.places.length >= PLACES_MAX) return;
      if (!heros || !this.herosLibres().includes(heros)) heros = this.herosLibres()[0];
      if (!heros) return;
      this.places.push({ id: "ia-" + heros, type: "ia", heros, pseudo: "" });
      this.diffuserSalon();
    }
    retirer(id) {
      if (this.etat === "partie") return;
      const i = this.places.findIndex((p) => p.id === id);
      if (i <= 0) return;
      const pl = this.places[i];
      this.places.splice(i, 1);
      if (pl.type === "humain") this.envoyer({ t: "refuse", a: pl.id, raison: "L'hôte t'a retiré du salon." });
      this.diffuserSalon();
    }
    choisirHeros(heros) {
      if (this.etat === "partie" || !HEROS[heros]) return;
      const autre = this.places.find((p) => p.heros === heros && p !== this.places[0]);
      if (autre && autre.type === "humain") return; // pris par un ami
      if (autre) autre.heros = this.places[0].heros; // une IA prend l'ancienne souris de l'hôte
      this.places[0].heros = heros;
      this.diffuserSalon();
    }
    changerPseudo(pseudo) {
      this.places[0].pseudo = pseudo;
      this.diffuserSalon();
    }
    basculerMinuteur(v) {
      this.minuteur = v;
      this.diffuserSalon();
    }
    peutLancer() {
      return this.etat !== "partie" && this.places.length >= 2;
    }

    // ---------------------------------------------------------------- messages reçus
    recevoir(m) {
      if (!m || m.de === this.id || (m.a && m.a !== this.id)) return;
      const pl = this.places.find((p) => p.id === m.de);
      if (pl) { pl.vu = Date.now(); pl.parti = false; }
      switch (m.t) {
        case "bonjour": {
          if (pl) {
            if (m.pseudo != null) pl.pseudo = String(m.pseudo).slice(0, 16);
            if (this.partie) this.envoyerReprise(pl.id);
            this.diffuserSalon();
            return;
          }
          if (this.etat === "partie") return this.envoyer({ t: "refuse", a: m.de, raison: "La partie a déjà commencé dans ce salon." });
          if (this.places.length >= PLACES_MAX) {
            const ia = this.places.map((p) => p.type).lastIndexOf("ia");
            if (ia < 0) return this.envoyer({ t: "refuse", a: m.de, raison: "Le salon est complet (6 souris)." });
            this.places.splice(ia, 1); // un ami prend la place d'une souris IA
          }
          let heros = HEROS[m.heros] && this.herosLibres().includes(m.heros) ? m.heros : null;
          if (!heros) {
            const ia = this.places.find((p) => p.type === "ia" && p.heros === m.heros);
            if (ia) { this.places.splice(this.places.indexOf(ia), 1); heros = m.heros; }
          }
          heros = heros || this.herosLibres()[0];
          this.places.push({ id: m.de, type: "humain", heros, pseudo: String(m.pseudo || "").slice(0, 16), vu: Date.now() });
          this.diffuserSalon();
          return;
        }
        case "ping":
          if (pl && this.partie && m.n != null) {
            // l'invité n'a rien reçu depuis le ping précédent alors qu'on avait déjà envoyé plus : il a manqué des messages
            if (m.n < this.n && m.n === pl.nPing && pl.nHote > m.n && !this.attentes.has(pl.id) && Date.now() - (pl.repris || 0) > 4000) this.envoyerReprise(pl.id);
            pl.nPing = m.n;
            pl.nHote = this.n;
          }
          return;
        case "choix": {
          if (!pl || this.etat === "partie" || !HEROS[m.heros]) return;
          const autre = this.places.find((p) => p.heros === m.heros && p !== pl);
          if (autre && autre.type !== "ia") return;
          if (autre) autre.heros = pl.heros;
          pl.heros = m.heros;
          if (m.pseudo != null) pl.pseudo = String(m.pseudo).slice(0, 16);
          this.diffuserSalon();
          return;
        }
        case "reponse": {
          const a = pl && this.attentes.get(pl.id);
          if (a && a.qid === m.qid) a.fini(m.v, false);
          return;
        }
        case "resync":
          if (pl && this.partie) this.envoyerReprise(pl.id);
          return;
        case "quitte":
          if (!pl) return;
          if (this.etat === "partie") {
            pl.parti = true;
            this.surveiller();
          } else {
            this.places.splice(this.places.indexOf(pl), 1);
            this.diffuserSalon();
          }
          return;
      }
    }

    envoyerReprise(id) {
      if (!this.partie) return;
      const pl = this.places.find((p) => p.id === id);
      if (pl) pl.repris = Date.now();
      const a = this.attentes.get(id);
      this.envoyer({
        t: "reprise", a: id, pid: this.pid, n: this.n, etat: instantane(this.partie), minuteur: this.minuteur,
        question: a ? { qid: a.qid, q: a.q, reste: a.limite === Infinity ? null : a.limite - Date.now() } : null,
      });
    }

    // ---------------------------------------------------------------- partie
    /** Temps laissé à un joueur humain pour répondre (Infinity sans minuteur). */
    delai(p, j, q) {
      if (!this.minuteur) return Infinity;
      if (REACTIONS.includes(q.type) || p.actif !== j) return MINUTEUR.reaction;
      return Math.max(0, (this.limiteTour[j.idx] || Date.now() + MINUTEUR.tour) - Date.now());
    }

    /**
     * Lance la partie.
     *  cerveauHote : cerveau du joueur de l'hôte (interface)
     *  ecouteur    : animations sur le téléphone de l'hôte
     *  delaiIA     : (secondes) → Promise, rythme des souris IA
     */
    lancer({ cerveauHote, ecouteur, delaiIA, graine }) {
      if (!this.peutLancer()) return null;
      this.etat = "partie";
      this.pid = nouvelId();
      this.n = 0;
      this.attentes.clear();
      this.limiteTour = {};
      const joueurs = this.places.map((pl) => ({
        heros: pl.heros,
        humain: pl.type !== "ia",
        cerveau: pl.type === "hote" ? cerveauHote : pl.type === "ia" ? IA.cerveau(delaiIA) : this.cerveauDistant(pl, delaiIA),
      }));
      const p = new Partie({
        joueurs,
        graine,
        ecouteur: async (e) => {
          if (e.type === "debut_tour") this.limiteTour[e.qui] = Date.now() + MINUTEUR.tour;
          this.envoyer({ t: "evt", pid: this.pid, n: ++this.n, e, etat: instantane(p) });
          if (ecouteur) await ecouteur(e);
        },
      });
      p.joueurs.forEach((j, i) => {
        j.id = this.places[i].id;
        j.pseudo = this.places[i].pseudo;
        // un joueur humain s'affiche avec son prénom (le moteur, lui, donne le nom de la souris)
        Object.defineProperty(j, "nom", { value: nomAffiche(j.heros, j.pseudo, j.humain), configurable: true });
        j.absent = this.absent(this.places[i]);
      });
      this.partie = p;
      this.diffuserSalon();
      const pid = this.pid;
      // la partie démarre juste après : l'interface a le temps de s'installer
      const fin = new Promise((ok) => setTimeout(ok, 0)).then(() => p.jouer()).then((g) => {
        if (this.pid === pid) {
          this.etat = "fin";
          this.diffuserSalon();
        }
        return g;
      });
      return { partie: p, fin };
    }

    cerveauDistant(pl, delaiIA) {
      const ia = IA.cerveau(delaiIA);
      return {
        choisir: (p, j, q) => {
          if (this.absent(pl)) return ia.choisir(p, j, q);
          const ms = this.delai(p, j, q);
          if (ms <= 0) return IA.cerveau(null).choisir(p, j, q);
          return new Promise((resoudre) => {
            const qid = ++this.qseq;
            let fait = false, minuterie = null;
            const a = {
              qid, q, limite: Date.now() + ms,
              fini: (v, parIA) => {
                if (fait) return;
                fait = true;
                clearTimeout(minuterie);
                this.attentes.delete(pl.id);
                if (parIA) this.envoyer({ t: "annule", a: pl.id, qid });
                resoudre(v);
              },
              parIA: () => {
                if (fait) return;
                IA.cerveau(null).choisir(p, j, q).then((v) => a.fini(v, true));
              },
            };
            this.attentes.set(pl.id, a);
            this.envoyer({ t: "question", a: pl.id, pid: this.pid, n: ++this.n, qid, q, reste: ms === Infinity ? null : ms, etat: instantane(p) });
            if (ms !== Infinity) minuterie = setTimeout(a.parIA, ms);
          });
        },
      };
    }

    /** Après une partie : tout le monde revient au salon. */
    retourSalon() {
      if (this.etat === "partie") return;
      this.etat = "salon";
      this.partie = null;
      this.diffuserSalon();
    }

    fermer() {
      clearInterval(this.veille);
      this.pid = null;
      for (const a of this.attentes.values()) a.parIA();
      this.envoyer({ t: "ferme" });
      setTimeout(() => this.transport.fermer(true), 400);
    }
  }

  // ------------------------------------------------------------------ invité
  class Invite {
    /**
     * ui : {
     *   salon(etatSalon), refuse(raison), ferme(),
     *   nouvellePartie(miroir), evenement(e, miroir) → Promise, question(q, miroir, limite) → Promise<réponse | ANNULE>,
     *   annule(qid), reprise(miroir), hote(present)
     * }
     */
    constructor({ transport, id, pseudo, heros, code, ui }) {
      this.transport = transport;
      this.id = id || nouvelId();
      this.pseudo = pseudo || "";
      this.heros = heros;
      this.code = code;
      this.ui = ui;
      this.salon = null;
      this.pid = null;
      this.n = 0; // dernier message de partie reçu
      this.file = [];
      this.gen = 0;
      this.tourne = false;
      this.miroir = null;
      this.annulees = new Set();
      this.qCourante = null;
      this.vuHote = Date.now();
      this.hotePresent = true;
      transport.surMessage((m) => this.recevoir(m));
      if (transport.surErreur) transport.surErreur((e) => { this.arreter(); if (this.ui.erreur) this.ui.erreur(e); });
      if (transport.surConnexion) transport.surConnexion((ok) => { if (ok) this.bonjour(); });
      this.bonjour();
      this.minuterie = setInterval(() => this.battre(), PING);
      this.attenteSalon = setTimeout(() => {
        if (!this.salon && this.ui.refuse) this.ui.refuse("Aucun salon ne répond à ce code. Vérifie les 4 lettres, et que l'hôte a bien l'écran du salon ouvert.");
      }, 9000);
    }

    envoyer(m) {
      m.de = this.id;
      try { this.transport.envoyer(m); } catch (e) { /* hors ligne */ }
    }
    bonjour() { this.envoyer({ t: "bonjour", pseudo: this.pseudo, heros: this.heros }); }
    choisir(heros) { this.heros = heros; this.envoyer({ t: "choix", heros, pseudo: this.pseudo }); }
    renommer(pseudo) { this.pseudo = pseudo; this.envoyer({ t: "choix", heros: this.heros, pseudo }); }
    quitter() {
      this.envoyer({ t: "quitte" });
      this.arreter();
      setTimeout(() => this.transport.fermer(), 400);
    }
    arreter() {
      clearInterval(this.minuterie);
      clearTimeout(this.attenteSalon);
      this.gen++;
    }
    /** Le téléphone revient au premier plan : on redemande où en est la partie. */
    reveil() {
      this.bonjour();
    }

    battre() {
      this.envoyer({ t: "ping", n: this.pid ? this.n : null });
      const present = Date.now() - this.vuHote < ABSENT;
      if (present !== this.hotePresent) {
        this.hotePresent = present;
        if (this.ui.hote) this.ui.hote(present);
      }
    }

    get idx() {
      const pl = this.salon && this.salon.places.find((p) => p.id === this.id);
      return pl ? pl.idx : -1;
    }

    recevoir(m) {
      // les questions posées aux autres comptent dans la numérotation : on les lit sans les garder
      if (!m || m.de === this.id || (m.a && m.a !== this.id && m.t !== "question")) return;
      if (m.t !== "reponse" && m.t !== "bonjour" && m.t !== "ping" && m.t !== "choix" && m.t !== "quitte" && m.t !== "resync") {
        this.vuHote = Date.now();
        if (!this.hotePresent) { this.hotePresent = true; if (this.ui.hote) this.ui.hote(true); }
      }
      switch (m.t) {
        case "salon":
          clearTimeout(this.attenteSalon);
          if (m.code && this.code && m.code !== this.code) return;
          this.salon = m;
          if (!m.places.some((p) => p.id === this.id) && m.etat !== "partie") this.bonjour(); // l'hôte nous a oubliés
          if (this.ui.salon) this.ui.salon(m);
          return;
        case "refuse":
          this.arreter();
          if (this.ui.refuse) this.ui.refuse(m.raison);
          return;
        case "ferme":
          this.arreter();
          if (this.ui.ferme) this.ui.ferme();
          return;
        case "evt":
        case "question":
          if (m.pid !== this.pid) {
            if (m.n !== 1) return this.resync();
            this.nouvellePartie(m.pid);
          }
          if (m.n <= this.n) return; // déjà reçu
          if (m.n !== this.n + 1) return this.resync();
          this.n = m.n;
          if (m.a && m.a !== this.id) return;
          m.recu = Date.now();
          this.file.push(m);
          this.pomper();
          return;
        case "annule":
          if (this.qCourante === m.qid) { if (this.ui.annule) this.ui.annule(m.qid); }
          else this.annulees.add(m.qid);
          return;
        case "reprise": {
          this.resyncDemande = 0;
          if (m.pid !== this.pid) this.nouvellePartie(m.pid);
          this.gen++;
          this.tourne = false;
          this.file = [];
          this.n = m.n;
          this.miroir = appliquer(this.miroir, m.etat, this.id);
          if (this.qCourante != null && this.ui.annule) this.ui.annule(this.qCourante);
          this.qCourante = null;
          if (this.ui.reprise) this.ui.reprise(this.miroir);
          if (m.question) this.file.push({ t: "question", qid: m.question.qid, q: m.question.q, reste: m.question.reste, etat: m.etat, recu: Date.now() });
          this.pomper();
          return;
        }
      }
    }

    /** Il manque des messages : on demande la partie entière (au plus toutes les 3 s). */
    resync() {
      if (Date.now() - (this.resyncDemande || 0) < 3000) return;
      this.resyncDemande = Date.now();
      this.envoyer({ t: "resync" });
    }

    nouvellePartie(pid) {
      this.gen++;
      this.pid = pid;
      this.n = 0;
      this.file = [];
      this.tourne = false;
      this.miroir = null;
      this.annulees.clear();
      this.qCourante = null;
      this.nouvelle = true;
    }

    async pomper() {
      if (this.tourne) return;
      this.tourne = true;
      const g = this.gen;
      while (this.file.length && g === this.gen) {
        const m = this.file.shift();
        this.miroir = appliquer(this.miroir, m.etat, this.id);
        if (this.nouvelle) {
          this.nouvelle = false;
          if (this.ui.nouvellePartie) this.ui.nouvellePartie(this.miroir);
        }
        if (m.t === "evt") {
          await this.ui.evenement(m.e, this.miroir);
        } else {
          if (this.annulees.has(m.qid)) continue;
          this.qCourante = m.qid;
          const limite = m.reste == null ? null : m.recu + m.reste;
          const moi = this.miroir.joueurs.find((j) => j.id === this.id);
          const v = await this.ui.question(m.q, this.miroir, moi, limite);
          if (g !== this.gen) break;
          this.qCourante = null;
          if (v !== ANNULE) this.envoyer({ t: "reponse", qid: m.qid, v: v === undefined ? null : v });
        }
      }
      if (g === this.gen) this.tourne = false;
    }
  }

  // ------------------------------------------------------------------ transports
  function chargerScript(src) {
    return new Promise((ok, ko) => {
      if (document.querySelector(`script[src="${src}"]`)) return ok();
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => ok();
      s.onerror = () => ko(new Error("Impossible de charger " + src));
      document.head.appendChild(s);
    });
  }

  // Clé Firebase correspondant à un instant (même format que les clés de push), pour ne lire
  // que les messages écrits à partir de cet instant.
  const PUSH = "-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";
  function cleInstant(ms) {
    let c = "";
    for (let i = 0; i < 8; i++) { c = PUSH.charAt(ms % 64) + c; ms = Math.floor(ms / 64); }
    return c;
  }

  const transports = {
    /** Firebase Realtime Database : chaque message est ajouté à salons/CODE/m. */
    async firebase(config, code) {
      if (!global.firebase || !global.firebase.database) {
        await chargerScript("vendor/firebase-app-compat.js");
        await chargerScript("vendor/firebase-database-compat.js");
      }
      const fb = global.firebase;
      const app = fb.apps.find((a) => a.name === "nezumi") || fb.initializeApp(config, "nezumi");
      const db = app.database();
      const salon = db.ref("salons/" + code);
      const ref = salon.child("m");
      // on attend d'être vraiment connecté (10 s au plus) pour pouvoir dire tout de suite si ça ne marche pas
      const connecte = await new Promise((ok) => {
        const r = db.ref(".info/connected");
        const minuterie = setTimeout(() => { r.off("value", f); ok(false); }, 10000);
        const f = (s) => { if (s.val()) { clearTimeout(minuterie); r.off("value", f); ok(true); } };
        r.on("value", f);
      });
      if (!connecte) throw new Error("pas de réponse de Firebase");
      const decalage = (await db.ref(".info/serverTimeOffset").once("value")).val() || 0;
      const requete = ref.orderByKey().startAt(cleInstant(Date.now() + decalage - 3000));
      let recevoir = () => {};
      let erreur = (e) => console.error("Firebase :", e);
      requete.on("child_added", (s) => {
        const v = s.val();
        try { recevoir(JSON.parse(v.j)); } catch (e) { /* message illisible */ }
      }, (e) => erreur(e)); // lecture refusée (règles de la base pas publiées…)
      let surCx = null, premier = true;
      const cx = db.ref(".info/connected");
      const suivi = (s) => {
        if (premier) { premier = false; return; }
        if (surCx) surCx(!!s.val());
      };
      cx.on("value", suivi);
      return {
        envoyer(m) { ref.push({ j: JSON.stringify(m), t: fb.database.ServerValue.TIMESTAMP }).catch((e) => erreur(e)); },
        surMessage(fn) { recevoir = fn; },
        surErreur(fn) { erreur = fn; },
        surConnexion(fn) { surCx = fn; },
        fermer(effacer) {
          requete.off();
          cx.off("value", suivi);
          if (effacer) salon.remove().catch(() => {});
        },
      };
    },

    /** Onglets du même navigateur (essai sans compte). */
    async local(code) {
      const bc = new BroadcastChannel("nezumi-" + code);
      let recevoir = () => {};
      bc.onmessage = (ev) => recevoir(ev.data);
      return {
        envoyer(m) { bc.postMessage(JSON.parse(JSON.stringify(m))); },
        surMessage(fn) { recevoir = fn; },
        fermer() { bc.close(); },
      };
    },

    /** Pour les tests : un « bus » partagé, livraison dans l'ordre, avec retard et coupures simulés. */
    memoire(bus) {
      const moi = { recevoir: () => {}, coupe: false, file: [], occupe: false };
      bus.abonnes = bus.abonnes || [];
      bus.abonnes.push(moi);
      const livrer = () => {
        if (moi.occupe) return;
        moi.occupe = true;
        setTimeout(() => {
          moi.occupe = false;
          const m = moi.file.shift();
          if (m && !moi.coupe) moi.recevoir(JSON.parse(m));
          if (moi.file.length) livrer();
        }, bus.retard ? Math.floor(Math.random() * bus.retard) : 0);
      };
      return {
        envoyer(m) {
          if (moi.coupe) return;
          const s = JSON.stringify(m);
          for (const a of bus.abonnes) if (a !== moi && !a.ferme) { a.file.push(s); a.livrer(); }
        },
        surMessage(fn) { moi.recevoir = fn; moi.livrer = livrer; },
        couper(v) { moi.coupe = v; },
        fermer() { moi.ferme = true; },
        _moi: Object.assign(moi, { livrer }),
      };
    },
  };

  /** Ouvre le bon transport selon la configuration (jeu/config.js). */
  async function ouvrir(code, choix) {
    const cfg = global.NEZUMI_CONFIG || {};
    const mode = choix || (cfg.firebase && cfg.firebase.databaseURL ? "firebase" : "local");
    if (mode === "firebase") return { mode, transport: await transports.firebase(cfg.firebase, code) };
    return { mode: "local", transport: await transports.local(code) };
  }
  const enLigne = () => {
    const cfg = global.NEZUMI_CONFIG || {};
    return !!(cfg.firebase && cfg.firebase.databaseURL);
  };

  global.NezumiReseau = {
    Hote, Invite, transports, nomAffiche, ouvrir, enLigne, instantane, appliquer, nouveauCode, codeValide, nouvelId,
    ANNULE, MINUTEUR, REACTIONS, PLACES_MAX,
  };
})(typeof window !== "undefined" ? window : globalThis);
