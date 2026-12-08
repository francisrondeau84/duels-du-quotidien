import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { isPushConfigured, sendPushBatch } from "@/lib/push/server";
import { CHALLENGE_END_HOUR, CHALLENGE_START_HOUR } from "@/lib/schedule-config";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * GET /api/cron/dispatch — à appeler toutes les 5 minutes (Vercel Cron ou pg_cron).
 * 1. Tire au sort, pour chaque groupe, le défi et l'heure LOCALE de chaque jour.
 * 2. Libère le défi à chaque joueur dont l'heure locale est passée (selon son fuseau)
 *    et lui envoie la notification.
 * Idempotent : un défi n'est jamais notifié deux fois.
 */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const db = createAdminClient();

  const { data: planned, error: planError } = await db.rpc("plan_daily_challenges", {
    p_start_hour: CHALLENGE_START_HOUR,
    p_end_hour: CHALLENGE_END_HOUR,
  });
  if (planError) return NextResponse.json({ error: planError.message }, { status: 500 });

  const { data: released, error: releaseError } = await db.rpc("release_due_challenges");
  if (releaseError) return NextResponse.json({ error: releaseError.message }, { status: 500 });

  const toNotify = released.filter((r) => r.fresh);
  const summary = {
    planned,
    released: released.length,
    notified: toNotify.length,
    sent: 0,
    failed: 0,
    removed: 0,
    pushConfigured: isPushConfigured(),
  };
  if (!toNotify.length || !summary.pushConfigured) return NextResponse.json(summary);

  // Appareils des joueurs à notifier.
  const { data: subs, error: subError } = await db
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", [...new Set(toNotify.map((r) => r.user_id))]);
  if (subError) return NextResponse.json({ error: subError.message }, { status: 500 });

  // Un joueur dans plusieurs groupes reçoit une notification par groupe.
  const result = await sendPushBatch(
    toNotify.flatMap((rel) =>
      subs
        .filter((sub) => sub.user_id === rel.user_id)
        .map((sub) => ({
          sub,
          payload: {
            title: `${rel.room_emoji} ${rel.room_name} : c'est l'heure du duel !`,
            body: `${rel.challenge_emoji} ${rel.challenge_title} · tu as 2 minutes, go !`,
            url: "/",
            tag: `daily-${rel.daily_id}`,
          },
        })),
    ),
  );

  if (result.gone.length) await db.from("push_subscriptions").delete().in("id", result.gone);
  if (result.succeeded.length) {
    await db.from("push_subscriptions").update({ last_success_at: new Date().toISOString() }).in("id", result.succeeded);
  }

  return NextResponse.json({ ...summary, sent: result.sent, failed: result.failed, removed: result.gone.length });
}
