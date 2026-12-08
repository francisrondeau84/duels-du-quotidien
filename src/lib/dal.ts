import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Challenge } from "@/lib/mock-data";
import { CHALLENGE_DURATION_SEC, formatTimeIn, todayIn } from "@/lib/schedule-config";
import { createClient } from "@/lib/supabase/server";

export const CURRENT_ROOM_COOKIE = "duels_room";

export type Profile = { id: string; displayName: string | null; avatar: string; timezone: string };
export type RoomSummary = {
  id: string;
  name: string;
  emoji: string;
  role: "owner" | "member";
  memberCount: number;
};
export type RoomMember = {
  id: string;
  displayName: string;
  avatar: string;
  role: "owner" | "member";
  joinedAt: string;
};

/** Utilisateur connecté (vérifié côté serveur) ou null. Mis en cache pour la requête. */
export const getOptionalUser = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, avatar, timezone")
    .eq("id", userId)
    .single();

  return {
    id: userId,
    displayName: profile?.display_name ?? null,
    avatar: profile?.avatar ?? "😎",
    timezone: profile?.timezone ?? "Europe/Paris",
  };
});

/** Utilisateur connecté avec un pseudo ; sinon redirige vers la connexion ou l'accueil. */
export async function requireUser(next = "/"): Promise<Profile & { displayName: string }> {
  const user = await getOptionalUser();
  if (!user) redirect(`/connexion?next=${encodeURIComponent(next)}`);
  if (!user.displayName) redirect(`/bienvenue?next=${encodeURIComponent(next)}`);
  return user as Profile & { displayName: string };
}

export const getMyRooms = cache(async (): Promise<RoomSummary[]> => {
  const user = await getOptionalUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("room_members")
    .select("role, joined_at, rooms!inner(id, name, emoji, room_members(count))")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: false });
  if (error) throw error;

  return data.map((row) => ({
    id: row.rooms.id,
    name: row.rooms.name,
    emoji: row.rooms.emoji,
    role: row.role as RoomSummary["role"],
    memberCount: row.rooms.room_members[0]?.count ?? 1,
  }));
});

/** Groupe actif : celui choisi (cookie) s'il est valide, sinon le plus récent. */
export async function getCurrentRoom(): Promise<RoomSummary | null> {
  const rooms = await getMyRooms();
  const chosen = (await cookies()).get(CURRENT_ROOM_COOKIE)?.value;
  return rooms.find((r) => r.id === chosen) ?? rooms[0] ?? null;
}

export async function getRoom(roomId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("rooms")
    .select("id, name, emoji, invite_code, created_by")
    .eq("id", roomId)
    .maybeSingle();
  return data; // null si inexistant ou si je n'en suis pas membre (RLS)
}

export async function getRoomMembers(roomId: string): Promise<RoomMember[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("room_members")
    .select("role, joined_at, profiles!inner(id, display_name, avatar)")
    .eq("room_id", roomId)
    .order("joined_at", { ascending: true });
  if (error) throw error;
  return data.map((m) => ({
    id: m.profiles.id,
    displayName: m.profiles.display_name ?? "Joueur",
    avatar: m.profiles.avatar,
    role: m.role as RoomMember["role"],
    joinedAt: m.joined_at,
  }));
}

/** Aperçu d'une invitation, avec le statut "déjà membre" de l'utilisateur courant. */
export async function getInvitePreview(code: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_invite_preview", { p_code: code });
  return data?.[0] ?? null;
}

/**
 * Défi du jour du groupe, s'il a déjà été libéré pour ce joueur (sinon null :
 * le défi tombera à une heure surprise). "Aujourd'hui" = date locale du joueur.
 */
export async function getTodayChallenge(
  room: { id: string; name: string; emoji: string },
  user: Profile,
): Promise<Challenge | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("daily_challenges")
    .select("id, challenges!inner(emoji, title, description, points), daily_releases!inner(released_at)")
    .eq("room_id", room.id)
    .eq("day", todayIn(user.timezone))
    .eq("daily_releases.user_id", user.id)
    .maybeSingle();
  const release = data?.daily_releases[0];
  if (!data || !release) return null;

  return {
    id: data.id,
    emoji: data.challenges.emoji,
    title: data.challenges.title,
    description: data.challenges.description,
    points: data.challenges.points,
    durationSec: CHALLENGE_DURATION_SEC,
    releasedAt: release.released_at,
    receivedAt: formatTimeIn(user.timezone, release.released_at),
    groupName: `${room.emoji} ${room.name}`,
  };
}
