// =========================================================
// CEAI — Données de la fiche "Bilan annuel"
// Même forme que les fiches de clôture (fiche-donnees.js) : cet objet
// est affiché à l'écran et imprimé en PDF par les mêmes outils.
// Aucun accès à la base ici : tout vient de la fonction SQL
// fiche_bilan_annuel(annee) et de la ligne de la table bilans_annuels.
// Services privés (prêts, épargne) : TOTAUX UNIQUEMENT, aucun nom.
// =========================================================

import { fcfa, jour, dateJourComplete } from "./fiche-donnees.js";

const MOIS_LONGS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

const nombre = (v) => Number(v) || 0;
const entier = (v) => String(Math.round(nombre(v)));

function fonctionDuRole(role) {
  return role === "admin" ? "Administrateur" : role === "comptable" ? "Comptable" : "Agent";
}

// Remplit toujours les 12 mois, même si la base n'en renvoie que quelques-uns.
function moisComplets(mensuel) {
  const parMois = new Map((mensuel || []).map((m) => [Number(m.mois), m]));
  return MOIS_LONGS.map((nom, i) => {
    const m = parMois.get(i + 1) || {};
    const cotisation = nombre(m.cotisation);
    const tontine = nombre(m.tontine);
    const epargne = nombre(m.epargne);
    const remboursements = nombre(m.remboursements);
    return { nom, cotisation, tontine, epargne, remboursements, total: cotisation + tontine + epargne + remboursements };
  });
}

