import { NextResponse, type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { TotoHaftasi, TotoSayfasi } from "@/lib/types";

/** SPOR TOTO — haftanın 15 maçı (Teleskor V136). Kural Teleskor'da; burası düz geçiş. */
export async function GET() {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const r = await teleskorJson<TotoSayfasi>("/api/v1/admin/spor-toto");
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Spor Toto listeleri alınamadı.");
}

/** Listeyi elle ekler. */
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
  const r = await teleskorJson<TotoHaftasi>("/api/v1/admin/spor-toto", { method: "POST", body: JSON.stringify(govde) });
  if (r.ok) return NextResponse.json(r.body, { status: 201 });
  return teleskorResponse(r, "Liste eklenemedi.");
}
