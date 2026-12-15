"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  apiPremiumTransferRaporlari,
  apiPremiumTransferRaporu,
  apiPremiumTransferRaporuGizle,
  apiPremiumTransferRaporuUret,
  apiPremiumTransferRaporuYeniden,
} from "@/lib/api-client";
import type {
  PremiumTransferBedel,
  PremiumTransferForm,
  PremiumTransferGucluZayif,
  PremiumTransferHukum,
  PremiumTransferKalem,
  PremiumTransferKatki,
  PremiumTransferKatkiKalemi,
  PremiumTransferKunye,
  PremiumTransferRakipler,
  PremiumTransferRaporu,
  PremiumTransferRaporuDetayi,
  PremiumTransferRaporuListesi,
  PremiumTransferRaporuSatiri,
  PremiumTransferRaporuSuzgeci,
  PremiumTransferSakatlik,
} from "@/lib/types";
import { useEscIleKapat } from "@/lib/esc-kapat";
import TeleskorOnayModal from "../TeleskorOnayModal";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { Kutu, dolar, hataMetni, kutuSinifi, okumaHatasi, sayi, tarih } from "./ortak";

/**
 * TRANSFER ETKİ RAPORU (api-1 V118, `GET /admin/premium/transfer-raporlari`; sözleşme
 * `PREMIUM-GENISLEME-SOZLESME.md` 10).
 *
 * <p>Premium üyelerin favori takımına ya da panel listesindeki lige GELEN transfer (kiralık, transfer, imza) için
 * transfer başına TEK rapor: sayılar ve hükümler KODLA (bedel–değer, güçlü-zayıf, form, sakatlık, mevkideki rakipler,
 * katkı), başlık / özet / bölüm başına tek cümle yapay zekâyla; hükümle çelişen cümle sunucuda atılır. Tepede
 * özelliğin panel ayarları ve sayaçlar (bugün açılan / tavan); süzgeç (durum), oyuncu / takım araması, İMLEÇLİ
 * liste ("Daha fazla"); "Ayrıntı" penceresi (künye, başlık ve özet, bütün bölümler, eksik bölümlerin gerekçesi,
 * üretim defteri), gerekçeli "Gizle" / "Göster" ve "Yeniden üret", oyuncu kimliğiyle (isteğe bağlı takım) elle üretim.
 *
 * <p>Kural api-1'de: elle üretim oyuncunun son 365 gündeki gelen transferini bulur (yoksa 404), lig ve favori
 * şartına ve günlük tavana bakmaz (yeni satır açarsa sayılır); panel kapalı, Claude anahtarı yok ya da rapor şu an
 * üretiliyorsa 409. HAZIR raporun içeriği yenisi yazılana kadar uygulamada kalır. Her işlem denetime geçer
 * (`PREMIUM_TRANSFER_RAPORU_YONETILDI`, konu `premium-transfer:{id}`); rapor metni kayda girmez.
 */

const BOYUT = 50;

const AYARLAR = [
  "premium_transfer_raporu_acik",
  "premium_transfer_raporu_ligler",
  "premium_transfer_raporu_gunluk_tavan",
  "premium_transfer_raporu_pencere_gun",
  "premium_bildirim_transfer",
  "premium_canli_model",
];

const SUZGECLER: { kod: PremiumTransferRaporuSuzgeci; ad: string }[] = [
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
    aciklama: "bedel, güçlü-zayıf, form, rakipler ve katkının hiçbiri hesaplanamadı; model çağrılmadı",
  },
};

const SEBEP: Record<string, string> = {
  LIG: "Lig",
  TAKIM: "Favori takım",
  ELLE: "Elle",
  YENIDEN: "Yeniden",
};

const SEBEP_ACIKLAMASI: Record<string, string> = {
  LIG: "transfer raporu liglerinden birinin takımına geldi",
  TAKIM: "bir Premium üyenin favori takımına geldi",
  ELLE: "panelden elle istendi",
};

const TUR: Record<number, string> = { 1: "Kiralık", 3: "Transfer", 7: "İmzaladı" };

const BEDEL_HUKMU: Record<string, Rozet> = {
  KIRALIK: { sinif: "badge", ad: "Kiralık", aciklama: "kiralıkta bedel–değer karşılaştırması yapılmaz" },
  BEDELSIZ: { sinif: "badge", ad: "Bedelsiz" },
  UCUZ: { sinif: "badge badge-published", ad: "Ucuz", aciklama: "bedel / tarihteki değer < 0,85" },
  DEGERINDE: { sinif: "badge badge-info", ad: "Değerinde", aciklama: "bedel / tarihteki değer 0,85-1,25" },
  PAHALI: { sinif: "badge badge-flag", ad: "Pahalı", aciklama: "bedel / tarihteki değer > 1,25" },
  BILINMIYOR: {
    sinif: "badge badge-draft",
    ad: "Kıyaslanamadı",
    aciklama: "bedel açıklanmadı, birim euro değil ya da transfer anındaki değer yok / 12 aydan eski",
  },
};

const ROL: Record<string, Rozet> = {
  ILK_11_ADAYI: { sinif: "badge badge-published", ad: "İlk 11 adayı" },
  ROTASYON: { sinif: "badge badge-info", ad: "Rotasyon" },
  DERINLIK: { sinif: "badge badge-draft", ad: "Kadro derinliği" },
  BILINMIYOR: { sinif: "badge badge-draft", ad: "Rol bilinmiyor", aciklama: "oyuncunun değeri ya da mevkinin kontenjanı yok" },
};

