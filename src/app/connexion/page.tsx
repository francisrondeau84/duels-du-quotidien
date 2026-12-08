import { Suspense } from "react";
import { Screen } from "@/components/ui/Screen";
import { safeNext } from "@/lib/safe-next";
import LoginForm from "./LoginForm";

export const metadata = { title: "Connexion · Duels du quotidien" };

export default function LoginPage({ searchParams }: PageProps<"/connexion">) {
  return (
    <Screen>
      <div className="flex flex-1 flex-col justify-center gap-8">
        <div className="space-y-3 text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-yellow-400 text-3xl">⚔️</div>
          <h1 className="text-3xl font-black">Duels du quotidien</h1>
          <p className="text-white/60">Un défi surprise par jour. 2 minutes. Tes amis contre toi.</p>
        </div>
        <Suspense>
          <LoginFormWithNext searchParams={searchParams} />
        </Suspense>
        <p className="text-center text-xs text-white/40">Pas de mot de passe : on t&apos;envoie un code par e-mail.</p>
      </div>
    </Screen>
  );
}

async function LoginFormWithNext({ searchParams }: { searchParams: PageProps<"/connexion">["searchParams"] }) {
  const { next } = await searchParams;
  return <LoginForm next={safeNext(next)} />;
}
