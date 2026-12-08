import type { Ref } from "react";
import type { Verdict } from "@/lib/validate-challenge";
import { AppLogo } from "./AppLogo";

export type StoryData = {
  photo: string; // data URL de la photo
  verdict: Verdict;
  challengeTitle: string;
  groupLabel: string;
  points: number;
  host: string; // ex : monapp.com
};

/** Taille CSS de la carte ; exportée ×3 = 1080×1920 (format Story Instagram / TikTok). */
export const STORY_W = 360;
export const STORY_H = 640;

/** Coupe le texte après n lignes avec "…" (évite qu'un long texte pousse le logo hors cadre). */
const clamp = (lines: number) =>
  ({ display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden" }) as const;

/**
 * Carte récapitulative capturée par html-to-image.
 * Styles en ligne volontairement : le rendu ne dépend d'aucune feuille de style externe.
 */
export default function StoryCard({ data, ref }: { data: StoryData; ref?: Ref<HTMLDivElement> }) {
  const { photo, verdict, challengeTitle, groupLabel, points, host } = data;
  return (
    <div
      ref={ref}
      style={{
        width: STORY_W,
        height: STORY_H,
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        // Marges = zones masquées par l'interface des Stories (profil en haut, réponse en bas).
        padding: "46px 24px 74px",
        boxSizing: "border-box",
        color: "#fff",
        fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
        background: "radial-gradient(120% 60% at 50% 0%, #3b2f05 0%, #111 55%, #050505 100%)",
      }}
    >
      {/* En-tête : le défi */}
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            display: "inline-block",
            padding: "5px 12px",
            borderRadius: 999,
            background: "rgba(250,204,21,.15)",
            color: "#fde047",
            fontSize: 10,
            fontWeight: 800,
            letterSpacing: 1.5,
            textTransform: "uppercase",
          }}
        >
          Défi du jour · {groupLabel}
        </div>
        <div style={{ marginTop: 10, fontSize: 24, fontWeight: 900, lineHeight: 1.1, letterSpacing: -0.5, ...clamp(2) }}>
          {challengeTitle}
        </div>
      </div>

      {/* Bloc central centré verticalement : photo + commentaire */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        {/* Photo façon Polaroid, tampon "Validé" et note */}
        <div style={{ position: "relative", margin: "14px auto 0", width: 262 }}>
          <div
            style={{
              transform: "rotate(-2.5deg)",
              background: "#fff",
              padding: "8px 8px 30px",
              borderRadius: 6,
              boxShadow: "0 20px 40px rgba(0,0,0,.55)",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- capturé par html-to-image */}
            <img
              src={photo}
              alt=""
              style={{ display: "block", width: "100%", height: 168, objectFit: "cover", borderRadius: 2 }}
            />
          </div>
          <div
            style={{
              position: "absolute",
              top: 16,
              left: -10,
              transform: "rotate(-14deg)",
              padding: "4px 12px",
              border: "3px solid #22c55e",
              borderRadius: 8,
              color: "#22c55e",
              background: "rgba(5,46,22,.85)",
              fontSize: 20,
              fontWeight: 900,
              letterSpacing: 2,
            }}
          >
            VALIDÉ ✓
          </div>
          <div
            style={{
              position: "absolute",
              right: -14,
              bottom: -10,
              width: 84,
              height: 84,
              borderRadius: 999,
              background: "#facc15",
              color: "#000",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              transform: "rotate(8deg)",
              boxShadow: "0 10px 25px rgba(250,204,21,.35)",
            }}
          >
            <div style={{ fontSize: 32, fontWeight: 900, lineHeight: 1 }}>{verdict.score}</div>
            <div style={{ fontSize: 11, fontWeight: 800, opacity: 0.7 }}>/100</div>
          </div>
        </div>

        {/* Commentaire de l'arbitre */}
        <div
          style={{
            marginTop: 24,
            padding: "12px 16px",
            borderRadius: 18,
            background: "rgba(255,255,255,.08)",
            border: "1px solid rgba(255,255,255,.12)",
          }}
        >
          <div
            style={{
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: 1.5,
              textTransform: "uppercase",
              color: "rgba(255,255,255,.5)",
              marginBottom: 6,
            }}
          >
            🧑‍⚖️ L&apos;arbitre IA · +{points} pts
          </div>
          <div data-story-comment style={{ fontSize: 14, lineHeight: 1.35, fontWeight: 500, ...clamp(4) }}>« {verdict.comment} »</div>
        </div>

      </div>

      {/* Logo en bas */}
      <div
        data-story-logo
        style={{ marginTop: "auto", paddingTop: 14, display: "flex", alignItems: "center", justifyContent: "space-between" }}
      >
        <AppLogo host={host} />
        <div style={{ fontSize: 11, color: "rgba(255,255,255,.55)", textAlign: "right", lineHeight: 1.3 }}>
          Ose me
          <br />
          défier 😏
        </div>
      </div>
    </div>
  );
}
