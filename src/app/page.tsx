import ChallengeHeader from "@/components/ChallengeHeader";
import HomeScreen from "@/components/HomeScreen";
import { todayChallenge } from "@/lib/mock-data";

export default function Home() {
  return (
    <main className="mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden bg-neutral-950 text-white">
      <ChallengeHeader challenge={todayChallenge} />
      <HomeScreen />
    </main>
  );
}
