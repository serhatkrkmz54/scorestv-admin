"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ApiError,
  apiPremiumOyuncuRaporlari,
  apiPremiumOyuncuRaporu,
  apiPremiumOyuncuRaporuGizle,
  apiPremiumOyuncuRaporuUret,
  apiPremiumOyuncuRaporuYeniden,
} from "@/lib/api-client";
import type {
  PremiumOyuncuRaporu,
  PremiumOyuncuRaporuBasarilar,
  PremiumOyuncuRaporuBolumleri,
  PremiumOyuncuRaporuDeger,
  PremiumOyuncuRaporuDetayi,
  PremiumOyuncuRaporuForm,
  PremiumOyuncuRaporuKalem,
  PremiumOyuncuRaporuKariyer,
  PremiumOyuncuRaporuKunye,
  PremiumOyuncuRaporuListesi,
  PremiumOyuncuRaporuMevkiProfili,
  PremiumOyuncuRaporuSahadaKalma,
  PremiumOyuncuRaporuSatiri,
  PremiumOyuncuRaporuSuzgeci,
  PremiumOyuncuRaporuTakim,
  PremiumOyuncuRaporuYetenek,
  UygulamaAyari,
} from "@/lib/types";
import { useEscIleKapat } from "@/lib/esc-kapat";
import TeleskorOnayModal from "../TeleskorOnayModal";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { Kutu, dolar, hataMetni, kutuSinifi, okumaHatasi, sayi, tarih } from "./ortak";

/**
 * OYUNCU SCOUT RAPORU (api-1 V120, `GET /admin/premium/oyuncu-raporlari`; sözleşme
 * `PREMIUM-GENISLEME-SOZLESME.md` 12).
 *
 * <p>Oyuncu sayfasının scout raporu: oyuncu başına TEK rapor, herkes aynısını okur. Kimin okuyabildiği panel ayarı
 * `premium_oyuncu_raporu_erisim` (16 Aralık 2026; sözleşme 12m): ABONE (varsayılan, yalnız Premium — rapor yapay zekâ
 * kullandığı için Premium'da kaldı, Serhat), UYELER (ücretsiz, giriş ister), HERKES (ücretsiz, giriş gerekmez; web
 * sitesinin oyuncu sayfası da yalnız bu kipte gösterir). Sekmenin tanıtım metni bu kipe göre çizilir. İlk isteyen satırı açar ("hazırlanıyor"), işleyici yazar; oyuncu yeni bir resmî maç oynayınca ya da içerik tazelik süresinden
 * eskiyse (en az yenileme aralığı dolunca) ilk istekte yenilenir. Sayılar ve etiketler KODLA (mevki havuzuna göre
 * güçlü ve zayıf yanlar, son 10 resmî maçın puan eğilimi, yetenek değişimi, değer seyri ve zirve, sahada kalma,
 * kariyer, başarılar), başlık, giriş ve bölüm başına tek cümle yapay zekâyla; yargı, tıbbi tahmin, bahis dili,
 * veride olmayan sayı ve etiketle çelişen cümle sunucuda atılır.
 *
 * <p>Tepede özelliğin panel ayarları (erişim kipi en üstte, hemen altında yalnız Herkes kipinde anlamlı ziyaretçi günlük
 * payı, beş ayar + maç analiziyle ortak model) ve sayaçlar (bugünkü tetik / günlük
 * tavan); durum süzgeci, oyuncu ya da takım adı araması, İMLEÇLİ liste ("Daha fazla"); "Ayrıntı" penceresi (künye,
 * başlık — kodun başlığıysa rozet —, giriş, bölümler ve kodun etiketleri, bölüm cümleleri ya da "cümle yok",
 * yazılmayan bölümlerin gerekçesi, üretim defteri); gerekçeli "Gizle" / "Göster", "Yeniden üret" ve oyuncu
 * kimliğiyle elle üretim.
 *
 * <p>Kural api-1'de: elle üretim günlük tavana bakmaz (tetiği sayılır), yalnız futbolcu (400), oyuncu motorda yoksa
 * 404, özellik panelde kapalıysa, Claude anahtarı yoksa ya da rapor şu an üretiliyorsa 409 — mesaj pencerede olduğu
 * gibi. HAZIR raporun içeriği yenisi yazılana kadar uygulamada kalır. Her işlem denetime geçer
 * (`PREMIUM_OYUNCU_RAPORU_YONETILDI`, konu `premium-oyuncu:{id}`); rapor metni kayda girmez.
 */

const BOYUT = 50;

/** Erişim kipinin ayar anahtarı (ayar kartının en üstünde; tanıtım metni ona göre). */
const ERISIM = "premium_oyuncu_raporu_erisim";

const AYARLAR = [
  ERISIM,
  // Ziyaretçilerin günlük rapor açma payı: yalnız HERKES kipinde anlamlı (satırda not + kip başka ise "şu an etkisiz").
  "premium_oyuncu_raporu_ziyaretci_gunluk",
  "premium_oyuncu_raporu_acik",
  "premium_oyuncu_raporu_gunluk_tavan",
  "premium_oyuncu_raporu_tazelik_gun",
  "premium_oyuncu_raporu_en_az_saat",
  "premium_oyuncu_raporu_kisi_saatlik",
  "premium_canli_model",
];

const SUZGECLER: { kod: PremiumOyuncuRaporuSuzgeci; ad: string }[] = [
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
    aciklama: "raporun özü (mevki profili, form, yetenek, değer) için veri yok; model çağrılmadı",
  },
};

const SEBEP: Record<string, string> = {
  ISTEK: "İstek",
  YENILEME: "Yenileme",
  ELLE: "Elle",
};

// Geçmişi anlatır: satır hangi kipte açıldıysa açılsın doğru kalsın diye kipe bağlı değil (ziyaretçinin tetiği de
// kullanıcısız; yöneticinin işi yalnız ELLE).
const SEBEP_ACIKLAMASI: Record<string, string> = {
  ISTEK: "raporu okuyan biri (ziyaretçi ya da üye; panel değil) ilk kez istedi",
  YENILEME:
    "oyuncu yeni bir resmî maç oynadı ya da içerik tazelik süresinden eskidi; raporu okuyan birinin (ziyaretçi ya da " +
    "üye) isteğiyle yenilendi",
  ELLE: "panelden elle istendi",
};

/** Erişim kipi (`premium_oyuncu_raporu_erisim`). */
type Kip = "HERKES" | "UYELER" | "ABONE";

/**
 * Ayar listesinden kip: tanınmayan ya da boş değer ABONE (sunucunun kuralı, `PremiumAyari.oyuncuRaporuKipi`;
 * varsayılan Yalnız Premium); ayar hiç yoksa da ABONE (api-1 16 Aralık'tan eski — o sürümde rapor yalnız Premium'du).
 */
function kipOku(ayarlar: UygulamaAyari[]): Kip {
  const a = ayarlar.find((x) => x.anahtar === ERISIM);
  const d = (a?.deger ?? "").trim().toUpperCase();
  return d === "HERKES" || d === "UYELER" ? d : "ABONE";
}

