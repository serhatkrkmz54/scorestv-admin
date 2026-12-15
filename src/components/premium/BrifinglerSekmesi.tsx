"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ApiError,
  apiPremiumBrifing,
  apiPremiumBrifingGizle,
  apiPremiumBrifingler,
  apiPremiumBrifingUret,
  apiPremiumBrifingYeniden,
} from "@/lib/api-client";
import type {
  PremiumBrifingBolumleri,
  PremiumBrifingDetayi,
  PremiumBrifingDurum,
  PremiumBrifingEksikler,
  PremiumBrifingForm,
  PremiumBrifingHakem,
  PremiumBrifingIcerik,
  PremiumBrifingKunye,
  PremiumBrifingListesi,
  PremiumBrifingMac,
  PremiumBrifingOyuncu,
  PremiumBrifingOyuncular,
  PremiumBrifingRakip,
  PremiumBrifingSatiri,
  PremiumBrifingSuzgeci,
  PremiumBrifingTurSuzgeci,
  PremiumBrifingTuru,
  PremiumBultenFikstur,
  PremiumBultenSans,
  PremiumBultenSeyir,
  PremiumBultenSonuclar,
  PremiumBultenYildiz,
} from "@/lib/types";
import { useEscIleKapat } from "@/lib/esc-kapat";
import TeleskorOnayModal from "../TeleskorOnayModal";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { Kutu, dolar, gunYaz, hataMetni, kutuSinifi, okumaHatasi, sayi, tarih } from "./ortak";

/**
 * MAÇ GÜNÜ BRİFİNGİ + PAZARTESİ BÜLTENİ (api-1 V119, `GET /admin/premium/brifingler`; sözleşme
 * `PREMIUM-GENISLEME-SOZLESME.md` 11).
 *
 * <p>Premium üyelerin favori takımları (ve panel listesindeki liglerin takımları) için iki içerik: maç günü brifingi
 * (takım + maç başına tek: form, sakat ve cezalılar, dikkat edilecek oyuncular, hakem, rakibin zayıf yanları, puan
 * durumu) ve Pazartesi bülteni (takım + hafta başına tek: sonuçlar, xG'ye göre şans payı, puan durumu seyri, sıradaki
 * maçların zorluğu, haftanın oyuncusu). BAHİSSİZ: oran, olasılık ve tercih yok. Sayılar ve etiketler KODLA, başlık,
 * giriş ve bölüm başına tek cümle yapay zekâyla; etiketle çelişen cümle sunucuda atılır.
 *
 * <p>Tepede özelliğin panel ayarları ve sayaçlar (bugün açılan / tavan, iki tür ayrı); tür ve durum süzgeci, takım
 * adı araması, İMLEÇLİ liste ("Daha fazla"); "Ayrıntı" penceresi (künye, başlık ve giriş, bölümler ve kodun
 * etiketleri, bölüm cümleleri, yazılmayan bölümler ve gerekçesi, üretim defteri); gerekçeli "Gizle" / "Göster",
 * "Yeniden üret" ve takım + maç ya da takım + hafta ile elle üretim. Bildirimler sekmesindeki "Bülten · <hafta>"
 * bağlantısı sekmeyi bültenlere ve o haftaya süzerek açar (hafta süzgeci yüklenen satırlar üstünde; sunucu
 * listesinde hafta süzgeci yok).
 *
 * <p>Kural api-1'de: elle üretim lig ve favori şartına, günlük tavana bakmaz (yeni satır açarsa sayılır); maç
 * başlamış ya da oynanmayacaksa, hafta bitmediyse, özellik panelde kapalıysa, Claude anahtarı yoksa ya da şu an
 * hazırlanıyorsa 409, maç ya da takım yoksa 404 — mesaj pencerede olduğu gibi. Her işlem denetime geçer
 * (`PREMIUM_BRIFING_YONETILDI`, konu `premium-brifing:{id}`); metin kayda girmez.
 */

const BOYUT = 50;

const AYARLAR = [
  "premium_brifing_acik",
  "premium_bulten_acik",
  "premium_brifing_ligler",
  "premium_brifing_gunluk_tavan",
  "premium_brifing_pencere_saat",
  "premium_brifing_sabah",
  "premium_bildirim_bulten",
  "premium_canli_model",
];

const TUR_SUZGECLERI: { kod: PremiumBrifingTurSuzgeci; ad: string }[] = [
  { kod: "TUMU", ad: "Hepsi" },
  { kod: "MAC", ad: "Maç günü brifingi" },
  { kod: "HAFTA", ad: "Pazartesi bülteni" },
];

const SUZGECLER: { kod: PremiumBrifingSuzgeci; ad: string }[] = [
  { kod: "TUMU", ad: "Tümü" },
  { kod: "HAZIR", ad: "Hazır" },
  { kod: "BEKLIYOR", ad: "Bekliyor" },
  { kod: "HATA", ad: "Hata" },
  { kod: "VERISIZ", ad: "Verisiz" },
  { kod: "GIZLI", ad: "Gizli" },
];

type Rozet = { sinif: string; ad: string; aciklama?: string };

const DURUM: Record<string, Rozet> = {
  BEKLIYOR: { sinif: "badge badge-scheduled", ad: "Bekliyor" },
  ISLENIYOR: { sinif: "badge badge-scheduled", ad: "Üretiliyor" },
  HAZIR: { sinif: "badge badge-published", ad: "Hazır" },
  HATA: { sinif: "badge badge-flag", ad: "Hata" },
  VERISIZ: {
    sinif: "badge badge-draft",
    ad: "Verisiz",
    aciklama: "maç başladı ya da oynanmayacak ya da form ve puan durumu yok; model çağrılmadı ya da metin yayınlanmadı",
  },
};

const TUR: Record<string, Rozet> = {
  MAC: { sinif: "badge badge-info", ad: "Brifing", aciklama: "maç günü brifingi (takım + maç)" },
  HAFTA: { sinif: "badge badge-notr", ad: "Bülten", aciklama: "Pazartesi bülteni (takım + hafta)" },
};

const SEBEP: Record<string, string> = {
  FAVORI: "Favori takım",
  LIG: "Lig",
  ELLE: "Elle",
  YENIDEN: "Yeniden",
};

const SEBEP_ACIKLAMASI: Record<string, string> = {
  FAVORI: "bir Premium üyenin favori takımı",
  LIG: "brifing ve bülten liglerinden birinin takımı",
  ELLE: "panelden elle istendi",
};

/** Bölümlerin adı ve sözleşmenin sırası (eksikler ve model cümlesi aynı anahtarla). */
const BOLUM: Record<string, string> = {
  form: "Form",
  eksikler: "Sakat ve cezalılar",
  oyuncular: "Dikkat edilecek oyuncular",
  hakem: "Hakem",
  rakip: "Rakibin zayıf yanları",
  durum: "Puan durumu ve aralarındaki maçlar",
  sonuclar: "Haftanın sonuçları",
  sans: "Şans payı (xG)",
  seyir: "Puan durumu seyri",
  fikstur: "Sıradaki maçlar",
  yildiz: "Haftanın oyuncusu",
};

const BRIFING_SIRASI = ["form", "eksikler", "oyuncular", "hakem", "rakip", "durum"];
const BULTEN_SIRASI = ["sonuclar", "sans", "seyir", "fikstur", "yildiz"];

const FORM_ETIKETI: Record<string, Rozet> = {
  IYI: { sinif: "badge badge-published", ad: "İyi form", aciklama: "maç başı 2,0 puan ve üstü" },
  ORTA: { sinif: "badge badge-info", ad: "Orta form" },
  KOTU: { sinif: "badge badge-flag", ad: "Kötü form", aciklama: "maç başı 0,8 puan ve altı" },
};

const HAKEM_ETIKETI: Record<string, Rozet> = {
  SERT: { sinif: "badge badge-flag", ad: "Sert", aciklama: "kart endeksi 115 ve üstü" },
  NORMAL: { sinif: "badge badge-info", ad: "Normal" },
  SAKIN: { sinif: "badge badge-published", ad: "Sakin", aciklama: "kart endeksi 85 ve altı" },
};

const SANS_ETIKETI: Record<string, Rozet> = {
  SANSLI: { sinif: "badge badge-scheduled", ad: "Şanslı", aciklama: "puan − xPuan ≥ +3" },
  DENGELI: { sinif: "badge badge-info", ad: "Dengeli" },
  SANSSIZ: { sinif: "badge badge-flag", ad: "Şanssız", aciklama: "puan − xPuan ≤ −3" },
};

