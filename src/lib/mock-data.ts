// Types d'affichage partagés. Le défi du jour et les groupes viennent de Supabase ;
// seuls les scores restent locaux (prochaine étape : les enregistrer).

export type Challenge = {
  id: string; // id du défi du jour (daily_challenges)
  emoji: string;
  title: string;
  description: string;
  points: number;
  durationSec: number; // temps imparti après la notification
  releasedAt: string; // ISO : notification reçue = départ du chrono
  receivedAt: string; // même heure, formatée dans le fuseau du joueur (ex : 14:37)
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
