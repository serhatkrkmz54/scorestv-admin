import { NextResponse, type NextRequest } from "next/server";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { AkisDenetimSayfasi } from "@/lib/types";

/** Bütün gönderiler, en yeni önce. Düz geçiş. */
export async function GET(req: NextRequest) {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const p = new URLSearchParams();
  for (const ad of ["q", "kullanici", "macId", "fotografli", "silinen", "supheli", "oncesi"]) {
    const d = req.nextUrl.searchParams.get(ad);
    if (d) p.set(ad, d);
  }
  const r = await teleskorJson<AkisDenetimSayfasi>(`/api/v1/admin/akis-denetimi/gonderiler?${p}`);
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Gönderiler alınamadı.");
}
