import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Screen } from "@/components/ui/Screen";
import { getOptionalUser } from "@/lib/dal";
import { safeNext } from "@/lib/safe-next";
import ProfileForm from "./ProfileForm";

export const metadata = { title: "Bienvenue · Duels du quotidien" };

export default function WelcomePage({ searchParams }: PageProps<"/bienvenue">) {
  return (
    <Screen>
      <div className="flex flex-1 flex-col justify-center gap-8">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-black">Bienvenue !</h1>
          <p className="text-white/60">Choisis comment tes amis te verront.</p>
        </div>
        <Suspense>
          <Form searchParams={searchParams} />
        </Suspense>
      </div>
    </Screen>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/bienvenue">["searchParams"] }) {
  const [{ next }, user] = await Promise.all([searchParams, getOptionalUser()]);
  if (!user) redirect("/connexion");
  return <ProfileForm next={safeNext(next)} defaultName={user.displayName ?? ""} defaultAvatar={user.avatar} />;
}
