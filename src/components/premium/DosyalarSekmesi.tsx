"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import {
  apiPremiumDosya,
  apiPremiumDosyaBulguGizle,
  apiPremiumDosyaBulguOnay,
  apiPremiumDosyaDogrula,
  apiPremiumDosyaUret,
  apiPremiumDosyalar,
} from "@/lib/api-client";
import type {
  PremiumDogrulamaDurumu,
  PremiumDosyaAyarlari,
  PremiumDosyaBulgusu,
  PremiumDosyaDetayi,
  PremiumDosyaDogrulamasi,
  PremiumDosyaKaynagi,
  PremiumDosyaListesi,
  PremiumDosyaSatiri,
  PremiumDosyaUretYaniti,
  PremiumIstihbaratDosyasi,
} from "@/lib/types";
import TeleskorOnayModal from "../TeleskorOnayModal";
import { useEscIleKapat } from "@/lib/esc-kapat";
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
 *
 * <p>V101 (3. katman): bulgular kendi verimizle (resmî kadro, sakat listesi,
 * haberden sonraki maçlar, teknik direktör) karşılaştırılır. Kural api-1'de
 * (`DosyaDogrulama`); panel hükmü, sebebi, etkin güveni ve uygulamada görünüp
 * görünmediğini SUNUCUNUN alanlarından yazar, kendisi hesaplamaz. "Teyit et"
 * (ekip teyidi) gerekçe ister; "Yeniden doğrula" istemez. Alanlar eski
 * sunucuda yoksa ilgili parça hiç çizilmez.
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
  YUKSEK: { sinif: "badge badge-published", ad: "yüksek" },
  ORTA: { sinif: "badge badge-draft", ad: "orta" },
  DUSUK: { sinif: "badge badge-flag", ad: "düşük" },
};

/** V101 doğrulama hükmü: rozet (renk + yazı) ve sayımdaki kısa adı. */
const DOGRULAMA: Record<string, { sinif: string; ad: string; kisa: string; ipucu: string }> = {
  DOGRULANDI: {
    sinif: "badge badge-published",
    ad: "Verimizle doğrulandı",
    kisa: "doğrulandı",
    ipucu: "Kendi verimiz haberle aynı şeyi söylüyor; güven bir basamak yükselir (söylenti hariç).",
  },
  CELISKI: {
    sinif: "badge badge-flag",
    ad: "Verimizle çelişiyor",
    kisa: "çelişki",
    ipucu: "Kendi verimiz tersini söylüyor; bulgu uygulamadan ve modelden düşer (ekip teyit etmedikçe).",
  },
  TEYITSIZ: {
    sinif: "badge badge-draft",
    ad: "Teyit edilemedi",
    kisa: "teyit edilemedi",
    ipucu: "Sınanabilir bir iddia ama verimizde iz yok; güven değişmez.",
  },
  KAPSAM_DISI: {
    sinif: "badge badge-notr",
    ad: "Verimizle sınanamaz",
    kisa: "sınanamaz",
    ipucu: "Yönetim, taraftar, hava, motivasyon ve teknik direktör söylentisi verimizle sınanmaz.",
  },
};

const DOGRULAMA_SIRASI: PremiumDogrulamaDurumu[] = ["DOGRULANDI", "CELISKI", "TEYITSIZ", "KAPSAM_DISI"];

