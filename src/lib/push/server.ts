import "server-only";
import { sendNotification, WebPushError, type PushSubscription } from "web-push";

export type PushPayload = {
  title: string;
  body: string;
  url: string;
  tag?: string; // remplace une notification précédente avec le même tag
};

export type StoredSubscription = { id: string; endpoint: string; p256dh: string; auth: string };

export function isPushConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT,
  );
}

/**
 * Envoie une notification à un appareil.
 * Renvoie "gone" si l'abonnement n'existe plus (appli désinstallée, permission retirée) : il faut le supprimer.
 */
export async function sendPush(sub: StoredSubscription, payload: PushPayload): Promise<"sent" | "gone" | "failed"> {
  const subscription: PushSubscription = { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } };
  try {
    await sendNotification(subscription, JSON.stringify(payload), {
      vapidDetails: {
        subject: process.env.VAPID_SUBJECT!,
        publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
        privateKey: process.env.VAPID_PRIVATE_KEY!,
      },
      // Le défi ne dure que 2 minutes : inutile de livrer une notification de plus de 10 min.
      TTL: 600,
      urgency: "high",
      timeout: 10_000,
    });
    return "sent";
  } catch (e) {
    if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) return "gone";
    console.error("[push] échec", e instanceof WebPushError ? `${e.statusCode} ${e.body}` : e);
    return "failed";
  }
}

export type PushJob = { sub: StoredSubscription; payload: PushPayload };

/** Envoie en parallèle (par paquets de 50) ; renvoie les abonnements morts et ceux qui ont réussi. */
export async function sendPushBatch(jobs: PushJob[]) {
  const result = { sent: 0, failed: 0, gone: new Set<string>(), succeeded: new Set<string>() };
  const CHUNK = 50;
  for (let i = 0; i < jobs.length; i += CHUNK) {
    const chunk = jobs.slice(i, i + CHUNK);
    const statuses = await Promise.all(chunk.map((j) => sendPush(j.sub, j.payload)));
    statuses.forEach((status, k) => {
      const id = chunk[k].sub.id;
      if (status === "sent") {
        result.sent++;
        result.succeeded.add(id);
      } else if (status === "gone") result.gone.add(id);
      else result.failed++;
    });
  }
  return { sent: result.sent, failed: result.failed, gone: [...result.gone], succeeded: [...result.succeeded] };
}
