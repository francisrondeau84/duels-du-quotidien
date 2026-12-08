import type { Challenge } from "@/lib/mock-data";
import { Bell, Timer } from "lucide-react";
import Countdown from "./Countdown";

export default function ChallengeHeader({ challenge }: { challenge: Challenge }) {
  return (
    <header className="px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3">
      <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-3 ring-1 ring-white/15 backdrop-blur-md">
        <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-yellow-400/20 text-2xl">
          {challenge.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-yellow-300">
            {challenge.groupName} · +{challenge.points} pts
          </p>
          <h1 className="truncate text-base font-bold leading-tight">{challenge.title}</h1>
          <p className="truncate text-xs text-white/60">{challenge.description}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="flex items-center justify-end gap-1 text-[10px] uppercase tracking-wider text-white/50">
            <Timer className="size-3" /> Reste
          </p>
          <p className="font-mono text-sm font-semibold">
            <Countdown durationSec={challenge.durationSec} />
          </p>
          <p className="flex items-center justify-end gap-1 text-[10px] text-white/50">
            <Bell className="size-3" /> {challenge.receivedAt}
          </p>
        </div>
      </div>
    </header>
  );
}
