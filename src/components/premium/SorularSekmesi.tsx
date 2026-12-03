"use client";

import { useEffect, useState } from "react";
import { apiPremiumSorular, apiPremiumSoruSil } from "@/lib/api-client";
import type { PremiumSoru, PremiumSoruSayfasi } from "@/lib/types";
import TeleskorOnayModal from "../TeleskorOnayModal";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { dolar, okumaHatasi, sayi, tarih } from "./ortak";

/**
 * "BU MAÇA SOR" SORULARI (api-1 V99, `GET/DELETE /admin/premium/sorular`).
 *
 * <p>En yeni önce, sayfa sayfa; isteğe bağlı maç süzgeci. Cevap uzunsa
 * kısaltılmış görünür, "Tamamını göster" ile açılır. "Sil" soruyu cevabıyla
 * siler (gerekçe ister, denetime `PREMIUM_SORU_SILINDI` olarak geçer).
 *
 * <p>Tepede soru hakkı sınırları (3 Aralık 2026, Serhat: "soru sorma hakkı
 * sınırını da panele taşı"): aç/kapat, hesap başına günlük hak, herkes için
 * günlük tavan — Ayarlar sekmesindeki satırların aynısı (aynı gerekçe ve
 * denetim akışı, kaydedildiği an geçerli).
 */
const SORU_AYARLARI = ["premium_soru_acik", "premium_soru_gunluk", "premium_soru_gunluk_tavan"];

const BOYUT = 50;
const KISA = 180;

const DURUM: Record<string, { sinif: string; ad: string }> = {
  BEKLIYOR: { sinif: "badge badge-scheduled", ad: "Bekliyor" },
  CEVAPLANDI: { sinif: "badge badge-published", ad: "Cevaplandı" },
  HATA: { sinif: "badge badge-flag", ad: "Hata" },
};

