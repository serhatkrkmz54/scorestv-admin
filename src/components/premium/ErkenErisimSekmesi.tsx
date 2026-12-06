"use client";

import { useEffect, useState } from "react";
import { apiPremiumErkenErisim, apiTeleskorUygulamaAyariKaydet } from "@/lib/api-client";
import type { PremiumErkenErisim } from "@/lib/types";
import TeleskorOnayModal from "../TeleskorOnayModal";
import { okumaHatasi } from "./ortak";

/**
 * ERKEN ERİŞİM (api-1 6 Aralık 2026, `GET /admin/premium/erken-erisim`).
 *
 * <p>Seçili özellik uygulamada YALNIZ Premium üyesine görünür; seçim kaldırılınca
 * herkese döner. Katalog api-1'den (kod listesi burada yazılı değil); kayıt
 * Uygulama Ayarları'nın `premium_erken_erisim` satırına (gerekçe + denetim
 * `UYGULAMA_AYARI_DEGISTI`), uygulamaya en geç 30 sn + açılış yenilemesiyle
 * yansır. Yalnız 1.0.110 ve sonraki uygulama sürümleri uygular.
 */
export default function ErkenErisimSekmesi() {
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<PremiumErkenErisim | null>(null);
  const [secili, setSecili] = useState<Set<string> | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [onay, setOnay] = useState(false);

  useEffect(() => {
    let iptal = false;
    apiPremiumErkenErisim().then(
      (v) => {
        if (iptal) return;
        setVeri(v);
        setSecili(new Set(v.katalog.filter((k) => k.acik).map((k) => k.kod)));
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(okumaHatasi(e, "Erken erişim", "V109"));
      },
    );
    return () => {
      iptal = true;
    };
  }, [surum]);

  const kayitli = new Set(veri?.katalog.filter((k) => k.acik).map((k) => k.kod) ?? []);
  const degisti =
    !!secili && (secili.size !== kayitli.size || [...secili].some((k) => !kayitli.has(k)));
  // Katalog sırası: api-1 aynı sırayla döndürür.
  const deger = veri?.katalog.filter((k) => secili?.has(k.kod)).map((k) => k.kod).join(",") ?? "";

  async function kaydet(gerekce: string) {
    if (!veri) return;
    await apiTeleskorUygulamaAyariKaydet(veri.anahtar, { deger, reason: gerekce });
    setOnay(false);
    setBilgi(
      deger
        ? "Kaydedildi. Seçili özellikler en geç birkaç dakika içinde yalnız Premium üyelere görünür."
        : "Kaydedildi. Erken erişimde özellik yok; hepsi herkese açık.",
    );
    setSurum((x) => x + 1);
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}
      <div className="card card-pad" style={{ display: "grid", gap: 10 }}>
        <div className="card-title" style={{ margin: 0 }}>
          Erken erişim
        </div>
        <div className="muted" style={{ fontSize: 12.5 }}>
          Seçtiğin özellik uygulamada yalnız TELE SKOR Premium üyelerine görünür; seçimi kaldırınca herkese açılır.
          Premium merkezinde &quot;Erken erişim&quot; bölümünde listelenir. Yalnız 1.0.110 ve sonraki uygulama
          sürümleri uygular; eski sürümler özelliği herkese göstermeye devam eder. Web sitesinde yalnız canlı görsel
          anlatım Pro&apos;ya etkisi var (seçiliyken ziyaretçiye Pro açılmaz).
        </div>
        {!veri ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {veri.katalog.map((k) => (
              <label
                key={k.kod}
                className="card"
                style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: 10, cursor: "pointer" }}
              >
                <input
                  type="checkbox"
                  aria-label={k.ad}
                  checked={secili?.has(k.kod) ?? false}
                  onChange={(e) => {
                    const s = new Set(secili ?? []);
                    if (e.target.checked) s.add(k.kod);
                    else s.delete(k.kod);
                    setSecili(s);
                    setBilgi(null);
                  }}
                  style={{ marginTop: 3 }}
                />
                <span style={{ minWidth: 0 }}>
                  <span style={{ fontWeight: 600 }}>{k.ad}</span>{" "}
                  {k.acik && <span className="badge badge-published">Şu an yalnız Premium</span>}
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    {k.aciklama} <code>{k.kod}</code>
                  </div>
                </span>
              </label>
            ))}
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button className="btn btn-ghost btn-sm" disabled={!degisti} onClick={() => setSurum((x) => x + 1)}>
                Geri al
              </button>
              <button className="btn btn-primary btn-sm" disabled={!degisti} onClick={() => setOnay(true)}>
                Kaydet
              </button>
            </div>
          </div>
        )}
      </div>
      {onay && (
        <TeleskorOnayModal
          baslik="Erken erişimi kaydet"
          uyari={
            deger
              ? `Yalnız Premium üyelere görünecek: ${veri?.katalog
                  .filter((k) => secili?.has(k.kod))
                  .map((k) => k.ad)
                  .join(", ")}.`
              : "Erken erişimde özellik kalmayacak: hepsi herkese açılır."
          }
          alanEtiketi="Gerekçe"
          alanIpucu="Denetim kaydına yazılır."
          enAzUzunluk={3}
          azamiUzunluk={200}
          onKapat={() => setOnay(false)}
          onOnayla={(g) => kaydet(g)}
        />
      )}
    </div>
  );
}
