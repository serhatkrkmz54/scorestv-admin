"use client";

import { useEffect, useState } from "react";
import { apiPremiumKalibrasyon, ApiError } from "@/lib/api-client";
import type {
  PremiumGuvenilirlikSatiri,
  PremiumIsabetFarki,
  PremiumIsabetKaynagi,
  PremiumIsabetPazari,
  PremiumIstatistikModeliOlcumu,
  PremiumKalibrasyon,
  PremiumOlasilikSiniri,
  PremiumPazarIsabeti,
  PremiumRehberIsabeti,
  PremiumTaramaSatiri,
} from "@/lib/types";
import { hataMetni, sayi, yuzde } from "./ortak";

/**
 * KATMAN 4 — OLASILIKLARIN İSABETİ (api-1 `GET /admin/premium/kalibrasyon?gun=`).
 *
 * <p>Karne "tercih tuttu mu"yu sayar; burada olasılığın kendisi Brier skoruyla
 * ölçülür. Dört kaynak (yapay zekâ kartta / sınırdan önce, istatistik modeli,
 * piyasa), pazar başına kendi kümelerinde ve ortak kümede; eşleştirilmiş
 * farklar hükmüyle; MS güvenilirlik tablosu; istatistik modelinin ρ ve λ
 * ölçeği taraması ile gol eğilimi; olasılık sınırının ne sıklıkla devreye
 * girdiği.
 *
 * <p>Sayılar sunucunun; panel yalnız yazar ve en düşük değeri işaretler.
 * Eşleştirilmiş maç eşiğin altındayken (yeterli = false) tepede uyarı: sabitler
 * ve sınır bu tabloya bakılarak değiştirilmemeli. Eski api-1'de uç yok (404):
 * sekme bunu söyler, çökmez.
 */

const DONEMLER: { gun: number; ad: string }[] = [
  { gun: 30, ad: "Son 30 gün" },
  { gun: 90, ad: "Son 90 gün" },
  { gun: 365, ad: "Son 365 gün" },
  { gun: 0, ad: "Tümü" },
];

const KAYNAKLAR: PremiumIsabetKaynagi[] = ["yapayZeka", "yapayZekaHam", "istatistik", "piyasa"];

export const KAYNAK_ADI: Record<PremiumIsabetKaynagi, string> = {
  yapayZeka: "Yapay zekâ (kartta)",
  yapayZekaHam: "Yapay zekâ (sınırdan önce)",
  istatistik: "İstatistik modeli",
  piyasa: "Piyasa (marjsız oran)",
};

const PAZARLAR: PremiumIsabetPazari[] = ["ms", "ust25", "kgVar"];

export const PAZAR_ADI: Record<PremiumIsabetPazari, string> = {
  ms: "Maç sonucu (1/X/2)",
  ust25: "2,5 Üst",
  kgVar: "KG Var",
};

/** Taramalarda sütun başlığı (kısa). */
const PAZAR_KISA: Record<PremiumIsabetPazari, string> = { ms: "MS", ust25: "2,5 Üst", kgVar: "KG Var" };

/** Rehber ayrıntısında taban (sunucu tek rehberde göndermiyor; tanım gereği sabit). */
const TABAN: Record<PremiumIsabetPazari, number> = { ms: 2 / 3, ust25: 0.25, kgVar: 0.25 };

/** Olasılık alanlarının adı (rehber özetindeki anahtarlar). */
const ALAN_ADI: Record<string, string> = { ms1: "MS 1", msX: "X", ms2: "MS 2", ust25: "2,5 Üst", kgVar: "KG Var" };
const ALAN_SIRASI = ["ms1", "msX", "ms2", "ust25", "kgVar"];

const EKSI = "−";

