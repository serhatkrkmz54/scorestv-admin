"use client";

import { useEffect, useState } from "react";
import {
  apiPremiumDosya,
  apiPremiumDosyaBulguGizle,
  apiPremiumDosyaUret,
  apiPremiumDosyalar,
} from "@/lib/api-client";
import type {
  PremiumDosyaAyarlari,
  PremiumDosyaBulgusu,
  PremiumDosyaDetayi,
  PremiumDosyaKaynagi,
  PremiumDosyaListesi,
  PremiumDosyaUretYaniti,
} from "@/lib/types";
import TeleskorOnayModal from "../TeleskorOnayModal";
import { Kutu, bugunTR, dolar, gunYaz, hataMetni, okumaHatasi, sayi, tarih } from "./ortak";

/**
 * TAKIM DOSYALARI (api-1 V100, `/admin/premium/dosyalar`).
 *
 * <p>Araştırma ajanı rehberi üretilecek maçların takımları için günde en çok
 * bir "takım dosyası" hazırlar (web araması + sayfa okuma). Dosyada yapılı
 * bulgular var; kural api-1'de: aramada görülmeyen kaynak, eski haber ve
 * özel hayat tahmini kodla atılır (gerekçesi `elenen`'de), tek kaynaklı kriz
 * iddiası söylentiye iner.
 *
 * <p>Panel kaynakları gösterir (bağlantılarıyla); uygulamaya kaynak adı ve
 * adresi gitmez. "Gizle" bulguyu uygulamadan ve SONRAKİ üretimlerden düşürür,
 * yazılmış rehber metni değişmez. "Yeniden hazırlat" ve her gizleme gerekçe
 * ister, denetime `PREMIUM_DOSYA_YONETILDI` olarak geçer.
 */

const LIMIT = 100;

const DURUMLAR: { kod: string; ad: string }[] = [
  { kod: "", ad: "Tümü" },
  { kod: "HAZIR", ad: "Hazır" },
  { kod: "URETILIYOR", ad: "Hazırlanıyor" },
  { kod: "HATA", ad: "Hatalı" },
];

const DURUM_ROZETI: Record<string, { sinif: string; ad: string }> = {
  URETILIYOR: { sinif: "badge badge-scheduled", ad: "Hazırlanıyor" },
  HAZIR: { sinif: "badge badge-published", ad: "Hazır" },
  HATA: { sinif: "badge badge-flag", ad: "Hata" },
};

/** api-1 `DosyaKurallari.KATEGORILER`. Tanınmayan kod olduğu gibi yazılır. */
const KATEGORI: Record<string, string> = {
  SAKATLIK: "Sakatlık",
  CEZA: "Ceza",
  MUHTEMEL_11: "Muhtemel 11",
  TEKNIK_DIREKTOR: "Teknik direktör",
  YONETIM: "Yönetim",
  OYUNCU: "Oyuncu",
  TARAFTAR: "Taraftar",
  HAVA_ZEMIN: "Hava ve zemin",
  MOTIVASYON: "Motivasyon",
  DIGER: "Diğer",
};

const GUVEN: Record<string, { sinif: string; ad: string }> = {
  YUKSEK: { sinif: "badge badge-published", ad: "Güven: yüksek" },
  ORTA: { sinif: "badge badge-draft", ad: "Güven: orta" },
  DUSUK: { sinif: "badge badge-flag", ad: "Güven: düşük" },
};

const ETKI: Record<string, { ad: string; renk: string }> = {
  OLUMLU: { ad: "olumlu", renk: "var(--success)" },
  OLUMSUZ: { ad: "olumsuz", renk: "var(--danger)" },
  BELIRSIZ: { ad: "belirsiz", renk: "var(--text-muted)" },
};

const BUYUKLUK = ["", "küçük", "orta", "büyük"];

function DosyaDurumu({ durum }: { durum: string }) {
  const r = DURUM_ROZETI[durum] ?? { sinif: "badge", ad: durum };
  return <span className={r.sinif}>{r.ad}</span>;
}

