import { NextResponse, type NextRequest } from "next/server";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { KaldirmaOnizlemesi } from "@/lib/types";

/** Bu içerik bu sebeple kaldırılırsa sıradaki ceza. Düz geçiş. */
export async function GET(req: NextRequest) {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const p = new URLSearchParams();
  for (const ad of ["tur", "id", "sebep"]) {
    const d = req.nextUrl.searchParams.get(ad);
    if (d) p.set(ad, d);
  }
  const r = await teleskorJson<KaldirmaOnizlemesi>(`/api/v1/admin/akis-denetimi/onizleme?${p}`);
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Ceza hesaplanamadı.");
}
