import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import ChallengeHeader from "@/components/ChallengeHeader";
import HomeScreen from "@/components/HomeScreen";
import { primaryButtonClass } from "@/components/ui/Screen";
import { getCurrentRoom, getRoomMembers, requireUser } from "@/lib/dal";
import { AVATAR_COLORS, todayChallenge, type Friend } from "@/lib/mock-data";

export default function Home() {
  return (
    <main className="mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden bg-neutral-950 text-white">
      <Suspense fallback={<HomeSkeleton />}>
        <HomeContent />
      </Suspense>
    </main>
  );
}

async function HomeContent() {
  const user = await requireUser("/");
  const room = await getCurrentRoom();
  if (!room) return <NoRoom name={user.displayName} />;

  const members = await getRoomMembers(room.id);
  // Scores fictifs à 0 en attendant la table des participations.
  const friends: Friend[] = members.map((m, i) => ({
    id: m.id,
    name: m.id === user.id ? "Toi" : m.displayName,
    avatar: m.avatar,
    color: m.id === user.id ? "bg-yellow-400" : AVATAR_COLORS[i % AVATAR_COLORS.length],
    points: 0,
    streak: 0,
    postedToday: false,
    isMe: m.id === user.id,
  }));

  return (
    <>
      <ChallengeHeader challenge={{ ...todayChallenge, groupName: `${room.emoji} ${room.name}` }} />
      <HomeScreen key={room.id} initialFriends={friends} groupLabel={`${room.emoji} ${room.name}`} />
    </>
  );
}

function NoRoom({ name }: { name: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="text-6xl">⚔️</div>
      <div className="space-y-2">
        <h1 className="text-2xl font-black">Salut {name} !</h1>
        <p className="text-white/60">
          Duels se joue entre amis. Crée ton groupe et envoie le lien, ou ouvre le lien qu&apos;un ami t&apos;a envoyé.
        </p>
      </div>
      <Link href="/groupes" className={primaryButtonClass}>
        <Plus className="size-5" /> Créer mon groupe
      </Link>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-3 p-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
      <div className="h-[72px] animate-pulse rounded-2xl bg-white/10" />
      <div className="flex-1 animate-pulse rounded-3xl bg-white/5" />
      <div className="h-40 animate-pulse rounded-2xl bg-white/5" />
    </div>
  );
}
