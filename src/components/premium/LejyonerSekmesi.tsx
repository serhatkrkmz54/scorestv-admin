"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ApiError,
  apiKadroOyuncuAra,
  apiPremiumLejyoner,
  apiPremiumLejyonerGizle,
  apiPremiumLejyonerListe,
  apiPremiumLejyonerListedenSil,
  apiPremiumLejyonerListeyeYaz,
  apiPremiumLejyonerler,
  apiPremiumLejyonerOnizleme,
  apiPremiumLejyonerUret,
  apiPremiumLejyonerYeniden,
  apiTeleskorHaberVarlikAra,
} from "@/lib/api-client";
import type {
  PremiumLejyonerBolumleri,
  PremiumLejyonerDetayi,
  PremiumLejyonerHaftasi,
  PremiumLejyonerIslem,
  PremiumLejyonerKart,
  PremiumLejyonerListeSatiri,
  PremiumLejyonerListesi,
  PremiumLejyonerMaci,
  PremiumLejyonerMilliMac,
  PremiumLejyonerOnizleme,
  PremiumLejyonerOyuncu,
  PremiumLejyonerSatiri,
  PremiumLejyonerSayilari,
} from "@/lib/types";
import { useEscIleKapat } from "@/lib/esc-kapat";
import TeleskorOnayModal from "../TeleskorOnayModal";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { Kutu, dolar, gunYaz, hataMetni, kutuSinifi, okumaHatasi, sayi, tarih } from "./ortak";

/**
 * LEJYONER BÜLTENİ (api-1 V121, `GET /admin/premium/lejyoner`; sözleşme `PREMIUM-GENISLEME-SOZLESME.md` 13).
 *
 * <p>Her Pazartesi yurt dışında oynayan millî oyuncularımızın (lejyonerlerin) geçen haftası: HAFTA başına TEK bülten,
 * herkes aynısını okur. Liste motordan kodla (millî takımın ülkesinin vatandaşı, kulübü yurt dışında), panelin elle
 * listesiyle düzeltilir (EKLE kuralları atlar, CIKAR her şeyi ezer). Sayılar, seçim ve sıralama KODLA; başlık, giriş ve
 * bölüm başına tek cümle yapay zekâyla (web araması yok); bahis dili, veride olmayan sayı ve skor sunucuda atılır.
 * Millî maç yaklaşırken sürüm RADAR ("Millî takım radarı" bölümü).
 *
 * <p>Tepede özelliğin panel ayarları, durum satırı ve listeden sayılan kutular; hafta ile elle üretim; haftalar
 * (en yeni önce, en çok 52); "Ayrıntı" penceresi (hafta, durum, sürüm, başlık — kodun başlığıysa rozet —, giriş, ana
 * sayılar, bölümler ve modelin cümleleri, bütün lejyonerler kısaca, üretim defteri); gerekçeli "Gizle" / "Göster",
 * "Yeniden üret". Altında ELLE LİSTE (oyuncu ara — Oyuncu Profili sayfasının kadro araması, olmazsa katalog araması —,
 * EKLE / CIKAR yaz, sil) ve ÖNİZLEME (motorun bugünkü listesi, son 7 gün, elle listeyle: kim girdi, kim çıktı).
 *
 * <p>Kural api-1'de: hafta bir Pazartesi değilse 400; hafta bitmediyse, özellik panelde kapalıysa, Claude anahtarı
 * yoksa ya da şu an hazırlanıyorsa 409 — mesaj pencerede olduğu gibi. Her işlem denetime geçer
 * (`PREMIUM_LEJYONER_YONETILDI`; konu `premium-lejyoner:{id}` ya da `premium-lejyoner-liste:{oyuncuId}`); oyuncu adı
 * ve not kayda girmez, yalnız gerekçe.
 */

const AYARLAR = [
  "premium_lejyoner_acik",
  "premium_lejyoner_milli_takim",
  "premium_lejyoner_limit",
  "premium_lejyoner_radar_gun",
  "premium_bildirim_lejyoner",
  "premium_canli_model",
];

type Rozet = { sinif: string; ad: string; aciklama?: string };

const DURUM: Record<string, Rozet> = {
  BEKLIYOR: { sinif: "badge badge-scheduled", ad: "Bekliyor" },
  ISLENIYOR: { sinif: "badge badge-scheduled", ad: "Hazırlanıyor" },
  HAZIR: { sinif: "badge badge-published", ad: "Hazır" },
  HATA: { sinif: "badge badge-flag", ad: "Hata" },
  VERISIZ: {
    sinif: "badge badge-draft",
    ad: "Verisiz",
    aciklama: "listede oyuncu yok ya da kimse sahaya çıkmadı (radar sürümü değil); model çağrılmadı",
  },
};

const SURUM: Record<string, Rozet> = {
  HAFTA: { sinif: "badge badge-notr", ad: "Hafta", aciklama: "olağan Pazartesi bülteni" },
  RADAR: {
    sinif: "badge badge-info",
    ad: "Millî takım radarı",
    aciklama: "millî takımın yakında maçı var: yaklaşan maçlar ve millî kadrodaki lejyonerlerin haftası eklendi",
  },
};

const SEBEP: Record<string, Rozet> = {
  OTOMATIK: { sinif: "badge", ad: "Otomatik", aciklama: "Pazartesi 05:00-12:00 arasında kendiliğinden açıldı" },
  ELLE: { sinif: "badge", ad: "Elle", aciklama: "panelden elle istendi" },
};

/** Üretim defterinin sebebi (satırın sebebi; panelden yeniden üretim YENIDEN). */
const DEFTER_SEBEBI: Record<string, string> = { OTOMATIK: "Otomatik", ELLE: "Elle", YENIDEN: "Yeniden üretim" };

const ISLEM_ROZETI: Record<string, Rozet> = {
  EKLE: { sinif: "badge badge-published", ad: "Ekle", aciklama: "kurallara bakılmadan listeye girer" },
  CIKAR: { sinif: "badge badge-flag", ad: "Çıkar", aciklama: "her durumda listeden düşer" },
};

const OYNAMA_SEBEBI: Record<string, Rozet> = {
  SAKAT: { sinif: "badge badge-flag", ad: "Sakat" },
  CEZALI: { sinif: "badge badge-flag", ad: "Cezalı" },
  YEDEKTE: { sinif: "badge badge-info", ad: "Yedekte", aciklama: "kadroda ama oynamadı" },
  MAC_YOK: { sinif: "badge badge-draft", ad: "Maç yok", aciklama: "bu hafta maç verisi yok" },
};

const SONUC: Record<string, Rozet> = {
  G: { sinif: "badge badge-published", ad: "G" },
  B: { sinif: "badge badge-info", ad: "B" },
  M: { sinif: "badge badge-flag", ad: "M" },
};

/** Bölümlerin adı ve sözleşmenin sırası (modelin cümlesi aynı anahtarla). */
const BOLUM: Record<string, string> = {
  lejyoner: "Haftanın lejyoneri",
  golAsist: "Gol ve asist",
  puanlar: "En yüksek puanlar",
  oynamayanlar: "Sahaya çıkmayanlar",
  sakatlananlar: "Sakatlananlar",
  deger: "Piyasa değeri değişenler",
  milliRadar: "Millî takım radarı",
};

const BOLUM_SIRASI = ["lejyoner", "golAsist", "puanlar", "oynamayanlar", "sakatlananlar", "deger", "milliRadar"];

function rozet(harita: Record<string, Rozet>, kod: string | null | undefined): ReactNode {
  if (!kod) return null;
  const r = harita[kod] ?? { sinif: "badge", ad: kod };
  return (
    <span className={r.sinif} title={r.aciklama}>
      {r.ad}
    </span>
  );
}

function ondalik(n: number | null | undefined, basamak = 2): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  return Number(n).toLocaleString("tr-TR", { maximumFractionDigits: basamak });
}

/** "32 M €", "450 bin €". */
function para(n: number | null | undefined, birim?: string | null): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  const v = Number(n);
  const b = birim ? ` ${birim}` : "";
  if (Math.abs(v) >= 1_000_000) return `${ondalik(v / 1_000_000, 2)} M${b}`;
  if (Math.abs(v) >= 1_000) return `${ondalik(v / 1_000, 1)} bin${b}`;
  return `${ondalik(v, 0)}${b}`;
}

function isaretliPara(n: number | null | undefined, birim?: string | null): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  const v = Number(n);
  return (v > 0 ? "+" : v < 0 ? "−" : "") + para(Math.abs(v), birim);
}

/** Tarih alanı: "2026-10-14" ya da ISO an. */
function gun(t: string | null | undefined, saatli = false): string {
  if (!t) return "—";
  return tarih(/^\d{4}-\d{2}-\d{2}$/.test(t) ? `${t}T12:00:00Z` : t, saatli);
}

/** YYYY-AA-GG gününe gün ekler (saat dilimi kaydırmadan). */
function gunEkle(g: string, n: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(g);
  if (!m) return g;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n));
  return d.toISOString().slice(0, 10);
}

/** YYYY-AA-GG bir Pazartesi mi (geçersiz tarih false). */
function pazartesiMi(g: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(g);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === g && d.getUTCDay() === 1;
}

const GUN_ADI = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

function gunAdi(g: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(g);
  if (!m) return null;
  return GUN_ADI[new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay()];
}

/** "07.12 – 13.12.2026 haftası". */
function haftaAdi(pazartesi: string): string {
  return `${gunYaz(pazartesi, false)} – ${gunYaz(gunEkle(pazartesi, 6))} haftası`;
}

