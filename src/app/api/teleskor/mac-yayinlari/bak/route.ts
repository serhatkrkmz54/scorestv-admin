import { NextResponse, type NextRequest } from "next/server";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { MacYayinBakisi } from "@/lib/types";

/** Yapıştırılan YouTube bağlantısının önizlemesi ve maç adayları; hiçbir şey yazmaz. */
export async function GET(req: NextRequest) {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const adres = (req.nextUrl.searchParams.get("adres") ?? "").trim().slice(0, 500);
  if (!adres) return NextResponse.json({ message: "YouTube bağlantısı gerekli." }, { status: 400 });
  const r = await teleskorJson<MacYayinBakisi>(`/api/v1/admin/mac-yayinlari/bak?adres=${encodeURIComponent(adres)}`);
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Yayın bilgisi alınamadı.");
}
