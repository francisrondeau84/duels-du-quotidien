"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CURRENT_ROOM_COOKIE } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

export type RoomFormState = { error?: string };

async function setCurrentRoom(roomId: string) {
  (await cookies()).set(CURRENT_ROOM_COOKIE, roomId, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function createRoom(_prev: RoomFormState, formData: FormData): Promise<RoomFormState> {
  const name = String(formData.get("name") ?? "").trim();
  const emoji = String(formData.get("emoji") ?? "🔥");
  if (name.length < 1 || name.length > 40) return { error: "Le nom doit faire entre 1 et 40 caractères." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_room", { p_name: name, p_emoji: emoji });
  if (error || !data) return { error: error?.message ?? "Impossible de créer le groupe." };

  await setCurrentRoom(data.id);
  redirect(`/groupes/${data.id}?nouveau=1`);
}

export async function joinRoom(code: string) {
  const supabase = await createClient();
  const { data: roomId, error } = await supabase.rpc("join_room", { p_code: code });
  if (error || !roomId) {
    redirect(`/rejoindre/${encodeURIComponent(code)}?erreur=${encodeURIComponent(error?.message ?? "Erreur")}`);
  }
  await setCurrentRoom(roomId);
  redirect("/?bienvenue=1");
}

export async function playInRoom(roomId: string) {
  await setCurrentRoom(roomId);
  redirect("/");
}

export async function regenerateInvite(roomId: string): Promise<{ code?: string; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("regenerate_invite_code", { p_room_id: roomId });
  if (error || !data) return { error: error?.message ?? "Impossible de changer le lien." };
  return { code: data };
}

/** Le créateur supprime le groupe ; un membre le quitte. */
export async function leaveRoom(roomId: string) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/connexion");

  const { data: membership } = await supabase
    .from("room_members")
    .select("role")
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .maybeSingle();

  if (membership?.role === "owner") {
    await supabase.from("rooms").delete().eq("id", roomId);
  } else if (membership) {
    await supabase.from("room_members").delete().eq("room_id", roomId).eq("user_id", userId);
  }

  const jar = await cookies();
  if (jar.get(CURRENT_ROOM_COOKIE)?.value === roomId) jar.delete(CURRENT_ROOM_COOKIE);
  redirect("/groupes");
}
