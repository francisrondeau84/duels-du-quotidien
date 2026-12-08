"use client";

import { Check, Copy, Loader2, MessageCircle, RefreshCw, Share2 } from "lucide-react";
import { useState, useSyncExternalStore, useTransition } from "react";
import { regenerateInvite } from "@/app/actions/rooms";
import { inviteMessage, inviteUrl, smsHref, whatsappHref } from "@/lib/invite";

const noop = () => () => {};

/** Copie un texte, avec repli pour les navigateurs sans Clipboard API. */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.8 14.06c-.24.68-1.42 1.31-1.95 1.36-.5.05-.97.23-3.27-.68-2.77-1.09-4.52-3.93-4.66-4.11-.13-.18-1.11-1.48-1.11-2.83s.7-2 .95-2.28c.25-.27.54-.34.72-.34h.52c.17 0 .4-.06.62.47.24.56.79 1.93.86 2.07.07.14.11.3.02.48-.09.18-.14.3-.27.46-.14.16-.29.36-.41.48-.14.14-.28.29-.12.56.16.27.71 1.17 1.52 1.9 1.05.93 1.93 1.22 2.2 1.36.27.14.43.11.59-.07.16-.18.68-.79.86-1.07.18-.27.36-.23.61-.14.25.09 1.58.75 1.85.88.27.14.45.2.52.32.07.11.07.66-.17 1.33Z" />
    </svg>
  );
}

export default function InviteShare({
  roomId,
  room,
  initialCode,
  isOwner,
  highlight = false,
}: {
  roomId: string;
  room: { name: string; emoji: string };
  initialCode: string;
  isOwner: boolean;
  highlight?: boolean;
}) {
  const [code, setCode] = useState(initialCode);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Valeurs disponibles uniquement côté navigateur (évite les écarts d'hydratation).
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const userAgent = useSyncExternalStore(noop, () => navigator.userAgent, () => "");
  const canNativeShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);

  const url = inviteUrl(code, origin);
  const message = inviteMessage(room, url);

  function flash(text: string) {
    setToast(text);
    setTimeout(() => setToast(null), 2500);
  }

  // Les liens restent de vrais <a> : la navigation garde le "geste utilisateur"
  // (sinon iOS bloque l'ouverture de WhatsApp après un await).
  function copyThenOpen() {
    void copyText(message).then((ok) => ok && flash("Message copié, il n'y a plus qu'à l'envoyer !"));
  }

  async function copyOnly() {
    flash((await copyText(message)) ? "Message d'invitation copié ✓" : "Copie impossible, sélectionne le lien");
  }

  async function nativeShare() {
    copyText(message);
    try {
      await navigator.share({ title: `Rejoins « ${room.name} »`, text: message });
    } catch {
      // Partage annulé par l'utilisateur.
    }
  }

  function regenerate() {
    if (!confirm("Créer un nouveau lien ? L'ancien ne fonctionnera plus.")) return;
    startTransition(async () => {
      const res = await regenerateInvite(roomId);
      if (res.code) {
        setCode(res.code);
        setError(null);
        flash("Nouveau lien créé ✓");
      } else setError(res.error ?? "Erreur");
    });
  }

  return (
    <section
      className={`space-y-4 rounded-2xl p-4 ring-1 ${
        highlight ? "bg-yellow-400/10 ring-yellow-400/40" : "bg-white/5 ring-white/10"
      }`}
    >
      <div>
        <h2 className="text-lg font-bold">{highlight ? "Groupe créé ! Invite tes amis 🎉" : "Inviter des amis"}</h2>
        <p className="text-sm text-white/60">Le jeu n&apos;a aucun intérêt seul : envoie ce lien à ta bande.</p>
      </div>

      {/* Aperçu du message */}
      <div className="whitespace-pre-line rounded-xl bg-black/40 p-3 text-sm leading-relaxed text-white/80">
        {message}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <a
          href={whatsappHref(message)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={copyThenOpen}
          className="flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-3 font-semibold text-black active:scale-[0.98]"
        >
          <WhatsAppIcon className="size-5" /> WhatsApp
        </a>
        <a
          href={smsHref(message, userAgent)}
          onClick={copyThenOpen}
          className="flex items-center justify-center gap-2 rounded-full bg-[#0A84FF] px-4 py-3 font-semibold text-white active:scale-[0.98]"
        >
          <MessageCircle className="size-5" /> iMessage
        </a>
        <button
          onClick={copyOnly}
          className="flex items-center justify-center gap-2 rounded-full bg-white/10 px-4 py-3 font-semibold ring-1 ring-white/15 active:scale-[0.98]"
        >
          <Copy className="size-4" /> Copier
        </button>
        {canNativeShare ? (
          <button
            onClick={nativeShare}
            className="flex items-center justify-center gap-2 rounded-full bg-white/10 px-4 py-3 font-semibold ring-1 ring-white/15 active:scale-[0.98]"
          >
            <Share2 className="size-4" /> Autres apps
          </button>
        ) : (
          <div className="grid place-items-center rounded-full bg-white/5 px-3 font-mono text-sm tracking-widest text-white/60">
            {code}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-white/50">
        <span className="truncate font-mono" data-testid="invite-url">
          {url.replace(/^https?:\/\//, "")}
        </span>
        {isOwner && (
          <button onClick={regenerate} disabled={pending} className="flex shrink-0 items-center gap-1 text-yellow-300">
            {pending ? <Loader2 className="size-3 animate-spin" /> : <RefreshCw className="size-3" />} Nouveau lien
          </button>
        )}
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}

      {toast && (
        <div
          role="status"
          className="fixed left-1/2 top-[max(env(safe-area-inset-top),1rem)] z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold shadow-xl"
        >
          <Check className="size-4" /> {toast}
        </div>
      )}
    </section>
  );
}
