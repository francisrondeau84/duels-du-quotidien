import { toBlob } from "html-to-image";
import { STORY_H, STORY_W } from "@/components/StoryCard";

const PIXEL_RATIO = 1080 / STORY_W; // 360×640 → 1080×1920

/** Capture la carte en PNG 1080×1920. */
export async function renderStoryImage(node: HTMLElement): Promise<File> {
  await document.fonts.ready;
  await Promise.all(
    Array.from(node.querySelectorAll("img")).map((img) => img.decode().catch(() => {})),
  );
  const options = { width: STORY_W, height: STORY_H, pixelRatio: PIXEL_RATIO, cacheBust: false };
  // Safari charge parfois les images du clone trop tard au 1er rendu : on rend deux fois.
  if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) await toBlob(node, options);
  const blob = await toBlob(node, options);
  if (!blob) throw new Error("Impossible de générer la carte.");
  return new File([blob], `duels-${new Date().toISOString().slice(0, 10)}.png`, { type: "image/png" });
}

export function canShareFile(file: File) {
  return typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
}

/**
 * Ouvre la feuille de partage du téléphone (Instagram, TikTok, WhatsApp…).
 * À appeler directement dans le clic : Safari refuse le partage hors geste utilisateur,
 * d'où une image générée à l'avance.
 */
export async function shareStoryImage(file: File, text: string): Promise<"shared" | "cancelled" | "downloaded"> {
  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file], title: "Duels du quotidien", text });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      // Autre erreur (ex : permission refusée) : on télécharge à la place.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