function sayiMi(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

/** Türkçe ondalık ("0,6231"); yoksa "—". */
export function ondalik(n: number | null | undefined, basamak = 4): string {
  if (!sayiMi(n)) return "—";
  const m = Math.abs(n).toLocaleString("tr-TR", { minimumFractionDigits: basamak, maximumFractionDigits: basamak });
  return n < 0 && /[1-9]/.test(m) ? EKSI + m : m;
}

/** İşaretli ondalık ("+0,0561", "−0,0072", sıfır işaretsiz). */
function isaretli(n: number | null | undefined, basamak = 4): string {
  if (!sayiMi(n)) return "—";
  const m = Math.abs(n).toLocaleString("tr-TR", { minimumFractionDigits: basamak, maximumFractionDigits: basamak });
  if (!/[1-9]/.test(m)) return m;
  return (n < 0 ? EKSI : "+") + m;
}

/** Yüzde, bir ondalık ("%31,7"). */
function yuzdeDegeri(n: number | null | undefined): string {
  if (!sayiMi(n)) return "—";
  return "%" + n.toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function tabanAciklamasi(pazar: PremiumIsabetPazari, taban: number): string {
  return pazar === "ms"
    ? `Brier 0-2 arası · üç sonuca eşit %33,3 demek ${ondalik(taban, 3)}`
    : `Brier 0-1 arası · her maça %50 demek (yazı-tura) ${ondalik(taban, 2)}`;
}

/** Bir dizinin en küçüğü; dizi düzse (bütün değerler eşit) ya da boşsa null. */
function enKucuk(degerler: (number | undefined)[]): number | null {
  const l = degerler.filter(sayiMi);
  if (l.length === 0) return null;
  const min = Math.min(...l);
  const max = Math.max(...l);
  return max - min < 1e-9 ? null : min;
}

// ------------------------------------------------------------------ sekme

export default function KalibrasyonSekmesi({ ayarlaraGec }: { ayarlaraGec: () => void }) {
  const [gun, setGun] = useState(0);
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<{ anahtar: string; k: PremiumKalibrasyon } | null>(null);
  const [hata, setHata] = useState<{ eski: boolean; metin: string } | null>(null);

  const anahtar = `${gun}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${gun}|${surum}`;
    apiPremiumKalibrasyon(gun).then(
      (k) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, k });
        setHata(null);
      },
      (e) => {
        if (iptal) return;
        const eski = e instanceof ApiError && e.status === 404;
        setHata({ eski, metin: eski ? "" : hataMetni(e) });
      },
    );
    return () => {
      iptal = true;
    };
  }, [gun, surum]);

  if (hata?.eski) {
    return (
      <div className="alert alert-info" style={{ marginBottom: 0 }} data-kalibrasyon-eski>
        Bu sekme api-1’in katman 4 sürümünü gerektirir: sunucu kalibrasyon ucunu henüz tanımıyor. api-1
        güncellenince sayılar burada görünür.
      </div>
    );
  }

  const k = veri?.k ?? null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const ms = k?.pazarlar.ms;
  const eslesen = ms?.ortak.mac ?? 0;

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }} data-kalibrasyon>
      <div className="card card-pad premium-kalibrasyon-giris">
        <div className="card-title">Olasılıkların isabeti</div>
        <p>
          Karne tercihin tutup tutmadığını sayar; burada <b>olasılığın kendisi</b> ölçülür. Ölçü <b>Brier skoru</b>:
          verilen olasılık ile sonucun (oldu 1, olmadı 0) farkının karesi, maçların ortalaması.{" "}
          <b>Düşük olan daha isabetli.</b> Maç sonucu 0-2 arası (üç sonuca eşit %33,3 demek 0,667), 2,5 Üst ve KG Var
          0-1 arası (her maça %50 demek 0,25); bu “taban”dan kötü bir kaynak hiç bilgi vermiyor demektir.
        </p>
        <p>
          Eski rehberlerde istatistik modeli ve piyasa, oransız maçta piyasa yok; her kaynağın maç sayısı bu yüzden
          farklı. Kaynaklar <b>yalnız ikisinin de olduğu maçlarda</b> karşılaştırılır (eşleştirilmiş): başka maçların
          ortalamasını yan yana koymak, kolay maçlarda ölçüleni haksız yere iyi gösterir. Fark eksiyse ilk kaynak daha
          isabetli; “± 2 × SH” (standart hata) aralığı sıfırı içine alıyorsa ikisi ayırt edilemez.
        </p>
        <p style={{ fontSize: 12 }}>
          Yalnız sonuçlanmış rehberler (normal süre skoru, karneyle aynı maçlar, gizlenenler dâhil); dönem maçın
          başlama zamanına göre.
        </p>
      </div>

      <div className="card card-pad" style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        {DONEMLER.map((d) => (
          <button
            key={d.gun}
            className={`btn btn-sm ${gun === d.gun ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setGun(d.gun)}
            data-donem={d.gun}
          >
            {d.ad}
          </button>
        ))}
        {k && (
          <span className="muted" style={{ fontSize: 12 }} data-kalibrasyon-ozet>
            {sayi(k.rehber)} sonuçlanan rehber · eşleştirilmiş (MS) {sayi(eslesen)} maç
            {bayat ? " · yükleniyor…" : ""}
          </span>
        )}
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={() => setSurum((s) => s + 1)}>
          Yenile
        </button>
      </div>

      {hata && <div className="alert alert-error" style={{ marginBottom: 0 }}>{hata.metin}</div>}

      {!k ? (
        !hata && <div className="card card-pad muted">Yükleniyor…</div>
      ) : (
        <div
          style={{
            display: "grid",
            gap: 16,
            gridTemplateColumns: "minmax(0, 1fr)",
            opacity: bayat ? 0.55 : 1,
            transition: "opacity 0.15s",
          }}
        >
          {k.yeterli ? (
            <div className="alert alert-info" style={{ marginBottom: 0 }} data-yeterlilik="yeterli">
              Eşleştirilmiş {sayi(eslesen)} maç (eşik {sayi(k.yeterliEsik)}). Yine de bir sabiti ya da sınırı ancak fark
              ± 2 × SH aralığı sıfırı açıkça dışarıda bırakıyorsa değiştir.
            </div>
          ) : (
            <div className="alert alert-warning" style={{ marginBottom: 0 }} data-yeterlilik="yetersiz">
              Eşleştirilmiş {sayi(eslesen)} maç; anlamlı karşılaştırma için en az {sayi(k.yeterliEsik)} gerekir. Bu
              aşamada sayılar gürültülü; istatistik modelinin sabitleri ve olasılık sınırı bu tabloya bakılarak
              değiştirilmemeli.
            </div>
          )}
          {k.kesildi != null && (
            <div className="alert alert-info" style={{ marginBottom: 0 }}>
              Ölçüm en yeni {sayi(k.kesildi)} sonuçlanmış rehberle sınırlandı; daha eskiler hesaba girmedi.
            </div>
          )}

          <SinirKutusu k={k} ayarlaraGec={ayarlaraGec} />

          {k.rehber === 0 ? (
            <div className="card card-pad muted">
              Bu dönemde sonuçlanmış rehber yok; isabet ölçülecek maç olmadı.
            </div>
          ) : (
            <>
              {PAZARLAR.map((p) => {
                const v = k.pazarlar[p];
                return v ? <PazarKarti key={p} pazar={p} p={v} /> : null;
              })}
              <GuvenilirlikKarti g={k.guvenilirlik} />
              <ModelKarti m={k.istatistikModeli} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------- olasılık sınırı

function SinirKutusu({ k, ayarlaraGec }: { k: PremiumKalibrasyon; ayarlaraGec: () => void }) {
  const u = k.uretim;
  return (
    <div className="card card-pad premium-sinir-kutusu" data-olasilik-siniri>
      <div>
        <div className="premium-sinir-etiket">Olasılık sınırı</div>
        <div className="premium-sinir-deger" data-sinir-degeri>
          ±{sayi(k.olasilikSiniri)} puan
        </div>
        <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={ayarlaraGec}>
          Ayarlarda değiştir
        </button>
      </div>
      <div style={{ display: "grid", gap: 6, fontSize: 13, minWidth: 0 }}>
        <div>
          Yapay zekânın MS 1/X/2, 2,5 Üst ve KG Var olasılığı kodla hesaplanan istatistik modelinden en çok bu kadar
          ayrılabilir; aşan olasılık sınıra çekilir. İstatistik modeli olmayan maçta (az veri) sınır yok.
        </div>
        {u && (
          <div data-uretim>
            Dönemde üretilen rehberler: <b>{sayi(u.olasilikli)}</b> olasılıklı · <b>{sayi(u.temelli)}</b> tanesinde
            istatistik modeli var · <b>{sayi(u.sinirlanan)}</b> tanesinde sınır uygulandı (
            <span data-uretim-orani>
              {sayi(u.sinirlanan)} / {sayi(u.olasilikli)}, {yuzde(u.sinirlanan, u.olasilikli)}
            </span>
            ).
          </div>
        )}
        <div className="muted" style={{ fontSize: 12 }}>
          Sonuçlanan {sayi(k.rehber)} rehberin {sayi(k.sinirlanan)} tanesinde sınır uygulanmıştı. Sınırın isabete
          etkisi aşağıda her pazarın “Sınırın etkisi” satırında. Değiştirmek için Ayarlar sekmesinde
          “Olasılık sınırı (puan)”; yeni değer yalnız bundan sonra üretilen rehberlere uygulanır. Üretim
          sayaçlarında dönem rehberin üretildiği zamana göre.
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------- pazar

function PazarKarti({ pazar, p }: { pazar: PremiumIsabetPazari; p: PremiumPazarIsabeti }) {
  const kaynaklar = KAYNAKLAR.filter((k) => p.kaynaklar[k] != null || sayiMi(p.ortak[k]));
  const ortakVar = p.ortak.mac > 0;
  // Yalnız ortak kümede işaretlenir: kendi kümelerindeki ortalamalar farklı maçlardan.
  const enIyiOrtak = ortakVar ? enKucuk(kaynaklar.map((k) => p.ortak[k])) : null;
  return (
    <div className="card card-pad" data-pazar={pazar}>
      <div className="spread" style={{ flexWrap: "wrap", alignItems: "baseline", gap: 6 }}>
        <div className="card-title" style={{ margin: 0 }}>
          {PAZAR_ADI[pazar]}
        </div>
        <span className="muted" style={{ fontSize: 12 }}>
          {tabanAciklamasi(pazar, p.taban)}
        </span>
      </div>
      {kaynaklar.length === 0 ? (
        <div className="muted" style={{ marginTop: 10 }}>
          Bu pazarda ölçülen olasılık yok.
        </div>
      ) : (
        <div className="premium-isabet-izgara">
          <div style={{ minWidth: 0 }}>
            <div className="table-wrap">
              <table className="data-table premium-isabet-tablo premium-sik">
                <thead>
                  <tr>
                    <th>Kaynak</th>
                    <th className="sayi" title="Kaynağın kendi maç kümesi">
                      Maç
                    </th>
                    <th className="sayi">Brier</th>
                    <th className="sayi" title="Bütün kaynakların birlikte olduğu maçlar" data-ortak-mac={p.ortak.mac}>
                      Ortak küme
                      <div className="premium-th-alt">{sayi(p.ortak.mac)} maç</div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {kaynaklar.map((k) => {
                    const kendi = p.kaynaklar[k];
                    const ortak = p.ortak[k];
                    return (
                      <tr key={k} data-kaynak={k}>
                        <td>{KAYNAK_ADI[k]}</td>
                        <td className="sayi" data-hucre="mac">
                          {kendi ? sayi(kendi.mac) : "—"}
                        </td>
                        <td className="sayi" data-hucre="brier">
                          {kendi ? ondalik(kendi.brier) : "—"}
                        </td>
                        <td
                          className={`sayi${sayiMi(ortak) && ortak === enIyiOrtak ? " en-iyi" : ""}`}
                          data-hucre="ortak"
                          title={sayiMi(ortak) && ortak === enIyiOrtak ? "Ortak kümede en düşük Brier" : undefined}
                        >
                          {ortakVar && sayiMi(ortak) ? ondalik(ortak) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="taban" data-kaynak="taban">
                    <td>Taban (bilgisiz tahmin)</td>
                    <td className="sayi" />
                    <td className="sayi">{ondalik(p.taban)}</td>
                    <td className="sayi">{ondalik(p.taban)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
              Kalın yeşil: ortak kümede en düşük (en isabetli) değer. Kendi kümelerindeki ortalamalar farklı
              maçlardan; birbiriyle karşılaştırılmaz.
              {!ortakVar && " Ortak küme boş: hiçbir maçta bütün kaynaklar birlikte yok."}
              {!p.kaynaklar.piyasa && " Bu pazarda piyasa olasılığı yok."}
            </div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 13 }}>
              Farklar{" "}
              <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>
                (eşleştirilmiş · eksi = ilk kaynak daha isabetli)
              </span>
            </div>
            {p.farklar.length === 0 ? (
              <div className="muted">Karşılaştırılacak eşleşmiş maç yok.</div>
            ) : (
              <div className="premium-farklar">
                {p.farklar.map((f) => (
                  <FarkSatiri key={`${f.kaynak}-${f.karsi}`} f={f} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function sinirCifti(f: PremiumIsabetFarki): boolean {
  return f.kaynak === "yapayZeka" && f.karsi === "yapayZekaHam";
}

function hukumMetni(f: PremiumIsabetFarki): { metin: string; sinif: string; not?: string } {
  const sinir = sinirCifti(f);
  if (f.hukum === "KAYNAK_DAHA_ISABETLI") {
    return {
      metin: `${KAYNAK_ADI[f.kaynak]} daha isabetli`,
      sinif: sinir ? "badge badge-published" : "badge badge-info",
      not: sinir ? "sınır isabeti artırdı" : undefined,
    };
  }
  if (f.hukum === "KARSI_DAHA_ISABETLI") {
    return {
      metin: `${KAYNAK_ADI[f.karsi]} daha isabetli`,
      sinif: sinir ? "badge badge-scheduled" : "badge badge-info",
      not: sinir ? "sınır isabeti düşürdü" : undefined,
    };
  }
  return { metin: "ayırt edilemez", sinif: "badge badge-notr" };
}

function FarkSatiri({ f }: { f: PremiumIsabetFarki }) {
  const sinir = sinirCifti(f);
  const h = hukumMetni(f);
  const se = sayiMi(f.standartHata) ? f.standartHata : null;
  const degismedi = sinir && f.fark === 0 && se === 0;
  return (
    <div className="premium-fark" data-fark={`${f.kaynak}-${f.karsi}`} data-hukum={f.hukum}>
      <div className="premium-fark-ust">
        <div className="premium-fark-baslik">
          {sinir ? "Sınırın etkisi" : `${KAYNAK_ADI[f.kaynak]} ${EKSI} ${KAYNAK_ADI[f.karsi]}`}
          {sinir && (
            <div className="cell-sub" style={{ fontWeight: 400 }}>
              {KAYNAK_ADI.yapayZeka} {EKSI} {KAYNAK_ADI.yapayZekaHam}
            </div>
          )}
        </div>
        <span className={h.sinif} data-hukum-metni>
          {h.metin}
        </span>
      </div>
      <div className="premium-fark-sayi" data-fark-sayi>
        fark <b>{isaretli(f.fark)}</b>
        {se != null ? (
          <>
            {" "}
            ± {ondalik(2 * se)} <span className="muted">(2 × SH)</span>
          </>
        ) : (
          <span className="muted"> (tek maç: standart hata yok)</span>
        )}{" "}
        · {sayi(f.mac)} maç
      </div>
      {h.not && <div className="cell-sub">{h.not[0].toLocaleUpperCase("tr") + h.not.slice(1)}.</div>}
      {sinir && f.sinirlananMac != null && (
        <div className="cell-sub" data-sinirlanan-mac>
          Sınır uygulanan rehber: {sayi(f.sinirlananMac)} / {sayi(f.mac)}
          {degismedi
            ? " · bu pazarda iki hâlin Brier'i her maçta aynı: sınır bu pazarın olasılığını değiştirmedi."
            : " (sınır bu rehberlerde en az bir olasılığı değiştirdi)."}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------- güvenilirlik

const GUVENILIRLIK_KAYNAKLARI: PremiumIsabetKaynagi[] = ["yapayZeka", "istatistik", "piyasa"];

function GuvenilirlikKarti({ g }: { g: PremiumKalibrasyon["guvenilirlik"] }) {
  const kaynaklar = GUVENILIRLIK_KAYNAKLARI.filter((k) => (g?.[k]?.length ?? 0) > 0);
  return (
    <div className="card card-pad" data-guvenilirlik>
      <div className="card-title">Güvenilirlik (maç sonucu)</div>
      <div className="muted" style={{ fontSize: 12, margin: "4px 0 12px" }}>
        Her maçın üç sonuç olasılığı 10 puanlık aralıklara ayrılır; aralık başına ortalama tahmin ile o sonucun
        gerçekleşme oranı. İyi ayarlı kaynakta ikisi yakındır; tahmin sürekli gerçekleşenden yüksekse kaynak
        kendinden fazla emin, düşükse fazla çekingen. Adedi az aralık gürültülüdür. Geniş ekranda çubuklar: turuncu
        tahmin, yeşil gerçekleşen.
      </div>
      {kaynaklar.length === 0 ? (
        <div className="muted">Bu dönemde güvenilirlik tablosu için olasılık yok.</div>
      ) : (
        <div className="premium-guvenilirlik">
          {kaynaklar.map((k) => (
            <GuvenilirlikTablosu key={k} kaynak={k} satirlar={g[k] ?? []} />
          ))}
        </div>
      )}
    </div>
  );
}

function GuvenilirlikTablosu({ kaynak, satirlar }: { kaynak: PremiumIsabetKaynagi; satirlar: PremiumGuvenilirlikSatiri[] }) {
  return (
    <div style={{ minWidth: 0 }} data-guvenilirlik-kaynak={kaynak}>
      <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>{KAYNAK_ADI[kaynak]}</div>
      <div className="table-wrap">
        <table className="data-table premium-isabet-tablo premium-sik">
          <thead>
            <tr>
              <th>Aralık</th>
              <th className="sayi">Adet</th>
              <th className="sayi" title="Aralıktaki olasılıkların ortalaması">
                Tahmin
              </th>
              <th className="sayi" title="O sonucun gerçekleşme oranı">
                Gerçekleşen
              </th>
              <th aria-hidden className="premium-guv-cubuk-hucre" />
            </tr>
          </thead>
          <tbody>
            {satirlar.map((s) => (
              <tr key={s.aralik} data-aralik={s.aralik}>
                <td style={{ whiteSpace: "nowrap" }}>%{s.aralik}</td>
                <td className="sayi" data-hucre="adet">
                  {sayi(s.adet)}
                </td>
                <td className="sayi" data-hucre="tahmin">
                  {yuzdeDegeri(s.tahmin)}
                </td>
                <td className="sayi" data-hucre="gerceklesen">
                  {yuzdeDegeri(s.gerceklesen)}
                </td>
                <td aria-hidden className="premium-guv-cubuk-hucre">
                  <div className="premium-guv-cubuk">
                    <div style={{ width: `${Math.max(0, Math.min(100, s.tahmin))}%`, background: "var(--brand)" }} />
                    <div style={{ width: `${Math.max(0, Math.min(100, s.gerceklesen))}%`, background: "var(--success)" }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ------------------------------------------------------ istatistik modeli

type TaramaAnahtari = "rho" | "olcek";

function rhoYaz(r: number): string {
  return isaretli(r, 2);
}

function olcekYaz(o: number): string {
  return "×" + ondalik(o, 2);
}

/**
 * Taramanın bir pazarı için tek cümle: düz sütun ("bu ayar bu pazarı
 * değiştirmiyor"), mevcut değer en iyisi, ya da en iyi değer ve mevcutla farkı.
 */
function taramaCumlesi<T extends PremiumTaramaSatiri>(
  satirlar: T[],
  pazar: PremiumIsabetPazari,
  deger: (s: T) => number,
  yaz: (v: number) => string,
): string | null {
  const l = satirlar.filter((s) => sayiMi(s[pazar]));
  if (l.length === 0) return null;
  const min = enKucuk(l.map((s) => s[pazar]));
  const ad = PAZAR_KISA[pazar];
  if (min == null) return `${ad}: bütün satırlar eşit (${ondalik(l[0][pazar])}); bu ayar bu pazarı değiştirmiyor.`;
  const mevcut = l.find((s) => s.mevcut);
  const enIyiler = l.filter((s) => s[pazar] === min);
  const uc = enIyiler.some((s) => s === l[0] || s === l[l.length - 1]) ? " (taramanın ucunda: daha uçtaki bir değer daha da iyi olabilir)" : "";
  if (mevcut && mevcut[pazar] === min) return `${ad}: mevcut değer en düşük Brier'i veriyor (${ondalik(min)}).`;
  return (
    `${ad}: en düşük Brier ${enIyiler.map((s) => yaz(deger(s))).join(", ")} ile ${ondalik(min)}` +
    (mevcut && sayiMi(mevcut[pazar])
      ? ` (mevcut ${yaz(deger(mevcut))}: ${ondalik(mevcut[pazar])}, fark ${isaretli(min - (mevcut[pazar] as number))})`
      : "") +
    uc +
    "."
  );
}

function TaramaTablosu<T extends PremiumTaramaSatiri>({
  baslik,
  sutun,
  satirlar,
  deger,
  yaz,
  veri,
}: {
  baslik: string;
  sutun: string;
  satirlar: T[];
  deger: (s: T) => number;
  yaz: (v: number) => string;
  veri: TaramaAnahtari;
}) {
  const enIyi: Record<PremiumIsabetPazari, number | null> = {
    ms: enKucuk(satirlar.map((s) => s.ms)),
    ust25: enKucuk(satirlar.map((s) => s.ust25)),
    kgVar: enKucuk(satirlar.map((s) => s.kgVar)),
  };
  return (
    <div style={{ minWidth: 0 }} data-tarama={veri}>
      <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>{baslik}</div>
      <div className="table-wrap">
        <table className="data-table premium-isabet-tablo premium-sik">
          <thead>
            <tr>
              <th>{sutun}</th>
              {PAZARLAR.map((p) => (
                <th key={p} className="sayi">
                  {PAZAR_KISA[p]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {satirlar.map((s) => {
              const enIyiPazarlar = PAZARLAR.filter((p) => enIyi[p] != null && s[p] === enIyi[p]);
              return (
                <tr key={deger(s)} className={s.mevcut ? "mevcut" : undefined} data-satir={deger(s)}>
                  <td>
                    <div className="premium-tarama-deger">
                      <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: s.mevcut ? 700 : 400, whiteSpace: "nowrap" }}>
                        {yaz(deger(s))}
                      </span>
                      {s.mevcut && <span className="badge badge-info">mevcut</span>}
                      {enIyiPazarlar.length > 0 && (
                        <span className="badge badge-published" data-en-iyi={enIyiPazarlar.join(",")}>
                          en iyi: {enIyiPazarlar.map((p) => PAZAR_KISA[p]).join(", ")}
                        </span>
                      )}
                    </div>
                  </td>
                  {PAZARLAR.map((p) => (
                    <td
                      key={p}
                      className={`sayi${enIyi[p] != null && s[p] === enIyi[p] ? " en-iyi" : ""}`}
                      data-hucre={p}
                    >
                      {ondalik(s[p])}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="premium-tarama-ozeti">
        {PAZARLAR.map((p) => {
          const c = taramaCumlesi(satirlar, p, deger, yaz);
          return c ? <li key={p}>{c}</li> : null;
        })}
      </ul>
    </div>
  );
}

function ModelKarti({ m }: { m: PremiumIstatistikModeliOlcumu }) {
  const g = m.golEgilimi;
  return (
    <div className="card card-pad" data-istatistik-modeli>
      <div className="card-title">İstatistik modeli</div>
      <div className="muted" style={{ fontSize: 12, margin: "4px 0 12px" }}>
        Sonuçlanmış rehberlerin künyesinde saklı beklenen gollerle (λ) model farklı ρ (Dixon-Coles düşük skor
        düzeltmesi) ve λ ölçeğiyle yeniden hesaplanır. Bu bir <b>öneri tablosudur</b>: sabitler kodda; yalnız yeterli
        maçtan sonra ve fark standart hatayı açıkça aşınca elle değiştirilir. xG ağırlığı ve çekim λ’nın içinde,
        ayrı taranamaz.
      </div>
      <div style={{ fontSize: 13, marginBottom: 12 }} data-model-ozet>
        Ölçülen maç: <b>{sayi(m.mac)}</b> · mevcut ρ <b>{rhoYaz(m.rho)}</b> · mevcut λ ölçeği <b>{olcekYaz(1)}</b>
      </div>
      {m.mac === 0 ? (
        <div className="muted">
          Beklenen golleri saklı sonuçlanmış rehber yok (eski rehberlerde istatistik modeli yok).
        </div>
      ) : (
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
          <div className="premium-guvenilirlik">
            {m.rhoTaramasi && m.rhoTaramasi.length > 0 && (
              <TaramaTablosu
                baslik="ρ taraması"
                sutun="ρ"
                satirlar={m.rhoTaramasi}
                deger={(s) => s.rho}
                yaz={rhoYaz}
                veri="rho"
              />
            )}
            {m.olcekTaramasi && m.olcekTaramasi.length > 0 && (
              <TaramaTablosu
                baslik="λ ölçeği taraması (beklenen goller × ölçek)"
                sutun="Ölçek"
                satirlar={m.olcekTaramasi}
                deger={(s) => s.olcek}
                yaz={olcekYaz}
                veri="olcek"
              />
            )}
          </div>
          {g && <GolEgilimi g={g} />}
        </div>
      )}
    </div>
  );
}

function GolEgilimi({ g }: { g: NonNullable<PremiumIstatistikModeliOlcumu["golEgilimi"]> }) {
  const satirlar: [string, number, number][] = [
    ["Ev sahibi", g.beklenenEv, g.gerceklesenEv],
    ["Deplasman", g.beklenenDep, g.gerceklesenDep],
    ["Toplam", g.beklenenToplam, g.gerceklesenToplam],
  ];
  const d = g.gerceklesenToplam - g.beklenenToplam;
  return (
    <div style={{ minWidth: 0 }} data-gol-egilimi>
      <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>Gol eğilimi (maç başına)</div>
      <div className="table-wrap">
        <table className="data-table premium-isabet-tablo premium-sik" style={{ maxWidth: 560 }}>
          <thead>
            <tr>
              <th />
              <th className="sayi">Beklenen (model)</th>
              <th className="sayi">Gerçekleşen</th>
              <th className="sayi">Fark</th>
            </tr>
          </thead>
          <tbody>
            {satirlar.map(([ad, b, o]) => (
              <tr key={ad} data-gol={ad}>
                <td>{ad}</td>
                <td className="sayi" data-hucre="beklenen">
                  {ondalik(b, 2)}
                </td>
                <td className="sayi" data-hucre="gerceklesen">
                  {ondalik(o, 2)}
                </td>
                <td className="sayi">{isaretli(o - b, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
        {Math.abs(d) < 0.005
          ? "Model toplam golü gerçekleşenle aynı bekliyor."
          : `Model maç başına toplam ${ondalik(Math.abs(d), 2)} gol ${d > 0 ? "az" : "fazla"} bekliyor.`}{" "}
        Fark = gerçekleşen {EKSI} beklenen. λ ölçeği 1’in üstü golleri artırır, altı azaltır.
      </div>
    </div>
  );
}

// ------------------------------------------------- rehber ayrıntısı parçaları

/**
 * Rehber ayrıntısı: yapay zekânın olasılığı sınıra çekildiyse ilk hâli ile
 * karttakinin karşılaştırması ("MS 1 56 → 60"); temel (istatistik modeli)
 * künyede varsa yanında.
 */
export function OlasilikSiniriNotu({
  s,
  son,
  temel,
}: {
  s: PremiumOlasilikSiniri;
  son: Record<string, number>;
  temel?: Record<string, unknown> | null;
}) {
  const ham = s.ham ?? {};
  const alanlar = (s.alanlar && s.alanlar.length > 0 ? s.alanlar : ALAN_SIRASI.filter((a) => ham[a] !== son[a])).filter(
    (a) => ham[a] != null,
  );
  const degisimler = alanlar.map((a) => `${ALAN_ADI[a] ?? a} ${sayi(ham[a])} → ${sayi(son[a])}`);
  const temelYazi = ALAN_SIRASI.filter((a) => sayiMi(temel?.[a]))
    .map((a) => `${ALAN_ADI[a]} ${yuzdeDegeri(temel?.[a] as number)}`)
    .join(" · ");
  return (
    <div className="alert alert-warning" style={{ marginBottom: 0 }} data-rehber-sinir>
      <div>
        <b>Olasılık sınırı uygulandı (±{sayi(s.sinir)}):</b> {degisimler.join(", ") || "değişen alan yok"}.
      </div>
      <div style={{ fontSize: 12, marginTop: 4 }}>
        Soldaki yapay zekânın ilk hâli, sağdaki kartta görünen.
        {temelYazi && ` İstatistik modeli: ${temelYazi}.`} Kartta ve değer etiketlerinde sınırlanmış olasılık
        kullanılıyor; metin değişmedi (modelin ilk hâlini anlatıyor olabilir).
      </div>
    </div>
  );
}

/**
 * Rehber ayrıntısı: sonuçlanmış rehberin kaynak başına Brier'i. Satır kaynak,
 * sütun pazar (Kalibrasyon sekmesindeki tabloyla aynı yön; telefonda sığar).
 */
export function RehberIsabetTablosu({ isabet }: { isabet: PremiumRehberIsabeti }) {
  const pazarlar = PAZARLAR.filter((p) => isabet[p] && Object.keys(isabet[p] ?? {}).length > 0);
  const kaynaklar = KAYNAKLAR.filter((k) => pazarlar.some((p) => sayiMi(isabet[p]?.[k])));
  if (pazarlar.length === 0 || kaynaklar.length === 0) return null;
  const enIyi = Object.fromEntries(
    pazarlar.map((p) => [p, enKucuk(kaynaklar.map((k) => isabet[p]?.[k]))]),
  ) as Partial<Record<PremiumIsabetPazari, number | null>>;
  return (
    <div data-rehber-isabet>
      <div style={{ fontWeight: 600, marginBottom: 6 }}>Olasılıkların isabeti (Brier, bu maç)</div>
      <div className="table-wrap">
        <table className="data-table premium-isabet-tablo premium-sik" style={{ maxWidth: 640 }}>
          <thead>
            <tr>
              <th>Kaynak</th>
              {pazarlar.map((p) => (
                <th key={p} className="sayi">
                  {PAZAR_KISA[p]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {kaynaklar.map((k) => (
              <tr key={k} data-kaynak={k}>
                <td>{KAYNAK_ADI[k]}</td>
                {pazarlar.map((p) => {
                  const v = isabet[p]?.[k];
                  return (
                    <td key={p} className={`sayi${sayiMi(v) && v === enIyi[p] ? " en-iyi" : ""}`} data-pazar={p}>
                      {ondalik(v)}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="taban" data-kaynak="taban">
              <td>Taban (bilgisiz tahmin)</td>
              {pazarlar.map((p) => (
                <td key={p} className="sayi">
                  {ondalik(TABAN[p])}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
        Düşük olan daha isabetli; kalın yeşil sütunun en düşüğü. MS (maç sonucu) 0-2, 2,5 Üst ve KG Var 0-1. Tek maçın
        Brier’i şansa çok bağlıdır; kaynakların karşılaştırması Kalibrasyon sekmesinde.
      </div>
    </div>
  );
}
