"use client";

import { Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";
import { primaryButtonClass } from "./Screen";

export function SubmitButton({ children, className = primaryButtonClass }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? <Loader2 className="size-5 animate-spin" /> : children}
    </button>
  );
}
