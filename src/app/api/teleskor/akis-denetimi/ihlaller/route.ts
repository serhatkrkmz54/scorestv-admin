import { NextResponse, type NextRequest } from "next/server";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { IhlalDefteri } from "@/lib/types";

/** İhlal defteri, en yeni önce. Düz geçiş. */
export async function GET(req: NextRequest) {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const p = new URLSearchParams();
  for (const ad of ["kullanici", "oncesi"]) {
    const d = req.nextUrl.searchParams.get(ad);
    if (d) p.set(ad, d);
  }
  const r = await teleskorJson<IhlalDefteri>(`/api/v1/admin/akis-denetimi/ihlaller?${p}`);
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "İhlaller alınamadı.");
}
