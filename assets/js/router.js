// =========================================================
// CEAI — Routeur (SPA sans framework)
// Chaque route est associée à une fonction async qui reçoit
// l'élément <main id="zone-contenu"> et y injecte son écran.
//
// Navigation : la route est écrite dans l'adresse (#route). Le
// routeur écoute les changements d'adresse : le bouton retour du
// téléphone (ou du navigateur) ramène donc à la page précédente.
// =========================================================
import { ecranMonProfil } from "./ecrans/membres-profil.js";
import { ecranAnnuaire } from "./ecrans/membres-annuaire.js";
import { ecranMessagerie } from "./ecrans/membres-messagerie.js";
import { ecranCotisationAdherer, ecranCotisationSuivi, ecranCotisationVerser } from "./ecrans/cotisation-membre.js";
import { ecranCotisationArchives } from "./ecrans/cotisation-archives.js";
import { ecranTontineRejoindre, ecranTontineSuivi, ecranTontineVerser } from "./ecrans/tontine-membre.js";
import { ecranTontineArchives } from "./ecrans/tontine-archives.js";
import { ecranBilansAnnuelsArchives } from "./ecrans/bilans-annuels-archives.js";
import { ecranEpargneComptes, ecranEpargneOuvrir, ecranEpargneVerser } from "./ecrans/epargne-membre.js";
import { ecranAccueil } from "./ecrans/accueil.js";
import { ecranAPropos } from "./ecrans/a-propos.js";
import { ecranInvitation } from "./ecrans/invitation-rejoindre.js";
import { ecranPublications } from "./ecrans/publications.js";
import { ecranAdminCotisations } from "./ecrans/admin-cotisations.js";
import { ecranAdminTontine } from "./ecrans/admin-tontine.js";
import { ecranAdminEpargne } from "./ecrans/admin-epargne.js";
import { ecranAdminMembres } from "./ecrans/admin-membres.js";
import { ecranDemandePret } from "./ecrans/demande-pret.js";
import { ecranAdminPrets } from "./ecrans/admin-prets.js";
import { ecranAdminNotifications } from "./ecrans/admin-notifications.js";
import { ecranAdminTableauBord, ecranAdminStatistiques } from "./ecrans/admin-stats.js";
import { ecranAdminPublications } from "./ecrans/admin-publications.js";
import { ecranMesNotes } from "./ecrans/mes-notes.js";
import { exigerCodeAdmin, installerVerrouAdmin } from "./admin-verrou.js";
import { exigerCodeEpargne, verrouillerEpargne } from "./epargne-code.js";

const zoneContenu = document.getElementById("zone-contenu");

// Épargne : code de sécurité à 5 chiffres demandé à chaque visite (voir epargne-code.js)
const gardeEpargne = (ecran) => async (zone) => {
  if (!(await exigerCodeEpargne(zone))) return;
  await ecran(zone);
};

// Table de routage : route -> fonction de rendu
const routes = {
  "accueil": ecranAccueil,
  "cotisation/adherer": ecranCotisationAdherer,
  "cotisation/suivi": ecranCotisationSuivi,
  "cotisation/verser": ecranCotisationVerser,
  "cotisation/archives": ecranCotisationArchives,
  "tontine/rejoindre": ecranTontineRejoindre,
  "tontine/suivi": ecranTontineSuivi,
  "tontine/verser": ecranTontineVerser,
  "tontine/archives": ecranTontineArchives,
  "bilans-annuels": ecranBilansAnnuelsArchives,
  "epargne/comptes": gardeEpargne(ecranEpargneComptes),
  "epargne/ouvrir": gardeEpargne(ecranEpargneOuvrir),
  "epargne/verser": gardeEpargne(ecranEpargneVerser),
  "publications": ecranPublications,
  "prets": ecranDemandePret,
  "membres/annuaire": ecranAnnuaire,
  "membres/profil": ecranMonProfil,
  "membres/messagerie": ecranMessagerie,
  "membres/notes": ecranMesNotes,
  "a-propos": ecranAPropos,
  "admin/tableau-de-bord": ecranAdminTableauBord,
  "admin/membres": ecranAdminMembres,
  "admin/cotisations": ecranAdminCotisations,
  "admin/tontine": ecranAdminTontine,
  "admin/epargne": ecranAdminEpargne,
  "admin/publications": ecranAdminPublications,
  "admin/notifications": ecranAdminNotifications,
  "admin/prets": ecranAdminPrets,
  "admin/statistiques": ecranAdminStatistiques,
};

function routeDepuisUrl() {
  return window.location.hash.replace(/^#\/?/, "") || "accueil";
}

// Affiche l'écran d'une route (ne touche pas à l'historique)
async function afficher(route) {
  zoneContenu.innerHTML = '<p class="chargement">Chargement…</p>';

  // Liens d'invitation : invitation/cotisation/<id> ou invitation/tontine/<id>
  const estInvitation = route.startsWith("invitation/");
  if (!estInvitation && !routes[route]) {
    route = "accueil";
    history.replaceState(null, "", "#accueil");
  }

  // L'épargne se reverrouille dès qu'on la quitte
  if (!route.startsWith("epargne/")) verrouillerEpargne();

  // Espace Administration : code de sécurité exigé. Une fois ouvert, il reste ouvert tant qu'on
  // ne quitte pas l'application (voir admin-verrou.js).
  if (route.startsWith("admin/")) {
    const routeDemandee = route;
    const autorise = await exigerCodeAdmin();
    if (!autorise) {
      if (routeDepuisUrl() !== routeDemandee) return; // déjà parti ailleurs (bouton retour)
      route = "accueil";
      history.replaceState(null, "", "#accueil");
    }
  }

  try {
    if (estInvitation) await ecranInvitation(zoneContenu, route.split("/").slice(1));
    else await routes[route](zoneContenu);
  } catch (erreur) {
    console.error(erreur);
    zoneContenu.innerHTML = '<p class="chargement">Cet écran n\'a pas pu s\'afficher. Réessayez.</p>';
  }

  document.querySelectorAll(".menu-item[data-route]").forEach((bouton) => {
    bouton.classList.toggle("actif", bouton.dataset.route === route);
  });
  window.scrollTo(0, 0);
}

// Aller à une page : on change l'adresse, ce qui crée une entrée dans
// l'historique ; l'écouteur "hashchange" affiche alors la page.
export function naviguerVers(route) {
  if (routeDepuisUrl() === route) return afficher(route); // même page : on la recharge
  window.location.hash = route;
  return Promise.resolve();
}

let routeurInitialise = false;

export function initialiserRouteur() {
  if (!routeurInitialise) {
    routeurInitialise = true;
    installerVerrouAdmin();

    window.addEventListener("ceai:naviguer", (evenement) => naviguerVers(evenement.detail));

    // Bouton retour / avance du téléphone, ou changement d'adresse
    window.addEventListener("hashchange", () => {
      document.getElementById("menu-accordeon").hidden = true;
      document.getElementById("panneau-notifications").hidden = true;
      afficher(routeDepuisUrl());
    });

    document.querySelectorAll(".menu-item[data-route]").forEach((bouton) => {
      bouton.addEventListener("click", () => {
        naviguerVers(bouton.dataset.route);
        document.getElementById("menu-accordeon").hidden = true;
      });
    });
  }

  if (!window.location.hash) history.replaceState(null, "", "#accueil");
  afficher(routeDepuisUrl());
}
