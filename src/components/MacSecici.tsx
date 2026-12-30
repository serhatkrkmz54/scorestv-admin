"use client";

import { useEffect, useState } from "react";
import { apiMacYayinMaclari, ApiError } from "@/lib/api-client";
import { macYazisi } from "@/lib/mac-yazisi";
import type { MacYayinMaci } from "@/lib/types";

const hataMetni = (e: unknown) => (e instanceof ApiError ? e.message : "Beklenmeyen bir hata oluştu.");

function bugun(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
}

/** Gün + ad ile maç arar; seçilen maç üste verilir. */
export default function MacSecici({
  onSec,
  ilkGun,
  spor,
}: {
  onSec: (m: MacYayinMaci) => void;
  ilkGun?: string;
  spor?: "FOOTBALL" | "BASKETBALL";
}) {
  const [gun, setGun] = useState(ilkGun ?? bugun);
  const [q, setQ] = useState("");
  const [sonuc, setSonuc] = useState<{ anahtar: string; maclar: MacYayinMaci[]; hata?: string } | null>(null);
  const aranan = q.trim();
  const anahtar = `${gun}|${aranan}`;

  useEffect(() => {
    if (aranan.length < 2) return;
    let iptal = false;
    const z = setTimeout(() => {
      apiMacYayinMaclari(gun, aranan)
        .then((maclar) => {
          if (!iptal) setSonuc({ anahtar, maclar: spor ? maclar.filter((m) => m.spor === spor) : maclar });
        })
        .catch((e) => {
          if (!iptal) setSonuc({ anahtar, maclar: [], hata: hataMetni(e) });
        });
    }, 300);
    return () => {
      iptal = true;
      clearTimeout(z);
    };
  }, [gun, aranan, anahtar, spor]);

  const guncel = sonuc?.anahtar === anahtar ? sonuc : null;
  return (
    <div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input
          type="date"
          className="input"
          style={{ maxWidth: 170 }}
          aria-label="Maçın günü"
          value={gun}
          onChange={(e) => e.target.value && setGun(e.target.value)}
        />
        <input
          className="input"
          style={{ flex: 1, minWidth: 180 }}
          aria-label="Maç ara"
          placeholder="Takım ya da lig adı"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {aranan.length >= 2 && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6, marginTop: 8 }}>
          {guncel == null ? (
            <span className="muted">Aranıyor...</span>
          ) : guncel.hata ? (
            <span style={{ color: "var(--danger)" }}>{guncel.hata}</span>
          ) : guncel.maclar.length === 0 ? (
            <span className="muted">Bu günde böyle bir maç yok.</span>
          ) : (
            guncel.maclar.slice(0, 12).map((m) => (
              <button key={m.id} type="button" className="btn btn-sm" style={{ textAlign: "left", whiteSpace: "normal" }} onClick={() => onSec(m)}>
                {macYazisi(m)}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
