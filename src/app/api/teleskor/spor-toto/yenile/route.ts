import { NextResponse, type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";

/** Resmî listeyi şimdi yeniden okut (arkada). */
export async function POST(req: NextRequest) {
  const bad = checkSameOrigin(req);
  if (bad) return bad;
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const r = await teleskorJson<null>("/api/v1/admin/spor-toto/yenile", { method: "POST" });
  if (r.ok) return new NextResponse(null, { status: 204 });
  return teleskorResponse(r, "Yenileme başlatılamadı.");
}
