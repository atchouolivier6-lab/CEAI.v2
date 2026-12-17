// =========================================================
// CEAI — Code de sécurité de l'épargne (5 chiffres)
// L'épargne est personnelle et privée : à chaque visite de la section
// Épargne, le membre saisit son code. Le code est défini à la première
// visite (ou à l'ouverture du premier compte), puis vérifié par la base :
// il n'est jamais comparé ni stocké dans le navigateur.
// L'épargne se reverrouille quand on la quitte, et quand l'application
// reste en arrière-plan plus de 2 minutes.
// =========================================================
import { supabase } from "./supabase-client.js";

const DELAI_ARRIERE_PLAN_MS = 2 * 60 * 1000;

let deverrouillePour = null; // identifiant de connexion du membre dont l'épargne est ouverte
let masqueDepuis = null;
let ecouteInstallee = false;

export function verrouillerEpargne() {
  deverrouillePour = null;
}

async function idConnexion() {
  const { data } = await supabase.auth.getSession();
  return data?.session?.user?.id || null;
}

function installerEcouteArrierePlan() {
  if (ecouteInstallee) return;
  ecouteInstallee = true;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      masqueDepuis = Date.now();
      return;
    }
    if (deverrouillePour && masqueDepuis && Date.now() - masqueDepuis > DELAI_ARRIERE_PLAN_MS) {
      verrouillerEpargne();
      // Si on est sur un écran d'épargne, on le recharge : le code sera redemandé
      if (window.location.hash.startsWith("#epargne/")) {
        window.dispatchEvent(new CustomEvent("ceai:naviguer", { detail: window.location.hash.replace(/^#\/?/, "") }));
      }
    }
    masqueDepuis = null;
  });
}

const ENTETE = `<h2 class="titre-section">Épargne</h2><hr class="trait-or" />`;
const STYLE_CHAMP =
  "width:100%; box-sizing:border-box; padding:14px 12px; font-size:24px; letter-spacing:10px; text-align:center; border-radius:8px; border:1px solid var(--bordure); background:var(--fond-carte); color:var(--texte)";
const STYLE_SECONDAIRE = "background:var(--fond-carte-claire); color:var(--texte)";

// Le champ n'accepte que des chiffres, 5 au maximum
function limiterAuxChiffres(champ) {
  champ.addEventListener("input", () => {
    champ.value = champ.value.replace(/\D/g, "").slice(0, 5);
  });
}

function afficherErreur(zone, message) {
  const p = zone.querySelector("#code-erreur");
  p.textContent = message;
  p.hidden = false;
}

function boutonRetour(zone) {
  zone.querySelector("#code-retour").addEventListener("click", () => {
    window.location.hash = "accueil";
  });
}

// ---- Premier passage : définir et confirmer son code ----
function ecranCreation(zone, reussi) {
  zone.innerHTML =
    ENTETE +
    `<div class="carte">
      <p style="margin:0; font-weight:500">Créez votre code de sécurité</p>
      <p style="margin:6px 0 14px; font-size:13px; color:var(--texte-secondaire)">
        Votre épargne est personnelle et privée. Choisissez un code à 5 chiffres : il vous sera demandé à chaque visite,
        pour que personne d'autre ne puisse ouvrir votre épargne avec votre téléphone.
        Évitez les suites (12345) et les chiffres identiques (11111).
      </p>
      <label for="code-1" style="font-size:13px">Code à 5 chiffres</label>
      <input id="code-1" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="5" autocomplete="off" style="${STYLE_CHAMP}; margin:4px 0 12px" />
      <label for="code-2" style="font-size:13px">Confirmez le code</label>
      <input id="code-2" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="5" autocomplete="off" style="${STYLE_CHAMP}; margin:4px 0 8px" />
      <p id="code-erreur" role="alert" style="margin:8px 0 0; font-size:13px; color:var(--danger)" hidden></p>
      <button id="code-valider" class="bouton" style="margin-top:12px; width:100%">Enregistrer mon code</button>
      <button id="code-retour" class="bouton" style="margin-top:8px; width:100%; ${STYLE_SECONDAIRE}">Retour à l'accueil</button>
      <p style="margin:12px 0 0; font-size:12px; color:var(--texte-secondaire)">Retenez bien ce code : en cas d'oubli, l'administrateur devra le réinitialiser.</p>
    </div>`;

  const champ1 = zone.querySelector("#code-1");
  const champ2 = zone.querySelector("#code-2");
  limiterAuxChiffres(champ1);
  limiterAuxChiffres(champ2);
  boutonRetour(zone);

  const bouton = zone.querySelector("#code-valider");
  bouton.addEventListener("click", async () => {
    zone.querySelector("#code-erreur").hidden = true;
    if (!/^\d{5}$/.test(champ1.value)) return afficherErreur(zone, "Le code doit contenir exactement 5 chiffres.");
    if (champ1.value !== champ2.value) return afficherErreur(zone, "Les deux codes ne sont pas identiques.");
    bouton.disabled = true;
    const { error } = await supabase.rpc("epargne_code_definir", { p_code: champ1.value });
    bouton.disabled = false;
    if (error) return afficherErreur(zone, error.message);
    reussi();
  });
}

// ---- Visites suivantes : saisir son code ----
function ecranSaisie(zone, reussi) {
  zone.innerHTML =
    ENTETE +
    `<div class="carte">
      <p style="margin:0; font-weight:500">Code de sécurité</p>
      <p style="margin:6px 0 14px; font-size:13px; color:var(--texte-secondaire)">Saisissez votre code à 5 chiffres pour accéder à votre épargne.</p>
      <input id="code-saisie" aria-label="Code de sécurité" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="5" autocomplete="off" style="${STYLE_CHAMP}" />
      <p id="code-erreur" role="alert" style="margin:8px 0 0; font-size:13px; color:var(--danger)" hidden></p>
      <button id="code-valider" class="bouton" style="margin-top:12px; width:100%">Déverrouiller</button>
      <button id="code-retour" class="bouton" style="margin-top:8px; width:100%; ${STYLE_SECONDAIRE}">Retour à l'accueil</button>
      <p style="margin:12px 0 0; font-size:12px; color:var(--texte-secondaire)">Code oublié ? Demandez à l'administrateur de le réinitialiser.</p>
    </div>`;

  const champ = zone.querySelector("#code-saisie");
  const bouton = zone.querySelector("#code-valider");
  limiterAuxChiffres(champ);
  boutonRetour(zone);
  champ.focus();

  const verifier = async () => {
    zone.querySelector("#code-erreur").hidden = true;
    if (!/^\d{5}$/.test(champ.value)) return afficherErreur(zone, "Saisissez les 5 chiffres de votre code.");
    bouton.disabled = true;
    const { data, error } = await supabase.rpc("epargne_code_verifier", { p_code: champ.value });
    bouton.disabled = false;
    champ.value = "";
    if (error) return afficherErreur(zone, "Vérification impossible pour le moment. Réessayez.");
    if (data?.ok) return reussi();
    if (data?.bloque_minutes) {
      return afficherErreur(zone, `Trop d'essais. Réessayez dans ${data.bloque_minutes} minute${data.bloque_minutes > 1 ? "s" : ""}.`);
    }
    const restantes = Number(data?.restantes) || 0;
    afficherErreur(zone, `Code incorrect. Il vous reste ${restantes} essai${restantes > 1 ? "s" : ""}.`);
    champ.focus();
  };

  bouton.addEventListener("click", verifier);
  champ.addEventListener("keydown", (evt) => {
    if (evt.key === "Enter") verifier();
  });
}

// Renvoie true quand l'épargne est déverrouillée ; false si le membre part ailleurs.
export async function exigerCodeEpargne(zone) {
  const id = await idConnexion();
  if (!id) return false;
  installerEcouteArrierePlan();
  if (deverrouillePour === id) return true;

  zone.innerHTML = ENTETE + `<p class="chargement">Chargement…</p>`;
  const { data: existe, error } = await supabase.rpc("epargne_code_existe");
  if (error) {
    zone.innerHTML = ENTETE + `<p style="color:var(--danger)">Impossible de vérifier votre code de sécurité pour le moment. Réessayez.</p>`;
    return false;
  }

  return new Promise((resolve) => {
    const abandon = () => resolve(false); // le membre a quitté l'écran (bouton retour, menu...)
    window.addEventListener("hashchange", abandon, { once: true });
    const reussi = () => {
      window.removeEventListener("hashchange", abandon);
      deverrouillePour = id;
      resolve(true);
    };
    if (existe) ecranSaisie(zone, reussi);
    else ecranCreation(zone, reussi);
  });
}
