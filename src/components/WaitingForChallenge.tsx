"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import PushToggle from "./PushToggle";

/** Avant la notification : on attend le défi surprise (et on rafraîchit dès qu'il tombe). */
export default function WaitingForChallenge({ startHour, endHour }: { startHour: number; endHour: number }) {
  const router = useRouter();

  useEffect(() => {
    // Le service worker prévient la page ouverte quand la notification arrive.
    const onMessage = (e: MessageEvent) => e.data?.type === "challenge-released" && router.refresh();
    const onVisible = () => document.visibilityState === "visible" && router.refresh();
    navigator.serviceWorker?.addEventListener("message", onMessage);
    document.addEventListener("visibilitychange", onVisible);
    const poll = setInterval(() => document.visibilityState === "visible" && router.refresh(), 60_000);
    return () => {
      navigator.serviceWorker?.removeEventListener("message", onMessage);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(poll);
    };
  }, [router]);

  return (
    <section className="relative mx-3 flex flex-1 flex-col items-center justify-center gap-5 overflow-hidden rounded-3xl bg-neutral-900 p-6 text-center ring-1 ring-white/10">
      <div className="relative grid size-24 place-items-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-yellow-400/20" />
        <span className="relative text-5xl">⏳</span>
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-black">Le défi du jour arrive…</h2>
        <p className="text-sm text-white/60">
          Il tombera à une heure surprise entre {startHour} h et {endHour} h, à ton heure locale. Tu auras alors 2
          minutes chrono.
        </p>
      </div>
      <div className="w-full">
        <PushToggle variant="banner" />
      </div>
    </section>
  );
}
