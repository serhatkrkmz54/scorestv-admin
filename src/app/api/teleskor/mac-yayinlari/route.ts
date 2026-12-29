import { NextResponse, type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { MacYayini, MacYayinSayfasi } from "@/lib/types";

/** MAÇ YAYINLARI — maçların YouTube canlı yayınları (Teleskor V134). Kural Teleskor'da; burası düz geçiş. */
export async function GET() {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const r = await teleskorJson<MacYayinSayfasi>("/api/v1/admin/mac-yayinlari");
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Maç yayınları alınamadı.");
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
  const r = await teleskorJson<MacYayini>("/api/v1/admin/mac-yayinlari", {
    method: "POST",
    body: JSON.stringify(govde),
  });
  if (r.ok) return NextResponse.json(r.body, { status: 201 });
  return teleskorResponse(r, "Yayın eklenemedi.");
}
