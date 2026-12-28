"use client";

import { useCallback, useEffect, useState } from "react";
import {
  apiPremiumOzet,
  apiPremiumUyeler,
  apiPremiumUyelikVer,
  apiPremiumUyelikAl,
  apiPremiumRehberler,
  apiPremiumRehber,
  apiPremiumUret,
  apiPremiumGizle,
  apiPremiumSonuc,
  apiPremiumMaclar,
  apiPremiumYorumUret,
  apiTeleskorUsers,
  apiPremiumKocYorumlari,
  apiPremiumKocYorumuSil,
  apiPremiumKarsilastirmaYorumlari,
  apiPremiumKarsilastirmaYorumuSil,
  apiPremiumCanliOzetler,
  apiPremiumCanliOzetSil,
} from "@/lib/api-client";
import type {
  PremiumKarneDonemi,
  PremiumKarneOrani,
  PremiumMac,
  PremiumMacListesi,
  PremiumOzet,
  PremiumRehberDetayi,
  PremiumRehberSatiri,
  PremiumRehberSayfasi,
  PremiumTercih,
  PremiumUye,
  PremiumYorum,
  PremiumYorumTuru,
  TeleskorUserSummary,
  PremiumKocYorumu,
  PremiumKarsilastirmaYorumu,
  PremiumCanliOzet,
  PremiumCanliOzetDefteri,
} from "@/lib/types";
import TeleskorOnayModal from "./TeleskorOnayModal";
import { useEscIleKapat } from "@/lib/esc-kapat";
import TeleskorAyarlarClient from "./TeleskorAyarlarClient";
import OlcumSekmesi from "./premium/OlcumSekmesi";
import SorularSekmesi from "./premium/SorularSekmesi";
import KuponYorumlariSekmesi from "./premium/KuponYorumlariSekmesi";
import SatinAlmalarSekmesi from "./premium/SatinAlmalarSekmesi";
import YorumDefteriSekmesi, { type YorumDefteriAyari } from "./premium/YorumDefteriSekmesi";
import BildirimlerSekmesi from "./premium/BildirimlerSekmesi";
import YarismaSekmesi from "./premium/YarismaSekmesi";
import AnketlerSekmesi from "./premium/AnketlerSekmesi";
import ErkenErisimSekmesi from "./premium/ErkenErisimSekmesi";
import MacAnalizleriSekmesi from "./premium/MacAnalizleriSekmesi";
import TransferRaporlariSekmesi from "./premium/TransferRaporlariSekmesi";
import BrifinglerSekmesi from "./premium/BrifinglerSekmesi";
import OyuncuRaporlariSekmesi from "./premium/OyuncuRaporlariSekmesi";
import LejyonerSekmesi from "./premium/LejyonerSekmesi";
import DosyalarSekmesi, { DosyaHazirlatModal, IstihbaratBolumu, hazirlatMesaji } from "./premium/DosyalarSekmesi";
import KalibrasyonSekmesi, { OlasilikSiniriNotu, RehberIsabetTablosu } from "./premium/KalibrasyonSekmesi";
import { Kutu, MetinKutusu, bugunTR, dolar, hataMetni, kutuSinifi, sayi, tarih } from "./premium/ortak";

/**
 * TELE SKOR PREMIUM — panelin tek sayfası (api-1 V97; Serhat: "şimdilik bir
 * hesaba vereceğiz, premium kısmını admin her şeyiyle panelden kontrol
 * edebilsin").
 *
 * Sekmeler: Özet (durum, maliyet, karne) · Ölçüm (V99: huni, lig başına
 * maliyet / okunma, okunmayan rehberler) · Kalibrasyon (katman 4: olasılıkların
 * isabeti, Brier; olasılık sınırının etkisi) · Üyeler (ver / süre / kaldır) ·
 * Satın almalar (V113 mağaza ödemesi: kip, yapılandırma, abonelikler, bildirimler;
 * V114 kancalar ve ücretsiz hak ayarları) ·
 * Rehberler (liste, ayrıntı, gizle, yeniden üret, sonuç, V99 devre / maç sonu
 * yorumu) · Takım dosyaları (V100 istihbarat: bulgular, kaynaklar, kodla
 * atılanlar, bulgu gizleme, elle hazırlatma) · Sorular (V99 "Bu maça sor") ·
 * Kupon yorumları (V102 "Kuponumu yorumla": ayaklar, toplam, yorum, silme; V124 altta kupon fotoğrafı okumaları:
 * ayarlar, okunan / hazır ayak, durum sayıları, maliyet, hata — görsel yok) ·
 * Koç yorumları (V104) ve Karşılaştırma yorumları (V106): ortak defter, silme ·
 * Canlı özetler (V115 "Ne kaçırdım?" yapay zekâ özeti: aynı defter, maçla süzme, silme) ·
 * Maç analizleri (V115 maç sonu analizi: sayaçlar, süzgeç, ayrıntı, gizle / göster, yeniden ya da maç kimliğiyle üret) ·
 * Transfer raporları (V118 transfer etki raporu: sayaçlar, süzgeç, arama, imleçli liste, ayrıntı, gizle / göster,
 * yeniden ya da oyuncu kimliğiyle üret) ·
 * Brifing ve bülten (V119 maç günü brifingi + Pazartesi bülteni: sayaçlar, tür / durum süzgeci, arama, imleçli liste,
 * ayrıntı, gizle / göster, yeniden ya da takım + maç / hafta ile üret) ·
 * Scout raporları (V120 oyuncu scout raporu: sayaçlar, durum süzgeci, arama, imleçli liste, ayrıntı, gizle / göster,
 * yeniden ya da oyuncu kimliğiyle üret) ·
 * Lejyoner bülteni (V121 yurt dışındaki millî oyuncuların haftası: haftalar, ayrıntı, gizle / göster, yeniden ya da
 * hafta ile üret; elle liste EKLE / CIKAR; motorun bugünkü listesinin önizlemesi) ·
 * Bildirimler (V105 favori takım bildirimleri, salt okuma) · Haftalık yarışma
 * (V107: sıralama, kazananlar, elle ödeme) · Anketler (V109: yaz, yayımla, kapat, sonuç, yorumlar) · Erken
 * erişim (yalnız Premium'a açık özellikler) · Maç seç (herhangi bir maç için elle üretim; V100 iki takımın dosyası) ·
 * Ayarlar (Uygulama Ayarları'nın Premium grubu).
 * Kural api-1'de; her yazma gerekçe ister ve denetime geçer.
 */

type Sekme =
  | "ozet"
  | "olcum"
  | "kalibrasyon"
  | "uyeler"
  | "satinAlmalar"
  | "rehberler"
  | "dosyalar"
  | "sorular"
  | "kuponlar"
  | "koc"
  | "karsilastirma"
  | "canliOzet"
  | "macAnalizi"
  | "transfer"
  | "brifing"
  | "scout"
  | "lejyoner"
  | "bildirimler"
  | "yarisma"
  | "anketler"
  | "erken"
  | "maclar"
  | "ayarlar";

const SEKMELER: { kod: Sekme; ad: string }[] = [
  { kod: "ozet", ad: "Özet" },
  { kod: "olcum", ad: "Ölçüm" },
  { kod: "kalibrasyon", ad: "Kalibrasyon" },
  { kod: "uyeler", ad: "Üyeler" },
  { kod: "satinAlmalar", ad: "Satın almalar" },
  { kod: "rehberler", ad: "Rehberler" },
  { kod: "dosyalar", ad: "Takım dosyaları" },
  { kod: "sorular", ad: "Sorular" },
  { kod: "kuponlar", ad: "Kupon yorumları" },
  { kod: "koc", ad: "Koç yorumları" },
  { kod: "karsilastirma", ad: "Karşılaştırma yorumları" },
  { kod: "canliOzet", ad: "Canlı özetler" },
  { kod: "macAnalizi", ad: "Maç analizleri" },
  { kod: "transfer", ad: "Transfer raporları" },
  { kod: "brifing", ad: "Brifing ve bülten" },
  { kod: "scout", ad: "Scout raporları" },
  { kod: "lejyoner", ad: "Lejyoner bülteni" },
  { kod: "bildirimler", ad: "Bildirimler" },
  { kod: "yarisma", ad: "Haftalık yarışma" },
  { kod: "anketler", ad: "Anketler" },
  { kod: "erken", ad: "Erken erişim" },
  { kod: "maclar", ad: "Maç seç / üret" },
  { kod: "ayarlar", ad: "Ayarlar" },
];

/** V104: tahmin koçu yorumları — dönem ve yorum anındaki karne özeti. */
const KOC_DEFTERI: YorumDefteriAyari<PremiumKocYorumu> = {
  baslik: "Koç yorumları",
  surum: "V104",
  ayarBasligi: "Tahmin karnem ve koç",
  ayarlar: ["premium_karne_acik", "premium_koc_acik", "premium_koc_gunluk", "premium_koc_gunluk_tavan"],
  aciklama:
    "Kullanıcının kendi tahmin karnesine yapay zekâ koçunun yorumu. Karne sayıları yorum istendiği anda kodla " +
    "hesaplanır ve modele kimliksiz gider; hata alan yorumun hakkı kullanıcıya geri verilir.",
  getir: apiPremiumKocYorumlari,
  sil: apiPremiumKocYorumuSil,
  konu: (y) => {
    const o = y.ozet ?? {};
    const donem = y.gun ? `son ${y.gun} gün` : "tüm zamanlar";
    const isabet = typeof o.isabet === "number" ? `, %${o.isabet.toLocaleString("tr-TR")}` : "";
    return (
      <span className="muted">
        {donem} · {o.ayak ?? 0} sonuçlanan ayak{isabet}
      </span>
    );
  },
  tanim: (y) => (y.gun ? `son ${y.gun} günün karnesi` : "tüm zamanların karnesi"),
  bos: "Henüz koç yorumu yok.",
};

