import { NextResponse, type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { KaldirmaSonucu } from "@/lib/types";

/**
 * İçeriği kaldır, ihlali yaz, cezayı uygula, kullanıcıya haber ver (V132).
 * Kural ve denetim kaydı sunucuda; burada yalnız bilinen alanlar geçer.
 */
export async function POST(req: NextRequest) {
  const bad = checkSameOrigin(req);
  if (bad) return bad;
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  let g: Record<string, unknown>;
  try {
    g = await req.json();
  } catch {
    return NextResponse.json({ message: "Geçersiz istek." }, { status: 400 });
  }
  const r = await teleskorJson<KaldirmaSonucu>("/api/v1/admin/akis-denetimi/kaldir", {
    method: "POST",
    body: JSON.stringify({
      tur: g.tur,
      id: g.id,
      sebep: g.sebep,
      aciklama: g.aciklama,
      ceza: g.ceza,
      saat: g.saat,
      rozetAl: g.rozetAl === true,
    }),
  });
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "İçerik kaldırılamadı.");
}
