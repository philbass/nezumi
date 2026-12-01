// Fait jouer des parties entre souris IA avec le moteur JavaScript et compare aux chiffres
// Règles v1.1 (7 dés, Omamori, sans Grignoter, pouvoirs rééquilibrés) : durée moyenne ≈ 8,4 / 7,9 / 7,4 / 6,8 manches à 2 / 3 / 4 / 6 joueurs.
// (Règles v1 de outils/simulation.py, 5 dés sans Omamori : 8,6 / 8,1 / 7,6 / 6,9.)
//   node jeu/tests/simulation.js [parties]
require("../moteur.js");
require("../ia.js");
const { Partie } = globalThis.Nezumi;
const IA = globalThis.NezumiIA;
const HEROS = ["kiko", "taro", "yuzu", "bo", "goda", "momo"];

async function campagne(n, parties, graine) {
  const rng = globalThis.Nezumi.hasard(graine);
  const vic = {}, jou = {};
  let total = 0, nulles = 0;
  for (let k = 0; k < parties; k++) {
    const heros = HEROS.slice().sort(() => rng() - 0.5).slice(0, n);
    const p = new Partie({ joueurs: heros.map((h) => ({ heros: h, cerveau: IA.cerveau(null) })), graine: graine * 100000 + k });
    let manches = 0;
    p.ecouteur = async (e) => {
      if (e.type === "manche") { manches = e.manche; if (manches > 60) throw new Error("trop long"); }
    };
    let g;
    try { g = await p.jouer(); } catch (e) { nulles++; continue; }
    total += manches;
    heros.forEach((h) => (jou[h] = (jou[h] || 0) + 1));
    vic[g.heros] = (vic[g.heros] || 0) + 1;
    // invariants
    for (const j of p.joueurs) if (j.des < 0) throw new Error("dés négatifs");
    const cartes = p.pioche.length + p.defausse.length + p.joueurs.reduce((s, j) => s + j.main.length, 0);
    const attendu = Object.values(globalThis.Nezumi.CARTES).reduce((t, c) => t + c.ex, 0);
    if (cartes !== attendu) throw new Error("cartes perdues : " + cartes);
  }
  const taux = Object.keys(jou).map((h) => `${h} ${Math.round((100 * vic[h] || 0) / jou[h])}%`).join("  ");
  console.log(`${n} joueurs : ${(total / (parties - nulles)).toFixed(1)} manches en moyenne, nulles ${nulles} | ${taux}`);
}

(async () => {
  const parties = +process.argv[2] || 2000;
  for (const n of [2, 3, 4, 6]) await campagne(n, parties, n);
})();
