/*
 * Nezumi : effets sonores, tous fabriqués à la volée avec Web Audio (aucun fichier son à télécharger).
 * Ambiance : koto pincé, bloc de bois, taiko, clochettes de sanctuaire, petits cris de souris.
 * Les notes viennent de la gamme pentatonique « yo » (ré mi sol la si), qui sonne japonaise sans effort.
 *
 * ui.js appelle NezumiSons.jouer(nom, options) au moment exact des animations :
 * départ et arrivée d'un dé qui vole, carte jouée, réaction d'une souris, etc.
 */
(function () {
  "use strict";

  let ctx = null, sortie = null, reverb = null, actif = true;
  const cacheKoto = new Map();

  function contexte() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // chaîne : sources → (reverb) → compresseur doux → volume général
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4;
    sortie = ctx.createGain();
    sortie.gain.value = 0.8;
    sortie.connect(comp).connect(ctx.destination);
    // petite salle en bois : réponse impulsionnelle fabriquée (bruit qui s'éteint)
    reverb = ctx.createConvolver();
    const sr = ctx.sampleRate, n = Math.floor(sr * 1.4);
    const ir = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
    }
    reverb.buffer = ir;
    const retour = ctx.createGain();
    retour.gain.value = 0.28;
    reverb.connect(retour).connect(sortie);
    return ctx;
  }

  /** Les navigateurs (iPhone surtout) n'autorisent le son qu'après un geste : on débloque au premier toucher. */
  function debloquer() {
    const c = contexte();
    if (c && c.state === "suspended") c.resume();
    if (c && !debloquer.fait) {
      // un son vide joué pendant le geste ouvre le haut-parleur sur iOS
      const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource();
      s.buffer = b; s.connect(c.destination); s.start(0);
      debloquer.fait = true;
    }
  }
  ["pointerdown", "touchend", "keydown"].forEach((t) => document.addEventListener(t, debloquer, { passive: true }));

  // ------------------------------------------------------------------ briques de base
  const now = () => ctx.currentTime;
  const NOTES = { D4: 293.66, E4: 329.63, G4: 392, A4: 440, B4: 493.88, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, B5: 987.77, D6: 1174.66, E6: 1318.5, G3: 196, A3: 220, B3: 246.94, D3: 146.83, E3: 164.81 };
  const YO = ["D4", "E4", "G4", "A4", "B4", "D5", "E5", "G5", "A5", "B5", "D6", "E6"].map((n) => NOTES[n]);

  function gain(v, vers) {
    const g = ctx.createGain();
    g.gain.value = v;
    g.connect(vers || sortie);
    return g;
  }
  function envoi(noeud, sec) {
    // une partie du son part dans la reverb
    if (sec) { const g = ctx.createGain(); g.gain.value = sec; noeud.connect(g).connect(reverb); }
  }
  function bruitBuffer() {
    if (bruitBuffer.b) return bruitBuffer.b;
    const n = ctx.sampleRate;
    const b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return (bruitBuffer.b = b);
  }
  /** Bruit filtré : froissement, souffle, grattement. */
  function bruit(t, dur, { type = "bandpass", f = 2000, f2, q = 1, vol = 0.3, att = 0.005, rev = 0 } = {}) {
    const s = ctx.createBufferSource();
    s.buffer = bruitBuffer();
    s.loop = true;
    const fl = ctx.createBiquadFilter();
    fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(fl).connect(g);
    envoi(g, rev);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  /** Note simple avec enveloppe percussive. */
  function note(t, f, dur, { type = "sine", vol = 0.25, att = 0.004, f2, rev = 0, vib = 0 } = {}) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    if (vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = 9; lg.gain.value = f * vib;
      l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.05);
    }
    const g = gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    envoi(g, rev);
    o.start(t); o.stop(t + dur + 0.05);
  }
  /** Corde pincée façon koto (algorithme de Karplus-Strong, calculé une fois par note). */
  function koto(t, f, { vol = 0.35, dur = 1.6, rev = 0.5 } = {}) {
    const cle = Math.round(f);
    let b = cacheKoto.get(cle);
    if (!b) {
      const sr = ctx.sampleRate, n = Math.floor(sr * dur), p = Math.max(2, Math.round(sr / f));
      b = ctx.createBuffer(1, n, sr);
      const d = b.getChannelData(0), ligne = new Float32Array(p);
      for (let i = 0; i < p; i++) ligne[i] = Math.random() * 2 - 1;
      let k = 0, prec = 0;
      for (let i = 0; i < n; i++) {
        const x = ligne[k];
        const y = 0.996 * (0.5 * (x + prec));
        prec = x; ligne[k] = y; d[i] = x;
        k = (k + 1) % p;
      }
      cacheKoto.set(cle, b);
    }
    const s = ctx.createBufferSource();
    s.buffer = b;
    const g = gain(vol);
    s.connect(g); envoi(g, rev);
    s.start(t);
  }
  /** Bloc de bois (mokugyo) : le « toc » des dés. */
  function bois(t, f = 900, vol = 0.35) {
    note(t, f, 0.09, { vol, f2: f * 0.92, rev: 0.15 });
    note(t, f * 2.7, 0.03, { vol: vol * 0.25 });
    bruit(t, 0.025, { f: f * 3, q: 4, vol: vol * 0.4 });
  }
  /** Taiko : grosse caisse grave qui descend. */
  function taiko(t, vol = 0.6) {
    note(t, 120, 0.45, { vol, f2: 52, rev: 0.4 });
    bruit(t, 0.12, { type: "lowpass", f: 900, vol: vol * 0.35 });
  }
  /** Clochette (rin / suzu) : partiels non harmoniques. */
  function cloche(t, f, vol = 0.2, dur = 1.8) {
    [[1, 1], [2.76, 0.45], [5.4, 0.2], [8.9, 0.08]].forEach(([m, v]) => note(t, f * m, dur / m ** 0.3, { vol: vol * v, rev: 0.6 }));
  }

  // ------------------------------------------------------------------ voix des souris
  // Chaque souris a sa hauteur et son caractère : Taro grave et posé, Momo toute aiguë, Gōda chevrotant…
  const VOIX = {
    kiko: { h: 1.15, vib: 0.02, vite: 0.8 },
    taro: { h: 0.62, vib: 0.015, vite: 1.25 },
    yuzu: { h: 1.08, vib: 0.03, vite: 1 },
    bo: { h: 0.95, vib: 0.04, vite: 1.05 },
    goda: { h: 0.74, vib: 0.07, vite: 1.35 },
    momo: { h: 1.32, vib: 0.03, vite: 0.9 },
  };
  /** Un petit cri : glissando de f1 à f2, doublé d'une harmonique pour qu'il ait du corps. */
  function cri(t, v, f1, f2, dur, vol = 0.19) {
    const d = dur * v.vite;
    note(t, f1 * v.h, d, { type: "sine", vol, f2: f2 * v.h, att: 0.012, vib: v.vib, rev: 0.12 });
    note(t, f1 * v.h * 2, d * 0.8, { type: "triangle", vol: vol * 0.18, f2: f2 * v.h * 2, att: 0.012, vib: v.vib });
  }
  function voix(t, heros, r) {
    const v = VOIX[heros] || VOIX.bo;
    switch (r) {
      case "content": // « pi-pyu ! »
        cri(t, v, 1100, 1500, 0.07);
        cri(t + 0.09 * v.vite, v, 1200, 2000, 0.13);
        break;
      case "donne": // petit « hop »
        cri(t, v, 1300, 1700, 0.09, 0.16);
        break;
      case "aie": // « kyuu… » qui retombe
        cri(t, v, 2100, 2300, 0.05, 0.14);
        cri(t + 0.06 * v.vite, v, 2200, 1100, 0.28, 0.16);
        break;
      case "victoire": // « pi pi piii ! »
        cri(t, v, 1200, 1500, 0.07);
        cri(t + 0.1, v, 1300, 1700, 0.07);
        cri(t + 0.2, v, 1400, 2300, 0.3);
        break;
      case "defaite": // soupir
        cri(t, v, 1300, 700, 0.55, 0.12);
        break;
      case "dort": { // ronflement doux
        const d = 0.9 * v.vite;
        bruit(t, d, { type: "bandpass", f: 300 * v.h, f2: 520 * v.h, q: 3, vol: 0.12, att: d * 0.6 });
        note(t, 110 * v.h, d, { type: "triangle", vol: 0.05, att: d * 0.6 });
        cloche(t + d, 2349, 0.035, 0.6);
        break;
      }
      default:
        break;
    }
  }

  // ------------------------------------------------------------------ catalogue
  const S = {
    /** Les dés qui roulent dans le gobelet (pendant `dur` secondes). */
    roule({ n = 5, dur = 0.55 } = {}) {
      const t = now();
      const coups = Math.min(14, 5 + n);
      for (let i = 0; i < coups; i++) bois(t + (i / coups) * dur + Math.random() * 0.03, 700 + Math.random() * 700, 0.12 + Math.random() * 0.08);
      bruit(t, dur, { f: 3500, q: 0.7, vol: 0.05, att: 0.08 });
    },
    /** Les dés se posent : un toc par dé, puis une petite note par fromage, un tintement si une face carte. */
    poses({ faces = [] } = {}) {
      const t = now();
      faces.forEach((f, i) => bois(t + i * 0.035, 520 + i * 25, 0.26));
      const fromages = faces.filter((f) => f === "fromage").length;
      for (let i = 0; i < fromages; i++) koto(t + 0.12 + i * 0.07, YO[3 + i], { vol: 0.17, rev: 0.3 });
      if (faces.includes("carte")) cloche(t + 0.14 + fromages * 0.07, 1760, 0.05, 0.8);
    },
    /** Départ d'un objet qui vole (dé ou carte) : souffle. */
    envol({ carte } = {}) {
      const t = now();
      bruit(t, carte ? 0.35 : 0.45, { f: carte ? 2500 : 900, f2: carte ? 6000 : 2600, q: 1.2, vol: carte ? 0.12 : 0.15, att: 0.15 });
    },
    /** Arrivée : dé sur une souris (toc), dans le panier (pof d'osier), carte (flip). */
    arrivee({ vers, carte } = {}) {
      const t = now();
      if (carte) { bruit(t, 0.08, { f: 4200, q: 1, vol: 0.26 }); note(t, 1600, 0.05, { vol: 0.07 }); return; }
      if (vers === "panier") { bruit(t, 0.14, { type: "lowpass", f: 700, vol: 0.5 }); bois(t + 0.01, 340, 0.28); return; }
      bois(t, 620, 0.32); bois(t + 0.09, 760, 0.13);
    },
    /** C'est à toi : deux notes de koto. Pour les autres : un toc discret. */
    tour({ moi } = {}) {
      const t = now();
      if (moi) { koto(t, NOTES.A4, { vol: 0.3 }); koto(t + 0.12, NOTES.D5, { vol: 0.35 }); }
      else bois(t, 1100, 0.08);
    },
    debut() {
      const t = now();
      taiko(t, 0.5); taiko(t + 0.22, 0.4);
      [0, 2, 4, 5].forEach((k, i) => koto(t + 0.45 + i * 0.1, YO[k + 1], { vol: 0.25 }));
    },
    melange() {
      const t = now();
      for (let i = 0; i < 12; i++) bruit(t + i * 0.035, 0.05, { f: 3000 + Math.random() * 2000, q: 1.5, vol: 0.14 });
    },
    pioche() { S.envol({ carte: true }); },
    voix({ heros, r, decalage = 0 } = {}) { voix(now() + decalage, heros, r); },
    /** Carte jouée : un petit motif par carte, en même temps que la grande carte apparaît. */
    carte({ id } = {}) {
      const t = now();
      // tirage commun : la carte claque sur la table
      bruit(t, 0.09, { f: 3800, q: 0.9, vol: 0.2 });
      switch (id) {
        case "onigiri": // croc !
        case "bento":
          for (let i = 0; i < (id === "bento" ? 4 : 2); i++) bruit(t + 0.12 + i * 0.13, 0.08, { f: 1800, q: 2, vol: 0.22 });
          koto(t + 0.1, NOTES.G4, { vol: 0.2 });
          break;
        case "baluchon": // ballot qui part
          koto(t + 0.05, NOTES.E4, { vol: 0.22 }); koto(t + 0.15, NOTES.B4, { vol: 0.22 });
          break;
        case "petard": // hanabi : sifflet qui monte puis éclate en étincelles
          note(t + 0.05, 600, 0.55, { type: "triangle", vol: 0.07, f2: 2400 });
          bruit(t + 0.6, 0.5, { type: "lowpass", f: 1200, vol: 0.4, rev: 0.6 });
          for (let i = 0; i < 9; i++) note(t + 0.65 + Math.random() * 0.45, 2500 + Math.random() * 3000, 0.08, { vol: 0.04, rev: 0.4 });
          break;
        case "chat": { // ombre du chat : miaou grave, puis toutes les souris crient
          const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = gain(0);
          o.type = "sawtooth";
          o.frequency.setValueAtTime(260, t + 0.1); o.frequency.linearRampToValueAtTime(420, t + 0.35); o.frequency.exponentialRampToValueAtTime(220, t + 0.9);
          fl.type = "bandpass"; fl.Q.value = 3;
          fl.frequency.setValueAtTime(700, t + 0.1); fl.frequency.linearRampToValueAtTime(1500, t + 0.4); fl.frequency.linearRampToValueAtTime(600, t + 0.9);
          g.gain.setValueAtTime(0, t + 0.1); g.gain.linearRampToValueAtTime(0.2, t + 0.25); g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
          o.connect(fl).connect(g); envoi(g, 0.4);
          o.start(t + 0.1); o.stop(t + 1);
          taiko(t + 0.05, 0.4);
          break;
        }
        case "sieste": // berceuse
          [NOTES.B4, NOTES.G4, NOTES.E4].forEach((f, i) => koto(t + 0.1 + i * 0.28, f, { vol: 0.24, rev: 0.7 }));
          break;
        case "lanterne": // chapardage : deux pas feutrés
          koto(t + 0.08, NOTES.D4, { vol: 0.2 }); koto(t + 0.3, NOTES.D4 * 1.06, { vol: 0.2 });
          bruit(t + 0.45, 0.18, { f: 3000, f2: 7000, q: 2, vol: 0.06 });
          break;
        case "the": // matcha : le thé coule, puis un bol tinte
          for (let i = 0; i < 8; i++) note(t + 0.1 + i * 0.05, 500 + Math.random() * 500, 0.05, { vol: 0.08, f2: 900 + Math.random() * 400 });
          cloche(t + 0.55, 1318, 0.06, 1.1);
          break;
        case "eventail": // éventail qui s'ouvre
          bruit(t + 0.05, 0.25, { f: 1200, f2: 4000, q: 0.8, vol: 0.24 });
          bruit(t + 0.3, 0.25, { f: 1200, f2: 4000, q: 0.8, vol: 0.2 });
          break;
        case "omamori": { // dernier dé : grelots de sanctuaire puis gong
          for (let i = 0; i < 6; i++) cloche(t + 0.05 + i * 0.05, 2600 + (i % 2) * 300, 0.04, 0.4);
          cloche(t + 0.45, 392, 0.22, 2.6);
          break;
        }
        case "ombrelle": // wagasa qui s'ouvre d'un coup
          bruit(t, 0.18, { type: "lowpass", f: 600, f2: 2400, vol: 0.5 });
          note(t + 0.05, 300, 0.2, { vol: 0.12, f2: 700 });
          break;
        default:
          break;
      }
    },
    /** Retour à l'envoyeur (hors carte : au moment où le dé repart). */
    ombrelle() { S.carte({ id: "ombrelle" }); },
    /** Taro refuse : « dosukoi ! » au taiko. */
    refus() { const t = now(); taiko(t, 0.6); taiko(t + 0.16, 0.45); },
    /** Momo paie 1 fromage et prend la défausse : pièce + thé. */
    momo() { const t = now(); cloche(t, 2093, 0.07, 0.5); koto(t + 0.12, NOTES.E5, { vol: 0.22 }); },
    /** Vol (Kiko ou Chapardage) : lame de ninja. */
    vol() { const t = now(); bruit(t, 0.22, { type: "highpass", f: 3000, f2: 9000, q: 0.5, vol: 0.22 }); note(t + 0.02, 3800, 0.25, { vol: 0.03, rev: 0.3 }); },
    relance() { const t = now(); bois(t, 800, 0.2); bois(t + 0.08, 1000, 0.18); },
    /** Sensei Gōda regarde la carte du dessus. */
    goda() { cloche(now(), 1175, 0.05, 0.9); },
    endormi() {},
    victoire() {
      const t = now();
      taiko(t, 0.6); taiko(t + 0.18, 0.5); taiko(t + 0.36, 0.7);
      [0, 2, 3, 4, 5, 7, 9].forEach((k, i) => koto(t + 0.5 + i * 0.09, YO[k], { vol: 0.28 }));
      cloche(t + 1.2, 1568, 0.12, 2.4);
    },
    defaite() {
      const t = now();
      [NOTES.D5, NOTES.B4, NOTES.A4, NOTES.E4].forEach((f, i) => koto(t + i * 0.22, f, { vol: 0.24, rev: 0.6 }));
    },
    clic() { bois(now(), 1300, 0.06); },
  };

  window.NezumiSons = {
    /** Joue un son du catalogue ; ne fait rien si le son est coupé ou indisponible. */
    jouer(nom, opts) {
      if (!actif || !S[nom]) return;
      const c = contexte();
      if (!c || c.state !== "running") { if (c) c.resume(); if (!c || c.state !== "running") return; }
      try { S[nom](opts || {}); } catch (e) { /* un son raté ne doit jamais bloquer la partie */ }
    },
    regler(oui) {
      actif = !!oui;
      if (actif) debloquer();
    },
    actif: () => actif,
    debloquer,
  };
})();