/** Tanıtım kartının kipe bağlı parçaları (kip okunmadan nötr). */
function kipMetni(kip: Kip | null): { ne: string; kim: string; son: string } {
  switch (kip) {
    case "HERKES":
      return {
        ne:
          "Oyuncu sayfasının ücretsiz scout raporu (giriş gerekmez; web sitesinin oyuncu sayfası da gösterir; yalnız " +
          "futbolcu)",
        kim:
          "ilk okuyan (ziyaretçi ya da üye) açar. Ziyaretçinin yeni rapor açtırması ya da yenilettirmesi IP başına " +
          'saatte "kişi başı saatlik tetikleme" kadar, bütün ziyaretçiler için günde "ziyaretçi günlük payı" kadar',

        son: "Bildirim yok.",
      };
    case "UYELER":
      return {
        ne: "Oyuncu sayfasının ücretsiz scout raporu (giriş yapan her üye okur, ziyaretçiye giriş ister; yalnız futbolcu)",
        kim: "ilk isteyen üye açar",
        son: "Bildirim yok.",
      };
    case "ABONE":
      return {
        ne: "Oyuncu sayfasının Premium raporu (yalnız Premium üyeler okur; yalnız futbolcu)",
        kim: "ilk isteyen Premium üye açar",
        son: "Bildirim yok, ücretsiz hak açmaz.",
      };
    default:
      return { ne: "Oyuncu sayfasının scout raporu (yalnız futbolcu)", kim: "ilk isteyen açar", son: "Bildirim yok." };
  }
}

/** Bölümlerin adı ve sözleşmenin sırası (eksikler ve model cümlesi aynı anahtarla). */
const BOLUM: Record<string, string> = {
  mevkiProfili: "Mevki profili",
  form: "Form",
  yetenek: "Yetenek kartı",
  deger: "Piyasa değeri",
  sahadaKalma: "Sahada kalma",
  kariyer: "Kariyer",
  basarilar: "Başarılar",
};

const BOLUM_SIRASI = ["mevkiProfili", "form", "yetenek", "deger", "sahadaKalma", "kariyer", "basarilar"];

/** Modelin cümle yazmadığı bölüm (sunucu kuralı): başarılarda "cümle yok" rozeti çizilmez. */
const CUMLESIZ_BOLUM = new Set(["basarilar"]);

const EGILIM: Record<string, Rozet> = {
  YUKSELIS: { sinif: "badge badge-published", ad: "Yükselişte", aciklama: "son 5 maçın puanı önceki 5'ten en az 0,3 yüksek" },
  DURAGAN: { sinif: "badge badge-info", ad: "Durağan" },
  DUSUS: { sinif: "badge badge-flag", ad: "Düşüşte", aciklama: "son 5 maçın puanı önceki 5'ten en az 0,3 düşük" },
  BILINMIYOR: {
    sinif: "badge badge-draft",
    ad: "Eğilim yok",
    aciklama: "yarılardan birinde 3'ten az puanlı maç (puan yalnız 20 dakika ve üstü oynanan maçta sayılır)",
  },
};

const YETENEK_YONU: Record<string, Rozet> = {
  ARTIS: { sinif: "badge badge-published", ad: "Arttı", aciklama: "genel puan en az 2 arttı" },
  SABIT: { sinif: "badge badge-info", ad: "Sabit" },
  DUSUS: { sinif: "badge badge-flag", ad: "Düştü", aciklama: "genel puan en az 2 düştü" },
  BILINMIYOR: { sinif: "badge badge-draft", ad: "Değişim yok", aciklama: "yetenek geçmişinde tek görüntü var" },
};

const SEYIR: Record<string, Rozet> = {
  YUKSELIYOR: { sinif: "badge badge-published", ad: "Yükseliyor", aciklama: "12 ayda %15 ve üstü artış" },
  SABIT: { sinif: "badge badge-info", ad: "Sabit" },
  DUSUYOR: { sinif: "badge badge-flag", ad: "Düşüyor", aciklama: "12 ayda %15 ve üstü düşüş" },
  BILINMIYOR: {
    sinif: "badge badge-draft",
    ad: "Seyir yok",
    aciklama: "son değer kaydı 12 aydan eski ya da 12 ay önceki değer yok",
  },
};

const SONUC: Record<string, Rozet> = {
  G: { sinif: "badge badge-published", ad: "G" },
  B: { sinif: "badge badge-info", ad: "B" },
  M: { sinif: "badge badge-flag", ad: "M" },
};

const ODUL_TURU: Record<string, string> = {
  SAMPIYONLUK: "Şampiyonluk",
  BIREYSEL: "Bireysel",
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

/** "32 M €", "450 bin €". */
function para(n: number | null | undefined, birim?: string | null): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  const v = Number(n);
  const b = birim ? ` ${birim}` : "";
  if (Math.abs(v) >= 1_000_000) return `${ondalik(v / 1_000_000, 2)} M${b}`;
  if (Math.abs(v) >= 1_000) return `${ondalik(v / 1_000, 1)} bin${b}`;
  return `${ondalik(v, 0)}${b}`;
}

/** "+%6,7", "−%12". */
function yuzdeIsaretli(n: number | null | undefined, basamak = 1): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  const v = Number(n);
  return (v > 0 ? "+" : v < 0 ? "−" : "") + "%" + ondalik(Math.abs(v), basamak);
}

/**
 * Pencere metni: gün sayısı 330'dan azsa "son N gün", değilse "son N ay" (gün / 30, yuvarlanır); gün yoksa ay
 * ("son 12 ay"); ikisi de yoksa `null`.
 */
function pencereMetni(gunSayisi: number | null | undefined, ay?: number | null): string | null {
  if (gunSayisi != null && Number.isFinite(Number(gunSayisi))) {
    const g = Number(gunSayisi);
    return g < 330 ? `son ${sayi(g)} gün` : `son ${sayi(Math.round(g / 30))} ay`;
  }
  if (ay != null && Number.isFinite(Number(ay))) return `son ${sayi(Number(ay))} ay`;
  return null;
}

/** "%71". */
function yuzdeYaz(n: number | null | undefined): string {
  return n == null || !Number.isFinite(Number(n)) ? "—" : `%${sayi(Number(n))}`;
}

/** Tarih alanı: "2026-10-14" ya da ISO an. */
function gun(t: string | null | undefined): string {
  if (!t) return "—";
  return tarih(/^\d{4}-\d{2}-\d{2}$/.test(t) ? `${t}T12:00:00Z` : t, false);
}

function takimAdi(t: PremiumOyuncuRaporuTakim | null | undefined): string {
  return t?.ad ?? (t?.id != null ? `Takım #${t.id}` : "?");
}

/** Satırın kısa adı (onay penceresi, bilgi satırı): "Arda Demirkan scout raporu". */
function raporAdi(r: Pick<PremiumOyuncuRaporuSatiri, "oyuncu" | "oyuncuId">): string {
  return `${r.oyuncu ?? `Oyuncu #${r.oyuncuId}`} scout raporu`;
}

