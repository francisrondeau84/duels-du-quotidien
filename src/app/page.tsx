import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import ChallengeHeader from "@/components/ChallengeHeader";
import HomeScreen from "@/components/HomeScreen";
import { primaryButtonClass } from "@/components/ui/Screen";
import TimezoneSync from "@/components/TimezoneSync";
import WaitingForChallenge from "@/components/WaitingForChallenge";
import { getCurrentRoom, getRoomMembers, getTodayChallenge, requireUser } from "@/lib/dal";
import { AVATAR_COLORS, type Friend } from "@/lib/mock-data";
import { CHALLENGE_END_HOUR, CHALLENGE_START_HOUR } from "@/lib/schedule-config";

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
  if (!room)
    return (
      <>
        <TimezoneSync current={user.timezone} />
        <NoRoom name={user.displayName} />
      </>
    );

  const [members, challenge] = await Promise.all([getRoomMembers(room.id), getTodayChallenge(room, user)]);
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
      <TimezoneSync current={user.timezone} />
      {challenge ? (
        <>
          <ChallengeHeader challenge={challenge} />
          <HomeScreen key={challenge.id} challenge={challenge} initialFriends={friends} />
        </>
      ) : (
        <>
          <WaitingHeader roomLabel={`${room.emoji} ${room.name}`} />
          <WaitingForChallenge startHour={CHALLENGE_START_HOUR} endHour={CHALLENGE_END_HOUR} />
          <HomeScreen key={room.id} challenge={null} initialFriends={friends} />
        </>
      )}
    </>
  );
}

function WaitingHeader({ roomLabel }: { roomLabel: string }) {
  return (
    <header className="px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3">
      <Link
        href="/groupes"
        className="flex items-center justify-between rounded-2xl bg-white/10 p-3 ring-1 ring-white/15"
      >
        <span className="text-[11px] font-semibold uppercase tracking-wider text-yellow-300">{roomLabel}</span>
        <span className="text-xs text-white/50">Changer de groupe</span>
      </Link>
    </header>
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
