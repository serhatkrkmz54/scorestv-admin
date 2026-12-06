"use client";

import { useEffect, useState } from "react";
import { apiPremiumYarisma, apiPremiumYarismaOde } from "@/lib/api-client";
import type { PremiumYarismaHaftasi, PremiumYarismaSatiri } from "@/lib/types";
import TeleskorOnayModal from "../TeleskorOnayModal";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { bugunTR, gunYaz, okumaHatasi, sayi } from "./ortak";

/**
 * PREMIUM HAFTALIK TAHMİN YARIŞMASI (api-1 V107, `GET /admin/premium/yarisma`, `POST …/ode`).
 *
 * <p>Hafta seçici (önceki / sonraki / bu hafta), haftanın durumu, ödüller ve
 * kurallar, sıralama (ilk 50; panel kapalı profili de tam künyeyle görür) ve
 * ödendiyse kazananlar. Ödeme her Çarşamba 05:10'da kendiliğinden; "Şimdi öde"
 * yalnız biten haftada, ödenmemiş sıraları öder (tekrar ödemez), gerekçe ister
 * ve denetime `PREMIUM_YARISMA_ODENDI` olarak geçer.
 */
const AYARLAR = ["premium_yarisma_acik", "premium_yarisma_oduller", "premium_yarisma_en_az"];

const DURUM: Record<string, { sinif: string; ad: string }> = {
  SURUYOR: { sinif: "badge badge-info", ad: "Sürüyor" },
  BITTI: { sinif: "badge badge-scheduled", ad: "Bitti, ödenmedi" },
  ODENDI: { sinif: "badge badge-published", ad: "Ödendi" },
};

