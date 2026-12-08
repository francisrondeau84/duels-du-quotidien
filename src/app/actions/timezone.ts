"use server";

import { createClient } from "@/lib/supabase/server";

/** Enregistre le fuseau détecté par le téléphone (les défis tombent à l'heure locale). */
export async function setMyTimezone(timeZone: string) {
  if (typeof timeZone !== "string" || timeZone.length > 64) return { error: "Fuseau invalide." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_my_timezone", { p_tz: timeZone });
  return error ? { error: "Fuseau inconnu." } : { ok: true };
}
