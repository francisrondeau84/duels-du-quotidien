/** Fenêtre horaire LOCALE des défis surprises (modifiable par variables d'environnement). */
export const CHALLENGE_START_HOUR = Number(process.env.CHALLENGE_START_HOUR ?? 9);
export const CHALLENGE_END_HOUR = Number(process.env.CHALLENGE_END_HOUR ?? 21);
export const CHALLENGE_DURATION_SEC = 120;

/** Date du jour (AAAA-MM-JJ) dans le fuseau du joueur. */
export function todayIn(timeZone: string, now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
}

/** Heure (HH:MM) d'un instant dans le fuseau du joueur. */
export function formatTimeIn(timeZone: string, iso: string) {
  return new Intl.DateTimeFormat("fr-FR", { timeZone, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
