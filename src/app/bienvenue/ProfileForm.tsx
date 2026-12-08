"use client";

import { useActionState } from "react";
import { saveProfile, type ProfileState } from "@/app/actions/profile";
import { AVATARS, EmojiPicker } from "@/components/ui/EmojiPicker";
import { ErrorText, inputClass } from "@/components/ui/Screen";
import { SubmitButton } from "@/components/ui/SubmitButton";

export default function ProfileForm({
  next,
  defaultName,
  defaultAvatar,
}: {
  next: string;
  defaultName: string;
  defaultAvatar: string;
}) {
  const [state, action] = useActionState<ProfileState, FormData>(saveProfile, {});
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <label className="block space-y-2">
        <span className="text-sm text-white/70">Ton pseudo</span>
        <input
          name="displayName"
          required
          maxLength={24}
          autoComplete="nickname"
          defaultValue={defaultName}
          placeholder="Ex : Léa"
          className={inputClass}
        />
      </label>
      <div className="space-y-2">
        <span className="text-sm text-white/70">Ton avatar</span>
        <EmojiPicker name="avatar" options={AVATARS} defaultValue={defaultAvatar} />
      </div>
      <ErrorText>{state.error}</ErrorText>
      <SubmitButton>C&apos;est parti</SubmitButton>
    </form>
  );
}
