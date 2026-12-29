import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { TeleskorSmsDurumu } from "@/lib/types";

/** SMS onayının durumu. Teleskor backend: GET /api/v1/admin/telefon/durum */
export async function GET() {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const r = await teleskorJson<TeleskorSmsDurumu>("/api/v1/admin/telefon/durum");
  return teleskorResponse(r, "SMS onayının durumu alınamadı.");
}
