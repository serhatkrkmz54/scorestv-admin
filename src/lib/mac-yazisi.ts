import type { MacYayinMaci } from "@/lib/types";

/** Türkiye saatiyle gün ve saat ("30.12 22:30"). */
export function tarih(s?: string | null): string {
  const d = new Date(s ?? "");
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("tr-TR", {
        timeZone: "Europe/Istanbul",
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
}

/** Maç seçicinin satırı: ad, lig, saat; basketbolsa söyler. */
export const macYazisi = (m: MacYayinMaci) =>
  [m.ad, m.lig, tarih(m.baslama), m.spor === "BASKETBALL" ? "Basketbol" : null].filter(Boolean).join(" · ");
