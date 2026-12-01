/**
 * Mağaza bağlantıları — panelin üst çubuğundaki App Store / Google Play
 * düğmeleri (1 Aralık 2026). Adresler web sitesiyle AYNI (teleskor-web
 * `src/lib/magaza.ts`); değişirse ikisi birlikte. Derlemede gömülür
 * (`NEXT_PUBLIC_*`), boşsa varsayılan.
 */
export const APP_STORE_ADRESI =
  process.env.NEXT_PUBLIC_APP_STORE_URL ||
  "https://apps.apple.com/tr/app/tele-skor-canl%C4%B1-skor/id6804220077";

export const PLAY_ADRESI =
  process.env.NEXT_PUBLIC_PLAY_URL ||
  "https://play.google.com/store/apps/details?id=com.teleskor.app";