const RISK: Record<string, Rozet> = {
  DUSUK: { sinif: "badge badge-published", ad: "Sakatlık riski düşük" },
  ORTA: { sinif: "badge badge-scheduled", ad: "Sakatlık riski orta" },
  YUKSEK: { sinif: "badge badge-flag", ad: "Sakatlık riski yüksek" },
};

const EGILIM: Record<string, string> = {
  YUKSELIYOR: "Yükseliyor",
  DUSUYOR: "Düşüyor",
  SABIT: "Sabit",
  BILINMIYOR: "Bilinmiyor",
};

/** Bölümlerin adı (eksikler ve model cümlesi aynı anahtarla). */
const BOLUM: Record<string, string> = {
  bedel: "Bedel ve değer",
  gucluZayif: "Güçlü ve zayıf yanlar",
  form: "Form",
  sakatlik: "Sakatlık",
  rakipler: "Mevkideki rakipler",
  katki: "Katkı",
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

function HukumRozetleri({ h }: { h?: PremiumTransferHukum | null }) {
  if (!h || (!h.bedel && !h.rol && !h.sakatlikRiski)) return <span className="muted">—</span>;
  return (
    <span style={{ display: "inline-flex", gap: 4, flexWrap: "wrap" }}>
      {rozet(BEDEL_HUKMU, h.bedel)}
      {rozet(ROL, h.rol)}
      {rozet(RISK, h.sakatlikRiski)}
    </span>
  );
}

function DurumRozetleri({ r }: { r: PremiumTransferRaporuSatiri }) {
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

function ondalik(n: number | null | undefined, basamak = 2): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  return Number(n).toLocaleString("tr-TR", { maximumFractionDigits: basamak });
}

function isaretli(n: number | null | undefined, basamak = 1): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  const v = Number(n);
  return (v > 0 ? "+" : "") + ondalik(v, basamak);
}

/** İşaretli yüzde, Türkçe yazımla: "+%43", "−%22,2", "%0". */
function yuzdeIsaretli(n: number | null | undefined, basamak = 1): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  const v = Number(n);
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}%${ondalik(Math.abs(v), basamak)}`;
}

/** Para: "8 M €", "750 bin €", birimsiz sayı birimsiz (sağlayıcının birimi uydurulmaz). */
function para(n: number | null | undefined, birim?: string | null): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  const v = Number(n);
  const b = birim ? ` ${birim}` : "";
  if (Math.abs(v) >= 1_000_000) return `${ondalik(v / 1_000_000, 2)} M${b}`;
  if (Math.abs(v) >= 1_000) return `${ondalik(v / 1_000, 1)} bin${b}`;
  return `${ondalik(v, 0)}${b}`;
}

function turAdi(tur: number, ad?: string | null): string {
  return ad ?? TUR[tur] ?? `Tür ${tur}`;
}

/** Satırın kısa adı: "Ozan Kabak: Hoffenheim → Fulham". */
function raporAdi(r: Pick<PremiumTransferRaporuSatiri, "oyuncu" | "oyuncuId" | "takim" | "takimId" | "eskiTakim">) {
  const oy = r.oyuncu ?? `Oyuncu #${r.oyuncuId}`;
  const yeni = r.takim ?? `Takım #${r.takimId}`;
  return `${oy}: ${r.eskiTakim ? `${r.eskiTakim} → ` : ""}${yeni}`;
}

function KodRozeti({ metin, title }: { metin: string; title: string }) {
  return (
    <span className="badge badge-draft" title={title}>
      {metin}
    </span>
  );
}

