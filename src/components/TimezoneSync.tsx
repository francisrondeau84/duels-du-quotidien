"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { setMyTimezone } from "@/app/actions/timezone";

/** Met à jour le fuseau du profil s'il diffère de celui du téléphone (premier lancement, voyage). */
export default function TimezoneSync({ current }: { current: string }) {
  const router = useRouter();
  useEffect(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected && detected !== current) {
      setMyTimezone(detected).then((res) => res.ok && router.refresh());
    }
  }, [current, router]);
  return null;
}