/** V106: oyuncu karşılaştırması yorumları — sıralı ikili. */
const KARSILASTIRMA_DEFTERI: YorumDefteriAyari<PremiumKarsilastirmaYorumu> = {
  baslik: "Karşılaştırma yorumları",
  surum: "V106",
  ayarBasligi: "Oyuncu karşılaştırması yorumu",
  ayarlar: ["premium_karsilastirma_acik", "premium_karsilastirma_gunluk", "premium_karsilastirma_gunluk_tavan"],
  aciklama:
    "Oyuncu karşılaştırma ekranındaki yapay zekâ yorumu. Veri istek anında motordan okunur, modele kimliksiz ve " +
    "görselsiz gider; hata alan yorumun hakkı kullanıcıya geri verilir.",
  getir: apiPremiumKarsilastirmaYorumlari,
  sil: apiPremiumKarsilastirmaYorumuSil,
  konu: (y) => (
    <span>
      {y.aAd ?? `#${y.a}`} <span className="muted">-</span> {y.bAd ?? `#${y.b}`}
    </span>
  ),
  tanim: (y) => `${y.aAd ?? y.a} - ${y.bAd ?? y.b}`,
  bos: "Henüz karşılaştırma yorumu yok.",
};

/**
 * V115: "Ne kaçırdım?" canlı yapay zekâ özeti — maç + an (skor, kırmızı kart,
 * 15 dakikalık dilim, VAR iptali) başına tek satır; kişiye bağlı değil.
 */
const CANLI_OZET_DEFTERI: YorumDefteriAyari<PremiumCanliOzet, PremiumCanliOzetDefteri> = {
  baslik: "Canlı özetler",
  surum: "V115",
  ayarBasligi: "Ne kaçırdım? yapay zekâ özeti",
  ayarlar: [
    "premium_canli_ozet_acik",
    "premium_canli_ozet_ligler",
    "premium_canli_ozet_gunluk_tavan",
    "premium_canli_ozet_kisi_gunluk",
    "premium_canli_model",
  ],
  aciklama:
    "Canlı maçta Premium üyenin açtığı maçın o ana kadarki özeti. Aynı skor, kırmızı kart ve 15 dakikalık dilimde " +
    "herkes aynı metni okur; hata alan özetin hakkı günlük tavana geri döner.",
  getir: apiPremiumCanliOzetler,
  sil: apiPremiumCanliOzetSil,
  konu: (y) => (
    <span>
      {y.macAdi ?? `Maç #${y.macId}`} · {y.skor ?? "?"} · {y.zamanEtiketi ?? "?"}{" "}
      <span className="muted" title="Özetin imzası: skor | kırmızı kart | devre ve 15 dakikalık dilim | VAR iptali">
        {y.imza}
      </span>
    </span>
  ),
  kim: (y) => <span className="muted">Maç #{y.macId}</span>,
  tanim: (y) => `${y.macAdi ?? `Maç #${y.macId}`}, ${y.zamanEtiketi ?? y.imza}`,
  bos: "Henüz canlı özet yok.",
  birim: { ad: "özet", iyelik: "özeti" },
  ust: (s) =>
    s.bugun ? (
      <span data-canli-ozet-bugun>
        Bugün:{" "}
        <b>
          {sayi(s.bugun.uretilen)} / {sayi(s.bugun.tavan)}
        </b>{" "}
        · {sayi(s.bugun.hata)} hata
      </span>
    ) : null,
  ayrinti: (y) => (
    <div className="muted" style={{ fontSize: 12 }}>
      {y.model ?? "model —"}
      {y.girdiToken != null ? ` · ${sayi(y.girdiToken)} / ${sayi(y.ciktiToken ?? 0)} token` : ""}
      {y.sureMs != null ? ` · ${(y.sureMs / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn` : ""}
      {y.ligId != null ? ` · lig ${y.ligId}` : ""} · imza <code>{y.imza}</code>
    </div>
  ),
  hataIadesi: "Ortak günlük tavandaki hak geri verildi (üyenin kişi başı sayacı iade edilmez).",
  silUyarisi: (y) =>
    `#${y.id} (${y.macAdi ?? `Maç #${y.macId}`}, ${y.zamanEtiketi ?? y.imza}): özet kalıcı olarak silinir; aynı an ` +
    "(skor, kırmızı kart, 15 dakikalık dilim) bir sonraki istekte yeniden üretilebilir. Denetim kaydına işlem ve " +
    "gerekçe yazılır; özet metni yazılmaz.",
  macSuzgeci: true,
};

function saat(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" });
}

function oran(o?: PremiumKarneOrani): string {
  if (!o || o.toplam === 0) return "—";
  return `%${Math.round((o.tuttu * 100) / o.toplam)} (${o.tuttu}/${o.toplam})`;
}

function macAdi(k: PremiumRehberSatiri["kunye"]): string {
  if (!k) return "?";
  if (k.ev?.ad || k.dep?.ad) return `${k.ev?.ad ?? "?"} - ${k.dep?.ad ?? "?"}`;
  return k.mac ?? "?";
}

const SONUC_ROZETI: Record<string, { sinif: string; ad: string }> = {
  TUTTU: { sinif: "badge badge-published", ad: "Tuttu" },
  TUTMADI: { sinif: "badge badge-flag", ad: "Tutmadı" },
};

function SonucRozeti({ s }: { s?: string | null }) {
  if (!s) return <span className="muted">—</span>;
  const r = SONUC_ROZETI[s];
  return r ? <span className={r.sinif}>{r.ad}</span> : <span className="badge">{s}</span>;
}

function DurumRozeti({ r }: { r: Pick<PremiumRehberSatiri, "durum" | "gizli" | "uretiliyor" | "sonucDurumu"> }) {
  return (
    <span style={{ display: "inline-flex", gap: 4, flexWrap: "wrap" }}>
      {r.uretiliyor ? (
        <span className="badge badge-scheduled">Üretiliyor</span>
      ) : r.durum === "HATA" ? (
        <span className="badge badge-flag">Hata</span>
      ) : r.durum === "BEKLIYOR" ? (
        <span className="badge badge-scheduled">Bekliyor</span>
      ) : (
        <span className="badge badge-published">Hazır</span>
      )}
      {r.gizli && <span className="badge badge-archived">Gizli</span>}
      {r.sonucDurumu === "BITTI" && <span className="badge">Sonuçlandı</span>}
      {r.sonucDurumu === "OYNANMADI" && <span className="badge badge-draft">Oynanmadı</span>}
    </span>
  );
}

// ------------------------------------------------------------------ sayfa

/** Liste satırında okuma tekil sayı; ayrıntıda `{tekil, toplam}` (V99). */
function okumaTekil(o: PremiumRehberSatiri["okuma"]): number | null {
  if (typeof o === "number") return o;
  if (o && typeof o === "object" && typeof o.tekil === "number") return o.tekil;
  return null;
}

