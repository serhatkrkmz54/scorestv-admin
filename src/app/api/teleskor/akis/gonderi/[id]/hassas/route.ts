import { NextResponse, type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";

/**
 * Gönderiyi HASSAS İÇERİK olarak işaretle / yönetici işaretini kaldır (V91).
 *
 * <p>Gövde `{ hassas: boolean, gerekce: string }`; gerekçe sunucuda zorunlu
 * (en az 3 karakter) ve denetim kaydına `GONDERI_SENSITIVE_MARKED_BY_ADMIN`
 * olarak gönderinin sahibine bağlı yazılıyor. Yazarın kendi işareti ayrı
 * sütunda: buradan kaldırılmaz.
 */
export async function PUT(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const bad = checkSameOrigin(req);
  if (bad) return bad;
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;

  const { id } = await ctx.params;
  if (!/^\d{1,12}$/.test(id)) {
    return NextResponse.json({ message: "Geçersiz kimlik." }, { status: 400 });
  }
  let govde: { hassas?: unknown; gerekce?: unknown };
  try {
    govde = await req.json();
  } catch {
    return NextResponse.json({ message: "Geçersiz istek." }, { status: 400 });
  }
  if (typeof govde.hassas !== "boolean") {
    return NextResponse.json({ message: "hassas alanı zorunlu." }, { status: 400 });
  }
  const gerekce = typeof govde.gerekce === "string" ? govde.gerekce.trim() : "";
  if (gerekce.length < 3) {
    return NextResponse.json(
      { message: "Gerekçe zorunlu (en az 3 karakter)." },
      { status: 400 },
    );
  }
  const r = await teleskorJson<{ gonderiId: number; hassas: boolean }>(
    `/api/v1/admin/akis/gonderiler/${id}/hassas`,
    {
      method: "PUT",
      body: JSON.stringify({ hassas: govde.hassas, gerekce: gerekce.slice(0, 200) }),
    },
  );
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Hassas işareti değiştirilemedi.");
}
