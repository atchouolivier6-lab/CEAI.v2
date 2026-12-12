// =========================================================
// CEAI — Un seul versement en attente à la fois
// Utilisé par les écrans de versement (cotisation, tontine, épargne)
// et de remboursement de prêt :
//  - tant qu'un versement attend sa validation, le formulaire est
//    remplacé par une carte « Versement en attente » ;
//  - le bouton est verrouillé pendant l'envoi (plus de double clic) ;
//  - un message clair confirme que la déclaration a été faite.
// =========================================================
import { alerter } from "./dialogues.js";

function echapper(texte) {
  return String(texte ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Carte affichée à la place du formulaire quand un versement attend déjà sa validation
// montant, date, lieu : textes déjà formatés (ex. "5 000 FCFA", "12 nov. 2026", "la session « Octobre »")
export function carteEnAttente({ montant, date, lieu = "", qui = "un agent", nature = "versement" }) {
  return `
    <div class="carte" style="border:1px solid var(--or-texte); margin-bottom:16px">
      <p style="margin:0; font-family:var(--police-titre); font-size:17px">${nature === "remboursement" ? "Remboursement" : "Versement"} en attente de validation</p>
      <p style="margin:10px 0 0; font-size:14px">
        Vous avez déclaré <strong>${echapper(montant)}</strong> le ${echapper(date)}${lieu ? ` pour ${echapper(lieu)}` : ""}.
      </p>
      <p style="margin:8px 0 0; font-size:13px; line-height:1.5; color:var(--texte-secondaire)">
        Il sera validé par ${echapper(qui)}. Vous pourrez en déclarer un autre une fois celui-ci validé : inutile de le déclarer à nouveau.
      </p>
    </div>`;
}

// Verrouille le bouton pendant l'envoi ; renvoie la fonction qui le déverrouille
export function verrouillerBouton(bouton, texteEnvoi = "Envoi en cours…") {
  const texteInitial = bouton.textContent;
  bouton.disabled = true;
  bouton.textContent = texteEnvoi;
  return () => {
    bouton.disabled = false;
    bouton.textContent = texteInitial;
  };
}

// Erreur « doublon » renvoyée par la base quand un versement est déjà en attente (voir versements-un-seul-en-attente.sql)
export const estDoublon = (erreur) => erreur?.code === "23505";

// Message de confirmation affiché juste après la déclaration
export function messageDeclare({ montant, qui = "un agent", nature = "versement" }) {
  const titre = nature === "remboursement" ? "Remboursement déclaré" : "Versement déclaré";
  return alerter(
    `Votre ${nature} de ${montant} a bien été déclaré.\nIl est en attente de validation par ${qui}.\nVous pourrez en déclarer un autre une fois celui-ci validé.`,
    { titre }
  );
}
