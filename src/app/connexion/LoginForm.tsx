"use client";

import { Mail } from "lucide-react";
import { useActionState, useState } from "react";
import { sendCode, verifyCode, type AuthState } from "@/app/actions/auth";
import { ErrorText, inputClass } from "@/components/ui/Screen";
import { SubmitButton } from "@/components/ui/SubmitButton";

export default function LoginForm({ next }: { next: string }) {
  const [emailState, emailAction] = useActionState<AuthState, FormData>(sendCode, { step: "email" });
  const [codeState, codeAction] = useActionState<AuthState, FormData>(verifyCode, { step: "code" });
  const [editingEmail, setEditingEmail] = useState(false);

  const onCodeStep = emailState.step === "code" && !editingEmail;

  if (!onCodeStep) {
    return (
      <form action={(fd) => { setEditingEmail(false); emailAction(fd); }} className="space-y-4">
        <label className="block space-y-2">
          <span className="text-sm text-white/70">Ton e-mail</span>
          <input
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            defaultValue={emailState.email}
            placeholder="toi@exemple.com"
            className={inputClass}
          />
        </label>
        <ErrorText>{emailState.error}</ErrorText>
        <SubmitButton>
          <Mail className="size-5" /> Recevoir mon code
        </SubmitButton>
      </form>
    );
  }

  return (
    <form action={codeAction} className="space-y-4">
      <p className="text-sm text-white/70">
        {emailState.info}.{" "}
        <button type="button" onClick={() => setEditingEmail(true)} className="text-yellow-300 underline">
          Changer
        </button>
      </p>
      <input type="hidden" name="email" value={emailState.email} />
      <input type="hidden" name="next" value={next} />
      <input
        name="token"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        required
        autoFocus
        placeholder="000000"
        aria-label="Code à 6 chiffres"
        className={`${inputClass} text-center font-mono text-3xl tracking-[0.5em]`}
      />
      <ErrorText>{codeState.error}</ErrorText>
      <SubmitButton>Valider</SubmitButton>
    </form>
  );
}