export default function SorularSekmesi({ baslangicMacId }: { baslangicMacId?: number | null }) {
  const [sayfa, setSayfa] = useState(0);
  const [macId, setMacId] = useState<number | null>(baslangicMacId ?? null);
  const [macGirdi, setMacGirdi] = useState(baslangicMacId != null ? String(baslangicMacId) : "");
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<{ anahtar: string; s: PremiumSoruSayfasi } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [girdiHata, setGirdiHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [acik, setAcik] = useState<Set<number>>(() => new Set());
  const [sil, setSil] = useState<PremiumSoru | null>(null);

  const anahtar = `${sayfa}|${macId ?? ""}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${sayfa}|${macId ?? ""}|${surum}`;
    apiPremiumSorular(sayfa, BOYUT, macId).then(
      (s) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, s });
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(okumaHatasi(e, "Soru listesi"));
      },
    );
    return () => {
      iptal = true;
    };
  }, [sayfa, macId, surum]);

  function suz(ham: string) {
    const t = ham.trim();
    if (t && !/^\d{1,12}$/.test(t)) {
      setGirdiHata("Maç kimliği yalnız rakam olmalı.");
      return;
    }
    setGirdiHata(null);
    setBilgi(null);
    setSayfa(0);
    setMacId(t ? Number(t) : null);
  }

  function ac(id: number) {
    setAcik((a) => {
      const y = new Set(a);
      if (y.has(id)) y.delete(id);
      else y.add(id);
      return y;
    });
  }

  async function soruyuSil(s: PremiumSoru, gerekce: string) {
    await apiPremiumSoruSil(s.id, gerekce);
    setSil(null);
    setBilgi(`Soru #${s.id} cevabıyla birlikte silindi.`);
    // Sayfadaki son soru silindiyse bir önceki sayfaya dön (boş sayfa kalmasın).
    if (sayfa > 0 && (veri?.s.satirlar.length ?? 0) <= 1) setSayfa(sayfa - 1);
    setSurum((x) => x + 1);
  }

  const s = veri?.s ?? null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const toplamSayfa = s ? Math.max(1, Math.ceil(s.toplam / BOYUT)) : 1;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <TeleskorAyarlarClient anahtarlar={SORU_AYARLARI} baslik="Soru hakkı sınırları" />
      <div className="card card-pad" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <div className="field" style={{ margin: 0, minWidth: 180 }}>
          <label className="label">Maç kimliği (isteğe bağlı)</label>
          <input
            className="input"
            inputMode="numeric"
            placeholder="Örn. 16921"
            value={macGirdi}
            onChange={(e) => setMacGirdi(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") suz(macGirdi);
            }}
          />
        </div>
        <button className="btn btn-primary" onClick={() => suz(macGirdi)}>
          Süz
        </button>
        {macId != null && (
          <button
            className="btn btn-ghost"
            onClick={() => {
              setMacGirdi("");
              suz("");
            }}
          >
            Bütün maçlar
          </button>
        )}
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={() => setSurum((x) => x + 1)}>
          Yenile
        </button>
      </div>
      {girdiHata && <div className="alert alert-error">{girdiHata}</div>}
      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}

      <div className="card card-pad" style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
        <div className="spread" style={{ marginBottom: 12 }}>
          <div className="card-title" style={{ margin: 0 }}>
            {macId != null ? `Maç #${macId} soruları` : "Bütün sorular"}
          </div>
          {s && <span className="muted">{sayi(s.toplam)} soru · en yeni önce</span>}
        </div>
        {!s ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : s.satirlar.length === 0 ? (
          <div className="muted">{macId != null ? "Bu maçta soru yok." : "Henüz soru yok."}</div>
        ) : (
          <div>
            {s.satirlar.map((q) => {
              const durum = DURUM[q.durum] ?? { sinif: "badge", ad: q.durum };
              const cevap = q.cevap ?? "";
              const uzun = cevap.length > KISA;
              const acikMi = acik.has(q.id);
              return (
                <div key={q.id} className="premium-soru">
                  <div className="premium-soru-ust">
                    <span className={durum.sinif}>{durum.ad}</span>
                    <span className="muted">{tarih(q.zaman)}</span>
                    <button
                      className="btn btn-ghost btn-sm"
                      title="Yalnız bu maçın sorularını göster"
                      onClick={() => {
                        setMacGirdi(String(q.macId));
                        suz(String(q.macId));
                      }}
                    >
                      {q.mac ?? "Maç"} · #{q.macId}
                    </button>
                    <span>
                      {q.kullaniciAdi ? `@${q.kullaniciAdi}` : "silinmiş hesap"}{" "}
                      <span className="muted">#{q.userId}</span>
                    </span>
                    <span className="muted">{q.maliyet != null ? dolar(q.maliyet, 4) : ""}</span>
                    <button
                      className="btn btn-danger btn-sm"
                      style={{ marginLeft: "auto" }}
                      onClick={() => {
                        setBilgi(null);
                        setSil(q);
                      }}
                    >
                      Sil
                    </button>
                  </div>
                  <div className="premium-soru-metin">
                    <span className="muted">Soru: </span>
                    <b>{q.soru}</b>
                  </div>
                  {cevap ? (
                    <div className="premium-soru-metin">
                      <span className="muted">Cevap{q.cevaplandi ? ` (${tarih(q.cevaplandi)})` : ""}: </span>
                      {uzun && !acikMi ? `${cevap.slice(0, KISA).trimEnd()}…` : cevap}
                      {uzun && (
                        <>
                          {" "}
                          <button
                            className="btn btn-ghost btn-sm"
                            style={{ padding: "2px 8px" }}
                            aria-expanded={acikMi}
                            onClick={() => ac(q.id)}
                          >
                            {acikMi ? "Kısalt" : "Tamamını göster"}
                          </button>
                        </>
                      )}
                    </div>
                  ) : q.durum === "BEKLIYOR" ? (
                    <div className="muted" style={{ fontSize: 12.5 }}>
                      Cevap kuyrukta.
                    </div>
                  ) : null}
                  {q.hata && (
                    <div className="cell-sub" style={{ color: "var(--danger)" }}>
                      Hata: {q.hata}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {s && s.toplam > BOYUT && (
          <div className="spread" style={{ marginTop: 12 }}>
            <button className="btn btn-ghost btn-sm" disabled={sayfa === 0} onClick={() => setSayfa(sayfa - 1)}>
              Önceki
            </button>
            <span className="muted">
              Sayfa {sayfa + 1} / {toplamSayfa}
            </span>
            <button
              className="btn btn-ghost btn-sm"
              disabled={sayfa + 1 >= toplamSayfa}
              onClick={() => setSayfa(sayfa + 1)}
            >
              Sonraki
            </button>
          </div>
        )}
      </div>

      {sil && (
        <TeleskorOnayModal
          baslik="Soruyu sil"
          uyari={`#${sil.id} (@${sil.kullaniciAdi ?? sil.userId}, ${sil.mac ?? `maç #${sil.macId}`}): soru ve cevabı kalıcı olarak silinir. Denetim kaydına işlem ve gerekçe yazılır.`}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu="Örn. Hakaret içeriyor"
          azamiUzunluk={300}
          enAzUzunluk={3}
          tehlikeli
          onayMetni="Sil"
          onKapat={() => setSil(null)}
          onOnayla={(g) => soruyuSil(sil, g)}
        />
      )}
    </div>
  );
}
