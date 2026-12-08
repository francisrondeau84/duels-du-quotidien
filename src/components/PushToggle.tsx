"use client";

import { Bell, BellOff, BellRing, Loader2, Share } from "lucide-react";
import { useEffect, useState } from "react";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/app/actions/push";
import { detectPushSupport, getRegistration, urlBase64ToUint8Array, type PushSupport } from "@/lib/push/client";

type State = "loading" | "off" | "on" | "denied";

/**
 * Activation des notifications du défi surprise.
 * variant "banner" : bandeau compact (accueil) ; "card" : réglage complet avec test (page Groupes).
 */
export default function PushToggle({ variant = "card" }: { variant?: "banner" | "card" }) {
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const s = detectPushSupport();
    let cancelled = false;
    (async () => {
      let next: State = "off";
      if (s === "supported") {
        if (Notification.permission === "denied") next = "denied";
        else {
          const sub = await (await getRegistration()).pushManager.getSubscription();
          // Resynchronise le serveur (ex : autre compte connecté auparavant sur ce téléphone).
          if (sub) await savePushSubscription(sub.toJSON(), navigator.userAgent);
          next = sub && Notification.permission === "granted" ? "on" : "off";
        }
      }
      if (!cancelled) {
        setSupport(s);
        setState(next);
      }
    })().catch(() => !cancelled && (setSupport(s), setState("off")));
    return () => {
      cancelled = true;
    };
  }, []);

  async function enable() {
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) throw new Error("Clé VAPID manquante");
      const reg = await getRegistration();
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
      const res = await savePushSubscription(sub.toJSON(), navigator.userAgent);
      if (res.error) throw new Error(res.error);
      setState("on");
    } catch (e) {
      console.error(e);
      setMessage("Impossible d'activer les notifications sur cet appareil.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    const sub = await (await getRegistration()).pushManager.getSubscription();
    if (sub) {
      await removePushSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setState("off");
    setBusy(false);
  }

  async function test() {
    setBusy(true);
    const res = await sendTestPush();
    setMessage(res.error ?? "Notification envoyée !");
    setBusy(false);
  }

  if (support === null || state === "loading") return null;
  if (variant === "banner" && (state === "on" || support === "unsupported" || support === "dev")) return null;

  const explanation =
    support === "needs-install" ? (
      <>
        Sur iPhone, ajoute d&apos;abord l&apos;app à l&apos;écran d&apos;accueil : <Share className="inline size-4" />{" "}
        Partager → « Sur l&apos;écran d&apos;accueil ».
      </>
    ) : support === "unsupported" ? (
      "Ce navigateur ne gère pas les notifications."
    ) : support === "dev" ? (
      "Disponible dans la version de production (npm run build && npm start)."
    ) : state === "denied" ? (
      "Notifications bloquées : réactive-les dans les réglages du navigateur."
    ) : state === "on" ? (
      "Tu seras prévenu dès que le défi tombe (entre 9 h et 21 h, à ton heure locale)."
    ) : (
      "Le défi tombe à une heure surprise : active les notifications pour avoir tes 2 minutes."
    );

  const canEnable = support === "supported" && state === "off";

  if (variant === "banner") {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-yellow-400/10 p-3 text-left ring-1 ring-yellow-400/30">
        <BellRing className="size-6 shrink-0 text-yellow-300" />
        <p className="flex-1 text-xs text-white/80">{explanation}</p>
        {canEnable && (
          <button
            onClick={enable}
            disabled={busy}
            className="shrink-0 rounded-full bg-yellow-400 px-3 py-2 text-xs font-bold text-black disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : "Activer"}
          </button>
        )}
      </div>
    );
  }

  return (
    <section className="space-y-3 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
      <div className="flex items-center gap-3">
        {state === "on" ? <Bell className="size-5 text-emerald-400" /> : <BellOff className="size-5 text-white/50" />}
        <h2 className="flex-1 font-bold">Notifications du défi</h2>
        <span className={`text-xs font-semibold ${state === "on" ? "text-emerald-400" : "text-white/50"}`}>
          {state === "on" ? "Activées" : "Désactivées"}
        </span>
      </div>
      <p className="text-sm text-white/60">{explanation}</p>
      {canEnable && (
        <button onClick={enable} disabled={busy} className="w-full rounded-full bg-yellow-400 py-3 font-bold text-black disabled:opacity-60">
          {busy ? <Loader2 className="mx-auto size-5 animate-spin" /> : "Activer les notifications"}
        </button>
      )}
      {state === "on" && (
        <div className="flex gap-2">
          <button onClick={test} disabled={busy} className="flex-1 rounded-full bg-white/10 py-2.5 text-sm font-semibold ring-1 ring-white/15 disabled:opacity-60">
            Tester
          </button>
          <button onClick={disable} disabled={busy} className="flex-1 rounded-full py-2.5 text-sm font-semibold text-white/60 disabled:opacity-60">
            Désactiver
          </button>
        </div>
      )}
      {message && <p role="status" className="text-sm text-white/80">{message}</p>}
    </section>
  );
}
