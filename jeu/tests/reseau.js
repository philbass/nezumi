// Fait jouer des parties multijoueur complètes sans téléphone : un hôte, deux invités et des souris IA,
// reliés par un faux réseau (retards, coupures, retour d'un invité en pleine partie).
// Les invités répondent avec l'IA, mais à partir de ce qu'ils voient (leur copie de la partie) :
// si la copie était fausse ou incomplète, leurs réponses seraient refusées ou la partie bloquerait.
//   node jeu/tests/reseau.js [parties]
require("../moteur.js");
require("../ia.js");
require("../reseau.js");
const { Hote, Invite, transports, ANNULE, MINUTEUR } = globalThis.NezumiReseau;
const IA = globalThis.NezumiIA;

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
MINUTEUR.tour = 400; // minuteur accéléré pour le test
MINUTEUR.reaction = 200;

async function unePartie(k) {
  const bus = { retard: 3 };
  const th = transports.memoire(bus);
  const hote = new Hote({ transport: th, pseudo: "Eric", heros: "kiko", code: "TEST" });
  const stats = { questions: 0, annulees: 0, reprises: 0 };
  const invites = ["paul", "lea"].map((pseudo, i) => {
    const t = transports.memoire(bus);
    let annuler = null;
    const inv = new Invite({
      transport: t, pseudo, heros: i ? "goda" : "taro", code: "TEST",
      ui: {
        salon() {},
        refuse(r) { throw new Error("refusé : " + r); },
        evenement: () => dormir(Math.random() * 2),
        question(q, miroir, moi) {
          stats.questions++;
          // la question doit pouvoir se décider avec la seule copie de l'invité
          if (!moi || moi !== miroir.joueurs[moi.idx]) throw new Error("invité introuvable dans sa copie");
          if (q.type === "action") for (const a of q.actions) if (a.type === "carte" && !miroir.peutJouer(moi, a.carte).ok) throw new Error("copie incohérente : " + a.carte);
          return new Promise((ok) => {
            annuler = () => { stats.annulees++; ok(ANNULE); };
            // parfois l'invité réfléchit trop longtemps : le minuteur de l'hôte doit le remplacer
            const lent = Math.random() < 0.03;
            setTimeout(async () => ok(await IA.cerveau(null).choisir(miroir, moi, q)), lent ? 600 : Math.random() * 4);
          });
        },
        annule() { if (annuler) annuler(); },
        reprise() { stats.reprises++; },
      },
    });
    inv.t = t;
    return inv;
  });
  await dormir(30);
  if (hote.places.length !== 3) throw new Error("les invités n'ont pas rejoint : " + hote.places.length);
  hote.ajouterIA("momo");
  const { partie, fin } = hote.lancer({ cerveauHote: IA.cerveau(null), graine: 1000 + k });
  // Léa perd le réseau un moment, puis revient
  setTimeout(() => invites[1].t.couper(true), 40);
  setTimeout(() => { invites[1].t.couper(false); invites[1].reveil(); }, 160);
  const g = await Promise.race([fin, dormir(60000).then(() => { throw new Error("partie bloquée"); })]);
  await dormir(80);
  for (const inv of invites) {
    const m = inv.miroir;
    if (!m || !m.gagnant || m.gagnant.idx !== g.idx) throw new Error("l'invité n'a pas vu la fin");
    partie.joueurs.forEach((j, i) => {
      if (m.joueurs[i].des !== j.des || m.joueurs[i].main.length !== j.main.length) throw new Error("copie différente de la partie");
      if (j.id === inv.id && m.joueurs[i].main.join() !== j.main.join()) throw new Error("main différente");
      if (j.id !== inv.id && m.joueurs[i].main.some((c) => c !== null)) throw new Error("main d'un autre visible");
    });
  }
  hote.fermer();
  invites.forEach((i) => i.arreter());
  return { manches: partie.manche, ...stats };
}

(async () => {
  const n = Number(process.argv[2] || 20);
  let manches = 0, q = 0, an = 0, rep = 0;
  for (let k = 0; k < n; k++) {
    const r = await unePartie(k);
    manches += r.manches; q += r.questions; an += r.annulees; rep += r.reprises;
  }
  console.log(`${n} parties en réseau terminées, ${(manches / n).toFixed(1)} manches en moyenne, ${q} questions aux invités, ${an} remplacées par l'IA (minuteur), ${rep} reprises après coupure.`);
  process.exit(0);
})().catch((e) => { console.error("ÉCHEC :", e.message); process.exit(1); });