function kartAdi(k: PremiumLejyonerKart | null | undefined, onEk = "Takım"): string {
  return k?.ad ?? (k?.id != null ? `${onEk} #${k.id}` : "?");
}

function oyuncuAdi(o: Pick<PremiumLejyonerOyuncu, "ad" | "id">): string {
  return o.ad ?? `Oyuncu #${o.id}`;
}

/** "Borussia Test · Bundesliga · Almanya". */
function kulupSatiri(o: PremiumLejyonerOyuncu): string {
  return (
    [o.takim ? kartAdi(o.takim) : null, o.lig?.ad ?? null, o.ulke?.ad ?? null].filter(Boolean).join(" · ") || "kulüp ?"
  );
}

/** "3 maç · 2 oynadı · 1 ilk 11 · 90 dk · 2 gol · 1 asist · ort. 7,7 · 1 millî maç". */
function haftaOzeti(h: PremiumLejyonerHaftasi | null | undefined): string {
  if (!h) return "—";
  const p: string[] = [
    `${sayi(h.mac ?? 0)} maç`,
    `${sayi(h.oynadi ?? 0)} oynadı`,
    `${sayi(h.ilk11 ?? 0)} ilk 11`,
    `${sayi(h.dakika ?? 0)} dk`,
  ];
  if (h.gol) p.push(`${sayi(h.gol)} gol`);
  if (h.asist) p.push(`${sayi(h.asist)} asist`);
  if (h.sari) p.push(`${sayi(h.sari)} sarı`);
  if (h.kirmizi) p.push(`${sayi(h.kirmizi)} kırmızı`);
  if (h.ortPuan != null) p.push(`ort. ${ondalik(h.ortPuan, 1)}`);
  if (h.milliMac) p.push(`${sayi(h.milliMac)} millî maç`);
  return p.join(" · ");
}

/** Satırın kısa adı (onay penceresi, bilgi satırı): "07.12 – 13.12.2026 haftası bülteni". */
function bultenAdi(r: Pick<PremiumLejyonerSatiri, "hafta">): string {
  return `${haftaAdi(r.hafta)} bülteni`;
}

function sayilarMetni(s: PremiumLejyonerSayilari | null | undefined): string {
  if (!s) return "—";
  return `${sayi(s.oyuncu ?? 0)} oyuncu · ${sayi(s.oynayan ?? 0)} oynadı · ${sayi(s.gol ?? 0)} gol · ${sayi(
    s.asist ?? 0,
  )} asist`;
}

function KodRozeti({ metin, title }: { metin: string; title: string }) {
  return (
    <span className="badge badge-draft" title={title}>
      {metin}
    </span>
  );
}

function DurumRozetleri({ r }: { r: PremiumLejyonerSatiri }) {
  const d = DURUM[r.durum] ?? { sinif: "badge", ad: r.durum };
  return (
    <span style={{ display: "inline-flex", gap: 4, flexWrap: "wrap" }}>
      <span className={d.sinif} title={d.aciklama}>
        {d.ad}
        {r.durum === "HATA" && r.deneme > 0 ? ` (${r.deneme}. deneme)` : ""}
      </span>
      {r.yeniden && (
        <span className="badge badge-scheduled" title="Hazır içerik yenisi yazılana kadar uygulamada kalır">
          Yenileniyor
        </span>
      )}
      {r.gizli && <span className="badge badge-archived">Gizli</span>}
    </span>
  );
}

/** Oyuncunun adı + kimliği + rozetleri (millî kadro, elle eklendi). */
function OyuncuHucresi({ o, ek }: { o: PremiumLejyonerOyuncu; ek?: ReactNode }) {
  return (
    <>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <span className="cell-title">{oyuncuAdi(o)}</span>
        {o.milliKadro && (
          <span className="badge badge-info" title="millî takımın güncel kadrosunda">
            Millî kadro
          </span>
        )}
        {o.elle && (
          <span className="badge badge-published" title="panelin elle listesinden (Ekle) geldi">
            Elle eklendi
          </span>
        )}
        {ek}
      </div>
      <div className="cell-sub">
        #{o.id}
        {o.yas != null ? ` · ${sayi(o.yas)} yaş` : ""}
        {o.mevki ? ` · ${o.mevki}` : ""}
      </div>
    </>
  );
}

/**
 * Ayrıntı penceresinin bölümü: başlık (+ kodun kuralı), kodun içeriği ve modelin cümlesi (varsa) içeriğin ALTINDA.
 * `cumleBekleniyor` (metni yazılmış bülten) iken cümle yoksa "cümle yok" rozeti: model yazmadı ya da cümle kurallardan
 * geçmedi.
 */
