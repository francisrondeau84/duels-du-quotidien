"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Check, Images, Loader2, RotateCcw, Send, SwitchCamera } from "lucide-react";

type Facing = "environment" | "user";
type CameraState = "starting" | "ready" | "error";

export default function CameraView({
  submitted,
  onSubmit,
}: {
  submitted: boolean;
  /** Renvoie true si la photo est acceptée (on revient alors à la caméra). */
  onSubmit: (photo: string) => Promise<boolean>;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [facing, setFacing] = useState<Facing>("environment");
  const [state, setState] = useState<CameraState>("starting");
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [flash, setFlash] = useState(false);
  const [sending, setSending] = useState(false);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // Démarre (ou redémarre) le flux caméra quand on change de caméra
  // ou quand on revient de l'aperçu de la photo.
  useEffect(() => {
    if (photo) return;
    let cancelled = false;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setState("error");
        setError(
          "La caméra n'est pas disponible ici (HTTPS requis). Tu peux importer une photo à la place."
        );
        return;
      }
      setState("starting");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setState("ready");
        setError(null);
      } catch (e) {
        if (cancelled) return;
        setState("error");
        setError(
          e instanceof DOMException && e.name === "NotAllowedError"
            ? "Accès à la caméra refusé. Autorise-le dans les réglages du navigateur."
            : "Impossible d'accéder à la caméra."
        );
      }
    }

    start();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [facing, photo, stopStream]);

  function capture() {
    const video = videoRef.current;
    if (!video || state !== "ready") return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // La caméra frontale est affichée en miroir : on garde le même rendu.
    if (facing === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setFlash(true);
    setTimeout(() => setFlash(false), 150);
    setPhoto(canvas.toDataURL("image/jpeg", 0.9));
  }

  function onFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhoto(reader.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  return (
    <section className="relative mx-3 flex-1 overflow-hidden rounded-3xl bg-neutral-900 ring-1 ring-white/10">
      {/* Flux vidéo */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={`absolute inset-0 size-full object-cover ${facing === "user" ? "-scale-x-100" : ""} ${
          photo ? "invisible" : ""
        }`}
      />

      {/* Aperçu de la photo prise */}
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- data URL locale
        <img src={photo} alt="Ta photo" className="absolute inset-0 size-full object-cover" />
      )}

      {/* Analyse en cours par l'arbitre IA */}
      {photo && sending && (
        <div className="absolute inset-0 grid place-items-center bg-black/40 backdrop-blur-[2px]">
          <div className="relative size-40 overflow-hidden rounded-2xl ring-2 ring-yellow-400/80">
            <div className="absolute inset-x-0 h-1 animate-[scan_1.4s_ease-in-out_infinite] bg-yellow-400 shadow-[0_0_20px_4px] shadow-yellow-400/60" />
          </div>
          <p className="absolute bottom-28 text-sm font-semibold">L&apos;arbitre examine ta photo…</p>
        </div>
      )}

      {/* Flash blanc */}
      <div
        className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-150 ${
          flash ? "opacity-80" : "opacity-0"
        }`}
      />

      {/* États chargement / erreur */}
      {!photo && state === "starting" && (
        <div className="absolute inset-0 grid place-items-center text-sm text-white/60">
          <div className="flex flex-col items-center gap-3">
            <div className="size-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
            Ouverture de la caméra…
          </div>
        </div>
      )}
      {!photo && state === "error" && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center">
          <div className="flex flex-col items-center gap-4">
            <Camera className="size-10 text-white/50" strokeWidth={1.5} />
            <p className="text-sm text-white/70">{error}</p>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black active:scale-95"
            >
              Importer une photo
            </button>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={onFilePicked}
      />

      {/* Badge "déjà posté" */}
      {submitted && !photo && (
        <div className="absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-1 rounded-full bg-emerald-500/90 px-3 py-1 text-xs font-semibold shadow-lg">
          <Check className="size-3.5" strokeWidth={3} /> Défi relevé aujourd&apos;hui
        </div>
      )}

      {/* Contrôles */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-around bg-gradient-to-t from-black/70 to-transparent px-6 pb-5 pt-12">
        {photo ? (
          <>
            <button
              onClick={() => setPhoto(null)}
              disabled={sending}
              className="flex items-center gap-2 rounded-full bg-white/15 px-5 py-3 text-sm font-semibold backdrop-blur-md active:scale-95"
            >
              <RotateCcw className="size-4" /> Reprendre
            </button>
            <button
              onClick={async () => {
                setSending(true);
                const accepted = await onSubmit(photo);
                setSending(false);
                if (accepted) setPhoto(null);
              }}
              disabled={sending}
              className="flex items-center gap-2 rounded-full bg-yellow-400 px-6 py-3 text-sm font-bold text-black shadow-lg shadow-yellow-400/30 active:scale-95 disabled:opacity-70"
            >
              {sending ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Verdict…
                </>
              ) : (
                <>
                  Envoyer <Send className="size-4" />
                </>
              )}
            </button>
          </>
        ) : (
          <>
            <button
              aria-label="Importer depuis la galerie"
              onClick={() => fileInputRef.current?.click()}
              className="grid size-12 place-items-center rounded-full bg-white/15 backdrop-blur-md active:scale-95"
            >
              <Images className="size-5" />
            </button>
            <button
              aria-label="Prendre la photo"
              onClick={capture}
              disabled={state !== "ready"}
              className="grid size-20 place-items-center rounded-full border-4 border-white/90 transition active:scale-90 disabled:opacity-40"
            >
              <span className="size-16 rounded-full bg-white" />
            </button>
            <button
              aria-label="Changer de caméra"
              onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))}
              disabled={state === "error"}
              className="grid size-12 place-items-center rounded-full bg-white/15 backdrop-blur-md active:scale-95 disabled:opacity-40"
            >
              <SwitchCamera className="size-5" />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
