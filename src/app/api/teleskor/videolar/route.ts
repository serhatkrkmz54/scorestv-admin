import { NextResponse, type NextRequest } from "next/server";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { VideoSayfasi } from "@/lib/types";

/** Videolar sekmesinin videoları: görünen, elenen (sebebiyle), gizlenen. Düz geçiş. */
export async function GET(req: NextRequest) {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const p = new URLSearchParams();
  for (const ad of ["kanal", "suzgec", "oncesi", "oncesiId", "limit"]) {
    const d = req.nextUrl.searchParams.get(ad);
    if (d) p.set(ad, d);
  }
  const r = await teleskorJson<VideoSayfasi>(`/api/v1/admin/videolar?${p}`);
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Videolar alınamadı.");
}
