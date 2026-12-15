// =========================================================
// CEAI — Écran "Bilans annuels"
// Membres actifs : consultent et téléchargent les bilans publiés.
// Admin et comptable : voient aussi les brouillons, génèrent le bilan
// d'une année et rédigent le mot de conclusion.
// Admin seul : publie (ou supprime) un bilan.
// =========================================================
import { supabase } from "../supabase-client.js";
import { idProfilCourant } from "../mon-profil.js";
import { ouvrirFiche, preparerFiche, telechargerPdf, avecAttente } from "../fiche-archive.js";
import { confirmer, alerter } from "../dialogues.js";

const STYLE_SECONDAIRE = "background:var(--fond-carte-claire); color:var(--texte)";

const MOIS_LONGS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

function periodeCourte(b) {
  const debut = b.mois_debut || 1;
  const fin = b.mois_fin || 12;
  if (debut === 1 && fin === 12) return "année complète";
  if (debut === fin) return MOIS_COURTS[debut - 1];
  return `${MOIS_COURTS[debut - 1]} à ${MOIS_COURTS[fin - 1]}`;
}

function echapper(texte) {
  return String(texte ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function formaterDate(dateIso) {
  return dateIso ? new Date(dateIso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

async function monRole() {
  const moiId = await idProfilCourant();
  const { data } = await supabase.from("profils").select("role").eq("id", moiId).single();
  return data?.role || "";
}

// Exécute une action avec le bouton bloqué ; affiche l'erreur telle quelle
async function executer(bouton, action) {
  const texteInitial = bouton.textContent;
  bouton.disabled = true;
  bouton.textContent = "Un instant…";
  try {
    await action();
  } catch (erreur) {
    alerter("Erreur : " + (erreur.message || erreur));
    bouton.disabled = false;
    bouton.textContent = texteInitial;
  }
}

export async function ecranBilansAnnuelsArchives(conteneur) {
  const entete = `<h2 class="titre-section">Bilans annuels</h2><hr class="trait-or" />`;
  conteneur.innerHTML = entete + `<p class="chargement">Chargement…</p>`;

  const [{ data, error }, role] = await Promise.all([
    supabase.from("bilans_annuels").select("id, annee, statut, mot_final, cree_le, publie_le, mois_debut, mois_fin").order("annee", { ascending: false }),
    monRole(),
  ]);
  if (error) {
    conteneur.innerHTML = entete + `<p style="color:var(--danger)">Impossible de charger les bilans pour le moment.</p>`;
    return;
  }

  const estAdmin = role === "admin";
  const gere = ["admin", "comptable"].includes(role);
  const bilans = data || [];
  const recharger = () => ecranBilansAnnuelsArchives(conteneur);

  const anneeCourante = new Date().getFullYear();
  const options = [0, 1, 2, 3].map((d) => `<option value="${anneeCourante - d}">${anneeCourante - d}</option>`).join("");

  const moisCourant = new Date().getMonth() + 1;
  const optionsMois = (choisi) =>
    MOIS_LONGS.map((nom, i) => `<option value="${i + 1}"${i + 1 === choisi ? " selected" : ""}>${nom}</option>`).join("");
  const styleChamp = "padding:10px 12px; font-size:14px; border-radius:8px; border:1px solid var(--bordure); background:var(--fond-carte); color:var(--texte)";

  const generation = gere
    ? `<div class="carte" style="margin-bottom:14px">
         <p style="margin:0 0 8px; font-weight:500">Générer le bilan d'une année</p>
         <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap">
           <select id="bilan-annee" aria-label="Année" style="${styleChamp}">${options}</select>
         </div>
         <p style="margin:10px 0 4px; font-size:12px; color:var(--texte-secondaire)">Mois pendant lesquels l'activité a eu lieu</p>
         <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap">
           <label style="font-size:13px">De <select id="bilan-mois-debut" style="${styleChamp}">${optionsMois(1)}</select></label>
           <label style="font-size:13px">à <select id="bilan-mois-fin" style="${styleChamp}">${optionsMois(moisCourant)}</select></label>
         </div>
         <button id="bilan-generer" class="bouton" style="margin-top:10px">Générer le bilan</button>
         <p style="margin:8px 0 0; font-size:12px; color:var(--texte-secondaire)">Seuls les mois choisis sont comptés dans le bilan. Il est créé en brouillon : seuls l'administrateur et le comptable le voient, jusqu'à sa publication.</p>
       </div>`
    : "";

  const cartes = bilans.length
    ? bilans
        .map((b) => {
          const publie = b.statut === "publie";
          const etat = publie
            ? `Publié le ${formaterDate(b.publie_le)}`
            : `<span style="color:var(--or-texte); font-weight:500">Brouillon</span> · généré le ${formaterDate(b.cree_le)}`;
          const periode = `Période : ${periodeCourte(b)}`;
          const boutonsGestion =
            gere && !publie
              ? `<button class="bouton" data-mot="${b.id}" style="${STYLE_SECONDAIRE}">Mot de conclusion</button>
                 <button class="bouton" data-actualiser="${b.annee}" data-debut="${b.mois_debut || 1}" data-fin="${b.mois_fin || 12}" style="${STYLE_SECONDAIRE}">Actualiser les chiffres</button>
                 ${estAdmin ? `<button class="bouton" data-publier="${b.id}" data-annee="${b.annee}">Publier</button>` : ""}`
              : "";
          return `<div class="carte" data-carte="${b.id}">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px">
              <div>
                <p style="margin:0; font-weight:500">Bilan ${b.annee}</p>
                <p style="margin:2px 0 0; font-size:12px; color:var(--texte-secondaire)">${periode} · ${etat}</p>
              </div>
              ${estAdmin ? `<button data-supprimer="${b.id}" data-annee="${b.annee}" class="bouton-icone" aria-label="Supprimer" style="color:var(--danger)">✕</button>` : ""}
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px">
              <button class="bouton" data-fiche="${b.id}" data-annee="${b.annee}">Voir la fiche</button>
              <button class="bouton" data-pdf="${b.id}" style="${STYLE_SECONDAIRE}">Télécharger le PDF</button>
              ${boutonsGestion}
            </div>
            <div data-zone-mot="${b.id}" hidden style="margin-top:10px">
              <textarea maxlength="600" rows="3" placeholder="Mot de conclusion de l'année (facultatif)"
                style="width:100%; box-sizing:border-box; padding:10px 12px; font-size:14px; border-radius:8px; border:1px solid var(--bordure); background:var(--fond-carte); color:var(--texte)">${echapper(b.mot_final || "")}</textarea>
              <button class="bouton" data-enregistrer-mot="${b.id}" style="margin-top:6px">Enregistrer</button>
            </div>
          </div>`;
        })
        .join("")
    : `<p style="color:var(--texte-secondaire)">${gere ? "Aucun bilan pour le moment. Génère celui d'une année ci-dessus." : "Aucun bilan annuel publié pour le moment."}</p>`;

  conteneur.innerHTML = entete + generation + `<div id="liste-bilans">${cartes}</div>`;

  // Générer (ou actualiser) le brouillon d'une année
  const boutonGenerer = conteneur.querySelector("#bilan-generer");
  boutonGenerer?.addEventListener("click", () =>
    executer(boutonGenerer, async () => {
      const annee = Number(conteneur.querySelector("#bilan-annee").value);
      const debut = Number(conteneur.querySelector("#bilan-mois-debut").value);
      const fin = Number(conteneur.querySelector("#bilan-mois-fin").value);
      if (fin < debut) throw new Error("Le mois de fin doit être le même que le mois de début, ou venir après.");
      const { error: erreur } = await supabase.rpc("generer_bilan_annuel", { p_annee: annee, p_mois_debut: debut, p_mois_fin: fin });
      if (erreur) throw erreur;
      await recharger();
    })
  );

  conteneur.querySelector("#liste-bilans").addEventListener("click", async (evt) => {
    const bouton = evt.target.closest("button");
    if (!bouton) return;
    const d = bouton.dataset;

    if (d.fiche) {
      ouvrirFiche(conteneur, { type: "bilan-annuel", id: d.fiche, nom: `Bilan ${d.annee}`, retour: recharger });
    } else if (d.pdf) {
      await avecAttente(bouton, async () => telechargerPdf(await preparerFiche("bilan-annuel", d.pdf)));
    } else if (d.mot) {
      const zone = conteneur.querySelector(`[data-zone-mot="${d.mot}"]`);
      zone.hidden = !zone.hidden;
    } else if (d.enregistrerMot) {
      const zone = conteneur.querySelector(`[data-zone-mot="${d.enregistrerMot}"]`);
      const mot = zone.querySelector("textarea").value.trim();
      await executer(bouton, async () => {
        const { error: erreur } = await supabase.from("bilans_annuels").update({ mot_final: mot || null }).eq("id", d.enregistrerMot);
        if (erreur) throw erreur;
        await recharger();
      });
    } else if (d.actualiser) {
      await executer(bouton, async () => {
        const { error: erreur } = await supabase.rpc("generer_bilan_annuel", {
          p_annee: Number(d.actualiser),
          p_mois_debut: Number(d.debut),
          p_mois_fin: Number(d.fin),
        });
        if (erreur) throw erreur;
        await recharger();
      });
    } else if (d.publier) {
      if (!(await confirmer(`Publier le bilan ${d.annee} ? Il sera visible de tous les membres actifs et ne pourra plus être modifié.`))) return;
      await executer(bouton, async () => {
        const { error: erreur } = await supabase.rpc("publier_bilan_annuel", { p_id: d.publier });
        if (erreur) throw erreur;
        await recharger();
      });
    } else if (d.supprimer) {
      if (!(await confirmer(`Supprimer définitivement le bilan ${d.annee} ? Cette action est irréversible.`))) return;
      const { error: erreur } = await supabase.from("bilans_annuels").delete().eq("id", d.supprimer);
      if (erreur) {
        alerter("Erreur : " + erreur.message);
        return;
      }
      recharger();
    }
  });
}