export default function TeleskorPremiumClient() {
  const [sekme, setSekme] = useState<Sekme>("ozet");
  // Rehber ayrıntısındaki "Soruları gör": Sorular sekmesi o maçla açılır.
  const [soruMacId, setSoruMacId] = useState<number | null>(null);
  // Ölçüm sekmesinin okunmayan rehber listesinden açılan ayrıntı.
  const [olcumRehber, setOlcumRehber] = useState<number | null>(null);
  // Bildirimler sekmesindeki "Rapor #…": Transfer raporları sekmesi o raporun ayrıntısıyla açılır.
  const [transferRapor, setTransferRapor] = useState<number | null>(null);
  // Bildirimler sekmesindeki "Bülten · <hafta>": Brifing ve bülten sekmesi bültenlere ve o haftaya süzülü açılır.
  const [bultenHafta, setBultenHafta] = useState<string | null>(null);
  // Bildirimler sekmesindeki "Lejyoner · <hafta>": Lejyoner bülteni sekmesi o haftanın ayrıntısıyla açılır.
  const [lejyonerHafta, setLejyonerHafta] = useState<string | null>(null);

  function transferRaporunuAc(id: number) {
    setTransferRapor(id);
    setSekme("transfer");
  }

  function bultenHaftasiniAc(hafta: string) {
    setBultenHafta(hafta);
    setSekme("brifing");
  }

  function lejyonerHaftasiniAc(hafta: string) {
    setLejyonerHafta(hafta);
    setSekme("lejyoner");
  }

  function sorulariGoster(macId: number) {
    setOlcumRehber(null);
    setSoruMacId(macId);
    setSekme("sorular");
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="card">
        <div className="card-pad">
          <div className="card-title">TELE SKOR Premium</div>
          <div className="muted" style={{ fontSize: 13 }}>
            AI maç rehberi: kimin okuyacağı, kime Premium verildiği, hangi maçlara rehber üretildiği,
            takım dosyaları, maliyet, tutma karnesi, okunma ölçümü, &quot;Bu maça sor&quot; soruları ve &quot;Kuponumu
            yorumla&quot;, koç ve karşılaştırma yorumları, &quot;Ne kaçırdım?&quot; canlı özetleri, maç sonu analizleri,
            transfer etki raporları, maç günü brifingleri ve Pazartesi bültenleri, oyuncu scout raporları, lejyoner bülteni, favori takım bildirimleri, haftalık tahmin yarışması, anketler, erken erişim,
            ücretsiz ekranlardaki kancalar ve ücretsiz hak. Her
            değişiklik gerekçe
            ister ve Denetim Kaydı&apos;na geçer. Claude anahtarı ve tur aralığı panelde değil, sunucunun .env
            dosyasında.
          </div>
        </div>
      </div>
      <div className="tabs">
        {SEKMELER.map((s) => (
          <button
            key={s.kod}
            className={`tab ${sekme === s.kod ? "active" : ""}`}
            onClick={() => {
              if (s.kod === "sorular") setSoruMacId(null);
              if (s.kod === "transfer") setTransferRapor(null);
              if (s.kod === "brifing") setBultenHafta(null);
              if (s.kod === "lejyoner") setLejyonerHafta(null);
              setSekme(s.kod);
            }}
          >
            {s.ad}
          </button>
        ))}
      </div>
      {sekme === "ozet" && <OzetSekmesi gec={setSekme} />}
      {sekme === "olcum" && <OlcumSekmesi rehberAc={setOlcumRehber} />}
      {sekme === "kalibrasyon" && <KalibrasyonSekmesi ayarlaraGec={() => setSekme("ayarlar")} />}
      {sekme === "uyeler" && <UyelerSekmesi />}
      {sekme === "satinAlmalar" && <SatinAlmalarSekmesi />}
      {sekme === "rehberler" && <RehberlerSekmesi onSorular={sorulariGoster} />}
      {sekme === "dosyalar" && <DosyalarSekmesi ayarlaraGec={() => setSekme("ayarlar")} />}
      {sekme === "sorular" && <SorularSekmesi key={soruMacId ?? "tum"} baslangicMacId={soruMacId} />}
      {sekme === "kuponlar" && <KuponYorumlariSekmesi />}
      {sekme === "koc" && <YorumDefteriSekmesi ayar={KOC_DEFTERI} />}
      {sekme === "karsilastirma" && <YorumDefteriSekmesi ayar={KARSILASTIRMA_DEFTERI} />}
      {sekme === "canliOzet" && <YorumDefteriSekmesi ayar={CANLI_OZET_DEFTERI} />}
      {sekme === "macAnalizi" && <MacAnalizleriSekmesi />}
      {sekme === "transfer" && (
        <TransferRaporlariSekmesi key={transferRapor ?? "tum"} baslangicId={transferRapor} />
      )}
      {sekme === "brifing" && <BrifinglerSekmesi key={bultenHafta ?? "tum"} baslangicHafta={bultenHafta} />}
      {sekme === "scout" && <OyuncuRaporlariSekmesi />}
      {sekme === "lejyoner" && <LejyonerSekmesi key={lejyonerHafta ?? "tum"} baslangicHafta={lejyonerHafta} />}
      {sekme === "bildirimler" && (
        <BildirimlerSekmesi
          transferRaporuAc={transferRaporunuAc}
          bultenHaftasiAc={bultenHaftasiniAc}
          lejyonerHaftasiAc={lejyonerHaftasiniAc}
        />
      )}
      {sekme === "yarisma" && <YarismaSekmesi />}
      {sekme === "anketler" && <AnketlerSekmesi />}
      {sekme === "erken" && <ErkenErisimSekmesi />}
      {sekme === "maclar" && <MaclarSekmesi />}
      {sekme === "ayarlar" && (
        <div style={{ display: "grid", gap: 12 }}>
          <div className="alert alert-info">
            Değişiklik kaydedildiği an geçerli. &quot;Kimler okuyabilir = ABONE&quot; iken yalnız Üyeler sekmesinde
            Premium verilen hesaplar okur. &quot;Menüde kime görünsün = UYELER&quot; menü satırını da yalnız onlara
            gösterir (1.0.83 ve sonrası uygulama). Analiz Merkezi, devre arası ve maç sonu yorumu, &quot;Bu maça
            sor&quot; (günlük hak ve toplam tavan), Premium gönderi tavanları, takım dosyası (istihbarat), olasılık
            sınırı (yapay zekânın olasılığı istatistik modelinden en çok kaç puan ayrılabilir; isabete etkisi
            Kalibrasyon sekmesinde), canlı kazanma olasılığı ve &quot;Kuponumu yorumla&quot; (günlük hak ve toplam
            tavan) ayarları da bu grupta.
            {" Ücretsiz ekranlardaki kilitli Premium kancaları ve haftalık ücretsiz hak yalnız satın alma o kullanıcıya " +
              "açıkken görünür (Satın almalar sekmesinde ödeme kipiyle birlikte de)."}
            {" Ne kaçırdım? ligleri boşken bütün liglerde çalışır; maç analizi ligleri boşken yalnız Premium üyelerin " +
              "favorileri analiz edilir (ikisinin modeli ayrı ayar; Canlı özetler ve Maç analizleri sekmelerinde de)."}
            {" Transfer raporu ligleri boşken yalnız Premium üyelerin favori takımlarına gelen transferler raporlanır " +
              "(modeli maç analiziyle ortak; Transfer raporları sekmesinde de)."}
            {" Brifing ve bülten ligleri boşken yalnız Premium üyelerin favori takımları için maç günü brifingi ve " +
              "Pazartesi bülteni hazırlanır (modeli maç analiziyle ortak; Brifing ve bülten sekmesinde de)."}
            {" Oyuncu scout raporu okuyanın isteğiyle açılır ve yenilenir; kimin okuyabildiği \"Scout raporunu kimler " +
              "okuyabilir\" ayarında (Herkes ve Üyeler kipinde ücretsiz, Yalnız Premium kipinde abonelik ister). Erişim, " +
              "günlük tavan, tazelik, en az yenileme aralığı ve kişi başı saatlik tetikleme ayarları Scout raporları " +
              "sekmesinde de (modeli maç analiziyle ortak)."}
            {" Lejyoner bülteni her Pazartesi geçen hafta için bir kez hazırlanır; millî takım, oyuncu sayısı ve radar " +
              "günü ayarları ile elle liste (Ekle / Çıkar) Lejyoner bülteni sekmesinde de (modeli maç analiziyle ortak)."}
            {" Kupon fotoğrafı okuma (aç / kapa, günlük hak, toplam tavan, model) \"Kuponumu yorumla\" açıkken çalışır; " +
              "ayarları ve okumaların defteri Kupon yorumları sekmesinde de."}
          </div>
          <TeleskorAyarlarClient grup="Premium" />
        </div>
      )}
      {sekme === "olcum" && olcumRehber != null && (
        <RehberDetayi
          macId={olcumRehber}
          onKapat={() => setOlcumRehber(null)}
          onDegisti={() => undefined}
          onSorular={sorulariGoster}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------- özet

function KarneSutunu({ baslik, d }: { baslik: string; d?: PremiumKarneDonemi }) {
  const satirlar: [string, PremiumKarneOrani | undefined][] = [
    ["Ana tercih", d?.anaTercih],
    ["Maç sonucu (en olası)", d?.macSonucu],
    ["Alternatif", d?.alternatif],
    ["Uzak dur uyarısı", d?.uzakDur],
    ["Tam skor (ilk tahmin)", d?.skorTahmini],
    ["Piyasadan 5+ puan yüksek görülenler", d?.degerli],
  ];
  return (
    <div>
      <div style={{ fontWeight: 600, marginBottom: 6 }}>
        {baslik} <span className="muted">· {d?.rehber ?? 0} rehber</span>
      </div>
      <table className="data-table">
        <tbody>
          {satirlar.map(([ad, o]) => (
            <tr key={ad}>
              <td>{ad}</td>
              <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{oran(o)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OzetSekmesi({ gec }: { gec: (s: Sekme) => void }) {
  const [o, setO] = useState<PremiumOzet | null>(null);
  const [hata, setHata] = useState<string | null>(null);

  const yukle = useCallback(
    () =>
      apiPremiumOzet().then(
        (y) => {
          setO(y);
          setHata(null);
        },
        (e) => setHata(hataMetni(e)),
      ),
    [],
  );

  useEffect(() => {
    void yukle();
  }, [yukle]);

  if (hata) return <div className="alert alert-error">{hata}</div>;
  if (!o) return <div className="card card-pad muted">Yükleniyor…</div>;
  const a = o.ayarlar;
  const s = o.sayaclar;
  // V99 sunucusu günlük maliyeti türe göre böler; eski sunucuda alanlar yok.
  const kirilim = o.gunluk.some(
    (g) => g.maliyetRehber != null || g.maliyetYorum != null || g.maliyetSoru != null,
  );
  // V100: takım dosyası maliyeti (eski sunucuda alan yok, sütun çizilmez).
  const dosyaKirilimi = o.gunluk.some((g) => g.maliyetDosya != null);
  // V102: kupon yorumu maliyeti (eski sunucuda alan yok, sütun çizilmez).
  const kuponKirilimi = o.gunluk.some((g) => g.maliyetKupon != null);
  // V115: canlı özet ve maç analizi maliyeti (eski sunucuda alan yok, sütun çizilmez).
  const canliKirilimi = o.gunluk.some((g) => g.maliyetCanliOzet != null || g.maliyetMacAnalizi != null);
  // V118: transfer etki raporu maliyeti (eski sunucuda alan yok, sütun çizilmez).
  const transferKirilimi = o.gunluk.some((g) => g.maliyetTransfer != null);
  // V119: maç günü brifingi ve Pazartesi bülteni maliyeti (eski sunucuda alan yok, sütun çizilmez).
  const brifingKirilimi = o.gunluk.some((g) => g.maliyetBrifing != null || g.maliyetBulten != null);
  // Kutu sayısı (sürüme göre 6-19): tek kutuluk sıra kalmasın (9 ve 15 üçerli, 10, 13, 14, 17, 18 ve 19 beşerli, 11,
  // 12, 16 dörtlü).
  const kutuSayisi =
    6 +
    [
      s.bugunSoru,
      s.bugunYorum,
      s.bugunDosya,
      s.bugunKupon,
      s.bugunKuponGorsel,
      s.bugunTadim,
      s.bugunCanliOzet,
      s.bugunMacAnalizi,
      s.bugunTransfer,
      s.bugunBrifing,
      s.bugunBulten,
      s.bugunOyuncuRaporu,
      s.bugunOyuncuRaporuZiyaretci,
    ].filter((x) => x != null).length;
  const kutuIzgarasi = kutuSinifi(kutuSayisi);
  // minmax(0, 1fr): sütunu çoğalan 14 günlük tablo ızgarayı (ve sayfayı) genişletmesin, kendi kutusunda kaysın.
  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div className="card card-pad" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <span className={o.durum.kullaniciyaAcik ? "badge badge-published" : "badge badge-flag"}>
          {o.durum.kullaniciyaAcik ? "Kullanıcıya açık" : "Kullanıcıya kapalı"}
        </span>
        <span className={o.durum.panelAcik ? "badge badge-published" : "badge badge-draft"}>
          Panel anahtarı {o.durum.panelAcik ? "açık" : "kapalı"}
        </span>
        <span className={o.durum.anahtarVar ? "badge badge-published" : "badge badge-flag"}>
          Claude anahtarı {o.durum.anahtarVar ? "tanımlı" : "YOK"}
        </span>
        <span className={o.durum.gorevCalisiyor ? "badge badge-published" : "badge badge-flag"}>
          Üretim görevi {o.durum.gorevCalisiyor ? "çalışıyor" : "çalışmıyor"}
        </span>
        <span className="badge">{a.erisim === "ABONE" ? "Yalnız Premium üyeleri okur" : "Her üye okur"}</span>
        <span className="badge">{a.menu === "UYELER" ? "Menü yalnız üyelere" : "Menü herkese"}</span>
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={() => void yukle()}>
          Yenile
        </button>
      </div>

      {!o.durum.anahtarVar && (
        <div className="alert alert-warning">
          Sunucuda ANTHROPIC_API_KEY tanımlı değil: rehber üretilmez, uygulamada menü görünmez. api-1&apos;in .env
          dosyasına eklenip uygulama yeniden başlatılmalı.
        </div>
      )}
      {a.erisim === "ABONE" && s.aktifUye === 0 && (
        <div className="alert alert-info">
          Henüz aktif Premium üyesi yok: yaklaşan rehberleri kimse açamaz. Üyeler sekmesinden hesaba Premium ver.
        </div>
      )}
      {a.erisim === "UYE" && (
        <div className="alert alert-warning">
          Erişim UYE: giriş yapmış HER üye yaklaşan rehberleri okuyabilir. Yalnız seçtiğin hesaplar için Ayarlar
          sekmesinde &quot;Kimler okuyabilir&quot;i ABONE yap.
        </div>
      )}

      <div className={`stat-grid${kutuIzgarasi}`}>
        <Kutu baslik="Aktif üye" deger={s.aktifUye} ipucu={`toplam kayıt ${s.toplamUye}`} />
        <Kutu baslik="Yaklaşan rehber" deger={s.yaklasan} ipucu={`${s.gizli} gizli · ${s.hata} hata`} />
        <Kutu baslik="Bugün üretilen" deger={`${s.bugunUretilen} / ${a.gunlukTavan}`} ipucu={`${s.bugunHata} başarısız deneme`} />
        <Kutu baslik="Bugün maliyet" deger={dolar(s.bugunMaliyet, 3)} ipucu="Claude + web araması (yaklaşık)" />
        <Kutu baslik="Son 30 gün" deger={dolar(s.son30Maliyet)} ipucu={`${s.son30Uretilen} üretim`} />
        <Kutu baslik="Toplam" deger={dolar(s.toplamMaliyet)} ipucu={`${s.toplamUretilen} üretim · ${s.toplamRehber} rehber`} />
        {s.bugunSoru != null && (
          <Kutu baslik="Bugün soru" deger={sayi(s.bugunSoru)} ipucu={'"Bu maça sor" (Türkiye günü)'} />
        )}
        {s.bugunYorum != null && (
          <Kutu baslik="Bugün yorum" deger={sayi(s.bugunYorum)} ipucu="devre arası + maç sonu" />
        )}
        {s.bugunDosya != null && (
          <Kutu baslik="Bugün takım dosyası" deger={sayi(s.bugunDosya)} ipucu="istihbarat (Türkiye günü)" />
        )}
        {s.bugunKupon != null && (
          <Kutu baslik="Bugün kupon yorumu" deger={sayi(s.bugunKupon)} ipucu={'yazılan "Kuponumu yorumla" yorumu (Türkiye günü)'} />
        )}
        {s.bugunKuponGorsel != null && (
          <Kutu
            baslik="Bugün fotoğraf okuma"
            deger={sayi(s.bugunKuponGorsel)}
            ipucu="okunan kupon fotoğrafı: görselde kupon bulunmayan dâhil, hata hariç (Türkiye günü)"
          />
        )}
        {s.bugunTadim != null && (
          <Kutu
            baslik="Bugün ücretsiz hak"
            deger={sayi(s.bugunTadim)}
            ipucu="kullanılan haftalık ücretsiz hak: rehber + kupon (iade edilen hariç, Türkiye günü)"
          />
        )}
        {s.bugunCanliOzet != null && (
          <Kutu
            baslik="Bugün canlı özet"
            deger={sayi(s.bugunCanliOzet)}
            ipucu="Ne kaçırdım? yapay zekâ özeti, Türkiye günü"
          />
        )}
        {s.bugunMacAnalizi != null && (
          <Kutu baslik="Bugün maç analizi" deger={sayi(s.bugunMacAnalizi)} ipucu="kesin biten maçlar" />
        )}
        {s.bugunTransfer != null && (
          <Kutu baslik="Bugün transfer raporu" deger={sayi(s.bugunTransfer)} ipucu="yazılan etki raporu (Türkiye günü)" />
        )}
        {s.bugunBrifing != null && (
          <Kutu
            baslik="Bugün brifing"
            deger={sayi(s.bugunBrifing)}
            ipucu="başarılı maç günü brifingi üretimi, yeniden üretim dâhil (Türkiye günü)"
          />
        )}
        {s.bugunBulten != null && (
          <Kutu
            baslik="Bugün bülten"
            deger={sayi(s.bugunBulten)}
            ipucu="başarılı Pazartesi bülteni üretimi, yeniden üretim dâhil (Türkiye günü)"
          />
        )}
        {s.bugunOyuncuRaporu != null && (
          <Kutu
            baslik="Bugün scout raporu"
            deger={sayi(s.bugunOyuncuRaporu)}
            ipucu="başarılı oyuncu scout raporu üretimi, yenilemeler dâhil (Türkiye günü)"
          />
        )}
        {s.bugunOyuncuRaporuZiyaretci != null && (
          <Kutu
            baslik="Bugün ziyaretçi (scout)"
            deger={sayi(s.bugunOyuncuRaporuZiyaretci)}
            ipucu="giriş yapmamış ziyaretçilerin bugün açtırdığı ya da yenilettirdiği scout raporu (yalnız Herkes kipinde; ziyaretçi günlük payının kullanılanı, Türkiye günü)"
          />
        )}
      </div>

      <div className="card card-pad">
        <div className="spread" style={{ marginBottom: 8 }}>
          <div className="card-title" style={{ margin: 0 }}>Etkin ayarlar</div>
          <button className="btn btn-ghost btn-sm" onClick={() => gec("ayarlar")}>
            Ayarları değiştir
          </button>
        </div>
        <table className="data-table">
          <tbody>
            <Satir ad="Kimler okuyabilir" deger={a.erisim === "ABONE" ? "ABONE — yalnız Premium üyeleri" : "UYE — her üye"} />
            <Satir ad="Menüde kime görünsün" deger={a.menu === "UYELER" ? "UYELER — yalnız Premium üyeleri" : "HERKES"} />
            <Satir ad="Model / düşünme / arama" deger={`${a.model} · ${a.effort} · en çok ${a.arama} arama`} />
            <Satir ad="Otomatik rehber ligleri" deger={a.ligler.length ? a.ligler.join(", ") : "yok (yalnız elle üretim)"} />
            <Satir ad="Ne kadar önce / kadro tazelemesi" deger={`${a.pencereSaat} saat · ${a.tazelemeDakika} dk`} />
            <Satir ad="Günlük üretim tavanı" deger={String(a.gunlukTavan)} />
            <Satir ad="Cihaz / saatlik istek tavanı" deger={`${a.cihazTavani || "sınırsız"} oturum/gün · ${a.saatlikIstek} istek/saat`} />
            <Satir ad="Modele ek talimat" deger={a.ekTalimat ? a.ekTalimat : "yok"} />
            {o.olasilikSiniri != null && (
              <Satir
                ad="Olasılık sınırı"
                deger={`±${o.olasilikSiniri} puan — yapay zekânın olasılığı istatistik modelinden en çok bu kadar ayrılabilir`}
              />
            )}
            <Satir ad="Tur aralığı (.env)" deger={`${o.durum.turSaniye} sn`} />
          </tbody>
        </table>
      </div>

      <div className="card card-pad">
        <div className="card-title">Rehber karnesi</div>
        <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>
          Normal süre skoruyla, kodla ölçülür. Tanınmayan pazar (korner, kart) ve oynanmayan maç paydaya girmez.
          Gizlenen rehber karneyi DEĞİŞTİRMEZ.
        </div>
        <div className="grid-2">
          <KarneSutunu baslik="Son 30 gün" d={o.karne.son30} />
          <KarneSutunu baslik="Başından beri" d={o.karne.tum} />
        </div>
      </div>

      <div className="card card-pad">
        <div className="card-title">Son 14 gün</div>
        {o.gunluk.length === 0 ? (
          <div className="muted">Bu dönemde üretim yok.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Gün</th>
                  <th style={{ textAlign: "right" }}>Üretilen</th>
                  <th style={{ textAlign: "right" }}>Başarısız</th>
                  <th style={{ textAlign: "right" }}>Arama</th>
                  <th style={{ textAlign: "right" }}>Maliyet</th>
                  {kirilim && (
                    <>
                      <th style={{ textAlign: "right" }}>Rehber</th>
                      <th style={{ textAlign: "right" }}>Yorum</th>
                      <th style={{ textAlign: "right" }}>Soru</th>
                    </>
                  )}
                  {dosyaKirilimi && <th style={{ textAlign: "right" }}>Dosya</th>}
                  {kuponKirilimi && <th style={{ textAlign: "right" }}>Kupon</th>}
                  {canliKirilimi && (
                    <>
                      <th style={{ textAlign: "right" }}>Canlı özet</th>
                      <th style={{ textAlign: "right" }}>Maç analizi</th>
                    </>
                  )}
                  {transferKirilimi && <th style={{ textAlign: "right" }}>Transfer</th>}
                  {brifingKirilimi && (
                    <>
                      <th style={{ textAlign: "right" }}>Brifing</th>
                      <th style={{ textAlign: "right" }}>Bülten</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {o.gunluk.map((g) => (
                  <tr key={g.gun}>
                    <td>{tarih(g.gun + "T12:00:00Z", false)}</td>
                    <td style={{ textAlign: "right" }}>{g.uretilen}</td>
                    <td style={{ textAlign: "right" }}>{g.hata}</td>
                    <td style={{ textAlign: "right" }}>{g.arama}</td>
                    <td style={{ textAlign: "right" }}>{dolar(g.maliyet, 3)}</td>
                    {kirilim && (
                      <>
                        <td style={{ textAlign: "right" }}>{dolar(g.maliyetRehber, 3)}</td>
                        <td style={{ textAlign: "right" }}>{dolar(g.maliyetYorum, 3)}</td>
                        <td style={{ textAlign: "right" }}>{dolar(g.maliyetSoru, 3)}</td>
                      </>
                    )}
                    {dosyaKirilimi && <td style={{ textAlign: "right" }}>{dolar(g.maliyetDosya, 3)}</td>}
                    {kuponKirilimi && <td style={{ textAlign: "right" }}>{dolar(g.maliyetKupon, 3)}</td>}
                    {canliKirilimi && (
                      <>
                        <td style={{ textAlign: "right" }}>{dolar(g.maliyetCanliOzet, 3)}</td>
                        <td style={{ textAlign: "right" }}>{dolar(g.maliyetMacAnalizi, 3)}</td>
                      </>
                    )}
                    {transferKirilimi && <td style={{ textAlign: "right" }}>{dolar(g.maliyetTransfer, 3)}</td>}
                    {brifingKirilimi && (
                      <>
                        <td style={{ textAlign: "right" }}>{dolar(g.maliyetBrifing, 3)}</td>
                        <td style={{ textAlign: "right" }}>{dolar(g.maliyetBulten, 3)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {kirilim && (
          <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
            Maliyet kırılımı: rehber üretimi · devre arası ve maç sonu yorumu · &quot;Bu maça sor&quot; cevabı
            {dosyaKirilimi ? " · takım dosyası (istihbarat)" : ""}
            {kuponKirilimi ? " · kupon yorumu" : ""}
            {canliKirilimi ? " · Ne kaçırdım? canlı özeti · maç sonu analizi" : ""}
            {transferKirilimi ? " · transfer etki raporu" : ""}
            {brifingKirilimi ? " · maç günü brifingi · Pazartesi bülteni" : ""}.
            {s.bugunOyuncuRaporu != null
              ? " Oyuncu scout raporunun maliyeti günün toplamında; ayrı sütunu yok (Ölçüm'de \"Scout raporu\" kutusu)."
              : ""}
            {s.bugunKuponGorsel != null
              ? " Kupon fotoğrafı okumasının maliyeti de günün toplamında; ayrı sütunu yok (Ölçüm'de \"Kupon fotoğrafı\" kutusu)."
              : ""}
          </div>
        )}
      </div>
    </div>
  );
}

function Satir({ ad, deger }: { ad: string; deger: string }) {
  return (
    <tr>
      <td style={{ width: "38%" }} className="muted">
        {ad}
      </td>
      <td style={{ whiteSpace: "pre-wrap" }}>{deger}</td>
    </tr>
  );
}

// ----------------------------------------------------------------- üyeler

type SureKipi = "30" | "90" | "365" | "suresiz" | "tarih";

type Secili = { id: number; kullaniciAdi: string; ad: string | null; eposta: string | null };

/** Üyeliğin kaynağı (V113: mağaza abonelikleri). */
const KAYNAK_ADI: Record<string, string> = { ELLE: "Elle", APP_STORE: "App Store", GOOGLE_PLAY: "Google Play" };

function UyelerSekmesi() {
  const [liste, setListe] = useState<PremiumUye[] | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [ara, setAra] = useState("");
  const [sonuclar, setSonuclar] = useState<TeleskorUserSummary[] | null>(null);
  const [aramaHata, setAramaHata] = useState<string | null>(null);
  const [secili, setSecili] = useState<Secili | null>(null);
  const [sure, setSure] = useState<SureKipi>("30");
  const [bitis, setBitis] = useState("");
  const [notu, setNotu] = useState("");
  const [verOnay, setVerOnay] = useState(false);
  const [kaldir, setKaldir] = useState<PremiumUye | null>(null);

  const yukle = useCallback(
    () =>
      apiPremiumUyeler().then(
        (l) => {
          setListe(l);
          setHata(null);
        },
        (e) => setHata(hataMetni(e)),
      ),
    [],
  );

  useEffect(() => {
    void yukle();
  }, [yukle]);

  async function aramaYap() {
    const q = ara.trim();
    if (q.length < 2) {
      setAramaHata("En az 2 karakter yaz (kullanıcı adı, e-posta ya da ad).");
      return;
    }
    setAramaHata(null);
    try {
      const s = await apiTeleskorUsers({ q, size: 10 });
      setSonuclar(s.content);
    } catch (e) {
      setAramaHata(hataMetni(e));
    }
  }

  function sec(s: Secili, mevcut?: PremiumUye) {
    setSecili(s);
    setNotu(mevcut?.notu ?? "");
    if (mevcut?.suresiz) setSure("suresiz");
    setSonuclar(null);
    setBilgi(null);
  }

  const mevcutUye = secili ? liste?.find((u) => u.userId === secili.id) : undefined;

  function sureMetni(): string {
    if (sure === "suresiz") return "süresiz";
    if (sure === "tarih") return bitis ? `${bitis} sonuna kadar` : "(tarih seçilmedi)";
    return `bugünden itibaren ${sure} gün`;
  }

  async function ver(gerekce: string) {
    if (!secili) return;
    const istek =
      sure === "suresiz"
        ? { suresiz: true }
        : sure === "tarih"
          ? { bitis }
          : { gun: Number(sure) };
    await apiPremiumUyelikVer(secili.id, { ...istek, notu: notu.trim() || undefined, reason: gerekce });
    setVerOnay(false);
    setBilgi(`@${secili.kullaniciAdi}: Premium ${mevcutUye ? "süresi güncellendi" : "verildi"} (${sureMetni()}).`);
    setSecili(null);
    setNotu("");
    await yukle();
  }

  async function al(u: PremiumUye, gerekce: string) {
    await apiPremiumUyelikAl(u.userId, gerekce);
    setKaldir(null);
    setBilgi(`@${u.kullaniciAdi}: Premium kaldırıldı.`);
    await yukle();
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {bilgi && <div className="alert alert-success">{bilgi}</div>}

      <div className="card card-pad">
        <div className="card-title">Premium ver</div>
        <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>
          Panelden verilen süre mağaza aboneliğinden ayrı tutulur: etkin bitiş ikisinin en geçidir. &quot;Premium&apos;u
          kaldır&quot; yalnız panelin verdiğini alır; mağazada ödenen abonelik sürer (iptal ve iade mağazada). Kullanıcı
          adı, e-posta ya da adla ara.
        </div>
        {!secili ? (
          <>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                className="input"
                style={{ maxWidth: 360 }}
                placeholder="Örn. denemeci ya da ornek@alan.com"
                value={ara}
                onChange={(e) => setAra(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void aramaYap();
                }}
              />
              <button className="btn btn-primary" onClick={() => void aramaYap()}>
                Ara
              </button>
            </div>
            {aramaHata && <div className="alert alert-error" style={{ marginTop: 10 }}>{aramaHata}</div>}
            {sonuclar && (
              <div className="table-wrap" style={{ marginTop: 10 }}>
                {sonuclar.length === 0 ? (
                  <div className="muted">Eşleşen üye yok.</div>
                ) : (
                  <table className="data-table">
                    <tbody>
                      {sonuclar.map((u) => {
                        const mevcut = liste?.find((x) => x.userId === u.id);
                        return (
                          <tr key={u.id}>
                            <td>
                              <div className="cell-title">@{u.username}</div>
                              <div className="cell-sub">
                                {u.displayName ?? ""} · {u.email} · {u.status}
                              </div>
                            </td>
                            <td>
                              {mevcut ? (
                                <span className={mevcut.aktif ? "badge badge-published" : "badge badge-draft"}>
                                  {mevcut.aktif ? "Premium" : "Süresi dolmuş"}
                                </span>
                              ) : null}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <button
                                className="btn btn-ghost btn-sm"
                                disabled={u.status === "ANONYMIZED"}
                                onClick={() =>
                                  sec({ id: u.id, kullaniciAdi: u.username, ad: u.displayName, eposta: u.email }, mevcut)
                                }
                              >
                                Seç
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </>
        ) : (
          <div style={{ display: "grid", gap: 12, maxWidth: 560 }}>
            <div className="spread">
              <div>
                <div className="cell-title">@{secili.kullaniciAdi}</div>
                <div className="cell-sub">
                  {secili.ad ?? ""} {secili.eposta ? `· ${secili.eposta}` : ""}
                  {mevcutUye ? ` · şu an: ${mevcutUye.suresiz ? "süresiz" : tarih(mevcutUye.bitis)}` : ""}
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setSecili(null)}>
                Değiştir
              </button>
            </div>
            <div className="field">
              <label className="label">Süre</label>
              <select className="select" value={sure} onChange={(e) => setSure(e.target.value as SureKipi)}>
                <option value="30">30 gün</option>
                <option value="90">90 gün</option>
                <option value="365">1 yıl</option>
                <option value="suresiz">Süresiz</option>
                <option value="tarih">Belirli bir güne kadar</option>
              </select>
            </div>
            {sure === "tarih" && (
              <div className="field">
                <label className="label">Bitiş günü (o gün sonuna kadar)</label>
                <input className="input" type="date" value={bitis} onChange={(e) => setBitis(e.target.value)} />
              </div>
            )}
            <div className="field">
              <label className="label">Not (isteğe bağlı, yalnız panelde görünür)</label>
              <input
                className="input"
                maxLength={200}
                placeholder="Örn. pilot kullanıcı"
                value={notu}
                onChange={(e) => setNotu(e.target.value)}
              />
            </div>
            <div>
              <button
                className="btn btn-primary"
                disabled={sure === "tarih" && !bitis}
                onClick={() => setVerOnay(true)}
              >
                {mevcutUye ? "Süreyi güncelle" : "Premium ver"}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="card card-pad">
        <div className="spread" style={{ marginBottom: 8 }}>
          <div className="card-title" style={{ margin: 0 }}>Premium üyeleri</div>
          <button className="btn btn-ghost btn-sm" onClick={() => void yukle()}>
            Yenile
          </button>
        </div>
        {hata && <div className="alert alert-error">{hata}</div>}
        {!liste ? (
          <div className="muted">Yükleniyor…</div>
        ) : liste.length === 0 ? (
          <div className="muted">Henüz Premium üyesi yok.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Üye</th>
                  <th>Durum</th>
                  <th>Bitiş</th>
                  <th>Kaynak / veren</th>
                  <th>Not</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {liste.map((u) => (
                  <tr key={u.userId}>
                    <td>
                      <div className="cell-title">@{u.kullaniciAdi}</div>
                      <div className="cell-sub">
                        {u.ad ?? ""} {u.eposta ? `· ${u.eposta}` : ""}
                      </div>
                    </td>
                    <td>
                      <span className={u.aktif ? "badge badge-published" : "badge badge-draft"}>
                        {u.aktif ? "Aktif" : "Süresi doldu"}
                      </span>
                    </td>
                    <td>{u.suresiz ? "Süresiz" : tarih(u.bitis)}</td>
                    <td>
                      <div>{KAYNAK_ADI[u.kaynak] ?? u.kaynak}</div>
                      {u.elleBitis && u.magazaBitis && (
                        <div className="cell-sub" data-iki-sure>
                          Elle {tarih(u.elleBitis)} · Mağaza {tarih(u.magazaBitis)}
                        </div>
                      )}
                      <div className="cell-sub">
                        {u.veren ? `@${u.veren} · ` : ""}
                        {tarih(u.guncellendi)}
                      </div>
                    </td>
                    <td style={{ maxWidth: 220 }}>{u.notu ?? <span className="muted">—</span>}</td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          sec({ id: u.userId, kullaniciAdi: u.kullaniciAdi, ad: u.ad, eposta: u.eposta }, u)
                        }
                      >
                        Süre değiştir
                      </button>
                      <button className="btn btn-danger btn-sm" style={{ marginLeft: 6 }} onClick={() => setKaldir(u)}>
                        Kaldır
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {verOnay && secili && (
        <TeleskorOnayModal
          baslik={mevcutUye ? "Premium süresini güncelle" : "Premium ver"}
          uyari={`@${secili.kullaniciAdi} hesabına TELE SKOR Premium: ${sureMetni()}. Hesap yaklaşan maçların rehberlerini açabilir. Denetim kaydına süre ve gerekçe yazılır (not metni yazılmaz).`}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu="Örn. Pilot: test hesabı"
          azamiUzunluk={300}
          onayMetni={mevcutUye ? "Güncelle" : "Premium ver"}
          onKapat={() => setVerOnay(false)}
          onOnayla={(g) => ver(g)}
        />
      )}
      {kaldir && (
        <TeleskorOnayModal
          baslik="Premium'u kaldır"
          uyari={`@${kaldir.kullaniciAdi} hesabının Premium üyeliği silinir; yaklaşan rehberler bu hesaba kilitli görünür.`}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu="Örn. Pilot bitti"
          azamiUzunluk={300}
          tehlikeli
          onayMetni="Kaldır"
          onKapat={() => setKaldir(null)}
          onOnayla={(g) => al(kaldir, g)}
        />
      )}
    </div>
  );
}

// -------------------------------------------------------------- rehberler

const FILTRELER: { kod: string; ad: string }[] = [
  { kod: "YAKLASAN", ad: "Yaklaşan" },
  { kod: "SONUCLANAN", ad: "Sonuçlanan" },
  { kod: "HATA", ad: "Hatalı" },
  { kod: "GIZLI", ad: "Gizli" },
  { kod: "TUMU", ad: "Tümü" },
];

function RehberlerSekmesi({ onSorular }: { onSorular: (macId: number) => void }) {
  const [filtre, setFiltre] = useState("YAKLASAN");
  const [sayfa, setSayfa] = useState(0);
  // Yenile ve işlem sonrası tazeleme: aynı süzgeçle yeniden yükleme.
  const [surum, setSurum] = useState(0);
  // Yanıt hangi süzgecin: süzgeç hızlı değişince geç gelen ESKİ yanıt yenisinin
  // üstüne yazmasın (düğme "Sonuçlanan" derken liste "Yaklaşan" kalıyordu).
  const [yuklenen, setYuklenen] = useState<{ anahtar: string; veri: PremiumRehberSayfasi } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [acik, setAcik] = useState<number | null>(null);

  const anahtar = `${filtre}|${sayfa}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${filtre}|${sayfa}|${surum}`;
    apiPremiumRehberler(filtre, sayfa).then(
      (y) => {
        if (iptal) return;
        setYuklenen({ anahtar: istenen, veri: y });
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(hataMetni(e));
      },
    );
    return () => {
      iptal = true;
    };
  }, [filtre, sayfa, surum]);

  const veri = yuklenen?.veri ?? null;
  // Yeni süzgecin yanıtı gelene kadar eski liste soluk (yanlış süzgeçte "güncel" görünmesin).
  const bayat = !!yuklenen && yuklenen.anahtar !== anahtar;
  const toplamSayfa = veri ? Math.max(1, Math.ceil(veri.toplam / veri.boyut)) : 1;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div className="card card-pad" style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        {FILTRELER.map((f) => (
          <button
            key={f.kod}
            className={`btn btn-sm ${filtre === f.kod ? "btn-primary" : "btn-ghost"}`}
            onClick={() => {
              setFiltre(f.kod);
              setSayfa(0);
            }}
          >
            {f.ad}
          </button>
        ))}
        <button
          className="btn btn-ghost btn-sm"
          style={{ marginLeft: "auto" }}
          onClick={() => setSurum((x) => x + 1)}
        >
          Yenile
        </button>
      </div>
      {hata && <div className="alert alert-error">{hata}</div>}
      <div
        className="card card-pad"
        aria-busy={bayat}
        style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}
      >
        {!veri ? (
          <div className="muted">Yükleniyor…</div>
        ) : veri.satirlar.length === 0 ? (
          <div className="muted">{bayat ? "Yükleniyor…" : "Bu süzgeçte rehber yok."}</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Maç</th>
                  <th>Başlama</th>
                  <th>Durum</th>
                  <th>Ana tercih</th>
                  <th>Sonuç</th>
                  <th style={{ textAlign: "right" }} title="Rehberi açan tekil kişi">
                    Okuyan
                  </th>
                  <th style={{ textAlign: "right" }}>Üretim / maliyet</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {veri.satirlar.map((r) => (
                  <tr key={r.macId}>
                    <td>
                      <div className="cell-title">{macAdi(r.kunye)}</div>
                      <div className="cell-sub">
                        {r.kunye?.lig?.ad ?? `Lig ${r.ligId}`} · #{r.macId}
                      </div>
                    </td>
                    <td>{tarih(r.baslama)}</td>
                    <td>
                      <DurumRozeti r={r} />
                      {r.hata && (
                        <div className="cell-sub" style={{ color: "var(--danger)", maxWidth: 260 }}>
                          {r.hata}
                        </div>
                      )}
                    </td>
                    <td>{r.anaTercih?.secim ?? <span className="muted">—</span>}</td>
                    <td>
                      {r.sonucDurumu === "BITTI" ? (
                        <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                          <b>{r.sonuc?.skor ?? "?"}</b> <SonucRozeti s={r.sonuc?.anaTercih} />
                        </span>
                      ) : r.sonucDurumu === "OYNANMADI" ? (
                        <span className="muted">Oynanmadı</span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>{sayi(okumaTekil(r.okuma))}</td>
                    <td style={{ textAlign: "right" }}>
                      {r.uretimSayisi} · {dolar(r.toplamMaliyet ?? 0, 3)}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => setAcik(r.macId)}>
                        Aç
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {veri && veri.toplam > veri.boyut && (
          <div className="spread" style={{ marginTop: 10 }}>
            <button className="btn btn-ghost btn-sm" disabled={sayfa === 0} onClick={() => setSayfa(sayfa - 1)}>
              Önceki
            </button>
            <span className="muted">
              Sayfa {sayfa + 1} / {toplamSayfa} · {veri.toplam} rehber
            </span>
            <button className="btn btn-ghost btn-sm" disabled={sayfa + 1 >= toplamSayfa} onClick={() => setSayfa(sayfa + 1)}>
              Sonraki
            </button>
          </div>
        )}
      </div>
      {acik != null && (
        <RehberDetayi
          macId={acik}
          onKapat={() => setAcik(null)}
          onDegisti={() => setSurum((x) => x + 1)}
          onSorular={onSorular}
        />
      )}
    </div>
  );
}

type Islem = { tur: "URET" | "GIZLE" | "YAYINLA" | "YENIDEN" | "OYNANMADI" | PremiumYorumTuru };

const ISLEM_METNI: Record<Islem["tur"], { baslik: string; uyari: string; onay: string; tehlikeli?: boolean }> = {
  URET: {
    baslik: "Rehberi yeniden üret",
    uyari: "Rehber model ve web aramasıyla yeniden yazılır (30-90 sn, ~$0,02-0,05). Eski metin yenisi gelene kadar görünür.",
    onay: "Üret",
  },
  GIZLE: {
    baslik: "Rehberi gizle",
    uyari: "Rehber uygulamadaki listeden ve tek rehber sayfasından kalkar. Karne DEĞİŞMEZ (tutmayan rehberi gizlemek başarı oranını değiştirmez).",
    onay: "Gizle",
    tehlikeli: true,
  },
  YAYINLA: { baslik: "Rehberi yayına al", uyari: "Rehber yeniden uygulamada görünür.", onay: "Yayına al" },
  YENIDEN: {
    baslik: "Sonucu yeniden hesapla",
    uyari: "Kayıtlı sonuç silinir; maç kesin bittiyse sonuç birkaç saniye içinde yeniden ölçülür ve karne güncellenir.",
    onay: "Yeniden hesapla",
  },
  OYNANMADI: {
    baslik: "Oynanmadı say",
    uyari: "Rehber 'oynanmadı' olarak kapanır ve karneden çıkar (ertelenen, tatil edilen ya da hükmen biten maç için).",
    onay: "Oynanmadı say",
    tehlikeli: true,
  },
  DEVRE: {
    baslik: "Devre yorumunu yeniden üret",
    uyari:
      "Devre arası yorumu ilk yarının verisiyle (skor, olaylar, istatistik, xG) ve maç öncesi rehberin tercihleriyle yeniden yazılır (web araması yok). Maç devre arasında ya da başlamış olmalı. Deneme deftere ve maliyete yazılır.",
    onay: "Yeniden üret",
  },
  MAC_SONU: {
    baslik: "Maç sonu yorumunu yeniden üret",
    uyari:
      "\"Neden tuttu / tutmadı\" yorumu maçın sonucuyla yeniden yazılır. Rehber sonuçlanmış olmalı. Deneme deftere ve maliyete yazılır.",
    onay: "Yeniden üret",
  },
};

/** V115: rehber ayrıntısının üretim geçmişindeki defter türü. */
const URETIM_TURU: Record<string, string> = {
  REHBER: "Rehber",
  DEVRE: "Devre arası",
  MAC_SONU: "Maç sonu",
  SORU: "Soru",
  DOSYA: "Takım dosyası",
  KUPON: "Kupon",
  KOC: "Koç",
  KARSILASTIRMA: "Karşılaştırma",
};

/** Devre arası ya da maç sonu yorumu — metin rehberinkiyle aynı kutuda. */
function YorumBolumu({ baslik, y, bos }: { baslik: string; y?: PremiumYorum | null; bos: string }) {
  return (
    <div>
      <div style={{ fontWeight: 600, marginBottom: 6 }}>
        {baslik}
        {y && (
          <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>
            {" "}
            · {y.skor ? `skor ${y.skor} · ` : ""}
            {tarih(y.zaman)}
          </span>
        )}
      </div>
      {y?.metin ? <MetinKutusu metin={y.metin} enCokYukseklik={260} /> : <div className="muted">{bos}</div>}
    </div>
  );
}

function TercihSatiri({ ad, t, sonuc }: { ad: string; t?: PremiumTercih; sonuc?: string }) {
  if (!t || !t.secim) return null;
  return (
    <tr>
      <td className="muted" style={{ width: "22%" }}>
        {ad}
      </td>
      <td>
        <b>{t.secim}</b> {t.pazar ? <span className="muted">· {t.pazar}</span> : null}{" "}
        {t.kod ? <span className="badge">{t.kod}</span> : <span className="badge badge-draft">kodsuz</span>}
        {t.gerekce && <div className="cell-sub">{t.gerekce}</div>}
      </td>
      <td style={{ textAlign: "right" }}>
        {t.risk ? <span className="badge">{t.risk}</span> : null} {sonuc ? <SonucRozeti s={sonuc} /> : null}
      </td>
    </tr>
  );
}

function RehberDetayi({
  macId,
  onKapat,
  onDegisti,
  onSorular,
}: {
  macId: number;
  onKapat: () => void;
  onDegisti: () => void;
  onSorular?: (macId: number) => void;
}) {
  const [d, setD] = useState<PremiumRehberDetayi | null>(null);
  const [simdi, setSimdi] = useState(0);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [islem, setIslem] = useState<Islem | null>(null);
  const pencere = useEscIleKapat(onKapat);

  const yukle = useCallback(
    () =>
      apiPremiumRehber(macId).then(
        (y) => {
          setD(y);
          setSimdi(Date.now());
          setHata(null);
        },
        (e) => setHata(hataMetni(e)),
      ),
    [macId],
  );

  useEffect(() => {
    void yukle();
  }, [yukle]);

  async function uygula(i: Islem, gerekce: string) {
    if (i.tur === "URET") {
      const y = await apiPremiumUret(macId, gerekce);
      setBilgi(y.mesaj);
    } else if (i.tur === "DEVRE" || i.tur === "MAC_SONU") {
      const y = await apiPremiumYorumUret(macId, i.tur, gerekce);
      const ad = i.tur === "DEVRE" ? "Devre arası yorumu" : "Maç sonu yorumu";
      const mesaj = y?.mesaj?.trim();
      // Sunucunun mesajı türü zaten söylüyorsa başına bir daha yazılmaz.
      setBilgi(
        !mesaj
          ? `${ad} sıraya alındı; birazdan yeniden yazılır.`
          : mesaj.toLocaleLowerCase("tr").startsWith(ad.toLocaleLowerCase("tr"))
            ? mesaj
            : `${ad}: ${mesaj}`,
      );
    } else if (i.tur === "GIZLE" || i.tur === "YAYINLA") {
      setD(await apiPremiumGizle(macId, i.tur === "GIZLE", gerekce));
      setBilgi(i.tur === "GIZLE" ? "Rehber gizlendi." : "Rehber yayında.");
    } else {
      setD(await apiPremiumSonuc(macId, i.tur, gerekce));
      setBilgi(i.tur === "YENIDEN" ? "Sonuç yeniden hesaplanıyor." : "Oynanmadı olarak kapandı.");
    }
    setIslem(null);
    onDegisti();
    if (i.tur !== "GIZLE" && i.tur !== "YAYINLA") setTimeout(() => void yukle(), 4000);
  }

  const o = d?.ozet ?? null;
  const ol = o?.olasiliklar ?? {};
  const basladi = !!d && simdi > 0 && new Date(d.baslama).getTime() <= simdi;
  const okuma = d?.okuma && typeof d.okuma === "object" ? d.okuma : null;
  // V115: defterin türü (eski api-1'de alan yok, sütun çizilmez).
  const turSutunu = !!d && d.uretimler.some((u) => u.tur != null);
  return (
    <div ref={pencere} className="modal-overlay" onClick={onKapat}>
      <div className="modal" style={{ maxWidth: 920 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="card-title" style={{ margin: 0 }}>
            {d ? macAdi(d.kunye) : `Maç #${macId}`}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onKapat}>
            Kapat
          </button>
        </div>
        {/* minmax(0, 1fr): uzun hata metinli üretim tablosu pencereyi yana genişletmesin, kendi kutusunda kaysın. */}
        <div className="card-pad" style={{ display: "grid", gap: 14, gridTemplateColumns: "minmax(0, 1fr)" }}>
          {hata && <div className="alert alert-error">{hata}</div>}
          {bilgi && <div className="alert alert-success">{bilgi}</div>}
          {!d ? (
            !hata && <div className="muted">Yükleniyor…</div>
          ) : (
            <>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <DurumRozeti r={d} />
                <span className="muted">
                  {d.kunye?.lig?.ad ?? `Lig ${d.ligId}`} · {tarih(d.baslama)} · #{d.macId}
                </span>
              </div>
              {(okuma || d.soruSayisi != null) && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
                  {okuma && (
                    <span className="badge" title="Rehberi açan tekil kişi · toplam açılış">
                      Okuma: {sayi(okuma.tekil)} kişi · {sayi(okuma.toplam)} kez
                    </span>
                  )}
                  {d.soruSayisi != null && (
                    <span className="badge">&quot;Bu maça sor&quot;: {sayi(d.soruSayisi)} soru</span>
                  )}
                  {d.soruSayisi != null && d.soruSayisi > 0 && onSorular && (
                    <button className="btn btn-ghost btn-sm" onClick={() => onSorular(d.macId)}>
                      Soruları gör
                    </button>
                  )}
                </div>
              )}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={!!d.sonucDurumu || d.uretiliyor}
                  title={d.sonucDurumu ? "Sonuçlanmış rehber yeniden üretilmez" : undefined}
                  onClick={() => setIslem({ tur: "URET" })}
                >
                  Yeniden üret
                </button>
                {d.gizli ? (
                  <button className="btn btn-ghost btn-sm" onClick={() => setIslem({ tur: "YAYINLA" })}>
                    Yayına al
                  </button>
                ) : (
                  <button className="btn btn-ghost btn-sm" onClick={() => setIslem({ tur: "GIZLE" })}>
                    Gizle
                  </button>
                )}
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={d.durum !== "HAZIR"}
                  onClick={() => setIslem({ tur: "YENIDEN" })}
                >
                  Sonucu yeniden hesapla
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={d.sonucDurumu === "OYNANMADI"}
                  onClick={() => setIslem({ tur: "OYNANMADI" })}
                >
                  Oynanmadı say
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={!basladi}
                  title={basladi ? undefined : "Maç başlamadan devre arası yorumu yazılamaz"}
                  onClick={() => setIslem({ tur: "DEVRE" })}
                >
                  Devre yorumunu yeniden üret
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={d.sonucDurumu !== "BITTI"}
                  title={d.sonucDurumu === "BITTI" ? undefined : "Maç sonu yorumu yalnız sonuçlanmış rehberde"}
                  onClick={() => setIslem({ tur: "MAC_SONU" })}
                >
                  Maç sonu yorumunu yeniden üret
                </button>
              </div>

              {d.hata && <div className="alert alert-error">Son hata: {d.hata}</div>}

              {o && (
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 6 }}>Kartlar (modelin özeti, kodla doğrulandı)</div>
                  {o.ozet && <div style={{ marginBottom: 8 }}>{o.ozet}</div>}
                  <div className="muted" style={{ fontSize: 13, marginBottom: 8 }}>
                    MS 1 %{ol.ms1 ?? "?"} · X %{ol.msX ?? "?"} · MS 2 %{ol.ms2 ?? "?"} · 2,5 Üst %{ol.ust25 ?? "?"} · KG Var %
                    {ol.kgVar ?? "?"} · olası skorlar: {(o.skorlar ?? []).join(", ") || "—"} · güven: {o.guven ?? "—"}
                  </div>
                  {o.olasilikSiniri && (
                    <div style={{ marginBottom: 8 }}>
                      <OlasilikSiniriNotu
                        s={o.olasilikSiniri}
                        son={ol}
                        temel={d.kunye?.analiz?.gucDengesi?.model ?? null}
                      />
                    </div>
                  )}
                  <table className="data-table">
                    <tbody>
                      <TercihSatiri ad="Ana tercih" t={o.anaTercih} sonuc={d.sonuc?.anaTercih} />
                      <TercihSatiri ad="Alternatif" t={o.alternatif} sonuc={d.sonuc?.alternatif} />
                      <TercihSatiri ad="Uzak dur" t={o.uzakDur} sonuc={d.sonuc?.uzakDur} />
                    </tbody>
                  </table>
                </div>
              )}

              {d.sonucDurumu === "BITTI" && d.sonuc && (
                <div className="alert alert-info">
                  Maç bitti {d.sonuc.skor ?? ""} · en olası maç sonucu: {d.sonuc.macSonucu ?? "—"} · ilk skor tahmini:{" "}
                  {d.sonuc.skorTahmini ?? "—"} · sonuçlandı {tarih(d.sonuclandi)}
                </div>
              )}

              {d.isabet && <RehberIsabetTablosu isabet={d.isabet} />}

              <div>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>Metin (kullanıcının gördüğü)</div>
                {d.metin ? <MetinKutusu metin={d.metin} /> : <div className="muted">Henüz metin yok.</div>}
              </div>

              <YorumBolumu baslik="Devre arası yorumu" y={d.devreYorumu} bos="Henüz devre arası yorumu yok." />
              <YorumBolumu baslik="Maç sonu yorumu" y={d.macSonuYorumu} bos="Henüz maç sonu yorumu yok." />

              <IstihbaratBolumu ist={d.istihbarat} onDegisti={() => void yukle()} />

              <div>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>Üretim geçmişi</div>
                {d.uretimler.length === 0 ? (
                  <div className="muted">Kayıt yok.</div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Zaman</th>
                          {turSutunu && <th>Tür</th>}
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
                        {d.uretimler.map((u, i) => (
                          <tr key={i}>
                            <td>{tarih(u.zaman)}</td>
                            {turSutunu && <td>{u.tur ? (URETIM_TURU[u.tur] ?? u.tur) : "—"}</td>}
                            <td>
                              {u.sebep}
                              {u.isteyen ? <div className="cell-sub">@{u.isteyen}</div> : null}
                            </td>
                            <td>
                              {u.basarili ? (
                                <span className="badge badge-published">Başarılı</span>
                              ) : (
                                <span className="badge badge-flag" title={u.hata ?? undefined}>
                                  Başarısız
                                </span>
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
                <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                  Bu maç için toplam {dolar(d.toplamMaliyet ?? 0, 4)} · {d.uretimSayisi} başarılı üretim, {d.denemeSayisi}{" "}
                  deneme
                </div>
              </div>

              {d.paket != null && (
                <details>
                  <summary style={{ cursor: "pointer", fontWeight: 600 }}>Modele giden veri (JSON)</summary>
                  <pre style={{ fontSize: 11, maxHeight: 360, overflow: "auto", whiteSpace: "pre-wrap" }}>
                    {JSON.stringify(d.paket, null, 2)}
                  </pre>
                </details>
              )}
            </>
          )}
        </div>
      </div>
      {islem && (
        <TeleskorOnayModal
          baslik={ISLEM_METNI[islem.tur].baslik}
          uyari={ISLEM_METNI[islem.tur].uyari}
          alanEtiketi="Gerekçe (zorunlu)"
          azamiUzunluk={300}
          enAzUzunluk={islem.tur === "DEVRE" || islem.tur === "MAC_SONU" ? 3 : undefined}
          tehlikeli={ISLEM_METNI[islem.tur].tehlikeli}
          onayMetni={ISLEM_METNI[islem.tur].onay}
          onKapat={() => setIslem(null)}
          onOnayla={(g) => uygula(islem, g)}
        />
      )}
    </div>
  );
}

// ----------------------------------------------------------------- maçlar

function RehberHucresi({ m }: { m: PremiumMac }) {
  const r = m.rehber;
  if (!r) return <span className="muted">Yok</span>;
  return <DurumRozeti r={{ durum: r.durum, gizli: r.gizli, uretiliyor: r.uretiliyor, sonucDurumu: r.sonucDurumu as PremiumRehberSatiri["sonucDurumu"] }} />;
}

/**
 * V100: maç satırında iki takımın dosyası (motor kimliği gelmeyen tarafta
 * düğme yok — eski api-1 kimlik göndermiyor).
 */
function TakimDosyasiDugmeleri({ m, onSec }: { m: PremiumMac; onSec: (takimId: number, ad: string) => void }) {
  const taraflar: { id: number; ad: string }[] = [];
  if (m.evId != null && m.evId > 0) taraflar.push({ id: m.evId, ad: m.ev ?? `Takım #${m.evId}` });
  if (m.depId != null && m.depId > 0) taraflar.push({ id: m.depId, ad: m.dep ?? `Takım #${m.depId}` });
  if (taraflar.length === 0) return <span className="muted">—</span>;
  return (
    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
      {taraflar.map((t) => (
        <button
          key={t.id}
          className="btn btn-ghost btn-sm"
          title={`${t.ad} için takım dosyası hazırlat`}
          onClick={() => onSec(t.id, t.ad)}
        >
          {t.ad} dosyası
        </button>
      ))}
    </div>
  );
}

function MaclarSekmesi() {
  const [gun, setGun] = useState(() => bugunTR());
  const [ara, setAra] = useState("");
  const [simdi, setSimdi] = useState(0);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [uret, setUret] = useState<PremiumMac | null>(null);
  const [dosya, setDosya] = useState<{ takimId: number; ad: string } | null>(null);

  // Uygulanan arama ("Getir" / Enter / gün değişimi) ve yenileme sayacı: geç
  // gelen ESKİ yanıt yenisinin üstüne yazmasın; üretimden sonraki tazeleme o
  // anki gün ve aramayla yapılsın (eskiden 5 sn önceki günü geri getiriyordu).
  const [aranan, setAranan] = useState("");
  const [surum, setSurum] = useState(0);
  const [yuklenen, setYuklenen] = useState<{ anahtar: string; veri: PremiumMacListesi } | null>(null);
  const anahtar = `${gun}|${aranan}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${gun}|${aranan}|${surum}`;
    apiPremiumMaclar(gun, aranan).then(
      (y) => {
        if (iptal) return;
        setYuklenen({ anahtar: istenen, veri: y });
        setSimdi(Date.now());
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(hataMetni(e));
      },
    );
    return () => {
      iptal = true;
    };
  }, [gun, aranan, surum]);

  const veri = yuklenen?.veri ?? null;
  const bayat = !!yuklenen && yuklenen.anahtar !== anahtar;

  function getir() {
    setAranan(ara.trim());
    setSurum((x) => x + 1);
  }

  async function uretBasla(m: PremiumMac, gerekce: string) {
    const y = await apiPremiumUret(m.macId, gerekce);
    setUret(null);
    setBilgi(`${y.mac}: ${y.mesaj}`);
    setTimeout(() => setSurum((x) => x + 1), 5000);
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div className="card card-pad" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <div className="field" style={{ margin: 0 }}>
          <label className="label">Gün</label>
          <input
            className="input"
            type="date"
            value={gun}
            onChange={(e) => {
              // Gün değişince kutudaki arama da uygulanır (liste kutuyla çelişmesin).
              setGun(e.target.value);
              setAranan(ara.trim());
            }}
          />
        </div>
        <div className="field" style={{ margin: 0, flex: 1, minWidth: 200 }}>
          <label className="label">Takım ya da lig</label>
          <input
            className="input"
            placeholder="Örn. Galatasaray, Premier League"
            value={ara}
            onChange={(e) => setAra(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") getir();
            }}
          />
        </div>
        <button className="btn btn-primary" onClick={getir}>
          Getir
        </button>
      </div>
      <div className="alert alert-info">
        Herhangi bir futbol maçı için rehber üretebilirsin (otomatik ligler dışındakiler de). Yalnız başlamasına en az 5
        dk olan maç; üretim 30-90 sn sürer ve günlük tavana sayılır ama takılmaz. &quot;Takım dosyası&quot; sütunu iki
        takımın istihbarat dosyasını elle hazırlatır (1-3 dk; rehber üretilirken taze dosya varsa kullanılır).
      </div>
      {bilgi && <div className="alert alert-success">{bilgi}</div>}
      {hata && <div className="alert alert-error">{hata}</div>}
      <div
        className="card card-pad"
        aria-busy={bayat}
        style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}
      >
        {!veri ? (
          <div className="muted">Yükleniyor…</div>
        ) : veri.maclar.length === 0 ? (
          <div className="muted">{bayat ? "Yükleniyor…" : "Bu gün için maç yok."}</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Saat</th>
                  <th>Lig</th>
                  <th>Maç</th>
                  <th>Rehber</th>
                  <th>Takım dosyası</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {veri.maclar.map((m) => {
                  const basladi = new Date(m.baslama).getTime() <= simdi + 5 * 60_000;
                  const kilit = basladi || !!m.rehber?.sonucDurumu || !!m.rehber?.uretiliyor;
                  return (
                    <tr key={m.macId}>
                      <td>{saat(m.baslama)}</td>
                      <td>
                        {m.lig ?? "?"}
                        {m.ulke ? <span className="muted"> · {m.ulke}</span> : null}{" "}
                        {m.ligSecili && <span className="badge badge-scheduled">otomatik</span>}
                      </td>
                      <td>
                        {m.ev ?? "?"} - {m.dep ?? "?"}
                        <div className="cell-sub">#{m.macId}</div>
                      </td>
                      <td>
                        <RehberHucresi m={m} />
                      </td>
                      <td>
                        <TakimDosyasiDugmeleri
                          m={m}
                          onSec={(takimId, ad) => {
                            setBilgi(null);
                            setDosya({ takimId, ad });
                          }}
                        />
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          className="btn btn-ghost btn-sm"
                          disabled={kilit}
                          title={basladi ? "Maç başlamış ya da başlamak üzere" : undefined}
                          onClick={() => setUret(m)}
                        >
                          {m.rehber ? "Yeniden üret" : "Rehber üret"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {uret && (
        <TeleskorOnayModal
          baslik={uret.rehber ? "Rehberi yeniden üret" : "Rehber üret"}
          uyari={`${uret.ev ?? "?"} - ${uret.dep ?? "?"} (${uret.lig ?? "?"}) için AI rehberi üretilir: 30-90 sn, ~$0,02-0,05 (model ayarına göre). Rehber uygulamadaki Premium listesine girer.`}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu="Örn. Derbi, Premium üyeleri için"
          azamiUzunluk={300}
          onayMetni="Üret"
          onKapat={() => setUret(null)}
          onOnayla={(g) => uretBasla(uret, g)}
        />
      )}
      {dosya && (
        <DosyaHazirlatModal
          takimId={dosya.takimId}
          takimAdi={dosya.ad}
          onKapat={() => setDosya(null)}
          onTamam={(y) => {
            setDosya(null);
            setBilgi(hazirlatMesaji(y));
          }}
        />
      )}
    </div>
  );
}
