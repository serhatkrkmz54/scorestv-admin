"use client";

import { useEffect, useState } from "react";
import { apiPremiumBildirimler } from "@/lib/api-client";
import type { PremiumBildirimDefteri, PremiumBildirimTuru } from "@/lib/types";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { Kutu, gunYaz, kutuSinifi, okumaHatasi, sayi, tarih } from "./ortak";

/**
 * FAVORİ TAKIM BİLDİRİMLERİ DEFTERİ (api-1 V105, `GET /admin/premium/bildirimler`; salt okuma).
 *
 * <p>Tepede özelliğin panel ayarları; sayaçlar (kaydolan hesap ve tür tür
 * açık olanlar, son 24 saat ve 30 gün tür tür gönderilen), altında gönderilen
 * bildirimler en yeni önce, türe göre süzülür. Bildirim YALNIZ uygulamanın
 * 1.0.106+ sürümünün kaydettirdiği hesaba gider. V115: "Maç analizi hazır"
 * (MAC_ANALIZI) — yalnız 1.0.123+ uygulamanın tanıdığını bildirdiği hesaba;
 * eski api-1'de tür ve sayacı yok (kutu ve süzgeç düğmesi çizilmez). V118: "Transfer raporu hazır" (TRANSFER) —
 * maçı yok (`macId` 0), satırda `hedef: "trr:<rapor>"`; "Rapor #…" Transfer raporları sekmesinde o raporu açar.
 * V119: "Pazartesi bülteni hazır" (BULTEN) — kullanıcı başına haftada bir, maçı yok, `hedef: "blt:<hafta>"`; "Bülten ·
 * <hafta>" Brifing ve bülten sekmesini bültenlere ve o haftaya süzerek açar (`takimId` favori sırasıyla ilk hazır
 * bültenin takımı). V121: "Lejyoner bülteni hazır" (LEJYONER) — kullanıcı başına haftada bir, maçı yok, `takimId` millî
 * takım, `hedef: "lj:<hafta>"`; "Lejyoner · <hafta>" Lejyoner bülteni sekmesini o haftanın ayrıntısıyla açar (hedefi
 * olmayan eski satırda bağlantı yok). V123: "Ücretsiz deneme bitiyor" (DENEME) — mağaza aboneliğinin ücretsiz denemesi
 * bitmeden abonelik başına bir kez, maçı ve takımı yok (`macId`/`takimId` 0), `hedef: "premium"` (Premium merkezi, düz
 * yazı); "Favori takım bildirimleri" ana şalterine bağlı değil, ayarları ve elle gönderim Satın almalar sekmesinde. Eski
 * api-1'de tür, sayaç ve süzgeç düğmesi yok.
 */
const BOYUT = 50;

const TUR_ADI: Record<PremiumBildirimTuru, string> = {
  REHBER: "Rehber hazır",
  KADRO: "Kilit oyuncu ilk 11'de yok",
  OLASILIK: "Kazanma olasılığı değişti",
  MAC_ANALIZI: "Maç analizi hazır",
  TRANSFER: "Transfer raporu hazır",
  BULTEN: "Pazartesi bülteni hazır",
  LEJYONER: "Lejyoner bülteni hazır",
  DENEME: "Ücretsiz deneme bitiyor",
};

const TURLER: PremiumBildirimTuru[] = [
  "REHBER",
  "KADRO",
  "OLASILIK",
  "MAC_ANALIZI",
  "TRANSFER",
  "BULTEN",
  "LEJYONER",
  "DENEME",
];

/** Satırın `hedef`'i bağlantısız bir yer olduğunda okunur adı (V123 DENEME: "premium" = Premium merkezi). */
const HEDEF_ADI: Record<string, string> = {
  premium: "Premium merkezi",
};

const AYARLAR = [
  "premium_bildirim_acik",
  "premium_bildirim_rehber",
  "premium_bildirim_kadro",
  "premium_bildirim_olasilik",
  "premium_bildirim_olasilik_esik",
  "premium_bildirim_olasilik_mac",
  "premium_bildirim_mac_analizi",
  "premium_bildirim_transfer",
  "premium_bildirim_bulten",
  "premium_bildirim_lejyoner",
];

/** "trr:<rapor kimliği>" → kimlik (V118 transfer bildirimi); başka hedef null. */
function transferRaporu(hedef?: string | null): number | null {
  const m = /^trr:(\d{1,12})$/.exec(hedef ?? "");
  return m ? Number(m[1]) : null;
}

/** "blt:<hafta>" → haftanın Pazartesisi, YYYY-AA-GG (V119 bülten bildirimi); başka hedef null. */
function bultenHaftasi(hedef?: string | null): string | null {
  const m = /^blt:(\d{4}-\d{2}-\d{2})$/.exec(hedef ?? "");
  return m ? m[1] : null;
}

