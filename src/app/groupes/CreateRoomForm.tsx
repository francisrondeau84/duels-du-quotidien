"use client";

import { Plus } from "lucide-react";
import { useActionState } from "react";
import { createRoom, type RoomFormState } from "@/app/actions/rooms";
import { EmojiPicker, ROOM_EMOJIS } from "@/components/ui/EmojiPicker";
import { ErrorText, inputClass } from "@/components/ui/Screen";
import { SubmitButton } from "@/components/ui/SubmitButton";

export default function CreateRoomForm() {
  const [state, action] = useActionState<RoomFormState, FormData>(createRoom, {});
  return (
    <form action={action} className="space-y-4">
      <input name="name" required maxLength={40} placeholder="Nom du groupe (ex : Les Squatteurs)" className={inputClass} />
      <EmojiPicker name="emoji" options={ROOM_EMOJIS} defaultValue="🔥" />
      <ErrorText>{state.error}</ErrorText>
      <SubmitButton>
        <Plus className="size-5" /> Créer et inviter
      </SubmitButton>
    </form>
  );
}