function referenceDe(annee, id) {
  return `CEAI-BIL-${annee}-${String(id || "").replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

/*
  Forme attendue de `donnees` (renvoyée par fiche_bilan_annuel) :
  {
    bilan:  { id, annee, statut, mot_final, cree_le, publie_le },
    etabli_par: { nom, role },
    membres_actifs,
    cotisation: { nb_sessions, collecte, penalites, depenses, remboursements, realisations },
    tontine:    { nb_cycles, collecte, penalites, montant_recu },
    epargne:    { comptes_actifs, total_epargne, nb_retraits, total_retraits },
    prets:      { nb_demandes, nb_octroyes, total_octroye, total_rembourse, penalites },
    mensuel:    [ { mois: 1..12, cotisation, tontine, epargne, remboursements } ]
  }
*/
export function construireFicheBilanAnnuel(donnees, { couleur = "#b8860b", lien = "", edite = dateJourComplete() } = {}) {
  const b = donnees.bilan || {};
  const annee = b.annee || new Date().getFullYear();
  const cot = donnees.cotisation || {};
  const ton = donnees.tontine || {};
  const epa = donnees.epargne || {};
  const pre = donnees.prets || {};
  const moisDebut = Number(donnees.mois_debut) || 1;
  const moisFin = Number(donnees.mois_fin) || 12;
  // Seuls les mois de la période choisie apparaissent dans le tableau
  const mois = moisComplets(donnees.mensuel).slice(moisDebut - 1, moisFin);
  const periode =
    moisDebut === 1 && moisFin === 12
      ? `Année complète ${annee}`
      : moisDebut === moisFin
        ? `${MOIS_LONGS[moisDebut - 1]} ${annee}`
        : `${MOIS_LONGS[moisDebut - 1]} à ${MOIS_LONGS[moisFin - 1]} ${annee}`;

  const totalCollecte = nombre(cot.collecte) + nombre(ton.collecte) + nombre(epa.total_epargne) + nombre(pre.total_rembourse);
  const publie = b.statut === "publie";

  const lignesBilan = [
    { rubrique: "Cotisation : dépenses effectuées", montant: fcfa(cot.depenses), detail: "" },
    { rubrique: "Cotisation : remboursements de prêts", montant: fcfa(cot.remboursements), detail: "" },
    { rubrique: "Cotisation : réalisations", montant: fcfa(cot.realisations), detail: "" },
    { rubrique: "Tontine : montants reçus par les bénéficiaires", montant: fcfa(ton.montant_recu), detail: "" },
    { rubrique: "Prêts : total accordé", montant: fcfa(pre.total_octroye), detail: `${entier(pre.nb_octroyes)} prêt(s) accordé(s) sur ${entier(pre.nb_demandes)} demande(s).` },
    { rubrique: "Prêts : total remboursé", montant: fcfa(pre.total_rembourse), detail: `Dont pénalités encaissées : ${fcfa(pre.penalites)}.` },
    { rubrique: "Épargne : versements de l'année", montant: fcfa(epa.total_epargne), detail: `${entier(epa.comptes_actifs)} compte(s) actif(s).` },
    { rubrique: "Épargne : retraits effectués", montant: fcfa(epa.total_retraits), detail: `${entier(epa.nb_retraits)} retrait(s).` },
  ];
  if (b.mot_final) lignesBilan.push({ rubrique: "Mot de conclusion", montant: "", detail: b.mot_final });

  return {
    type: "bilan-annuel",
    id: b.id,
    titreDocument: "BILAN ANNUEL",
    etiquetteType: "ASSOCIATION",
    nom: `Bilan ${annee}`,
    annee: String(annee),
    sousTitre: `Association CEAI · Période : ${periode}`,
    couleur,
    identite: [
      [
        { label: "Période", valeur: periode, poids: 2 },
        { label: "Statut", valeur: publie ? "Publié" : "Brouillon" },
        { label: "Membres actifs", valeur: entier(donnees.membres_actifs) },
      ],
      [
        { label: "Sessions de cotisation", valeur: entier(cot.nb_sessions) },
        { label: "Cycles de tontine", valeur: entier(ton.nb_cycles) },
        { label: "Comptes d'épargne actifs", valeur: entier(epa.comptes_actifs) },
      ],
      [
        { label: "Demandes de prêt", valeur: entier(pre.nb_demandes) },
        { label: "Prêts accordés", valeur: entier(pre.nb_octroyes) },
        { label: "Publié le", valeur: publie ? jour(b.publie_le) : "Non publié" },
      ],
    ],
    tableau: {
      colonnes: [
        { titre: "MOIS", poids: 75, align: "left" },
        { titre: "COTISATION", poids: 88, align: "right" },
        { titre: "TONTINE", poids: 88, align: "right" },
        { titre: "ÉPARGNE", poids: 88, align: "right" },
        { titre: "REMBOURS. PRÊTS", poids: 88, align: "right" },
        { titre: "TOTAL DU MOIS", poids: 88, align: "right" },
      ],
      lignes: mois.map((m) => [m.nom, fcfa(m.cotisation), fcfa(m.tontine), fcfa(m.epargne), fcfa(m.remboursements), fcfa(m.total)]),
      total: [
        "Total général :",
        fcfa(mois.reduce((t, m) => t + m.cotisation, 0)),
        fcfa(mois.reduce((t, m) => t + m.tontine, 0)),
        fcfa(mois.reduce((t, m) => t + m.epargne, 0)),
        fcfa(mois.reduce((t, m) => t + m.remboursements, 0)),
        fcfa(mois.reduce((t, m) => t + m.total, 0)),
      ],
    },
    synthese: [
      { label: "Total des entrées", valeur: fcfa(totalCollecte) },
      { label: "Cotisation collectée", valeur: fcfa(cot.collecte) },
      { label: "Tontine collectée", valeur: fcfa(ton.collecte) },
      { label: "Épargne versée", valeur: fcfa(epa.total_epargne) },
      { label: "Prêts accordés", valeur: fcfa(pre.total_octroye) },
    ],
    bilan: { titre: "Bilan de l'année", lignes: lignesBilan },
    etabliPar: donnees.etabli_par
      ? { nom: donnees.etabli_par.nom || "—", fonction: fonctionDuRole(donnees.etabli_par.role), date: jour(b.publie_le || b.cree_le) }
      : null,
    edite,
    reference: referenceDe(annee, b.id),
    lien,
  };
        }