const ZORLUK: Record<string, Rozet> = {
  ZOR: { sinif: "badge badge-flag", ad: "Zor" },
  ORTA: { sinif: "badge badge-scheduled", ad: "Orta" },
  KOLAY: { sinif: "badge badge-published", ad: "Kolay" },
  BILINMIYOR: {
    sinif: "badge badge-draft",
    ad: "Bilinmiyor",
    aciklama: "rakip ya da takım puan tablosunda yok ya da Elo'su az maçtan",
  },
};

const ONEM: Record<string, Rozet> = {
  YUKSEK: { sinif: "badge badge-flag", ad: "Önem yüksek" },
  ORTA: { sinif: "badge badge-scheduled", ad: "Önem orta" },
  DUSUK: { sinif: "badge badge-draft", ad: "Önem düşük" },
};

const RAKIP_KODU: Record<string, string> = {
  GOL_YIYOR: "Gol yiyor",
  XG_YENILEN: "xG'ye göre çok pozisyon veriyor",
  SAHA: "Sahada galibiyet yok",
  GEC_GOL: "Geç gol yiyor",
  GOLSUZ: "Gol atamıyor",
};

const SONUC: Record<string, Rozet> = {
  G: { sinif: "badge badge-published", ad: "G" },
  B: { sinif: "badge badge-info", ad: "B" },
  M: { sinif: "badge badge-flag", ad: "M" },
};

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

function isaretli(n: number | null | undefined, basamak = 1): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  const v = Number(n);
  return (v > 0 ? "+" : v < 0 ? "−" : "") + ondalik(Math.abs(v), basamak);
}

/** YYYY-AA-GG gününe gün ekler (saat dilimi kaydırmadan). */
function gunEkle(gun: string, n: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(gun);
  if (!m) return gun;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n));
  return d.toISOString().slice(0, 10);
}

/** YYYY-AA-GG bir Pazartesi mi (geçersiz tarih false). */
function pazartesiMi(gun: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(gun);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === gun && d.getUTCDay() === 1;
}

/** "07.12 – 13.12.2026 haftası". */
function haftaAdi(pazartesi: string): string {
  return `${gunYaz(pazartesi, false)} – ${gunYaz(gunEkle(pazartesi, 6))} haftası`;
}

type AdAlanlari = Pick<PremiumBrifingSatiri, "tur" | "takim" | "takimId" | "rakip" | "macId" | "hafta">;

/** Satırın konusu: "Ev FK – Dep SK" ya da "Ev FK, 07.12 – 13.12.2026 haftası". */
function satirKonusu(r: AdAlanlari): string {
  const t = r.takim ?? `Takım #${r.takimId}`;
  if (r.tur === "HAFTA") return `${t}, ${r.hafta ? haftaAdi(r.hafta) : "?"}`;
  return `${t} – ${r.rakip ?? (r.macId != null ? `maç #${r.macId}` : "?")}`;
}

/** Satırın kısa adı (onay penceresi, bilgi satırı): "Ev FK – Dep SK brifingi" ya da "… haftası bülteni". */
function satirAdi(r: AdAlanlari): string {
  return `${satirKonusu(r)} ${r.tur === "HAFTA" ? "bülteni" : "brifingi"}`;
}

function KodRozeti({ metin, title }: { metin: string; title: string }) {
  return (
    <span className="badge badge-draft" title={title}>
      {metin}
    </span>
  );
}

function DurumRozetleri({ r }: { r: PremiumBrifingSatiri }) {
  const d = DURUM[r.durum] ?? { sinif: "badge", ad: r.durum };
  return (
    <span style={{ display: "inline-flex", gap: 4, flexWrap: "wrap" }}>
      <span className={d.sinif} title={d.aciklama}>
        {d.ad}
        {r.durum === "HATA" && r.deneme > 0 ? ` (${r.deneme}. deneme)` : ""}
      </span>
      {r.yeniden && <span className="badge badge-scheduled">Yeniden üretiliyor</span>}
      {r.gizli && <span className="badge badge-archived">Gizli</span>}
    </span>
  );
}

function SebepRozeti({ sebep }: { sebep: string }) {
  return (
    <span className="badge" title={SEBEP_ACIKLAMASI[sebep]}>
      {SEBEP[sebep] ?? sebep}
    </span>
  );
}

/**
 * Ayrıntı penceresinin bölümü: başlık (+ kodun etiketi), kodun içeriği ve modelin cümlesi (varsa) içeriğin ALTINDA —
 * uygulamanın çizdiği sırayla. `cumleBekleniyor` (hazır içerik) iken cümle yoksa "cümle yok" rozeti: model yazmadı ya
 * da cümle kurallardan (bahis dili, veride olmayan sayı, etiketle çelişki) geçmedi.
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
    <div style={{ display: "grid", gap: 8, minWidth: 0 }} data-brifing-bolum={anahtar}>
      <div style={{ fontWeight: 600, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <span>{baslik}</span>
        {ek && (
          <span className="muted" style={{ fontWeight: 400, fontSize: 12, display: "inline-flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
            · {ek}
          </span>
        )}
        {cumleBekleniyor && !cumle && (
          <KodRozeti
            metin="cümle yok"
            title="Model bu bölüm için cümle yazmadı ya da cümle kurallardan geçmedi (bahis dili, veride olmayan sayı, etiketle çelişki)."
          />
        )}
      </div>
      {children}
      {cumle && (
        <div className="premium-soru-metin" style={{ borderLeft: "3px solid var(--border-strong)", paddingLeft: 10 }}>
          {cumle}
        </div>
      )}
    </div>
  );
}

function Satirlar({ ogeler }: { ogeler: [string, ReactNode][] }) {
  const dolu = ogeler.filter(([, d]) => d != null && d !== "" && d !== false);
  if (dolu.length === 0) return null;
  return (
    <div className="table-wrap">
      <table className="data-table premium-sik">
        <tbody>
          {dolu.map(([ad, deger]) => (
            <tr key={ad}>
              <td className="muted" style={{ width: "38%" }}>
                {ad}
              </td>
              <td>{deger}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Bolge({ ad, renk }: { ad?: string; renk?: string }) {
  if (!ad) return null;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      {renk && /^#[0-9a-f]{3,8}$/i.test(renk) && (
        <span
          aria-hidden
          style={{ width: 10, height: 10, borderRadius: 999, background: renk, display: "inline-block", flex: "0 0 auto" }}
        />
      )}
      {ad}
    </span>
  );
}

/** "3G 1B 1M". */
function gbm(g?: number, b?: number, m?: number): string {
  return `${sayi(g ?? 0)}G ${sayi(b ?? 0)}B ${sayi(m ?? 0)}M`;
}

/**
 * Maç satırları: tarih, lig, iç/dış, rakip, skor + sonuç (fikstürde rakibin sırası + zorluk). Aralarındaki maçlarda
 * rakip sütunu yok (rakip brifingin rakibi; satırda alan gelmez).
 */
