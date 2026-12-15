import { type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";

/**
 * ORANLAR — programı şimdi çek (api-1 `POST /api/v1/admin/oranlar/tazele`, yalnız ADMIN). Eşzamanlı: yanıt
 * tazelemeden sonraki durum. Kredi harcar (gün × spor kadar program isteği, günlük istek tavanına sayılır);
 * gövde yok, api-1 denetime `ORANLAR_TAZELENDI` yazar.
 */
export async function POST(req: NextRequest) {
  const bad = checkSameOrigin(req);
  if (bad) return bad;
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const r = await teleskorJson<unknown>("/api/v1/admin/oranlar/tazele", { method: "POST" });
  return teleskorResponse(r, "Oran programı çekilemedi.");
}
