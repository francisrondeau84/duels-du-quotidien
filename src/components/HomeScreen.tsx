"use client";

import { useState } from "react";
import { todayChallenge, type Friend } from "@/lib/mock-data";
import { validateChallenge, type Verdict } from "@/lib/validate-challenge";
import CameraView from "./CameraView";
import Leaderboard from "./Leaderboard";
import type { StoryData } from "./StoryCard";
import VerdictCard from "./VerdictCard";

/** Points gagnés : la note de l'arbitre ramenée au barème du défi. */
function pointsFor(verdict: Verdict) {
  return verdict.valid ? Math.round((todayChallenge.points * verdict.score) / 100) : 0;
}

/** Partie interactive de l'écran principal : caméra + verdict IA + classement. */
export default function HomeScreen({ initialFriends, groupLabel }: { initialFriends: Friend[]; groupLabel: string }) {
  const [friends, setFriends] = useState(initialFriends);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [story, setStory] = useState<StoryData | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const me = friends.find((f) => f.isMe);
  const submitted = Boolean(me?.postedToday);

  async function handleSubmit(photo: string) {
    const challengeText = `${todayChallenge.title} : ${todayChallenge.description}`;
    try {
      const result = await validateChallenge(photo, challengeText);
      setVerdict(result);
      setStory(
        result.valid
          ? {
              photo,
              verdict: result,
              challengeTitle: todayChallenge.title,
              groupLabel,
              points: pointsFor(result),
              host: new URL(process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).host,
            }
          : null,
      );
      if (result.valid && !submitted) {
        // Scores encore locaux : ils seront enregistrés dans Supabase à l'étape suivante.
        const pts = pointsFor(result);
        setFriends((list) =>
          list.map((f) => (f.isMe ? { ...f, points: f.points + pts, postedToday: true, streak: f.streak + 1 } : f)),
        );
      }
      return result.valid;
    } catch (e) {
      setErrorToast(e instanceof Error ? e.message : "L'arbitre est injoignable.");
      setTimeout(() => setErrorToast(null), 3500);
      return false;
    }
  }

  return (
    <>
      <CameraView submitted={submitted} onSubmit={handleSubmit} />
      <Leaderboard friends={friends} />
      {verdict && (
        <VerdictCard verdict={verdict} points={pointsFor(verdict)} story={story} onClose={() => setVerdict(null)} />
      )}
      {errorToast && (
        <div
          role="alert"
          className="fixed left-1/2 top-[max(env(safe-area-inset-top),1rem)] z-50 w-max max-w-[90vw] -translate-x-1/2 rounded-2xl bg-red-500 px-4 py-2 text-center text-sm font-semibold shadow-xl"
        >
          {errorToast}
        </div>
      )}
    </>
  );
}
