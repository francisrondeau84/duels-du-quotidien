import { NextResponse, type NextRequest } from "next/server";
import { judge, RefereeError, type ImageInput } from "@/lib/ai/referee";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 30;

const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // sous la limite de 4,5 Mo des fonctions Vercel
const MAX_CHALLENGE_CHARS = 300;

// Limite simple par utilisateur (mémoire de l'instance) pour éviter de vider le crédit IA.
// En production multi-instances, la remplacer par un compteur en base ou Redis.
const RATE = { max: 8, windowMs: 60_000 };
const hits = new Map<string, number[]>();
function rateLimited(userId: string) {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < RATE.windowMs);
  recent.push(now);
  hits.set(userId, recent);
  return recent.length > RATE.max;
}

/** Déduit le vrai format à partir des premiers octets (on ne fait pas confiance au type annoncé). */
function sniffImage(bytes: Uint8Array): ImageInput["mimeType"] | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  const ascii = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * POST /api/validate-challenge
 * Corps : multipart/form-data { image: File, dailyChallengeId: string } (utilisé par l'app :
 *         le texte du défi est relu en base) ou { image, challenge: string } (texte libre),
 *     ou JSON { image: "data:image/jpeg;base64,...", dailyChallengeId | challenge }
 * Réponse : { valid: boolean, comment: string, score: number }
 */
export async function POST(request: NextRequest) {
  // 1. Réservé aux joueurs connectés (l'appel IA coûte de l'argent).
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return error("Connecte-toi pour faire valider ton défi.", 401);
  if (rateLimited(userId)) return error("Doucement ! Attends une minute avant de renvoyer une photo.", 429);

  // 2. Lecture de l'image et du défi.
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_IMAGE_BYTES * 1.4) return error("Image trop lourde (4 Mo max).", 413);

  let bytes: Uint8Array;
  let challenge: string;
  let dailyChallengeId = "";
  try {
    if ((request.headers.get("content-type") ?? "").includes("application/json")) {
      const body = await request.json();
      const match = /^data:image\/[a-z+]+;base64,(.+)$/.exec(String(body.image ?? ""));
      if (!match) return error("Image manquante ou invalide.", 400);
      bytes = new Uint8Array(Buffer.from(match[1], "base64"));
      challenge = String(body.challenge ?? "");
      dailyChallengeId = String(body.dailyChallengeId ?? "");
    } else {
      const form = await request.formData();
      const file = form.get("image");
      if (!(file instanceof Blob)) return error("Image manquante.", 400);
      bytes = new Uint8Array(await file.arrayBuffer());
      challenge = String(form.get("challenge") ?? "");
      dailyChallengeId = String(form.get("dailyChallengeId") ?? "");
    }
  } catch {
    return error("Requête illisible.", 400);
  }

  // Défi du jour : le texte vient de la base, et seulement s'il a été libéré pour ce joueur (RLS).
  if (dailyChallengeId) {
    if (!/^[0-9a-f-]{36}$/i.test(dailyChallengeId)) return error("Défi inconnu.", 400);
    const { data } = await supabase
      .from("daily_challenges")
      .select("challenges!inner(title, description)")
      .eq("id", dailyChallengeId)
      .maybeSingle();
    if (!data) return error("Ce défi n'est pas (encore) disponible pour toi.", 404);
    challenge = `${data.challenges.title} : ${data.challenges.description}`;
  }

  challenge = challenge.trim();
  if (!challenge || challenge.length > MAX_CHALLENGE_CHARS) return error("Texte du défi manquant ou trop long.", 400);
  if (bytes.byteLength === 0) return error("Image vide.", 400);
  if (bytes.byteLength > MAX_IMAGE_BYTES) return error("Image trop lourde (4 Mo max).", 413);
  const mimeType = sniffImage(bytes);
  if (!mimeType) return error("Format non pris en charge (JPEG, PNG ou WebP).", 415);

  // 3. Verdict de l'arbitre.
  try {
    const verdict = await judge({ base64: Buffer.from(bytes).toString("base64"), mimeType }, challenge);
    return NextResponse.json(verdict, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const err = e instanceof RefereeError ? e : new RefereeError("L'arbitre est injoignable.");
    return error(err.message, err.status);
  }
}