/** "lj:<hafta>" → haftanın Pazartesisi, YYYY-AA-GG (V121 lejyoner bülteni bildirimi); başka hedef null. */
function lejyonerHaftasi(hedef?: string | null): string | null {
  const m = /^lj:(\d{4}-\d{2}-\d{2})$/.exec(hedef ?? "");
  return m ? m[1] : null;
}

export default function BildirimlerSekmesi({
  transferRaporuAc,
  bultenHaftasiAc,
  lejyonerHaftasiAc,
}: {
  /** Transfer raporları sekmesini o raporun ayrıntısıyla açar (verilmezse "Rapor #…" düz yazı). */
  transferRaporuAc?: (id: number) => void;
  /** Brifing ve bülten sekmesini o haftanın bültenlerine süzerek açar (verilmezse "Bülten · …" düz yazı). */
  bultenHaftasiAc?: (hafta: string) => void;
  /** Lejyoner bülteni sekmesini o haftanın ayrıntısıyla açar (verilmezse "Lejyoner · …" düz yazı). */
  lejyonerHaftasiAc?: (hafta: string) => void;
} = {}) {
  const [tur, setTur] = useState<PremiumBildirimTuru | null>(null);
  const [sayfa, setSayfa] = useState(0);
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<{ anahtar: string; d: PremiumBildirimDefteri } | null>(null);
  const [hata, setHata] = useState<string | null>(null);

  const anahtar = `${tur}|${sayfa}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${tur}|${sayfa}|${surum}`;
    apiPremiumBildirimler(tur, sayfa, BOYUT).then(
      (d) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, d });
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(okumaHatasi(e, "Favori takım bildirimleri", "V105"));
      },
    );
    return () => {
      iptal = true;
    };
  }, [tur, sayfa, surum]);

  const d = veri?.d ?? null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  // Sunucunun saydığı türler (V115 öncesinde MAC_ANALIZI yok); yanıt yokken hepsi.
  const turler = d ? TURLER.filter((t) => t in d.son24Saat) : TURLER;
  const macAnaliziKayitli = d?.kayitli.macAnalizi;
  const transferKayitli = d?.kayitli.transferRaporu;
  const bultenKayitli = d?.kayitli.bulten;
  const lejyonerKayitli = d?.kayitli.lejyoner;
  const denemeKayitli = d?.kayitli.deneme;
  const kutuSayisi =
    1 +
    turler.length +
    (macAnaliziKayitli != null ? 1 : 0) +
    (transferKayitli != null ? 1 : 0) +
    (bultenKayitli != null ? 1 : 0) +
    (lejyonerKayitli != null ? 1 : 0) +
    (denemeKayitli != null ? 1 : 0);
  // V123: ücretsiz deneme bildirimi favori takım ana şalterine bağlı değil (sunucu türü sayıyorsa).
  const denemeVar = turler.includes("DENEME");

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <TeleskorAyarlarClient anahtarlar={AYARLAR} baslik="Favori takım bildirimleri" />
      {hata && <div className="alert alert-error">{hata}</div>}
      {d && (
        <div className={`stat-grid${kutuSinifi(kutuSayisi)}`}>
          <Kutu
            baslik="Kayıtlı hesap"
            deger={sayi(d.kayitli.toplam)}
            ipucu={`rehber ${sayi(d.kayitli.rehber)} · kadro ${sayi(d.kayitli.kadro)} · olasılık ${sayi(d.kayitli.olasilik)} açık`}
          />
          {turler.map((t) => (
            <Kutu
              key={t}
              baslik={TUR_ADI[t]}
              deger={sayi(d.son24Saat[t] ?? 0)}
              ipucu={`son 24 saat · 30 günde ${sayi(d.son30Gun[t] ?? 0)}`}
            />
          ))}
          {macAnaliziKayitli != null && (
            <Kutu
              baslik="Maç analizi bildirimi açık"
              deger={sayi(macAnaliziKayitli)}
              ipucu="1.0.123 ve sonrası uygulamada tanıyan ve açık tutan hesap"
            />
          )}
          {transferKayitli != null && (
            <Kutu
              baslik="Transfer bildirimi açık"
              deger={sayi(transferKayitli)}
              ipucu="Transfer bildirimini tanıdığını bildiren uygulamada açık tutan hesap"
            />
          )}
          {bultenKayitli != null && (
            <Kutu
              baslik="Bülten bildirimi açık"
              deger={sayi(bultenKayitli)}
              ipucu="1.0.131 ve sonrası uygulamada bülten bildirimini tanıyan ve açık tutan hesap"
            />
          )}
          {lejyonerKayitli != null && (
            <Kutu
              baslik="Lejyoner bildirimi açık"
              deger={sayi(lejyonerKayitli)}
              ipucu="Lejyoner bülteni bildirimini tanıdığını bildiren uygulamada açık tutan hesap"
            />
          )}
          {denemeKayitli != null && (
            <Kutu
              baslik="Deneme bildirimi açık"
              deger={sayi(denemeKayitli)}
              ipucu="1.0.138 ve sonrası uygulamada ücretsiz deneme bildirimini tanıyan ve açık tutan hesap"
            />
          )}
        </div>
      )}
      {d && !d.durum.acik && (
        <div className="alert alert-warning">
          {denemeVar
            ? "Favori takım bildirimleri panelde kapalı: bu bildirimler gönderilmiyor. Ücretsiz deneme bildirimi bu " +
              "şaltere bağlı değil (ayarı Satın almalar sekmesinde)."
            : "Özellik panelde kapalı: bildirim gönderilmiyor."}
        </div>
      )}

      <div className="card card-pad" style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
        <div className="spread" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
          <div className="card-title" style={{ margin: 0 }}>
            Gönderilen bildirimler
          </div>
          <div style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
            {([null, ...turler] as (PremiumBildirimTuru | null)[]).map((t) => (
              <button
                key={t ?? "hepsi"}
                className={`btn btn-sm ${tur === t ? "btn-primary" : "btn-ghost"}`}
                aria-pressed={tur === t}
                onClick={() => {
                  setTur(t);
                  setSayfa(0);
                }}
              >
                {t ? TUR_ADI[t] : "Hepsi"}
              </button>
            ))}
            <button className="btn btn-ghost btn-sm" onClick={() => setSurum((x) => x + 1)}>
              Yenile
            </button>
          </div>
        </div>
        {!d ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : d.bildirimler.length === 0 ? (
          <div className="muted">Bu süzgeçte gönderilmiş bildirim yok.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Zaman</th>
                  <th>Tür</th>
                  <th>Üye</th>
                  <th>Bildirim</th>
                  <th>Hedef</th>
                </tr>
              </thead>
              <tbody>
                {d.bildirimler.map((b, i) => {
                  const rapor = b.tur === "TRANSFER" ? transferRaporu(b.hedef) : null;
                  const hafta = b.tur === "BULTEN" ? bultenHaftasi(b.hedef) : null;
                  const ljHafta = b.tur === "LEJYONER" ? lejyonerHaftasi(b.hedef) : null;
                  return (
                    <tr key={b.id ?? i}>
                      <td style={{ whiteSpace: "nowrap" }}>{tarih(b.zaman)}</td>
                      <td>{TUR_ADI[b.tur as PremiumBildirimTuru] ?? b.tur}</td>
                      <td>
                        {b.kullaniciAdi ? `@${b.kullaniciAdi}` : "silinmiş hesap"}
                        {b.userId != null && <div className="cell-sub">#{b.userId}</div>}
                      </td>
                      <td>
                        {b.baslik}
                        {b.metin && <div className="cell-sub">{b.metin}</div>}
                      </td>
                      <td>
                        {ljHafta != null ? (
                          lejyonerHaftasiAc ? (
                            <button
                              className="btn btn-ghost btn-sm"
                              style={{ padding: "2px 8px" }}
                              title="Lejyoner bülteni sekmesinde bu haftanın bülteni"
                              onClick={() => lejyonerHaftasiAc(ljHafta)}
                            >
                              Lejyoner · {gunYaz(ljHafta)}
                            </button>
                          ) : (
                            `Lejyoner · ${gunYaz(ljHafta)}`
                          )
                        ) : hafta != null ? (
                          bultenHaftasiAc ? (
                            <button
                              className="btn btn-ghost btn-sm"
                              style={{ padding: "2px 8px" }}
                              title="Brifing ve bülten sekmesinde bu haftanın bültenleri"
                              onClick={() => bultenHaftasiAc(hafta)}
                            >
                              Bülten · {gunYaz(hafta)}
                            </button>
                          ) : (
                            `Bülten · ${gunYaz(hafta)}`
                          )
                        ) : rapor == null ? (
                          b.macId ? (
                            `#${b.macId}`
                          ) : b.hedef && HEDEF_ADI[b.hedef] ? (
                            <span style={{ whiteSpace: "nowrap" }}>{HEDEF_ADI[b.hedef]}</span>
                          ) : (
                            "—"
                          )
                        ) : transferRaporuAc ? (
                          <button
                            className="btn btn-ghost btn-sm"
                            style={{ padding: "2px 8px" }}
                            onClick={() => transferRaporuAc(rapor)}
                          >
                            Rapor #{rapor}
                          </button>
                        ) : (
                          `Rapor #${rapor}`
                        )}
                        {b.takimId ? (
                          <div className="cell-sub">
                            {b.tur === "LEJYONER" ? "millî takım" : "takım"} #{b.takimId}
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {d && (sayfa > 0 || d.bildirimler.length === BOYUT) && (
          <div className="spread" style={{ marginTop: 12 }}>
            <button className="btn btn-ghost btn-sm" disabled={sayfa === 0} onClick={() => setSayfa(sayfa - 1)}>
              Önceki
            </button>
            <span className="muted">Sayfa {sayfa + 1}</span>
            <button
              className="btn btn-ghost btn-sm"
              disabled={d.bildirimler.length < BOYUT}
              onClick={() => setSayfa(sayfa + 1)}
            >
              Sonraki
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
