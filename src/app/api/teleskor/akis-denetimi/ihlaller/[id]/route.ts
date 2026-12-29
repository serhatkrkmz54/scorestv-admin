import { NextResponse, type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { IhlalKaydi } from "@/lib/types";

/** İhlali geri al: sayılmaz olur, verdiği yasak ya da askı kalkar. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const bad = checkSameOrigin(req);
  if (bad) return bad;
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const { id } = await ctx.params;
  if (!/^\d{1,12}$/.test(id)) {
    return NextResponse.json({ message: "Geçersiz kimlik." }, { status: 400 });
  }
  let g: { gerekce?: unknown };
  try {
    g = await req.json();
  } catch {
    return NextResponse.json({ message: "Geçersiz istek." }, { status: 400 });
  }
  const r = await teleskorJson<IhlalKaydi>(`/api/v1/admin/akis-denetimi/ihlaller/${id}/geri-al`, { method: "POST",
    body: JSON.stringify({ gerekce: g.gerekce }),
  });
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "İhlal geri alınamadı.");
}
