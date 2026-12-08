"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Flame, Trophy } from "lucide-react";
import type { Friend } from "@/lib/mock-data";

const medalColors = ["text-yellow-400", "text-slate-300", "text-amber-600"];

function Row({ friend, rank }: { friend: Friend; rank: number }) {
  return (
    <li
      className={`flex items-center gap-3 rounded-xl px-2 py-1.5 ${
        friend.isMe ? "bg-yellow-400/15 ring-1 ring-yellow-400/40" : ""
      }`}
    >
      <span className="grid w-6 place-items-center text-sm font-bold text-white/60">
        {rank <= 3 ? <Trophy className={`size-4 ${medalColors[rank - 1]}`} /> : rank}
      </span>
      <span className={`relative grid size-9 place-items-center rounded-full ${friend.color} text-lg`}>
        {friend.avatar}
        {friend.postedToday && (
          <span className="absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-emerald-500 ring-2 ring-neutral-950">
            <Check className="size-2.5" strokeWidth={4} />
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{friend.name}</p>
        <p className="flex items-center gap-1 text-[11px] text-white/50">
          {friend.streak > 0 ? (
            <>
              <Flame className="size-3 text-orange-400" /> {friend.streak} j
            </>
          ) : (
            "Pas de série"
          )}
          {" · "}
          {friend.postedToday ? "a posté" : "en attente"}
        </p>
      </div>
      <span className="font-mono text-sm font-bold tabular-nums">{friend.points.toLocaleString("fr-FR")}</span>
    </li>
  );
}

export default function Leaderboard({ friends }: { friends: Friend[] }) {
  const [expanded, setExpanded] = useState(false);
  const sorted = [...friends].sort((a, b) => b.points - a.points);
  const visible = expanded ? sorted : sorted.slice(0, 3);

  return (
    <section className="px-3 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <div className="rounded-2xl bg-white/5 p-2 ring-1 ring-white/10">
        <button
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-between px-2 pb-1 text-left"
        >
          <h2 className="text-xs font-semibold uppercase tracking-wider text-white/60">
            Classement des amis
          </h2>
          <span className="flex items-center gap-0.5 text-xs text-yellow-300">
            {expanded ? "Réduire" : "Tout voir"}
            {expanded ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}
          </span>
        </button>
        <ol className={`space-y-0.5 overflow-y-auto ${expanded ? "max-h-[45dvh]" : ""}`}>
          {visible.map((f) => (
            <Row key={f.id} friend={f} rank={sorted.indexOf(f) + 1} />
          ))}
        </ol>
      </div>
    </section>
  );
}
