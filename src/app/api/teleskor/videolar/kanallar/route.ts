import { NextResponse, type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { VideoKanali, VideoKanalSayfasi } from "@/lib/types";

/** VİDEO KANALLARI — uygulamanın Akış › Videolar sekmesi. Kural Teleskor'da; burası düz geçiş. */
export async function GET() {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const r = await teleskorJson<VideoKanalSayfasi>("/api/v1/admin/videolar/kanallar");
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Video kanalları alınamadı.");
}

export async function POST(req: NextRequest) {
  const bad = checkSameOrigin(req);
  if (bad) return bad;
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  let govde: unknown;
  try {
    govde = await req.json();
  } catch {
    return NextResponse.json({ message: "Geçersiz istek." }, { status: 400 });
  }
  const r = await teleskorJson<VideoKanali>("/api/v1/admin/videolar/kanallar", {
    method: "POST",
    body: JSON.stringify(govde),
  });
  if (r.ok) return NextResponse.json(r.body, { status: 201 });
  return teleskorResponse(r, "Kanal eklenemedi.");
}
