"use client";

import type { PremiumAnketMedyasi } from "@/lib/types";

/**
 * ANKET DOSYASININ KÜÇÜK ÖNİZLEMESİ (api-1 V110) — anket formunda ve ayrıntı
 * penceresinde ortak. Görselde küçük sürüm, videoda kapak karesi + "Video 0:23"
 * etiketi; dokununca dosya yeni sekmede açılır (video oynar). Depo kapalıyken
 * (yerel) adres gelmez: kutu yalnız türü yazar.
 */
export function sureMetni(saniye?: number): string | null {
  if (!saniye || saniye <= 0) return null;
  return `${Math.floor(saniye / 60)}:${String(saniye % 60).padStart(2, "0")}`;
}

export default function AnketDosyasi({
  m,
  boyut = 72,
  onKaldir,
}: {
  m: PremiumAnketMedyasi;
  boyut?: number;
  onKaldir?: () => void;
}) {
  const video = m.tur === "VIDEO";
  const adres = video ? m.video : m.buyuk;
  const sure = video ? sureMetni(m.saniye) : null;
  const kutu: React.CSSProperties = {
    display: "block",
    position: "relative",
    width: boyut,
    height: boyut,
    borderRadius: 6,
    overflow: "hidden",
    background: "var(--line, #e5e7eb)",
    flex: "none",
  };
  const icerik = (
    <>
      {m.kucuk ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={m.kucuk} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      ) : (
        <span className="muted" style={{ fontSize: 11, display: "grid", placeItems: "center", height: "100%" }}>
          {video ? "Video" : "Görsel"}
        </span>
      )}
      {video && m.kucuk && (
        <span
          style={{
            position: "absolute",
            right: 3,
            bottom: 3,
            background: "rgba(0,0,0,0.75)",
            color: "#fff",
            fontSize: 10.5,
            lineHeight: "15px",
            padding: "0 4px",
            borderRadius: 3,
            whiteSpace: "nowrap",
          }}
        >
          {boyut >= 56 ? `Video${sure ? ` ${sure}` : ""}` : "Video"}
        </span>
      )}
    </>
  );
  return (
    <div data-anket-dosya={m.id} style={{ display: "grid", gap: 4, justifyItems: "start" }}>
      {adres ? (
        <a
          href={adres}
          target="_blank"
          rel="noreferrer"
          title={video ? "Videoyu yeni sekmede oynat" : "Görseli yeni sekmede aç"}
          style={kutu}
        >
          {icerik}
        </a>
      ) : (
        <div style={kutu}>{icerik}</div>
      )}
      {onKaldir && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onKaldir}>
          Kaldır
        </button>
      )}
    </div>
  );
}