/** "2026-11-23" + n hafta → "2026-11-30" (UTC üzerinden; saat dilimi kaymaz). */
function haftaKaydir(gun: string, n: number): string {
  const d = new Date(`${gun}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 7 * n);
  return d.toISOString().slice(0, 10);
}

function kisi(s: PremiumYarismaSatiri): string {
  const y = s.yazar ?? {};
  if (y.kullaniciAdi) return `@${y.kullaniciAdi}`;
  return y.gorunenAd ?? "—";
}

function isabet(s: PremiumYarismaSatiri): string {
  return typeof s.isabet === "number" ? `%${s.isabet.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}` : "—";
}

export default function YarismaSekmesi() {
  const [hafta, setHafta] = useState<string | null>(null);
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<{ anahtar: string; h: PremiumYarismaHaftasi } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [ode, setOde] = useState(false);

  const anahtar = `${hafta}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${hafta}|${surum}`;
    apiPremiumYarisma(hafta).then(
      (h) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, h });
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(okumaHatasi(e, "Haftalık yarışma", "V107"));
      },
    );
    return () => {
      iptal = true;
    };
  }, [hafta, surum]);

  async function odemeYap(gerekce: string) {
    const h = veri?.h;
    if (!h) return;
    // Hata pencerede gösterilir (onay penceresi yakalar); başarıda kapanır.
    const r = await apiPremiumYarismaOde(h.hafta.bas, gerekce);
    setOde(false);
    setBilgi(
      r.odenen > 0
        ? `${gunYaz(r.hafta)} haftası: ${sayi(r.odenen)} sıraya ${sayi(r.toplamTp)} TP ödendi.`
        : `${gunYaz(r.hafta)} haftasında ödenecek yeni sıra yoktu (zaten ödenmiş ya da sıralama boş).`,
    );
    setSurum((x) => x + 1);
  }

  const h = veri?.h ?? null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const bas = h?.hafta.bas ?? null;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <TeleskorAyarlarClient anahtarlar={AYARLAR} baslik="Haftalık tahmin yarışması" />
      <div className="card card-pad" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button
          className="btn btn-ghost btn-sm"
          disabled={!bas}
          onClick={() => bas && setHafta(haftaKaydir(bas, -1))}
        >
          Önceki hafta
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => setHafta(bugunTR())}>
          Bu hafta
        </button>
        <button
          className="btn btn-ghost btn-sm"
          disabled={!bas || h?.durum === "SURUYOR"}
          onClick={() => bas && setHafta(haftaKaydir(bas, 1))}
        >
          Sonraki hafta
        </button>
        <div className="muted" style={{ fontSize: 12.5, flex: "1 1 260px", minWidth: 0 }}>
          Akıştaki ödüllü tahmin ve kupon ayakları sayılır; ödeme her Çarşamba 05:10&apos;da kendiliğinden yapılır.
        </div>
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={() => setSurum((x) => x + 1)}>
          Yenile
        </button>
      </div>
      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}

      {h && (
        <div className="card card-pad" style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s", display: "grid", gap: 10 }}>
          <div className="spread" style={{ flexWrap: "wrap", gap: 8 }}>
            <div className="card-title" style={{ margin: 0 }}>
              {gunYaz(h.hafta.bas, false)} - {gunYaz(h.hafta.bit)}
            </div>
            <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
              {!h.acik && <span className="badge badge-archived">Panelde kapalı</span>}
              <span className={(DURUM[h.durum] ?? { sinif: "badge" }).sinif}>{DURUM[h.durum]?.ad ?? h.durum}</span>
              {h.durum === "BITTI" && (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setBilgi(null);
                    setHata(null);
                    setOde(true);
                  }}
                >
                  Şimdi öde
                </button>
              )}
            </span>
          </div>
          <div className="muted" style={{ fontSize: 12.5 }}>
            Ödüller: {h.oduller.length ? h.oduller.map((o, i) => `${i + 1}. ${sayi(o)} TP`).join(" · ") : "yok"} · tutan ayak{" "}
            {h.puanlama.ayak} puan, tutan skor {h.puanlama.skor} puan · sıralama için en az {h.enAz} sonuçlanan ayak
          </div>

          {h.kazananlar && h.kazananlar.length > 0 && (
            <>
              <div style={{ fontWeight: 600 }}>Kazananlar</div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Üye</th>
                      <th className="sayi">Puan</th>
                      <th className="sayi">Tuttu</th>
                      <th className="sayi">Ödenen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {h.kazananlar.map((s) => (
                      <tr key={`k${s.sira}`}>
                        <td>{s.sira}</td>
                        <td>{kisi(s)}</td>
                        <td className="sayi">{sayi(s.puan)}</td>
                        <td className="sayi">
                          {sayi(s.tuttu)}/{sayi(s.sonuclanan)}
                        </td>
                        <td className="sayi">
                          <b>{sayi(s.tp ?? 0)} TP</b>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div style={{ fontWeight: 600 }}>Sıralama</div>
          {h.siralama.length === 0 ? (
            <div className="muted">Bu hafta sıralamaya giren yok.</div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Üye</th>
                    <th className="sayi">Puan</th>
                    <th className="sayi">Tuttu</th>
                    <th className="sayi">İsabet</th>
                    <th className="sayi">Ödül</th>
                  </tr>
                </thead>
                <tbody>
                  {h.siralama.map((s) => (
                    <tr key={`s${s.sira}`}>
                      <td>{s.sira}</td>
                      <td>
                        {kisi(s)}
                        {s.yazar?.gorunenAd && s.yazar.kullaniciAdi && s.yazar.gorunenAd !== s.yazar.kullaniciAdi && (
                          <div className="cell-sub">{s.yazar.gorunenAd}</div>
                        )}
                      </td>
                      <td className="sayi">{sayi(s.puan)}</td>
                      <td className="sayi">
                        {sayi(s.tuttu)}/{sayi(s.sonuclanan)}
                      </td>
                      <td className="sayi">{isabet(s)}</td>
                      <td className="sayi">{s.odul ? `${sayi(s.odul)} TP` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {!h && !hata && <div className="muted">Yükleniyor…</div>}

      {ode && h && (
        <TeleskorOnayModal
          baslik="Yarışma ödülünü öde"
          uyari={`${gunYaz(h.hafta.bas, false)} - ${gunYaz(h.hafta.bit)} haftasının ödenmemiş sıralarına Tele Puan yazılır ve kazananlara bildirim gider. Ödenmiş sıra yeniden ödenmez. Denetim kaydına işlem ve gerekçe yazılır.`}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu="Örn. Zamanlanmış ödeme çalışmadı"
          azamiUzunluk={200}
          enAzUzunluk={3}
          onayMetni="Öde"
          onKapat={() => setOde(false)}
          onOnayla={(g) => odemeYap(g)}
        />
      )}
    </div>
  );
}