/** Yalnız http(s) adresi bağlantı olur (sunucu da denetliyor; panel ikinci kez). */
function guvenliAdres(adres?: string | null): string | null {
  if (!adres) return null;
  try {
    const u = new URL(adres);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

function alanAdi(adres: string | null): string {
  if (!adres) return "";
  try {
    return new URL(adres).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function kisalt(metin: string | null | undefined, n: number): string {
  if (!metin) return "";
  return metin.length > n ? `${metin.slice(0, n).trimEnd()}…` : metin;
}

/** Ayarların tek satırlık özeti (Ayarlar sekmesindeki satırların etkin değerleri). */
function ayarOzeti(a: PremiumDosyaAyarlari): string {
  const okuma = a.okuma > 0 ? `${a.okuma} sayfa okuma` : "sayfa okuma yok";
  const bekleme = a.beklemeDk > 0 ? `rehber dosyayı en çok ${a.beklemeDk} dk bekler` : "rehber dosyayı beklemez";
  return `Model ${a.model} · takım başına en çok ${a.arama} web araması, ${okuma} · günlük tavan ${a.gunlukTavan} · yenileme ${a.tazelikSaat} saat · ${bekleme}`;
}

// ------------------------------------------------------- elle hazırlatma

/**
 * "Takım dosyası hazırlat" onayı — dosya ayrıntısı ve Maç seç sekmesi
 * aynı pencereyi kullanır (aynı metin, aynı gerekçe sınırı).
 */
export function DosyaHazirlatModal({
  takimId,
  takimAdi,
  onKapat,
  onTamam,
}: {
  takimId: number;
  takimAdi: string;
  onKapat: () => void;
  onTamam: (y: PremiumDosyaUretYaniti) => void;
}) {
  return (
    <TeleskorOnayModal
      baslik="Takım dosyası hazırlat"
      uyari={`${takimAdi} (#${takimId}) için takım dosyası hazırlanır: araştırma ajanı web araması ve sayfa okumayla sakatlık, ceza, muhtemel 11, teknik direktör, yönetim, taraftar, hava ve zemin haberlerini tarar (1-3 dk). Bugünün dosyası varsa üstüne yazılır; günlük tavana sayılır ama takılmaz. Maliyet modele ve arama sayısına bağlı, Ölçüm sekmesinde görünür.`}
      alanEtiketi="Gerekçe (zorunlu)"
      alanIpucu="Örn. Derbi öncesi son dakika haberleri"
      azamiUzunluk={300}
      enAzUzunluk={3}
      onayMetni="Hazırlat"
      onKapat={onKapat}
      onOnayla={async (g) => {
        onTamam(await apiPremiumDosyaUret(takimId, g));
      }}
    />
  );
}

/** 202 yanıtının panel mesajı. */
export function hazirlatMesaji(y: PremiumDosyaUretYaniti): string {
  return `${y.takim}: takım dosyası sıraya alındı; 1-3 dk içinde hazırlanır (bugünün dosyası varsa üstüne yazılır). Takım dosyaları sekmesinde görünür.`;
}

// ---------------------------------------------------------------- liste

export default function DosyalarSekmesi({ ayarlaraGec }: { ayarlaraGec: () => void }) {
  const [gun, setGun] = useState("");
  const [q, setQ] = useState("");
  const [qGirdi, setQGirdi] = useState("");
  const [durum, setDurum] = useState("");
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<{ anahtar: string; l: PremiumDosyaListesi } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [acik, setAcik] = useState<number | null>(null);

  const anahtar = `${gun}|${q}|${durum}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${gun}|${q}|${durum}|${surum}`;
    apiPremiumDosyalar({ gun, q, durum, limit: LIMIT }).then(
      (l) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, l });
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(okumaHatasi(e, "Takım dosyaları", "V100"));
      },
    );
    return () => {
      iptal = true;
    };
  }, [gun, q, durum, surum]);

  const l = veri?.l ?? null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const a = l?.ayarlar ?? null;
  const satirlar = l?.satirlar ?? [];
  const toplam = satirlar.reduce(
    (t, r) => ({
      bulgu: t.bulgu + (r.bulguSayisi ?? 0),
      soylenti: t.soylenti + (r.soylentiSayisi ?? 0),
      gizli: t.gizli + (r.gizliSayisi ?? 0),
      elenen: t.elenen + (r.elenenSayisi ?? 0),
    }),
    { bulgu: 0, soylenti: 0, gizli: 0, elenen: 0 },
  );

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {l && a && (
        <>
          <div className="card card-pad" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <span className={l.calisiyor ? "badge badge-published" : "badge badge-flag"}>
              Dosya görevi {l.calisiyor ? "çalışıyor" : "çalışmıyor"}
            </span>
            <span className={a.acik ? "badge badge-published" : "badge badge-draft"}>
              Otomatik hazırlama {a.acik ? "açık" : "kapalı"}
            </span>
            <span className={a.uygulamada ? "badge badge-published" : "badge badge-draft"}>
              Son gelişmeler uygulamada {a.uygulamada ? "görünür" : "görünmez"}
            </span>
            <button
              className="btn btn-ghost btn-sm"
              style={{ marginLeft: "auto" }}
              onClick={() => setSurum((x) => x + 1)}
            >
              Yenile
            </button>
          </div>

          {!l.calisiyor && (
            <div className="alert alert-warning">
              Dosya görevi çalışmıyor (sunucuda ANTHROPIC_API_KEY tanımlı değil): dosya hazırlanmaz, rehberler dosyasız
              üretilir; elle hazırlatma da çalışmaz.
            </div>
          )}
          {l.calisiyor && !a.acik && (
            <div className="alert alert-info">
              Otomatik hazırlama kapalı: rehberler yalnız kendi web aramasıyla üretilir. Elle hazırlatma (dosya ayrıntısı
              ya da Maç seç sekmesi) yine çalışır.
            </div>
          )}

          <div className="stat-grid">
            <Kutu
              baslik="Bugün hazırlanan"
              deger={`${sayi(l.bugun.uretilen)} / ${sayi(a.gunlukTavan)}`}
              ipucu={`${sayi(l.bugun.hata)} başarısız deneme · Türkiye günü`}
            />
            <Kutu baslik="Bugün maliyet" deger={dolar(l.bugun.maliyet, 3)} ipucu="takım dosyaları (Claude + web araması)" />
            <Kutu
              baslik="Listedeki bulgu"
              deger={sayi(toplam.bulgu)}
              ipucu={`${sayi(toplam.soylenti)} söylenti · ${sayi(toplam.gizli)} gizli`}
            />
            <Kutu baslik="Kodla atılan" deger={sayi(toplam.elenen)} ipucu="listedeki dosyalarda" />
          </div>

          <div className="card card-pad">
            <div className="spread" style={{ marginBottom: 6, flexWrap: "wrap" }}>
              <div className="card-title" style={{ margin: 0 }}>
                Dosya ayarları
              </div>
              <button className="btn btn-ghost btn-sm" onClick={ayarlaraGec}>
                Ayarları değiştir
              </button>
            </div>
            <div className="muted" style={{ fontSize: 13 }}>
              {ayarOzeti(a)}
            </div>
          </div>
        </>
      )}

      <div className="card card-pad" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <div className="field" style={{ margin: 0 }}>
          <label className="label">Gün</label>
          <input className="input" type="date" value={gun} onChange={(e) => setGun(e.target.value)} />
        </div>
        {gun ? (
          <button className="btn btn-ghost" onClick={() => setGun("")}>
            Tüm günler
          </button>
        ) : (
          <button className="btn btn-ghost" onClick={() => setGun(bugunTR())}>
            Bugün
          </button>
        )}
        <div className="field" style={{ margin: 0, flex: 1, minWidth: 180 }}>
          <label className="label">Takım adı</label>
          <input
            className="input"
            placeholder="Örn. Chelsea"
            value={qGirdi}
            onChange={(e) => setQGirdi(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") setQ(qGirdi.trim());
            }}
          />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label className="label">Durum</label>
          <select className="select" value={durum} onChange={(e) => setDurum(e.target.value)}>
            {DURUMLAR.map((d) => (
              <option key={d.kod} value={d.kod}>
                {d.ad}
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn-primary" onClick={() => setQ(qGirdi.trim())}>
          Getir
        </button>
      </div>

      {hata && <div className="alert alert-error">{hata}</div>}

      <div className="card card-pad" style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
        <div className="spread" style={{ marginBottom: 12, flexWrap: "wrap" }}>
          <div className="card-title" style={{ margin: 0 }}>
            {gun ? `${gunYaz(gun)} dosyaları` : "Takım dosyaları"}
          </div>
          {l && (
            <span className="muted" style={{ fontSize: 12.5 }}>
              {sayi(satirlar.length)} dosya · en son güncellenen önce
              {satirlar.length >= LIMIT ? ` · ilk ${LIMIT}` : ""}
            </span>
          )}
        </div>
        {!l ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : satirlar.length === 0 ? (
          <div className="muted">Bu süzgeçte dosya yok.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Takım</th>
                  <th>Gün</th>
                  <th>Durum</th>
                  <th>Bulgular</th>
                  <th>Kaynak</th>
                  <th style={{ textAlign: "right" }}>Maliyet</th>
                  <th>Güncellendi</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {satirlar.map((r) => (
                  <tr key={r.id} style={{ cursor: "pointer" }} onClick={() => setAcik(r.id)}>
                    <td style={{ minWidth: 200 }}>
                      <div className="cell-title">{r.takimAdi ?? `Takım #${r.takimId}`}</div>
                      <div className="cell-sub" style={{ maxWidth: 340 }}>
                        #{r.takimId}
                        {r.ozet ? ` · ${kisalt(r.ozet, 110)}` : ""}
                      </div>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{gunYaz(r.gun)}</td>
                    <td>
                      <DosyaDurumu durum={r.durum} />
                      {r.deneme > 1 && (
                        <div className="cell-sub" style={{ whiteSpace: "nowrap" }}>
                          {r.deneme} deneme
                        </div>
                      )}
                      {r.hata && (
                        <div className="cell-sub" style={{ color: "var(--danger)", minWidth: 160, maxWidth: 260 }}>
                          {kisalt(r.hata, 160)}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
                        <span style={{ whiteSpace: "nowrap" }}>{sayi(r.bulguSayisi)} bulgu</span>
                        {r.soylentiSayisi > 0 && (
                          <span className="badge badge-scheduled" style={{ whiteSpace: "nowrap" }}>
                            {sayi(r.soylentiSayisi)} söylenti
                          </span>
                        )}
                        {r.gizliSayisi > 0 && (
                          <span className="badge badge-draft" style={{ whiteSpace: "nowrap" }}>
                            {sayi(r.gizliSayisi)} gizli
                          </span>
                        )}
                      </div>
                      {r.elenenSayisi > 0 && (
                        <div className="cell-sub" style={{ whiteSpace: "nowrap" }}>
                          {sayi(r.elenenSayisi)} bulgu kodla atıldı
                        </div>
                      )}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {r.gorulenAdres != null && r.gorulenAdres > 0 ? (
                        <span className="muted">{sayi(r.gorulenAdres)} adres görüldü</span>
                      ) : r.durum === "HAZIR" ? (
                        <span className="badge badge-flag" title="Araç adres döndürmedi; bulgular düşük güvenli">
                          Denetlenemedi
                        </span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      {dolar(r.maliyet, 4)}
                      {r.model && <div className="cell-sub">{r.model}</div>}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{tarih(r.guncellendi)}</td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAcik(r.id);
                        }}
                      >
                        Aç
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {acik != null && (
        <DosyaDetayi id={acik} onKapat={() => setAcik(null)} onDegisti={() => setSurum((x) => x + 1)} />
      )}
    </div>
  );
}

// ------------------------------------------------------------- ayrıntı

function KaynakSatiri({ k }: { k: PremiumDosyaKaynagi }) {
  const href = guvenliAdres(k.adres);
  const alan = alanAdi(href);
  const ad = k.ad || alan || k.adres || "Kaynak";
  return (
    <li>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer nofollow">
          {ad}
        </a>
      ) : (
        <span>{ad}</span>
      )}
      <span className="muted">
        {alan && alan !== ad ? ` · ${alan}` : ""}
        {k.tarih ? ` · ${gunYaz(k.tarih)}` : ""}
      </span>
    </li>
  );
}

function BulguKarti({ b, onGizle }: { b: PremiumDosyaBulgusu; onGizle: () => void }) {
  const kategori = b.kategori ? (KATEGORI[b.kategori] ?? b.kategori) : "Diğer";
  const guven = b.guven ? GUVEN[b.guven] : undefined;
  const etki = b.etki ? ETKI[b.etki] : undefined;
  const buyukluk = typeof b.buyukluk === "number" && b.buyukluk >= 1 && b.buyukluk <= 3 ? b.buyukluk : null;
  const kaynaklar = b.kaynaklar ?? [];
  return (
    <div className={`premium-bulgu${b.gizli ? " gizli" : ""}`} data-bulgu={b.no}>
      <div className="premium-bulgu-ust">
        <span className="muted">#{b.no}</span>
        <span className="badge premium-kategori">{kategori}</span>
        {guven && <span className={guven.sinif}>{guven.ad}</span>}
        {b.soylenti && <span className="badge badge-scheduled">Söylenti</span>}
        {b.kriz && <span className="badge badge-flag">Kriz iddiası</span>}
        {b.gizli && <span className="badge badge-draft">Gizli</span>}
        {b.tarih && <span className="muted">{gunYaz(b.tarih)}</span>}
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={onGizle}>
          {b.gizli ? "Yeniden aç" : "Gizle"}
        </button>
      </div>
      <div className="premium-bulgu-baslik">{b.baslik}</div>
      {b.ayrinti && <div className="premium-soru-metin">{b.ayrinti}</div>}
      <div style={{ fontSize: 12.5 }}>
        <span className="muted">Takıma etkisi: </span>
        <b style={{ color: etki?.renk }}>{etki?.ad ?? b.etki ?? "—"}</b>
        {buyukluk && <span className="muted"> · büyüklük: {BUYUKLUK[buyukluk]} ({buyukluk}/3)</span>}
        {b.oyuncular && b.oyuncular.length > 0 && <span className="muted"> · oyuncular: {b.oyuncular.join(", ")}</span>}
      </div>
      <div className="premium-bulgu-kaynak">
        <span className="muted">Kaynaklar{kaynaklar.length > 1 ? ` (${kaynaklar.length})` : ""}:</span>
        {kaynaklar.length === 0 ? (
          <span className="muted"> yok</span>
        ) : (
          <ul>
            {kaynaklar.map((k, i) => (
              <KaynakSatiri key={i} k={k} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function DosyaDetayi({ id, onKapat, onDegisti }: { id: number; onKapat: () => void; onDegisti: () => void }) {
  const [surum, setSurum] = useState(0);
  const [d, setD] = useState<PremiumDosyaDetayi | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [gizle, setGizle] = useState<PremiumDosyaBulgusu | null>(null);
  const [hazirlat, setHazirlat] = useState(false);

  useEffect(() => {
    let iptal = false;
    apiPremiumDosya(id).then(
      (y) => {
        if (iptal) return;
        setD(y);
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(hataMetni(e));
      },
    );
    return () => {
      iptal = true;
    };
  }, [id, surum]);

  async function gizliDegistir(b: PremiumDosyaBulgusu, gerekce: string) {
    const gizli = !b.gizli;
    const y = await apiPremiumDosyaBulguGizle(id, b.no, gizli, gerekce);
    // Gizleme yanıtında defter yok: eldeki defter korunur.
    setD((once) => ({ ...y, uretimler: y.uretimler ?? once?.uretimler }));
    setGizle(null);
    setBilgi(
      gizli
        ? `Bulgu #${b.no} gizlendi: uygulamadan ve sonraki üretimlerden düşer. Yazılmış rehber metni değişmez; gerekirse rehberi Rehberler sekmesinden yeniden üret.`
        : `Bulgu #${b.no} yeniden açıldı: uygulamada ve sonraki üretimlerde yine kullanılır.`,
    );
    onDegisti();
  }

  function hazirlandi(y: PremiumDosyaUretYaniti) {
    setHazirlat(false);
    setBilgi(hazirlatMesaji(y));
    setTimeout(() => {
      setSurum((x) => x + 1);
      onDegisti();
    }, 4000);
  }

  const bulgular = d?.bulgular ?? [];
  const elenen = d?.elenen ?? [];
  const uretimler = d?.uretimler ?? [];
  const gizliSayisi = bulgular.filter((b) => b.gizli).length;
  const takimAdi = d ? (d.takimAdi ?? `Takım #${d.takimId}`) : "";

  // Onay pencereleri ayrıntının DIŞINDA: arka plana tıklayınca yalnız onay
  // penceresi kapansın (tıklama ayrıntının arka planına kabarıp onu da kapatmasın).
  return (
    <>
      <div className="modal-overlay" onClick={onKapat}>
        <div className="modal" style={{ maxWidth: 920 }} onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div className="card-title" style={{ margin: 0 }}>
              {d ? `${takimAdi} · ${gunYaz(d.gun)} takım dosyası` : `Takım dosyası #${id}`}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={onKapat}>
              Kapat
            </button>
          </div>
          <div className="card-pad" style={{ display: "grid", gap: 14 }}>
            {hata && <div className="alert alert-error">{hata}</div>}
            {bilgi && <div className="alert alert-success">{bilgi}</div>}
            {!d ? (
              !hata && <div className="muted">Yükleniyor…</div>
            ) : (
              <>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <DosyaDurumu durum={d.durum} />
                  <span className="muted" style={{ fontSize: 13 }}>
                    Takım #{d.takimId} · {d.model ?? "model —"} · toplam {dolar(d.maliyet, 4)} ({d.deneme} deneme) · hazırlandı{" "}
                    {tarih(d.uretildi)}
                  </span>
                </div>
                <div>
                  <button
                    className="btn btn-primary btn-sm"
                    disabled={d.durum === "URETILIYOR"}
                    title={d.durum === "URETILIYOR" ? "Dosya şu an hazırlanıyor" : undefined}
                    onClick={() => {
                      setBilgi(null);
                      setHazirlat(true);
                    }}
                  >
                    Yeniden hazırlat
                  </button>
                </div>

                {!d.kaynakDogrulandi ? (
                  <div className="alert alert-warning">
                    <b>Kaynaklar denetlenemedi.</b> Araç adres döndürmedi; kaynaklar denetlenemedi, bulgular düşük güvenli.
                  </div>
                ) : (
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    Araç aramada ve okumada {sayi(d.gorulenAdres)} adres gördü; bulgudaki her kaynak bunlardan biri (görülmeyen
                    kaynaklı bulgu kodla atılır).
                  </div>
                )}
                {d.hata && <div className="alert alert-error">Son hata: {d.hata}</div>}

                {d.ozet && (
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: 6 }}>Özet</div>
                    <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{d.ozet}</div>
                  </div>
                )}

                <div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>
                    Bulgular ({bulgular.length})
                    {gizliSayisi > 0 && (
                      <span className="muted" style={{ fontWeight: 400 }}>
                        {" "}
                        · {gizliSayisi} gizli
                      </span>
                    )}
                  </div>
                  <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
                    Kaynaklar yalnız panelde görünür; uygulamaya kaynak adı ve adresi gitmez. Gizlenen bulgu uygulamadan ve
                    sonraki üretimlerden düşer; yazılmış rehber metni değişmez.
                  </div>
                  {bulgular.length === 0 ? (
                    <div className="muted">Bu dosyada bulgu yok.</div>
                  ) : (
                    <div>
                      {bulgular.map((b) => (
                        <BulguKarti
                          key={b.no}
                          b={b}
                          onGizle={() => {
                            setBilgi(null);
                            setGizle(b);
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>Kodla atılanlar ({elenen.length})</div>
                  <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
                    Modelin yazdığı ama kuralların attığı bulgular (kaynak aramada görülmedi, eski haber, özel hayat, bahis ya
                    da forum sitesi…). Uygulamaya ve rehbere gitmez.
                  </div>
                  {elenen.length === 0 ? (
                    <div className="muted">Atılan bulgu yok.</div>
                  ) : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Başlık</th>
                            <th>Sebep</th>
                          </tr>
                        </thead>
                        <tbody>
                          {elenen.map((e, i) => (
                            <tr key={i}>
                              <td>{e.baslik ?? <span className="muted">—</span>}</td>
                              <td>{e.sebep ?? <span className="muted">—</span>}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div>
                  <div style={{ fontWeight: 600, marginBottom: 6 }}>Üretim defteri (bu takımın son denemeleri)</div>
                  {uretimler.length === 0 ? (
                    <div className="muted">Kayıt yok.</div>
                  ) : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Zaman</th>
                            <th>Sebep</th>
                            <th>Sonuç</th>
                            <th>Model</th>
                            <th style={{ textAlign: "right" }}>Arama</th>
                            <th style={{ textAlign: "right" }}>Token (girdi/çıktı)</th>
                            <th style={{ textAlign: "right" }}>Süre</th>
                            <th style={{ textAlign: "right" }}>Maliyet</th>
                          </tr>
                        </thead>
                        <tbody>
                          {uretimler.map((u, i) => (
                            <tr key={i}>
                              <td style={{ whiteSpace: "nowrap" }}>{tarih(u.zaman)}</td>
                              <td>
                                {u.sebep}
                                {u.isteyen ? <div className="cell-sub">@{u.isteyen}</div> : null}
                              </td>
                              <td>
                                {u.basarili ? (
                                  <span className="badge badge-published">Başarılı</span>
                                ) : (
                                  <span className="badge badge-flag">Başarısız</span>
                                )}
                                {u.hata && <div className="cell-sub">{u.hata}</div>}
                              </td>
                              <td>{u.model ?? "—"}</td>
                              <td style={{ textAlign: "right" }}>{u.arama ?? "—"}</td>
                              <td style={{ textAlign: "right" }}>
                                {u.girdiToken != null ? `${u.girdiToken} / ${u.ciktiToken ?? "?"}` : "—"}
                              </td>
                              <td style={{ textAlign: "right" }}>
                                {u.sureMs != null ? `${(u.sureMs / 1000).toFixed(1)} sn` : "—"}
                              </td>
                              <td style={{ textAlign: "right" }}>{dolar(u.maliyet, 4)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      {gizle && d && (
        <TeleskorOnayModal
          baslik={gizle.gizli ? "Bulguyu yeniden aç" : "Bulguyu gizle"}
          uyari={
            gizle.gizli
              ? `#${gizle.no} "${gizle.baslik}": bulgu uygulamada (son gelişmeler) ve sonraki üretimlerde yine kullanılır.`
              : `#${gizle.no} "${gizle.baslik}": bulgu uygulamadan ve sonraki üretimlerden (rehber, devre / maç sonu yorumu, "Bu maça sor") düşer. Yazılmış rehber metni değişmez; gerekirse rehberi yeniden üret.`
          }
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu={gizle.gizli ? "Örn. Teyit edildi" : "Örn. Kaynak güvenilmez"}
          azamiUzunluk={300}
          enAzUzunluk={3}
          tehlikeli={!gizle.gizli}
          onayMetni={gizle.gizli ? "Yeniden aç" : "Gizle"}
          onKapat={() => setGizle(null)}
          onOnayla={(g) => gizliDegistir(gizle, g)}
        />
      )}
      {hazirlat && d && (
        <DosyaHazirlatModal
          takimId={d.takimId}
          takimAdi={takimAdi}
          onKapat={() => setHazirlat(false)}
          onTamam={hazirlandi}
        />
      )}
    </>
  );
}
