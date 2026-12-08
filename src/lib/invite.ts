/** Lien d'invitation public, ex : https://monapp.com/rejoindre/K7P2QX9M */
export function inviteUrl(code: string, origin: string) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || origin).replace(/\/$/, "");
  return `${base}/rejoindre/${code}`;
}

/** Message pré-écrit collé dans WhatsApp / iMessage. */
export function inviteMessage(room: { name: string; emoji: string }, url: string) {
  return (
    `⚔️ Je te défie sur Duels du quotidien !\n` +
    `Rejoins mon groupe « ${room.emoji} ${room.name} » : chaque jour un défi surprise de 2 minutes, ` +
    `et on verra qui est le plus rapide 😏\n` +
    `👉 ${url}`
  );
}

export function whatsappHref(message: string) {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/** iOS attend "sms:&body=", Android "sms:?body=". */
export function smsHref(message: string, userAgent: string) {
  const isApple = /iPhone|iPad|iPod|Macintosh/.test(userAgent);
  return `sms:${isApple ? "&" : "?"}body=${encodeURIComponent(message)}`;
}