/** Sınanan iddia (api-1 `DosyaDogrulama.IDDIALAR`); tanınmayan kod olduğu gibi. */
const IDDIA: Record<string, string> = {
  OYNAMAYACAK: "oynamayacak",
  SUPHELI: "şüpheli",
  DONUYOR: "dönüyor",
  ILK_11: "ilk 11'de",
  YEDEK: "yedekte",
  TD_AYRILDI: "teknik direktör ayrıldı",
  TD_YENI: "yeni teknik direktör",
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

function guvenAdi(kod: string): string {
  return GUVEN[kod]?.ad ?? kod.toLocaleLowerCase("tr");
}

/**
 * Güven rozeti. `guvenEtkin` (uygulamanın ve modelin gördüğü) kuralın
 * `guven`'inden farklıysa ikisi birden: "Güven: orta → yüksek".
 */
function GuvenRozeti({ b }: { b: PremiumDosyaBulgusu }) {
  const kural = b.guven ? String(b.guven) : null;
  const etkin = b.guvenEtkin ? String(b.guvenEtkin) : null;
  const gosterilen = etkin ?? kural;
  if (!gosterilen) return null;
  const farkli = !!kural && !!etkin && kural !== etkin;
  return (
    <span
      className={GUVEN[gosterilen]?.sinif ?? "badge"}
      data-guven={gosterilen}
      title={
        farkli
          ? `Kuralın güveni ${guvenAdi(kural)}; doğrulama ya da ekip teyidinden sonra uygulamanın ve modelin gördüğü güven ${guvenAdi(etkin)}.`
          : undefined
      }
    >
      Güven: {farkli ? `${guvenAdi(kural)} → ${guvenAdi(etkin)}` : guvenAdi(gosterilen)}
    </span>
  );
}

function DogrulamaRozeti({ durum }: { durum: string }) {
  const r = DOGRULAMA[durum];
  return (
    <span className={r?.sinif ?? "badge"} data-dogrulama={durum} title={r?.ipucu}>
      {r?.ad ?? durum}
    </span>
  );
}

/**
 * Uygulamada görünmemesinin sebebi — yalnız açıklama; görünüp görünmediğine
 * SUNUCUNUN `uygulamada` alanı karar verir (api-1 `Istihbarat.gosterilir`).
 */
function gorunmemeSebebi(b: PremiumDosyaBulgusu): string | null {
  if (b.gizli) return "gizli";
  if (b.onay) return null;
  if (b.soylenti) return "söylenti";
  if (b.dogrulama?.durum === "CELISKI") return "verimizle çelişiyor";
  if (b.guvenEtkin === "DUSUK") return "güven düşük";
  return null;
}

function UygulamaEtiketi({ b }: { b: PremiumDosyaBulgusu }) {
  if (b.uygulamada == null) return null;
  const sebep = b.uygulamada ? null : gorunmemeSebebi(b);
  return (
    <span
      className={`premium-uygulama${b.uygulamada ? " gorunur" : ""}`}
      data-uygulamada={b.uygulamada ? "evet" : "hayir"}
    >
      {b.uygulamada ? <Eye size={14} aria-hidden /> : <EyeOff size={14} aria-hidden />}
      <span>
        {b.uygulamada ? "Uygulamada görünüyor" : "Uygulamada görünmüyor"}
        {sebep && <span className="muted"> ({sebep})</span>}
      </span>
    </span>
  );
}

/** Bir hükmün kısa adı ("çelişki") — oyuncu satırında ve sayımda. */
function dogrulamaKisa(durum: string): string {
  return DOGRULAMA[durum]?.kisa ?? durum;
}

/**
 * Dosyanın son doğrulaması: zaman · maç · resmî kadroyla / kadrosuz + hüküm
 * sayıları (renkli rozet + yazı). Sayılar son doğrulamanın anındaki hâli.
 */
export function DogrulamaOzeti({ o }: { o: PremiumDosyaDogrulamasi }) {
  const s = o.sayilar ?? {};
  const sayilar = DOGRULAMA_SIRASI.filter((k) => (s[k] ?? 0) > 0);
  return (
    <div className="premium-dogrulama-ozeti" data-dogrulama-ozeti>
      <span>
        Son doğrulama: {tarih(o.zaman)}
        {o.macId != null ? ` · maç #${o.macId}` : " · maçsız"}
        {` · ${o.kadro ? "resmî kadroyla" : "kadrosuz"}`}
      </span>
      {sayilar.length === 0 ? (
        <span className="muted">bulgu yok</span>
      ) : (
        sayilar.map((k) => (
          <span key={k} className={DOGRULAMA[k].sinif} title={DOGRULAMA[k].ipucu}>
            {sayi(s[k] ?? 0)} {DOGRULAMA[k].kisa}
          </span>
        ))
      )}
    </div>
  );
}

/** Liste satırının doğrulama hücresi; hiç doğrulanmamışsa "—" (ekip teyidi yine görünür). */
function DogrulamaHucresi({ r }: { r: PremiumDosyaSatiri }) {
  const onay = r.onaySayisi ?? 0;
  const celiski = r.celiskiSayisi ?? 0;
  const teyit =
    onay > 0 ? (
      <span className="badge badge-info" style={{ whiteSpace: "nowrap" }} title="Ekibin teyit ettiği bulgu">
        {sayi(onay)} teyit
      </span>
    ) : null;
  if (!r.dogrulandi) {
    return (
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
        <span className="muted">—</span>
        {teyit}
      </div>
    );
  }
  return (
    <>
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ whiteSpace: "nowrap" }}>{sayi(r.dogrulananSayisi ?? 0)} doğrulandı</span>
        {celiski > 0 && (
          <span
            className="badge badge-flag"
            style={{ whiteSpace: "nowrap" }}
            title="Verimizle çelişen ve ekibin teyit etmediği bulgu: uygulamada ve modelde yok"
          >
            {sayi(celiski)} çelişki
          </span>
        )}
        {teyit}
        {r.kadroIleDogrulandi && (
          <span className="badge badge-notr" style={{ whiteSpace: "nowrap" }} title="Son doğrulama açıklanan resmî kadroyla">
            kadroyla
          </span>
        )}
      </div>
      <div className="cell-sub" style={{ whiteSpace: "nowrap" }}>
        {tarih(r.dogrulandi)}
      </div>
    </>
  );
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
      celiski: t.celiski + (r.celiskiSayisi ?? 0),
    }),
    { bulgu: 0, soylenti: 0, gizli: 0, elenen: 0, celiski: 0 },
  );
  // V101 alanları yalnız yeni sunucuda: eski sunucuda doğrulama sütunu hiç çizilmez.
  const dogrulamaSutunu = satirlar.some((r) => r.dogrulandi !== undefined);

  // minmax(0, 1fr): geniş tablo ızgarayı (ve sayfayı) genişletmesin, kendi kutusunda kaysın.
  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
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
              ipucu={`${sayi(toplam.soylenti)} söylenti · ${sayi(toplam.gizli)} gizli${
                dogrulamaSutunu ? ` · ${sayi(toplam.celiski)} verimizle çelişen` : ""
              }`}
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
                  {dogrulamaSutunu && <th title="Kendi verimizle doğrulama (son doğrulamanın sayıları)">Doğrulama</th>}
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
                    {dogrulamaSutunu && (
                      <td data-hucre="dogrulama">
                        <DogrulamaHucresi r={r} />
                      </td>
                    )}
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
        <DosyaDetayi
          id={acik}
          uygulamaAyari={a?.uygulamada}
          onKapat={() => setAcik(null)}
          onDegisti={() => setSurum((x) => x + 1)}
        />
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

