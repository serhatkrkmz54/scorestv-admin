import { type NextRequest } from "next/server";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";

/**
 * ORANLAR — ayrıntılarda görülen oyun adları (api-1 V117 `GET /api/v1/admin/oranlar/oyunlar?gun=`, yalnız
 * ADMIN). `gun` 1-30 (api-1 de kenetliyor). Sorgu 5 sn'de bitmezse api-1 503 + Türkçe mesaj; olduğu gibi geçer.
 */
export async function GET(req: NextRequest) {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const ham = Number(req.nextUrl.searchParams.get("gun") ?? "7");
  const gun = Number.isInteger(ham) ? Math.min(30, Math.max(1, ham)) : 7;
  const r = await teleskorJson<unknown>(`/api/v1/admin/oranlar/oyunlar?gun=${gun}`);
  return teleskorResponse(r, "Oyun listesi okunamadı.");
}
