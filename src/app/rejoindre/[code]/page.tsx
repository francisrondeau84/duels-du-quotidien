import { AlertTriangle, LogIn, Users } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { joinRoom } from "@/app/actions/rooms";
import { primaryButtonClass, Screen, secondaryButtonClass } from "@/components/ui/Screen";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { getInvitePreview, getOptionalUser } from "@/lib/dal";
import { createAnonClient } from "@/lib/supabase/server";

const CODE_RE = /^[A-Za-z0-9]{4,16}$/;

/** Aperçu public (sans session), mis en cache : sert à l'aperçu du lien dans WhatsApp / iMessage. */
async function getPublicPreview(code: string) {
  "use cache";
  cacheLife("minutes");
  if (!CODE_RE.test(code)) return null;
  const { data } = await createAnonClient().rpc("get_invite_preview", { p_code: code });
  return data?.[0] ?? null;
}

export async function generateMetadata({ params }: PageProps<"/rejoindre/[code]">): Promise<Metadata> {
  const { code } = await params;
  const room = await getPublicPreview(code);
  if (!room) return { title: "Invitation · Duels du quotidien" };
  const title = `${room.owner_name ?? "Un ami"} te défie dans « ${room.emoji} ${room.name} »`;
  const description = "Un défi surprise de 2 minutes par jour. Rejoins le groupe sur Duels du quotidien.";
  return { title, description, openGraph: { title, description, siteName: "Duels du quotidien" } };
}

export default function JoinPage({ params, searchParams }: PageProps<"/rejoindre/[code]">) {
  return (
    <Screen>
      <div className="flex flex-1 flex-col justify-center">
        <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-white/5" />}>
          <Invite params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </Screen>
  );
}

async function Invite({
  params,
  searchParams,
}: {
  params: PageProps<"/rejoindre/[code]">["params"];
  searchParams: PageProps<"/rejoindre/[code]">["searchParams"];
}) {
  const [{ code }, { erreur }] = await Promise.all([params, searchParams]);
  const [user, room] = await Promise.all([
    getOptionalUser(),
    CODE_RE.test(code) ? getInvitePreview(code) : Promise.resolve(null),
  ]);

  if (!room) {
    return (
      <div className="space-y-4 text-center">
        <AlertTriangle className="mx-auto size-12 text-yellow-400" />
        <h1 className="text-2xl font-bold">Lien invalide</h1>
        <p className="text-white/60">Ce lien a peut-être été remplacé. Demande-en un nouveau à ton ami.</p>
        <Link href="/" className={secondaryButtonClass}>
          Retour à l&apos;accueil
        </Link>
      </div>
    );
  }

  const here = `/rejoindre/${code}`;

  return (
    <div className="space-y-8 text-center">
      <div className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-wider text-yellow-300">Invitation</p>
        <div className="mx-auto grid size-24 place-items-center rounded-3xl bg-white/10 text-6xl">{room.emoji}</div>
        <div className="space-y-1">
          <h1 className="text-3xl font-black">{room.name}</h1>
          <p className="text-white/60">
            <strong className="text-white">{room.owner_name ?? "Un ami"}</strong> te défie !
          </p>
          <p className="flex items-center justify-center gap-1 text-sm text-white/50">
            <Users className="size-4" /> {room.member_count} joueur{room.member_count > 1 ? "s" : ""} déjà dedans
          </p>
        </div>
        <p className="text-sm text-white/60">
          Chaque jour, à une heure surprise, un défi de 2 minutes. Le plus rapide marque le plus de points.
        </p>
      </div>

      {erreur && <p className="text-sm text-red-400">{String(erreur)}</p>}

      {room.is_member ? (
        <Link href="/" className={primaryButtonClass}>
          Tu es déjà dans ce groupe : jouer
        </Link>
      ) : user ? (
        <form action={joinRoom.bind(null, code)}>
          <SubmitButton>Rejoindre le groupe</SubmitButton>
        </form>
      ) : (
        <Link href={`/connexion?next=${encodeURIComponent(here)}`} className={primaryButtonClass}>
          <LogIn className="size-5" /> Se connecter pour rejoindre
        </Link>
      )}
    </div>
  );
}
