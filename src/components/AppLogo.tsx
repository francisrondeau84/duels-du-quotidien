/** Logo de l'app (même dessin que l'icône PWA) + nom, en SVG pour un rendu net partout. */
export function AppLogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden>
      <rect width="512" height="512" rx="112" fill="#0a0a0a" />
      <g transform="translate(256 256) scale(0.8) translate(-256 -256)">
        <rect x="76" y="146" width="360" height="260" rx="56" fill="none" stroke="#fff" strokeWidth="28" />
        <path d="M186 146 l26-40 h88 l26 40" fill="none" stroke="#fff" strokeWidth="28" strokeLinejoin="round" />
        <circle cx="256" cy="276" r="78" fill="#facc15" />
      </g>
    </svg>
  );
}

export function AppLogo({ host }: { host?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{ borderRadius: 10, boxShadow: "0 0 0 1px rgba(255,255,255,.2)", lineHeight: 0 }}>
        <AppLogoMark size={36} />
      </div>
      <div style={{ lineHeight: 1.1 }}>
        <div style={{ fontWeight: 900, fontSize: 17, letterSpacing: -0.3 }}>Duels du quotidien</div>
        {host && <div style={{ fontSize: 11, color: "rgba(255,255,255,.55)" }}>{host}</div>}
      </div>
    </div>
  );
}
