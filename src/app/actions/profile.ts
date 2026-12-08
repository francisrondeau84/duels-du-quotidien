"use server";

import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

export type ProfileState = { error?: string };

export async function saveProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const displayName = String(formData.get("displayName") ?? "").trim();
  const avatar = String(formData.get("avatar") ?? "😎");
  const next = safeNext(formData.get("next"));

  if (displayName.length < 1 || displayName.length > 24) {
    return { error: "Ton pseudo doit faire entre 1 et 24 caractères." };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/connexion");

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName, avatar })
    .eq("id", userId);
  if (error) return { error: "Impossible d'enregistrer ton profil." };

  redirect(next);
}
