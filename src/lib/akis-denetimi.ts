import type { AkisSatiri, CezaTuru, IcerikTuru } from "./types";

/** Akış denetiminin ortak metinleri (V132). Sebep adları ve kurallar sunucudan gelir. */

export function sureMetni(saat: number): string {
  return saat % 24 === 0 ? `${saat / 24} gün` : `${saat} saat`;
}

export function cezaMetni(ceza: CezaTuru, saat?: number | null): string {
  if (ceza === "UYARI") return "Uyarı";
  if (ceza === "SUSTUR") return `${sureMetni(saat ?? 0)} paylaşım yasağı`;
  if (ceza === "HESAP") return "Hesap askıya alındı";
  return "Ceza yok";
}

export const TUR_ADI: Record<IcerikTuru, string> = {
  GONDERI: "Gönderi",
  YORUM: "Yorum",
  SOHBET: "Sohbet mesajı",
};

export const FOTO_BULGUSU: Record<NonNullable<AkisSatiri["fotoBulgu"]>, string> = {
  KUPON: "Bahis kuponu olabilir",
  BAHIS_SITESI: "Bahis sitesi olabilir",
  UYGUNSUZ: "Uygunsuz görüntü olabilir",
};

/** İncelenecek listesinden kaldırırken pencerede hazır gelen sebep. */
export const FOTO_SEBEBI: Record<NonNullable<AkisSatiri["fotoBulgu"]>, string> = {
  KUPON: "BAHIS_KUPONU",
  BAHIS_SITESI: "BAHIS_SITESI",
  UYGUNSUZ: "UYGUNSUZ",
};
