import { NextResponse, type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";

/** Bütün açık kanalları şimdi tarar (sunucuda arka planda, 202). */
export async function POST(req: NextRequest) {
  const bad = checkSameOrigin(req);
  if (bad) return bad;
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const r = await teleskorJson<null>("/api/v1/admin/videolar/tara", { method: "POST" });
  if (r.ok) return new NextResponse(null, { status: 202 });
  return teleskorResponse(r, "Tarama başlatılamadı.");
}
