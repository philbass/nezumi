/*
 * Nezumi : interface du prototype (écrans, table de jeu, tutoriel, aides).
 * Le moteur (moteur.js) décide de tout ; ce fichier ne fait qu'afficher et poser les questions au joueur.
 */
(function () {
  "use strict";
  const { CARTES, HEROS, FAMILLES, REGLES, Partie } = window.Nezumi;
  const IA = window.NezumiIA;
  const R = window.NezumiReseau;
  const Son = window.NezumiSons;
  const app = document.getElementById("app");
  const ORDRE_HEROS = ["kiko", "taro", "yuzu", "bo", "goda", "momo"];

  // ------------------------------------------------------------------ symboles
  const SVG = {
    fromage:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 10.5 L15 4.5 L21.5 10.5 Z" fill="#FFE59A" stroke="#A8730E" stroke-width="1.4" stroke-linejoin="round"/><path d="M2.5 10.5 H21.5 V18.5 H2.5 Z" fill="#FFC93C" stroke="#A8730E" stroke-width="1.4" stroke-linejoin="round"/><circle cx="7" cy="14.5" r="1.7" fill="#E0A526"/><circle cx="13.5" cy="15.5" r="1.2" fill="#E0A526"/><circle cx="17.5" cy="13.2" r="1" fill="#E0A526"/></svg>',
    carte:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="2.5" width="13" height="19" rx="2.2" fill="#FFF4E2" stroke="#F08A1C" stroke-width="2"/><path d="M12 7.5 L14.6 12 L12 16.5 L9.4 12 Z" fill="#F08A1C"/></svg>',
    offert:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 H17" stroke="#2E78D2" stroke-width="3.6" stroke-linecap="round"/><path d="M12.5 6.5 L18.5 12 L12.5 17.5" fill="none" stroke="#2E78D2" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    de: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="#fff" stroke="#9AA0C8" stroke-width="1.5"/><circle cx="8.5" cy="8.5" r="1.7" fill="#2B2F66"/><circle cx="15.5" cy="15.5" r="1.7" fill="#2B2F66"/><circle cx="12" cy="12" r="1.7" fill="#2B2F66"/></svg>',
    dos: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2.2" fill="#2B2F66" stroke="#E8B04B" stroke-width="1.6"/><circle cx="12" cy="12" r="3.2" fill="#D02F29"/></svg>',
  };
  const ico = (n) => `<span class="ico-${n}">${SVG[n]}</span>`;
  /** Remplace les émojis de règles par les symboles du dé. */
  const symboles = (t) => t.replace(/🧀/g, ico("fromage")).replace(/🃏/g, ico("carte")).replace(/🎁/g, ico("offert"));
  const etoiles = (n) => "★".repeat(n) + '<span class="etoile-vide">' + "★".repeat(4 - n) + "</span>";
  const tete = (h) => `img/${HEROS[h].image}_tete.webp`;

  // ------------------------------------------------------------------ état
  const REGLAGES_DEFAUT = { moi: "yuzu", adv: ["momo", "taro"], aide: true, son: true, vitesse: "normal", pseudo: "", id: "", dernierSalon: null };
  function charger() {
    try {
      const r = JSON.parse(localStorage.getItem("nezumi.reglages") || "null");
      if (r && HEROS[r.moi] && Array.isArray(r.adv)) return Object.assign({}, REGLAGES_DEFAUT, r);
    } catch (e) { /* stockage indisponible */ }
    return Object.assign({}, REGLAGES_DEFAUT);
  }
  function sauver() {
    try { localStorage.setItem("nezumi.reglages", JSON.stringify(etat.reglages)); } catch (e) { /* rien */ }
  }

  const etat = {
    ecran: "accueil",
    reglages: charger(),
    partie: null,
    moi: null, // le joueur humain
    question: null, // { q, repondre }
    conseil: null, // { texte, cible }
    feuille: null, // panneau du bas : fonction qui renvoie du HTML
    journal: [],
    gen: 0, // numéro de partie : une partie abandonnée se fige
    roulement: false,
    reactions: {}, // idx joueur → { r, debut, fin } ; finPartie : instant de la victoire
    regleIdx: 0,
    multi: null, // { role: "hote" | "invite", code, mode, hote | invite, salon, alerte }
    limite: null, // heure limite pour répondre (minuteur du multijoueur)
    erreurMulti: "",
    codeSaisi: "",
  };
  // Identifiant du joueur dans un salon : un nouveau à chaque salon créé ou rejoint (deux onglets du même
  // navigateur sont donc deux joueurs distincts) ; on ne réutilise l'ancien que pour revenir dans son salon.
  etat.id = R.nouvelId();
  Son.regler(etat.reglages.son !== false);

  const vitesse = () => (etat.reglages.vitesse === "rapide" ? 0.45 : 1);
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
  async function attendre(ms, gen) {
    await dormir(ms * vitesse());
    if (gen !== etat.gen) await new Promise(() => {}); // partie abandonnée : on fige
  }

  // ------------------------------------------------------------------ textes
  const nomDe = (idx) => (idx === etat.moi.idx ? "toi" : etat.partie.joueurs[idx].nom);
  const Nom = (idx) => (idx === etat.moi.idx ? "Tu" : etat.partie.joueurs[idx].nom);
  const estMoi = (idx) => idx === etat.moi.idx;
  function resume(faces) {
    const n = (f) => faces.filter((x) => x === f).length;
    const morceaux = [];
    if (n("fromage")) morceaux.push(`${n("fromage")} ${ico("fromage")}`);
    if (n("carte")) morceaux.push(`${n("carte")} ${ico("carte")}`);
    if (n("offert")) morceaux.push(`${n("offert")} ${ico("offert")}`);
    return morceaux.join(", ") || "rien";
  }
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 && !mot.endsWith("s") ? "s" : ""}`;

  /** Pronom pour une souris IA, prénom pour un ami (on ne connaît pas son genre). */
  const ilElle = (idx, pronom) => (etat.partie.joueurs[idx].pseudo && etat.partie.joueurs[idx].humain ? etat.partie.joueurs[idx].nom : pronom);

  function decrire(e) {
    const p = etat.partie;
    const q = e.qui;
    switch (e.type) {
      case "debut_partie":
        return `La partie commence. ${estMoi(e.premier) ? "Tu joues" : p.joueurs[e.premier].nom + " joue"} en premier.`;
      case "debut_tour":
        return estMoi(q) ? "À toi de jouer !" : `Au tour de ${p.joueurs[q].nom}.`;
      case "endormi":
        return estMoi(q) ? "Tu dors (Sieste) : tu passes ton tour." : `${p.joueurs[q].nom} dort (Sieste) et passe son tour.`;
      case "lancer":
        return `${Nom(q)} ${estMoi(q) ? "lances" : "lance"} ${pluriel(e.faces.length, "dé")} : ${resume(e.faces)}.`;
      case "relance":
        return `${estMoi(q) ? "Tu relances" : `${p.joueurs[q].nom} relance`} un dé : ${ico(e.avant)} devient ${ico(e.apres)}.`;
      case "don":
        if (e.via === "ombrelle") return "";
        if (estMoi(e.src)) return `Tu donnes un dé à ${nomDe(e.cible)}.`;
        if (estMoi(e.cible)) return `${p.joueurs[e.src].nom} te donne un dé !`;
        return `${p.joueurs[e.src].nom} donne un dé à ${p.joueurs[e.cible].nom}.`;
      case "ombrelle":
        return estMoi(q)
          ? `Retour à l'envoyeur ☂️ : le dé repart chez ${nomDe(e.vers)}.`
          : `${p.joueurs[q].nom} joue Retour à l'envoyeur ☂️ et renvoie le dé à ${nomDe(e.vers)} !`;
      case "refus":
        return `${estMoi(q) ? "Tu refuses" : `${p.joueurs[q].nom} refuse`} le dé : il ${e.vers != null ? `repart chez ${nomDe(e.vers)}` : "reste au panier"} (encore ${pluriel(e.reste, "refus")}).`;
      case "panier_prend":
        return estMoi(q) ? "Tu prends 1 dé dans le panier." : `${p.joueurs[q].nom} prend 1 dé dans le panier.`;
      case "pioche":
        if (e.yuzu) return `Pouvoir de Yuzu : ${estMoi(q) ? "tu pioches" : `${ilElle(q, "elle")} pioche`} 1 carte de plus.`;
        if (e.goda) return `Pouvoir de Gōda : ${estMoi(q) ? "tu regardes" : `${ilElle(q, "il")} regarde`} la carte du dessus et ${e.garde ? (estMoi(q) ? "la gardes" : "la garde") : (estMoi(q) ? "prends la suivante" : "prend la suivante")}.`;
        return `${Nom(q)} ${estMoi(q) ? "pioches" : "pioche"} ${pluriel(e.n, "carte")}.`;
      case "carte":
        return texteCarte(e);
      case "grignoter":
        return `${Nom(q)} ${estMoi(q) ? "grignotes" : "grignote"} 3 ${ico("fromage")} : 1 dé retourne au panier.`;
      case "momo":
        return `${estMoi(q) ? "Tu prends" : `${p.joueurs[q].nom} prend`} ${CARTES[e.prise].nom} dans la défausse.`;
      case "vol": {
        const quoi = estMoi(q) || estMoi(e.cible) ? ` : ${CARTES[e.carte].icone} ${CARTES[e.carte].nom}` : " une carte";
        if (e.kiko) return estMoi(q) ? `Pouvoir de Kiko : tu prends ${CARTES[e.carte].nom} à ${nomDe(e.cible)}.` : `Pouvoir de Kiko : ${ilElle(q, "elle")} prend une carte à ${nomDe(e.cible)}${estMoi(e.cible) ? quoi : ""}.`;
        if (estMoi(q)) return `Tu voles une carte à ${nomDe(e.cible)}${quoi}.`;
        if (estMoi(e.cible)) return `${p.joueurs[q].nom} te vole une carte${quoi}.`;
        return `${p.joueurs[q].nom} vole une carte à ${nomDe(e.cible)}.`;
      }
      case "eventail":
        return `Relance : ${estMoi(q) ? "tu relances" : "relance de"} ${pluriel(e.faces.length, "fromage")}, résultat ${resume(e.faces)}.`;
      case "defausse":
        return estMoi(q) ? `Tu défausses ${CARTES[e.carte].nom}.` : `${p.joueurs[q].nom} défausse une carte (trop de cartes).`;
      case "melange":
        return "La pioche est vide : on mélange la défausse.";
      case "victoire":
        return estMoi(q) ? "Tu n'as plus de dé : tu gagnes !" : `${p.joueurs[q].nom} n'a plus de dé et gagne la partie.`;
      default:
        return "";
    }
  }

  function texteCarte(e) {
    const c = CARTES[e.carte];
    const qui = estMoi(e.qui) ? "Tu joues" : `${etatNom(e.qui)} joue`;
    const tete = `${qui} ${c.icone} <b>${c.nom}</b>`;
    switch (e.carte) {
      case "onigiri":
      case "bento":
        return `${tete} : ${pluriel(e.n, "dé")} ${e.n > 1 ? "retournent" : "retourne"} au panier.`;
      case "baluchon":
        return `${tete} : un dé part chez ${nomDe(e.cible)}.`;
      case "petard":
        return `${tete} sur ${nomDe(e.cible)}.`;
      case "chat":
        return `${tete} : chaque adversaire prend 1 dé dans le panier !`;
      case "sieste":
        return `${tete} : ${estMoi(e.cible) ? "tu passeras" : nomDe(e.cible) + " passera"} son prochain tour.`;
      case "lanterne":
        return `${tete} sur ${nomDe(e.cible)}.`;
      case "the":
        return `${tete} : 2 cartes de plus.`;
      default:
        return `${tete}.`;
    }
  }
  const etatNom = (idx) => etat.partie.joueurs[idx].nom;

  // ------------------------------------------------------------------ joueur humain
  const cerveauHumain = {
    /** opts (multijoueur) : { limite: heure limite, auto: l'IA répond à l'heure limite } */
    choisir(p, j, q, opts) {
      opts = opts || {};
      return new Promise((resolve) => {
        etat.conseil = null;
        let minuterie = null;
        const question = {
          q,
          repondre(v) {
            if (etat.question !== question) return;
            clearTimeout(minuterie);
            etat.question = null;
            etat.limite = null;
            etat.conseil = null;
            etat.feuille = null;
            rendre();
            resolve(v);
          },
        };
        etat.question = question;
        etat.limite = opts.limite || null;
        if (opts.limite && opts.auto) {
          minuterie = setTimeout(async () => {
            if (etat.question !== question) return;
            const v = await IA.cerveau(null).choisir(p, j, q);
            if (etat.question !== question) return;
            toast("Temps écoulé : l'IA a joué pour toi.", "alerte");
            question.repondre(v);
          }, Math.max(0, opts.limite - Date.now()));
        }
        // feuilles de choix
        if (q.type === "ombrelle" || q.type === "taro" || q.type === "goda" || q.type === "kiko" || q.type === "momo" || q.type === "defausse") {
          etat.feuille = feuilleQuestion;
        }
        rendre();
      });
    },
  };

  // ------------------------------------------------------------------ partie
  function nouvellePartie() {
    if (etat.multi) return lancerMulti();
    const r = etat.reglages;
    const gen = ++etat.gen;
    const ids = [r.moi].concat(r.adv.filter((h) => h !== r.moi));
    const joueurs = ids.map((h, i) => ({
      heros: h,
      humain: i === 0,
      cerveau: i === 0 ? cerveauHumain : IA.cerveau((s) => attendre(s * 650, gen)),
    }));
    etat.journal = [];
    etat.question = etat.conseil = etat.feuille = null;
    etat.partie = new Partie({ joueurs, ecouteur: (e) => ecouteur(e, gen) });
    nouvellesReactions();
    etat.moi = etat.partie.joueurs[0];
    etat.ecran = "table";
    rendre();
    etat.partie.jouer().then((g) => {
      if (gen !== etat.gen) return;
      etat.feuille = feuilleVictoire;
      rendre();
    });
  }

  async function ecouteur(e, gen) {
    if (gen !== etat.gen) return new Promise(() => {});
    const texte = decrire(e);
    if (texte) etat.journal.push({ texte, manche: e.manche, moi: [e.qui, e.src, e.cible].some((x) => x === etat.moi.idx) });
    const humainAgit = e.qui === etat.moi.idx || e.src === etat.moi.idx;
    if (e.type === "lancer" || (e.type === "eventail" && e.faces.length)) {
      etat.roulement = true;
      if (e.type === "eventail") etat.facesEventail = e.faces;
      rendre();
      Son.jouer("roule", { n: e.faces.length, dur: 0.55 * vitesse() });
      await attendre(550, gen);
      etat.roulement = false;
      Son.jouer("poses", { faces: e.faces });
    }
    sonEvenement(e);
    if (e.type === "carte") await montrerCarteJouee(e, texte, gen);
    reactionsEvenement(e);
    await animer(e, gen);
    reactionsApres(e);
    rendre();
    if (texte && e.type !== "debut_tour" && e.type !== "manche") toast(texte, estMoi(e.cible) && !humainAgit ? "alerte" : "");
    if (e.type === "debut_tour" && !estMoi(e.qui)) toast(texte, "tour");
    if (e.type === "debut_tour" && estMoi(e.qui)) toast("À toi de jouer !", "tour perso");
    await attendre(duree(e, humainAgit), gen);
    if (e.type === "eventail") etat.facesEventail = null;
  }

  /** Les sons qui ne dépendent pas d'une animation (celles-ci jouent les leurs : vol d'un dé, réaction d'une souris). */
  function sonEvenement(e) {
    const p = etat.partie;
    switch (e.type) {
      case "debut_partie": Son.jouer("debut"); break;
      case "debut_tour": Son.jouer("tour", { moi: estMoi(e.qui) }); break;
      case "melange": Son.jouer("melange"); break;
      case "relance": Son.jouer("relance"); break;
      case "ombrelle": Son.jouer("ombrelle"); break;
      case "refus": Son.jouer("refus"); break;
      case "momo": Son.jouer("momo"); break;
      case "vol": Son.jouer("vol"); break;
      case "pioche": if (e.goda) Son.jouer("goda"); break;
      case "victoire": {
        const g = p.joueurs[e.qui];
        Son.jouer(estMoi(e.qui) ? "victoire" : "defaite");
        Son.jouer("voix", { heros: g.heros, r: "victoire", decalage: 0.5 });
        break;
      }
    }
  }

  async function montrerCarteJouee(e, texte, gen) {
    Son.jouer("carte", { id: e.carte });
    const el = document.createElement("div");
    el.className = "carte-jouee";
    el.innerHTML = `<div class="cj-qui">${estMoi(e.qui) ? "Tu joues" : etatNom(e.qui) + " joue"}</div>${htmlGrandeCarte(e.carte)}<div class="cj-res">${texte}</div><small>Touche pour continuer</small>`;
    document.body.appendChild(el);
    let fini;
    const touche = new Promise((r) => (fini = r));
    el.addEventListener("click", () => fini());
    await Promise.race([attendre(estMoi(e.qui) ? 1800 : 2800, gen), touche]);
    el.classList.add("sort");
    await dormir(220);
    el.remove();
  }

  function duree(e, humain) {
    const base = {
      debut_partie: 900, manche: 0, debut_tour: 700, endormi: 1100, lancer: 1100, relance: 900, don: 650,
      ombrelle: 1300, refus: 1100, panier_prend: 600, pioche: 600, carte: 500, grignoter: 900, momo: 1000,
      vol: 1000, eventail: 1000, defausse: 400, fin_tour: 350, victoire: 600, melange: 600,
    }[e.type];
    return humain ? Math.min(base == null ? 300 : base, 450) : base == null ? 400 : base;
  }

  // ------------------------------------------------------------------ animations
  function ancre(cle) {
    if (cle === "panier") return document.getElementById("panier");
    if (cle === "pioche") return document.getElementById("pioche");
    return document.querySelector(`[data-joueur="${cle}"] .tete`);
  }
  function voler(de, vers, contenu, decalage) {
    const a = ancre(de), b = ancre(vers);
    if (!a || !b) return Promise.resolve();
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const el = document.createElement("div");
    el.className = "volant";
    el.innerHTML = contenu;
    const t = 26;
    el.style.left = ra.left + ra.width / 2 - t / 2 + "px";
    el.style.top = ra.top + ra.height / 2 - t / 2 + "px";
    document.body.appendChild(el);
    const dx = rb.left + rb.width / 2 - (ra.left + ra.width / 2);
    const dy = rb.top + rb.height / 2 - (ra.top + ra.height / 2);
    const ms = 560 * vitesse();
    const carte = contenu === SVG.dos;
    return new Promise((res) => {
      setTimeout(() => {
        Son.jouer("envol", { carte });
        const anim = el.animate(
          [
            { transform: "translate(0,0) scale(.6) rotate(0deg)", opacity: 0.2 },
            { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(1.35) rotate(200deg)`, opacity: 1, offset: 0.5 },
            { transform: `translate(${dx}px, ${dy}px) scale(.9) rotate(360deg)`, opacity: 1 },
          ],
          { duration: ms, easing: "ease-in-out" }
        );
        anim.onfinish = () => { Son.jouer("arrivee", { vers, carte }); el.remove(); b.classList.add("rebond"); setTimeout(() => b.classList.remove("rebond"), 400); res(); };
      }, decalage || 0);
    });
  }
  async function animer(e) {
    const de = SVG.de, dos = SVG.dos;
    const plusieurs = (n, a, b, c) => Promise.all(Array.from({ length: n }, (_, k) => voler(a, b, c, k * 140)));
    switch (e.type) {
      case "don": return voler(e.src, e.cible, de);
      case "panier_prend": return voler("panier", e.qui, de);
      case "refus": return voler(e.qui, e.vers != null ? e.vers : "panier", de);
      case "grignoter": return voler(e.qui, "panier", de);
      case "carte":
        if (e.carte === "onigiri" || e.carte === "bento") return plusieurs(e.n, e.qui, "panier", de);
        return;
      case "pioche": return plusieurs(Math.min(e.n, 3), "pioche", e.qui, dos);
      case "vol": return voler(e.cible, e.qui, dos);
      default: return;
    }
  }


  // ------------------------------------------------------------------ réactions des souris
  // Chaque souris réagit à ce qui lui arrive : une pose dessinée (img/poses/) + un mouvement CSS + une bulle.
  // Les réactions vivent dans etat.reactions (et non dans le DOM) pour survivre aux re-rendus :
  // le mouvement reprend là où il en était grâce à un animation-delay négatif.
  const POSES = ["reflechit", "content", "aie", "victoire", "defaite"];
  const BULLES = { reflechit: "…", content: "♪", donne: "", aie: "!", victoire: "★", defaite: "", dort: "" };
  const DUREES_REACTION = { content: 1500, donne: 700, aie: 1700 };
  const posesChargees = new Set();
  function prechargerPoses(joueurs) {
    for (const j of joueurs) {
      const im = HEROS[j.heros].image;
      if (posesChargees.has(im)) continue;
      posesChargees.add(im);
      for (const pose of POSES) new Image().src = `img/poses/${im}_${pose}.webp`;
    }
  }
  function reagir(idx, r) {
    if (idx == null || !etat.partie || !etat.partie.joueurs[idx]) return;
    const debut = Date.now();
    // plusieurs souris qui réagissent au même instant (Alerte au chat) : leurs cris s'enchaînent au lieu de se couvrir
    reagir.suite = debut - (reagir.dernier || 0) < 60 ? (reagir.suite || 0) + 1 : 0;
    reagir.dernier = debut;
    Son.jouer("voix", { heros: etat.partie.joueurs[idx].heros, r, decalage: reagir.suite * 0.13 });
    etat.reactions[idx] = { r, debut, fin: debut + (DUREES_REACTION[r] || 1500) * Math.max(vitesse(), 0.6) };
    const el = document.querySelector(`[data-joueur="${idx}"] .tete`);
    if (el) el.outerHTML = htmlTete(etat.partie.joueurs[idx]);
    clearTimeout(reagir.minuteurs[idx]);
    reagir.minuteurs[idx] = setTimeout(() => {
      const el2 = etat.partie && document.querySelector(`[data-joueur="${idx}"] .tete`);
      if (el2 && etat.partie.joueurs[idx]) el2.outerHTML = htmlTete(etat.partie.joueurs[idx]);
    }, etat.reactions[idx].fin - debut + 20);
  }
  reagir.minuteurs = {};
  function nouvellesReactions() {
    etat.reactions = {};
    if (etat.partie) prechargerPoses(etat.partie.joueurs);
  }
  /** La réaction du moment : passagère (événement récent), sinon celle qui découle de l'état de la partie. */
  function reactionDe(j) {
    const p = etat.partie, now = Date.now();
    if (p.gagnant) return { r: p.gagnant === j ? "victoire" : "defaite", debut: etat.reactions.finPartie || 0 };
    const t = etat.reactions[j.idx];
    if (t && now < t.fin) return t;
    if (j.passe) return { r: "dort", debut: 0 };
    if (p.actif === j && ["lancer", "offerts", "depense", "action"].includes(p.phase)) return { r: "reflechit", debut: 0 };
    return { r: "", debut: 0 };
  }
  function htmlTete(j, bouton) {
    const { r, debut } = reactionDe(j);
    const im = HEROS[j.heros].image;
    const pose = r === "donne" ? "content" : r;
    const avecPose = POSES.includes(pose);
    const delai = -((Date.now() - debut) % 600000);
    const badges = `${j.passe ? '<span class="badge dodo">💤</span>' : ""}${j.absent ? '<span class="badge-ia" title="Absent : l\'IA joue pour lui">IA</span>' : ""}`;
    const bulle = BULLES[r] ? `<span class="bulle">${BULLES[r]}</span>` : "";
    const interieur = `<span class="cadre"><img src="${tete(j.heros)}" alt="">${avecPose ? `<img class="pose" src="img/poses/${im}_${pose}.webp" alt="" onerror="this.remove()">` : ""}</span>${bulle}${r === "dort" ? '<span class="zz">z</span><span class="zz z2">z</span>' : ""}${badges}`;
    const cls = `tete ${r ? "r-" + r : ""}`;
    const style = `style="--dt:${delai}ms"`;
    return bouton
      ? `<button class="${cls}" ${style} data-act="info" data-j="${j.idx}">${interieur}</button>`
      : `<span class="${cls}" ${style}>${interieur}</span>`;
  }
  function reactionsEvenement(e) {
    const p = etat.partie;
    switch (e.type) {
      case "don": reagir(e.src, "donne"); break;
      case "ombrelle": reagir(e.qui, "content"); reagir(e.vers, "aie"); break;
      case "refus": reagir(e.qui, "content"); if (e.vers != null) reagir(e.vers, "aie"); break;
      case "panier_prend": reagir(e.qui, "aie"); break;
      case "pioche": case "momo": reagir(e.qui, "content"); break;
      case "vol": reagir(e.qui, "content"); reagir(e.cible, "aie"); break;
      case "endormi": reagir(e.qui, "dort"); break;
      case "victoire": etat.reactions.finPartie = Date.now(); break;
      case "carte":
        reagir(e.qui, "content");
        if (e.cible != null && e.carte !== "baluchon") reagir(e.cible, "aie");
        if (e.carte === "chat") p.adversaires(p.joueurs[e.qui]).forEach((a) => reagir(a.idx, "aie"));
        break;
    }
  }
  /** Après l'animation de vol d'un dé : celle qui le reçoit fait « aïe ». */
  function reactionsApres(e) {
    if (e.type === "don") reagir(e.cible, "aie");
  }

  // Bandeau d'annonce entre les adversaires et la table : il survit aux re-rendus jusqu'à expiration
  let toastMinuteur = null;
  function toast(html, classe) {
    etat.toast = { html, classe: classe || "", jusqua: Date.now() + 2600 * vitesse() + 800 };
    const z = document.getElementById("toast");
    if (z) z.innerHTML = htmlToast();
    clearTimeout(toastMinuteur);
    toastMinuteur = setTimeout(() => {
      const z2 = document.getElementById("toast");
      if (z2 && etat.toast && Date.now() >= etat.toast.jusqua) z2.innerHTML = "";
    }, etat.toast.jusqua - Date.now() + 20);
  }
  function htmlToast() {
    const t = etat.toast;
    if (!t || Date.now() > t.jusqua) return "";
    return `<div class="toast-in ${t.classe}">${t.html}</div>`;
  }

  // ------------------------------------------------------------------ conseils
  function texteConseil() {
    const p = etat.partie, j = etat.moi, q = etat.question && etat.question.q;
    if (!q) return null;
    const r = IA.conseil(p, j, q);
    const pourquoi = (idx) => {
      const m = Math.min(...p.adversaires(j).map((x) => x.des));
      return p.joueurs[idx].des === m ? " : c'est la souris qui a le moins de dés, donc la plus près de gagner." : ".";
    };
    switch (q.type) {
      case "lancer": return { texte: "Il n'y a rien à choisir : lance tes dés !", cible: "lancer" };
      case "bo":
        return r == null ? { texte: "Ton lancer me va bien : garde-le.", cible: "garder" } : { texte: `Relance ce ${p.faces[r] === "fromage" ? "fromage" : "dé"} : tu peux tomber sur un ${ico("offert")} et te débarrasser d'un dé.`, cible: "de" + r };
      case "cible":
        if (q.raison === "lanterne") return { texte: `Vise ${p.joueurs[r].nom} : c'est la main la plus fournie.`, cible: "j" + r };
        return { texte: `Choisis ${p.joueurs[r].nom}${pourquoi(r)}`, cible: "j" + r };
      case "action":
        if (r.type === "carte") {
          const c = CARTES[r.carte];
          const raison = {
            onigiri: "1 dé de moins pour toi.", omamori: "ton dernier dé part au panier, tu gagnes !", bento: "2 dés de moins pour toi !", baluchon: "1 dé de moins pour toi, 1 de plus pour un adversaire.",
            petard: "le meneur reprend un dé.", chat: "tout le monde reprend un dé, sauf toi.", sieste: "le meneur passe son tour.",
            lanterne: "une carte gratuite pour toi.", the: "2 cartes de plus pour la suite.", eventail: "tu relances tes fromages pour tenter un dé offert.",
          }[r.carte];
          return { texte: `Joue ${c.icone} ${c.nom} (${c.cout} ${ico("fromage")}) : ${raison}`, cible: "c" + r.carte };
        }
        if (r.type === "grignoter") return { texte: `Grignote : 3 ${ico("fromage")} pour jeter un de tes dés dans le panier.`, cible: "grignoter" };
        if (r.type === "kiko") return { texte: "Utilise ton pouvoir : une main bien remplie t'attend.", cible: "pouvoir" };
        if (r.type === "momo") return { texte: "Utilise ton pouvoir : la carte de la défausse vaut bien 1 fromage.", cible: "pouvoir" };
        return { texte: "Rien d'utile à faire avec ce qu'il te reste : termine ton tour.", cible: "fin" };
      case "ombrelle": return { texte: "Renvoie-le ! C'est à ça que sert le Retour à l'envoyeur.", cible: "oui" };
      case "taro": return r ? { texte: "Refuse-le : un dé de moins à porter.", cible: "oui" } : { texte: "Garde ton refus pour plus tard.", cible: "non" };
      case "goda": return r ? { texte: `Garde ${CARTES[q.cartes[0]].nom}.`, cible: "oui" } : { texte: "Glisse-la sous la pioche et tente la suivante.", cible: "non" };
      case "kiko": return { texte: `Prends ${CARTES[q.cartes[r]].nom}.`, cible: "o" + r };
      case "defausse": return { texte: `Défausse ${CARTES[j.main[r]].nom}, c'est ta carte la moins utile.`, cible: "o" + r };
    }
    return null;
  }

  function texteAide() {
    const p = etat.partie, j = etat.moi, q = etat.question && etat.question.q;
    const aide = etat.reglages.aide;
    if (!p) return "";
    if (!q) {
      if (p.actif && p.actif !== j) return `Tour de ${p.actif.nom}. ${p.actif.pseudo && p.actif.humain ? "Regarde son jeu." : `Regarde ce ${["kiko", "yuzu", "momo"].includes(p.actif.heros) ? "qu'elle" : "qu'il"} fait.`}`;
      return "…";
    }
    switch (q.type) {
      case "lancer":
        return aide
          ? `À toi ! Lance tes ${j.des} dés. ${ico("fromage")} = de quoi payer, ${ico("carte")} = une carte, ${ico("offert")} = un dé que tu donnes.`
          : `Lance tes ${j.des} dés.`;
      case "bo":
        return "Pouvoir de Bō : touche un dé pour le relancer, ou garde ton lancer.";
      case "cible": {
        const t = {
          offert: aide
            ? `${p.offertsRestants > 1 ? p.offertsRestants + " dés offerts" : "Un dé offert"} ${ico("offert")} : touche la souris qui le reçoit. Vise celle qui a le moins de dés.`
            : `Dé offert ${ico("offert")} : à qui le donnes-tu ?`,
          baluchon: "Refile-dé : touche la souris à qui tu donnes un dé.",
          petard: "Dé en plus : touche la souris qui prend 1 dé dans le panier.",
          sieste: "Sieste : touche la souris qui passera son prochain tour.",
          lanterne: "Chapardage : touche la souris à qui tu voles une carte.",
          kiko: "Pouvoir de Kiko : touche la souris dont tu veux voir la main.",
        }[q.raison];
        return t;
      }
      case "action": {
        const f = p.fromages;
        const jouables = q.actions.filter((a) => a.type !== "fin").length;
        if (!jouables) return f ? `Il te reste ${f} ${ico("fromage")} mais rien à acheter : termine ton tour.` : `Plus de ${ico("fromage")} : termine ton tour.`;
        return aide
          ? `Tu as ${f} ${ico("fromage")} à dépenser : touche une carte qui brille pour la jouer.${REGLES.grignoter ? ` Ou Grignote (${REGLES.grignoter} ${ico("fromage")} = 1 dé au panier).` : ""}`
          : `${f} ${ico("fromage")} à dépenser.`;
      }
      default:
        return "Fais ton choix ci-dessous.";
    }
  }

  // ------------------------------------------------------------------ rendu
  function rendre() {
    const s = window.scrollY;
    // un champ de saisie garde le focus et le curseur malgré le re-rendu
    const f = document.activeElement;
    const focus = f && f.id && f.tagName === "INPUT" ? { id: f.id, a: f.selectionStart, b: f.selectionEnd } : null;
    let html = "";
    if (etat.ecran === "accueil") html = htmlAccueil();
    else if (etat.ecran === "prep") html = htmlPrep();
    else if (etat.ecran === "multi") html = htmlMulti();
    else if (etat.ecran === "salon") html = htmlSalon();
    else html = htmlTable();
    if (etat.multi && etat.multi.alerte) html += `<div class="bandeau-reseau">${etat.multi.alerte}</div>`;
    if (etat.feuille) html += `<div class="voile" data-act="${etat.question && etat.feuille === feuilleQuestion ? "" : "fermer"}"></div><div class="feuille">${etat.feuille()}</div>`;
    app.innerHTML = html;
    if (focus) {
      const g = document.getElementById(focus.id);
      if (g) { g.focus(); try { g.setSelectionRange(focus.a, focus.b); } catch (e) { /* rien */ } }
    }
    majChrono();
    if (etat.ecran === "table") {
      const j = document.querySelector(".journal-liste");
      if (j) j.scrollTop = 0;
    }
    window.scrollTo(0, s);
  }

  function htmlAccueil() {
    return `<section class="ecran accueil">
      <img class="logo" src="img/logo.webp" alt="Nezumi">
      <p class="accroche">Lance tes dés, joue tes cartes,<br>et <b>débarrasse-toi de tous tes dés</b> avant les autres souris !</p>
      <div class="pile-boutons">
        <button class="btn principal" data-act="preparer">Jouer contre les souris</button>
        <button class="btn principal" data-act="multi">Jouer entre amis</button>
        ${salonARejoindre() ? `<button class="btn turquoise" data-act="revenir">Revenir dans le salon ${salonARejoindre().code}</button>` : ""}
        <button class="btn secondaire" data-act="regles">Comment jouer</button>
      </div>
      <button class="lien-partage" data-act="partage-appli">${ICONE_PARTAGE} Partager le jeu</button>
    </section>`;
  }

  // ------------------------------------------------------------------ partager l'appli (accueil)
  const URL_PUBLIQUE = "https://philbass.github.io/nezumi/";
  const ICONE_PARTAGE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12"/></svg>';
  let lienCopie = false;

  function feuillePartage() {
    return `<div class="partage">
      <h3>Fais découvrir Nezumi</h3>
      <p class="partage-txt">Fais scanner ce code à un ami : le jeu s'ouvre directement sur son téléphone, sans rien installer.</p>
      <div class="qr"><img src="img/qr_partage.svg" alt="QR code du lien vers Nezumi"><img class="qr-icone" src="img/icone.png" alt=""></div>
      <p class="partage-url">${URL_PUBLIQUE.replace("https://", "")}</p>
      <div class="pile-boutons">
        ${navigator.share ? `<button class="btn principal" data-act="envoyer-lien">${ICONE_PARTAGE} Envoyer le lien</button>` : ""}
        <button class="btn ${navigator.share ? "secondaire" : "principal"}" data-act="copier-lien">${lienCopie ? "Lien copié ✓" : "Copier le lien"}</button>
        <button class="btn secondaire" data-act="fermer">Fermer</button>
      </div>
    </div>`;
  }

  async function envoyerLienAppli() {
    try {
      await navigator.share({ title: "Nezumi", text: "Viens jouer à Nezumi, le jeu de dés des souris ! 🐭🎲", url: URL_PUBLIQUE });
    } catch (e) { /* partage annulé */ }
  }

  async function copierLienAppli() {
    try { await navigator.clipboard.writeText(URL_PUBLIQUE); }
    catch (e) {
      // vieux navigateurs : sélection d'un champ caché
      const t = document.createElement("textarea");
      t.value = URL_PUBLIQUE; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); } catch (e2) { /* rien */ }
      t.remove();
    }
    lienCopie = true;
    rendre();
  }

  function tuileHeros(h, opts) {
    const H = HEROS[h];
    return `<button class="tuile ${opts.choisi ? "choisie" : ""} ${opts.grise ? "grise" : ""}" data-act="${opts.act}" data-h="${h}">
      <img src="${tete(h)}" alt=""><span class="t-nom">${H.nom}</span><span class="t-niveau">${etoiles(H.niveau)}</span>
      ${opts.choisi && opts.act === "adv" ? '<span class="coche">✓</span>' : ""}</button>`;
  }

  function htmlPrep() {
    const r = etat.reglages;
    const H = HEROS[r.moi];
    const autres = ORDRE_HEROS.filter((h) => h !== r.moi);
    return `<section class="ecran prep">
      <header class="entete"><button class="rond" data-act="accueil" aria-label="Retour">‹</button><h2>Nouvelle partie</h2></header>
      <h3>Ta souris</h3>
      <div class="grille">${ORDRE_HEROS.map((h) => tuileHeros(h, { choisi: h === r.moi, act: "moi" })).join("")}</div>
      <div class="pouvoir-box"><b>${H.nom}, ${H.titre}</b><br>${symboles(H.pouvoir)}</div>
      <h3>Tes adversaires <small>${r.adv.length} sur 5</small></h3>
      <div class="grille">${autres.map((h) => tuileHeros(h, { choisi: r.adv.includes(h), act: "adv" })).join("")}</div>
      <p class="astuce">Première partie ? Prends juste <b>Momo</b> (★, débutante) ou Momo et Taro : c'est plus calme pour apprendre.</p>
      <div class="options">
        <label class="ligne-option"><span>Aide et conseils pendant la partie</span><input type="checkbox" data-act="aide" ${r.aide ? "checked" : ""}></label>
        <div class="ligne-option"><span>Vitesse des souris IA</span>
          <span class="segment"><button class="${r.vitesse !== "rapide" ? "on" : ""}" data-act="vitesse" data-v="normal">Tranquille</button><button class="${r.vitesse === "rapide" ? "on" : ""}" data-act="vitesse" data-v="rapide">Rapide</button></span>
        </div>
      </div>
      <button class="btn principal large" data-act="jouer" ${r.adv.length ? "" : "disabled"}>C'est parti !</button>
    </section>`;
  }

  function htmlDe(face, classes, attrs) {
    return `<div class="de f-${face} ${classes || ""}" ${attrs || ""}>${SVG[face]}</div>`;
  }

  // Effet d'une carte en image (pictogramme), affiché sur chaque carte sous son nom
  const D = () => `<i class="p-de">${SVG.de}</i>`, DOS = () => `<i class="p-de">${SVG.dos}</i>`, FRO = () => `<i class="p-de">${SVG.fromage}</i>`;
  const SOURIS = '<i class="p-souris">🐭</i>', PANIER = '<i class="p-panier">🧺</i>', F = '<i class="p-fl">→</i>';
  const EFFETS = {
    onigiri: { picto: () => `${D()}${F}${PANIER}` },
    bento: { picto: () => `${D()}${D()}${F}${PANIER}` },
    baluchon: { picto: () => `${D()}${F}${SOURIS}` },
    petard: { picto: () => `${PANIER}${F}${D()}${SOURIS}` },
    chat: { picto: () => `${PANIER}${F}${D()}<b>tous</b>` },
    sieste: { picto: () => `${SOURIS}<i class="p-fl">💤</i>` },
    lanterne: { picto: () => `${SOURIS}${DOS()}${F}<b>toi</b>` },
    the: { picto: () => `<b>+</b>${DOS()}${DOS()}` },
    eventail: { picto: () => `<i class="p-fl">↻</i>${FRO()}${FRO()}${FRO()}` },
    ombrelle: { picto: () => `${D()}<i class="p-fl">↩</i>${SOURIS}` },
    omamori: { picto: () => `<b>1</b>${D()}${F}${PANIER}` },
  };

  function htmlCarte(id, o) {
    const c = CARTES[id];
    o = o || {};
    return `<button class="carte fam-${c.famille} ${o.jouable ? "jouable" : ""} ${o.conseil ? "conseille" : ""} ${o.petite ? "petite" : ""}" data-act="${o.act || "carte"}" data-i="${o.i != null ? o.i : ""}" data-id="${id}">
      <span class="c-cout">${c.reaction ? "☂" : c.cout}</span>${c.reaction ? "" : `<span class="c-fro">${SVG.fromage}</span>`}
      <span class="c-ill"><span class="c-ico">${c.icone}</span><span class="c-jp">${c.jp}</span></span><span class="c-nom">${c.nom}</span>
      <span class="c-picto">${EFFETS[id].picto()}</span></button>`;
  }

  function petitsDes(n) {
    if (n > 8) return `${SVG.de}<span class="x">×${n}</span>`;
    return Array.from({ length: n }, () => SVG.de).join("");
  }

  function htmlTable() {
    const p = etat.partie, moi = etat.moi;
    const q = etat.question && etat.question.q;
    const cs = etat.conseil && etat.conseil.cible;
    const ciblage = q && q.type === "cible";
    const advs = p.joueurs.filter((j) => j !== moi);

    const htmlAdv = advs.map((j) => {
      const ciblable = ciblage && q.options.includes(j.idx);
      const H = HEROS[j.heros];
      return `<button class="adv ${p.actif === j ? "actif" : ""} ${ciblable ? "ciblable" : ""} ${cs === "j" + j.idx ? "conseille" : ""}" data-act="${ciblable ? "cible" : "info"}" data-joueur="${j.idx}">
        ${htmlTete(j)}
        <span class="a-nom">${j.nom}</span>${j.pseudo && j.humain ? `<span class="a-pseudo">${H.nom}</span>` : ""}
        <span class="a-cpt"><span class="cpt-de">${SVG.de}<b>${j.des}</b></span><span class="cpt-carte">${SVG.dos}<b>${j.main.length}</b></span></span>
      </button>`;
    }).join("");

    // plateau : lancer en cours
    let plateau = "";
    const actif = p.actif;
    if (etat.facesEventail) {
      plateau = etat.facesEventail.map((f) => htmlDe(etat.roulement ? "fromage" : f, etat.roulement ? "roule" : "")).join("");
    } else if (p.faces.length && actif) {
      const restants = p.phase === "offerts" ? p.offertsRestants : 0;
      let offertVus = 0;
      const nOffert = p.faces.filter((f) => f === "offert").length;
      // fromages déjà dépensés : grisés, dans l'ordre (en fin de tour, ceux qui restent sont perdus)
      const nFromage = p.faces.filter((f) => f === "fromage").length;
      const depenses = p.phase === "fin" ? nFromage : p.phase === "depense" ? Math.max(0, nFromage - p.fromages) : 0;
      let fromagesVus = 0;
      plateau = p.faces.map((f, i) => {
        let cls = etat.roulement ? "roule" : "";
        if (f === "offert") {
          offertVus++;
          if (["pioche", "depense", "fin"].includes(p.phase) || (p.phase === "offerts" && offertVus <= nOffert - restants)) cls += " utilise";
          else if (p.phase === "offerts") cls += " a-donner";
        }
        if (f === "carte" && ["depense", "fin"].includes(p.phase)) cls += " utilise";
        if (f === "fromage" && ++fromagesVus <= depenses) cls += " utilise";
        const boChoix = q && q.type === "bo";
        if (boChoix) cls += " choisissable";
        if (cs === "de" + i) cls += " conseille";
        const face = etat.roulement ? REGLES.faces[(i * 7 + Date.now()) % 6] : f;
        return htmlDe(face, cls, boChoix ? `data-act="bo" data-i="${i}"` : "");
      }).join("");
    } else if (actif && actif.passe === false && p.phase === "lancer") {
      plateau = `<span class="plateau-vide">${actif === moi ? "Tes dés t'attendent" : actif.nom + " va lancer…"}</span>`;
    } else {
      plateau = `<span class="plateau-vide">${actif ? "" : "La partie va commencer"}</span>`;
    }
    const titrePlateau = actif ? (actif === moi ? "Ton lancer" : `Lancer de ${actif.nom}`) : "";
    const dessus = p.defausse[p.defausse.length - 1];

    // budget
    const budget = p.phase === "depense" && actif
      ? `<div class="budget ${actif === moi ? "perso" : ""}">${SVG.fromage}<b>${p.fromages}</b><span>${actif === moi ? "à dépenser" : "pour " + actif.nom}</span></div>`
      : "";

    // ma main
    const jouables = q && q.type === "action" ? new Set(q.actions.filter((a) => a.type === "carte").map((a) => a.carte)) : new Set();
    const main = moi.main.length
      ? moi.main.map((id, i) => htmlCarte(id, { jouable: jouables.has(id), conseil: cs === "c" + id && moi.main.indexOf(id) === i, i })).join("")
      : '<span class="main-vide">Pas de carte en main. Un ' + ico("carte") + " sur tes dés te fera piocher.</span>";

    // boutons
    let boutons = "";
    if (q && q.type === "lancer") {
      boutons = `<button class="btn principal large ${cs === "lancer" ? "conseille" : ""}" data-act="lancer">Lancer mes ${pluriel(moi.des, "dé")}</button>`;
    } else if (q && q.type === "bo") {
      boutons = `<button class="btn secondaire large ${cs === "garder" ? "conseille" : ""}" data-act="garder">Garder ce lancer</button>`;
    } else if (q && q.type === "action") {
      const gr = q.actions.some((a) => a.type === "grignoter");
      const pv = q.actions.find((a) => a.type === "kiko" || a.type === "momo");
      const rien = q.actions.length === 1;
      boutons = `${REGLES.grignoter ? `<button class="btn ${gr ? "jaune" : "secondaire"} ${cs === "grignoter" ? "conseille" : ""}" data-act="grignoter" ${gr ? "" : "disabled"}>Grignoter <small>${REGLES.grignoter} ${SVG.fromage}</small></button>` : ""}
        ${pv ? `<button class="btn turquoise ${cs === "pouvoir" ? "conseille" : ""}" data-act="pouvoir">${pv.type === "kiko" ? "Voler une carte" : `Prendre la défausse <small>1 ${SVG.fromage}</small>`}</button>` : ""}
        <button class="btn ${rien ? "principal" : "secondaire"} ${cs === "fin" ? "conseille" : ""}" data-act="fin">Finir mon tour</button>`;
    } else {
      boutons = `<span class="attente">${actif && actif !== moi ? `${actif.nom} joue…` : ""}</span>`;
    }

    const conseilDispo = q && etat.reglages.aide && !etat.conseil && etat.feuille !== feuilleQuestion;
    const texte = etat.conseil ? etat.conseil.texte : texteAide();
    const Hm = HEROS[moi.heros];

    return `<section class="ecran table">
      <header class="barre">
        <span class="manche">Manche ${p.manche || 1}</span>
        <span class="but">But : <b>0</b> ${SVG.de}</span>
        <span class="barre-btns">
          <button class="rond" data-act="son" aria-label="${etat.reglages.son !== false ? "Couper le son" : "Remettre le son"}">${etat.reglages.son !== false ? "🔊" : "🔇"}</button>
          <button class="rond" data-act="journal" aria-label="Journal">📜</button>
          <button class="rond" data-act="regles" aria-label="Règles">?</button>
          <button class="rond" data-act="menu" aria-label="Menu">⚙</button>
        </span>
      </header>
      <div class="adversaires n${advs.length}">${htmlAdv}</div>
      <div id="toast" class="toast" aria-live="polite">${ciblage ? `<div class="toast-in cible">Touche une souris</div>` : htmlToast()}</div>
      <div class="tapis">
        <div class="zone" id="panier" data-act="info-panier"><span class="panier">🧺</span><small>Panier</small></div>
        <div class="plateau"><small>${titrePlateau}</small><div class="des">${plateau}</div>${budget}</div>
        <div class="zone" id="pioche" data-act="info-pioche"><span class="pile">${SVG.dos}<b>${p.pioche.length}</b></span><small>Pioche</small>
          ${dessus ? `<span class="dessus" title="Défausse">${CARTES[dessus].icone}</span>` : ""}</div>
      </div>
      <div class="coach ${etat.conseil ? "avec-conseil" : ""}">
        <span class="coach-ico">${etat.conseil ? "💡" : "🏮"}</span><p>${texte}</p>${etat.limite && q ? '<span class="chrono"></span>' : ""}
        ${conseilDispo ? '<button class="btn mini" data-act="conseil">💡 Conseil</button>' : ""}
      </div>
      <div class="zone-moi ${actif === moi ? "actif" : ""}" data-joueur="${moi.idx}">
        <div class="moi-haut">
          ${htmlTete(moi, true)}
          <div class="moi-info">
            <span class="moi-nom">Toi · ${Hm.nom}</span>
            <span class="mes-des">${petitsDes(moi.des)}</span>
          </div>
          <div class="moi-compte"><b>${moi.des}</b><small>${moi.des > 1 ? "dés" : "dé"}</small></div>
        </div>
        <div class="main">${main}</div>
        <div class="actions">${boutons}</div>
      </div>
    </section>`;
  }

  // ------------------------------------------------------------------ feuilles (panneaux du bas)
  function feuilleQuestion() {
    const p = etat.partie, moi = etat.moi;
    const q = etat.question && etat.question.q;
    if (!q) return "";
    const cs = etat.conseil && etat.conseil.cible;
    const conseil = etat.reglages.aide
      ? etat.conseil ? `<p class="conseil-txt">💡 ${etat.conseil.texte}</p>` : '<button class="btn mini" data-act="conseil">💡 Conseil</button>'
      : "";
    const chrono = etat.limite ? '<span class="chrono chrono-feuille"></span>' : "";
    const choixCartes = (cartes) => `<div class="rangee-cartes">${cartes.map((id, i) => htmlCarte(id, { act: "option", i, jouable: true, conseil: cs === "o" + i })).join("")}</div>`;
    switch (q.type) {
      case "ombrelle":
        return `<h3>${p.joueurs[q.src].nom} te donne un dé !</h3>
          <p>Tu as un <b>Retour à l'envoyeur ☂️</b> : tu peux le lui renvoyer tout de suite.</p>
          <div class="pile-boutons"><button class="btn principal ${cs === "oui" ? "conseille" : ""}" data-act="option" data-v="1">☂️ Renvoyer le dé</button>
          <button class="btn secondaire" data-act="option" data-v="0">Garder le dé et la carte</button></div>${conseil}${chrono}`;
      case "taro":
        return `<h3>${q.origine === "don" ? "On te donne un dé" : "Tu dois prendre un dé dans le panier"}</h3>
          <p>Pouvoir de Taro : refuse-le et il ${q.origine === "don" ? "repart chez celle ou celui qui te l'a donné" : "reste au panier"}. Il te reste <b>${pluriel(moi.refus, "refus")}</b> pour toute la partie.</p>
          <div class="pile-boutons"><button class="btn principal ${cs === "oui" ? "conseille" : ""}" data-act="option" data-v="1">Refuser le dé</button>
          <button class="btn secondaire ${cs === "non" ? "conseille" : ""}" data-act="option" data-v="0">Accepter</button></div>${conseil}${chrono}`;
      case "goda":
        return `<h3>Pouvoir de Gōda</h3><p>Voici la carte du dessus de la pioche. Garde-la, ou glisse-la sous la pioche et prends la suivante sans la voir.</p>
          <div class="rangee-cartes">${htmlCarte(q.cartes[0], {})}</div>
          <div class="pile-boutons"><button class="btn principal ${cs === "oui" ? "conseille" : ""}" data-act="option" data-v="1">Garder cette carte</button>
          <button class="btn secondaire ${cs === "non" ? "conseille" : ""}" data-act="option" data-v="0">Prendre la suivante</button></div>${conseil}${chrono}`;
      case "kiko":
        return `<h3>Main de ${p.joueurs[q.cible].nom}</h3><p>Prends la carte de ton choix (un Dernier dé ne peut pas être volé).</p>${choixCartes(q.cartes)}${conseil}${chrono}`;
      case "defausse":
        return `<h3>Trop de cartes</h3><p>Tu as ${moi.main.length} cartes, 6 au maximum. Touche une carte à défausser${q.trop > 1 ? ` (encore ${q.trop})` : ""}.</p>${choixCartes(moi.main)}${conseil}${chrono}`;
    }
    return "";
  }

  let carteVue = null;
  function feuilleCarte() {
    const p = etat.partie, moi = etat.moi;
    const { id, i } = carteVue;
    const c = CARTES[id];
    const q = etat.question && etat.question.q;
    let bas = "";
    if (q && q.type === "action") {
      const v = p.peutJouer(moi, id);
      bas = v.ok
        ? `<button class="btn principal large" data-act="jouer-carte" data-i="${i}" data-id="${id}">Jouer ${c.nom} <small>${c.cout} ${SVG.fromage}</small></button>`
        : `<p class="raison">${symboles(v.raison)}</p>`;
    } else if (c.reaction) {
      bas = `<p class="raison">Elle se déclenche toute seule : quand une souris te donne un dé, on te propose de la jouer.</p>`;
    } else {
      bas = `<p class="raison">Tu pourras la jouer pendant ton tour, avec tes ${ico("fromage")}.</p>`;
    }
    return `${htmlGrandeCarte(id)}
      <div class="effet-detail"><b>Ce qui va se passer</b><p>${prevision(id)}</p></div>
      ${bas}<button class="btn secondaire" data-act="fermer">Fermer</button>`;
  }

  function htmlGrandeCarte(id) {
    const c = CARTES[id];
    return `<div class="grande-carte fam-${c.famille}"><span class="c-cout">${c.reaction ? "☂" : c.cout}</span>${c.reaction ? "" : `<span class="c-fro">${SVG.fromage}</span>`}
      <span class="c-ill"><span class="c-ico">${c.icone}</span><span class="c-jp">${c.jp} <span lang="ja">${c.kana}</span></span></span><span class="c-nom">${c.nom}</span><span class="c-fam">${FAMILLES[c.famille]}</span>
      <span class="c-picto">${EFFETS[id].picto()}</span><span class="c-txt">${c.texte}</span></div>`;
  }

  /** L'effet de la carte, avec les chiffres de la partie en cours. */
  function prevision(id) {
    const p = etat.partie, moi = etat.moi;
    const advs = p ? p.adversaires(moi) : [];
    const m = advs.length ? Math.min(...advs.map((a) => a.des)) : 0;
    const meneurs = advs.filter((a) => a.des === m).map((a) => a.nom).join(" ou ");
    const conseilMeneur = advs.length ? ` La souris la plus près de gagner : <b>${meneurs}</b> (${pluriel(m, "dé")}).` : "";
    const n = p ? moi.des : 5;
    switch (id) {
      case "onigiri": return `Un de tes dés part dans le panier : tu passes de <b>${n} à ${Math.max(0, n - 1)} ${n - 1 > 1 ? "dés" : "dé"}</b>.${n === 1 ? " Plus de dé : tu gagnes !" : ""}`;
      case "bento": return `Deux de tes dés partent dans le panier : tu passes de <b>${n} à ${Math.max(0, n - 2)} ${n - 2 > 1 ? "dés" : "dé"}</b>.${n <= 2 ? " Plus de dé : tu gagnes !" : ""}`;
      case "baluchon": return `Tu choisis une souris et tu lui donnes un de tes dés : tu passes de <b>${n} à ${n - 1}</b>, elle en a un de plus. Attention, si elle a un Retour à l'envoyeur, elle peut te le renvoyer.${conseilMeneur}`;
      case "petard": return `Tu choisis une souris : elle prend <b>1 dé dans le panier</b> et s'éloigne de la victoire. Toi, tu ne bouges pas.${conseilMeneur}`;
      case "chat": return `${advs.length ? advs.map((a) => a.nom).join(", ") : "Chaque adversaire"} : chacun prend <b>1 dé dans le panier</b>. La carte la plus chère, mais elle ralentit tout le monde d'un coup.`;
      case "sieste": return `Tu choisis une souris : à son prochain tour, elle <b>ne lance pas ses dés</b> et ne fait rien.${conseilMeneur}`;
      case "lanterne": return "Tu choisis une souris et tu lui prends <b>une carte au hasard</b> (jamais un Dernier dé). Elle va dans ta main.";
      case "the": return "Tu pioches <b>2 cartes</b>. Utile quand tu n'as rien de bon en main.";
      case "eventail": {
        const k = p ? Math.min(3, Math.max(0, p.fromages - 1)) : 3;
        return `Tu relances <b>${pluriel(k, "fromage")}</b> pas encore dépensés. Selon les nouvelles faces : ${ico("offert")} tu donnes le dé, ${ico("carte")} tu pioches, ${ico("fromage")} tu as encore de quoi payer. Un pari pour tenter des dés offerts.`;
      }
      case "omamori": return p && n > 1
        ? `Le porte-bonheur de la fin : gratuite, elle ne se joue que quand il ne te reste <b>qu'un seul dé</b>. Tu le jettes au panier et tu gagnes, le Retour à l'envoyeur ne peut rien contre elle, et personne ne peut te la voler. Tu as encore ${n} dés : garde-la.`
        : "Le porte-bonheur de la fin : gratuite, elle ne se joue que quand il ne te reste <b>qu'un seul dé</b>. Tu le jettes au panier et tu gagnes, le Retour à l'envoyeur ne peut rien contre elle, et personne ne peut te la voler.";
      case "ombrelle": return "Elle ne se joue pas pendant ton tour. Quand une souris <b>te donne un dé</b> (dé offert ou Refile-dé), le jeu te propose de le lui renvoyer.";
    }
    return "";
  }

  let joueurVu = null;
  function feuilleJoueur() {
    const j = etat.partie.joueurs[joueurVu];
    const H = HEROS[j.heros];
    const moi = j === etat.moi;
    const etatPouvoir = j.heros === "taro" ? ` Il reste ${pluriel(j.refus, "refus")}.` : j.heros === "kiko" ? (j.pouvoirUtilise ? " Déjà utilisé." : " Pas encore utilisé.") : "";
    return `<div class="fiche">
      <img src="img/${H.image}.webp" alt="">
      <div><h3>${moi ? "Toi : " : j.pseudo && j.humain ? `${j.nom} : ` : ""}${H.nom}, ${H.titre}</h3>
      <p class="niveau">${etoiles(H.niveau)}</p>
      <p><b>Pouvoir :</b> ${symboles(H.pouvoir)}${etatPouvoir}</p>
      ${moi ? "" : `<p><b>Style :</b> ${H.style}</p>`}
      <p>${SVG.de} ${pluriel(j.des, "dé")} · ${SVG.dos} ${pluriel(j.main.length, "carte")}${j.passe ? " · 💤 dort au prochain tour" : ""}</p></div></div>
      <button class="btn secondaire" data-act="fermer">Fermer</button>`;
  }

  function feuilleTexte(titre, corps) {
    return () => `<h3>${titre}</h3><p>${corps}</p><button class="btn secondaire" data-act="fermer">Fermer</button>`;
  }

  function feuilleJournal() {
    const lignes = etat.journal.slice().reverse().map((l) => `<li class="${l.moi ? "perso" : ""}"><span class="j-m">M${l.manche || 1}</span>${l.texte}</li>`).join("");
    return `<h3>Journal de la partie</h3><ol class="journal-liste">${lignes}</ol><button class="btn secondaire" data-act="fermer">Fermer</button>`;
  }

  function feuilleMenu() {
    return `<h3>Pause</h3><div class="pile-boutons">
      <button class="btn principal" data-act="fermer">Reprendre</button>
      <button class="btn secondaire" data-act="regles">Comment jouer</button>
      <label class="ligne-option"><span>Sons</span><input type="checkbox" data-act="son" ${etat.reglages.son !== false ? "checked" : ""}></label>
      <label class="ligne-option"><span>Aide et conseils</span><input type="checkbox" data-act="aide" ${etat.reglages.aide ? "checked" : ""}></label>
      <div class="ligne-option"><span>Vitesse des IA</span><span class="segment"><button class="${etat.reglages.vitesse !== "rapide" ? "on" : ""}" data-act="vitesse" data-v="normal">Tranquille</button><button class="${etat.reglages.vitesse === "rapide" ? "on" : ""}" data-act="vitesse" data-v="rapide">Rapide</button></span></div>
      ${etat.multi
        ? etat.multi.role === "hote"
          ? '<button class="btn secondaire" data-act="quitter-multi">Arrêter la partie pour tout le monde</button>'
          : '<button class="btn secondaire" data-act="quitter-multi">Quitter (une souris IA te remplace)</button>'
        : '<button class="btn secondaire" data-act="recommencer">Recommencer la partie</button><button class="btn secondaire" data-act="quitter">Quitter la partie</button>'}</div>`;
  }

  function feuilleVictoire() {
    const p = etat.partie, g = p.gagnant;
    const H = HEROS[g.heros];
    const gagne = g === etat.moi;
    return `<div class="victoire ${gagne ? "gagne" : ""}">
      <div class="v-souris"><img class="v-gagnant" src="img/poses/${H.image}_victoire.webp" alt="" onerror="this.onerror=null;this.src='img/${H.image}_tete.webp'">${gagne ? "" : `<img class="v-moi" src="img/poses/${HEROS[etat.moi.heros].image}_defaite.webp" alt="" onerror="this.remove()">`}</div>
      <h2>${gagne ? "Tu as gagné !" : `${g.nom} gagne !`}</h2>
      <p>${gagne ? `Plus un seul dé en ${pluriel(p.manche, "manche")}. Bravo !` : `${g.nom} ${g.pseudo && g.humain ? `(${H.nom}) n'a plus aucun dé après` : `s'est débarrassé${["kiko", "yuzu", "momo"].includes(g.heros) ? "e" : ""} de tous ses dés en`} ${pluriel(p.manche, "manche")}. Il te restait ${pluriel(etat.moi.des, "dé")}.`}</p>
      ${etat.multi
        ? `<div class="pile-boutons"><button class="btn principal" data-act="retour-salon">${etat.multi.role === "hote" ? "Rejouer (retour au salon)" : "Retour au salon"}</button>
          <button class="btn secondaire" data-act="journal">Revoir le journal</button>
          <button class="btn secondaire" data-act="quitter-multi">Quitter le salon</button></div></div>`
        : `<div class="pile-boutons"><button class="btn principal" data-act="recommencer">Rejouer</button>
      <button class="btn secondaire" data-act="preparer">Changer de souris</button>
      <button class="btn secondaire" data-act="journal">Revoir le journal</button>
      <button class="btn secondaire" data-act="quitter">Terminé, retour à l'accueil</button></div></div>`}`;
  }

  // ------------------------------------------------------------------ comment jouer (diapos)
  const DIAPOS = [
    {
      titre: "Le but",
      corps: () => `<div class="illu">${petitsDes(REGLES.desDepart)}<span class="fleche">→</span><b class="zero">0</b></div>
        <p>Chaque souris commence avec <b>${REGLES.desDepart} dés</b> et <b>${REGLES.mainDepart} cartes</b>.</p>
        <p><b>La première souris qui n'a plus aucun dé gagne.</b> Un peu comme vider sa main au Uno, mais avec des dés.</p>`,
    },
    {
      titre: "Ton tour : lance tes dés",
      corps: () => `<p>À ton tour, tu lances <b>tous</b> tes dés. Chaque dé a 3 symboles :</p>
        <ul class="faces">
          <li>${htmlDe("offert")}<span><b>Dé offert</b> (2 faces sur 6) : tu <b>donnes ce dé</b> à la souris de ton choix. Un dé de moins pour toi !</span></li>
          <li>${htmlDe("carte")}<span><b>Carte</b> (1 face) : tu <b>pioches</b> une carte.</span></li>
          <li>${htmlDe("fromage")}<span><b>Fromage</b> (3 faces) : c'est <b>ton argent</b> pour ce tour.</span></li>
        </ul>`,
    },
    {
      titre: "Dépense tes fromages",
      corps: () => `<p>Additionne tes ${ico("fromage")}. Avec ce budget, dans l'ordre que tu veux :</p>
        <ul class="puces"><li><b>Joue des cartes</b> de ta main : leur prix est le chiffre rouge.</li>
        ${REGLES.grignoter ? `<li><b>Grignote</b> (une fois par tour) : ${REGLES.grignoter} ${ico("fromage")} pour jeter 1 de tes dés dans le <b>panier</b>.</li>` : ""}</ul>
        <p>Les fromages que tu ne dépenses pas sont <b>perdus</b> à la fin du tour.</p>
        <p class="note">Le panier, au milieu de la table, contient des dés qui ne sont à personne. Y jeter un dé, c'est s'en débarrasser pour de bon.</p>`,
    },
    {
      titre: "Les cartes",
      corps: () => `<p>Trois familles :</p>
        <ul class="puces"><li class="fam-delester"><b>Se délester</b> : Croque-dé, Double croque, Refile-dé, Dernier dé. Tu te débarrasses de dés.</li>
        <li class="fam-gener"><b>Gêner</b> : Dé en plus, Alerte au chat, Sieste, Chapardage. Tu ralentis la souris en tête.</li>
        <li class="fam-organiser"><b>S'organiser</b> : Double pioche, Relance, Retour à l'envoyeur.</li></ul>
        <p><b>Le Retour à l'envoyeur ☂️</b> est spécial : quand une souris te donne un dé, tu peux le lui renvoyer, même hors de ton tour. Le jeu te la propose au bon moment.</p>`,
    },
    {
      titre: "Les 11 cartes",
      corps: () => `<p>Touche une carte pendant la partie pour relire son effet.</p><ul class="catalogue">${Object.keys(CARTES).map((id) => `<li>${htmlCarte(id, { act: "rien" })}<span><b>${CARTES[id].nom}</b> · ${CARTES[id].reaction ? "gratuite" : CARTES[id].cout + " " + ico("fromage")}<br>${previsionGenerique(id)}</span></li>`).join("")}</ul>`,
    },
    {
      titre: "Les souris et leurs pouvoirs",
      corps: () => `<ul class="liste-souris">${ORDRE_HEROS.map((h) => `<li><img src="${tete(h)}" alt=""><span><b>${HEROS[h].nom}</b> <span class="niveau">${etoiles(HEROS[h].niveau)}</span><br>${symboles(HEROS[h].pouvoir)}</span></li>`).join("")}</ul>`,
    },
    {
      titre: "Astuces pour commencer",
      corps: () => `<ul class="puces"><li>Donne tes dés offerts à la souris qui a <b>le moins de dés</b> : c'est elle qui va gagner.</li>
        <li>Les cartes qui jettent des dés au panier (Croque-dé, Double croque) sont les plus utiles.</li>
        <li>Garde un <b>Retour à l'envoyeur</b> : il peut empêcher une souris de gagner en lui renvoyant son dernier dé.</li>
        <li>Pendant la partie, le bouton <b>💡 Conseil</b> te dit ce que jouerait une souris expérimentée.</li>
        <li>Touche une carte ou une souris pour lire ce qu'elle fait.</li></ul>`,
    },
  ];

  function previsionGenerique(id) {
    const p = etat.partie;
    etat.partie = null; // explications sans les chiffres d'une partie
    try { return prevision(id).replace(/ La souris la plus près.*$/, ""); } finally { etat.partie = p; }
  }

  function feuilleRegles() {
    const k = etat.regleIdx;
    const d = DIAPOS[k];
    const dernier = k === DIAPOS.length - 1;
    return `<div class="regles">
      <div class="points">${DIAPOS.map((_, i) => `<span class="${i === k ? "on" : ""}"></span>`).join("")}</div>
      <h3>${d.titre}</h3><div class="diapo">${d.corps()}</div>
      <div class="nav-regles">
        <button class="btn secondaire" data-act="diapo" data-d="-1" ${k === 0 ? "disabled" : ""}>Précédent</button>
        ${dernier ? `<button class="btn principal" data-act="fin-regles">${etat.ecran === "table" ? "Retour à la partie" : "J'ai compris"}</button>` : `<button class="btn principal" data-act="diapo" data-d="1">Suivant</button>`}
      </div></div>`;
  }

  // ------------------------------------------------------------------ clics
  app.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-act]");
    if (!el || el.disabled) return;
    const act = el.dataset.act;
    const r = etat.reglages;
    const q = etat.question && etat.question.q;
    const rep = etat.question && etat.question.repondre;
    if (clicMulti(act, el)) return;
    switch (act) {
      case "": return;
      case "accueil": etat.ecran = "accueil"; etat.feuille = null; break;
      case "preparer": etat.gen++; etat.ecran = "prep"; etat.feuille = null; etat.question = null; break;
      case "regles": etat.regleIdx = 0; etat.feuille = feuilleRegles; break;
      case "partage-appli": lienCopie = false; etat.feuille = feuillePartage; break;
      case "envoyer-lien": envoyerLienAppli(); return;
      case "copier-lien": copierLienAppli(); return;
      case "diapo": etat.regleIdx = Math.max(0, Math.min(DIAPOS.length - 1, etat.regleIdx + Number(el.dataset.d))); break;
      case "fin-regles":
      case "fermer":
        etat.feuille = etat.partie && etat.partie.phase === "finie" && etat.ecran === "table" ? feuilleVictoire : etat.question && feuilleQuestionActive() ? feuilleQuestion : null;
        break;
      case "moi":
        r.moi = el.dataset.h;
        r.adv = r.adv.filter((h) => h !== r.moi);
        if (!r.adv.length) r.adv = [r.moi === "momo" ? "taro" : "momo"];
        sauver();
        break;
      case "adv": {
        const h = el.dataset.h;
        r.adv = r.adv.includes(h) ? r.adv.filter((x) => x !== h) : ORDRE_HEROS.filter((x) => x === h || r.adv.includes(x));
        sauver();
        break;
      }
      case "aide": r.aide = el.checked; sauver(); break;
      case "son":
        r.son = el.type === "checkbox" ? el.checked : r.son === false;
        Son.regler(r.son);
        Son.jouer("clic");
        sauver();
        break;
      case "vitesse": r.vitesse = el.dataset.v; sauver(); break;
      case "jouer":
      case "recommencer":
        nouvellePartie();
        return;
      case "quitter": etat.gen++; etat.partie = null; etat.question = null; etat.feuille = null; etat.ecran = "accueil"; break;
      case "menu": etat.feuille = feuilleMenu; break;
      case "journal": etat.feuille = feuilleJournal; break;
      case "info-panier": etat.feuille = feuilleTexte("🧺 Le panier", "Des dés qui ne sont à personne. Croque-dé, Double croque et Dernier dé y jettent tes dés : c'est la meilleure façon de t'en débarrasser. Dé en plus et Alerte au chat obligent une souris à en reprendre. Le panier ne se vide jamais."); break;
      case "info-pioche": {
        const p = etat.partie, d = p.defausse[p.defausse.length - 1];
        etat.feuille = feuilleTexte("La pioche", `${pluriel(p.pioche.length, "carte")} dans la pioche, ${pluriel(p.defausse.length, "carte")} dans la défausse${d ? ` (dessus : ${CARTES[d].icone} ${CARTES[d].nom})` : ""}. Quand la pioche est vide, on mélange la défausse.`);
        break;
      }
      case "info": joueurVu = Number(el.dataset.joueur != null ? el.dataset.joueur : el.dataset.j); etat.feuille = feuilleJoueur; break;
      case "carte": carteVue = { id: el.dataset.id, i: Number(el.dataset.i) }; etat.feuille = feuilleCarte; break;
      case "rien": return;
      case "conseil": etat.conseil = texteConseil(); break;
      // réponses aux questions
      case "lancer": if (q && q.type === "lancer") rep(true); return;
      case "garder": if (q && q.type === "bo") rep(null); return;
      case "bo": if (q && q.type === "bo") rep(Number(el.dataset.i)); return;
      case "cible": if (q && q.type === "cible") rep(Number(el.dataset.joueur)); return;
      case "grignoter": if (q && q.type === "action") rep({ type: "grignoter" }); return;
      case "pouvoir": if (q && q.type === "action") rep({ type: etat.moi.heros === "kiko" ? "kiko" : "momo" }); return;
      case "fin": if (q && q.type === "action") rep({ type: "fin" }); return;
      case "jouer-carte": if (q && q.type === "action") rep({ type: "carte", carte: el.dataset.id, index: Number(el.dataset.i) }); return;
      case "option": {
        if (!q) return;
        if (q.type === "ombrelle" || q.type === "taro" || q.type === "goda") rep(el.dataset.v === "1");
        else rep(Number(el.dataset.i));
        return;
      }
    }
    rendre();
  });
  function feuilleQuestionActive() {
    const q = etat.question && etat.question.q;
    return q && ["ombrelle", "taro", "goda", "kiko", "momo", "defausse"].includes(q.type);
  }

  // ------------------------------------------------------------------ multijoueur
  const echapper = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  /** Un invité dont la page s'est rechargée peut revenir dans son salon (3 h au plus). */
  function salonARejoindre() {
    const d = etat.reglages.dernierSalon;
    return !etat.multi && d && R.codeValide(d.code) && Date.now() - d.at < 3 * 3600 * 1000 ? d : null;
  }

  /** Lien partagé : ?salon=CODE ouvre directement l'écran pour rejoindre. */
  function ouvrirLienSalon() {
    const m = /[?&]salon=([A-Za-z]{4})/.exec(location.search);
    if (!m) return;
    etat.codeSaisi = m[1].toUpperCase();
    etat.ecran = "multi";
    // page rechargée pendant une partie : on revient tout de suite dans le salon
    const d = salonARejoindre();
    if (d && d.code === etat.codeSaisi) setTimeout(() => rejoindreSalon(d.code, d.id), 0);
  }

  function majChrono() {
    const els = document.querySelectorAll(".chrono");
    if (!els.length) return;
    const s = etat.limite && etat.question ? Math.max(0, Math.ceil((etat.limite - Date.now()) / 1000)) : null;
    els.forEach((el) => {
      el.textContent = s == null ? "" : `⏱ ${s} s`;
      el.classList.toggle("urgent", s != null && s <= 10);
    });
  }
  setInterval(majChrono, 500);

  // L'écran reste allumé pendant une partie entre amis (sinon le téléphone se met en veille et décroche)
  let verrou = null;
  async function garderEcranAllume() {
    try { if (navigator.wakeLock && !verrou && !document.hidden) verrou = await navigator.wakeLock.request("screen"); if (verrou) verrou.addEventListener("release", () => (verrou = null)); } catch (e) { /* refusé : tant pis */ }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || !etat.multi) return;
    garderEcranAllume();
    if (etat.multi.invite) etat.multi.invite.reveil();
  });

  function connexionImpossible(e) {
    etat.erreurMulti = "Connexion impossible au service en ligne. Vérifie ta connexion Internet et réessaie." + (e && e.message ? ` (${echapper(e.message)})` : "");
    etat.ecran = "multi";
    rendre();
  }

  /** Le service en ligne refuse de lire ou d'écrire (le plus souvent : règles de la base pas publiées). */
  function erreurReseau(e) {
    const refus = e && /permission/i.test(String(e.code || e.message || e));
    if (etat.multi && etat.multi.hote) { const h = etat.multi.hote; etat.multi.hote = null; h.fermer(); }
    fermerMulti(refus
      ? "Firebase refuse l'accès au salon : les règles de sécurité de la base ne sont pas publiées (console Firebase › Realtime Database › Règles)."
      : "Le service en ligne a renvoyé une erreur" + (e && e.message ? ` (${echapper(e.message)})` : "") + ". Réessaie dans un moment.");
  }

  async function creerSalon() {
    const r = etat.reglages;
    const code = R.nouveauCode();
    etat.id = R.nouvelId();
    etat.erreurMulti = "";
    let ouvert;
    try { ouvert = await R.ouvrir(code); } catch (e) { return connexionImpossible(e); }
    const m = { role: "hote", code, mode: ouvert.mode, salon: null };
    etat.multi = m;
    m.hote = new R.Hote({
      transport: ouvert.transport, id: etat.id, pseudo: r.pseudo, heros: r.moi, code,
      ui: {
        salon(s) {
          if (etat.multi !== m) return;
          m.salon = s;
          if (etat.ecran === "salon") rendreSalonSiChange();
        },
        invite(t) { if (etat.multi === m && etat.ecran === "table") toast(t, "alerte"); },
        erreur(e) { if (etat.multi === m) erreurReseau(e); },
      },
    });
    m.salon = m.hote.etatSalon();
    etat.ecran = "salon";
    garderEcranAllume();
    rendre();
  }

  async function rejoindreSalon(code, idReprise) {
    const r = etat.reglages;
    etat.id = idReprise || R.nouvelId();
    code = String(code || "").toUpperCase().trim();
    if (!R.codeValide(code)) { etat.erreurMulti = "Le code d'un salon a 4 lettres."; rendre(); return; }
    etat.erreurMulti = "";
    let ouvert;
    try { ouvert = await R.ouvrir(code); } catch (e) { return connexionImpossible(e); }
    const m = { role: "invite", code, mode: ouvert.mode, salon: null };
    etat.multi = m;
    etat.ecran = "salon";
    rendre();
    const actuel = () => etat.multi === m;
    m.invite = new R.Invite({
      transport: ouvert.transport, id: etat.id, pseudo: r.pseudo, heros: r.moi, code,
      ui: {
        salon(s) {
          if (!actuel()) return;
          m.salon = s;
          const moi = s.places.find((p) => p.id === etat.id);
          if (moi && moi.heros !== r.moi) { r.moi = moi.heros; sauver(); }
          if (etat.ecran === "salon") rendreSalonSiChange();
        },
        refuse(raison) { if (actuel()) fermerMulti(raison); },
        erreur(e) { if (actuel()) erreurReseau(e); },
        ferme() { if (actuel()) fermerMulti("L'hôte a fermé le salon."); },
        hote(present) {
          if (!actuel()) return;
          m.alerte = present ? null : "📡 L'hôte ne répond plus… La partie reprendra dès que son téléphone sera de nouveau en ligne.";
          rendre();
        },
        nouvellePartie(miroir) {
          if (!actuel()) return;
          etat.gen++;
          etat.partie = miroir;
          nouvellesReactions();
          etat.moi = miroir.joueurs.find((j) => j.id === etat.id);
          etat.journal = [];
          etat.question = etat.conseil = etat.feuille = null;
          etat.ecran = "table";
          garderEcranAllume();
          rendre();
        },
        async evenement(e) {
          if (!actuel() || !etat.moi) return;
          const gen = etat.gen;
          await ecouteur(e, gen);
          if (e.type === "victoire" && gen === etat.gen) { etat.feuille = feuilleVictoire; rendre(); }
        },
        question(q, miroir, moi, limite) {
          if (!actuel() || !moi) return new Promise(() => {});
          return cerveauHumain.choisir(miroir, moi, q, { limite });
        },
        annule() {
          if (!actuel() || !etat.question) return;
          toast("Temps écoulé : l'IA a joué pour toi.", "alerte");
          etat.question.repondre(R.ANNULE);
        },
        reprise(miroir) {
          if (!actuel()) return;
          etat.gen++;
          etat.partie = miroir;
          nouvellesReactions();
          etat.moi = miroir.joueurs.find((j) => j.id === etat.id);
          etat.question = etat.conseil = null;
          etat.feuille = miroir.gagnant ? feuilleVictoire : null;
          etat.ecran = "table";
          rendre();
        },
      },
    });
    r.dernierSalon = { code, at: Date.now(), id: etat.id };
    sauver();
  }

  function rendreSalonSiChange() {
    const m = etat.multi;
    const cle = JSON.stringify([m.salon.places, m.salon.etat, m.salon.minuteur]);
    if (cle === m.cleRendu) return;
    m.cleRendu = cle;
    rendre();
  }

  function lancerMulti() {
    const m = etat.multi;
    if (!m || m.role !== "hote") return;
    const hote = m.hote;
    const gen = ++etat.gen;
    const cerveauHote = {
      choisir(p, j, q) {
        const ms = hote.delai(p, j, q);
        if (ms <= 0) return IA.cerveau(null).choisir(p, j, q); // temps du tour écoulé : l'IA finit le tour
        return cerveauHumain.choisir(p, j, q, ms === Infinity ? {} : { limite: Date.now() + ms, auto: true });
      },
    };
    const res = hote.lancer({ cerveauHote, ecouteur: (e) => ecouteur(e, gen), delaiIA: (s) => attendre(s * 650, gen) });
    if (!res) return;
    etat.journal = [];
    etat.question = etat.conseil = etat.feuille = null;
    etat.partie = res.partie;
    nouvellesReactions();
    etat.moi = res.partie.joueurs[0];
    etat.ecran = "table";
    garderEcranAllume();
    rendre();
    res.fin.then(() => {
      if (gen !== etat.gen) return;
      etat.feuille = feuilleVictoire;
      rendre();
    });
  }

  /** Fin du salon décidée par l'autre côté (refus, hôte parti) : retour à l'écran multijoueur avec un message. */
  function fermerMulti(message) {
    const m = etat.multi;
    if (m && m.invite) m.invite.arreter();
    etat.multi = null;
    etat.gen++;
    etat.partie = null;
    etat.question = etat.feuille = null;
    etat.limite = null;
    etat.reglages.dernierSalon = null;
    sauver();
    etat.erreurMulti = message || "";
    etat.ecran = "multi";
    rendre();
  }

  /** Quitter le salon de son plein gré. */
  function quitterMulti(versEcran) {
    const m = etat.multi;
    if (m && m.hote) m.hote.fermer();
    if (m && m.invite) m.invite.quitter();
    etat.multi = null;
    etat.gen++;
    etat.partie = null;
    etat.question = etat.feuille = null;
    etat.limite = null;
    etat.reglages.dernierSalon = null;
    sauver();
    etat.ecran = versEcran || "accueil";
    if (verrou) { verrou.release().catch(() => {}); verrou = null; }
    rendre();
  }

  async function partager() {
    const m = etat.multi;
    const url = location.origin + location.pathname + "?salon=" + m.code;
    const texte = `Viens jouer à Nezumi avec moi ! Code du salon : ${m.code}`;
    try {
      if (navigator.share) { await navigator.share({ title: "Nezumi", text: texte, url }); return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(texte + "\n" + url); m.copie = true; } catch (e) { m.copie = false; }
    rendre();
  }

  function htmlMulti() {
    const r = etat.reglages;
    return `<section class="ecran multi">
      <header class="entete"><button class="rond" data-act="accueil" aria-label="Retour">‹</button><h2>Jouer entre amis</h2></header>
      <p class="intro">Chacun joue sur son téléphone. Une personne crée le salon et partage son <b>code de 4 lettres</b>. Les places libres sont prises par des souris IA.</p>
      ${salonARejoindre() ? `<button class="btn turquoise large" data-act="revenir">Revenir dans le salon ${salonARejoindre().code}</button>` : ""}
      ${R.enLigne() ? "" : `<p class="note-essai">Mode essai : le service en ligne n'est pas encore branché. Pour l'instant, deux onglets de ce navigateur peuvent jouer ensemble.</p>`}
      <label class="champ"><span>Ton prénom</span><input id="pseudo" maxlength="16" value="${echapper(r.pseudo)}" placeholder="Pour que tes amis te reconnaissent" autocomplete="nickname"></label>
      <div class="bloc">
        <h3>Créer un salon</h3>
        <p>Tu seras l'hôte : c'est ton téléphone qui fait tourner la partie, garde l'appli ouverte.</p>
        <button class="btn principal large" data-act="creer">Créer un salon</button>
      </div>
      <div class="bloc">
        <h3>Rejoindre un salon</h3>
        <div class="rejoindre">
          <input id="code" maxlength="4" value="${echapper(etat.codeSaisi)}" placeholder="CODE" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Code du salon">
          <button class="btn principal" data-act="rejoindre">Rejoindre</button>
        </div>
      </div>
      ${etat.erreurMulti ? `<p class="erreur">${etat.erreurMulti}</p>` : ""}
    </section>`;
  }

  function htmlSalon() {
    const m = etat.multi, r = etat.reglages, s = m.salon;
    const hote = m.role === "hote";
    const entete = `<header class="entete"><button class="rond" data-act="annuler-multi" aria-label="Quitter le salon">‹</button><h2>Salon</h2></header>`;
    if (!s) {
      return `<section class="ecran salon">${entete}
        <div class="attente-salon"><div class="code-grand">${m.code.split("").map((l) => `<span>${l}</span>`).join("")}</div><p>Connexion au salon…</p></div></section>`;
    }
    const places = s.places;
    const parHeros = new Map(places.map((p) => [p.heros, p]));
    const libres = ORDRE_HEROS.filter((h) => !parHeros.has(h));
    const nomHote = places[0] ? places[0].pseudo || HEROS[places[0].heros].nom : "l'hôte";

    const tuiles = ORDRE_HEROS.map((h) => {
      const p = parHeros.get(h);
      const moi = p && p.id === etat.id;
      const ami = p && !moi && p.type !== "ia";
      const etiquette = moi ? "toi" : ami ? echapper(p.pseudo || "un ami") : p ? "IA" : "";
      return `<button class="tuile ${moi ? "choisie" : ""} ${ami ? "grise" : ""}" data-act="${ami ? "rien" : "moi-salon"}" data-h="${h}">
        <img src="${tete(h)}" alt=""><span class="t-nom">${HEROS[h].nom}</span><span class="t-qui">${etiquette || "&nbsp;"}</span></button>`;
    }).join("");
    const moiPl = places.find((p) => p.id === etat.id);
    const H = moiPl ? HEROS[moiPl.heros] : null;

    const lignes = places.map((p) => {
      const pastille = p.type === "ia" ? ["ia", "IA"] : p.absent ? ["absent", "Absent"] : p.type === "hote" ? ["pret", "Hôte"] : ["pret", "Prêt"];
      const qui = p.type === "ia" ? "Souris IA" : echapper(p.pseudo || (p.type === "hote" ? "L'hôte" : "Un ami"));
      return `<li class="place"><img src="${tete(p.heros)}" alt="">
        <span class="p-nom"><b>${HEROS[p.heros].nom}</b><small>${qui}${p.id === etat.id ? " · toi" : ""}</small></span>
        <span class="pastille ${pastille[0]}">${pastille[1]}</span>
        ${hote && p.type !== "hote" ? `<button class="rond petit" data-act="retirer" data-id="${echapper(p.id)}" aria-label="Retirer">×</button>` : ""}</li>`;
    }).join("");

    const ajoutIA = hote && places.length < R.PLACES_MAX && libres.length
      ? `<p class="sous-titre">Ajouter une souris IA</p><div class="ajout-ia">${libres.map((h) => `<button class="mini-souris" data-act="ia-ajout" data-h="${h}"><img src="${tete(h)}" alt=""><span>+ ${HEROS[h].nom}</span></button>`).join("")}</div>`
      : "";

    const bas = hote
      ? `<label class="ligne-option"><span>Minuteur : 45 s par tour, puis l'IA joue à ta place</span><input type="checkbox" data-act="minuteur" ${s.minuteur ? "checked" : ""}></label>
         <button class="btn principal large" data-act="lancer-multi" ${places.length >= 2 ? "" : "disabled"}>Lancer la partie · ${places.length} souris</button>
         ${places.length < 2 ? '<p class="astuce">Attends un ami ou ajoute une souris IA pour commencer.</p>' : ""}`
      : `<p class="attente-hote">${s.etat === "partie" ? "Partie en cours…" : `En attente de ${echapper(nomHote)} : l'hôte lance la partie.`}</p>`;

    return `<section class="ecran salon">${entete}
      <div class="carte-code">
        <small>Code du salon</small>
        <div class="code-grand">${m.code.split("").map((l) => `<span>${l}</span>`).join("")}</div>
        ${hote ? `<button class="btn secondaire" data-act="partager">${m.copie ? "Lien copié ✓" : "Partager le lien"}</button>` : ""}
        ${m.mode === "local" ? '<p class="note-essai">Mode essai : seuls les onglets de ce navigateur voient ce salon.</p>' : ""}
      </div>
      <label class="champ"><span>Ton prénom</span><input id="pseudo" maxlength="16" value="${echapper(r.pseudo)}" placeholder="Pour que tes amis te reconnaissent" autocomplete="nickname"></label>
      <h3>Ta souris</h3>
      <div class="grille">${tuiles}</div>
      ${H ? `<div class="pouvoir-box"><b>${H.nom}, ${H.titre}</b><br>${symboles(H.pouvoir)}</div>` : ""}
      <h3>Autour de la table <small>${places.length} sur ${R.PLACES_MAX}</small></h3>
      <ul class="places">${lignes}</ul>
      ${ajoutIA}
      <div class="bas-salon">${bas}</div>
    </section>`;
  }

  /** Clics propres au multijoueur. Renvoie true si le clic est traité. */
  function clicMulti(act, el) {
    const r = etat.reglages, m = etat.multi;
    switch (act) {
      case "multi": etat.ecran = "multi"; etat.feuille = null; etat.erreurMulti = ""; rendre(); return true;
      case "creer": creerSalon(); return true;
      case "rejoindre": rejoindreSalon(etat.codeSaisi); return true;
      case "revenir": { const d = salonARejoindre(); if (d) rejoindreSalon(d.code, d.id); return true; }
      case "annuler-multi": quitterMulti("multi"); return true;
      case "quitter-multi": quitterMulti("accueil"); return true;
      case "partager": if (m) partager(); return true;
      case "moi-salon": {
        if (!m) return true;
        const h = el.dataset.h;
        r.moi = h;
        sauver();
        if (m.hote) m.hote.choisirHeros(h);
        else if (m.invite) m.invite.choisir(h);
        rendre();
        return true;
      }
      case "ia-ajout": if (m && m.hote) m.hote.ajouterIA(el.dataset.h); return true;
      case "retirer": if (m && m.hote) m.hote.retirer(el.dataset.id); return true;
      case "minuteur": if (m && m.hote) m.hote.basculerMinuteur(el.checked); return true;
      case "lancer-multi": lancerMulti(); return true;
      case "retour-salon":
        if (!m) return true;
        etat.gen++;
        if (m.hote) m.hote.retourSalon();
        etat.question = etat.feuille = null;
        etat.ecran = "salon";
        m.cleRendu = null;
        rendre();
        return true;
    }
    return false;
  }

  app.addEventListener("input", (ev) => {
    const el = ev.target;
    if (el.id === "pseudo") {
      etat.reglages.pseudo = el.value.slice(0, 16);
      sauver();
    } else if (el.id === "code") {
      const v = el.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
      if (v !== el.value) el.value = v;
      etat.codeSaisi = v;
    }
  });
  app.addEventListener("change", (ev) => {
    if (ev.target.id !== "pseudo" || !etat.multi) return;
    const m = etat.multi, p = etat.reglages.pseudo;
    if (m.hote) m.hote.changerPseudo(p);
    if (m.invite) m.invite.renommer(p);
  });
  app.addEventListener("keydown", (ev) => {
    if (ev.target.id === "code" && ev.key === "Enter") rejoindreSalon(etat.codeSaisi);
  });

  // Pour les tests automatiques : accès en lecture à l'état
  window.__nezumi = etat;
  ouvrirLienSalon();
  rendre();
})();
