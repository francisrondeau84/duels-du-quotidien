import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/**
 * Client Supabase lié à la session de l'utilisateur (cookies).
 * À créer à chaque requête, jamais en variable globale.
 */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Appelé depuis un Server Component : impossible d'écrire les cookies.
          // Sans conséquence, le proxy rafraîchit la session à chaque requête.
        }
      },
    },
  });
}

/** Client anonyme, sans cookies : pour les données publiques (aperçu d'invitation). */
export function createAnonClient() {
  return createPlainClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