/**
 * Bulgunun doğrulama kutusu: iddia, kadro, zaman, sebep, eşleşen oyuncular ve
 * eşleşmeyen ad uyarısı. "Verimizle sınanamaz" sebepsizse kutu çizilmez
 * (rozeti yeter).
 */
function DogrulamaKutusu({ b }: { b: PremiumDosyaBulgusu }) {
  const d = b.dogrulama;
  if (!d) return null;
  const oyuncular = d.oyuncular ?? [];
  const eslesmeyen = d.eslesmeyen?.length ? d.eslesmeyen : d.eslesmedi ? (b.oyuncular ?? []) : [];
  if (d.durum === "KAPSAM_DISI" && !d.sebep && oyuncular.length === 0 && eslesmeyen.length === 0) return null;
  const iddia = d.iddia ? (IDDIA[d.iddia] ?? d.iddia) : null;
  // Tek oyuncuda genel sebep oyuncununkiyle aynı; birden çok oyuncuda her biri kendi satırında.
  const sebepSatiri = !d.eslesmedi && d.sebep && oyuncular.length <= 1 ? d.sebep : null;
  return (
    <div className={`premium-bulgu-dogrulama durum-${d.durum}`} data-dogrulama-kutusu={d.durum}>
      <div className="muted">
        {iddia ? `Sınanan iddia: ${iddia}` : "Sınanan iddia yok"}
        {d.kadro != null && ` · ${d.kadro ? "resmî kadroyla" : "kadrosuz"}`}
        {d.zaman && ` · ${tarih(d.zaman)}`}
      </div>
      {sebepSatiri && (
        <div>
          <span className="muted">Verimiz: </span>
          {sebepSatiri}
        </div>
      )}
      {oyuncular.length === 1 && (
        <div>
          <span className="muted">Eşleşen oyuncu: </span>
          {oyuncular[0].ad ?? "—"} <span className="muted">#{oyuncular[0].oyuncuId}</span>
        </div>
      )}
      {oyuncular.length > 1 && (
        <div>
          <span className="muted">Eşleşen oyuncular:</span>
          <ul>
            {oyuncular.map((o) => (
              <li key={o.oyuncuId}>
                {o.ad ?? "—"} <span className="muted">#{o.oyuncuId}</span> · <b>{dogrulamaKisa(o.durum)}</b>
                {o.sebep ? <span className="muted"> · {o.sebep}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      )}
      {eslesmeyen.length > 0 && (
        <div className="premium-bulgu-uyari" role="note">
          Oyuncu takımın listelerinde bulunamadı: {eslesmeyen.join(", ")}
          {d.eslesmedi ? " (kadro, sakat listesi ve son maçlar; güven en çok orta)" : ""}
        </div>
      )}
    </div>
  );
}

/**
 * Bir bulgu kartı. `onGizle` / `onOnay` verilmezse salt okunur (rehber
 * ayrıntısındaki "Takım dosyaları" bölümü).
 */
export function BulguKarti({
  b,
  onGizle,
  onOnay,
}: {
  b: PremiumDosyaBulgusu;
  onGizle?: () => void;
  onOnay?: () => void;
}) {
  const kategori = b.kategori ? (KATEGORI[b.kategori] ?? b.kategori) : "Diğer";
  const etki = b.etki ? ETKI[b.etki] : undefined;
  const buyukluk = typeof b.buyukluk === "number" && b.buyukluk >= 1 && b.buyukluk <= 3 ? b.buyukluk : null;
  const kaynaklar = b.kaynaklar ?? [];
  // Teyit ucu V101'de geldi; eski sunucunun bulgusunda bu alanlar yok (düğme de yok).
  const v101 = b.guvenEtkin !== undefined || b.uygulamada !== undefined;
  const onay = b.onay ?? null;
  return (
    <div
      className={`premium-bulgu${b.gizli ? " gizli" : ""}`}
      data-bulgu={b.no}
      data-onay={onay ? "evet" : "hayir"}
    >
      <div className="premium-bulgu-ust">
        <span className="muted">#{b.no}</span>
        <span className="badge premium-kategori">{kategori}</span>
        <GuvenRozeti b={b} />
        {b.dogrulama?.durum && <DogrulamaRozeti durum={b.dogrulama.durum} />}
        {onay && <span className="badge badge-info">Ekip teyidi</span>}
        {b.soylenti && <span className="badge badge-scheduled">Söylenti</span>}
        {b.kriz && <span className="badge badge-flag">Kriz iddiası</span>}
        {b.gizli && <span className="badge badge-draft">Gizli</span>}
        {b.tarih && <span className="muted">{gunYaz(b.tarih)}</span>}
        {(onOnay || onGizle) && (
          <span className="premium-bulgu-dugmeler">
            {onOnay && v101 && (
              <button className="btn btn-ghost btn-sm" onClick={onOnay}>
                {onay ? "Teyidi kaldır" : "Teyit et"}
              </button>
            )}
            {onGizle && (
              <button className="btn btn-ghost btn-sm" onClick={onGizle}>
                {b.gizli ? "Yeniden aç" : "Gizle"}
              </button>
            )}
          </span>
        )}
      </div>
      <div className="premium-bulgu-baslik">{b.baslik}</div>
      {b.ayrinti && <div className="premium-soru-metin">{b.ayrinti}</div>}
      <div style={{ fontSize: 12.5 }}>
        <span className="muted">Takıma etkisi: </span>
        <b style={{ color: etki?.renk }}>{etki?.ad ?? b.etki ?? "—"}</b>
        {buyukluk && <span className="muted"> · büyüklük: {BUYUKLUK[buyukluk]} ({buyukluk}/3)</span>}
        {b.oyuncular && b.oyuncular.length > 0 && <span className="muted"> · oyuncular: {b.oyuncular.join(", ")}</span>}
      </div>
      <UygulamaEtiketi b={b} />
      <DogrulamaKutusu b={b} />
      {onay && (
        <div className="premium-bulgu-onay" data-onay-satiri>
          <b>Ekip teyidi</b> · {onay.ad || (onay.kim != null ? `Yönetici #${onay.kim}` : "yönetici")}
          {onay.zaman ? ` · ${tarih(onay.zaman)}` : ""}
          {onay.gerekce ? <span className="muted"> · {onay.gerekce}</span> : null}
        </div>
      )}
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

/** Maç kimliği alanı: boş (son doğrulamanın maçı) ya da 1-12 haneli sayı. */
function macKimligi(metin: string): number | null | undefined {
  const t = metin.trim();
  if (!t) return null;
  return /^\d{1,12}$/.test(t) && Number(t) > 0 ? Number(t) : undefined;
}

function sayimMetni(o: PremiumDosyaDogrulamasi | null | undefined): string {
  const s = o?.sayilar ?? {};
  const l = DOGRULAMA_SIRASI.filter((k) => (s[k] ?? 0) > 0).map((k) => `${s[k]} ${DOGRULAMA[k].kisa}`);
  return l.length ? l.join(", ") : "bulgu yok";
}

/**
 * Bir dosyanın ayrıntısı (modal). `ust`: başka bir ayrıntının (rehber) üstünde
 * açılıyor; `uygulamaAyari`: "Son gelişmeler uygulamada" ayarının değeri (liste
 * okumasından; bilinmiyorsa verilmez).
 */
export function DosyaDetayi({
  id,
  onKapat,
  onDegisti,
  uygulamaAyari,
  ust = false,
}: {
  id: number;
  onKapat: () => void;
  onDegisti: () => void;
  uygulamaAyari?: boolean;
  ust?: boolean;
}) {
  const [surum, setSurum] = useState(0);
  const pencere = useEscIleKapat(onKapat);
  const [d, setD] = useState<PremiumDosyaDetayi | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<{ tur: "basari" | "uyari"; metin: string } | null>(null);
  const [gizle, setGizle] = useState<PremiumDosyaBulgusu | null>(null);
  const [onayla, setOnayla] = useState<PremiumDosyaBulgusu | null>(null);
  const [hazirlat, setHazirlat] = useState(false);
  const [dogrulaMac, setDogrulaMac] = useState("");
  const [dogruluyor, setDogruluyor] = useState(false);
  const [dogrulaHata, setDogrulaHata] = useState<string | null>(null);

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
    setBilgi({
      tur: "basari",
      metin: gizli
        ? `Bulgu #${b.no} gizlendi: uygulamadan ve sonraki üretimlerden düşer. Yazılmış rehber metni değişmez; gerekirse rehberi Rehberler sekmesinden yeniden üret.`
        : `Bulgu #${b.no} yeniden açıldı: uygulamada ve sonraki üretimlerde yine kullanılır.`,
    });
    onDegisti();
  }

  async function onayDegistir(b: PremiumDosyaBulgusu, gerekce: string) {
    const onay = !b.onay;
    const y = await apiPremiumDosyaBulguOnay(id, b.no, onay, gerekce);
    setD((once) => ({ ...y, uretimler: y.uretimler ?? once?.uretimler }));
    setOnayla(null);
    const yeni = y.bulgular.find((x) => x.no === b.no);
    const gorunur =
      yeni?.uygulamada == null
        ? ""
        : yeni.uygulamada
          ? " Uygulamada görünüyor."
          : ` Uygulamada görünmüyor${gorunmemeSebebi(yeni) ? ` (${gorunmemeSebebi(yeni)})` : ""}.`;
    setBilgi({
      tur: "basari",
      metin: onay
        ? `Bulgu #${b.no} ekip olarak teyit edildi: güven yüksek, sonraki üretimler teyitli olarak kullanır.${gorunur} Yazılmış rehber metni değişmez.`
        : `Bulgu #${b.no} teyidi kaldırıldı: bulgu otomatik kurallara döndü.${gorunur}`,
    });
    onDegisti();
  }

  async function dogrula() {
    if (!d) return;
    const mac = macKimligi(dogrulaMac);
    if (mac === undefined) {
      setDogrulaHata("Maç kimliği yalnız rakam olmalı (boş bırakılırsa son doğrulamanın maçı kullanılır).");
      return;
    }
    setDogruluyor(true);
    setDogrulaHata(null);
    setBilgi(null);
    const onceki = d.dogrulama?.zaman ?? null;
    try {
      const y = await apiPremiumDosyaDogrula(id, mac);
      setD((once) => ({ ...y, uretimler: y.uretimler ?? once?.uretimler }));
      const o = y.dogrulama ?? null;
      if (!o?.zaman || o.zaman === onceki) {
        // Sunucu doğrulama düşerse (motor okunamadı, dosya bu arada yenilendi,
        // bulgu yok) dosyanın eski hâlini döndürür: başarı denmez.
        setBilgi({
          tur: "uyari",
          metin:
            "Doğrulama yazılmadı: motor okunamadı, dosyada bulgu yok ya da dosya bu arada yeniden hazırlandı. Son doğrulama olduğu gibi duruyor; biraz sonra yeniden dene.",
        });
      } else {
        setBilgi({
          tur: "basari",
          metin: `Dosya kendi verimizle yeniden doğrulandı${o.macId != null ? ` (maç #${o.macId}` : " (maçsız"}, ${
            o.kadro ? "resmî kadroyla" : "kadrosuz"
          }): ${sayimMetni(o)}.`,
        });
        setDogrulaMac("");
      }
      onDegisti();
    } catch (e) {
      setDogrulaHata(hataMetni(e));
    } finally {
      setDogruluyor(false);
    }
  }

  function hazirlandi(y: PremiumDosyaUretYaniti) {
    setHazirlat(false);
    setBilgi({ tur: "basari", metin: hazirlatMesaji(y) });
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
  const macGirdisi = macKimligi(dogrulaMac);
  const sonMac = d?.dogrulama?.macId ?? null;
  const teyitliCeliski = bulgular.filter((b) => b.onay && b.dogrulama?.durum === "CELISKI").length;

  // Onay pencereleri ayrıntının DIŞINDA: arka plana tıklayınca yalnız onay
  // penceresi kapansın (tıklama ayrıntının arka planına kabarıp onu da kapatmasın).
  return (
    <>
      <div
        ref={pencere}
        className="modal-overlay"
        style={ust ? { zIndex: 105 } : undefined}
        onClick={onKapat}
        data-dosya-detayi={id}
      >
        <div className="modal" style={{ maxWidth: 920 }} onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div className="card-title" style={{ margin: 0 }}>
              {d ? `${takimAdi} · ${gunYaz(d.gun)} takım dosyası` : `Takım dosyası #${id}`}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={onKapat}>
              Kapat
            </button>
          </div>
          <div className="card-pad" style={{ display: "grid", gap: 14, gridTemplateColumns: "minmax(0, 1fr)" }}>
            {hata && <div className="alert alert-error">{hata}</div>}
            {bilgi && (
              <div className={`alert ${bilgi.tur === "uyari" ? "alert-warning" : "alert-success"}`} data-bilgi>
                {bilgi.metin}
              </div>
            )}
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

                {d.dogrulama !== undefined && (
                  <div className="premium-dosya-dogrulama" data-dosya-dogrulama>
                    <div style={{ fontWeight: 600 }}>Kendi verimizle doğrulama</div>
                    {d.dogrulama ? (
                      <DogrulamaOzeti o={d.dogrulama} />
                    ) : (
                      <div className="muted" style={{ fontSize: 13 }}>
                        Bu dosya henüz kendi verimizle doğrulanmadı.
                      </div>
                    )}
                    {teyitliCeliski > 0 && (
                      <div className="muted" style={{ fontSize: 12.5 }}>
                        Çelişen bulgulardan {teyitliCeliski} tanesini ekip teyit etti; onlar uygulamada görünür.
                      </div>
                    )}
                    <div className="premium-dogrula-form">
                      <div className="field" style={{ margin: 0 }}>
                        <label className="label" htmlFor={`dogrula-mac-${id}`}>
                          Maç kimliği (isteğe bağlı)
                        </label>
                        <input
                          id={`dogrula-mac-${id}`}
                          className="input"
                          inputMode="numeric"
                          maxLength={12}
                          placeholder={sonMac != null ? `Boşsa son maç: #${sonMac}` : "Boşsa maçsız (kadrosuz)"}
                          value={dogrulaMac}
                          onChange={(e) => {
                            setDogrulaMac(e.target.value);
                            setDogrulaHata(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !dogruluyor && d.durum === "HAZIR") void dogrula();
                          }}
                        />
                      </div>
                      <button
                        className="btn btn-ghost"
                        disabled={dogruluyor || d.durum !== "HAZIR" || macGirdisi === undefined}
                        title={d.durum !== "HAZIR" ? "Yalnız hazır dosya doğrulanır" : undefined}
                        onClick={() => void dogrula()}
                      >
                        {dogruluyor ? "Doğrulanıyor…" : d.dogrulama ? "Yeniden doğrula" : "Doğrula"}
                      </button>
                    </div>
                    {dogrulaHata && <div className="alert alert-error" style={{ margin: 0 }}>{dogrulaHata}</div>}
                    <div className="muted" style={{ fontSize: 12 }}>
                      Bulgular resmî kadroyla (maçın kadrosu açıklandıysa), motorun sakat / cezalı listesiyle, haberden sonraki
                      maçlarla ve teknik direktör kaydıyla karşılaştırılır. Çelişen bulgu uygulamadan ve modelden düşer;
                      doğrulanan bulgunun güveni bir basamak yükselir. Gerekçe istemez; yazılmış rehber metni değişmez.
                    </div>
                  </div>
                )}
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
                    sonraki üretimlerden düşer; yazılmış rehber metni değişmez. Ekip teyidi bulguyu &quot;TELE SKOR ekibi
                    teyit etti&quot; yapar: güven yüksek, söylenti ya da verimizle çelişki olsa da uygulamada görünür (gizli
                    değilse).
                  </div>
                  {uygulamaAyari === false && (
                    <div className="alert alert-info" style={{ marginBottom: 8 }}>
                      &quot;Son gelişmeler uygulamada&quot; ayarı kapalı: şu an hiçbir bulgu uygulamada görünmez. Aşağıdaki
                      &quot;Uygulamada görünüyor&quot; etiketleri ayar açılınca geçerli.
                    </div>
                  )}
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
                          onOnay={() => {
                            setBilgi(null);
                            setOnayla(b);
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
      {onayla && d && (
        <TeleskorOnayModal
          baslik={onayla.onay ? "Ekip teyidini kaldır" : "Bulguyu teyit et"}
          uyari={
            onayla.onay
              ? `#${onayla.no} "${onayla.baslik}": teyit kalkar, bulgu otomatik kurallara döner: güveni yeniden kuraldan ve doğrulamadan hesaplanır. Verimizle çelişiyorsa uygulamadan ve modelden, söylentiyse ya da güveni düşükse uygulamadan düşer.`
              : `#${onayla.no} "${onayla.baslik}": bulgu "TELE SKOR ekibi teyit etti" olarak işaretlenir. Güveni yüksek olur; söylenti ya da verimizle çelişki olsa da uygulamada görünür ve sonraki üretimlerde (rehber, devre / maç sonu yorumu, "Bu maça sor") teyitli olarak kullanılır. Gizli bulgu yine görünmez. Yazılmış rehber metni değişmez.${
                  onayla.dogrulama?.durum === "CELISKI"
                    ? ` DİKKAT: bu bulgu verimizle çelişiyor${onayla.dogrulama.sebep ? ` (${onayla.dogrulama.sebep})` : ""}; yalnız ekip haberi kesin olarak teyit ettiyse onayla.`
                    : ""
                }`
          }
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu={onayla.onay ? "Örn. Teyit yanlış çıktı" : "Örn. Kulübün resmî açıklamasıyla teyit edildi"}
          azamiUzunluk={300}
          enAzUzunluk={3}
          tehlikeli={!onayla.onay && onayla.dogrulama?.durum === "CELISKI"}
          onayMetni={onayla.onay ? "Teyidi kaldır" : "Teyit et"}
          onKapat={() => setOnayla(null)}
          onOnayla={(g) => onayDegistir(onayla, g)}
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

// ------------------------------------------------- rehber ayrıntısında

/**
 * Rehber ayrıntısının "Takım dosyaları (bu rehberde kullanılan)" bölümü
 * (V101, `GET /rehberler/{macId}` → `istihbarat`). Bulgular salt okunur, aynı
 * kartla (kaynaklar dâhil); teyit, gizleme ve yeniden doğrulama "Dosyayı aç"
 * ile açılan dosya ayrıntısında. `istihbarat` yoksa hiçbir şey çizilmez.
 */
export function IstihbaratBolumu({
  ist,
  onDegisti,
}: {
  ist?: { ev?: PremiumIstihbaratDosyasi | null; dep?: PremiumIstihbaratDosyasi | null } | null;
  onDegisti: () => void;
}) {
  const [acik, setAcik] = useState<number | null>(null);
  const taraflar: { ad: string; f: PremiumIstihbaratDosyasi }[] = [];
  if (ist?.ev) taraflar.push({ ad: "Ev sahibi", f: ist.ev });
  if (ist?.dep) taraflar.push({ ad: "Deplasman", f: ist.dep });
  if (taraflar.length === 0) return null;
  return (
    <div data-istihbarat>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>Takım dosyaları (bu rehberde kullanılan)</div>
      <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
        Rehber üretilirken bu dosyaların gizlenmemiş ve verimizle çelişmeyen bulguları modele gitti (kaynak adı ve adresi
        gitmez). Etiketler şimdiki hâli gösterir; yazılmış rehber metni değişmez. Teyit, gizleme ve yeniden doğrulama
        dosyanın ayrıntısında.
      </div>
      <div style={{ display: "grid", gap: 12 }}>
        {taraflar.map(({ ad, f }) => {
          const bulgular = f.bulgular ?? [];
          return (
            <div key={`${ad}-${f.id}`} className="premium-istihbarat-dosya" data-istihbarat-dosya={f.id}>
              <div className="spread" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>
                    {ad} · {f.takimAdi ?? `Takım #${f.takimId}`}
                  </div>
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    {gunYaz(f.gun)} dosyası · hazırlandı {tarih(f.uretildi)} · {bulgular.length} bulgu
                  </div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setAcik(f.id)}>
                  Dosyayı aç
                </button>
              </div>
              {f.dogrulama ? (
                <DogrulamaOzeti o={f.dogrulama} />
              ) : f.dogrulama === null ? (
                <div className="muted" style={{ fontSize: 12.5 }}>
                  Henüz kendi verimizle doğrulanmadı.
                </div>
              ) : null}
              {f.ozet && <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{f.ozet}</div>}
              {bulgular.length === 0 ? (
                <div className="muted">Bu dosyada bulgu yok.</div>
              ) : (
                <div>
                  {bulgular.map((b) => (
                    <BulguKarti key={b.no} b={b} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {acik != null && <DosyaDetayi id={acik} ust onKapat={() => setAcik(null)} onDegisti={onDegisti} />}
    </div>
  );
}
