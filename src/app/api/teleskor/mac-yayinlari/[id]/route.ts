import { NextResponse, type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { MacYayini } from "@/lib/types";

type Baglam = { params: Promise<{ id: string }> };

async function kimlik(ctx: Baglam): Promise<string | null> {
  const { id } = await ctx.params;
  return /^\d{1,12}$/.test(id) ? id : null;
}

/** Onayla; gövdede `macId` varsa o maça bağlayarak. */
export async function PUT(req: NextRequest, ctx: Baglam) {
  const bad = checkSameOrigin(req);
  if (bad) return bad;
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const id = await kimlik(ctx);
  if (!id) return NextResponse.json({ message: "Geçersiz kimlik." }, { status: 400 });
  let govde: unknown;
  try {
    govde = await req.json();
  } catch {
    return NextResponse.json({ message: "Geçersiz istek." }, { status: 400 });
  }
  const r = await teleskorJson<MacYayini>(`/api/v1/admin/mac-yayinlari/${id}/onayla`, {
    method: "POST",
    body: JSON.stringify(govde),
  });
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Yayın onaylanamadı.");
}

/** Kaldır ya da öneriyi yok say. */
export async function DELETE(req: NextRequest, ctx: Baglam) {
  const bad = checkSameOrigin(req);
  if (bad) return bad;
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const id = await kimlik(ctx);
  if (!id) return NextResponse.json({ message: "Geçersiz kimlik." }, { status: 400 });
  const r = await teleskorJson<null>(`/api/v1/admin/mac-yayinlari/${id}`, { method: "DELETE" });
  if (r.ok) return new NextResponse(null, { status: 204 });
  return teleskorResponse(r, "Yayın kaldırılamadı.");
}
