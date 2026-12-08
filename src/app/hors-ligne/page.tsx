import { WifiOff } from "lucide-react";
import { Screen } from "@/components/ui/Screen";

export const metadata = { title: "Hors ligne · Duels du quotidien" };

export default function OfflinePage() {
  return (
    <Screen>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <WifiOff className="size-12 text-white/40" />
        <h1 className="text-2xl font-bold">Pas de connexion</h1>
        <p className="text-white/60">Reconnecte-toi pour relever le défi du jour.</p>
      </div>
    </Screen>
  );
}
