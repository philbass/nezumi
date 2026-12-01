/*
 * Nezumi : interface du prototype (écrans, table de jeu, tutoriel, aides).
 * Le moteur (moteur.js) décide de tout ; ce fichier ne fait qu'afficher et poser les questions au joueur.
 */
(function () {
  "use strict";
  const { CARTES, HEROS, FAMILLES, REGLES, Partie } = window.Nezumi;
  const IA = window.NezumiIA;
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
  const REGLAGES_DEFAUT = { moi: "yuzu", adv: ["momo", "taro"], aide: true, vitesse: "normal" };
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
    regleIdx: 0,
  };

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
        return `${estMoi(q) ? "Tu relances" : "Bō relance"} un dé : ${ico(e.avant)} devient ${ico(e.apres)}.`;
      case "don":
        if (e.via === "ombrelle") return "";
        if (estMoi(e.src)) return `Tu donnes un dé à ${nomDe(e.cible)}.`;
        if (estMoi(e.cible)) return `${p.joueurs[e.src].nom} te donne un dé !`;
        return `${p.joueurs[e.src].nom} donne un dé à ${p.joueurs[e.cible].nom}.`;
      case "ombrelle":
        return estMoi(q)
          ? `Tu ouvres ton Ombrelle ☂️ : le dé repart chez ${nomDe(e.vers)}.`
          : `${p.joueurs[q].nom} ouvre une Ombrelle ☂️ et renvoie le dé à ${nomDe(e.vers)} !`;
      case "refus":
        return `${estMoi(q) ? "Tu refuses" : "Taro refuse"} le dé : il ${e.vers != null ? `repart chez ${nomDe(e.vers)}` : "reste au panier"} (encore ${pluriel(e.reste, "refus")}).`;
      case "panier_prend":
        return estMoi(q) ? "Tu prends 1 dé dans le panier." : `${p.joueurs[q].nom} prend 1 dé dans le panier.`;
      case "pioche":
        if (e.yuzu) return `Pouvoir de Yuzu : ${estMoi(q) ? "tu pioches" : "elle pioche"} 1 carte de plus.`;
        if (e.goda) return `Pouvoir de Gōda : ${estMoi(q) ? "tu regardes" : "il regarde"} la carte du dessus et ${e.garde ? (estMoi(q) ? "la gardes" : "la garde") : (estMoi(q) ? "prends la suivante" : "prend la suivante")}.`;
        return `${Nom(q)} ${estMoi(q) ? "pioches" : "pioche"} ${pluriel(e.n, "carte")}.`;
      case "carte":
        return texteCarte(e);
      case "grignoter":
        return `${Nom(q)} ${estMoi(q) ? "grignotes" : "grignote"} 3 ${ico("fromage")} : 1 dé retourne au panier.`;
      case "momo":
        return `${estMoi(q) ? "Tu prends" : "Momo prend"} ${CARTES[e.prise].nom} dans la défausse.`;
      case "vol": {
        const quoi = estMoi(q) || estMoi(e.cible) ? ` : ${CARTES[e.carte].icone} ${CARTES[e.carte].nom}` : " une carte";
        if (e.kiko) return estMoi(q) ? `Pouvoir de Kiko : tu prends ${CARTES[e.carte].nom} à ${nomDe(e.cible)}.` : `Pouvoir de Kiko : elle prend une carte à ${nomDe(e.cible)}${estMoi(e.cible) ? quoi : ""}.`;
        if (estMoi(q)) return `Tu voles une carte à ${nomDe(e.cible)}${quoi}.`;
        if (estMoi(e.cible)) return `${p.joueurs[q].nom} te vole une carte${quoi}.`;
        return `${p.joueurs[q].nom} vole une carte à ${nomDe(e.cible)}.`;
      }
      case "eventail":
        return `Éventail : ${estMoi(q) ? "tu relances" : "relance de"} ${pluriel(e.faces.length, "fromage")}, résultat ${resume(e.faces)}.`;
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
    choisir(p, j, q) {
      return new Promise((resolve) => {
        etat.conseil = null;
        etat.question = {
          q,
          repondre(v) {
            etat.question = null;
            etat.conseil = null;
            etat.feuille = null;
            rendre();
            resolve(v);
          },
        };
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
      await attendre(550, gen);
      etat.roulement = false;
    }
    if (e.type === "carte") await montrerCarteJouee(e, texte, gen);
    await animer(e, gen);
    rendre();
    if (texte && e.type !== "debut_tour" && e.type !== "manche") toast(texte, estMoi(e.cible) && !humainAgit ? "alerte" : "");
    if (e.type === "debut_tour" && !estMoi(e.qui)) toast(texte, "tour");
    if (e.type === "debut_tour" && estMoi(e.qui)) toast("À toi de jouer !", "tour perso");
    await attendre(duree(e, humainAgit), gen);
    if (e.type === "eventail") etat.facesEventail = null;
  }

  async function montrerCarteJouee(e, texte, gen) {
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
    return new Promise((res) => {
      setTimeout(() => {
        const anim = el.animate(
          [
            { transform: "translate(0,0) scale(.6) rotate(0deg)", opacity: 0.2 },
            { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(1.35) rotate(200deg)`, opacity: 1, offset: 0.5 },
            { transform: `translate(${dx}px, ${dy}px) scale(.9) rotate(360deg)`, opacity: 1 },
          ],
          { duration: ms, easing: "ease-in-out" }
        );
        anim.onfinish = () => { el.remove(); b.classList.add("rebond"); setTimeout(() => b.classList.remove("rebond"), 400); res(); };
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
      case "ombrelle": return { texte: "Renvoie-le ! C'est à ça que sert l'Ombrelle.", cible: "oui" };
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
      if (p.actif && p.actif !== j) return `Tour de ${p.actif.nom}. Regarde ce ${["kiko", "yuzu", "momo"].includes(p.actif.heros) ? "qu'elle" : "qu'il"} fait.`;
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
          baluchon: "Baluchon : touche la souris à qui tu donnes un dé.",
          petard: "Pétard : touche la souris qui prend 1 dé dans le panier.",
          sieste: "Sieste : touche la souris qui passera son prochain tour.",
          lanterne: "Lanterne : touche la souris à qui tu voles une carte.",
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
    let html = "";
    if (etat.ecran === "accueil") html = htmlAccueil();
    else if (etat.ecran === "prep") html = htmlPrep();
    else html = htmlTable();
    if (etat.feuille) html += `<div class="voile" data-act="${etat.question && etat.feuille === feuilleQuestion ? "" : "fermer"}"></div><div class="feuille">${etat.feuille()}</div>`;
    app.innerHTML = html;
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
        <button class="btn secondaire" data-act="regles">Comment jouer</button>
      </div>
      <p class="version">Prototype · règles v1 · solo contre l'IA</p>
    </section>`;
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

  // Effet d'une carte en image (pictogramme) et en 2-3 mots, affichés sur chaque carte
  const D = () => `<i class="p-de">${SVG.de}</i>`, DOS = () => `<i class="p-de">${SVG.dos}</i>`, FRO = () => `<i class="p-de">${SVG.fromage}</i>`;
  const SOURIS = '<i class="p-souris">🐭</i>', PANIER = '<i class="p-panier">🧺</i>', F = '<i class="p-fl">→</i>';
  const EFFETS = {
    onigiri: { picto: () => `${D()}${F}${PANIER}`, court: "tu jettes 1 dé" },
    bento: { picto: () => `${D()}${D()}${F}${PANIER}`, court: "tu jettes 2 dés" },
    baluchon: { picto: () => `${D()}${F}${SOURIS}`, court: "tu donnes 1 dé" },
    petard: { picto: () => `${PANIER}${F}${D()}${SOURIS}`, court: "1 dé pour une souris" },
    chat: { picto: () => `${PANIER}${F}${D()}<b>tous</b>`, court: "1 dé à chaque adversaire" },
    sieste: { picto: () => `${SOURIS}<i class="p-fl">💤</i>`, court: "une souris passe son tour" },
    lanterne: { picto: () => `${SOURIS}${DOS()}${F}<b>toi</b>`, court: "vole 1 carte" },
    the: { picto: () => `<b>+</b>${DOS()}${DOS()}`, court: "pioche 2 cartes" },
    eventail: { picto: () => `<i class="p-fl">↻</i>${FRO()}${FRO()}${FRO()}`, court: "relance 3 fromages" },
    ombrelle: { picto: () => `${D()}<i class="p-fl">↩</i>${SOURIS}`, court: "renvoie un dé reçu" },
    omamori: { picto: () => `<b>1</b>${D()}${F}${PANIER}`, court: "ton dernier dé : tu gagnes" },
  };

  function htmlCarte(id, o) {
    const c = CARTES[id];
    o = o || {};
    return `<button class="carte fam-${c.famille} ${o.jouable ? "jouable" : ""} ${o.conseil ? "conseille" : ""} ${o.petite ? "petite" : ""}" data-act="${o.act || "carte"}" data-i="${o.i != null ? o.i : ""}" data-id="${id}">
      <span class="c-cout">${c.reaction ? "☂" : c.cout}</span>${c.reaction ? "" : `<span class="c-fro">${SVG.fromage}</span>`}
      <span class="c-ico">${c.icone}</span><span class="c-nom">${c.nom}</span>
      <span class="c-picto">${EFFETS[id].picto()}</span><span class="c-court">${EFFETS[id].court}</span></button>`;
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
        <span class="tete"><img src="${tete(j.heros)}" alt="">${j.passe ? '<span class="badge dodo">💤</span>' : ""}</span>
        <span class="a-nom">${H.nom}</span>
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
      boutons = `<span class="attente">${actif && actif !== moi ? `${HEROS[actif.heros].nom} joue…` : ""}</span>`;
    }

    const conseilDispo = q && etat.reglages.aide && !etat.conseil && etat.feuille !== feuilleQuestion;
    const texte = etat.conseil ? etat.conseil.texte : texteAide();
    const Hm = HEROS[moi.heros];

    return `<section class="ecran table">
      <header class="barre">
        <span class="manche">Manche ${p.manche || 1}</span>
        <span class="but">But : <b>0</b> ${SVG.de}</span>
        <span class="barre-btns">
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
        <span class="coach-ico">${etat.conseil ? "💡" : "🏮"}</span><p>${texte}</p>
        ${conseilDispo ? '<button class="btn mini" data-act="conseil">💡 Conseil</button>' : ""}
      </div>
      <div class="zone-moi ${actif === moi ? "actif" : ""}" data-joueur="${moi.idx}">
        <div class="moi-haut">
          <button class="tete" data-act="info" data-j="${moi.idx}"><img src="${tete(moi.heros)}" alt="">${moi.passe ? '<span class="badge dodo">💤</span>' : ""}</button>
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
    const choixCartes = (cartes) => `<div class="rangee-cartes">${cartes.map((id, i) => htmlCarte(id, { act: "option", i, jouable: true, conseil: cs === "o" + i })).join("")}</div>`;
    switch (q.type) {
      case "ombrelle":
        return `<h3>${p.joueurs[q.src].nom} te donne un dé !</h3>
          <p>Tu as une <b>Ombrelle ☂️</b> : tu peux le lui renvoyer tout de suite.</p>
          <div class="pile-boutons"><button class="btn principal ${cs === "oui" ? "conseille" : ""}" data-act="option" data-v="1">☂️ Renvoyer le dé</button>
          <button class="btn secondaire" data-act="option" data-v="0">Garder le dé et l'Ombrelle</button></div>${conseil}`;
      case "taro":
        return `<h3>${q.origine === "don" ? "On te donne un dé" : "Tu dois prendre un dé dans le panier"}</h3>
          <p>Pouvoir de Taro : refuse-le et il ${q.origine === "don" ? "repart chez celle ou celui qui te l'a donné" : "reste au panier"}. Il te reste <b>${pluriel(moi.refus, "refus")}</b> pour toute la partie.</p>
          <div class="pile-boutons"><button class="btn principal ${cs === "oui" ? "conseille" : ""}" data-act="option" data-v="1">Refuser le dé</button>
          <button class="btn secondaire ${cs === "non" ? "conseille" : ""}" data-act="option" data-v="0">Accepter</button></div>${conseil}`;
      case "goda":
        return `<h3>Pouvoir de Gōda</h3><p>Voici la carte du dessus de la pioche. Garde-la, ou glisse-la sous la pioche et prends la suivante sans la voir.</p>
          <div class="rangee-cartes">${htmlCarte(q.cartes[0], {})}</div>
          <div class="pile-boutons"><button class="btn principal ${cs === "oui" ? "conseille" : ""}" data-act="option" data-v="1">Garder cette carte</button>
          <button class="btn secondaire ${cs === "non" ? "conseille" : ""}" data-act="option" data-v="0">Prendre la suivante</button></div>${conseil}`;
      case "kiko":
        return `<h3>Main de ${p.joueurs[q.cible].nom}</h3><p>Prends la carte de ton choix (un Omamori ne peut pas être volé).</p>${choixCartes(q.cartes)}${conseil}`;
      case "defausse":
        return `<h3>Trop de cartes</h3><p>Tu as ${moi.main.length} cartes, 6 au maximum. Touche une carte à défausser${q.trop > 1 ? ` (encore ${q.trop})` : ""}.</p>${choixCartes(moi.main)}${conseil}`;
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
      <span class="c-ico">${c.icone}</span><span class="c-nom">${c.nom}</span><span class="c-fam">${FAMILLES[c.famille]}</span>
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
      case "baluchon": return `Tu choisis une souris et tu lui donnes un de tes dés : tu passes de <b>${n} à ${n - 1}</b>, elle en a un de plus. Attention, si elle a une Ombrelle, elle peut te le renvoyer.${conseilMeneur}`;
      case "petard": return `Tu choisis une souris : elle prend <b>1 dé dans le panier</b> et s'éloigne de la victoire. Toi, tu ne bouges pas.${conseilMeneur}`;
      case "chat": return `${advs.length ? advs.map((a) => a.nom).join(", ") : "Chaque adversaire"} : chacun prend <b>1 dé dans le panier</b>. La carte la plus chère, mais elle ralentit tout le monde d'un coup.`;
      case "sieste": return `Tu choisis une souris : à son prochain tour, elle <b>ne lance pas ses dés</b> et ne fait rien.${conseilMeneur}`;
      case "lanterne": return "Tu choisis une souris et tu lui prends <b>une carte au hasard</b> (jamais un Omamori). Elle va dans ta main.";
      case "the": return "Tu pioches <b>2 cartes</b>. Utile quand tu n'as rien de bon en main.";
      case "eventail": {
        const k = p ? Math.min(3, Math.max(0, p.fromages - 1)) : 3;
        return `Tu relances <b>${pluriel(k, "fromage")}</b> pas encore dépensés. Selon les nouvelles faces : ${ico("offert")} tu donnes le dé, ${ico("carte")} tu pioches, ${ico("fromage")} tu as encore de quoi payer. Un pari pour tenter des dés offerts.`;
      }
      case "omamori": return p && n > 1
        ? `Le porte-bonheur de la fin : gratuite, elle ne se joue que quand il ne te reste <b>qu'un seul dé</b>. Tu le jettes au panier et tu gagnes, l'Ombrelle ne peut rien contre elle, et personne ne peut te la voler. Tu as encore ${n} dés : garde-la.`
        : "Le porte-bonheur de la fin : gratuite, elle ne se joue que quand il ne te reste <b>qu'un seul dé</b>. Tu le jettes au panier et tu gagnes, l'Ombrelle ne peut rien contre elle, et personne ne peut te la voler.";
      case "ombrelle": return "Elle ne se joue pas pendant ton tour. Quand une souris <b>te donne un dé</b> (dé offert ou Baluchon), le jeu te propose de le lui renvoyer.";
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
      <div><h3>${moi ? "Toi : " : ""}${H.nom}, ${H.titre}</h3>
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
      <label class="ligne-option"><span>Aide et conseils</span><input type="checkbox" data-act="aide" ${etat.reglages.aide ? "checked" : ""}></label>
      <div class="ligne-option"><span>Vitesse des IA</span><span class="segment"><button class="${etat.reglages.vitesse !== "rapide" ? "on" : ""}" data-act="vitesse" data-v="normal">Tranquille</button><button class="${etat.reglages.vitesse === "rapide" ? "on" : ""}" data-act="vitesse" data-v="rapide">Rapide</button></span></div>
      <button class="btn secondaire" data-act="recommencer">Recommencer la partie</button>
      <button class="btn secondaire" data-act="quitter">Quitter la partie</button></div>`;
  }

  function feuilleVictoire() {
    const p = etat.partie, g = p.gagnant;
    const H = HEROS[g.heros];
    const gagne = g === etat.moi;
    return `<div class="victoire ${gagne ? "gagne" : ""}">
      <img src="img/${H.image}.webp" alt="">
      <h2>${gagne ? "Tu as gagné !" : `${H.nom} gagne !`}</h2>
      <p>${gagne ? `Plus un seul dé en ${pluriel(p.manche, "manche")}. Bravo !` : `${H.nom} s'est débarrassé${["kiko", "yuzu", "momo"].includes(g.heros) ? "e" : ""} de tous ses dés en ${pluriel(p.manche, "manche")}. Il te restait ${pluriel(etat.moi.des, "dé")}.`}</p>
      <div class="pile-boutons"><button class="btn principal" data-act="recommencer">Rejouer</button>
      <button class="btn secondaire" data-act="preparer">Changer de souris</button>
      <button class="btn secondaire" data-act="journal">Revoir le journal</button>
      <button class="btn secondaire" data-act="quitter">Terminé, retour à l'accueil</button></div></div>`;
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
        <ul class="puces"><li class="fam-delester"><b>Se délester</b> : Onigiri, Bentō, Baluchon, Omamori. Tu te débarrasses de dés.</li>
        <li class="fam-gener"><b>Gêner</b> : Pétard, L'ombre du chat, Sieste, Lanterne. Tu ralentis la souris en tête.</li>
        <li class="fam-organiser"><b>S'organiser</b> : Thé vert, Éventail, Ombrelle.</li></ul>
        <p><b>L'Ombrelle ☂️</b> est spéciale : quand une souris te donne un dé, tu peux le lui renvoyer, même hors de ton tour. Le jeu te la propose au bon moment.</p>`,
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
        <li>Les cartes qui jettent des dés au panier (Onigiri, Bentō) sont les plus utiles.</li>
        <li>Garde une <b>Ombrelle</b> : elle peut empêcher une souris de gagner en lui renvoyant son dernier dé.</li>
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
    switch (act) {
      case "": return;
      case "accueil": etat.ecran = "accueil"; etat.feuille = null; break;
      case "preparer": etat.gen++; etat.ecran = "prep"; etat.feuille = null; etat.question = null; break;
      case "regles": etat.regleIdx = 0; etat.feuille = feuilleRegles; break;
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
      case "vitesse": r.vitesse = el.dataset.v; sauver(); break;
      case "jouer":
      case "recommencer":
        nouvellePartie();
        return;
      case "quitter": etat.gen++; etat.partie = null; etat.question = null; etat.feuille = null; etat.ecran = "accueil"; break;
      case "menu": etat.feuille = feuilleMenu; break;
      case "journal": etat.feuille = feuilleJournal; break;
      case "info-panier": etat.feuille = feuilleTexte("🧺 Le panier", "Des dés qui ne sont à personne. Onigiri, Bentō et Omamori y jettent tes dés : c'est la meilleure façon de t'en débarrasser. Le Pétard et L'ombre du chat obligent une souris à en reprendre. Le panier ne se vide jamais."); break;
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

  // Pour les tests automatiques : accès en lecture à l'état
  window.__nezumi = etat;
  rendre();
})();
