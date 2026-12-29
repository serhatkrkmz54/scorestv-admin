import { NextResponse } from "next/server";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";
import type { AkisDenetimOzeti } from "@/lib/types";

/** Akış denetiminin özeti: sebepler, ceza basamakları, bekleyen sayıları (V132). Düz geçiş. */
export async function GET() {
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;
  const r = await teleskorJson<AkisDenetimOzeti>("/api/v1/admin/akis-denetimi");
  if (r.ok) return NextResponse.json(r.body);
  return teleskorResponse(r, "Akış denetimi alınamadı.");
}
