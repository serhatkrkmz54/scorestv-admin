import { NextResponse, type NextRequest } from "next/server";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { MacYayinMaci } from "@/lib/types";

/** Maç seçici: günün futbol ve basketbol maçları, takım ya da lig adıyla. */
export async function GET(req: NextRequest) {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const gun = req.nextUrl.searchParams.get("gun") ?? "";
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(gun)) {
    return NextResponse.json({ message: "Gün YYYY-AA-GG olmalı." }, { status: 400 });
  }
  const r = await teleskorJson<MacYayinMaci[]>(
    `/api/v1/admin/mac-yayinlari/maclar?gun=${gun}&q=${encodeURIComponent(q)}`,
  );
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Maçlar alınamadı.");
}
