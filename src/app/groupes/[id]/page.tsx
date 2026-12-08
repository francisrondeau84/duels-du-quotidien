import { Crown, Play } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { playInRoom } from "@/app/actions/rooms";
import InviteShare from "@/components/InviteShare";
import { Card, Screen } from "@/components/ui/Screen";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { getRoom, getRoomMembers, requireUser } from "@/lib/dal";
import LeaveRoomButton from "./LeaveRoomButton";

export const metadata = { title: "Groupe · Duels du quotidien" };

export default function RoomPage({ params, searchParams }: PageProps<"/groupes/[id]">) {
  return (
    <Screen backHref="/groupes">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-white/5" />}>
        <RoomDetails params={params} searchParams={searchParams} />
      </Suspense>
    </Screen>
  );
}

async function RoomDetails({
  params,
  searchParams,
}: {
  params: PageProps<"/groupes/[id]">["params"];
  searchParams: PageProps<"/groupes/[id]">["searchParams"];
}) {
  const [{ id }, { nouveau }] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/groupes/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [room, members] = await Promise.all([getRoom(id), getRoomMembers(id)]);
  if (!room) notFound();
  const isOwner = room.created_by === user.id;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <span className="grid size-16 place-items-center rounded-2xl bg-white/10 text-4xl">{room.emoji}</span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-black">{room.name}</h1>
          <p className="text-sm text-white/50">
            {members.length} joueur{members.length > 1 ? "s" : ""} · 20 max
          </p>
        </div>
      </div>

      <form action={playInRoom.bind(null, room.id)}>
        <SubmitButton>
          <Play className="size-5" /> Jouer dans ce groupe
        </SubmitButton>
      </form>

      <InviteShare
        roomId={room.id}
        room={{ name: room.name, emoji: room.emoji }}
        initialCode={room.invite_code}
        isOwner={isOwner}
        highlight={nouveau === "1"}
      />

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-white/60">Membres</h2>
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-white/10 text-xl">{m.avatar}</span>
              <span className="flex-1 truncate font-medium">
                {m.displayName}
                {m.id === user.id && <span className="text-white/40"> (toi)</span>}
              </span>
              {m.role === "owner" && <Crown className="size-4 text-yellow-400" aria-label="Créateur" />}
            </li>
          ))}
        </ul>
        {members.length === 1 && (
          <p className="text-sm text-white/50">Personne d&apos;autre pour l&apos;instant… envoie le lien !</p>
        )}
      </Card>

      <LeaveRoomButton roomId={room.id} isOwner={isOwner} />
    </div>
  );
}
