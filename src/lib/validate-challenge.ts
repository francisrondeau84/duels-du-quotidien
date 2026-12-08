import { shrinkImage } from "./image";

export type Verdict = { valid: boolean; comment: string; score: number };

/** Appelle POST /api/validate-challenge et renvoie le verdict de l'arbitre. */
export async function validateChallenge(photo: string | Blob, challenge: string): Promise<Verdict> {
  const form = new FormData();
  form.append("image", await shrinkImage(photo), "photo.jpg");
  form.append("challenge", challenge);

  const res = await fetch("/api/validate-challenge", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "L'arbitre est injoignable.");
  return data as Verdict;
}
