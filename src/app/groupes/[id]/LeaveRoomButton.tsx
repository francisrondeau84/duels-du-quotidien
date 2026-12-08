"use client";

import { LogOut, Trash2 } from "lucide-react";
import { useTransition } from "react";
import { leaveRoom } from "@/app/actions/rooms";

export default function LeaveRoomButton({ roomId, isOwner }: { roomId: string; isOwner: boolean }) {
  const [pending, startTransition] = useTransition();
  const label = isOwner ? "Supprimer le groupe" : "Quitter le groupe";

  return (
    <button
      disabled={pending}
      onClick={() => {
        const question = isOwner
          ? "Supprimer ce groupe pour tout le monde ? C'est définitif."
          : "Quitter ce groupe ? Tu pourras revenir avec un lien d'invitation.";
        if (confirm(question)) startTransition(() => leaveRoom(roomId));
      }}
      className="flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-red-400 disabled:opacity-50"
    >
      {isOwner ? <Trash2 className="size-4" /> : <LogOut className="size-4" />} {label}
    </button>
  );
}
