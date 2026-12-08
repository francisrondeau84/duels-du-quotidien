"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import type { Verdict } from "@/lib/validate-challenge";

/** Carte du verdict de l'arbitre, affichée par-dessus l'écran. */
export default function VerdictCard({
  verdict,
  points,
  onClose,
}: {
  verdict: Verdict;
  points: number;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verdict-title"
      className="fixed inset-0 z-50 grid place-items-end bg-black/60 p-4 pb-[max(env(safe-area-inset-bottom),1rem)] backdrop-blur-sm sm:place-items-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md space-y-4 rounded-3xl p-5 ring-1 ${
          verdict.valid ? "bg-emerald-950 ring-emerald-400/40" : "bg-red-950 ring-red-400/40"
        }`}
      >
        <div className="flex items-center gap-3">
          {verdict.valid ? (
            <CheckCircle2 className="size-10 text-emerald-400" />
          ) : (
            <XCircle className="size-10 text-red-400" />
          )}
          <div className="flex-1">
            <h2 id="verdict-title" className="text-xl font-black">
              {verdict.valid ? "Validé !" : "Refusé"}
            </h2>
            <p className="text-sm text-white/60">Note de l&apos;arbitre : {verdict.score}/100</p>
          </div>
          {verdict.valid && (
            <span className="rounded-full bg-yellow-400 px-3 py-1 text-sm font-black text-black">+{points} pts</span>
          )}
        </div>
        <blockquote className="rounded-2xl bg-black/30 p-4 text-base leading-snug">« {verdict.comment} »</blockquote>
        <button
          autoFocus
          onClick={onClose}
          className="w-full rounded-full bg-white px-5 py-3 font-bold text-black active:scale-[0.98]"
        >
          {verdict.valid ? "Trop fort" : "Je retente"}
        </button>
      </div>
    </div>
  );
}