/**
 * Ayrıntı penceresinin bölümü: başlık, kodun içeriği ve modelin cümlesi (varsa) içeriğin ALTINDA — uygulamanın
 * çizdiği sırayla. `cumleAnahtari` verilen bölümde cümle yoksa "cümle yok" rozeti (model yazmadı ya da hükümle
 * çeliştiği için atıldı).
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
    <div style={{ display: "grid", gap: 8 }} data-transfer-bolum={anahtar}>
      <div style={{ fontWeight: 600, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <span>{baslik}</span>
        {ek && (
          <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>
            · {ek}
          </span>
        )}
        {cumleBekleniyor && !cumle && (
          <KodRozeti
            metin="cümle yok"
            title="Model bu bölüm için cümle yazmadı ya da cümle kodun hükmüyle çeliştiği için atıldı."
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
  return (
    <div className="table-wrap">
      <table className="data-table premium-sik">
        <tbody>
          {ogeler.map(([ad, deger]) => (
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

function Kunye({ k }: { k: PremiumTransferKunye }) {
  const o = k.oyuncu;
  const takim = (t: PremiumTransferKunye["eski"]) =>
    t ? `${t.ad ?? `#${t.id ?? "?"}`}${t.lig?.ad ? ` (${t.lig.ad})` : ""}` : "?";
  return (
    <div style={{ display: "grid", gap: 4 }} data-transfer-kunye>
      <div style={{ fontSize: 15 }}>
        <b>{o?.ad ?? "?"}</b>
        <span className="muted">
          {o?.yas != null ? ` · ${o.yas} yaş` : ""}
          {o?.mevkiAdi ? ` · ${o.mevkiAdi}` : ""}
          {o?.uyruk?.ad ? ` · ${o.uyruk.ad}` : ""}
        </span>
      </div>
      <div style={{ fontSize: 13.5 }}>
        {k.eski ? takim(k.eski) : "?"} → <b>{takim(k.yeni)}</b>
      </div>
      <div className="muted" style={{ fontSize: 13 }}>
        {turAdi(k.tur ?? 0, k.turAdi)}
        {k.tarih ? ` · ${tarih(k.tarih, false)}` : ""}
        {k.bedelMetni ? ` · ${k.bedelMetni}` : ""}
      </div>
    </div>
  );
}

function BedelBolumu({ b, cumle }: { b: PremiumTransferBedel; cumle?: string }) {
  const birim = b.birim ?? b.tarihtekiDegerBirim ?? null;
  const gecmis = b.gecmis ?? [];
  return (
    <Bolum
      anahtar="bedel"
      baslik={BOLUM.bedel}
      ek={rozet(BEDEL_HUKMU, b.hukum)}
      cumle={cumle}
      cumleBekleniyor
    >
      <Satirlar
        ogeler={[
          ["Bedel", b.bedelMetni ?? (b.bedel != null ? para(b.bedel, birim) : "açıklanmadı")],
          [
            "Transfer anındaki değer",
            b.tarihtekiDeger != null ? para(b.tarihtekiDeger, b.tarihtekiDegerBirim ?? birim) : "—",
          ],
          ["Bedel / değer", b.oran != null ? ondalik(b.oran, 2) : "—"],
          [
            "Güncel değer",
            b.guncelDeger != null
              ? `${para(b.guncelDeger, birim)}${b.guncelTarih ? ` (${tarih(b.guncelTarih, false)})` : ""}`
              : "—",
          ],
          [
            "Değer seyri (12 ay)",
            `${EGILIM[b.seyir ?? ""] ?? b.seyir ?? "—"}${b.degisimYuzde != null ? ` · ${yuzdeIsaretli(b.degisimYuzde)}` : ""}${
              b.oncekiDeger != null ? ` · önce ${para(b.oncekiDeger, birim)}` : ""
            }`,
          ],
          [
            "Zirve",
            b.zirve?.deger != null
              ? `${para(b.zirve.deger, birim)}${b.zirve.tarih ? ` (${tarih(b.zirve.tarih, false)})` : ""}`
              : "—",
          ],
        ]}
      />
      {gecmis.length > 0 && (
        <div className="cell-sub" style={{ overflowWrap: "anywhere" }}>
          Değer geçmişi ({gecmis.length}):{" "}
          {gecmis.map((g) => `${g.tarih ? tarih(g.tarih, false) : "?"} ${para(g.deger, birim)}`).join(" · ")}
        </div>
      )}
    </Bolum>
  );
}

function KalemTablosu({ baslik, kalemler }: { baslik: string; kalemler: PremiumTransferKalem[] }) {
  if (kalemler.length === 0) {
    return (
      <div className="muted" style={{ fontSize: 13 }}>
        {baslik}: yok.
      </div>
    );
  }
  // minWidth 0: .grid-2'nin 1fr sütunu tabloya göre genişleyip dar ekranda pencereyi taşırmasın.
  return (
    <div style={{ minWidth: 0 }}>
      <div className="muted" style={{ fontSize: 12.5, marginBottom: 4 }}>
        {baslik}
      </div>
      <div className="table-wrap">
        <table className="data-table premium-sik">
          <thead>
            <tr>
              <th>Kalem</th>
              <th style={{ textAlign: "right" }} title="Düşük iyi kalemde 100 − yüzdelik">
                Yüzdelik
              </th>
              <th style={{ textAlign: "right" }}>90 dk&apos;da</th>
            </tr>
          </thead>
          <tbody>
            {kalemler.map((k, i) => (
              <tr key={k.kod ?? i}>
                <td>
                  {k.ad ?? k.kod}
                  {k.dusukIyi && <span className="muted"> (düşük iyi)</span>}
                </td>
                <td style={{ textAlign: "right" }}>{k.yuzdelik != null ? `%${k.yuzdelik}` : "—"}</td>
                <td style={{ textAlign: "right" }}>{ondalik(k.doksanda, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GucluZayifBolumu({ g, cumle }: { g: PremiumTransferGucluZayif; cumle?: string }) {
  return (
    <Bolum
      anahtar="gucluZayif"
      baslik={BOLUM.gucluZayif}
      ek={`${g.sezonAd ?? "?"} ${g.ligAd ?? ""}${g.takimAd ? `, ${g.takimAd}` : ""} · ${sayi(g.dakika)} dk · havuz ${sayi(
        g.havuzBoyu,
      )} oyuncu`}
      cumle={cumle}
      cumleBekleniyor
    >
      <div className="grid-2" style={{ gap: 12 }}>
        <KalemTablosu baslik="Güçlü (yüzdelik ≥ 75)" kalemler={g.guclu ?? []} />
        <KalemTablosu baslik="Zayıf (yüzdelik ≤ 25)" kalemler={g.zayif ?? []} />
      </div>
    </Bolum>
  );
}

function FormBolumu({ f }: { f: PremiumTransferForm }) {
  const s = f.sezonlar ?? [];
  return (
    <Bolum
      anahtar="form"
      baslik={BOLUM.form}
      ek={`eğilim ${EGILIM[f.egilim ?? ""] ?? f.egilim ?? "—"}${f.puanFarki != null ? ` (${isaretli(f.puanFarki, 2)} puan)` : ""}`}
    >
      {s.length === 0 ? (
        <div className="muted" style={{ fontSize: 13 }}>
          Sezon yok.
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Sezon</th>
                <th>Takım</th>
                <th style={{ textAlign: "right" }}>Maç</th>
                <th style={{ textAlign: "right" }}>İlk 11</th>
                <th style={{ textAlign: "right" }}>Dakika</th>
                <th style={{ textAlign: "right" }}>Gol</th>
                <th style={{ textAlign: "right" }}>Asist</th>
                <th style={{ textAlign: "right" }}>Puan</th>
              </tr>
            </thead>
            <tbody>
              {s.map((x, i) => (
                <tr key={i}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {x.sezonAd ?? "?"}
                    {x.ligAd && <div className="cell-sub">{x.ligAd}</div>}
                  </td>
                  <td>{x.takimAd ?? "—"}</td>
                  <td style={{ textAlign: "right" }}>{sayi(x.mac)}</td>
                  <td style={{ textAlign: "right" }}>{sayi(x.ilkOnbir)}</td>
                  <td style={{ textAlign: "right" }}>{sayi(x.dakika)}</td>
                  <td style={{ textAlign: "right" }}>{sayi(x.gol)}</td>
                  <td style={{ textAlign: "right" }}>{sayi(x.asist)}</td>
                  <td style={{ textAlign: "right" }} title={x.puan == null ? "puanlanmamış sezon" : undefined}>
                    {x.puan != null ? ondalik(x.puan, 2) : "—"}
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

function SakatlikBolumu({ s, cumle }: { s: PremiumTransferSakatlik; cumle?: string }) {
  const k = s.kayitlar ?? [];
  return (
    <Bolum
      anahtar="sakatlik"
      baslik={BOLUM.sakatlik}
      ek={
        <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
          {rozet(RISK, s.risk)}
          {s.suAnSakat && <span className="badge badge-flag">Şu an sakat</span>}
        </span>
      }
      cumle={cumle}
      cumleBekleniyor
    >
      <div className="cell-sub" style={{ fontSize: 13 }}>
        Son {sayi(s.pencereGun ?? 730)} gün: {sayi(s.sayi)} sakatlık · {sayi(s.toplamGun)} gün
        {s.kacirilanMac != null ? ` · ${sayi(s.kacirilanMac)} maç kaçırdı` : ""}
        {s.cezaSayisi ? ` · ${sayi(s.cezaSayisi)} ceza (ayrı)` : ""}
        {s.enUzun?.gun != null
          ? ` · en uzun ${sayi(s.enUzun.gun)} gün${s.enUzun.sebep ? ` (${s.enUzun.sebep})` : ""}`
          : ""}
      </div>
      {k.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Başlangıç</th>
                <th>Bitiş</th>
                <th>Sebep</th>
                <th style={{ textAlign: "right" }}>Gün</th>
                <th style={{ textAlign: "right" }}>Maç</th>
              </tr>
            </thead>
            <tbody>
              {k.map((x, i) => (
                <tr key={i}>
                  <td style={{ whiteSpace: "nowrap" }}>{x.baslangic ? tarih(x.baslangic, false) : "—"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{x.bitis ? tarih(x.bitis, false) : "sürüyor / bilinmiyor"}</td>
                  <td>
                    {x.sebep ?? x.sebepEn ?? "—"}
                    {x.turAdi && x.tur !== 1 ? <div className="cell-sub">{x.turAdi}</div> : null}
                  </td>
                  <td style={{ textAlign: "right" }}>{sayi(x.kacirilanGun)}</td>
                  <td style={{ textAlign: "right" }}>{sayi(x.kacirilanMac)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Bolum>
  );
}

function RakiplerBolumu({ r, cumle }: { r: PremiumTransferRakipler; cumle?: string }) {
  const o = r.oyuncular ?? [];
  return (
    <Bolum
      anahtar="rakipler"
      baslik={BOLUM.rakipler}
      ek={
        <>
          {rozet(ROL, r.rol)}{" "}
          {r.mevkiAdi ?? r.mevki ?? "?"} · {sayi(r.mevkiSayisi)} rakip
          {r.degerSirasi != null ? ` · değer sırası ${r.degerSirasi}` : ""}
          {r.ilk11Kontenjani != null ? ` · ilk 11 kontenjanı ${r.ilk11Kontenjani}` : ""}
          {r.sezonAd ? ` · ${r.sezonAd}` : ""}
        </>
      }
      cumle={cumle}
      cumleBekleniyor
    >
      {r.enCokOynayan?.ad && (
        <div className="cell-sub" style={{ fontSize: 13 }}>
          En çok oynayan: {r.enCokOynayan.ad}
          {r.enCokOynayan.dakika != null ? ` (${sayi(r.enCokOynayan.dakika)} dk, ${sayi(r.enCokOynayan.mac)} maç)` : ""}
        </div>
      )}
      {o.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Oyuncu</th>
                <th style={{ textAlign: "right" }}>Yaş</th>
                <th style={{ textAlign: "right" }}>Değer</th>
                <th style={{ textAlign: "right" }}>Dakika</th>
                <th style={{ textAlign: "right" }}>Maç</th>
              </tr>
            </thead>
            <tbody>
              {o.map((x, i) => (
                <tr key={x.id ?? i}>
                  <td>
                    {x.ad ?? "?"}
                    {x.id != null && <div className="cell-sub">#{x.id}</div>}
                  </td>
                  <td style={{ textAlign: "right" }}>{sayi(x.yas)}</td>
                  <td style={{ textAlign: "right" }}>{x.deger != null ? para(x.deger, x.birim) : "—"}</td>
                  <td style={{ textAlign: "right" }} title={x.dakika == null ? "yeni takımın bu sezon verisi yok" : undefined}>
                    {x.dakika != null ? sayi(x.dakika) : "—"}
                  </td>
                  <td style={{ textAlign: "right" }}>{x.mac != null ? sayi(x.mac) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Bolum>
  );
}

function KatkiTablosu({ baslik, kalemler }: { baslik: string; kalemler: PremiumTransferKatkiKalemi[] }) {
  if (kalemler.length === 0) {
    return (
      <div className="muted" style={{ fontSize: 13 }}>
        {baslik}: yok.
      </div>
    );
  }
  // minWidth 0: .grid-2'nin 1fr sütunu tabloya göre genişleyip dar ekranda pencereyi taşırmasın.
  return (
    <div style={{ minWidth: 0 }}>
      <div className="muted" style={{ fontSize: 12.5, marginBottom: 4 }}>
        {baslik}
      </div>
      <div className="table-wrap">
        <table className="data-table premium-sik">
          <thead>
            <tr>
              <th>Kalem</th>
              <th style={{ textAlign: "right" }}>Oyuncu</th>
              <th style={{ textAlign: "right" }}>Rakipler</th>
              <th style={{ textAlign: "right" }}>Fark</th>
            </tr>
          </thead>
          <tbody>
            {kalemler.map((k, i) => (
              <tr key={k.kod ?? i}>
                <td>
                  {k.ad ?? k.kod}
                  {k.dusukIyi && <span className="muted"> (düşük iyi)</span>}
                </td>
                <td style={{ textAlign: "right" }}>{ondalik(k.oyuncu, 2)}</td>
                <td style={{ textAlign: "right" }}>{ondalik(k.rakip, 2)}</td>
                <td style={{ textAlign: "right" }}>{yuzdeIsaretli(k.farkYuzde, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function KatkiBolumu({ k, cumle }: { k: PremiumTransferKatki; cumle?: string }) {
  return (
    <Bolum
      anahtar="katki"
      baslik={BOLUM.katki}
      ek={`90 dk'da, ${sayi(k.rakipSayisi)} rakibin ortalamasıyla · ${sayi(k.ortakKalem)} ortak kalem`}
      cumle={cumle}
      cumleBekleniyor
    >
      <div className="cell-sub" style={{ fontSize: 13 }}>
        Oyuncu: {k.sezonAd ?? "?"} {k.ligAd ?? ""} · rakipler: {k.yeniSezonAd ?? "?"} {k.yeniLigAd ?? ""}
        {k.ligFarki ? " · farklı lig (uygulama not düşer)" : ""}
      </div>
      <div className="grid-2" style={{ gap: 12 }}>
        <KatkiTablosu baslik="Artılar (fark ≥ +%20)" kalemler={k.artilar ?? []} />
        <KatkiTablosu baslik="Eksiler (fark ≤ −%20, düşük iyi kalemde ters)" kalemler={k.eksiler ?? []} />
      </div>
    </Bolum>
  );
}

function RaporGovdesi({ r }: { r: PremiumTransferRaporu }) {
  const y = r.yorumlar ?? {};
  const eksikler = Object.entries(r.eksikler ?? {});
  return (
    <>
      <div style={{ display: "grid", gap: 6 }}>
        {r.baslik && (
          <div style={{ fontWeight: 600, fontSize: 14, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <span>{r.baslik}</span>
            {r.baslikKaynagi === "KOD" && (
              <KodRozeti
                metin="kod başlığı"
                title="Modelin başlığı yazılmadı ya da kodun hükmüyle çeliştiği için atıldı: başlık kodun."
              />
            )}
          </div>
        )}
        {r.ozet && <div className="premium-soru-metin">{r.ozet}</div>}
        <div className="muted" style={{ fontSize: 12.5 }}>
          Sayılar ve hükümler kodun; başlık, özet ve bölüm cümleleri modelin
          {r.uretildi ? ` · yazıldı ${tarih(r.uretildi)}` : ""}
        </div>
      </div>
      {r.bedel && <BedelBolumu b={r.bedel} cumle={y.bedel} />}
      {r.gucluZayif && <GucluZayifBolumu g={r.gucluZayif} cumle={y.gucluZayif} />}
      {r.form && <FormBolumu f={r.form} />}
      {r.sakatlik && <SakatlikBolumu s={r.sakatlik} cumle={y.sakatlik} />}
      {r.rakipler && <RakiplerBolumu r={r.rakipler} cumle={y.rakipler} />}
      {r.katki && <KatkiBolumu k={r.katki} cumle={y.katki} />}
      {eksikler.length > 0 && (
        <div style={{ display: "grid", gap: 6 }} data-transfer-eksikler>
          <div style={{ fontWeight: 600 }}>Yazılmayan bölümler</div>
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 2, fontSize: 13 }}>
            {eksikler.map(([b, g]) => (
              <li key={b}>
                <b>{BOLUM[b] ?? b}</b>: {g}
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
  | { tur: "URET"; oyuncuId: number; takimId: number | null; ad: string };

const ISLEM_METNI: Record<Islem["tur"], { baslik: string; uyari: string; onay: string; tehlikeli?: boolean }> = {
  YENIDEN: {
    baslik: "Transfer raporunu yeniden üret",
    uyari:
      "Bölümler kodla yeniden hesaplanır (oyuncu ve takım verisi motordan yeniden okunur), başlık, özet ve cümleler " +
      "yapay zekâyla yeniden yazılır (web araması yok; Haiku'da ~$0,001). Hazır rapor yenisi yazılana kadar " +
      "uygulamada kalır. Hata vermiş ya da verisiz rapor yeniden sıraya girer. Deneme deftere ve maliyete yazılır.",
    onay: "Üret",
  },
  GIZLE: {
    baslik: "Transfer raporunu gizle",
    uyari:
      "Rapor uygulamadan (liste, oyuncu kartı, ayrıntı) kalkar. Kayıt ve üretim defteri silinmez; istenince yeniden " +
      "gösterilir.",
    onay: "Gizle",
    tehlikeli: true,
  },
  GOSTER: {
    baslik: "Transfer raporunu göster",
    uyari: "Rapor (hazırsa) yeniden uygulamada görünür.",
    onay: "Göster",
  },
  URET: {
    baslik: "Transfer raporunu elle üret",
    uyari:
      "Oyuncunun son 365 gündeki gelen transferi (kiralık, transfer, imza; takım verildiyse o takıma gelen) bulunur. " +
      "Lig ve favori şartı aranmaz, günlük tavana bakılmaz (yeni satır açarsa sayılır). Aynı oyuncu ve takım için ±30 " +
      "gün içinde rapor varsa o rapor yeniden üretilir. Bu yoldan açılan raporun bildirimi gitmez.",
    onay: "Üret",
  },
};

function TransferRaporuDetayi({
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
  const [veri, setVeri] = useState<{ anahtar: string; d: PremiumTransferRaporuDetayi } | null>(null);
  const [hata, setHata] = useState<{ anahtar: string; metin: string } | null>(null);
  const anahtar = `${id}|${surumDis}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${id}|${surumDis}`;
    apiPremiumTransferRaporu(id).then(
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

  // Başka bir raporun (geç gelen) yanıtı bu pencerede çizilmez.
  const d = veri && veri.anahtar.startsWith(`${id}|`) ? veri.d : null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const hataBu = hata && hata.anahtar.startsWith(`${id}|`) ? hata.metin : null;
  const r = d?.satir ?? null;
  const ad = r ? raporAdi(r) : `Transfer raporu #${id}`;
  const kunye = d?.rapor?.kunye ?? d?.kunye ?? null;

  return (
    <div ref={pencere} className="modal-overlay" onClick={onKapat} data-transfer-raporu={id}>
      <div className="modal" style={{ maxWidth: 940 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="card-title" style={{ margin: 0, minWidth: 0, overflowWrap: "anywhere" }}>
            {ad} · transfer etki raporu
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
                <HukumRozetleri h={r.hukum} />
                <span className="muted" style={{ fontSize: 13 }}>
                  {r.lig ?? (r.ligId != null ? `Lig ${r.ligId}` : "")} · rapor #{r.id} · oyuncu #{r.oyuncuId} · takım #
                  {r.takimId}
                </span>
              </div>
              <div className="muted" style={{ fontSize: 13 }}>
                Toplam {dolar(r.toplamMaliyet ?? 0, 4)}
                {r.olusturuldu ? ` · açıldı ${tarih(r.olusturuldu)}` : ""}
                {r.uretildi ? ` · yazıldı ${tarih(r.uretildi)}` : ""}
                {r.bildirimZamani
                  ? ` · bildirim ${tarih(r.bildirimZamani)} (${sayi(r.bildirimSayisi ?? 0)} kişi)`
                  : " · bildirim yok"}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={r.durum === "ISLENIYOR"}
                  title={r.durum === "ISLENIYOR" ? "Rapor şu an üretiliyor" : undefined}
                  onClick={() => onIslem({ tur: "YENIDEN", id: r.id, ad })}
                >
                  Yeniden üret
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => onIslem({ tur: r.gizli ? "GOSTER" : "GIZLE", id: r.id, ad })}
                >
                  {r.gizli ? "Göster" : "Gizle"}
                </button>
              </div>
              {r.durum === "VERISIZ" && (
                <div className="alert alert-info">
                  Verisiz: bedel–değer, güçlü-zayıf, form, rakipler ve katkının hiçbiri hesaplanamadı (model çağrılmadı,
                  tavana sayılmadı). Oyuncunun verisi gelirse &quot;Yeniden üret&quot; ile yeniden denenir.
                </div>
              )}
              {(r.durum === "BEKLIYOR" || r.durum === "ISLENIYOR") && (
                <div className="alert alert-info">
                  {r.durum === "ISLENIYOR" ? "Rapor şu an üretiliyor." : "Rapor üreticinin sırasında."} Uygulamada
                  &quot;hazırlanıyor&quot; görünür.
                </div>
              )}
              {r.hata && <div className="alert alert-error">Son hata: {r.hata}</div>}
              {r.gizli && <div className="alert alert-warning">Gizli: rapor uygulamada görünmüyor.</div>}

              {kunye && <Kunye k={kunye} />}

              {d.rapor ? (
                <RaporGovdesi r={d.rapor} />
              ) : (
                <div className="muted">Bu transferin raporu henüz hesaplanmadı.</div>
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
                              {u.sureMs != null ? `${(u.sureMs / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn` : "—"}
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

type Istek = { durum: PremiumTransferRaporuSuzgeci; q: string; surum: number; boyut: number };

type Veri = {
  anahtar: string;
  sayilar: PremiumTransferRaporuListesi["sayilar"];
  satirlar: PremiumTransferRaporuSatiri[];
  sonraki?: number;
};

function istekAnahtari(i: Istek): string {
  return `${i.durum}|${i.q}|${i.surum}|${i.boyut}`;
}

export default function TransferRaporlariSekmesi({ baslangicId = null }: { baslangicId?: number | null }) {
  const [istek, setIstek] = useState<Istek>({ durum: "TUMU", q: "", surum: 0, boyut: BOYUT });
  const [veri, setVeri] = useState<Veri | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [devamHata, setDevamHata] = useState<string | null>(null);
  const [devamYukleniyor, setDevamYukleniyor] = useState(false);
  const [bilgi, setBilgi] = useState<{ metin: string; id?: number } | null>(null);
  // Bildirimler sekmesindeki "Rapor #…" bağlantısından gelen rapor açık başlar.
  const [acik, setAcik] = useState<number | null>(baslangicId);
  const [islem, setIslem] = useState<Islem | null>(null);
  const [arama, setArama] = useState("");
  const [oyuncuGirdi, setOyuncuGirdi] = useState("");
  const [takimGirdi, setTakimGirdi] = useState("");
  const [uretHata, setUretHata] = useState<string | null>(null);
  // Üretimden sonraki gecikmeli tazeleme; sekme kapanınca iptal.
  const zamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);

  const anahtar = istekAnahtari(istek);

  useEffect(() => {
    let iptal = false;
    const istenen = istekAnahtari(istek);
    apiPremiumTransferRaporlari({ durum: istek.durum, q: istek.q || null, boyut: istek.boyut }).then(
      (l) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, sayilar: l.sayilar, satirlar: l.satirlar, sonraki: l.sonraki });
        setHata(null);
        setDevamHata(null);
      },
      (e) => {
        if (!iptal) setHata(okumaHatasi(e, "Transfer etki raporu", "V118"));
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
      const l = await apiPremiumTransferRaporlari({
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
      const y = await apiPremiumTransferRaporuUret(i.oyuncuId, i.takimId, gerekce);
      setBilgi({
        metin: `${i.ad}: ${y?.mesaj ?? "Transfer raporu sıraya alındı."} Rapor #${y.id} ${
          y.yeni === false ? "(var olan rapor yeniden üretiliyor)" : "(yeni satır)"
        }; birkaç saniye içinde yazılır, liste kendiliğinden tazelenir.`,
        id: y.id,
      });
      setIslem(null);
      setOyuncuGirdi("");
      setTakimGirdi("");
      tazele();
      sonraTazele();
    } else if (i.tur === "YENIDEN") {
      const y = await apiPremiumTransferRaporuYeniden(i.id, gerekce);
      setBilgi({
        metin: `${i.ad}: ${y?.mesaj ?? "Transfer raporu sıraya alındı."} Birkaç saniye içinde yazılır; liste kendiliğinden tazelenir.`,
        id: i.id,
      });
      setIslem(null);
      tazele();
      sonraTazele();
    } else {
      const gizli = i.tur === "GIZLE";
      const satir = await apiPremiumTransferRaporuGizle(i.id, gizli, gerekce);
      setBilgi({ metin: gizli ? `${i.ad}: rapor gizlendi.` : `${i.ad}: rapor yeniden görünür.` });
      setIslem(null);
      // Satır yerinde güncellenir (sayaçlar tazelemeyle).
      setVeri((v) => (v ? { ...v, satirlar: v.satirlar.map((s) => (s.id === satir.id ? satir : s)) } : v));
      tazele();
    }
  }

  function elleUret() {
    const o = oyuncuGirdi.trim();
    const t = takimGirdi.trim();
    if (!/^\d{1,12}$/.test(o)) {
      setUretHata("Oyuncu kimliği yalnız rakam olmalı.");
      return;
    }
    if (t && !/^\d{1,12}$/.test(t)) {
      setUretHata("Takım kimliği boş ya da yalnız rakam olmalı.");
      return;
    }
    setUretHata(null);
    setBilgi(null);
    setIslem({
      tur: "URET",
      oyuncuId: Number(o),
      takimId: t ? Number(t) : null,
      ad: `Oyuncu #${o}${t ? ` → takım #${t}` : ""}`,
    });
  }

  function ara(q: string) {
    setIstek((i) => ({ ...i, q: q.trim().slice(0, 60), surum: i.surum + 1, boyut: BOYUT }));
  }

  const bayat = !!veri && veri.anahtar !== anahtar;
  const s = veri?.sayilar ?? null;
  const islemMetni = islem ? ISLEM_METNI[islem.tur] : null;
  const islemKonusu = islem
    ? islem.tur === "URET"
      ? islem.ad
      : `${islem.ad} (#${islem.id})`
    : "";

  // minmax(0, 1fr): geniş tablo ızgarayı (ve sayfayı) genişletmesin, kendi kutusunda kaysın.
  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <TeleskorAyarlarClient anahtarlar={AYARLAR} baslik="Transfer etki raporu" />
      <div
        className="card card-pad"
        style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
        data-transfer-bilgi
      >
        <div className="muted" style={{ fontSize: 12.5, flex: "1 1 320px", minWidth: 0 }}>
          Premium üyelerin favori takımına ya da transfer raporu liglerinin takımlarına gelen oyuncu (kiralık, transfer,
          imza) için &quot;takımına ne katar?&quot; raporu: bedel ve değer, güçlü ve zayıf yanlar, form, sakatlık,
          mevkideki rakipler, katkı. Sayılar ve hükümler kodla, başlık ve cümleler yapay zekâyla yazılır (web araması
          yok); transfer başına tek rapor, herkes aynısını okur. Elle üretilen raporun bildirimi gitmez.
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
        <div className={`stat-grid${kutuSinifi(7)}`} data-transfer-sayilar>
          <Kutu
            baslik="Bugün açılan"
            deger={`${sayi(s.bugunAcilan)} / ${sayi(s.tavan)}`}
            ipucu="günlük tavan · Türkiye günü (verisiz sayılmaz)"
          />
          <Kutu baslik="Bugün hazır" deger={sayi(s.bugunHazir)} ipucu="bugün yazılan" />
          <Kutu baslik="Hazır" deger={sayi(s.hazir)} ipucu="uygulamada görünen (gizli hariç)" />
          <Kutu baslik="Bekliyor" deger={sayi(s.bekliyor)} ipucu="sırada, üretiliyor ya da yeniden üretilecek" />
          <Kutu baslik="Hata" deger={sayi(s.hata)} ipucu="30 dk sonra yeniden denenir (en çok 3)" />
          <Kutu baslik="Verisiz" deger={sayi(s.verisiz)} ipucu="hiçbir bölüm hesaplanamadı, model çağrılmadı" />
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
        data-transfer-elle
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
        <input
          className="input"
          inputMode="numeric"
          aria-label="Takım kimliği (isteğe bağlı)"
          placeholder="Takım (isteğe bağlı)"
          value={takimGirdi}
          onChange={(e) => setTakimGirdi(e.target.value)}
          style={{ width: 170 }}
        />
        <button type="submit" className="btn btn-ghost btn-sm">
          Üret
        </button>
        <span className="muted" style={{ fontSize: 12.5, flex: "1 1 260px", minWidth: 0 }}>
          Oyuncunun son 365 gündeki gelen transferi; takım verilirse o takıma gelen. Lig ve favori şartı aranmaz,
          günlük tavana bakılmaz.
        </span>
        {uretHata && (
          <span style={{ color: "var(--danger)", fontSize: 13 }} role="alert">
            {uretHata}
          </span>
        )}
      </form>

      <div className="card card-pad" aria-busy={bayat} style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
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
            <span className="muted" style={{ marginLeft: "auto", fontSize: 12.5 }}>
              {sayi(veri.satirlar.length)} rapor{veri.sonraki ? " (devamı var)" : ""}
              {istek.q ? ` · "${istek.q}"` : ""} · en yeni önce
            </span>
          )}
        </form>
        {!veri ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : veri.satirlar.length === 0 ? (
          <div className="muted">{bayat ? "Yükleniyor…" : istek.q ? "Bu aramada rapor yok." : "Bu süzgeçte rapor yok."}</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Oyuncu</th>
                  <th>Transfer</th>
                  <th>Tür</th>
                  <th>Sebep</th>
                  <th>Durum</th>
                  <th>Hüküm</th>
                  <th style={{ textAlign: "right" }}>Maliyet</th>
                  <th>Bildirim</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {veri.satirlar.map((r) => {
                  const ad = raporAdi(r);
                  return (
                    <tr key={r.id} data-transfer-satiri={r.id}>
                      <td style={{ minWidth: 150 }}>
                        <div className="cell-title">{r.oyuncu ?? `Oyuncu #${r.oyuncuId}`}</div>
                        <div className="cell-sub">
                          #{r.oyuncuId} · rapor #{r.id}
                        </div>
                      </td>
                      <td style={{ minWidth: 190 }}>
                        <div>
                          {r.eskiTakim ?? "?"} → <b>{r.takim ?? `Takım #${r.takimId}`}</b>
                        </div>
                        <div className="cell-sub">{r.lig ?? (r.ligId != null ? `Lig ${r.ligId}` : "—")}</div>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {turAdi(r.tur)}
                        {r.bedelMetni && r.bedelMetni !== turAdi(r.tur) ? ` · ${r.bedelMetni}` : ""}
                        <div className="cell-sub">{r.transferTarihi ? tarih(r.transferTarihi, false) : "—"}</div>
                      </td>
                      <td>
                        <SebepRozeti sebep={r.sebep} />
                      </td>
                      <td>
                        <DurumRozetleri r={r} />
                        {r.hata && (
                          <div className="cell-sub" style={{ color: "var(--danger)", maxWidth: 240 }}>
                            {r.hata}
                          </div>
                        )}
                      </td>
                      <td style={{ minWidth: 150 }}>
                        <HukumRozetleri h={r.hukum} />
                      </td>
                      <td style={{ textAlign: "right" }}>{dolar(r.toplamMaliyet ?? 0, 4)}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {r.bildirimZamani ? (
                          <>
                            {tarih(r.bildirimZamani)}
                            <div className="cell-sub">{sayi(r.bildirimSayisi ?? 0)} kişi</div>
                          </>
                        ) : (r.bildirimSayisi ?? 0) > 0 ? (
                          <span>{sayi(r.bildirimSayisi)} kişi</span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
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
                            title={r.durum === "ISLENIYOR" ? "Rapor şu an üretiliyor" : undefined}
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
        <TransferRaporuDetayi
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
          alanIpucu={islem.tur === "URET" ? "Örn. Ocak transferi, rapor istendi" : "Örn. Oyuncunun verisi düzeldi"}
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
