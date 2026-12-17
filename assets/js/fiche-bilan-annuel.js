// =========================================================
// CEAI — Données de la fiche "Bilan annuel"
// Même forme que les fiches de clôture (fiche-donnees.js) : cet objet
// est affiché à l'écran et imprimé en PDF par les mêmes outils.
// Aucun accès à la base ici : tout vient de la fonction SQL
// fiche_bilan_annuel(annee, mois_debut, mois_fin) et de la ligne de la
// table bilans_annuels.
// Services privés (prêts, épargne) : TOTAUX UNIQUEMENT, aucun nom.
// Vocabulaire des prêts : "payé par tranche" (paiements du membre)
// et "soldé" (prêt entièrement réglé), comme sur la fiche de prêt.
// =========================================================

import { fcfa, jour, dateJourComplete } from "./fiche-donnees.js";

const MOIS_LONGS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

const nombre = (v) => Number(v) || 0;
const entier = (v) => String(Math.round(nombre(v)));
const accord = (v) => (nombre(v) > 1 ? "s" : "");
const pluriel = (v, mot) => `${entier(v)} ${mot}${accord(v)}`;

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
    mois_debut, mois_fin, membres_actifs,
    cotisation: { nb_sessions, collecte, penalites, depenses, realisations, dons_benefices },
    tontine:    { nb_cycles, collecte, montant_recu },
    epargne:    { comptes_actifs, total_epargne, nb_retraits, total_retraits },
    prets:      { nb_demandes, nb_octroyes, total_octroye, total_rembourse (= payé par tranche),
                  nb_soldes, total_solde, penalites_soldes,
                  nb_en_cours, capital_en_cours, paye_en_cours, reste_en_cours },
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

  // Entrées d'argent : cotisation + tontine + épargne + prêts payés par tranche + dons et bénéfices
  const totalEntrees =
    nombre(cot.collecte) + nombre(ton.collecte) + nombre(epa.total_epargne) + nombre(pre.total_rembourse) + nombre(cot.dons_benefices);
  const publie = b.statut === "publie";

  const lignesBilan = [
    { rubrique: "Cotisation collectée", montant: fcfa(cot.collecte), detail: `${pluriel(cot.nb_sessions, "session")} de cotisation, dont pénalités de retard : ${fcfa(cot.penalites)}.` },
    { rubrique: "Tontine collectée", montant: fcfa(ton.collecte), detail: `${pluriel(ton.nb_cycles, "cycle")} de tontine.` },
    { rubrique: "Épargne versée", montant: fcfa(epa.total_epargne), detail: `${pluriel(epa.comptes_actifs, "compte")} d'épargne actif${accord(epa.comptes_actifs)}.` },
    { rubrique: "Prêts : payé par tranche", montant: fcfa(pre.total_rembourse), detail: "Paiements par tranche validés par l'équipe." },
    { rubrique: "Dons et bénéfices", montant: fcfa(cot.dons_benefices), detail: "Total des dons reçus et des bénéfices notés dans les bilans de session de la période." },
    { rubrique: "Total des entrées", montant: fcfa(totalEntrees), detail: "Cotisation, tontine, épargne, paiements par tranche des prêts, dons et bénéfices." },

    { rubrique: "Dépenses effectuées", montant: fcfa(cot.depenses), detail: "" },
    { rubrique: "Réalisations", montant: fcfa(cot.realisations), detail: "" },
    { rubrique: "Tontine : montants reçus par les bénéficiaires", montant: fcfa(ton.montant_recu), detail: "" },
    { rubrique: "Épargne : retraits effectués", montant: fcfa(epa.total_retraits), detail: `${pluriel(epa.nb_retraits, "retrait")}.` },

    { rubrique: "Prêts : total accordé", montant: fcfa(pre.total_octroye), detail: `${pluriel(pre.nb_octroyes, "prêt")} accordé${accord(pre.nb_octroyes)} sur ${pluriel(pre.nb_demandes, "demande")}.` },
    { rubrique: "Prêts soldés", montant: fcfa(pre.total_solde), detail: `${pluriel(pre.nb_soldes, "prêt")} soldé${accord(pre.nb_soldes)}, dont pénalités de retard : ${fcfa(pre.penalites_soldes)}.` },
    {
      rubrique: "Prêts en cours",
      montant: fcfa(pre.capital_en_cours),
      detail: `${pluriel(pre.nb_en_cours, "prêt")} non soldé${accord(pre.nb_en_cours)} · déjà payé par tranche : ${fcfa(pre.paye_en_cours)}.`,
    },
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
        { label: "Prêts accordés", valeur: entier(pre.nb_octroyes) },
        { label: "Soldés / en cours", valeur: `${entier(pre.nb_soldes)} / ${entier(pre.nb_en_cours)}` },
        { label: "Publié le", valeur: publie ? jour(b.publie_le) : "Non publié" },
      ],
    ],
    tableau: {
      colonnes: [
        { titre: "MOIS", poids: 75, align: "left" },
        { titre: "COTISATION", poids: 88, align: "right" },
        { titre: "TONTINE", poids: 88, align: "right" },
        { titre: "ÉPARGNE", poids: 88, align: "right" },
        { titre: "PAYÉ PAR TRANCHE", poids: 88, align: "right" },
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
      { label: "Total des entrées", valeur: fcfa(totalEntrees) },
      { label: "Total des dépenses", valeur: fcfa(cot.depenses) },
      { label: "Total des réalisations", valeur: fcfa(cot.realisations) },
      { label: "Prêts accordés", valeur: fcfa(pre.total_octroye) },
      { label: "Total non soldé", valeur: fcfa(pre.reste_en_cours) },
    ],
    bilan: {
      titre: "Bilan de l'année",
      lignes: lignesBilan,
      pied: {
        rubrique: "Total non soldé",
        montant: fcfa(pre.reste_en_cours),
        detail: "Reste du capital des prêts en cours, après les paiements par tranche (hors pénalités en cours).",
      },
    },
    etabliPar: donnees.etabli_par
      ? { nom: donnees.etabli_par.nom || "—", fonction: fonctionDuRole(donnees.etabli_par.role), date: jour(b.publie_le || b.cree_le) }
      : null,
    edite,
    reference: referenceDe(annee, b.id),
    lien,
  };
  }
