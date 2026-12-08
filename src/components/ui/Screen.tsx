import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

/** Conteneur standard des pages secondaires (mobile-first, safe areas). */
export function Screen({
  title,
  backHref,
  action,
  children,
}: {
  title?: string;
  backHref?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-neutral-950 px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)] text-white">
      {(title || backHref || action) && (
        <header className="mb-5 flex h-10 items-center gap-2">
          {backHref && (
            <Link
              href={backHref}
              aria-label="Retour"
              className="-ml-2 grid size-10 place-items-center rounded-full active:bg-white/10"
            >
              <ChevronLeft className="size-6" />
            </Link>
          )}
          {title && <h1 className="flex-1 truncate text-xl font-bold">{title}</h1>}
          {action}
        </header>
      )}
      {children}
    </main>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 ${className}`}>{children}</div>;
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-red-400">
      {children}
    </p>
  );
}

export const inputClass =
  "w-full rounded-xl bg-white/10 px-4 py-3 text-base text-white placeholder:text-white/40 outline-none ring-1 ring-white/15 focus:ring-2 focus:ring-yellow-400";

export const primaryButtonClass =
  "flex w-full items-center justify-center gap-2 rounded-full bg-yellow-400 px-5 py-3.5 text-base font-bold text-black active:scale-[0.98] disabled:opacity-50";

export const secondaryButtonClass =
  "flex w-full items-center justify-center gap-2 rounded-full bg-white/10 px-5 py-3.5 text-base font-semibold text-white ring-1 ring-white/15 active:scale-[0.98] disabled:opacity-50";
