"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { PremiumYorumDefteri, PremiumYorumOrtak } from "@/lib/types";
import TeleskorOnayModal from "../TeleskorOnayModal";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { MetinKutusu, dolar, okumaHatasi, sayi, tarih } from "./ortak";

/**
 * YAPAY ZEKÂ YORUM DEFTERİ — tahmin koçu (V104, `koc-yorumlari`) ve oyuncu
 * karşılaştırması (V106, `karsilastirma-yorumlari`) için ortak sekme.
 *
 * <p>En yeni önce, sayfa sayfa: durum, kim istedi, konu (karne dönemi ya da
 * oyuncu ikilisi), maliyet; "Ayrıntı" yorumun metnini açar. "Sil" yorumu
 * siler (gerekçe ister, denetime geçer; yorum metni kayda girmez). Tepede
 * özelliğin panel ayarları — Ayarlar sekmesindeki satırların aynısı.
 */
const BOYUT = 50;

type Rozet = { sinif: string; ad: string };

const DURUM: Record<string, Rozet> = {
  BEKLIYOR: { sinif: "badge badge-scheduled", ad: "Bekliyor" },
  ISLENIYOR: { sinif: "badge badge-scheduled", ad: "İşleniyor" },
  CEVAPLANDI: { sinif: "badge badge-published", ad: "Cevaplandı" },
  HATA: { sinif: "badge badge-flag", ad: "Hata" },
};

export type YorumDefteriAyari<T extends PremiumYorumOrtak> = {
  /** Kart başlığı ve okuma hatasında özellik adı ("Koç yorumları"). */
  baslik: string;
  surum: string;
  ayarBasligi: string;
  ayarlar: string[];
  aciklama: string;
  getir: (sayfa: number, boyut: number) => Promise<PremiumYorumDefteri<T>>;
  sil: (id: number, gerekce: string) => Promise<void>;
  /** Satırdaki konu ("Son 90 gün · 12 ayak, %58"). */
  konu: (y: T) => ReactNode;
  /** Silme penceresindeki tek satırlık tanım. */
  tanim: (y: T) => string;
  bos: string;
};

export default function YorumDefteriSekmesi<T extends PremiumYorumOrtak>({ ayar }: { ayar: YorumDefteriAyari<T> }) {
  const [sayfa, setSayfa] = useState(0);
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<{ anahtar: string; s: PremiumYorumDefteri<T> } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [acik, setAcik] = useState<Set<number>>(() => new Set());
  const [sil, setSil] = useState<T | null>(null);
  const { getir, baslik, surum: v } = ayar;

  const anahtar = `${sayfa}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${sayfa}|${surum}`;
    getir(sayfa, BOYUT).then(
      (s) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, s });
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(okumaHatasi(e, baslik, v));
      },
    );
    return () => {
      iptal = true;
    };
  }, [sayfa, surum, getir, baslik, v]);

  function ac(id: number) {
    setAcik((a) => {
      const y = new Set(a);
      if (y.has(id)) y.delete(id);
      else y.add(id);
      return y;
    });
  }

  async function yorumuSil(y: T, gerekce: string) {
    await ayar.sil(y.id, gerekce);
    setSil(null);
    setBilgi(`Yorum #${y.id} silindi.`);
    if (sayfa > 0 && (veri?.s.satirlar.length ?? 0) <= 1) setSayfa(sayfa - 1);
    setSurum((x) => x + 1);
  }

  const s = veri?.s ?? null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const toplamSayfa = s ? Math.max(1, Math.ceil(s.toplam / BOYUT)) : 1;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <TeleskorAyarlarClient anahtarlar={ayar.ayarlar} baslik={ayar.ayarBasligi} />
      <div className="card card-pad" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <div className="muted" style={{ fontSize: 12.5, flex: "1 1 320px", minWidth: 0 }}>
          {ayar.aciklama}
        </div>
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={() => setSurum((x) => x + 1)}>
          Yenile
        </button>
      </div>
      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}

      <div className="card card-pad" style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
        <div className="spread" style={{ marginBottom: 12 }}>
          <div className="card-title" style={{ margin: 0 }}>
            {ayar.baslik}
          </div>
          {s && <span className="muted">{sayi(s.toplam)} yorum · en yeni önce</span>}
        </div>
        {!s ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : s.satirlar.length === 0 ? (
          <div className="muted">{ayar.bos}</div>
        ) : (
          <div>
            {s.satirlar.map((y) => {
              const acikMi = acik.has(y.id);
              const r = DURUM[y.durum] ?? { sinif: "badge", ad: y.durum };
              return (
                <div key={y.id} className="premium-soru" data-yorum={y.id}>
                  <div className="premium-soru-ust">
                    <span className={r.sinif}>{r.ad}</span>
                    <span className="muted">{tarih(y.zaman)}</span>
                    <span>
                      {y.kullaniciAdi ? `@${y.kullaniciAdi}` : "silinmiş hesap"}{" "}
                      <span className="muted">#{y.userId}</span>
                    </span>
                    <span>{ayar.konu(y)}</span>
                    <span className="muted">{y.maliyet != null ? dolar(y.maliyet, 4) : ""}</span>
                    <span style={{ marginLeft: "auto", display: "inline-flex", gap: 6 }}>
                      <button className="btn btn-ghost btn-sm" aria-expanded={acikMi} onClick={() => ac(y.id)}>
                        {acikMi ? "Kapat" : "Ayrıntı"}
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          setBilgi(null);
                          setSil(y);
                        }}
                      >
                        Sil
                      </button>
                    </span>
                  </div>
                  {!acikMi && y.durum === "HATA" && y.hata && (
                    <div className="cell-sub" style={{ color: "var(--danger)" }}>
                      Hata: {y.hata}
                    </div>
                  )}
                  {acikMi && (
                    <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
                      <div className="muted" style={{ fontSize: 12.5 }}>
                        Yapay zekânın yorumu
                        {y.cevaplandi ? ` · ${tarih(y.cevaplandi)}` : ""} · istendi {tarih(y.zaman)}
                      </div>
                      {y.yorum ? (
                        <MetinKutusu metin={y.yorum} />
                      ) : y.durum === "HATA" ? (
                        <div className="alert alert-error" style={{ margin: 0 }}>
                          Yorum yazılamadı{y.hata ? `: ${y.hata}` : "."} Kullanıcının hakkı geri verildi.
                        </div>
                      ) : (
                        <div className="muted" style={{ fontSize: 12.5 }}>
                          Yorum kuyrukta.
                        </div>
                      )}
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
          baslik="Yorumu sil"
          uyari={`#${sil.id} (@${sil.kullaniciAdi ?? sil.userId}, ${ayar.tanim(sil)}): yapay zekânın yorumu kalıcı olarak silinir. Denetim kaydına işlem ve gerekçe yazılır; yorum metni yazılmaz.`}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu="Örn. Kullanıcı istedi"
          azamiUzunluk={300}
          enAzUzunluk={3}
          tehlikeli
          onayMetni="Sil"
          onKapat={() => setSil(null)}
          onOnayla={(g) => yorumuSil(sil, g)}
        />
      )}
    </div>
  );
}
