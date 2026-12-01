/*
 * Nezumi : réglages du service en ligne (multijoueur).
 *
 * Coller ici la configuration du projet Firebase « nezumi » (console Firebase › Paramètres du projet ›
 * Vos applications › Application Web › Configuration). Ces valeurs ne sont pas secrètes : elles
 * identifient le projet, et ce sont les règles de sécurité de la base (docs/MULTIJOUEUR.md) qui le protègent.
 *
 * Projet Firebase « nezumi » (nezumi-9d99d), créé par Eric le 1er décembre 2026.
 *
 * Si databaseURL est vide, « Jouer entre amis » fonctionne en mode essai : deux onglets du
 * même navigateur peuvent jouer ensemble, mais pas deux téléphones.
 */
window.NEZUMI_CONFIG = window.NEZUMI_CONFIG || {
  firebase: {
    apiKey: "AIzaSyADpd_TEw0CHUMFd8w0IBYbarJY2U-QEk0",
    authDomain: "nezumi-9d99d.firebaseapp.com",
    databaseURL: "https://nezumi-9d99d-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "nezumi-9d99d",
    appId: "1:799180027526:web:108559ad000accf1564307",
  },
};
