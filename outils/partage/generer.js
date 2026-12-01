// Fabrique l'image d'aperçu de partage (Open Graph, 1200×630) à partir du gabarit apercu.html.
//   node outils/partage/generer.js
// Demande Playwright (Chromium). Sortie : jeu/img/partage.jpg
const path = require("path");
const { chromium } = require("playwright");

(async () => {
  const navigateur = await chromium.launch();
  const page = await navigateur.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto("file://" + path.join(__dirname, "apercu.html"));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle");
  const sortie = path.join(__dirname, "..", "..", "jeu", "img", "partage.jpg");
  await page.screenshot({ path: sortie, type: "jpeg", quality: 86 });
  await navigateur.close();
  console.log("Écrit :", sortie);
})();
