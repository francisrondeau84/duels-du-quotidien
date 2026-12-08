"use client";

import { useState } from "react";
import { todayChallenge, type Friend } from "@/lib/mock-data";
import CameraView from "./CameraView";
import Leaderboard from "./Leaderboard";

/** Partie interactive de l'écran principal : caméra + classement. */
export default function HomeScreen({ initialFriends }: { initialFriends: Friend[] }) {
  const [friends, setFriends] = useState(initialFriends);
  const [toast, setToast] = useState<string | null>(null);
  const submitted = friends.some((f) => f.isMe && f.postedToday);

  function handleSubmit() {
    // Simulation : en vrai on enverra la photo à l'API.
    if (!submitted) {
      setFriends((list) =>
        list.map((f) =>
          f.isMe ? { ...f, points: f.points + todayChallenge.points, postedToday: true, streak: f.streak + 1 } : f
        )
      );
      setToast(`Photo envoyée ! +${todayChallenge.points} pts`);
    } else {
      setToast("Photo remplacée ✓");
    }
    setTimeout(() => setToast(null), 2500);
  }

  return (
    <>
      <CameraView submitted={submitted} onSubmit={handleSubmit} />
      <Leaderboard friends={friends} />
      {toast && (
        <div
          role="status"
          className="fixed left-1/2 top-[max(env(safe-area-inset-top),1rem)] z-50 -translate-x-1/2 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold shadow-xl"
        >
          {toast}
        </div>
      )}
    </>
  );
}
