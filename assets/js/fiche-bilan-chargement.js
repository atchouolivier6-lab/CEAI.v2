// =========================================================
// CEAI — Chargement d'un bilan annuel (pour la fiche à l'écran et le PDF)
// Les chiffres sont ceux enregistrés dans le bilan au moment de sa
// génération : un bilan publié ne change plus.
// =========================================================
import { supabase } from "./supabase-client.js";

export async function chargerDonneesBilanAnnuel(id) {
  const { data, error } = await supabase.from("bilans_annuels").select("*").eq("id", id).single();
  if (error) throw error;
  const { donnees, ...bilan } = data;
  return { ...donnees, bilan };
}
