"use server";

import { isPushConfigured, sendPush } from "@/lib/push/server";
import { createClient } from "@/lib/supabase/server";

type SubscriptionJSON = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

export async function savePushSubscription(sub: SubscriptionJSON, userAgent: string) {
  if (!sub.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return { error: "Abonnement invalide." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: sub.keys.p256dh,
    p_auth: sub.keys.auth,
    p_user_agent: userAgent.slice(0, 300),
  });
  return error ? { error: "Impossible d'activer les notifications." } : { ok: true };
}

export async function removePushSubscription(endpoint: string) {
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return { ok: true };
}

/** Envoie une notification de test aux appareils de l'utilisateur connecté. */
export async function sendTestPush() {
  if (!isPushConfigured()) return { error: "Notifications non configurées sur le serveur (clés VAPID)." };
  const supabase = await createClient();
  const { data: subs } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth");
  if (!subs?.length) return { error: "Aucun appareil abonné." };
  const results = await Promise.all(
    subs.map((s) =>
      sendPush(s, { title: "⚔️ Test réussi !", body: "Tu recevras le défi surprise comme ça.", url: "/", tag: "test" }),
    ),
  );
  const gone = subs.filter((_, i) => results[i] === "gone").map((s) => s.id);
  if (gone.length) await supabase.from("push_subscriptions").delete().in("id", gone);
  const sent = results.filter((r) => r === "sent").length;
  return sent ? { ok: true, sent } : { error: "L'envoi a échoué." };
}
