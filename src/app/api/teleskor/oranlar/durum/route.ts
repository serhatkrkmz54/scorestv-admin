import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";

/**
 * ORANLAR — çekimin durumu (api-1 `GET /api/v1/admin/oranlar/durum`, yalnız ADMIN): programın bugünkü istek /
 * kredi / tavanı, son tazeleme, son hata, spor başına eşleşme; V117'den beri `detay` (ayrıntılı oranların
 * sayaçları). Oranlar sunucuda kapalıysa (`ORAN_ENABLED=false`) uç yok: api-1 404 döner, olduğu gibi geçer.
 */
export async function GET() {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const r = await teleskorJson<unknown>("/api/v1/admin/oranlar/durum");
  return teleskorResponse(r, "Oran durumu okunamadı.");
}