function KodRozeti({ metin, title }: { metin: string; title: string }) {
  return (
    <span className="badge badge-draft" title={title}>
      {metin}
    </span>
  );
}

function DurumRozetleri({ r }: { r: PremiumOyuncuRaporuSatiri }) {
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

function SebepRozeti({ sebep }: { sebep: string }) {
  return (
    <span className="badge" title={SEBEP_ACIKLAMASI[sebep]}>
      {SEBEP[sebep] ?? sebep}
    </span>
  );
}

/**
 * Ayrıntı penceresinin bölümü: başlık (+ kodun etiketi), kodun içeriği ve modelin cümlesi (varsa) içeriğin ALTINDA —
 * uygulamanın çizdiği sırayla. `cumleBekleniyor` (hazır içerik, başarılar dışı) iken cümle yoksa "cümle yok" rozeti:
 * model yazmadı ya da cümle kurallardan geçmedi.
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
    <div style={{ display: "grid", gap: 8, minWidth: 0 }} data-scout-bolum={anahtar}>
      <div style={{ fontWeight: 600, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <span>{baslik}</span>
        {ek && (
          <span
            className="muted"
            style={{ fontWeight: 400, fontSize: 12, display: "inline-flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}
          >
            · {ek}
          </span>
        )}
        {cumleBekleniyor && !cumle && (
          <KodRozeti
            metin="cümle yok"
            title={
              "Model bu bölüm için cümle yazmadı ya da cümle kurallardan geçmedi (yargı, tıbbi tahmin, bahis dili, " +
              "veride olmayan sayı ya da skor, etiketle çelişki, çıplak adres). Uygulamada bölüm cümlesiz görünür."
            }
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

// ------------------------------------------------------------- bölümler

/** İki tablo yan yana; dar pencerede alt alta (tablo kutusu sütunu genişletmez). */
const IKILI = { display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))" } as const;

