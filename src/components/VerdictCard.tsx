"use client";

import { CheckCircle2, Download, CircleFadingPlus, Loader2, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { canShareFile, renderStoryImage, shareStoryImage } from "@/lib/story-image";
import type { Verdict } from "@/lib/validate-challenge";
import StoryCard, { type StoryData } from "./StoryCard";

/** Fenêtre du verdict ; si le défi est validé, propose la carte à partager en Story. */
export default function VerdictCard({
  verdict,
  points,
  story,
  onClose,
}: {
  verdict: Verdict;
  points: number;
  story: StoryData | null;
  onClose: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [renderError, setRenderError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Génère l'image dès l'ouverture : au clic, le partage part sans attendre.
  useEffect(() => {
    if (!story || !cardRef.current) return;
    let cancelled = false;
    let url: string | null = null;
    renderStoryImage(cardRef.current)
      .then((f) => {
        if (cancelled) return;
        url = URL.createObjectURL(f);
        setFile(f);
        setPreview(url);
      })
      .catch((e) => {
        console.error(e);
        if (!cancelled) setRenderError(true);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [story]);

  async function share() {
    if (!file) return;
    const result = await shareStoryImage(file, `J'ai relevé le défi « ${story?.challengeTitle} » : ${verdict.score}/100 😎`);
    if (result === "downloaded") setNotice("Image enregistrée : ajoute-la à ta Story depuis ta galerie.");
  }

  const valid = verdict.valid;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verdict-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 pb-[max(env(safe-area-inset-bottom),1rem)] backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      {/* Carte à capturer, hors de l'écran */}
      {story && (
        <div aria-hidden className="pointer-events-none fixed top-0 left-[-10000px]">
          <StoryCard ref={cardRef} data={story} />
        </div>
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-full w-full max-w-md flex-col gap-4 overflow-y-auto rounded-3xl p-5 ring-1 ${
          valid ? "bg-emerald-950 ring-emerald-400/40" : "bg-red-950 ring-red-400/40"
        }`}
      >
        <div className="flex items-center gap-3">
          {valid ? <CheckCircle2 className="size-10 text-emerald-400" /> : <XCircle className="size-10 text-red-400" />}
          <div className="flex-1">
            <h2 id="verdict-title" className="text-xl font-black">
              {valid ? "Validé !" : "Refusé"}
            </h2>
            <p className="text-sm text-white/60">Note de l&apos;arbitre : {verdict.score}/100</p>
          </div>
          {valid && <span className="rounded-full bg-yellow-400 px-3 py-1 text-sm font-black text-black">+{points} pts</span>}
        </div>

        {story ? (
          <>
            {/* Aperçu = exactement l'image partagée */}
            <div className="mx-auto aspect-[9/16] h-[min(48dvh,420px)] overflow-hidden rounded-2xl bg-black/40 ring-1 ring-white/10">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element -- blob local
                <img src={preview} alt="Ta carte de victoire" className="size-full object-cover" />
              ) : renderError ? (
                <div className="grid size-full place-items-center p-4 text-center text-sm text-white/60">
                  Impossible de créer la carte. « {verdict.comment} »
                </div>
              ) : (
                <div className="grid size-full place-items-center">
                  <Loader2 className="size-8 animate-spin text-white/50" />
                </div>
              )}
            </div>
            <button
              onClick={share}
              disabled={!file}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] px-5 py-3.5 font-bold text-white active:scale-[0.98] disabled:opacity-50"
            >
              {file && !canShareFile(file) ? <Download className="size-5" /> : <CircleFadingPlus className="size-5" />}
              {file && !canShareFile(file) ? "Télécharger pour ta Story" : "Partager en Story"}
            </button>
            {notice && <p className="text-center text-sm text-white/70">{notice}</p>}
            <button onClick={onClose} className="w-full py-2 text-sm font-semibold text-white/70">
              Fermer
            </button>
          </>
        ) : (
          <>
            <blockquote className="rounded-2xl bg-black/30 p-4 text-base leading-snug">« {verdict.comment} »</blockquote>
            <button
              autoFocus
              onClick={onClose}
              className="w-full rounded-full bg-white px-5 py-3 font-bold text-black active:scale-[0.98]"
            >
              {valid ? "Trop fort" : "Je retente"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
