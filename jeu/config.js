/*
 * Nezumi : réglages du service en ligne (multijoueur).
 *
 * Coller ici la configuration du projet Firebase « nezumi » (console Firebase › Paramètres du projet ›
 * Vos applications › Application Web › Configuration). Ces valeurs ne sont pas secrètes : elles
 * identifient le projet, et ce sont les règles de sécurité de la base (docs/MULTIJOUEUR.md) qui le protègent.
 *
 * Tant que databaseURL est vide, « Jouer entre amis » fonctionne en mode essai : deux onglets du
 * même navigateur peuvent jouer ensemble, mais pas deux téléphones.
 */
window.NEZUMI_CONFIG = window.NEZUMI_CONFIG || {
  firebase: {
    apiKey: "",
    authDomain: "",
    databaseURL: "",
    projectId: "",
    appId: "",
  },
};