function KalemTablosu({ baslik, kalemler }: { baslik: string; kalemler: PremiumOyuncuRaporuKalem[] }) {
  if (kalemler.length === 0) return null;
  return (
    <div className="table-wrap">
      <table className="data-table premium-sik">
        <thead>
          <tr>
            <th>{baslik}</th>
            <th style={{ textAlign: "right" }}>90 dk&apos;da</th>
            <th style={{ textAlign: "right" }}>Yüzdelik</th>
          </tr>
        </thead>
        <tbody>
          {kalemler.map((k, i) => (
            <tr key={`${k.kod ?? ""}${i}`}>
              <td>
                {k.ad ?? k.kod ?? "?"}
                {k.dusukIyi && <div className="cell-sub">düşük iyi (yüzdelik ters çevrildi)</div>}
              </td>
              <td style={{ textAlign: "right" }}>{ondalik(k.doksanda, 2)}</td>
              <td style={{ textAlign: "right" }}>{k.yuzdelik != null ? sayi(k.yuzdelik) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MevkiProfiliBolumu({ m, cb }: { m: PremiumOyuncuRaporuMevkiProfili; cb: boolean }) {
  const guclu = m.guclu ?? [];
  const zayif = m.zayif ?? [];
  return (
    <Bolum
      anahtar="mevkiProfili"
      baslik={BOLUM.mevkiProfili}
      ek={`${m.mevkiAdi ?? m.mevki ?? "mevki ?"} havuzu${m.havuzBoyu != null ? ` · ${sayi(m.havuzBoyu)} oyuncu` : ""}`}
      cumle={m.yorum}
      cumleBekleniyor={cb}
    >
      <div className="cell-sub" style={{ fontSize: 13 }}>
        {[m.sezonAd, m.ligAd, m.takimAd].filter(Boolean).join(" · ") || "sezon ?"}
        {m.dakika != null ? ` · ${sayi(m.dakika)} dk` : ""} · güçlü: etkin yüzdelik 75 ve üstü (en çok 4), zayıf: 25 ve
        altı (en çok 3)
      </div>
      {guclu.length === 0 && zayif.length === 0 ? (
        <div className="muted" style={{ fontSize: 13 }}>
          Belirgin güçlü ya da zayıf kalem yok.
        </div>
      ) : (
        <div style={IKILI}>
          <KalemTablosu baslik="Güçlü yan" kalemler={guclu} />
          <KalemTablosu baslik="Zayıf yan" kalemler={zayif} />
        </div>
      )}
    </Bolum>
  );
}

function FormBolumu({ f, cb }: { f: PremiumOyuncuRaporuForm; cb: boolean }) {
  const maclar = f.maclar ?? [];
  return (
    <Bolum anahtar="form" baslik={BOLUM.form} ek={rozet(EGILIM, f.egilim)} cumle={f.yorum} cumleBekleniyor={cb}>
      <div className="cell-sub" style={{ fontSize: 13 }}>
        Son {sayi(f.macSayisi ?? maclar.length)} resmî maç (millî dâhil) · {sayi(f.puanliMac ?? 0)} puanlı · ortalama{" "}
        {ondalik(f.ortalama, 2)} · son {sayi(f.yariBoyu ?? 5)}: {ondalik(f.son5, 2)}, önceki {sayi(f.yariBoyu ?? 5)}:{" "}
        {ondalik(f.onceki5, 2)} (fark {isaretli(f.fark, 2)}) · {sayi(f.gol ?? 0)} gol, {sayi(f.asist ?? 0)} asist,{" "}
        {sayi(f.ilk11 ?? 0)} ilk 11, {sayi(f.dakika ?? 0)} dk
      </div>
      {maclar.length > 0 && (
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
                    {takimAdi(m.takim)} – {takimAdi(m.rakip)}
                    <div className="cell-sub">
                      {m.ic == null ? "" : m.ic ? "iç saha" : "deplasman"}
                      {m.macId != null ? ` · maç #${m.macId}` : ""}
                    </div>
                  </td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    {m.atti != null && m.yedi != null ? `${m.atti}-${m.yedi}` : "—"}
                    {m.penalti && <div className="cell-sub">penaltılarla</div>}
                  </td>
                  <td>{rozet(SONUC, m.sonuc) ?? "—"}</td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    {m.dakika != null ? `${sayi(m.dakika)}'` : "—"}
                    <div className="cell-sub">{m.ilk11 ? "ilk 11" : "sonradan"}</div>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {sayi(m.gol ?? 0)} / {sayi(m.asist ?? 0)}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {m.puan != null ? ondalik(m.puan, 1) : <span className="muted" title="puanlanmadı ya da 20 dakikadan az">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Bolum>
  );
}

function YetenekBolumu({ y, cb }: { y: PremiumOyuncuRaporuYetenek; cb: boolean }) {
  const besgen = y.besgen ?? [];
  const degisen = y.degisenler ?? [];
  return (
    <Bolum
      anahtar="yetenek"
      baslik={BOLUM.yetenek}
      ek={
        <>
          {rozet(YETENEK_YONU, y.yon)}
          {y.genelPuan != null && (
            <span>
              genel puan {y.bazGenelPuan != null ? `${sayi(y.bazGenelPuan)} → ` : ""}
              {sayi(y.genelPuan)}
              {y.degisim != null ? ` (${isaretli(y.degisim, 0)})` : ""}
            </span>
          )}
        </>
      }
      cumle={y.yorum}
      cumleBekleniyor={cb}
    >
      <div className="cell-sub" style={{ fontSize: 13 }}>
        Taban {gun(y.bazTarih)} → son görüntü {gun(y.sonTarih)}
        {` · ${pencereMetni(y.pencereGun, y.pencereAy) ?? "tek görüntü, değişim yok"}`}
        {" (taban: 12 ay önce geçerli görüntü, yoksa ilk görüntü; yetenek geçmişi 14 Ekim 2026'dan)"}
      </div>
      <div style={IKILI}>
        {besgen.length > 0 && (
          <div className="table-wrap">
            <table className="data-table premium-sik">
              <thead>
                <tr>
                  <th>Beşgen</th>
                  <th style={{ textAlign: "right" }}>Puan</th>
                  <th style={{ textAlign: "right" }}>Fark</th>
                </tr>
              </thead>
              <tbody>
                {besgen.map((b, i) => (
                  <tr key={`${b.ad ?? ""}${i}`}>
                    <td>{b.ad ?? "?"}</td>
                    <td style={{ textAlign: "right" }}>{sayi(b.puan)}</td>
                    <td style={{ textAlign: "right" }}>{b.fark != null ? isaretli(b.fark, 0) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {degisen.length > 0 && (
          <div className="table-wrap">
            <table className="data-table premium-sik">
              <thead>
                <tr>
                  <th>En çok değişen</th>
                  <th style={{ textAlign: "right" }}>Önce → şimdi</th>
                  <th style={{ textAlign: "right" }}>Fark</th>
                </tr>
              </thead>
              <tbody>
                {degisen.map((d, i) => (
                  <tr key={`${d.ad ?? ""}${i}`}>
                    <td>{d.ad ?? "?"}</td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      {sayi(d.once)} → {sayi(d.simdi)}
                    </td>
                    <td style={{ textAlign: "right" }}>{isaretli(d.fark, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Bolum>
  );
}

function DegerBolumu({ d, cb }: { d: PremiumOyuncuRaporuDeger; cb: boolean }) {
  const gecmis = d.gecmis ?? [];
  const b = d.birim;
  return (
    <Bolum anahtar="deger" baslik={BOLUM.deger} ek={rozet(SEYIR, d.seyir)} cumle={d.yorum} cumleBekleniyor={cb}>
      <Satirlar
        ogeler={[
          [
            "Güncel değer",
            `${para(d.guncelDeger, b)} · ${gun(d.guncelTarih)}${
              d.sonKayitGun != null ? ` (son kayıt ${sayi(d.sonKayitGun)} gün önce)` : ""
            }`,
          ],
          [
            `${sayi(d.pencereAy ?? 12)} ay önce`,
            d.oncekiDeger != null
              ? `${para(d.oncekiDeger, b)}${d.degisimYuzde != null ? ` · değişim ${yuzdeIsaretli(d.degisimYuzde, 1)}` : ""}`
              : "kayıt yok",
          ],
          [
            "Zirve",
            d.zirve
              ? `${para(d.zirve.deger, b)} · ${gun(d.zirve.tarih)}${
                  d.zirvede ? " · şu an zirvede" : d.zirveyeOran != null ? ` · güncel değer zirvenin %${sayi(d.zirveyeOran)}'i` : ""
                }`
              : null,
          ],
        ]}
      />
      {gecmis.length > 0 && (
        <div className="cell-sub" style={{ fontSize: 13, overflowWrap: "anywhere" }}>
          Geçmiş: {gecmis.map((g) => `${gun(g.tarih)} ${para(g.deger, b)}`).join(" · ")}
        </div>
      )}
      <div className="muted" style={{ fontSize: 12 }}>
        Yalnız euro kayıtlar; birimsiz ya da başka birimli kayıt hesaba girmez.
      </div>
    </Bolum>
  );
}

function SahadaKalmaBolumu({ s, cb }: { s: PremiumOyuncuRaporuSahadaKalma; cb: boolean }) {
  const k = s.kulup;
  const sk = s.sakatlik;
  const kayitlar = sk?.kayitlar ?? [];
  return (
    <Bolum
      anahtar="sahadaKalma"
      baslik={BOLUM.sahadaKalma}
      ek={
        <>
          {sk?.suAnSakat ? <span className="badge badge-flag">Şu an sakat</span> : null}
          <span>{pencereMetni(s.pencereGun, s.pencereAy) ?? "son 12 ay"}</span>
        </>
      }
      cumle={s.yorum}
      cumleBekleniyor={cb}
    >
      {k ? (
        <Satirlar
          ogeler={[
            [
              "Kulübün resmî maçları",
              `${takimAdi(k.takim)} · ${sayi(k.takimMaci)} maç (${gun(k.baslangic)} – bugün${
                k.gelis ? `; kulübe geliş ${gun(k.gelis)}` : ""
              })`,
            ],
            ["Kadroda", sayi(k.kadroda)],
            ["Sahaya çıktı", `${sayi(k.oynadi)} maç · ${yuzdeYaz(k.oynamaOrani)}`],
            ["İlk 11", `${sayi(k.ilk11)} maç · ${yuzdeYaz(k.ilk11Orani)}`],
            [
              "Dakika payı",
              `${sayi(k.dakika)} dk · ${k.dakikaPayi != null ? yuzdeYaz(k.dakikaPayi) : "bilinmiyor (bir maçın dakikası yok)"}`,
            ],
          ]}
        />
      ) : (
        <div className="muted" style={{ fontSize: 13 }}>
          Kulüpte sahada kalma yok{s.kulupSebebi ? `: ${s.kulupSebebi}` : "."}
        </div>
      )}
      <Satirlar
        ogeler={[
          [
            "Sakatlık",
            sk
              ? `${sayi(sk.sayi ?? 0)} kez · ${sayi(sk.toplamGun ?? 0)} gün · ${sayi(sk.kacirilanMac ?? 0)} maç kaçırdı${
                  sk.enUzun ? ` · en uzunu ${sayi(sk.enUzun.gun)} gün (${sk.enUzun.sebep ?? "sebep ?"})` : ""
                }`
              : "kayıt yok",
          ],
          [
            "Ceza",
            s.ceza
              ? `${sayi(s.ceza.sayi ?? 0)} kez${s.ceza.kacirilanMac != null ? ` · ${sayi(s.ceza.kacirilanMac)} maç` : ""}${
                  s.ceza.kacirilanGun != null ? ` · ${sayi(s.ceza.kacirilanGun)} gün` : ""
                }`
              : "kayıt yok",
          ],
        ]}
      />
      {kayitlar.length > 0 && (
        <div className="table-wrap">
          <table className="data-table premium-sik">
            <thead>
              <tr>
                <th>Sakatlık</th>
                <th>Tarih</th>
                <th style={{ textAlign: "right" }}>Kaçırdığı</th>
              </tr>
            </thead>
            <tbody>
              {kayitlar.map((r, i) => (
                <tr key={`${r.baslangic ?? ""}${i}`}>
                  <td>
                    {r.sebep ?? r.sebepEn ?? "?"}
                    {r.turAdi && <div className="cell-sub">{r.turAdi}</div>}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {gun(r.baslangic)} – {r.bitis ? gun(r.bitis) : "sürüyor"}
                  </td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    {sayi(r.kacirilanGun ?? 0)} gün · {sayi(r.kacirilanMac ?? 0)} maç
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="muted" style={{ fontSize: 12 }}>
        Risk etiketi yok; dönüş zamanı ve sakatlığın tekrarı hakkındaki cümleler sunucuda atılır.
      </div>
    </Bolum>
  );
}

function KariyerBolumu({ k, cb }: { k: PremiumOyuncuRaporuKariyer; cb: boolean }) {
  const kulupler = k.kulupler ?? [];
  const milli = k.milli ?? [];
  return (
    <Bolum
      anahtar="kariyer"
      baslik={BOLUM.kariyer}
      ek={`${sayi(k.kulupSayisi ?? 0)} kulüp · ${sayi(k.kiralikSayisi ?? 0)} kiralık`}
      cumle={k.yorum}
      cumleBekleniyor={cb}
    >
      {kulupler.length > 0 && (
        <div className="table-wrap">
          <table className="data-table premium-sik">
            <thead>
              <tr>
                <th>Dönem</th>
                <th>Kulüp</th>
              </tr>
            </thead>
            <tbody>
              {kulupler.map((c, i) => (
                <tr key={`${c.takimId ?? c.takim ?? ""}${i}`}>
                  <td style={{ whiteSpace: "nowrap" }}>{c.donem ?? "—"}</td>
                  <td>
                    <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      <span>{c.takim ?? (c.takimId != null ? `Takım #${c.takimId}` : "?")}</span>
                      {c.kiralik && <span className="badge">Kiralık</span>}
                      {c.guncel && <span className="badge badge-info">Güncel</span>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {milli.length > 0 && (
        <div className="table-wrap">
          <table className="data-table premium-sik">
            <thead>
              <tr>
                <th>Millî takım</th>
                <th style={{ textAlign: "right" }}>Maç / gol</th>
                <th>Yıllar</th>
              </tr>
            </thead>
            <tbody>
              {milli.map((m, i) => (
                <tr key={`${m.takimId ?? ""}${i}`}>
                  <td>
                    <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      <span>{m.takim ?? (m.takimId != null ? `Takım #${m.takimId}` : "?")}</span>
                      {m.guncelKadroda && <span className="badge badge-info">Güncel kadroda</span>}
                    </span>
                  </td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    {sayi(m.mac ?? 0)} / {sayi(m.gol ?? 0)}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {m.ilkYil != null || m.sonYil != null
                      ? m.ilkYil === m.sonYil
                        ? String(m.ilkYil)
                        : `${m.ilkYil ?? "?"}-${m.sonYil ?? "?"}`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Bolum>
  );
}

function BasarilarBolumu({ b }: { b: PremiumOyuncuRaporuBasarilar }) {
  const oduller = b.oduller ?? [];
  return (
    <Bolum anahtar="basarilar" baslik={BOLUM.basarilar} ek={`${sayi(b.toplam ?? 0)} kupa (şampiyonluk + bireysel)`}>
      {oduller.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: 6, fontSize: 13 }}>
          {oduller.map((o, i) => (
            <li key={`${o.ad ?? ""}${i}`} style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
              <b>{sayi(o.adet ?? 0)} ×</b>
              <span style={{ flex: "1 1 200px", minWidth: 0 }}>
                {o.ad ?? "?"}
                {o.sonSezon ? <span className="muted"> · son {o.sonSezon}</span> : null}
              </span>
              {o.tur && <span className="badge">{ODUL_TURU[o.tur] ?? o.tur}</span>}
            </li>
          ))}
        </ul>
      )}
      <div className="muted" style={{ fontSize: 12 }}>
        Bu bölüme model cümle yazmaz.
      </div>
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

function BolumCiz({ anahtar, b, cb }: { anahtar: string; b: PremiumOyuncuRaporuBolumleri; cb: boolean }) {
  switch (anahtar) {
    case "mevkiProfili":
      return b.mevkiProfili ? <MevkiProfiliBolumu m={b.mevkiProfili} cb={cb} /> : null;
    case "form":
      return b.form ? <FormBolumu f={b.form} cb={cb} /> : null;
    case "yetenek":
      return b.yetenek ? <YetenekBolumu y={b.yetenek} cb={cb} /> : null;
    case "deger":
      return b.deger ? <DegerBolumu d={b.deger} cb={cb} /> : null;
    case "sahadaKalma":
      return b.sahadaKalma ? <SahadaKalmaBolumu s={b.sahadaKalma} cb={cb} /> : null;
    case "kariyer":
      return b.kariyer ? <KariyerBolumu k={b.kariyer} cb={cb} /> : null;
    case "basarilar":
      return b.basarilar ? <BasarilarBolumu b={b.basarilar} /> : null;
    default: {
      const x = (b as Record<string, unknown>)[anahtar];
      return x && typeof x === "object" ? (
        <BilinmeyenBolum anahtar={anahtar} b={x as Record<string, unknown>} cb={cb && !CUMLESIZ_BOLUM.has(anahtar)} />
      ) : null;
    }
  }
}

function Kunye({ k, oyuncuId }: { k: PremiumOyuncuRaporuKunye; oyuncuId: number }) {
  const o = k.oyuncu ?? {};
  const bilgi = [
    o.yas != null ? `${sayi(o.yas)} yaş` : null,
    o.mevkiAdi ?? o.mevki ?? null,
    o.uyruk?.ad ?? null,
    k.deger != null ? `değer ${para(k.deger, k.degerBirim)}` : null,
  ].filter(Boolean);
  return (
    <div style={{ display: "grid", gap: 4 }} data-scout-kunye>
      <div style={{ fontSize: 15 }}>
        <b>{o.ad ?? `Oyuncu #${o.id ?? oyuncuId}`}</b>
        <span className="muted">
          {" "}
          · {k.takim ? `${takimAdi(k.takim)}${k.takim.id != null ? ` (#${k.takim.id})` : ""}` : "kulübü yok"}
        </span>
      </div>
      <div className="muted" style={{ fontSize: 13 }}>
        oyuncu #{o.id ?? oyuncuId}
        {bilgi.length ? ` · ${bilgi.join(" · ")}` : ""}
      </div>
    </div>
  );
}

function RaporGovdesi({ r }: { r: PremiumOyuncuRaporu }) {
  const b = r.bolumler ?? {};
  const anahtarlar = [...BOLUM_SIRASI.filter((k) => k in b), ...Object.keys(b).filter((k) => !BOLUM_SIRASI.includes(k))];
  const eksikler = Object.entries(r.eksikler ?? {});
  // Hazır içerikte model her bölüme (başarılar hariç) bir cümle yazar; yoksa düştü. Verisiz satırda metin yok.
  const metinli = !!r.giris;
  const cumlesiz = metinli ? anahtarlar.filter((k) => !CUMLESIZ_BOLUM.has(k) && !(b as Record<string, { yorum?: string }>)[k]?.yorum) : [];
  return (
    <>
      <div style={{ display: "grid", gap: 6 }}>
        {r.baslik ? (
          <div style={{ fontWeight: 600, fontSize: 14, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }} data-scout-baslik>
            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{r.baslik}</span>
            {r.baslikKaynagi === "KOD" && (
              <KodRozeti
                metin="kod başlığı"
                title="Modelin başlığı yazılmadı ya da kurallardan geçmediği için atıldı (yargı, tıbbi tahmin, bahis dili, veride olmayan sayı, uzunluk): başlık kodun."
              />
            )}
          </div>
        ) : (
          <div className="muted" style={{ fontSize: 13 }}>
            Başlık ve giriş yok: metin yazılmadı ya da yayınlanmadı (aşağıdaki bölümler kodun hesabı).
          </div>
        )}
        {r.giris && (
          <div className="premium-soru-metin" data-scout-giris>
            {r.giris}
          </div>
        )}
        <div className="muted" style={{ fontSize: 12.5 }}>
          Sayılar ve etiketler kodun; başlık, giriş ve bölüm cümleleri modelin (başarılara cümle yazılmaz). Kişisel bölüm
          yok, herkes aynı raporu okur.
          {r.uretildi ? ` · yazıldı ${tarih(r.uretildi)}` : ""}
        </div>
        {cumlesiz.length > 0 && (
          <div className="alert alert-info" style={{ fontSize: 13 }} data-scout-cumlesiz>
            Cümlesi düşen bölümler: {cumlesiz.map((k) => BOLUM[k] ?? k).join(", ")} — model yazmadı ya da cümle kurallardan
            geçmedi; uygulamada bu bölümler yalnız kodun sayılarıyla görünür.
          </div>
        )}
      </div>
      {anahtarlar.length === 0 ? (
        <div className="muted">Hesaplanmış bölüm yok.</div>
      ) : (
        anahtarlar.map((k) => <BolumCiz key={k} anahtar={k} b={b} cb={metinli && !CUMLESIZ_BOLUM.has(k)} />)
      )}
      {eksikler.length > 0 && (
        <div style={{ display: "grid", gap: 6 }} data-scout-eksikler>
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
  | { tur: "YENIDEN"; id: number; ad: string }
  | { tur: "GIZLE" | "GOSTER"; id: number; ad: string }
  | { tur: "URET"; oyuncuId: number; ad: string };

const ISLEM_METNI: Record<Islem["tur"], { baslik: string; uyari: string; onay: string; tehlikeli?: boolean }> = {
  YENIDEN: {
    baslik: "Raporu yeniden üret",
    uyari:
      "Oyuncunun verisi motordan yeniden okunur, bölümler kodla yeniden hesaplanır, başlık, giriş ve cümleler yapay " +
      "zekâyla yeniden yazılır (web araması yok). Hazır içerik yenisi yazılana kadar uygulamada " +
      "\"güncelleniyor\" notuyla kalır; hata vermiş ya da verisiz satır yeniden sıraya girer. Günlük tavana bakılmaz, " +
      "tetik sayılır; deneme deftere ve maliyete yazılır.",
    onay: "Üret",
  },
  GIZLE: {
    baslik: "Raporu gizle",
    uyari:
      "Rapor uygulamadan ve web sitesinin oyuncu sayfasından kalkar (oyuncu sayfasında \"rapor yok\"). Kayıt ve üretim " +
      "defteri silinmez; istenince yeniden gösterilir. Gizliyken yenilenmez.",
    onay: "Gizle",
    tehlikeli: true,
  },
  GOSTER: {
    baslik: "Raporu göster",
    uyari:
      "Rapor (hazırsa) yeniden uygulamada görünür; erişim kipi \"Herkes\" iken web sitesinin oyuncu sayfasında da.",
    onay: "Göster",
  },
  URET: {
    baslik: "Scout raporunu elle üret",
    uyari:
      "Oyuncunun raporu varsa yeniden üretilir (hazır içerik yenisi yazılana kadar kalır), yoksa yeni satır açılır " +
      "(sebep Elle). Günlük tavana bakılmaz, tetik sayılır. Yalnız futbolcu; uygun değilse api-1'in sebebi bu pencerede " +
      "görünür.",
    onay: "Üret",
  },
};

function RaporDetayi({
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
  const [veri, setVeri] = useState<{ anahtar: string; d: PremiumOyuncuRaporuDetayi } | null>(null);
  const [hata, setHata] = useState<{ anahtar: string; metin: string } | null>(null);
  const anahtar = `${id}|${surumDis}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${id}|${surumDis}`;
    apiPremiumOyuncuRaporu(id).then(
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
  const ad = r ? raporAdi(r) : `Scout raporu #${id}`;
  const kunye = d?.rapor?.kunye ?? d?.kunye ?? null;

  return (
    <div ref={pencere} className="modal-overlay" onClick={onKapat} data-scout-ayrinti={id}>
      <div className="modal" style={{ maxWidth: 940 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="card-title" style={{ margin: 0, minWidth: 0, overflowWrap: "anywhere" }}>
            Scout raporu · {r?.oyuncu ?? (r ? `Oyuncu #${r.oyuncuId}` : `#${id}`)}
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
                <DurumRozetleri r={r} />
                <SebepRozeti sebep={r.sebep} />
                <span className="muted" style={{ fontSize: 13 }}>
                  kayıt #{r.id} · oyuncu #{r.oyuncuId}
                  {r.imza ? ` · imza ${r.imza}` : ""}
                </span>
              </div>
              <div className="muted" style={{ fontSize: 13 }}>
                Toplam {dolar(r.toplamMaliyet ?? 0, 4)} · {sayi(r.uretimSayisi)} başarılı üretim
                {r.olusturuldu ? ` · açıldı ${tarih(r.olusturuldu)}` : ""}
                {r.uretildi ? ` · yazıldı ${tarih(r.uretildi)}` : ""}
                {r.islendi ? ` · son işlem ${tarih(r.islendi)}` : ""}
                {r.deneme > 0 ? ` · ${sayi(r.deneme)} başarısız deneme` : ""}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={r.durum === "ISLENIYOR"}
                  title={r.durum === "ISLENIYOR" ? "Şu an üretiliyor" : undefined}
                  onClick={() => onIslem({ tur: "YENIDEN", id: r.id, ad })}
                >
                  Yeniden üret
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => onIslem({ tur: r.gizli ? "GOSTER" : "GIZLE", id: r.id, ad })}>
                  {r.gizli ? "Göster" : "Gizle"}
                </button>
              </div>
              {r.durum === "VERISIZ" && (
                <div className="alert alert-info">
                  Verisiz{r.hata ? `: ${r.hata}` : ""}.
                  {" Model çağrılmadı, günlük tavana sayılmadı; uygulamada \"veri yok\" görünür. Veri gelirse " +
                    "\"Yeniden üret\" ile ya da en az yenileme aralığı dolunca ilk istekte yeniden denenir."}
                </div>
              )}
              {(r.durum === "BEKLIYOR" || r.durum === "ISLENIYOR") && (
                <div className="alert alert-info">
                  {r.durum === "ISLENIYOR" ? "Şu an üretiliyor." : "İşleyicinin sırasında."}
                  {' Uygulamada "rapor hazırlanıyor" görünür.'}
                  {r.durum === "BEKLIYOR" && r.hata
                    ? ` Geçici hata: ${r.hata} — 2 dk sonra yeniden denenir (en çok 3 deneme).`
                    : ""}
                </div>
              )}
              {r.durum === "HAZIR" && r.yeniden && (
                <div className="alert alert-info">
                  {'Yenileniyor: eski içerik uygulamada "güncelleniyor" notuyla duruyor, yenisi yazılınca yerini alır.'}
                  {r.hata ? ` Son geçici hata: ${r.hata}.` : ""}
                </div>
              )}
              {r.durum === "HATA" && r.hata && <div className="alert alert-error">Son hata: {r.hata}</div>}
              {r.durum === "HAZIR" && !r.yeniden && r.hata && (
                <div className="alert alert-warning">
                  Son yenileme üretilemedi: {r.hata}. Eski içerik uygulamada kaldı.
                </div>
              )}
              {r.gizli && <div className="alert alert-warning">Gizli: rapor uygulamada görünmüyor.</div>}

              {kunye && <Kunye k={kunye} oyuncuId={r.oyuncuId} />}

              {d.rapor ? (
                <RaporGovdesi r={d.rapor} />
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
                    <table className="data-table" data-scout-defter>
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
  durum: PremiumOyuncuRaporuSuzgeci;
  q: string;
  surum: number;
  boyut: number;
};

type Veri = {
  anahtar: string;
  sayilar: PremiumOyuncuRaporuListesi["sayilar"];
  satirlar: PremiumOyuncuRaporuSatiri[];
  sonraki?: number;
};

function istekAnahtari(i: Istek): string {
  return `${i.durum}|${i.q}|${i.surum}|${i.boyut}`;
}

export default function OyuncuRaporlariSekmesi() {
  const [istek, setIstek] = useState<Istek>({ durum: "TUMU", q: "", surum: 0, boyut: BOYUT });
  const [veri, setVeri] = useState<Veri | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  // Eski api-1 (V120 yok): sekmenin geri kalanı çizilmez.
  const [eskiSunucu, setEskiSunucu] = useState(false);
  const [devamHata, setDevamHata] = useState<string | null>(null);
  const [devamYukleniyor, setDevamYukleniyor] = useState(false);
  const [bilgi, setBilgi] = useState<{ metin: string; id?: number } | null>(null);
  const [acik, setAcik] = useState<number | null>(null);
  const [islem, setIslem] = useState<Islem | null>(null);
  const [arama, setArama] = useState("");
  const [oyuncuGirdi, setOyuncuGirdi] = useState("");
  const [uretHata, setUretHata] = useState<string | null>(null);
  // Erişim kipi ayar kartından (okununca ve kaydedilince); okunmadan nötr metin.
  const [kip, setKip] = useState<Kip | null>(null);
  // Üretimden sonraki gecikmeli tazeleme; sekme kapanınca iptal.
  const zamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);

  const anahtar = istekAnahtari(istek);

  useEffect(() => {
    let iptal = false;
    const istenen = istekAnahtari(istek);
    apiPremiumOyuncuRaporlari({ durum: istek.durum, q: istek.q || null, boyut: istek.boyut }).then(
      (l) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, sayilar: l.sayilar, satirlar: l.satirlar, sonraki: l.sonraki });
        setHata(null);
        setEskiSunucu(false);
        setDevamHata(null);
      },
      (e) => {
        if (iptal) return;
        setHata(okumaHatasi(e, "Scout raporu", "V120"));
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
      const l = await apiPremiumOyuncuRaporlari({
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
      const y = await apiPremiumOyuncuRaporuUret(i.oyuncuId, gerekce);
      setBilgi({
        metin: `${i.ad}: ${y?.mesaj ?? "Scout raporu sıraya alındı."} Kayıt #${y.id} ${
          y.yeni === false ? "(var olan rapor yeniden üretiliyor)" : "(yeni satır)"
        }; birkaç saniye içinde yazılır, liste kendiliğinden tazelenir.`,
        id: y.id,
      });
      setIslem(null);
      setOyuncuGirdi("");
      tazele();
      sonraTazele();
    } else if (i.tur === "YENIDEN") {
      const y = await apiPremiumOyuncuRaporuYeniden(i.id, gerekce);
      setBilgi({
        metin: `${i.ad}: ${y?.mesaj ?? "Scout raporu sıraya alındı."} Birkaç saniye içinde yazılır; liste kendiliğinden tazelenir.`,
        id: i.id,
      });
      setIslem(null);
      tazele();
      sonraTazele();
    } else {
      const gizli = i.tur === "GIZLE";
      const satir = await apiPremiumOyuncuRaporuGizle(i.id, gizli, gerekce);
      setBilgi({ metin: gizli ? `${i.ad}: rapor gizlendi.` : `${i.ad}: rapor yeniden görünür.` });
      setIslem(null);
      // Satır yerinde güncellenir (sayaçlar tazelemeyle).
      setVeri((v) => (v ? { ...v, satirlar: v.satirlar.map((s) => (s.id === satir.id ? satir : s)) } : v));
      tazele();
    }
  }

  function elleUret() {
    const o = oyuncuGirdi.trim();
    if (!/^\d{1,12}$/.test(o) || Number(o) <= 0) {
      setUretHata("Oyuncu kimliği yalnız rakam olmalı.");
      return;
    }
    setUretHata(null);
    setBilgi(null);
    setIslem({ tur: "URET", oyuncuId: Number(o), ad: `Oyuncu #${o} scout raporu` });
  }

  function ara(q: string) {
    setIstek((i) => ({ ...i, q: q.trim().slice(0, 60), surum: i.surum + 1, boyut: BOYUT }));
  }

  const bayat = !!veri && veri.anahtar !== anahtar;
  const s = veri?.sayilar ?? null;
  const islemMetni = islem ? ISLEM_METNI[islem.tur] : null;
  const islemKonusu = islem ? (islem.tur === "URET" ? islem.ad : `${islem.ad} (#${islem.id})`) : "";
  const km = kipMetni(kip);

  if (eskiSunucu) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <div className="alert alert-warning" data-scout-eski>
          {hata}
        </div>
      </div>
    );
  }

  // minmax(0, 1fr): geniş tablo ızgarayı (ve sayfayı) genişletmesin, kendi kutusunda kaysın.
  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
      {/* Ayar kartı sunucu ilk cevabı verince: eski api-1'de bu ayarlar yok, kart boş çizilip kaybolmasın. */}
      {(veri || hata) && (
        <TeleskorAyarlarClient
          anahtarlar={AYARLAR}
          baslik="Oyuncu scout raporu"
          onDegisim={(l) => setKip(kipOku(l))}
        />
      )}
      <div
        className="card card-pad"
        style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
        data-scout-bilgi
        data-scout-kip={kip ?? ""}
      >
        <div className="muted" style={{ fontSize: 12.5, flex: "1 1 320px", minWidth: 0 }}>
          {`${km.ne}: mevki havuzuna göre güçlü ve zayıf yanlar, son 10 resmî maçın puan eğilimi, yetenek kartındaki ` +
            "değişim, piyasa değerinin zirvesi ve seyri, sahada kalma (sakatlık, ceza, kulübün maçlarında oynama oranı), " +
            `kariyer ve başarılar. Oyuncu başına tek rapor, herkes aynısını okur: ${km.kim}; oyuncu yeni bir resmî maç ` +
            "oynayınca ya da tazelik süresi geçince (en az yenileme aralığı dolduysa) ilk istekte yenilenir. Sayılar ve " +
            "etiketler kodla, başlık ve cümleler yapay zekâyla (web araması yok); yargı, tıbbi tahmin ve bahis dili yok. " +
            km.son}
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
        <div className={`stat-grid${kutuSinifi(7)}`} data-scout-sayilar>
          <Kutu
            baslik="Bugün açılan / yenilenen"
            deger={`${sayi(s.bugunTetik)} / ${sayi(s.tavan)}`}
            ipucu={
              s.tavan === 0
                ? "günlük tavan 0: yalnız elle üretim · Türkiye günü"
                : "günlük tavan · açılış, yenileme ve elle üretim (verisiz biten sayılmaz) · Türkiye günü"
            }
          />
          <Kutu baslik="Bugün hazır" deger={sayi(s.bugunHazir)} ipucu="içeriği bugün yazılan rapor (yenilemeler dâhil)" />
          <Kutu baslik="Hazır" deger={sayi(s.hazir)} ipucu="uygulamada görünen (gizli hariç)" />
          <Kutu baslik="Bekliyor" deger={sayi(s.bekliyor)} ipucu="sırada, üretiliyor ya da yenileniyor" />
          <Kutu baslik="Hata" deger={sayi(s.hata)} ipucu="kalıcı hata ya da 3 deneme bitti; en az yenileme aralığından sonra ilk istekte yeniden" />
          <Kutu baslik="Verisiz" deger={sayi(s.verisiz)} ipucu="raporun özü için veri yok, model çağrılmadı" />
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
        data-scout-elle
      >
        <div style={{ fontWeight: 600, fontSize: 13.5 }}>Oyuncu kimliğiyle üret</div>
        <input
          className="input"
          inputMode="numeric"
          aria-label="Oyuncu kimliği"
          placeholder="Oyuncu kimliği"
          value={oyuncuGirdi}
          onChange={(e) => setOyuncuGirdi(e.target.value)}
          style={{ width: 150 }}
        />
        <button type="submit" className="btn btn-ghost btn-sm">
          Üret
        </button>
        <span className="muted" style={{ fontSize: 12.5, flex: "1 1 260px", minWidth: 0 }}>
          Yalnız futbolcu. Raporu varsa yeniden üretilir, yoksa açılır; günlük tavana bakılmaz (tetik sayılır).
        </span>
        {uretHata && (
          <span style={{ color: "var(--danger)", fontSize: 13 }} role="alert">
            {uretHata}
          </span>
        )}
      </form>

      <div className="card card-pad" aria-busy={bayat} style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }} data-scout-durum>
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
            aria-label="Oyuncu ya da takım ara"
            placeholder="Oyuncu ya da takım adı"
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
            <span className="muted" style={{ marginLeft: "auto", fontSize: 12.5 }} data-scout-satir-sayisi>
              {sayi(veri.satirlar.length)} satır{veri.sonraki ? " (devamı var)" : ""}
              {istek.q ? ` · "${istek.q}"` : ""} · en yeni önce
            </span>
          )}
        </form>
        {!veri ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : veri.satirlar.length === 0 ? (
          <div className="muted">
            {bayat ? "Yükleniyor…" : istek.q ? "Bu aramada scout raporu yok." : "Bu süzgeçte scout raporu yok."}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Oyuncu</th>
                  <th>Rapor</th>
                  <th>Sebep</th>
                  <th>Durum</th>
                  <th style={{ textAlign: "right" }}>Maliyet</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {veri.satirlar.map((r) => {
                  const ad = raporAdi(r);
                  return (
                    <tr key={r.id} data-scout-satiri={r.id}>
                      <td style={{ minWidth: 150 }}>
                        <div className="cell-title">{r.oyuncu ?? `Oyuncu #${r.oyuncuId}`}</div>
                        <div className="cell-sub">
                          #{r.oyuncuId} · kayıt #{r.id}
                        </div>
                        <div className="cell-sub">
                          {[r.mevki, r.takim ?? (r.takimId != null ? `Takım #${r.takimId}` : null)].filter(Boolean).join(" · ") ||
                            "—"}
                        </div>
                      </td>
                      <td style={{ minWidth: 220 }}>
                        {r.baslik ? (
                          <div style={{ maxWidth: 340, overflowWrap: "anywhere" }}>{r.baslik}</div>
                        ) : (
                          <div className="muted">başlık yok</div>
                        )}
                        <div className="cell-sub">
                          {r.uretildi ? `yazıldı ${tarih(r.uretildi)}` : r.islendi ? `son işlem ${tarih(r.islendi)}` : `açıldı ${tarih(r.olusturuldu)}`}
                          {` · ${sayi(r.uretimSayisi)} üretim`}
                          {r.imza ? ` · imza ${r.imza}` : ""}
                        </div>
                      </td>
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
                              setIslem({ tur: r.gizli ? "GOSTER" : "GIZLE", id: r.id, ad });
                            }}
                          >
                            {r.gizli ? "Göster" : "Gizle"}
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            disabled={r.durum === "ISLENIYOR"}
                            title={r.durum === "ISLENIYOR" ? "Şu an üretiliyor" : undefined}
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
        <RaporDetayi
          id={acik}
          surumDis={istek.surum}
          onKapat={() => setAcik(null)}
          onIslem={(i) => {
            setBilgi(null);
            setIslem(i);
          }}
        />
      )}
      {islem && islemMetni && (
        <TeleskorOnayModal
          baslik={islemMetni.baslik}
          uyari={`${islemKonusu}: ${islemMetni.uyari}`}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu={islem.tur === "URET" ? "Örn. Transfer sonrası elle istendi" : "Örn. Değer kaydı düzeldi"}
          azamiUzunluk={300}
          enAzUzunluk={3}
          tehlikeli={islemMetni.tehlikeli}
          onayMetni={islemMetni.onay}
          onKapat={() => setIslem(null)}
          onOnayla={(g) => uygula(islem, g)}
        />
      )}
    </div>
  );
}
