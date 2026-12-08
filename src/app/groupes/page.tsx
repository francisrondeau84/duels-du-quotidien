import { ChevronRight, Crown, LogOut, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/actions/auth";
import PushToggle from "@/components/PushToggle";
import { Card, Screen } from "@/components/ui/Screen";
import { getCurrentRoom, getMyRooms, requireUser } from "@/lib/dal";
import CreateRoomForm from "./CreateRoomForm";

export const metadata = { title: "Mes groupes · Duels du quotidien" };

export default function GroupsPage() {
  return (
    <Screen
      title="Mes groupes"
      backHref="/"
      action={
        <form action={signOut}>
          <button aria-label="Se déconnecter" className="grid size-10 place-items-center rounded-full text-white/60 active:bg-white/10">
            <LogOut className="size-5" />
          </button>
        </form>
      }
    >
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-white/5" />}>
        <RoomsList />
      </Suspense>
    </Screen>
  );
}

async function RoomsList() {
  await requireUser("/groupes");
  const [rooms, current] = await Promise.all([getMyRooms(), getCurrentRoom()]);

  return (
    <div className="space-y-6">
      {rooms.length > 0 && (
        <ul className="space-y-2">
          {rooms.map((room) => (
            <li key={room.id}>
              <Link
                href={`/groupes/${room.id}`}
                className={`flex items-center gap-3 rounded-2xl p-3 ring-1 active:scale-[0.99] ${
                  current?.id === room.id ? "bg-yellow-400/10 ring-yellow-400/40" : "bg-white/5 ring-white/10"
                }`}
              >
                <span className="grid size-12 place-items-center rounded-xl bg-white/10 text-2xl">{room.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate font-semibold">
                    {room.name}
                    {room.role === "owner" && <Crown className="size-3.5 shrink-0 text-yellow-400" aria-label="Créateur" />}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-white/50">
                    <Users className="size-3" /> {room.memberCount} joueur{room.memberCount > 1 ? "s" : ""}
                    {current?.id === room.id && " · groupe actif"}
                  </p>
                </div>
                <ChevronRight className="size-5 text-white/40" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Card>
        <h2 className="mb-1 text-lg font-bold">{rooms.length ? "Nouveau groupe" : "Crée ton premier groupe"}</h2>
        <p className="mb-4 text-sm text-white/60">Famille, coloc, collègues… chaque groupe a son propre classement.</p>
        <CreateRoomForm />
      </Card>

      <PushToggle />

      <p className="text-center text-sm text-white/40">Un ami t&apos;a invité ? Ouvre simplement son lien.</p>
    </div>
  );
}
