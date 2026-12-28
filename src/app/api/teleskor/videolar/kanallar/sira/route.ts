import { NextResponse, type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { VideoKanali } from "@/lib/types";

export async function PUT(req: NextRequest) {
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
  const r = await teleskorJson<VideoKanali[]>("/api/v1/admin/videolar/kanallar/sira", {
    method: "PUT",
    body: JSON.stringify(govde),
  });
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Sıra kaydedilemedi.");
}
