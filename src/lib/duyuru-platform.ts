import type { DuyuruPlatform } from "@/lib/types";

/**
 * Duyuru platformu (V93) — BFF'nin api-1'e geçirdiği TEK biçim: "IOS",
 * "ANDROID" ya da null (herkese). Tanınmayan değer null'a düşer; api-1
 * de tanımadığı değeri 400 ile reddediyor, burada süzmek yalnız panelin
 * kendi seçeneklerinden başka bir şey taşımamak için.
 */
export function platformDegeri(ham: unknown): DuyuruPlatform | null {
  return ham === "IOS" || ham === "ANDROID" ? ham : null;
}

/** Listede ve önizlemede okunur ad. */
export function platformAdi(p: DuyuruPlatform | null | undefined): string {
  return p === "IOS" ? "iOS" : p === "ANDROID" ? "Android" : "Herkese";
}