function MacTablosu({
  maclar,
  fikstur = false,
  rakipsiz = false,
}: {
  maclar: PremiumBrifingMac[];
  fikstur?: boolean;
  rakipsiz?: boolean;
}) {
  if (maclar.length === 0) return null;
  return (
    <div className="table-wrap">
      <table className="data-table premium-sik">
        <thead>
          <tr>
            <th>Tarih</th>
            {!rakipsiz && <th>Rakip</th>}
            <th>Saha</th>
            {fikstur ? (
              <>
                <th style={{ textAlign: "right" }}>Rakibin sırası</th>
                <th>Zorluk</th>
              </>
            ) : (
              <>
                <th style={{ textAlign: "right" }}>Skor</th>
                <th>Sonuç</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {maclar.map((m, i) => (
            <tr key={m.macId ?? i}>
              <td style={{ whiteSpace: "nowrap" }}>
                {m.tarih ? tarih(m.tarih, fikstur) : "—"}
                {m.lig && <div className="cell-sub">{m.lig}</div>}
              </td>
              {!rakipsiz && (
                <td>
                  {m.rakip?.ad ?? (m.rakip?.id != null ? `Takım #${m.rakip.id}` : "—")}
                  {m.macId != null && <div className="cell-sub">maç #{m.macId}</div>}
                </td>
              )}
              <td>{m.ic == null ? "—" : m.ic ? "İç saha" : "Deplasman"}</td>
              {fikstur ? (
                <>
                  <td style={{ textAlign: "right" }}>{m.rakipSira != null ? `${m.rakipSira}.` : "—"}</td>
                  <td>{rozet(ZORLUK, m.zorluk) ?? "—"}</td>
                </>
              ) : (
                <>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    {m.atti != null && m.yedi != null ? `${m.atti}-${m.yedi}` : "—"}
                    {m.penalti && <div className="cell-sub">penaltılarla</div>}
                  </td>
                  <td>{rozet(SONUC, m.sonuc) ?? "—"}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** "Form Oyuncu · 2 maç, 2 ilk 11, 2 gol, 0 asist, puan 8,1". */
function oyuncuMetni(o: PremiumBrifingOyuncu | null | undefined): string | null {
  if (!o) return null;
  const parca: string[] = [];
  if (o.mac != null) parca.push(`${sayi(o.mac)} maç`);
  if (o.ilk11 != null) parca.push(`${sayi(o.ilk11)} ilk 11`);
  if (o.gol != null) parca.push(`${sayi(o.gol)} gol`);
  if (o.asist != null) parca.push(`${sayi(o.asist)} asist`);
  if (o.puan != null) parca.push(`puan ${ondalik(o.puan, 2)}`);
  return `${o.ad ?? (o.oyuncuId != null ? `Oyuncu #${o.oyuncuId}` : "?")}${parca.length ? ` · ${parca.join(", ")}` : ""}`;
}

// ------------------------------------------------------------- brifing bölümleri

function FormBolumu({ f, cb }: { f: PremiumBrifingForm; cb: boolean }) {
  return (
    <Bolum anahtar="form" baslik={BOLUM.form} ek={rozet(FORM_ETIKETI, f.etiket)} cumle={f.yorum} cumleBekleniyor={cb}>
      <div className="cell-sub" style={{ fontSize: 13 }}>
        Son {sayi(f.macSayisi ?? f.maclar?.length ?? 0)} resmî maç: {gbm(f.galibiyet, f.beraberlik, f.maglubiyet)} ·{" "}
        {sayi(f.puan)} puan · maç başı {ondalik(f.attigiMacBasi, 2)} attı, {ondalik(f.yedigiMacBasi, 2)} yedi
        {f.golYemedigi != null ? ` · ${sayi(f.golYemedigi)} maçta gol yemedi` : ""}
        {f.golAtamadigi != null ? ` · ${sayi(f.golAtamadigi)} maçta gol atamadı` : ""}
        {!f.etiket ? " · etiket yok (3 maçtan az)" : ""}
      </div>
      <MacTablosu maclar={f.maclar ?? []} />
    </Bolum>
  );
}

function EksiklerBolumu({ e, cb }: { e: PremiumBrifingEksikler; cb: boolean }) {
  const liste = e.liste ?? [];
  const kilit = e.kilit ?? [];
  return (
    <Bolum anahtar="eksikler" baslik={BOLUM.eksikler} ek={`${sayi(e.sayi ?? liste.length)} eksik`} cumle={e.yorum} cumleBekleniyor={cb}>
      {liste.length === 0 ? (
        <div className="muted" style={{ fontSize: 13 }}>
          Sakat ya da cezalı oyuncu yok.
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table premium-sik">
            <thead>
              <tr>
                <th>Oyuncu</th>
                <th>Tür</th>
                <th>Sebep</th>
                <th style={{ textAlign: "right" }}>Kaçırdığı</th>
                <th>Dönüş</th>
              </tr>
            </thead>
            <tbody>
              {liste.map((o, i) => (
                <tr key={o.oyuncuId ?? i}>
                  <td>
                    {o.ad ?? "?"}
                    {o.oyuncuId != null && <div className="cell-sub">#{o.oyuncuId}</div>}
                  </td>
                  <td>{o.turAdi ?? (o.tur != null ? `Tür ${o.tur}` : "—")}</td>
                  <td>{o.sebep ?? "—"}</td>
                  <td style={{ textAlign: "right" }}>{o.kacirdigi != null ? `${sayi(o.kacirdigi)} maç` : "—"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{o.bitis ? tarih(o.bitis, false) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {kilit.length > 0 && (
        <div className="cell-sub" style={{ fontSize: 13 }}>
          Kilit eksik: {kilit.map((k) => oyuncuMetni(k)).join(" · ")}
        </div>
      )}
    </Bolum>
  );
}

function OyuncularBolumu({ o, cb }: { o: PremiumBrifingOyuncular; cb: boolean }) {
  const form = o.formdakiler ?? [];
  return (
    <Bolum
      anahtar="oyuncular"
      baslik={BOLUM.oyuncular}
      ek={o.incelenenMac != null ? `son ${sayi(o.incelenenMac)} maç incelendi` : undefined}
      cumle={o.yorum}
      cumleBekleniyor={cb}
    >
      <Satirlar
        ogeler={[
          ["Dikkat edilecek oyuncu", oyuncuMetni(o.dikkat)],
          ["Formdakiler", form.length ? form.map((x) => oyuncuMetni(x)).join(" · ") : null],
          ["Rakibin tehlikeli oyuncusu", oyuncuMetni(o.rakipTehlikeli)],
          ["Düzenli ilk 11", o.duzenliIlk11 != null ? `${sayi(o.duzenliIlk11)} oyuncu` : null],
        ]}
      />
    </Bolum>
  );
}

function HakemBolumu({ h, cb }: { h: PremiumBrifingHakem; cb: boolean }) {
  const l = h.lig ?? {};
  return (
    <Bolum
      anahtar="hakem"
      baslik={BOLUM.hakem}
      ek={
        <>
          {rozet(HAKEM_ETIKETI, h.etiket)}
          {h.endeks != null && <span>endeks {sayi(h.endeks)} (lig ort. 100)</span>}
        </>
      }
      cumle={h.yorum}
      cumleBekleniyor={cb}
    >
      <Satirlar
        ogeler={[
          ["Hakem", `${h.ad ?? "?"}${h.id != null ? ` (#${h.id})` : ""} · bu sezon ${sayi(h.mac)} maç`],
          ["Sarı kart / maç", `${ondalik(h.sariMacBasi, 2)} (lig ${ondalik(l.sari, 2)})`],
          ["Kırmızı kart / maç", `${ondalik(h.kirmiziMacBasi, 2)} (lig ${ondalik(l.kirmizi, 2)})`],
          ["Penaltı / maç", `${ondalik(h.penaltiMacBasi, 2)} (lig ${ondalik(l.penalti, 2)})`],
          ["Kart puanı / maç", `${ondalik(h.kartPuani, 2)} (lig ${ondalik(l.kartPuani, 2)})`],
          [
            "Kart sırası",
            h.kartSirasi != null ? `${sayi(h.kartSirasi)} / ${sayi(h.hakemSayisi)} hakem (1 = en çok kart)` : null,
          ],
          ["Etiket", h.yeterli === false ? "verilmedi: bu sezon yeterli maçı yok" : null],
        ]}
      />
    </Bolum>
  );
}

function RakipBolumu({ r, cb }: { r: PremiumBrifingRakip; cb: boolean }) {
  const m = r.maddeler ?? [];
  return (
    <Bolum anahtar="rakip" baslik={BOLUM.rakip} ek={m.length ? `${m.length} madde` : undefined} cumle={r.yorum} cumleBekleniyor={cb}>
      {m.length === 0 ? (
        <div className="muted" style={{ fontSize: 13 }}>
          {r.metin ?? "Belirgin zayıf yan yok."}
        </div>
      ) : (
        <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: 6, fontSize: 13 }}>
          {m.map((x, i) => (
            <li key={`${x.kod ?? ""}${i}`} style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
              <span className="badge" title={x.kod}>
                {RAKIP_KODU[x.kod ?? ""] ?? x.kod ?? "?"}
              </span>
              <span style={{ flex: "1 1 220px", minWidth: 0 }}>{x.metin ?? "—"}</span>
            </li>
          ))}
        </ul>
      )}
    </Bolum>
  );
}

function DurumBolumu({ d, cb }: { d: PremiumBrifingDurum; cb: boolean }) {
  const a = d.aralarinda;
  return (
    <Bolum anahtar="durum" baslik={BOLUM.durum} ek={rozet(ONEM, d.onem)} cumle={d.yorum} cumleBekleniyor={cb}>
      <Satirlar
        ogeler={[
          ["Sıra", d.sira != null ? `${sayi(d.sira)}. / ${sayi(d.takimSayisi)} takım` : null],
          ["Puan", d.puan != null ? `${sayi(d.puan)} (${sayi(d.oynanan)} maç)` : null],
          ["Bölge", d.bolge ? <Bolge ad={d.bolge} renk={d.bolgeRenk} /> : null],
          ["Lidere fark", d.lidereFark != null ? `${sayi(d.lidereFark)} puan` : null],
          [
            "Rakip",
            d.rakip
              ? `${d.rakip.sira != null ? `${sayi(d.rakip.sira)}. sıra` : "?"}, ${sayi(d.rakip.puan)} puan${
                  d.rakip.bolge ? ` · ${d.rakip.bolge}` : ""
                }`
              : null,
          ],
          ["Aralarındaki maçlar", a ? `${gbm(a.galibiyet, a.beraberlik, a.maglubiyet)} (takımın gözünden)` : null],
        ]}
      />
      {(d.durum ?? []).length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 2, fontSize: 13 }}>
          {(d.durum ?? []).map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      )}
      {a?.maclar && a.maclar.length > 0 && <MacTablosu maclar={a.maclar} rakipsiz />}
    </Bolum>
  );
}

// ------------------------------------------------------------- bülten bölümleri

function SonuclarBolumu({ s, cb }: { s: PremiumBultenSonuclar; cb: boolean }) {
  return (
    <Bolum anahtar="sonuclar" baslik={BOLUM.sonuclar} cumle={s.yorum} cumleBekleniyor={cb}>
      <div className="cell-sub" style={{ fontSize: 13 }}>
        {sayi(s.macSayisi ?? s.maclar?.length ?? 0)} maç: {gbm(s.galibiyet, s.beraberlik, s.maglubiyet)} · {sayi(s.puan)}{" "}
        puan · {sayi(s.attigi)} attı, {sayi(s.yedigi)} yedi
      </div>
      <MacTablosu maclar={s.maclar ?? []} />
    </Bolum>
  );
}

function SansBolumu({ s, cb }: { s: PremiumBultenSans; cb: boolean }) {
  const z = s.sezon;
  const h = s.hafta;
  return (
    <Bolum anahtar="sans" baslik={BOLUM.sans} ek={rozet(SANS_ETIKETI, z?.etiket)} cumle={s.yorum} cumleBekleniyor={cb}>
      <Satirlar
        ogeler={[
          [
            "Sezon (puan − xPuan)",
            z ? `${sayi(z.puan)} puan, xPuan ${ondalik(z.xPuan, 1)} · fark ${isaretli(z.fark, 1)} (${sayi(z.mac)} maç)` : null,
          ],
          [
            "Bu hafta (gol − xG)",
            h ? `${sayi(h.gol)} gol, xG ${ondalik(h.xg, 2)} · fark ${isaretli(h.fark, 2)} (${sayi(h.mac)} maç)` : null,
          ],
        ]}
      />
    </Bolum>
  );
}

function SeyirBolumu({ s, cb }: { s: PremiumBultenSeyir; cb: boolean }) {
  const deg = s.degisim;
  return (
    <Bolum anahtar="seyir" baslik={BOLUM.seyir} cumle={s.yorum} cumleBekleniyor={cb}>
      <Satirlar
        ogeler={[
          [
            "Haftanın başı → sonu",
            s.basSira != null && s.sonSira != null
              ? `${sayi(s.basSira)}. → ${sayi(s.sonSira)}.${
                  deg == null ? "" : deg > 0 ? ` (${sayi(deg)} basamak yükseldi)` : deg < 0 ? ` (${sayi(-deg)} basamak geriledi)` : " (değişmedi)"
                }`
              : "sıra geçmişi yok",
          ],
          ["Haftanın puanı", s.haftaPuani != null ? sayi(s.haftaPuani) : null],
          ["Bugünkü sıra", s.sira != null ? `${sayi(s.sira)}. / ${sayi(s.takimSayisi)} takım` : null],
          ["Puan", s.puan != null ? `${sayi(s.puan)} (${sayi(s.oynanan)} maç)` : null],
          ["Bölge", s.bolge ? <Bolge ad={s.bolge} renk={s.bolgeRenk} /> : null],
        ]}
      />
    </Bolum>
  );
}

function FiksturBolumu({ f, cb }: { f: PremiumBultenFikstur; cb: boolean }) {
  const o = f.ozet;
  return (
    <Bolum
      anahtar="fikstur"
      baslik={BOLUM.fikstur}
      ek={o ? `${sayi(o.zor ?? 0)} zor · ${sayi(o.orta ?? 0)} orta · ${sayi(o.kolay ?? 0)} kolay · ${sayi(o.bilinmiyor ?? 0)} bilinmiyor` : undefined}
      cumle={f.yorum}
      cumleBekleniyor={cb}
    >
      <MacTablosu maclar={f.maclar ?? []} fikstur />
      <div className="muted" style={{ fontSize: 12 }}>
        Zorluk Elo beklentisinden (ev avantajıyla); beklentinin sayısı ne uygulamaya ne modele gider.
      </div>
    </Bolum>
  );
}

function YildizBolumu({ y, cb }: { y: PremiumBultenYildiz; cb: boolean }) {
  return (
    <Bolum anahtar="yildiz" baslik={BOLUM.yildiz} ek={y.puan != null ? `puan ${ondalik(y.puan, 2)}` : undefined} cumle={y.yorum} cumleBekleniyor={cb}>
      <Satirlar
        ogeler={[
          ["Oyuncu", `${y.ad ?? "?"}${y.oyuncuId != null ? ` (#${y.oyuncuId})` : ""}`],
          ["Dakika / gol / asist", `${sayi(y.dakika)} dk · ${sayi(y.gol)} gol · ${sayi(y.asist)} asist`],
          ["Maç", y.macId != null || y.rakip ? `${y.rakip ? `${y.rakip} maçı` : ""}${y.macId != null ? ` (#${y.macId})` : ""}` : null],
        ]}
      />
    </Bolum>
  );
}

/** Tanınmayan bölüm (sunucu yeni bölüm eklerse): alanları olduğu gibi. */
function BilinmeyenBolum({ anahtar, b, cb }: { anahtar: string; b: Record<string, unknown>; cb: boolean }) {
  const { yorum, ...alanlar } = b as { yorum?: string } & Record<string, unknown>;
  return (
    <Bolum anahtar={anahtar} baslik={BOLUM[anahtar] ?? anahtar} cumle={typeof yorum === "string" ? yorum : null} cumleBekleniyor={cb}>
      <pre style={{ margin: 0, fontSize: 12, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {JSON.stringify(alanlar, null, 2)}
      </pre>
    </Bolum>
  );
}

function BolumCiz({ anahtar, b, cb }: { anahtar: string; b: PremiumBrifingBolumleri; cb: boolean }) {
  switch (anahtar) {
    case "form":
      return b.form ? <FormBolumu f={b.form} cb={cb} /> : null;
    case "eksikler":
      return b.eksikler ? <EksiklerBolumu e={b.eksikler} cb={cb} /> : null;
    case "oyuncular":
      return b.oyuncular ? <OyuncularBolumu o={b.oyuncular} cb={cb} /> : null;
    case "hakem":
      return b.hakem ? <HakemBolumu h={b.hakem} cb={cb} /> : null;
    case "rakip":
      return b.rakip ? <RakipBolumu r={b.rakip} cb={cb} /> : null;
    case "durum":
      return b.durum ? <DurumBolumu d={b.durum} cb={cb} /> : null;
    case "sonuclar":
      return b.sonuclar ? <SonuclarBolumu s={b.sonuclar} cb={cb} /> : null;
    case "sans":
      return b.sans ? <SansBolumu s={b.sans} cb={cb} /> : null;
    case "seyir":
      return b.seyir ? <SeyirBolumu s={b.seyir} cb={cb} /> : null;
    case "fikstur":
      return b.fikstur ? <FiksturBolumu f={b.fikstur} cb={cb} /> : null;
    case "yildiz":
      return b.yildiz ? <YildizBolumu y={b.yildiz} cb={cb} /> : null;
    default: {
      const x = (b as Record<string, unknown>)[anahtar];
      return x && typeof x === "object" ? <BilinmeyenBolum anahtar={anahtar} b={x as Record<string, unknown>} cb={cb} /> : null;
    }
  }
}

function Kunye({ k, tur }: { k: PremiumBrifingKunye; tur: string }) {
  if (tur === "HAFTA") {
    const h = typeof k.hafta === "string" ? k.hafta : null;
    return (
      <div style={{ display: "grid", gap: 4 }} data-brifing-kunye>
        <div style={{ fontSize: 15 }}>
          <b>{k.takim?.ad ?? (k.takim?.id != null ? `Takım #${k.takim.id}` : "?")}</b>
          <span className="muted">{k.lig?.ad ? ` · ${k.lig.ad}` : ""}</span>
        </div>
        <div className="muted" style={{ fontSize: 13 }}>
          {h ? `${gunYaz(h)} – ${gunYaz(k.haftaSonu ?? gunEkle(h, 6))} haftası (Pazartesi – Pazar)` : "hafta ?"}
        </div>
      </div>
    );
  }
  const takim = k.takim?.ad ?? (k.takim?.id != null ? `Takım #${k.takim.id}` : "?");
  const rakip = k.rakip?.ad ?? (k.rakip?.id != null ? `Takım #${k.rakip.id}` : "?");
  const ev = k.ic === false ? rakip : takim;
  const dep = k.ic === false ? takim : rakip;
  return (
    <div style={{ display: "grid", gap: 4 }} data-brifing-kunye>
      <div style={{ fontSize: 15 }}>
        {k.ic === false ? (
          <>
            {ev} – <b>{dep}</b>
          </>
        ) : (
          <>
            <b>{ev}</b> – {dep}
          </>
        )}
        <span className="muted"> · brifing {takim} gözünden ({k.ic === false ? "deplasman" : k.ic ? "iç saha" : "?"})</span>
      </div>
      <div className="muted" style={{ fontSize: 13 }}>
        {k.lig?.ad ?? "lig ?"}
        {typeof k.hafta === "number" ? ` · ${k.hafta}. hafta` : ""}
        {k.asama ? ` · ${k.asama}` : ""}
        {k.baslama ? ` · başlama ${tarih(k.baslama)}` : ""}
        {k.macId != null ? ` · maç #${k.macId}` : ""}
      </div>
    </div>
  );
}

function IcerikGovdesi({ ic, tur }: { ic: PremiumBrifingIcerik; tur: string }) {
  const b = ic.bolumler ?? {};
  const sira = tur === "HAFTA" ? BULTEN_SIRASI : BRIFING_SIRASI;
  const anahtarlar = [...sira.filter((k) => k in b), ...Object.keys(b).filter((k) => !sira.includes(k))];
  const eksikler = Object.entries(ic.eksikler ?? {});
  // Hazır içerikte model her bölüme bir cümle yazar; yoksa düştü. Verisiz / hata satırının verisinde metin yok.
  const cb = !!ic.giris;
  return (
    <>
      <div style={{ display: "grid", gap: 6 }}>
        {ic.baslik ? (
          <div style={{ fontWeight: 600, fontSize: 14, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{ic.baslik}</span>
            {ic.baslikKaynagi === "KOD" && (
              <KodRozeti
                metin="kod başlığı"
                title="Modelin başlığı yazılmadı ya da kurallardan geçmediği için atıldı: başlık kodun."
              />
            )}
          </div>
        ) : (
          <div className="muted" style={{ fontSize: 13 }}>
            Başlık ve giriş yok: metin yazılmadı ya da yayınlanmadı (aşağıdaki bölümler kodun hesabı).
          </div>
        )}
        {ic.giris && (
          <div className="premium-soru-metin" data-brifing-giris>
            {ic.giris}
          </div>
        )}
        <div className="muted" style={{ fontSize: 12.5 }}>
          Sayılar ve etiketler kodun; başlık, giriş (kilitli yüzeyde görünen ilk paragraf) ve bölüm cümleleri modelin.
          Oran, olasılık ve tercih yok.
          {ic.uretildi ? ` · yazıldı ${tarih(ic.uretildi)}` : ""}
        </div>
      </div>
      {anahtarlar.length === 0 ? (
        <div className="muted">Hesaplanmış bölüm yok.</div>
      ) : (
        anahtarlar.map((k) => <BolumCiz key={k} anahtar={k} b={b} cb={cb} />)
      )}
      {eksikler.length > 0 && (
        <div style={{ display: "grid", gap: 6 }} data-brifing-eksikler>
          <div style={{ fontWeight: 600 }}>Yazılmayan bölümler</div>
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 2, fontSize: 13 }}>
            {eksikler.map(([k, g]) => (
              <li key={k}>
                <b>{BOLUM[k] ?? k}</b>: {g}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------- ayrıntı

type Islem =
  | { tur: "YENIDEN"; id: number; ad: string; satirTuru: string }
  | { tur: "GIZLE" | "GOSTER"; id: number; ad: string; satirTuru: string }
  | { tur: "URET"; icerik: PremiumBrifingTuru; takimId: number; macId: number | null; hafta: string | null; ad: string };

function islemMetni(i: Islem): { baslik: string; uyari: string; onay: string; tehlikeli?: boolean } {
  const bulten = i.tur === "URET" ? i.icerik === "HAFTA" : i.satirTuru === "HAFTA";
  const ad = bulten ? "bülteni" : "brifingi";
  switch (i.tur) {
    case "YENIDEN":
      return {
        baslik: bulten ? "Bülteni yeniden üret" : "Brifingi yeniden üret",
        uyari:
          "Bölümler kodla yeniden hesaplanır (maç ve takım verisi motordan yeniden okunur), başlık, giriş ve cümleler " +
          "yapay zekâyla yeniden yazılır (web araması yok). Hazır içerik yenisi yazılana kadar uygulamada kalır" +
          (bulten ? "." : "; maç bu arada başlarsa yenisi yayınlanmaz, eskisi kalır.") +
          " Hata vermiş ya da verisiz satır yeniden sıraya girer. Deneme deftere ve maliyete yazılır.",
        onay: "Üret",
      };
    case "GIZLE":
      return {
        baslik: bulten ? "Bülteni gizle" : "Brifingi gizle",
        uyari:
          `${bulten ? "Bülten" : "Brifing"} uygulamadan (liste, takım sayfası, ${bulten ? "bülten sayfası" : "sabah özeti"}) kalkar. ` +
          "Kayıt ve üretim defteri silinmez; istenince yeniden gösterilir.",
        onay: "Gizle",
        tehlikeli: true,
      };
    case "GOSTER":
      return {
        baslik: bulten ? "Bülteni göster" : "Brifingi göster",
        uyari: `${bulten ? "Bülten" : "Brifing"} (hazırsa) yeniden uygulamada görünür.`,
        onay: "Göster",
      };
    case "URET":
      return {
        baslik: bulten ? "Bülteni elle üret" : "Brifingi elle üret",
        uyari:
          (bulten
            ? "Takımın o haftası (boşsa son biten hafta) için bülten hazırlanır. "
            : "Takımın o maçı için brifing hazırlanır (takım maçta olmalı, maç başlamamış olmalı). ") +
          `Aynı satır varsa o ${ad} yeniden üretilir, yoksa yeni satır açılır (sebep Elle). Lig ve favori şartı ` +
          "aranmaz, günlük tavana bakılmaz (yeni satır açarsa sayılır). Uygun değilse api-1'in sebebi bu pencerede görünür.",
        onay: "Üret",
      };
  }
}

function BrifingDetayi({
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
  const [veri, setVeri] = useState<{ anahtar: string; d: PremiumBrifingDetayi } | null>(null);
  const [hata, setHata] = useState<{ anahtar: string; metin: string } | null>(null);
  const anahtar = `${id}|${surumDis}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${id}|${surumDis}`;
    apiPremiumBrifing(id).then(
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
  const r = d?.satir ?? null;
  const ad = r ? satirAdi(r) : `Brifing / bülten #${id}`;
  const konu = r ? satirKonusu(r) : `#${id}`;
  const kunye = d?.icerik?.kunye ?? d?.kunye ?? null;

  return (
    <div ref={pencere} className="modal-overlay" onClick={onKapat} data-brifing-ayrinti={id}>
      <div className="modal" style={{ maxWidth: 940 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="card-title" style={{ margin: 0, minWidth: 0, overflowWrap: "anywhere" }}>
            {r ? (r.tur === "HAFTA" ? "Pazartesi bülteni" : "Maç günü brifingi") : "Brifing / bülten"} · {konu}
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
          {!d || !r ? (
            !hataBu && <div className="muted">Yükleniyor…</div>
          ) : (
            <>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                {rozet(TUR, r.tur)}
                <DurumRozetleri r={r} />
                <SebepRozeti sebep={r.sebep} />
                <span className="muted" style={{ fontSize: 13 }}>
                  {r.lig ?? (r.ligId != null ? `Lig ${r.ligId}` : "lig ?")} · kayıt #{r.id} · takım #{r.takimId}
                  {r.macId != null ? ` · maç #${r.macId}` : ""}
                </span>
              </div>
              <div className="muted" style={{ fontSize: 13 }}>
                Toplam {dolar(r.toplamMaliyet ?? 0, 4)}
                {r.olusturuldu ? ` · açıldı ${tarih(r.olusturuldu)}` : ""}
                {r.uretildi ? ` · yazıldı ${tarih(r.uretildi)}` : ""}
                {r.deneme > 0 ? ` · ${sayi(r.deneme)} başarısız deneme` : ""}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={r.durum === "ISLENIYOR"}
                  title={r.durum === "ISLENIYOR" ? "Şu an hazırlanıyor" : undefined}
                  onClick={() => onIslem({ tur: "YENIDEN", id: r.id, ad, satirTuru: r.tur })}
                >
                  Yeniden üret
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => onIslem({ tur: r.gizli ? "GOSTER" : "GIZLE", id: r.id, ad, satirTuru: r.tur })}
                >
                  {r.gizli ? "Göster" : "Gizle"}
                </button>
              </div>
              {r.durum === "VERISIZ" && (
                <div className="alert alert-info">
                  Verisiz{r.hata ? `: ${r.hata}` : ""}. Uygulamada görünmez, günlük tavana sayılmaz
                  {r.tur === "MAC"
                    ? "; model çağrıldıysa (cevaptan önce maç başladıysa) harcanan deftere yazılır."
                    : "."}{" "}
                  Veri gelirse &quot;Yeniden üret&quot; ile yeniden denenir.
                </div>
              )}
              {(r.durum === "BEKLIYOR" || r.durum === "ISLENIYOR") && (
                <div className="alert alert-info">
                  {r.durum === "ISLENIYOR" ? "Şu an hazırlanıyor." : "Üreticinin sırasında."} Uygulamada
                  &quot;hazırlanıyor&quot; görünür.
                </div>
              )}
              {r.hata && r.durum !== "VERISIZ" && <div className="alert alert-error">Son hata: {r.hata}</div>}
              {r.gizli && (
                <div className="alert alert-warning">
                  Gizli: {r.tur === "HAFTA" ? "bülten" : "brifing"} uygulamada görünmüyor.
                </div>
              )}

              {kunye && <Kunye k={kunye} tur={r.tur} />}

              {d.icerik ? (
                <IcerikGovdesi ic={d.icerik} tur={r.tur} />
              ) : (
                <div className="muted">Bu satırın içeriği henüz hesaplanmadı.</div>
              )}

              <Bolum anahtar="defter" baslik="Üretim defteri">
                {d.defter.length === 0 ? (
                  <div className="muted" style={{ fontSize: 13 }}>
                    Kayıt yok (model hiç çağrılmadı).
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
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
                            <td style={{ whiteSpace: "nowrap" }}>
                              {tarih(u.zaman)}
                              {u.tur && <div className="cell-sub">{u.tur === "BULTEN" ? "bülten" : u.tur === "BRIFING" ? "brifing" : u.tur}</div>}
                            </td>
                            <td>
                              {u.sebep ? SEBEP[u.sebep] ?? u.sebep : "—"}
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
                            <td style={{ textAlign: "right" }}>
                              {u.girdiToken != null ? `${u.girdiToken} / ${u.ciktiToken ?? "?"}` : "—"}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {u.sureMs != null
                                ? `${(u.sureMs / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn`
                                : "—"}
                            </td>
                            <td style={{ textAlign: "right" }}>{dolar(u.maliyet, 4)}</td>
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

// --------------------------------------------------------------- sekme

type Istek = {
  tur: PremiumBrifingTurSuzgeci;
  durum: PremiumBrifingSuzgeci;
  q: string;
  surum: number;
  boyut: number;
};

type Veri = {
  anahtar: string;
  sayilar: PremiumBrifingListesi["sayilar"];
  satirlar: PremiumBrifingSatiri[];
  sonraki?: number;
};

function istekAnahtari(i: Istek): string {
  return `${i.tur}|${i.durum}|${i.q}|${i.surum}|${i.boyut}`;
}

export default function BrifinglerSekmesi({ baslangicHafta = null }: { baslangicHafta?: string | null }) {
  const [istek, setIstek] = useState<Istek>({
    tur: baslangicHafta ? "HAFTA" : "TUMU",
    durum: "TUMU",
    q: "",
    surum: 0,
    boyut: BOYUT,
  });
  // Bildirimler sekmesindeki "Bülten · <hafta>" bağlantısından gelen hafta: yüklenen bültenler o haftaya süzülür.
  const [hafta, setHafta] = useState<string | null>(baslangicHafta);
  const [veri, setVeri] = useState<Veri | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  // Eski api-1 (V119 yok): sekmenin geri kalanı çizilmez.
  const [eskiSunucu, setEskiSunucu] = useState(false);
  const [devamHata, setDevamHata] = useState<string | null>(null);
  const [devamYukleniyor, setDevamYukleniyor] = useState(false);
  const [bilgi, setBilgi] = useState<{ metin: string; id?: number } | null>(null);
  const [acik, setAcik] = useState<number | null>(null);
  const [islem, setIslem] = useState<Islem | null>(null);
  const [arama, setArama] = useState("");
  const [uretTuru, setUretTuru] = useState<PremiumBrifingTuru>("MAC");
  const [takimGirdi, setTakimGirdi] = useState("");
  const [macGirdi, setMacGirdi] = useState("");
  const [haftaGirdi, setHaftaGirdi] = useState("");
  const [uretHata, setUretHata] = useState<string | null>(null);
  // Üretimden sonraki gecikmeli tazeleme; sekme kapanınca iptal.
  const zamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Bildirimden gelindiyse ilk yüklemede hafta kutusu görünür yere kaydırılır (bağlantı sayfanın altında kalıyor).
  const kok = useRef<HTMLDivElement | null>(null);
  const haftaKutusu = useRef<HTMLDivElement | null>(null);
  const haftayaKaydir = useRef(!!baslangicHafta);

  const anahtar = istekAnahtari(istek);

  useEffect(() => {
    let iptal = false;
    const istenen = istekAnahtari(istek);
    apiPremiumBrifingler({ tur: istek.tur, durum: istek.durum, q: istek.q || null, boyut: istek.boyut }).then(
      (l) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, sayilar: l.sayilar, satirlar: l.satirlar, sonraki: l.sonraki });
        setHata(null);
        setEskiSunucu(false);
        setDevamHata(null);
      },
      (e) => {
        if (iptal) return;
        setHata(okumaHatasi(e, "Brifing ve bülten", "V119"));
        setEskiSunucu(e instanceof ApiError && e.status === 404);
      },
    );
    return () => {
      iptal = true;
    };
  }, [istek]);

  useEffect(
    () => () => {
      if (zamanlayici.current) clearTimeout(zamanlayici.current);
    },
    [],
  );

  // Üstteki ayar kartı listeden sonra yüklenip içeriği aşağı itebilir: ilk 3 sn sekme büyüdükçe kutu yeniden
  // görünür yere alınır; kullanıcı kaydırır ya da tuşa basarsa bırakılır.
  useEffect(() => {
    if (!haftayaKaydir.current || !veri) return;
    const kutu = haftaKutusu.current;
    const govde = kok.current;
    if (!kutu || !govde) return;
    haftayaKaydir.current = false;
    kutu.scrollIntoView({ block: "center" });
    let bitti = false;
    const gozlem = new ResizeObserver(() => {
      if (!bitti) kutu.scrollIntoView({ block: "center" });
    });
    const birak = () => {
      if (bitti) return;
      bitti = true;
      gozlem.disconnect();
      clearTimeout(sure);
      window.removeEventListener("wheel", birak);
      window.removeEventListener("touchstart", birak);
      window.removeEventListener("keydown", birak);
    };
    const sure = setTimeout(birak, 3000);
    gozlem.observe(govde);
    window.addEventListener("wheel", birak, { passive: true });
    window.addEventListener("touchstart", birak, { passive: true });
    window.addEventListener("keydown", birak);
    return birak;
  }, [veri]);

  /** Aynı süzgeçle yeniden yükle; "Daha fazla" ile açılan satırlar (100'e kadar) yerinde kalsın. */
  function tazele() {
    const yuklu = veri?.satirlar.length ?? 0;
    setIstek((i) => ({ ...i, surum: i.surum + 1, boyut: Math.min(100, Math.max(BOYUT, yuklu)) }));
  }

  function sonraTazele() {
    if (zamanlayici.current) clearTimeout(zamanlayici.current);
    zamanlayici.current = setTimeout(tazele, 4000);
  }

  async function dahaFazla() {
    if (!veri?.sonraki) return;
    const istenen = veri.anahtar;
    setDevamYukleniyor(true);
    setDevamHata(null);
    try {
      const l = await apiPremiumBrifingler({
        tur: istek.tur,
        durum: istek.durum,
        q: istek.q || null,
        oncesi: veri.sonraki,
        boyut: BOYUT,
      });
      // Bu arada süzgeç değiştiyse (başka anahtar) eski sorgunun devamı eklenmez.
      setVeri((v) =>
        v && v.anahtar === istenen
          ? {
              anahtar: v.anahtar,
              sayilar: l.sayilar,
              satirlar: [...v.satirlar, ...l.satirlar.filter((s) => !v.satirlar.some((x) => x.id === s.id))],
              sonraki: l.sonraki,
            }
          : v,
      );
    } catch (e) {
      setDevamHata(hataMetni(e));
    } finally {
      setDevamYukleniyor(false);
    }
  }

  async function uygula(i: Islem, gerekce: string) {
    if (i.tur === "URET") {
      const y = await apiPremiumBrifingUret({
        tur: i.icerik,
        takimId: i.takimId,
        macId: i.macId,
        hafta: i.hafta,
        reason: gerekce,
      });
      setBilgi({
        metin: `${i.ad}: ${y?.mesaj ?? "Sıraya alındı."} Kayıt #${y.id} ${
          y.yeni === false ? "(var olan satır yeniden üretiliyor)" : "(yeni satır)"
        }; birkaç saniye içinde yazılır, liste kendiliğinden tazelenir.`,
        id: y.id,
      });
      setIslem(null);
      setTakimGirdi("");
      setMacGirdi("");
      setHaftaGirdi("");
      tazele();
      sonraTazele();
    } else if (i.tur === "YENIDEN") {
      const y = await apiPremiumBrifingYeniden(i.id, gerekce);
      setBilgi({
        metin: `${i.ad}: ${y?.mesaj ?? "Sıraya alındı."} Birkaç saniye içinde yazılır; liste kendiliğinden tazelenir.`,
        id: i.id,
      });
      setIslem(null);
      tazele();
      sonraTazele();
    } else {
      const gizli = i.tur === "GIZLE";
      const satir = await apiPremiumBrifingGizle(i.id, gizli, gerekce);
      setBilgi({ metin: gizli ? `${i.ad}: gizlendi.` : `${i.ad}: yeniden görünür.` });
      setIslem(null);
      // Satır yerinde güncellenir (sayaçlar tazelemeyle).
      setVeri((v) => (v ? { ...v, satirlar: v.satirlar.map((s) => (s.id === satir.id ? satir : s)) } : v));
      tazele();
    }
  }

  function elleUret() {
    const t = takimGirdi.trim();
    const m = macGirdi.trim();
    const h = haftaGirdi.trim();
    if (!/^\d{1,12}$/.test(t)) {
      setUretHata("Takım kimliği yalnız rakam olmalı.");
      return;
    }
    if (uretTuru === "MAC" && !/^\d{1,12}$/.test(m)) {
      setUretHata("Maç kimliği yalnız rakam olmalı.");
      return;
    }
    if (uretTuru === "HAFTA" && h && !pazartesiMi(h)) {
      setUretHata("Hafta bir Pazartesi olmalı (boş bırakılırsa son biten hafta).");
      return;
    }
    setUretHata(null);
    setBilgi(null);
    setIslem({
      tur: "URET",
      icerik: uretTuru,
      takimId: Number(t),
      macId: uretTuru === "MAC" ? Number(m) : null,
      hafta: uretTuru === "HAFTA" && h ? h : null,
      ad:
        uretTuru === "MAC"
          ? `Takım #${t}, maç #${m} brifingi`
          : `Takım #${t}, ${h ? haftaAdi(h) : "son biten hafta"} bülteni`,
    });
  }

  function ara(q: string) {
    setIstek((i) => ({ ...i, q: q.trim().slice(0, 60), surum: i.surum + 1, boyut: BOYUT }));
  }

  const bayat = !!veri && veri.anahtar !== anahtar;
  const s = veri?.sayilar ?? null;
  const metin = islem ? islemMetni(islem) : null;
  const islemKonusu = islem ? (islem.tur === "URET" ? islem.ad : `${islem.ad} (#${islem.id})`) : "";
  // Hafta süzgeci yalnız yüklenen satırlar üstünde (sunucu listesinde hafta süzgeci yok).
  const gorunen = veri
    ? hafta
      ? veri.satirlar.filter((r) => r.tur === "HAFTA" && r.hafta === hafta)
      : veri.satirlar
    : [];

  if (eskiSunucu) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <div className="alert alert-warning" data-brifing-eski>
          {hata}
        </div>
      </div>
    );
  }

  // minmax(0, 1fr): geniş tablo ızgarayı (ve sayfayı) genişletmesin, kendi kutusunda kaysın.
  return (
    <div ref={kok} style={{ display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <TeleskorAyarlarClient anahtarlar={AYARLAR} baslik="Maç günü brifingi ve Pazartesi bülteni" />
      <div
        className="card card-pad"
        style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
        data-brifing-bilgi
      >
        <div className="muted" style={{ fontSize: 12.5, flex: "1 1 320px", minWidth: 0 }}>
          Premium üyelerin favori takımları (ve brifing liglerinin takımları) için iki içerik. Maç günü brifingi: maçtan
          önce form, sakat ve cezalılar, dikkat edilecek oyuncular, hakem, rakibin zayıf yanları, puan durumu; sabah
          özetinde &quot;brifingin hazır&quot; satırı. Pazartesi bülteni: geçen haftanın sonuçları, xG&apos;ye göre şans
          payı, puan durumu seyri, sıradaki maçların zorluğu, haftanın oyuncusu; Pazartesi 05:00-12:00 arasında
          hazırlanır, bildirimi 09:00-21:59 arasında. Sayılar ve etiketler kodla, başlık ve cümleler yapay zekâyla (web
          araması yok); oran, olasılık ve tercih yok. Herkes aynısını okur.
        </div>
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={tazele}>
          Yenile
        </button>
      </div>
      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && (
        <div className="alert alert-success" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ flex: "1 1 260px", minWidth: 0 }}>{bilgi.metin}</span>
          {bilgi.id != null && (
            <button className="btn btn-ghost btn-sm" onClick={() => setAcik(bilgi.id ?? null)}>
              Ayrıntıyı aç
            </button>
          )}
        </div>
      )}

      {s && (
        <div className={`stat-grid${kutuSinifi(9)}`} data-brifing-sayilar>
          <Kutu
            baslik="Bugün açılan"
            deger={`${sayi(s.bugunAcilan)} / ${sayi(s.tavan)}`}
            ipucu="günlük tavan (iki tür birlikte) · Türkiye günü (verisiz sayılmaz)"
          />
          <Kutu baslik="Bugün açılan brifing" deger={sayi(s.bugunBrifing)} ipucu="maç günü brifingi (verisiz sayılmaz)" />
          <Kutu baslik="Bugün açılan bülten" deger={sayi(s.bugunBulten)} ipucu="Pazartesi bülteni (verisiz sayılmaz)" />
          <Kutu baslik="Bugün hazır" deger={sayi(s.bugunHazir)} ipucu="bugün yazılan" />
          <Kutu baslik="Hazır" deger={sayi(s.hazir)} ipucu="uygulamada görünen (gizli hariç)" />
          <Kutu baslik="Bekliyor" deger={sayi(s.bekliyor)} ipucu="sırada, hazırlanıyor ya da yeniden üretilecek" />
          <Kutu baslik="Hata" deger={sayi(s.hata)} ipucu="30 dk sonra yeniden denenir (en çok 3)" />
          <Kutu baslik="Verisiz" deger={sayi(s.verisiz)} ipucu="maç başladı / oynanmayacak ya da veri yok" />
          <Kutu baslik="Gizli" deger={sayi(s.gizli)} ipucu="uygulamada yok" />
        </div>
      )}

      <form
        className="card card-pad"
        style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
        onSubmit={(e) => {
          e.preventDefault();
          elleUret();
        }}
        data-brifing-elle
      >
        <div style={{ fontWeight: 600, fontSize: 13.5 }}>Elle üret</div>
        <select
          className="select"
          aria-label="Ne üretilsin"
          value={uretTuru}
          onChange={(e) => {
            setUretTuru(e.target.value as PremiumBrifingTuru);
            setUretHata(null);
          }}
          style={{ width: "auto" }}
        >
          <option value="MAC">Maç günü brifingi</option>
          <option value="HAFTA">Pazartesi bülteni</option>
        </select>
        <input
          className="input"
          inputMode="numeric"
          aria-label="Takım kimliği"
          placeholder="Takım kimliği"
          value={takimGirdi}
          onChange={(e) => setTakimGirdi(e.target.value)}
          style={{ width: 140 }}
        />
        {uretTuru === "MAC" ? (
          <input
            className="input"
            inputMode="numeric"
            aria-label="Maç kimliği"
            placeholder="Maç kimliği"
            value={macGirdi}
            onChange={(e) => setMacGirdi(e.target.value)}
            style={{ width: 140 }}
          />
        ) : (
          <input
            className="input"
            type="date"
            aria-label="Hafta (Pazartesi; boşsa son biten hafta)"
            title="Haftanın Pazartesisi; boş bırakılırsa son biten hafta"
            value={haftaGirdi}
            onChange={(e) => setHaftaGirdi(e.target.value)}
            style={{ width: 170 }}
          />
        )}
        <button type="submit" className="btn btn-ghost btn-sm">
          Üret
        </button>
        <span className="muted" style={{ fontSize: 12.5, flex: "1 1 260px", minWidth: 0 }}>
          {uretTuru === "MAC"
            ? "Takım maçta olmalı ve maç başlamamış olmalı."
            : "Hafta Pazartesi; boşsa son biten hafta. Yalnız futbol takımı."}{" "}
          Lig ve favori şartı aranmaz, günlük tavana bakılmaz.
        </span>
        {uretHata && (
          <span style={{ color: "var(--danger)", fontSize: 13 }} role="alert">
            {uretHata}
          </span>
        )}
      </form>

      <div className="card card-pad" aria-busy={bayat} style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }} data-brifing-tur>
          {TUR_SUZGECLERI.map((f) => (
            <button
              key={f.kod}
              className={`btn btn-sm ${istek.tur === f.kod ? "btn-primary" : "btn-ghost"}`}
              aria-pressed={istek.tur === f.kod}
              onClick={() => {
                if (f.kod !== "HAFTA") setHafta(null);
                setIstek((i) => ({ ...i, tur: f.kod, surum: i.surum + 1, boyut: BOYUT }));
              }}
            >
              {f.ad}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }} data-brifing-durum>
          {SUZGECLER.map((f) => (
            <button
              key={f.kod}
              className={`btn btn-sm ${istek.durum === f.kod ? "btn-primary" : "btn-ghost"}`}
              aria-pressed={istek.durum === f.kod}
              onClick={() => setIstek((i) => ({ ...i, durum: f.kod, surum: i.surum + 1, boyut: BOYUT }))}
            >
              {f.ad}
            </button>
          ))}
        </div>
        {hafta && (
          <div
            ref={haftaKutusu}
            className="alert alert-info"
            style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}
            data-brifing-hafta={hafta}
          >
            <span style={{ flex: "1 1 260px", minWidth: 0 }}>
              Yalnız {haftaAdi(hafta)} bültenleri (bildirimden açıldı; yüklenen satırların içinden süzülür
              {veri?.sonraki != null ? ", eskileri için \"Daha fazla\"" : ""}).
            </span>
            <button className="btn btn-ghost btn-sm" onClick={() => setHafta(null)}>
              Hafta süzgecini kaldır
            </button>
          </div>
        )}
        <form
          style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            ara(arama);
          }}
        >
          <input
            className="input"
            type="search"
            aria-label="Takım ya da rakip ara"
            placeholder="Takım ya da rakip adı"
            maxLength={60}
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            style={{ flex: "1 1 220px", minWidth: 0, maxWidth: 320 }}
          />
          <button type="submit" className="btn btn-ghost btn-sm">
            Ara
          </button>
          {istek.q && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setArama("");
                ara("");
              }}
            >
              Aramayı temizle
            </button>
          )}
          {veri && (
            <span className="muted" style={{ marginLeft: "auto", fontSize: 12.5 }}>
              {hafta ? `${sayi(gorunen.length)} / ` : ""}
              {sayi(veri.satirlar.length)} satır{veri.sonraki ? " (devamı var)" : ""}
              {istek.q ? ` · "${istek.q}"` : ""} · en yeni önce
            </span>
          )}
        </form>
        {!veri ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : gorunen.length === 0 ? (
          <div className="muted">
            {bayat
              ? "Yükleniyor…"
              : hafta
                ? "Yüklenen satırlarda bu haftanın bülteni yok."
                : istek.q
                  ? "Bu aramada brifing ya da bülten yok."
                  : "Bu süzgeçte brifing ya da bülten yok."}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Takım</th>
                  <th>Maç / hafta</th>
                  <th>Tür</th>
                  <th>Sebep</th>
                  <th>Durum</th>
                  <th style={{ textAlign: "right" }}>Maliyet</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {gorunen.map((r) => {
                  const ad = satirAdi(r);
                  return (
                    <tr key={r.id} data-brifing-satiri={r.id}>
                      <td style={{ minWidth: 130 }}>
                        <div className="cell-title">{r.takim ?? `Takım #${r.takimId}`}</div>
                        <div className="cell-sub">
                          #{r.takimId} · kayıt #{r.id}
                        </div>
                      </td>
                      <td style={{ minWidth: 220 }}>
                        {r.tur === "HAFTA" ? (
                          <div>{r.hafta ? haftaAdi(r.hafta) : "—"}</div>
                        ) : (
                          <div>
                            <span className="muted">Rakip </span>
                            {r.rakip ?? (r.rakipId != null ? `Takım #${r.rakipId}` : "?")}
                            <span className="muted"> · maç #{r.macId ?? "?"}</span>
                          </div>
                        )}
                        <div className="cell-sub">
                          {r.lig ?? (r.ligId != null ? `Lig ${r.ligId}` : "—")}
                          {r.baslama ? ` · ${tarih(r.baslama)}` : ""}
                        </div>
                        {r.baslik && (
                          <div className="cell-sub" style={{ maxWidth: 340, overflowWrap: "anywhere" }}>
                            {r.baslik}
                          </div>
                        )}
                      </td>
                      <td>{rozet(TUR, r.tur)}</td>
                      <td>
                        <SebepRozeti sebep={r.sebep} />
                      </td>
                      <td>
                        <DurumRozetleri r={r} />
                        {r.hata && (
                          <div
                            className="cell-sub"
                            style={{ color: r.durum === "VERISIZ" ? undefined : "var(--danger)", maxWidth: 240 }}
                          >
                            {r.hata}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>{dolar(r.toplamMaliyet ?? 0, 4)}</td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => setAcik(r.id)}>
                            Ayrıntı
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setBilgi(null);
                              setIslem({ tur: r.gizli ? "GOSTER" : "GIZLE", id: r.id, ad, satirTuru: r.tur });
                            }}
                          >
                            {r.gizli ? "Göster" : "Gizle"}
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            disabled={r.durum === "ISLENIYOR"}
                            title={r.durum === "ISLENIYOR" ? "Şu an hazırlanıyor" : undefined}
                            onClick={() => {
                              setBilgi(null);
                              setIslem({ tur: "YENIDEN", id: r.id, ad, satirTuru: r.tur });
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
        {veri?.sonraki != null && (
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10, flexWrap: "wrap" }}>
            <button className="btn btn-ghost btn-sm" disabled={devamYukleniyor || bayat} onClick={() => void dahaFazla()}>
              {devamYukleniyor ? "Yükleniyor…" : "Daha fazla"}
            </button>
            {devamHata && (
              <span style={{ color: "var(--danger)", fontSize: 13 }} role="alert">
                {devamHata}
              </span>
            )}
          </div>
        )}
      </div>

      {acik != null && (
        <BrifingDetayi
          id={acik}
          surumDis={istek.surum}
          onKapat={() => setAcik(null)}
          onIslem={(i) => {
            setBilgi(null);
            setIslem(i);
          }}
        />
      )}
      {islem && metin && (
        <TeleskorOnayModal
          baslik={metin.baslik}
          uyari={`${islemKonusu}: ${metin.uyari}`}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu={islem.tur === "URET" ? "Örn. Derbi öncesi elle istendi" : "Örn. Maç verisi düzeldi"}
          azamiUzunluk={300}
          enAzUzunluk={3}
          tehlikeli={metin.tehlikeli}
          onayMetni={metin.onay}
          onKapat={() => setIslem(null)}
          onOnayla={(g) => uygula(islem, g)}
        />
      )}
    </div>
  );
}
