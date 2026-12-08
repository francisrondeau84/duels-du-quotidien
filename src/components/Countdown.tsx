"use client";

import { useSyncExternalStore } from "react";

// Horloge partagée qui avance chaque seconde, côté client uniquement.
function subscribe(callback: () => void) {
  const id = setInterval(callback, 1000);
  return () => clearInterval(id);
}
const getSnapshot = () => Math.floor(Date.now() / 1000);
const getServerSnapshot = () => null;

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

/** Compte à rebours depuis la notification (2 min), puis "En retard". */
export default function Countdown({ startsAt, durationSec }: { startsAt: string; durationSec: number }) {
  const nowSec = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (nowSec === null) return <span className="tabular-nums">--:--</span>;

  const left = durationSec - (nowSec - Math.floor(new Date(startsAt).getTime() / 1000));
  if (left <= 0) return <span className="text-red-400">En retard</span>;

  return (
    <span className={`tabular-nums ${left <= 30 ? "animate-pulse text-red-400" : ""}`}>
      {pad(Math.floor(left / 60))}:{pad(left % 60)}
    </span>
  );
}
