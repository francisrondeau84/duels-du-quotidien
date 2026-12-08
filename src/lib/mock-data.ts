// Défi du jour et scores : encore fictifs (prochaines étapes).
// Les groupes et leurs membres viennent de Supabase.

export type Challenge = {
  id: string;
  emoji: string;
  title: string;
  description: string;
  points: number;
  durationSec: number; // temps imparti après réception du défi
  receivedAt: string; // heure (aléatoire) d'envoi du défi au groupe
  groupName: string;
};

export type Friend = {
  id: string;
  name: string;
  avatar: string; // emoji en attendant de vraies photos de profil
  color: string; // couleur de fond de l'avatar
  points: number;
  streak: number; // jours consécutifs
  postedToday: boolean;
  isMe?: boolean;
};

export const todayChallenge: Challenge = {
  id: "2026-12-08",
  emoji: "🔵",
  title: "Le truc le plus bleu",
  description: "Prends en photo l'objet le plus bleu autour de toi.",
  points: 50,
  durationSec: 120,
  receivedAt: "14:37",
  groupName: "Mon groupe",
};

export const friends: Friend[] = [
  { id: "1", name: "Léa", avatar: "🦊", color: "bg-orange-500", points: 1240, streak: 12, postedToday: true },
  { id: "2", name: "Hugo", avatar: "🐼", color: "bg-sky-500", points: 1185, streak: 8, postedToday: true },
  { id: "me", name: "Toi", avatar: "😎", color: "bg-yellow-400", points: 1090, streak: 5, postedToday: false, isMe: true },
  { id: "3", name: "Inès", avatar: "🐙", color: "bg-pink-500", points: 980, streak: 3, postedToday: false },
  { id: "4", name: "Malik", avatar: "🐸", color: "bg-emerald-500", points: 870, streak: 6, postedToday: true },
  { id: "5", name: "Chloé", avatar: "🦄", color: "bg-violet-500", points: 655, streak: 1, postedToday: false },
  { id: "6", name: "Nathan", avatar: "🐻", color: "bg-amber-700", points: 540, streak: 0, postedToday: false },
];

export const AVATAR_COLORS = [
  "bg-orange-500",
  "bg-sky-500",
  "bg-pink-500",
  "bg-emerald-500",
  "bg-violet-500",
  "bg-amber-600",
  "bg-rose-500",
  "bg-teal-500",
];
