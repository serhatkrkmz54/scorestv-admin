import { NextResponse, type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { VideoSatiri } from "@/lib/types";

/** Tek video: GIZLE, GOSTER ya da null (kurala dön). `id` YouTube video kimliği. */
export async function PUT(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const bad = checkSameOrigin(req);
  if (bad) return bad;
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const { id } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{1,20}$/.test(id)) {
    return NextResponse.json({ message: "Geçersiz kimlik." }, { status: 400 });
  }
  let govde: unknown;
  try {
    govde = await req.json();
  } catch {
    return NextResponse.json({ message: "Geçersiz istek." }, { status: 400 });
  }
  const r = await teleskorJson<VideoSatiri>(`/api/v1/admin/videolar/${id}/karar`, {
    method: "PUT",
    body: JSON.stringify(govde),
  });
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Video güncellenemedi.");
}
