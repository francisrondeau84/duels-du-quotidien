"use client";

import { useSyncExternalStore } from "react";

// Horloge partagée qui avance chaque seconde, côté client uniquement.
function subscribe(callback: () => void) {
  const id = setInterval(callback, 1000);
  return () => clearInterval(id);
}
const getSnapshot = () => Math.floor(Date.now() / 1000);
const getServerSnapshot = () => null;

// Données fictives : le chrono démarre à l'ouverture de l'app.
// Plus tard, il partira de l'heure de la notification push.
let startedAt: number | null = null;

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

/** Compte à rebours du défi (2 min par défaut), puis "En retard". */
export default function Countdown({ durationSec }: { durationSec: number }) {
  const nowSec = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (nowSec === null) return <span className="tabular-nums">--:--</span>;
  startedAt ??= nowSec;

  const left = durationSec - (nowSec - startedAt);
  if (left <= 0) return <span className="text-red-400">En retard</span>;

  return (
    <span className={`tabular-nums ${left <= 30 ? "animate-pulse text-red-400" : ""}`}>
      {pad(Math.floor(left / 60))}:{pad(left % 60)}
    </span>
  );
}