function Bolum({
  anahtar,
  baslik,
  ek,
  cumle,
  cumleBekleniyor,
  children,
}: {
  anahtar: string;
  baslik: string;
  ek?: ReactNode;
  cumle?: string | null;
  cumleBekleniyor?: boolean;
  children: ReactNode;
}) {
  return (
    <div style={{ display: "grid", gap: 8, minWidth: 0 }} data-lj-bolum={anahtar}>
      <div style={{ fontWeight: 600, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <span>{baslik}</span>
        {ek && (
          <span
            className="muted"
            style={{
              fontWeight: 400,
              fontSize: 12,
              display: "inline-flex",
              gap: 4,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            · {ek}
          </span>
        )}
        {cumleBekleniyor && !cumle && (
          <KodRozeti
            metin="cümle yok"
            title={
              "Model bu bölüm için cümle yazmadı ya da cümle kurallardan geçmedi (bahis ya da tahmin dili, veride " +
              "olmayan sayı ya da skor, çıplak adres). Uygulamada bölüm cümlesiz görünür."
            }
          />
        )}
      </div>
      {children}
      {cumle && (
        <div
          className="premium-soru-metin"
          style={{ borderLeft: "3px solid var(--border-strong)", paddingLeft: 10 }}
          data-lj-cumle={anahtar}
        >
          {cumle}
        </div>
      )}
    </div>
  );
}

/** Oyuncu tablosu: ad, kulüp, istenen sütunlar. */
function OyuncuTablosu({
  oyuncular,
  sutunlar,
}: {
  oyuncular: PremiumLejyonerOyuncu[];
  sutunlar: { baslik: string; sag?: boolean; deger: (o: PremiumLejyonerOyuncu) => ReactNode }[];
}) {
  if (oyuncular.length === 0) return null;
  return (
    <div className="table-wrap">
      <table className="data-table premium-sik">
        <thead>
          <tr>
            <th>Oyuncu</th>
            <th>Kulüp</th>
            {sutunlar.map((s) => (
              <th key={s.baslik} style={s.sag ? { textAlign: "right" } : undefined}>
                {s.baslik}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {oyuncular.map((o, i) => (
            <tr key={`${o.id}-${i}`}>
              <td style={{ minWidth: 140 }}>
                <OyuncuHucresi o={o} />
              </td>
              <td style={{ minWidth: 140 }}>{kulupSatiri(o)}</td>
              {sutunlar.map((s) => (
                <td key={s.baslik} style={s.sag ? { textAlign: "right", whiteSpace: "nowrap" } : undefined}>
                  {s.deger(o)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MacTablosu({ maclar }: { maclar: PremiumLejyonerMaci[] }) {
  if (maclar.length === 0) return null;
  return (
    <div className="table-wrap">
      <table className="data-table premium-sik">
        <thead>
          <tr>
            <th>Tarih</th>
            <th>Maç</th>
            <th style={{ textAlign: "right" }}>Skor</th>
            <th>Sonuç</th>
            <th style={{ textAlign: "right" }}>Dakika</th>
            <th style={{ textAlign: "right" }}>G / A</th>
            <th style={{ textAlign: "right" }}>Puan</th>
          </tr>
        </thead>
        <tbody>
          {maclar.map((m, i) => (
            <tr key={m.macId ?? i}>
              <td style={{ whiteSpace: "nowrap" }}>
                {gun(m.tarih)}
                {m.lig?.ad && <div className="cell-sub">{m.lig.ad}</div>}
              </td>
              <td>
                <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  <span>
                    {kartAdi(m.takim)} – {kartAdi(m.rakip)}
                  </span>
                  {m.milli && <span className="badge badge-info">Millî maç</span>}
                </span>
                <div className="cell-sub">
                  {m.ev == null ? "" : m.ev ? "iç saha" : "deplasman"}
                  {m.macId != null ? ` · maç #${m.macId}` : ""}
                </div>
              </td>
              <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                {m.atti != null && m.yedi != null ? `${m.atti}-${m.yedi}` : "—"}
              </td>
              <td>{rozet(SONUC, m.sonuc) ?? "—"}</td>
              <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                {m.oynadi === false ? (
                  <span className="muted">oynamadı</span>
                ) : (
                  <>
                    {m.dakika != null ? `${sayi(m.dakika)}'` : "—"}
                    <div className="cell-sub">{m.ilk11 ? "ilk 11" : "sonradan"}</div>
                  </>
                )}
              </td>
              <td style={{ textAlign: "right" }}>
                {m.oynadi === false ? "—" : `${sayi(m.gol ?? 0)} / ${sayi(m.asist ?? 0)}`}
              </td>
              <td style={{ textAlign: "right" }}>{m.puan != null ? ondalik(m.puan, 1) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MilliMaclar({ maclar }: { maclar: PremiumLejyonerMilliMac[] }) {
  if (maclar.length === 0) return null;
  return (
    <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 2, fontSize: 13 }}>
      {maclar.map((m, i) => (
        <li key={m.macId ?? i}>
          {gun(m.tarih, true)} · {kartAdi(m.ev)} – {kartAdi(m.deplasman)}
          {m.lig?.ad ? <span className="muted"> · {m.lig.ad}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** Ana sayılar şeridi (oyuncu, oynayan, maç, gol, asist, dakika). */
function SayiSeridi({ s }: { s: PremiumLejyonerSayilari }) {
  const ogeler: [string, number | undefined, string][] = [
    ["Oyuncu", s.oyuncu, "listedeki lejyoner"],
    ["Oynayan", s.oynayan, "en az bir maçta sahaya çıkan"],
    ["Maç", s.mac, "sahaya çıkılan maç (oyuncu başına)"],
    ["Gol", s.gol, ""],
    ["Asist", s.asist, ""],
    ["Dakika", s.dakika, "bilinen dakikaların toplamı"],
  ];
  return (
    <div
      style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 96px), 1fr))" }}
      data-lj-sayilar
    >
      {ogeler.map(([ad, d, ipucu]) => (
        <div
          key={ad}
          title={ipucu || undefined}
          style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "8px 10px", minWidth: 0 }}
        >
          <div className="muted" style={{ fontSize: 12 }}>
            {ad}
          </div>
          <div style={{ fontWeight: 600, fontSize: 18 }}>{sayi(d ?? 0)}</div>
        </div>
      ))}
    </div>
  );
}

function Bolumler({
  b,
  cumleler,
  metinli,
}: {
  b: PremiumLejyonerBolumleri;
  cumleler: Record<string, string>;
  metinli: boolean;
}) {
  const anahtarlar = [
    ...BOLUM_SIRASI.filter((k) => k in b),
    ...Object.keys(b).filter((k) => !BOLUM_SIRASI.includes(k)),
  ];
  if (anahtarlar.length === 0) return <div className="muted">Hesaplanmış bölüm yok.</div>;
  return (
    <>
      {anahtarlar.map((k) => {
        const c = cumleler[k] ?? null;
        switch (k) {
          case "lejyoner": {
            const l = b.lejyoner;
            if (!l) return null;
            return (
              <Bolum
                key={k}
                anahtar={k}
                baslik={BOLUM.lejyoner}
                ek={`skor ${ondalik(l.skor, 2)} = 3·gol + 2·asist + 2·(ort − 6,5) + 0,5·ilk 11 (en az 45 dk)`}
                cumle={c}
                cumleBekleniyor={metinli}
              >
                <div style={{ display: "grid", gap: 2 }} data-lj-lejyoner={l.id}>
                  <OyuncuHucresi o={l} />
                  <div className="muted" style={{ fontSize: 13 }}>
                    {kulupSatiri(l)}
                    {l.deger != null ? ` · değer ${para(l.deger, l.birim)}` : ""}
                  </div>
                  <div style={{ fontSize: 13 }}>{haftaOzeti(l.hafta)}</div>
                </div>
                <MacTablosu maclar={l.maclar ?? []} />
              </Bolum>
            );
          }
          case "golAsist":
            return (
              <Bolum
                key={k}
                anahtar={k}
                baslik={BOLUM.golAsist}
                ek="gol → asist → dakika, en çok 10"
                cumle={c}
                cumleBekleniyor={metinli}
              >
                <OyuncuTablosu
                  oyuncular={b.golAsist ?? []}
                  sutunlar={[
                    { baslik: "Gol", sag: true, deger: (o) => sayi(o.hafta?.gol ?? 0) },
                    { baslik: "Asist", sag: true, deger: (o) => sayi(o.hafta?.asist ?? 0) },
                    { baslik: "Dakika", sag: true, deger: (o) => sayi(o.hafta?.dakika ?? 0) },
                  ]}
                />
              </Bolum>
            );
          case "puanlar":
            return (
              <Bolum
                key={k}
                anahtar={k}
                baslik={BOLUM.puanlar}
                ek="60 dk ve üstü oynayanlar, en çok 5"
                cumle={c}
                cumleBekleniyor={metinli}
              >
                <OyuncuTablosu
                  oyuncular={b.puanlar ?? []}
                  sutunlar={[
                    { baslik: "Ort. puan", sag: true, deger: (o) => ondalik(o.hafta?.ortPuan, 1) },
                    { baslik: "Maç", sag: true, deger: (o) => sayi(o.hafta?.oynadi ?? 0) },
                    { baslik: "Dakika", sag: true, deger: (o) => sayi(o.hafta?.dakika ?? 0) },
                  ]}
                />
              </Bolum>
            );
          case "oynamayanlar":
            return (
              <Bolum
                key={k}
                anahtar={k}
                baslik={BOLUM.oynamayanlar}
                ek="listenin ilk 20'si içinde, en çok 10"
                cumle={c}
                cumleBekleniyor={metinli}
              >
                <OyuncuTablosu
                  oyuncular={b.oynamayanlar ?? []}
                  sutunlar={[
                    {
                      baslik: "Sebep",
                      deger: (o) => (
                        <>
                          {rozet(OYNAMA_SEBEBI, o.sebep)}
                          {o.sebepMetni && o.sebepMetni !== OYNAMA_SEBEBI[o.sebep ?? ""]?.ad && (
                            <div className="cell-sub">{o.sebepMetni}</div>
                          )}
                        </>
                      ),
                    },
                  ]}
                />
              </Bolum>
            );
          case "sakatlananlar":
            return (
              <Bolum
                key={k}
                anahtar={k}
                baslik={BOLUM.sakatlananlar}
                ek="başlangıcı hafta içinde, en çok 10"
                cumle={c}
                cumleBekleniyor={metinli}
              >
                <OyuncuTablosu
                  oyuncular={b.sakatlananlar ?? []}
                  sutunlar={[
                    {
                      baslik: "Sakatlık / ceza",
                      deger: (o) => (
                        <>
                          {o.sebep ?? "?"}
                          {o.turAdi && <div className="cell-sub">{o.turAdi}</div>}
                        </>
                      ),
                    },
                    {
                      baslik: "Tarih",
                      deger: (o) => (
                        <span style={{ whiteSpace: "nowrap" }}>
                          {gun(o.baslangic)} – {o.bitis ? gun(o.bitis) : "sürüyor"}
                        </span>
                      ),
                    },
                  ]}
                />
              </Bolum>
            );
          case "deger":
            return (
              <Bolum
                key={k}
                anahtar={k}
                baslik={BOLUM.deger}
                ek="hafta başı → bugün, en çok 10"
                cumle={c}
                cumleBekleniyor={metinli}
              >
                <OyuncuTablosu
                  oyuncular={b.deger ?? []}
                  sutunlar={[
                    {
                      baslik: "Önce → şimdi",
                      sag: true,
                      deger: (o) => `${para(o.once, o.birim)} → ${para(o.simdi ?? o.deger, o.birim)}`,
                    },
                    {
                      baslik: "Fark",
                      sag: true,
                      deger: (o) => (
                        <>
                          {isaretliPara(o.fark, o.birim)}
                          {o.yuzde != null && (
                            <div className="cell-sub">
                              {o.yuzde > 0 ? "+" : o.yuzde < 0 ? "−" : ""}%{sayi(Math.abs(o.yuzde))}
                            </div>
                          )}
                        </>
                      ),
                    },
                  ]}
                />
              </Bolum>
            );
          case "milliRadar": {
            const r = b.milliRadar;
            if (!r) return null;
            const kadro = r.kadro ?? [];
            return (
              <Bolum
                key={k}
                anahtar={k}
                baslik={BOLUM.milliRadar}
                ek={`${sayi((r.maclar ?? []).length)} yaklaşan maç · millî kadrodaki ${sayi(kadro.length)} lejyoner`}
                cumle={c}
                cumleBekleniyor={metinli}
              >
                <MilliMaclar maclar={r.maclar ?? []} />
                <OyuncuTablosu
                  oyuncular={kadro}
                  sutunlar={[
                    { baslik: "Haftası", deger: (o) => <span style={{ fontSize: 12.5 }}>{haftaOzeti(o.hafta)}</span> },
                  ]}
                />
              </Bolum>
            );
          }
          default: {
            const x = (b as Record<string, unknown>)[k];
            return x && typeof x === "object" ? (
              <Bolum key={k} anahtar={k} baslik={BOLUM[k] ?? k} cumle={c} cumleBekleniyor={metinli}>
                <pre style={{ margin: 0, fontSize: 12, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                  {JSON.stringify(x, null, 2)}
                </pre>
              </Bolum>
            ) : null;
          }
        }
      })}
    </>
  );
}

/** Bütün lejyonerler (uygulamanın "Bütün lejyonerler" listesi), kısaca. */
function ButunLejyonerler({ oyuncular }: { oyuncular: PremiumLejyonerOyuncu[] }) {
  if (oyuncular.length === 0) return null;
  return (
    <details open={oyuncular.length <= 20} data-lj-oyuncular>
      <summary style={{ cursor: "pointer", fontWeight: 600 }}>
        Bütün lejyonerler ({sayi(oyuncular.length)}){" "}
        <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>
          · listenin sırası (millî kadro, elle eklenenler, sonra piyasa değeri)
        </span>
      </summary>
      <div style={{ marginTop: 8 }}>
        <OyuncuTablosu
          oyuncular={oyuncular}
          sutunlar={[
            { baslik: "Haftası", deger: (o) => <span style={{ fontSize: 12.5 }}>{haftaOzeti(o.hafta)}</span> },
            { baslik: "Değer", sag: true, deger: (o) => para(o.deger, o.birim) },
          ]}
        />
      </div>
    </details>
  );
}

// ------------------------------------------------------------- ayrıntı

type Islem =
  | { tur: "YENIDEN"; id: number; ad: string }
  | { tur: "GIZLE" | "GOSTER"; id: number; ad: string }
  | { tur: "URET"; hafta: string | null; ad: string }
  | { tur: "LISTE_YAZ"; oyuncuId: number; islem: PremiumLejyonerIslem; ad: string | null; not: string | null }
  | { tur: "LISTE_SIL"; oyuncuId: number; ad: string; islem: string };

function islemMetni(i: Islem): { baslik: string; uyari: string; onay: string; konu: string; tehlikeli?: boolean } {
  switch (i.tur) {
    case "YENIDEN":
      return {
        baslik: "Bülteni yeniden üret",
        konu: `${i.ad} (#${i.id})`,
        uyari:
          "Lejyoner listesi motordan bugünkü elle listeyle yeniden okunur, bölümler kodla yeniden hesaplanır; başlık, " +
          "giriş ve cümleler yapay zekâyla yeniden yazılır (web araması yok). Hazır içerik yenisi yazılana kadar " +
          "uygulamada kalır; hata vermiş ya da verisiz satır yeniden sıraya girer. Deneme deftere ve maliyete yazılır.",
        onay: "Üret",
      };
    case "GIZLE":
      return {
        baslik: "Bülteni gizle",
        konu: `${i.ad} (#${i.id})`,
        uyari:
          "Bülten uygulamadan kalkar (o haftayı isteyene en son hazır haftaya düşer). Kayıt ve üretim defteri " +
          "silinmez; istenince yeniden gösterilir.",
        onay: "Gizle",
        tehlikeli: true,
      };
    case "GOSTER":
      return {
        baslik: "Bülteni göster",
        konu: `${i.ad} (#${i.id})`,
        uyari: "Bülten (hazırsa) yeniden uygulamada görünür.",
        onay: "Göster",
      };
    case "URET":
      return {
        baslik: "Bülteni elle üret",
        konu: i.ad,
        uyari:
          "Haftanın bülteni varsa yeniden üretilir (hazır içerik yenisi yazılana kadar kalır), yoksa yeni satır açılır " +
          "(sebep Elle). Hafta bir Pazartesi olmalı ve bitmiş olmalı; uygun değilse api-1'in sebebi bu pencerede görünür. " +
          "Bildirim yalnız otomatik Pazartesi bülteninde gider.",
        onay: "Üret",
      };
    case "LISTE_YAZ":
      return {
        baslik: i.islem === "EKLE" ? "Elle listeye ekle" : "Listeden çıkar",
        konu: i.ad ? `${i.ad} (#${i.oyuncuId})` : `Oyuncu #${i.oyuncuId}`,
        uyari:
          (i.islem === "EKLE"
            ? "Oyuncu kurallara bakılmadan (vatandaşlık, kulübün ülkesi) lejyoner listesine girer."
            : "Oyuncu kurallara uysa da lejyoner listesinden düşer.") +
          " Oyuncunun elle listede satırı varsa üzerine yazılır. Sonraki bültenden ve önizlemeden itibaren geçerli; " +
          "hazır bültenler yeniden üretilmedikçe değişmez.",
        onay: i.islem === "EKLE" ? "Ekle" : "Çıkar",
        tehlikeli: i.islem === "CIKAR",
      };
    case "LISTE_SIL":
      return {
        baslik: "Elle listeden sil",
        konu: `${i.ad} (#${i.oyuncuId})`,
        uyari:
          `Oyuncunun elle satırı (${i.islem === "EKLE" ? "Ekle" : i.islem === "CIKAR" ? "Çıkar" : i.islem}) silinir; ` +
          "oyuncu yeniden kurallarla değerlendirilir. Sonraki bültenden ve önizlemeden itibaren geçerli.",
        onay: "Sil",
        tehlikeli: true,
      };
  }
}

function BultenDetayi({
  id,
  onKapat,
  onIslem,
  surumDis,
}: {
  id: number;
  onKapat: () => void;
  onIslem: (i: Islem) => void;
  /** Dışarıdaki işlem (gizle / üret) bitince artar: pencere de tazelenir. */
  surumDis: number;
}) {
  const pencere = useEscIleKapat(onKapat);
  const [veri, setVeri] = useState<{ anahtar: string; d: PremiumLejyonerDetayi } | null>(null);
  const [hata, setHata] = useState<{ anahtar: string; metin: string } | null>(null);
  const anahtar = `${id}|${surumDis}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${id}|${surumDis}`;
    apiPremiumLejyoner(id).then(
      (d) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, d });
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata({ anahtar: istenen, metin: hataMetni(e) });
      },
    );
    return () => {
      iptal = true;
    };
  }, [id, surumDis]);

  // Başka bir satırın (geç gelen) yanıtı bu pencerede çizilmez.
  const d = veri && veri.anahtar.startsWith(`${id}|`) ? veri.d : null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const hataBu = hata && hata.anahtar.startsWith(`${id}|`) ? hata.metin : null;
  const ad = d ? bultenAdi(d) : `Lejyoner bülteni #${id}`;
  const v = d?.veri ?? {};
  const m = d?.metin ?? {};
  const cumleler = m.bolumler ?? {};
  const bolumler = v.bolumler ?? {};
  const metinli = !!m.giris;
  const cumlesiz = metinli ? Object.keys(bolumler).filter((k) => !cumleler[k]) : [];

  return (
    <div ref={pencere} className="modal-overlay" onClick={onKapat} data-lj-ayrinti={id}>
      <div className="modal" style={{ maxWidth: 940 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="card-title" style={{ margin: 0, minWidth: 0, overflowWrap: "anywhere" }}>
            Lejyoner bülteni · {d ? haftaAdi(d.hafta) : `#${id}`}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onKapat}>
            Kapat
          </button>
        </div>
        <div
          className="card-pad"
          aria-busy={bayat}
          style={{
            display: "grid",
            gap: 16,
            gridTemplateColumns: "minmax(0, 1fr)",
            opacity: bayat ? 0.55 : 1,
            transition: "opacity 0.15s",
          }}
        >
          {hataBu && <div className="alert alert-error">{hataBu}</div>}
          {!d ? (
            !hataBu && <div className="muted">Yükleniyor…</div>
          ) : (
            <>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }} data-lj-kunye>
                <DurumRozetleri r={d} />
                {rozet(SURUM, d.surum)}
                {rozet(SEBEP, d.sebep)}
                <span className="muted" style={{ fontSize: 13 }}>
                  kayıt #{d.id} · {gunYaz(d.hafta)} – {gunYaz(gunEkle(d.hafta, 6))} (Pazartesi – Pazar) ·{" "}
                  {v.milliTakim?.ad ? `${v.milliTakim.ad} (#${d.milliTakim})` : `millî takım #${d.milliTakim}`}
                </span>
              </div>
              <div className="muted" style={{ fontSize: 13 }}>
                Toplam {dolar(d.maliyetUsd ?? 0, 4)}
                {d.uretildi ? ` · yazıldı ${tarih(d.uretildi)}` : ""}
                {d.deneme > 0 ? ` · ${sayi(d.deneme)} başarısız deneme` : ""}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={d.durum === "ISLENIYOR" || d.durum === "BEKLIYOR"}
                  title={
                    d.durum === "ISLENIYOR" || d.durum === "BEKLIYOR" ? "Şu an hazırlanıyor ya da sırada" : undefined
                  }
                  onClick={() => onIslem({ tur: "YENIDEN", id: d.id, ad })}
                >
                  Yeniden üret
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => onIslem({ tur: d.gizli ? "GOSTER" : "GIZLE", id: d.id, ad })}
                >
                  {d.gizli ? "Göster" : "Gizle"}
                </button>
              </div>
              {d.durum === "VERISIZ" && (
                <div className="alert alert-info">
                  Verisiz{d.hata ? `: ${d.hata}` : ""}. Model çağrılmadı; uygulamada bu hafta yerine en son hazır hafta
                  görünür. Elle liste düzeltildiyse &quot;Yeniden üret&quot; ile yeniden denenir.
                </div>
              )}
              {(d.durum === "BEKLIYOR" || d.durum === "ISLENIYOR") && (
                <div className="alert alert-info">
                  {d.durum === "ISLENIYOR" ? "Şu an hazırlanıyor." : "Üreticinin sırasında (en geç bir tur sonra)."}
                  {' Uygulamada "bülten hazırlanıyor" görünür.'}
                  {d.durum === "BEKLIYOR" && d.hata ? ` Geçici hata: ${d.hata} — yeniden denenecek.` : ""}
                </div>
              )}
              {d.durum === "HAZIR" && d.yeniden && (
                <div className="alert alert-info">
                  Yenileniyor: eski içerik uygulamada duruyor, yenisi yazılınca yerini alır.
                  {d.hata ? ` Son geçici hata: ${d.hata}.` : ""}
                </div>
              )}
              {d.durum === "HATA" && d.hata && <div className="alert alert-error">Son hata: {d.hata}</div>}
              {d.durum === "HAZIR" && !d.yeniden && d.hata && (
                <div className="alert alert-warning">
                  Son yeniden üretim yazılamadı: {d.hata}. Eski içerik uygulamada kaldı.
                </div>
              )}
              {d.gizli && <div className="alert alert-warning">Gizli: bülten uygulamada görünmüyor.</div>}

              <div style={{ display: "grid", gap: 6 }}>
                {m.baslik ? (
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 15,
                      display: "flex",
                      gap: 6,
                      flexWrap: "wrap",
                      alignItems: "center",
                    }}
                    data-lj-baslik
                  >
                    <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{m.baslik}</span>
                    {m.baslikKaynagi === "KOD" && (
                      <KodRozeti
                        metin="kod başlığı"
                        title={
                          'Modelin başlığı yazılmadı ya da kurallardan geçmediği için atıldı: başlık kodun ("Lejyoner bülteni: 7-13 Aralık").'
                        }
                      />
                    )}
                  </div>
                ) : (
                  <div className="muted" style={{ fontSize: 13 }}>
                    Başlık ve giriş yok: metin yazılmadı ya da yayınlanmadı (aşağıdaki bölümler kodun hesabı).
                  </div>
                )}
                {m.giris && (
                  <div className="premium-soru-metin" data-lj-giris>
                    {m.giris}
                  </div>
                )}
                <div className="muted" style={{ fontSize: 12.5 }}>
                  Sayılar, seçim ve sıralama kodun; başlık, giriş ve bölüm cümleleri modelin. Üye olmayan başlığı,
                  girişi ve sayıları görür. Kişisel bölüm yok, herkes aynı bülteni okur.
                </div>
                {cumlesiz.length > 0 && (
                  <div className="alert alert-info" style={{ fontSize: 13 }} data-lj-cumlesiz>
                    Cümlesi olmayan bölümler: {cumlesiz.map((k) => BOLUM[k] ?? k).join(", ")} — model yazmadı ya da
                    cümle kurallardan geçmedi; uygulamada bu bölümler yalnız kodun sayılarıyla görünür.
                  </div>
                )}
              </div>

              {v.sayilar ? <SayiSeridi s={v.sayilar} /> : d.sayilar ? <SayiSeridi s={d.sayilar} /> : null}

              {v.bolumler ? (
                <Bolumler b={bolumler} cumleler={cumleler} metinli={metinli} />
              ) : (
                <div className="muted">Bu haftanın içeriği henüz hesaplanmadı.</div>
              )}

              <ButunLejyonerler oyuncular={v.oyuncular ?? []} />

              <Bolum anahtar="defter" baslik="Üretim defteri">
                {d.defter.length === 0 ? (
                  <div className="muted" style={{ fontSize: 13 }}>
                    Kayıt yok (model hiç çağrılmadı).
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table" data-lj-defter>
                      <thead>
                        <tr>
                          <th>Zaman</th>
                          <th>Sebep</th>
                          <th>Sonuç</th>
                          <th>Model</th>
                          <th style={{ textAlign: "right" }}>Token (girdi/çıktı)</th>
                          <th style={{ textAlign: "right" }}>Süre</th>
                          <th style={{ textAlign: "right" }}>Maliyet</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.defter.map((u, i) => (
                          <tr key={i}>
                            <td style={{ whiteSpace: "nowrap" }}>{tarih(u.zaman)}</td>
                            <td>
                              {u.sebep ? (DEFTER_SEBEBI[u.sebep] ?? u.sebep) : "—"}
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
                            <td style={{ whiteSpace: "nowrap" }}>{u.model ?? "—"}</td>
                            <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                              {u.girdiToken != null
                                ? `${sayi(u.girdiToken)} / ${u.ciktiToken != null ? sayi(u.ciktiToken) : "?"}`
                                : "—"}
                            </td>
                            <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                              {u.sureMs != null
                                ? `${(u.sureMs / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn`
                                : "—"}
                            </td>
                            <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>{dolar(u.maliyetUsd, 4)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Bolum>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------- oyuncu arama

type Aday = { id: number; ad?: string; alt?: string; kimlikle?: boolean };

/**
 * Oyuncu araması: Oyuncu Profili sayfasının kadro araması (`/kadro/oyuncu-ara`: ad ya da kimlik, kulüp ve doğum
 * tarihiyle). O ara yol motorun yönetim anahtarını ister; kullanılamazsa haber formunun katalog araması
 * (`/haber/varlik-ara`, oyuncunun ülkesiyle). Yalnız rakamsa "kimlikle" seçeneği de sunulur.
 */
async function oyuncuAra(q: string): Promise<{ adaylar: Aday[]; yedek: string | null }> {
  let adaylar: Aday[];
  let yedek: string | null = null;
  try {
    const r = await apiKadroOyuncuAra(q);
    adaylar = r.map((o) => ({
      id: o.id,
      ad: o.ad,
      alt: [o.kartTakim?.ad ?? null, o.mevki ?? null, o.dogum ? `doğum ${gun(o.dogum)}` : null]
        .filter(Boolean)
        .join(" · "),
    }));
  } catch (e) {
    yedek = hataMetni(e);
    const r = await apiTeleskorHaberVarlikAra("OYUNCU", q, "FOOTBALL");
    adaylar = r.map((o) => ({ id: o.id, ad: o.ad ?? undefined, alt: o.alt ?? undefined }));
  }
  const t = q.trim();
  if (/^\d{1,12}$/.test(t) && Number(t) > 0 && !adaylar.some((a) => a.id === Number(t))) {
    adaylar = [{ id: Number(t), kimlikle: true }, ...adaylar];
  }
  return { adaylar, yedek };
}

function ElleListeFormu({
  liste,
  onYaz,
}: {
  liste: PremiumLejyonerListeSatiri[];
  onYaz: (i: Extract<Islem, { tur: "LISTE_YAZ" }>) => void;
}) {
  const [q, setQ] = useState("");
  const [sonuc, setSonuc] = useState<Aday[]>([]);
  const [araniyor, setAraniyor] = useState(false);
  const [aramaNotu, setAramaNotu] = useState<string | null>(null);
  const [aramaHata, setAramaHata] = useState<string | null>(null);
  const [secilen, setSecilen] = useState<Aday | null>(null);
  const [islem, setIslem] = useState<PremiumLejyonerIslem>("EKLE");
  const [not, setNot] = useState("");

  // Kısa metinde sonuçların boşaltılması kutunun olayında; efektte yalnız istek.
  function aramaDegisti(yeni: string) {
    setQ(yeni);
    if (yeni.trim().length < 2) {
      setSonuc([]);
      setAramaHata(null);
    }
  }

  useEffect(() => {
    if (q.trim().length < 2) return;
    let iptal = false;
    const t = setTimeout(async () => {
      setAraniyor(true);
      try {
        const r = await oyuncuAra(q);
        if (iptal) return;
        setSonuc(r.adaylar);
        setAramaNotu(r.yedek);
        setAramaHata(null);
      } catch (e) {
        if (iptal) return;
        setSonuc([]);
        setAramaHata(hataMetni(e));
      } finally {
        if (!iptal) setAraniyor(false);
      }
    }, 300);
    return () => {
      iptal = true;
      clearTimeout(t);
    };
  }, [q]);

  function sec(a: Aday) {
    setSecilen(a);
    setQ("");
    setSonuc([]);
  }

  const mevcut = secilen ? (liste.find((l) => l.oyuncuId === secilen.id) ?? null) : null;
  const seciliAd = secilen?.ad ?? mevcut?.ad ?? null;

  return (
    <form
      style={{ display: "grid", gap: 8 }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!secilen) return;
        onYaz({ tur: "LISTE_YAZ", oyuncuId: secilen.id, islem, ad: secilen.ad ?? null, not: not.trim() || null });
      }}
      data-lj-elle-form
    >
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 260px", minWidth: 0, position: "relative" }}>
          <input
            className="input"
            type="search"
            aria-label="Oyuncu ara"
            placeholder="Oyuncu adı ya da kimliği"
            maxLength={60}
            value={q}
            onChange={(e) => aramaDegisti(e.target.value)}
            style={{ width: "100%" }}
          />
          {araniyor && <div className="cell-sub">Aranıyor…</div>}
          {aramaHata && (
            <div className="cell-sub" style={{ color: "var(--danger)" }} role="alert">
              {aramaHata}
            </div>
          )}
          {sonuc.length > 0 && (
            <div
              style={{
                border: "1px solid var(--border)",
                borderRadius: 8,
                marginTop: 6,
                maxHeight: 260,
                overflowY: "auto",
              }}
              data-lj-arama-sonuc
            >
              {sonuc.map((a) => (
                <button
                  key={`${a.id}-${a.kimlikle ? "k" : "a"}`}
                  type="button"
                  className="btn btn-sm"
                  style={{ display: "block", width: "100%", textAlign: "left", border: 0, whiteSpace: "normal" }}
                  onClick={() => sec(a)}
                >
                  {a.kimlikle ? `Oyuncu #${a.id}` : (a.ad ?? `Oyuncu #${a.id}`)}{" "}
                  <span className="muted">
                    {a.kimlikle ? "· kimlikle (ad sunucuda boş kalır)" : `${a.alt ? `· ${a.alt} ` : ""}#${a.id}`}
                  </span>
                </button>
              ))}
            </div>
          )}
          {aramaNotu && sonuc.length > 0 && (
            <div className="cell-sub" title={aramaNotu}>
              Kadro araması kullanılamadı; katalog aramasının sonuçları (ülkeyle).
            </div>
          )}
        </div>
        <select
          className="select"
          aria-label="İşlem"
          value={islem}
          onChange={(e) => setIslem(e.target.value as PremiumLejyonerIslem)}
          style={{ width: "auto" }}
        >
          <option value="EKLE">Ekle (kuralları atlar)</option>
          <option value="CIKAR">Çıkar (listeden düşer)</option>
        </select>
        <input
          className="input"
          aria-label="Not"
          placeholder="Not (isteğe bağlı, yalnız panelde)"
          maxLength={200}
          value={not}
          onChange={(e) => setNot(e.target.value)}
          style={{ flex: "1 1 200px", minWidth: 0 }}
        />
        <button type="submit" className="btn btn-primary btn-sm" disabled={!secilen}>
          Listeye yaz
        </button>
      </div>
      {secilen ? (
        <div
          style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}
          data-lj-secilen={secilen.id}
        >
          <span>
            Seçilen: <b>{seciliAd ?? `Oyuncu #${secilen.id}`}</b> <span className="muted">#{secilen.id}</span>
            {secilen.alt && !secilen.kimlikle ? <span className="muted"> · {secilen.alt}</span> : null}
          </span>
          {mevcut && (
            <span className="badge badge-notr" title="Kaydedince üzerine yazılır">
              elle listede: {ISLEM_ROZETI[mevcut.islem]?.ad ?? mevcut.islem}
            </span>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSecilen(null)}>
            Seçimi kaldır
          </button>
        </div>
      ) : (
        <div className="muted" style={{ fontSize: 12.5 }}>
          Önce oyuncuyu arayıp seç (en az 2 harf; yalnız rakam yazılırsa kimlikle de seçilebilir).
        </div>
      )}
    </form>
  );
}

// --------------------------------------------------------------- sekme

export default function LejyonerSekmesi({
  baslangicHafta = null,
}: {
  /** Bildirimler sekmesindeki "Bülten · <hafta>" bağlantısı: o haftanın ayrıntısı açılır (YYYY-AA-GG Pazartesi). */
  baslangicHafta?: string | null;
} = {}) {
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<{ anahtar: string; d: PremiumLejyonerListesi } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  // Eski api-1 (V121 yok): sekmenin geri kalanı çizilmez.
  const [eskiSunucu, setEskiSunucu] = useState(false);
  const [bilgi, setBilgi] = useState<{ metin: string; id?: number } | null>(null);
  const [acik, setAcik] = useState<number | null>(null);
  // Bildirimden gelinen hafta: liste gelince o haftanın satırı açılır (pencere kapanınca biter).
  const [haftaAcik, setHaftaAcik] = useState<string | null>(baslangicHafta);
  const [islem, setIslem] = useState<Islem | null>(null);
  const [haftaGirdi, setHaftaGirdi] = useState("");
  // Elle liste formu yazımdan sonra sıfırlanır (anahtarla yeniden kurulur).
  const [formSurum, setFormSurum] = useState(0);

  const [listeSurum, setListeSurum] = useState(0);
  const [liste, setListe] = useState<{ anahtar: string; l: PremiumLejyonerListeSatiri[] } | null>(null);
  const [listeHata, setListeHata] = useState<string | null>(null);

  // 0 = önizleme istenmedi (motora gider; sekme her açıldığında değil, düğmeyle).
  const [onizlemeSurum, setOnizlemeSurum] = useState(0);
  const [onizleme, setOnizleme] = useState<{ anahtar: string; d: PremiumLejyonerOnizleme } | null>(null);
  const [onizlemeHata, setOnizlemeHata] = useState<{ anahtar: string; metin: string } | null>(null);

  // Üretimden sonraki gecikmeli tazeleme; sekme kapanınca iptal.
  const zamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);

  const anahtar = String(surum);
  const listeAnahtari = String(listeSurum);
  const onizlemeAnahtari = String(onizlemeSurum);

  useEffect(() => {
    let iptal = false;
    const istenen = String(surum);
    apiPremiumLejyonerler().then(
      (d) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, d });
        setHata(null);
        setEskiSunucu(false);
      },
      (e) => {
        if (iptal) return;
        setHata(okumaHatasi(e, "Lejyoner bülteni", "V121"));
        setEskiSunucu(e instanceof ApiError && e.status === 404);
      },
    );
    return () => {
      iptal = true;
    };
  }, [surum]);

  useEffect(() => {
    let iptal = false;
    const istenen = String(listeSurum);
    apiPremiumLejyonerListe().then(
      (l) => {
        if (iptal) return;
        setListe({ anahtar: istenen, l });
        setListeHata(null);
      },
      (e) => {
        if (!iptal) setListeHata(hataMetni(e));
      },
    );
    return () => {
      iptal = true;
    };
  }, [listeSurum]);

  useEffect(() => {
    if (onizlemeSurum === 0) return;
    let iptal = false;
    const istenen = String(onizlemeSurum);
    apiPremiumLejyonerOnizleme().then(
      (d) => {
        if (iptal) return;
        setOnizleme({ anahtar: istenen, d });
        setOnizlemeHata(null);
      },
      (e) => {
        if (!iptal) setOnizlemeHata({ anahtar: istenen, metin: hataMetni(e) });
      },
    );
    return () => {
      iptal = true;
    };
  }, [onizlemeSurum]);

  useEffect(
    () => () => {
      if (zamanlayici.current) clearTimeout(zamanlayici.current);
    },
    [],
  );

  function tazele() {
    setSurum((s) => s + 1);
  }

  function sonraTazele() {
    if (zamanlayici.current) clearTimeout(zamanlayici.current);
    zamanlayici.current = setTimeout(tazele, 4000);
  }

  /**
   * Elle liste değişti: yanıtın güncel listesi hemen çizilir, liste ve (açıksa) önizleme yeniden sorulur. Yazımdan
   * önce yola çıkmış eski okuma, sürüm değişince iptal edilir (geç gelip yeni listeyi ezmez).
   */
  function listeDegisti(l: PremiumLejyonerListeSatiri[]) {
    setListe({ anahtar: "yazim", l });
    setListeHata(null);
    setListeSurum((s) => s + 1);
    setOnizlemeSurum((s) => (s > 0 ? s + 1 : s));
  }

  async function uygula(i: Islem, gerekce: string) {
    if (i.tur === "URET") {
      const y = await apiPremiumLejyonerUret(i.hafta, gerekce);
      const hafta = y.hafta ?? i.hafta;
      setBilgi({
        metin: `${hafta ? bultenAdi({ hafta }) : "Son biten haftanın bülteni"}: ${y?.mesaj ?? "Sıraya alındı."} Kayıt #${y.id}; birkaç saniye içinde hazırlanır, liste kendiliğinden tazelenir.`,
        id: y.id,
      });
      setIslem(null);
      setHaftaGirdi("");
      tazele();
      sonraTazele();
    } else if (i.tur === "YENIDEN") {
      const y = await apiPremiumLejyonerYeniden(i.id, gerekce);
      setBilgi({
        metin: `${i.ad}: ${y?.mesaj ?? "Sıraya alındı."} Birkaç saniye içinde yazılır; liste kendiliğinden tazelenir.`,
        id: i.id,
      });
      setIslem(null);
      tazele();
      sonraTazele();
    } else if (i.tur === "GIZLE" || i.tur === "GOSTER") {
      const gizli = i.tur === "GIZLE";
      const satir = await apiPremiumLejyonerGizle(i.id, gizli, gerekce);
      setBilgi({ metin: gizli ? `${i.ad}: bülten gizlendi.` : `${i.ad}: bülten yeniden görünür.` });
      setIslem(null);
      // Satır yerinde güncellenir (gerisi tazelemeyle).
      setVeri((v) =>
        v
          ? { ...v, d: { ...v.d, bultenler: v.d.bultenler.map((s) => (s.id === satir.id ? { ...s, ...satir } : s)) } }
          : v,
      );
      tazele();
    } else if (i.tur === "LISTE_YAZ") {
      const l = await apiPremiumLejyonerListeyeYaz({
        oyuncuId: i.oyuncuId,
        islem: i.islem,
        ad: i.ad,
        not: i.not,
        reason: gerekce,
      });
      const ad = i.ad ?? l.find((x) => x.oyuncuId === i.oyuncuId)?.ad ?? `Oyuncu #${i.oyuncuId}`;
      setBilgi({
        metin: `${ad}: elle listeye yazıldı (${i.islem === "EKLE" ? "Ekle" : "Çıkar"}). Sonraki bültenden ve önizlemeden itibaren geçerli.`,
      });
      setIslem(null);
      setFormSurum((s) => s + 1);
      listeDegisti(l);
    } else if (i.tur === "LISTE_SIL") {
      const l = await apiPremiumLejyonerListedenSil(i.oyuncuId, gerekce);
      setBilgi({ metin: `${i.ad}: elle listeden silindi; yeniden kurallarla değerlendirilir.` });
      setIslem(null);
      listeDegisti(l);
    }
  }

  function elleUret() {
    const h = haftaGirdi.trim();
    setBilgi(null);
    setIslem({
      tur: "URET",
      hafta: h || null,
      ad: !h ? "Son biten haftanın bülteni" : pazartesiMi(h) ? bultenAdi({ hafta: h }) : `${gunYaz(h)} haftası bülteni`,
    });
  }

  const bayat = !!veri && veri.anahtar !== anahtar;
  const d = veri?.d ?? null;
  const satirlar = d?.bultenler ?? [];
  const haftaSatiri = haftaAcik ? (satirlar.find((r) => r.hafta === haftaAcik) ?? null) : null;
  const acikId = acik ?? haftaSatiri?.id ?? null;
  const ay = d?.ayarlar ?? null;
  const l = liste?.l ?? [];
  const listeBayat = !!liste && liste.anahtar !== listeAnahtari;
  const on = onizleme?.d ?? null;
  const onizlemeBayat = !!onizleme && onizleme.anahtar !== onizlemeAnahtari;
  const onizlemeHataBu = onizlemeHata && onizlemeHata.anahtar === onizlemeAnahtari ? onizlemeHata.metin : null;
  const im = islem ? islemMetni(islem) : null;
  const haftaUyari =
    haftaGirdi && !pazartesiMi(haftaGirdi)
      ? `Seçilen gün ${gunAdi(haftaGirdi) ?? "geçersiz"}; sunucu yalnız Pazartesi kabul eder.`
      : null;
  const ekleSayisi = l.filter((x) => x.islem === "EKLE").length;
  const cikarSayisi = l.filter((x) => x.islem === "CIKAR").length;
  const listeAdi = (id: number) => l.find((x) => x.oyuncuId === id)?.ad ?? null;

  if (eskiSunucu) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <div className="alert alert-warning" data-lj-eski>
          {hata}
        </div>
      </div>
    );
  }

  const sayac = (durum: string[]) => satirlar.filter((r) => durum.includes(r.durum)).length;
  const toplamMaliyet = satirlar.reduce((t, r) => t + (Number(r.maliyetUsd) || 0), 0);
  const sonSatir = d ? (satirlar.find((r) => r.hafta === d.sonHafta) ?? null) : null;

  // minmax(0, 1fr): geniş tablo ızgarayı (ve sayfayı) genişletmesin, kendi kutusunda kaysın.
  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
      {/* Ayar kartı sunucu ilk cevabı verince: eski api-1'de bu ayarlar yok, kart boş çizilip kaybolmasın. */}
      {(veri || hata) && <TeleskorAyarlarClient anahtarlar={AYARLAR} baslik="Lejyoner bülteni" />}
      <div
        className="card card-pad"
        style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
        data-lj-bilgi
      >
        <div className="muted" style={{ fontSize: 12.5, flex: "1 1 320px", minWidth: 0 }}>
          Her Pazartesi yurt dışında oynayan millî oyuncularımızın (lejyonerlerin) geçen haftası: haftanın lejyoneri,
          gol ve asist yapanlar, en yüksek puanlar, sahaya çıkmayanlar ve sebebi, hafta içinde sakatlananlar, piyasa
          değeri değişenler; millî maç yaklaşırken &quot;Millî takım radarı&quot;. Haftada tek bülten, herkes aynısını
          okur; Pazartesi 05:00-12:00 arasında geçen hafta için bir kez hazırlanır. Liste motordan kodla (millî takımın
          ülkesinin vatandaşı, kulübü yurt dışında), aşağıdaki elle listeyle düzeltilir. Sayılar ve seçim kodla, başlık
          ve cümleler yapay zekâyla (web araması yok); bahis dili yok, 18 yaş kapısı yok, ücretsiz hak açmaz. Üye
          olmayan başlığı, girişi ve sayıları görür.
          {ay && (
            <div style={{ marginTop: 6 }} data-lj-durum>
              Millî takım #{ay.milliTakim} · en çok {sayi(ay.limit)} oyuncu · radar {sayi(ay.radarGun)} gün · bildirim{" "}
              {ay.bildirim ? "açık" : "kapalı"}
              {d ? ` · son biten hafta ${haftaAdi(d.sonHafta)}` : ""}
            </div>
          )}
        </div>
        <button
          className="btn btn-ghost btn-sm"
          style={{ marginLeft: "auto" }}
          onClick={() => {
            tazele();
            setListeSurum((s) => s + 1);
          }}
        >
          Yenile
        </button>
      </div>
      {ay && !ay.acik && (
        <div className="alert alert-warning" data-lj-kapali>
          Lejyoner bülteni panelde kapalı: bülten hazırlanmıyor, uygulamada yok; elle üretim ve yeniden üretim de
          kapalı.
        </div>
      )}
      {ay && !ay.calisiyor && (
        <div className="alert alert-warning">
          Claude anahtarı yok: bülten üretilemiyor (anahtar sunucunun .env dosyasında).
        </div>
      )}
      {hata && <div className="alert alert-error">{hata}</div>}
      {haftaAcik && d && !haftaSatiri && (
        <div className="alert alert-info" data-lj-hafta-yok>
          Bildirimdeki hafta ({haftaAdi(haftaAcik)}) listede yok.
        </div>
      )}
      {bilgi && (
        <div
          className="alert alert-success"
          style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
          role="status"
          data-lj-mesaj
        >
          <span style={{ flex: "1 1 260px", minWidth: 0 }}>{bilgi.metin}</span>
          {bilgi.id != null && (
            <button className="btn btn-ghost btn-sm" onClick={() => setAcik(bilgi.id ?? null)}>
              Ayrıntıyı aç
            </button>
          )}
        </div>
      )}

      {d && (
        <div className={`stat-grid${kutuSinifi(7)}`} data-lj-kutular>
          <Kutu
            baslik="Son biten hafta"
            deger={`${gunYaz(d.sonHafta, false)} – ${gunYaz(gunEkle(d.sonHafta, 6), false)}`}
            ipucu={
              sonSatir
                ? `bülten: ${DURUM[sonSatir.durum]?.ad ?? sonSatir.durum}${sonSatir.gizli ? ", gizli" : ""}`
                : "henüz bülten yok"
            }
          />
          <Kutu
            baslik="Hazır"
            deger={sayi(sayac(["HAZIR"]))}
            ipucu={`uygulamada görünen ${sayi(satirlar.filter((r) => r.durum === "HAZIR" && !r.gizli).length)}`}
          />
          <Kutu
            baslik="Bekliyor"
            deger={sayi(
              sayac(["BEKLIYOR", "ISLENIYOR"]) + satirlar.filter((r) => r.yeniden && r.durum === "HAZIR").length,
            )}
            ipucu="sırada, hazırlanıyor ya da yenileniyor"
          />
          <Kutu baslik="Hata" deger={sayi(sayac(["HATA"]))} ipucu="3 deneme bitti ya da kalıcı hata" />
          <Kutu
            baslik="Verisiz"
            deger={sayi(sayac(["VERISIZ"]))}
            ipucu="listede oyuncu yok ya da kimse oynamadı; model çağrılmadı"
          />
          <Kutu baslik="Gizli" deger={sayi(satirlar.filter((r) => r.gizli).length)} ipucu="uygulamada yok" />
          <Kutu
            baslik="Toplam maliyet"
            deger={dolar(toplamMaliyet, 4)}
            ipucu={`listedeki ${sayi(satirlar.length)} hafta`}
          />
        </div>
      )}

      <form
        className="card card-pad"
        style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
        onSubmit={(e) => {
          e.preventDefault();
          elleUret();
        }}
        data-lj-uret
      >
        <div style={{ fontWeight: 600, fontSize: 13.5 }}>Elle üret</div>
        <input
          className="input"
          type="date"
          aria-label="Hafta (Pazartesi; boşsa son biten hafta)"
          title="Haftanın Pazartesisi; boş bırakılırsa son biten hafta"
          value={haftaGirdi}
          onChange={(e) => setHaftaGirdi(e.target.value)}
          style={{ width: 170 }}
        />
        <button type="submit" className="btn btn-ghost btn-sm">
          Üret
        </button>
        <span className="muted" style={{ fontSize: 12.5, flex: "1 1 260px", minWidth: 0 }}>
          {haftaGirdi
            ? pazartesiMi(haftaGirdi)
              ? `${haftaAdi(haftaGirdi)}.`
              : ""
            : `Boşsa son biten hafta${d ? ` (${haftaAdi(d.sonHafta)})` : ""}.`}{" "}
          Hafta Pazartesi olmalı ve bitmiş olmalı. Bülten varsa yeniden üretilir, yoksa açılır.
        </span>
        {haftaUyari && (
          <span style={{ color: "var(--danger)", fontSize: 13 }} role="alert" data-lj-hafta-uyari>
            {haftaUyari}
          </span>
        )}
      </form>

      <div
        className="card card-pad"
        aria-busy={bayat}
        style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}
      >
        <div className="spread" style={{ marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
          <div className="card-title" style={{ margin: 0 }}>
            Haftalar
          </div>
          {d && (
            <span className="muted" style={{ fontSize: 12.5 }} data-lj-satir-sayisi>
              {sayi(satirlar.length)} hafta · en yeni önce (en çok 52)
            </span>
          )}
        </div>
        {!d ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : satirlar.length === 0 ? (
          <div className="muted">
            Henüz bülten yok. İlk bülten Pazartesi 05:00-12:00 arasında hazırlanır ya da elle üretilir.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Hafta</th>
                  <th>Bülten</th>
                  <th>Durum</th>
                  <th style={{ textAlign: "right" }}>Maliyet</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {satirlar.map((r) => {
                  const ad = bultenAdi(r);
                  return (
                    <tr key={r.id} data-lj-satiri={r.id}>
                      <td style={{ minWidth: 130 }}>
                        <div className="cell-title" style={{ whiteSpace: "nowrap" }}>
                          {gunYaz(r.hafta, false)} – {gunYaz(gunEkle(r.hafta, 6))}
                        </div>
                        <div className="cell-sub">
                          kayıt #{r.id} · {SEBEP[r.sebep]?.ad ?? r.sebep}
                        </div>
                      </td>
                      <td style={{ minWidth: 220 }}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                          {rozet(SURUM, r.surum)}
                        </div>
                        {r.baslik ? (
                          <div style={{ maxWidth: 360, overflowWrap: "anywhere", marginTop: 4 }}>{r.baslik}</div>
                        ) : (
                          <div className="muted" style={{ marginTop: 4 }}>
                            başlık yok
                          </div>
                        )}
                        <div className="cell-sub">
                          {sayilarMetni(r.sayilar)}
                          {r.uretildi ? ` · yazıldı ${tarih(r.uretildi)}` : ""}
                        </div>
                      </td>
                      <td style={{ minWidth: 170 }}>
                        <DurumRozetleri r={r} />
                        {r.hata && (
                          <div
                            className="cell-sub"
                            style={{
                              color:
                                r.durum === "VERISIZ"
                                  ? undefined
                                  : r.durum === "HAZIR"
                                    ? "var(--warning)"
                                    : "var(--danger)",
                              maxWidth: 240,
                            }}
                          >
                            {/* HAZIR satırda hata = son (yeniden) üretim yazılamadı; eski içerik uygulamada kaldı. */}
                            {r.durum === "HAZIR" && !r.yeniden ? `Son yeniden üretim yazılamadı: ${r.hata}` : r.hata}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>{dolar(r.maliyetUsd ?? 0, 4)}</td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => setAcik(r.id)}>
                            Ayrıntı
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setBilgi(null);
                              setIslem({ tur: r.gizli ? "GOSTER" : "GIZLE", id: r.id, ad });
                            }}
                          >
                            {r.gizli ? "Göster" : "Gizle"}
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            disabled={r.durum === "ISLENIYOR" || r.durum === "BEKLIYOR"}
                            title={
                              r.durum === "ISLENIYOR" || r.durum === "BEKLIYOR"
                                ? "Şu an hazırlanıyor ya da sırada"
                                : undefined
                            }
                            onClick={() => {
                              setBilgi(null);
                              setIslem({ tur: "YENIDEN", id: r.id, ad });
                            }}
                          >
                            Yeniden üret
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div
        className="card card-pad"
        style={{ display: "grid", gap: 10, opacity: listeBayat ? 0.55 : 1, transition: "opacity 0.15s" }}
        aria-busy={listeBayat}
        data-lj-elle
      >
        <div className="spread" style={{ flexWrap: "wrap", gap: 8 }}>
          <div className="card-title" style={{ margin: 0 }}>
            Elle liste
          </div>
          {liste && (
            <span className="muted" style={{ fontSize: 12.5 }}>
              {sayi(ekleSayisi)} ekle · {sayi(cikarSayisi)} çıkar
            </span>
          )}
        </div>
        <div className="muted" style={{ fontSize: 12.5 }}>
          Kurallara takılan ya da yanlışlıkla giren oyuncu için. <b>Ekle</b>: oyuncu kurallara bakılmadan listeye girer
          (kulübünün ülkesi ya da vatandaşlık kaydı eksik oyuncu). <b>Çıkar</b>: oyuncu her durumda listeden düşer.
          Oyuncu başına tek satır; sonraki bültenden ve önizlemeden itibaren geçerli. Not ve oyuncu adı denetim kaydına
          girmez, yalnız gerekçe.
        </div>
        <ElleListeFormu
          key={formSurum}
          liste={l}
          onYaz={(i) => {
            setBilgi(null);
            setIslem(i);
          }}
        />
        {listeHata && <div className="alert alert-error">{listeHata}</div>}
        {!liste ? (
          !listeHata && <div className="muted">Yükleniyor…</div>
        ) : l.length === 0 ? (
          <div className="muted" data-lj-elle-bos>
            Elle listede oyuncu yok: liste yalnız kurallarla kuruluyor.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table premium-sik">
              <thead>
                <tr>
                  <th>Oyuncu</th>
                  <th>İşlem</th>
                  <th>Not</th>
                  <th>Yazan</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {l.map((x) => (
                  <tr key={x.oyuncuId} data-lj-elle-satiri={x.oyuncuId}>
                    <td style={{ minWidth: 140 }}>
                      <div className="cell-title">{x.ad ?? `Oyuncu #${x.oyuncuId}`}</div>
                      <div className="cell-sub">#{x.oyuncuId}</div>
                    </td>
                    <td>{rozet(ISLEM_ROZETI, x.islem)}</td>
                    <td style={{ minWidth: 160, maxWidth: 280, overflowWrap: "break-word" }}>
                      {x.not ?? <span className="muted">—</span>}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {x.yapanId != null ? `yönetici #${x.yapanId}` : "—"}
                      <div className="cell-sub">{tarih(x.olusturuldu)}</div>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setBilgi(null);
                          setIslem({
                            tur: "LISTE_SIL",
                            oyuncuId: x.oyuncuId,
                            ad: x.ad ?? `Oyuncu #${x.oyuncuId}`,
                            islem: x.islem,
                          });
                        }}
                      >
                        Listeden sil
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div
        className="card card-pad"
        style={{ display: "grid", gap: 10, opacity: onizlemeBayat ? 0.55 : 1, transition: "opacity 0.15s" }}
        aria-busy={onizlemeBayat}
        data-lj-onizleme
      >
        <div className="spread" style={{ flexWrap: "wrap", gap: 8 }}>
          <div className="card-title" style={{ margin: 0 }}>
            Önizleme: bugünkü liste
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setOnizlemeSurum((s) => s + 1)}>
            {onizlemeSurum === 0 ? "Önizlemeyi getir" : "Önizlemeyi yenile"}
          </button>
        </div>
        <div className="muted" style={{ fontSize: 12.5 }}>
          Motorun son 7 günlük (bugün dâhil) lejyoner listesi, elle liste uygulanmış hâliyle: bir sonraki bültene kimin
          gireceği. Motordan okunur; sayılar bülteninkiyle aynı kuraldan ama haftaya değil son 7 güne göre.
        </div>
        {onizlemeHataBu && <div className="alert alert-error">{onizlemeHataBu}</div>}
        {onizlemeSurum > 0 && !on && !onizlemeHataBu && <div className="muted">Yükleniyor…</div>}
        {on && (
          <>
            <div style={{ fontSize: 13 }} data-lj-onizleme-ozet>
              {gunYaz(on.baslangic)} – {gunYaz(on.bitis)} ·{" "}
              {on.milliTakim?.ad ? `${on.milliTakim.ad} (#${on.milliTakim.id})` : "millî takım ?"}
              {on.ulke?.ad ? ` · ülke ${on.ulke.ad}` : ""} · {sayi(on.aday ?? on.oyuncular.length)} aday, listede{" "}
              {sayi(on.oyuncular.length)} oyuncu · elle eklenen {sayi(on.oyuncular.filter((o) => o.elle).length)} ·
              çıkarılan {sayi(on.cikarilanlar.length)}
            </div>
            {on.oyuncular.length === 0 ? (
              <div className="muted">Listede oyuncu yok.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table premium-sik">
                  <thead>
                    <tr>
                      <th style={{ textAlign: "right" }}>#</th>
                      <th>Oyuncu</th>
                      <th>Kulüp</th>
                      <th>Son 7 gün</th>
                      <th style={{ textAlign: "right" }}>Değer</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {on.oyuncular.map((o, i) => {
                      const elleSatir = l.find((x) => x.oyuncuId === o.id);
                      return (
                        <tr key={o.id} data-lj-onizleme-satiri={o.id}>
                          <td style={{ textAlign: "right" }}>{i + 1}</td>
                          <td style={{ minWidth: 140 }}>
                            <OyuncuHucresi o={o} />
                          </td>
                          <td style={{ minWidth: 140 }}>{kulupSatiri(o)}</td>
                          <td style={{ fontSize: 12.5, minWidth: 180 }}>{haftaOzeti(o.hafta)}</td>
                          <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>{para(o.deger, o.birim)}</td>
                          <td style={{ textAlign: "right" }}>
                            {elleSatir ? (
                              <button
                                className="btn btn-ghost btn-sm"
                                title="Elle satırı silinir, oyuncu kurallarla değerlendirilir"
                                onClick={() => {
                                  setBilgi(null);
                                  setIslem({
                                    tur: "LISTE_SIL",
                                    oyuncuId: o.id,
                                    ad: oyuncuAdi(o),
                                    islem: elleSatir.islem,
                                  });
                                }}
                              >
                                Eklemeyi kaldır
                              </button>
                            ) : (
                              <button
                                className="btn btn-ghost btn-sm"
                                title="Elle listeye Çıkar yazılır"
                                onClick={() => {
                                  setBilgi(null);
                                  setIslem({
                                    tur: "LISTE_YAZ",
                                    oyuncuId: o.id,
                                    islem: "CIKAR",
                                    ad: o.ad ?? null,
                                    not: null,
                                  });
                                }}
                              >
                                Çıkar
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {on.cikarilanlar.length > 0 && (
              <div style={{ display: "grid", gap: 6 }} data-lj-cikarilanlar>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                  Elle çıkarılanlar ({sayi(on.cikarilanlar.length)})
                </div>
                <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: 4, fontSize: 13 }}>
                  {on.cikarilanlar.map((id) => {
                    const ad = listeAdi(id) ?? `Oyuncu #${id}`;
                    return (
                      <li
                        key={id}
                        style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
                        data-lj-cikarilan={id}
                      >
                        <span className="badge badge-flag">Çıkar</span>
                        <span>
                          {ad} <span className="muted">#{id}</span>
                        </span>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setBilgi(null);
                            setIslem({ tur: "LISTE_SIL", oyuncuId: id, ad, islem: "CIKAR" });
                          }}
                        >
                          Çıkarmayı kaldır
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </>
        )}
      </div>

      {acikId != null && (
        <BultenDetayi
          id={acikId}
          surumDis={surum}
          onKapat={() => {
            setAcik(null);
            setHaftaAcik(null);
          }}
          onIslem={(i) => {
            setBilgi(null);
            setIslem(i);
          }}
        />
      )}
      {islem && im && (
        <TeleskorOnayModal
          baslik={im.baslik}
          uyari={`${im.konu}: ${im.uyari}`}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu={
            islem.tur === "LISTE_YAZ" || islem.tur === "LISTE_SIL"
              ? "Örn. Çifte vatandaş, kulübünün ülkesi kayıtta yok"
              : islem.tur === "URET"
                ? "Örn. Pazartesi bülteni kaçtı"
                : "Örn. Elle liste düzeldi"
          }
          azamiUzunluk={300}
          enAzUzunluk={3}
          tehlikeli={im.tehlikeli}
          onayMetni={im.onay}
          onKapat={() => setIslem(null)}
          onOnayla={(g) => uygula(islem, g)}
        />
      )}
    </div>
  );
}
