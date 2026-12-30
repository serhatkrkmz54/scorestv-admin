"use client";

import { useEffect, useMemo, useState } from "react";
import {
  apiPremiumOlcum,
  apiTeleskorUygulamaAyarlari,
  apiTeleskorUygulamaAyariKaydet,
  ApiError,
} from "@/lib/api-client";
import type { PremiumHuniAdimi, PremiumOlcum, PremiumOlcumLig, UygulamaAyari } from "@/lib/types";
import TeleskorOnayModal from "../TeleskorOnayModal";
import { Kutu, dolar, gunYaz, hataMetni, kutuSinifi, ligListesi, okumaHatasi, sayi, tarih, yuzde } from "./ortak";

/**
 * PREMIUM ÖLÇÜMÜ (api-1 V99, `GET /admin/premium/olcum?gun=`).
 *
 * <p>Huni (uygulamanın olayları + sunucunun kendi saydıkları, sıra
 * sunucunun), olayların gün gün grafiği, üyelik sayaçları, lig başına maliyet
 * ve okunma, okunmayan rehberler, devre / maç sonu yorumu, "Bu maça sor",
 * (V100) takım dosyası ve (V102) "Kuponumu yorumla" sayaçları. V114
 * (tadımlık Premium): huniye uygulamanın "Premium kancası görüldü" ve
 * sunucunun "Ücretsiz hak kullanıldı" adımları gelir (sıra ve ad sunucunun).
 * V115: "Ne kaçırdım?" canlı özeti ve maç sonu analizi kutuları; huniye
 * uygulamanın beş yeni adımı (iki kanca dokunuşu ayrı satır) — ad ve sıra yine
 * sunucudan. V118: transfer etki raporu kutusu. V119: maç günü brifingi ve Pazartesi bülteni kutuları; huniye
 * uygulamanın üç adımı (brifing açıldı, brifing kancasına dokunuldu, bülten açıldı) — ad ve sıra yine sunucudan.
 * V120: oyuncu scout raporu kutusu; huniye iki adım (scout raporu açıldı, scout raporu kancasına dokunuldu) — sunucudan.
 * V124: kupon fotoğrafı kutusu (okuma, hata, maliyet); huniye üç adım (seçici açıldı — uygulamanın; okundu ve
 * yorumlatıldı — sunucunun, okuma satırlarından: satırlar 7 gün tutulduğu için uzun dönemde yalnız son 7 gün).
 *
 * <p>"Otomatik üretimden çıkar": ligi `premium_rehber_ligler` ayarından
 * çıkarır — Ayarlar sekmesinin AYNI yazma yolu (`PUT /ayarlar/{anahtar}`,
 * gerekçe penceresi, denetim kaydı). Yazmadan hemen önce ayar yeniden
 * okunur: bu arada başka bir yönetici listeyi değiştirdiyse onun değişikliği
 * ezilmez.
 */

const DONEMLER = [7, 30, 90] as const;
type Donem = (typeof DONEMLER)[number];

const LIG_AYARI = "premium_rehber_ligler";

/**
 * Uygulamanın değil sunucunun saydığı olaylar (sözleşme 4a): api-1
 * `PremiumOlcumDeposu`'nun kendi tablolarından saydıkları — V102 kupon,
 * V104 koç, V112 akıştaki kupon, V114 kullanılan tadım hakkı (iade edilen
 * hariç), V124 kupon fotoğrafı okundu / yorumlatıldı. Uygulamanın gönderdiği
 * `KANCA_GORULDU` ve `KUPON_GORSEL_ACILDI` burada YOK.
 */
const SUNUCU_OLAYLARI = new Set([
  "REHBER_OKUNDU",
  "SORU_SORULDU",
  "UYELIK_BASLADI",
  "KUPON_YORUMLATILDI",
  "KUPON_AKISTAN",
  "KOC_YORUMLATILDI",
  "TADIM_KULLANILDI",
  "KUPON_GORSEL_OKUNDU",
  "KUPON_GORSEL_YORUMLATILDI",
]);

/** Okuma satırlarından sayılan huni adımları (V124): satır 7 gün tutulur, daha uzun dönemde yalnız son 7 gün. */
const YEDI_GUNLUK_OLAYLAR = new Set(["KUPON_GORSEL_OKUNDU", "KUPON_GORSEL_YORUMLATILDI"]);

/** Gün gün grafiğin çizgileri; ad varsa huniden gelir. */
const GRAFIK_OLAYLARI: { olay: string; renk: string; yedekAd: string }[] = [
  { olay: "MERKEZ_ACILDI", renk: "var(--brand)", yedekAd: "Premium merkezi açıldı" },
  { olay: "REHBER_LISTESI", renk: "var(--info)", yedekAd: "Rehber listesi açıldı" },
  { olay: "REHBER_OKUNDU", renk: "var(--success)", yedekAd: "Rehber okundu" },
  { olay: "SORU_SORULDU", renk: "var(--warning)", yedekAd: "Soru soruldu" },
  { olay: "KUPON_YORUMLATILDI", renk: "var(--danger)", yedekAd: "Kupon yorumlatıldı" },
];

type Kip = "tekil" | "toplam";

export default function OlcumSekmesi({ rehberAc }: { rehberAc: (macId: number) => void }) {
  const [gun, setGun] = useState<Donem>(30);
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<{ anahtar: string; o: PremiumOlcum } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [ligAyari, setLigAyari] = useState<UygulamaAyari | null>(null);
  const [ayarHata, setAyarHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [cikar, setCikar] = useState<PremiumOlcumLig | null>(null);
  const [kip, setKip] = useState<Kip>("tekil");

  const anahtar = `${gun}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${gun}|${surum}`;
    apiPremiumOlcum(gun).then(
      (o) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, o });
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(okumaHatasi(e, "Ölçüm"));
      },
    );
    return () => {
      iptal = true;
    };
  }, [gun, surum]);

  // Otomatik ligler: ayar listesinden (Ayarlar sekmesiyle aynı uç). Okunamazsa
  // tablo yine çizilir, yalnız "çıkar" düğmesi kapalı kalır.
  useEffect(() => {
    let iptal = false;
    apiTeleskorUygulamaAyarlari().then(
      (l) => {
        if (iptal) return;
        const a = l.find((x) => x.anahtar === LIG_AYARI) ?? null;
        setLigAyari(a);
        setAyarHata(a ? null : `Ayar bulunamadı: ${LIG_AYARI}`);
      },
      (e) => {
        if (!iptal) setAyarHata(hataMetni(e));
      },
    );
    return () => {
      iptal = true;
    };
  }, [surum]);

  const otomatik = useMemo(() => ligListesi(ligAyari?.deger), [ligAyari]);

  async function ligiCikar(l: PremiumOlcumLig, gerekce: string) {
    // Yazmadan önce taze değer: aradaki değişiklik ezilmesin.
    const liste = await apiTeleskorUygulamaAyarlari();
    const a = liste.find((x) => x.anahtar === LIG_AYARI);
    if (!a) throw new ApiError(404, `Ayar bulunamadı: ${LIG_AYARI}`);
    const once = ligListesi(a.deger);
    if (!once.includes(l.ligId)) {
      setLigAyari(a);
      throw new ApiError(409, `${ligAdi(l)} zaten otomatik üretim listesinde değil (liste: ${once.join(",") || "boş"}).`);
    }
    const yeni = once.filter((x) => x !== l.ligId).join(",");
    const y = await apiTeleskorUygulamaAyariKaydet(LIG_AYARI, { deger: yeni, reason: gerekce });
    setLigAyari(y);
    setCikar(null);
    const sonra = ligListesi(y.deger);
    setBilgi(
      `${ligAdi(l)} otomatik üretimden çıkarıldı. Otomatik ligler artık: ${
        sonra.length ? sonra.join(", ") : "yok (yalnız elle üretim)"
      }. Var olan rehberler yerinde; elle üretim yine çalışır.`,
    );
  }

  const o = veri?.o ?? null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  // V100: takım dosyaları (eski api-1'de alan yok, kutu çizilmez).
  const dosya = o?.yorumlar.dosya ?? null;
  // V102: kupon yorumları (eski api-1'de alan yok, kutu çizilmez).
  const kupon = o?.yorumlar.kupon ?? null;
  // V115: "Ne kaçırdım?" canlı özeti ve maç sonu analizi (eski api-1'de alan yok, kutu çizilmez).
  const canliOzet = o?.yorumlar.canliOzet ?? null;
  const macAnalizi = o?.yorumlar.macAnalizi ?? null;
  // V118: transfer etki raporları (eski api-1'de alan yok, kutu çizilmez).
  const transfer = o?.yorumlar.transfer ?? null;
  // V119: maç günü brifingleri ve Pazartesi bültenleri (eski api-1'de alan yok, kutu çizilmez).
  const brifing = o?.yorumlar.brifing ?? null;
  const bulten = o?.yorumlar.bulten ?? null;
  // V120: oyuncu scout raporları (eski api-1'de alan yok, kutu çizilmez).
  const oyuncu = o?.yorumlar.oyuncu ?? null;
  // V124: kupon fotoğrafı okumaları (eski api-1'de alan yok, kutu çizilmez).
  const kuponGorsel = o?.yorumlar.kuponGorsel ?? null;
  // V137: Spor Toto kuponunu görüntüden okuma (eski api-1'de alan yok, kutu çizilmez).
  const totoGorsel = o?.yorumlar.sporTotoGorsel ?? null;
  // Kutu sayısı 4-14: tek kutuluk sıra kalmasın (5, 10 ve 13 beşerli, 6 ve 9 üçerli, 8, 11 ve 12 dörtlü).
  const yorumKutusu =
    4 +
    [dosya, kupon, kuponGorsel, totoGorsel, canliOzet, macAnalizi, transfer, brifing, bulten, oyuncu].filter((x) => x != null).length;
  const yorumSinifi = kutuSinifi(yorumKutusu);
  const v115 = !!canliOzet || !!macAnalizi || !!transfer || !!brifing || !!bulten || !!oyuncu || !!kuponGorsel || !!totoGorsel;
  // V124: huninin iki adımı okuma satırlarından (7 gün tutulur) — dönem 7 günden uzunsa not.
  const yediGunNotu = !!o && o.donem.gun > 7 && o.huni.some((a) => YEDI_GUNLUK_OLAYLAR.has(a.olay));
  // api-1 10 Ara: lig satırında başlamış rehber sayıları; yoksa "okunmuyor" eski kuralla, açıklama eski metin.
  const baslamisAlani = !!o?.ligler.some((l) => l.basladiRehber != null && l.okunanBasladi != null);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="card card-pad" style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        {DONEMLER.map((d) => (
          <button
            key={d}
            className={`btn btn-sm ${gun === d ? "btn-primary" : "btn-ghost"}`}
            onClick={() => {
              setGun(d);
              setBilgi(null);
            }}
          >
            Son {d} gün
          </button>
        ))}
        {o && (
          <span className="muted" style={{ fontSize: 12 }}>
            {gunYaz(o.donem.bas)} – {gunYaz(o.donem.son)}
            {bayat ? " · yükleniyor…" : ""}
          </span>
        )}
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={() => setSurum((s) => s + 1)}>
          Yenile
        </button>
      </div>

      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}

      {!o ? (
        !hata && <div className="card card-pad muted">Yükleniyor…</div>
      ) : (
        <div style={{ display: "grid", gap: 16, opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
          <div className="card card-pad">
            <div className="card-title">Premium hunisi</div>
            <div className="muted" style={{ fontSize: 12, margin: "4px 0 12px" }}>
              Tekil = kişi ya da cihaz, toplam = kaç kez. Yüzde bir önceki adımın tekil sayısına göre (adımlar
              birbirinin alt kümesi değil, %100&apos;ü geçebilir). &quot;Sunucu&quot; rozetli adımları uygulama değil api-1
              sayar.
            </div>
            {o.huni.length === 0 ? <div className="muted">Bu dönemde olay yok.</div> : <Huni adimlar={o.huni} />}
            {yediGunNotu && (
              <div className="muted" style={{ fontSize: 12, marginTop: 10 }} data-yedi-gun-notu>
                {'"Kupon fotoğrafı okundu" ve "Fotoğraftan okunan kupon yorumlatıldı" adımları okuma satırlarından ' +
                  "sayılır; satırlar 7 gün tutulduğu için bu dönemde yalnız son 7 günün okumaları görünür (maliyet " +
                  "kutusu kalıcı defterden)."}
              </div>
            )}
          </div>

          <div className="card card-pad">
            <div className="spread" style={{ marginBottom: 10, gap: 8 }}>
              <div className="card-title" style={{ margin: 0 }}>
                Gün gün
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                {(["tekil", "toplam"] as Kip[]).map((k) => (
                  <button
                    key={k}
                    className={`btn btn-sm ${kip === k ? "btn-primary" : "btn-ghost"}`}
                    onClick={() => setKip(k)}
                  >
                    {k === "tekil" ? "Tekil" : "Toplam"}
                  </button>
                ))}
              </div>
            </div>
            <GunlukGrafik o={o} kip={kip} />
          </div>

          <div className="stat-grid">
            <Kutu baslik="Aktif Premium üyesi" deger={sayi(o.uyelik.aktif)} ipucu="şu an süresi devam eden" />
            <Kutu baslik="Dönemde başlayan" deger={sayi(o.uyelik.baslayan)} ipucu={`son ${o.donem.gun} gün`} />
            <Kutu baslik="Dönemde biten" deger={sayi(o.uyelik.biten)} ipucu={`son ${o.donem.gun} gün`} />
            <Kutu
              baslik="Okunmayan rehber"
              deger={sayi(o.okunmayanlar.length)}
              ipucu={`${dolar(o.okunmayanlar.reduce((t, r) => t + (r.maliyet ?? 0), 0), 3)} harcandı`}
            />
          </div>

          <div className={`stat-grid${yorumSinifi}`}>
            <Kutu
              baslik="Devre arası yorumu"
              deger={sayi(o.yorumlar.devre?.adet ?? 0)}
              ipucu={`${dolar(o.yorumlar.devre?.maliyet ?? 0, 3)} maliyet`}
            />
            <Kutu
              baslik="Maç sonu yorumu"
              deger={sayi(o.yorumlar.macSonu?.adet ?? 0)}
              ipucu={`${dolar(o.yorumlar.macSonu?.maliyet ?? 0, 3)} maliyet`}
            />
            <Kutu
              baslik={'"Bu maça sor" sorusu'}
              deger={sayi(o.yorumlar.soru?.adet ?? 0)}
              ipucu={`${sayi(o.yorumlar.soru?.tekilSoran ?? 0)} kişi sordu · ${sayi(o.yorumlar.soru?.hata ?? 0)} hata · ${dolar(
                o.yorumlar.soru?.maliyet ?? 0,
                3,
              )}`}
            />
            {dosya && (
              <Kutu
                baslik="Takım dosyası"
                deger={sayi(dosya.adet)}
                ipucu={`${sayi(dosya.hata ?? 0)} hata · ${dolar(dosya.maliyet, 3)}${
                  dosya.adet > 0 ? ` · dosya başına ${dolar(dosya.maliyet / dosya.adet, 3)}` : ""
                }`}
              />
            )}
            {kupon && (
              <Kutu
                baslik="Kupon yorumu"
                deger={sayi(kupon.adet)}
                ipucu={`yazılan · ${sayi(kupon.hata ?? 0)} hata · ${dolar(kupon.maliyet, 3)}${
                  kupon.adet > 0 ? ` · yorum başına ${dolar(kupon.maliyet / kupon.adet, 4)}` : ""
                }`}
              />
            )}
            {kuponGorsel && (
              <Kutu
                baslik="Kupon fotoğrafı"
                deger={sayi(kuponGorsel.adet)}
                ipucu={`okunan · ${sayi(kuponGorsel.hata ?? 0)} hata · ${dolar(kuponGorsel.maliyet, 3)}${
                  kuponGorsel.adet > 0 ? ` · okuma başına ${dolar(kuponGorsel.maliyet / kuponGorsel.adet, 4)}` : ""
                }`}
              />
            )}
            {totoGorsel && (
              <Kutu
                baslik="Spor Toto görüntüsü"
                deger={sayi(totoGorsel.adet)}
                ipucu={`okunan · ${sayi(totoGorsel.hata ?? 0)} hata · ${dolar(totoGorsel.maliyet, 3)}${
                  totoGorsel.adet > 0 ? ` · okuma başına ${dolar(totoGorsel.maliyet / totoGorsel.adet, 4)}` : ""
                }`}
              />
            )}
            {canliOzet && (
              <Kutu
                baslik="Canlı özet"
                deger={sayi(canliOzet.adet)}
                ipucu={`Ne kaçırdım? · ${sayi(canliOzet.hata ?? 0)} hata · ${dolar(canliOzet.maliyet, 3)}${
                  canliOzet.adet > 0 ? ` · özet başına ${dolar(canliOzet.maliyet / canliOzet.adet, 4)}` : ""
                }`}
              />
            )}
            {macAnalizi && (
              <Kutu
                baslik="Maç analizi"
                deger={sayi(macAnalizi.adet)}
                ipucu={`maç sonu · ${sayi(macAnalizi.hata ?? 0)} hata · ${dolar(macAnalizi.maliyet, 3)}${
                  macAnalizi.adet > 0 ? ` · analiz başına ${dolar(macAnalizi.maliyet / macAnalizi.adet, 4)}` : ""
                }`}
              />
            )}
            {transfer && (
              <Kutu
                baslik="Transfer raporu"
                deger={sayi(transfer.adet)}
                ipucu={`etki raporu · ${sayi(transfer.hata ?? 0)} hata · ${dolar(transfer.maliyet, 3)}${
                  transfer.adet > 0 ? ` · rapor başına ${dolar(transfer.maliyet / transfer.adet, 4)}` : ""
                }`}
              />
            )}
            {brifing && (
              <Kutu
                baslik="Maç günü brifingi"
                deger={sayi(brifing.adet)}
                ipucu={`${sayi(brifing.hata ?? 0)} hata · ${dolar(brifing.maliyet, 3)}${
                  brifing.adet > 0 ? ` · brifing başına ${dolar(brifing.maliyet / brifing.adet, 4)}` : ""
                }`}
              />
            )}
            {bulten && (
              <Kutu
                baslik="Pazartesi bülteni"
                deger={sayi(bulten.adet)}
                ipucu={`${sayi(bulten.hata ?? 0)} hata · ${dolar(bulten.maliyet, 3)}${
                  bulten.adet > 0 ? ` · bülten başına ${dolar(bulten.maliyet / bulten.adet, 4)}` : ""
                }`}
              />
            )}
            {oyuncu && (
              <Kutu
                baslik="Scout raporu"
                deger={sayi(oyuncu.adet)}
                ipucu={`başarılı üretim, yenilemeler dâhil · ${sayi(oyuncu.hata ?? 0)} hata · ${dolar(oyuncu.maliyet, 3)}${
                  oyuncu.adet > 0 ? ` · rapor başına ${dolar(oyuncu.maliyet / oyuncu.adet, 4)}` : ""
                }`}
              />
            )}
            <Kutu
              baslik={
                v115
                  ? "Kutuların toplamı"
                  : dosya && kupon
                  ? "Yorum + soru + dosya + kupon"
                  : dosya
                    ? "Yorum + soru + dosya"
                    : kupon
                      ? "Yorum + soru + kupon"
                      : "Yorum + soru maliyeti"
              }
              deger={dolar(
                (o.yorumlar.devre?.maliyet ?? 0) +
                  (o.yorumlar.macSonu?.maliyet ?? 0) +
                  (o.yorumlar.soru?.maliyet ?? 0) +
                  (dosya?.maliyet ?? 0) +
                  (kupon?.maliyet ?? 0) +
                  (kuponGorsel?.maliyet ?? 0) +
                  (totoGorsel?.maliyet ?? 0) +
                  (canliOzet?.maliyet ?? 0) +
                  (macAnalizi?.maliyet ?? 0) +
                  (transfer?.maliyet ?? 0) +
                  (brifing?.maliyet ?? 0) +
                  (bulten?.maliyet ?? 0) +
                  (oyuncu?.maliyet ?? 0),
                3,
              )}
              ipucu={
                v115
                  ? `yandaki kutuların maliyeti · son ${o.donem.gun} gün`
                  : dosya || kupon
                    ? `toplam maliyet · son ${o.donem.gun} gün`
                    : `son ${o.donem.gun} gün`
              }
            />
          </div>

          <div className="card card-pad">
            <div className="card-title">Lig başına maliyet ve okunma</div>
            <div className="muted" style={{ fontSize: 12, margin: "4px 0 10px" }}>
              Otomatik üretim ligleri:{" "}
              <b>
                {ayarHata
                  ? "okunamadı"
                  : !ligAyari
                    ? "…"
                    : otomatik.length
                      ? otomatik.join(", ")
                      : "yok (yalnız elle üretim)"}
              </b>
              .{" "}
              {baslamisAlani
                ? "Turuncu satır: maçı başlamış rehberleri var ama hiçbiri okunmamış (yaklaşan maçların rehberleri sayılmaz, henüz okunmamaları olağan)."
                : "Turuncu satır: rehber üretilmiş, para harcanmış, ama dönemde hiç okunmamış."}
            </div>
            {ayarHata && <div className="alert alert-warning">Otomatik lig listesi okunamadı: {ayarHata}</div>}
            {o.ligler.length === 0 ? (
              <div className="muted">Bu dönemde rehber yok.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Lig</th>
                      <th style={{ textAlign: "right" }}>Rehber</th>
                      <th style={{ textAlign: "right" }}>Okunan rehber</th>
                      <th style={{ textAlign: "right" }}>Tekil okuyucu</th>
                      <th style={{ textAlign: "right" }}>Okuma</th>
                      <th style={{ textAlign: "right" }}>Maliyet</th>
                      <th style={{ textAlign: "right" }}>Okuma başına</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {o.ligler.map((l) => {
                      const bos = okunmuyor(l);
                      const yaklasan = yaklasanRehber(l);
                      const oto = otomatik.includes(l.ligId);
                      return (
                        <tr key={l.ligId} style={bos ? { background: "var(--warning-soft)" } : undefined}>
                          <td>
                            <div className="cell-title">{l.lig ?? `Lig ${l.ligId}`}</div>
                            <div className="cell-sub" style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                              #{l.ligId}
                              {oto && <span className="badge badge-scheduled">otomatik</span>}
                              {bos && (
                                <span
                                  className="badge badge-flag"
                                  title={
                                    l.basladiRehber != null
                                      ? `Maçı başlamış ${sayi(l.basladiRehber)} rehberin hiçbiri okunmadı`
                                      : undefined
                                  }
                                >
                                  okunmuyor
                                </span>
                              )}
                            </div>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            {sayi(l.rehber)}
                            {yaklasan != null && yaklasan > 0 && (
                              <div className="cell-sub" style={{ whiteSpace: "nowrap" }} title="Maçı henüz başlamamış rehberler">
                                {sayi(yaklasan)} yaklaşan
                              </div>
                            )}
                          </td>
                          <td style={{ textAlign: "right" }}>
                            {sayi(l.okunanRehber)}
                            <div className="cell-sub">{yuzde(l.okunanRehber, l.rehber)}</div>
                          </td>
                          <td style={{ textAlign: "right" }}>{sayi(l.tekilOkuyucu)}</td>
                          <td style={{ textAlign: "right" }}>{sayi(l.okuma)}</td>
                          <td style={{ textAlign: "right" }}>{dolar(l.maliyet, 3)}</td>
                          <td style={{ textAlign: "right" }}>
                            {l.okuma > 0 ? dolar(l.okumaBasinaMaliyet ?? l.maliyet / l.okuma, 4) : "—"}
                          </td>
                          <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                            {oto ? (
                              <button
                                className={`btn btn-sm ${bos ? "btn-danger" : "btn-ghost"}`}
                                onClick={() => {
                                  setBilgi(null);
                                  setCikar(l);
                                }}
                              >
                                Otomatik üretimden çıkar
                              </button>
                            ) : (
                              <span className="muted" style={{ fontSize: 12 }}>
                                {ligAyari ? "otomatik değil" : ""}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card card-pad">
            <div className="card-title">Okunmayan rehberler</div>
            <div className="muted" style={{ fontSize: 12, margin: "4px 0 10px" }}>
              Dönemde üretilip hiç kimsenin açmadığı rehberler. &quot;Aç&quot; rehberin ayrıntısını gösterir.
            </div>
            {o.okunmayanlar.length === 0 ? (
              <div className="muted">Okunmayan rehber yok.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Maç</th>
                      <th>Lig</th>
                      <th>Başlama</th>
                      <th style={{ textAlign: "right" }}>Maliyet</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {o.okunmayanlar.map((r) => (
                      <tr key={r.macId}>
                        <td>
                          <div className="cell-title">{r.mac ?? `Maç #${r.macId}`}</div>
                          <div className="cell-sub">#{r.macId}</div>
                        </td>
                        <td>{r.lig ?? "—"}</td>
                        <td>{tarih(r.baslama)}</td>
                        <td style={{ textAlign: "right" }}>{dolar(r.maliyet, 3)}</td>
                        <td style={{ textAlign: "right" }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => rehberAc(r.macId)}>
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
        </div>
      )}

      {cikar && (
        <TeleskorOnayModal
          baslik="Otomatik üretimden çıkar"
          uyari={cikarmaMetni(cikar, otomatik)}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu="Örn. Bu ligin rehberleri okunmuyor"
          azamiUzunluk={200}
          enAzUzunluk={3}
          tehlikeli
          onayMetni="Listeden çıkar"
          onKapat={() => setCikar(null)}
          onOnayla={(g) => ligiCikar(cikar, g)}
        />
      )}
    </div>
  );
}

/**
 * "Okunmuyor" işareti. Yeni api-1 (`basladiRehber` + `okunanBasladi` var): maçı başlamış rehberi olan ve bunların
 * hiçbiri okunmamış lig — yaklaşan maçların rehberleri sayılmaz (ertesi günün maçının rehberi bugün okunmamış
 * olabilir, bu bir sinyal değil). Alanlar yoksa (eski api-1) eski kural aynen: dönemde okuma yok ve para harcanmış.
 */
function okunmuyor(l: PremiumOlcumLig): boolean {
  if (l.basladiRehber != null && l.okunanBasladi != null) {
    return l.basladiRehber > 0 && l.okunanBasladi === 0;
  }
  return l.okuma === 0 && l.maliyet > 0;
}

/** Maçı henüz başlamamış rehber sayısı; eski api-1'de `null` (gösterilmez). */
function yaklasanRehber(l: PremiumOlcumLig): number | null {
  if (l.basladiRehber == null) return null;
  return Math.max(0, l.rehber - l.basladiRehber);
}

function ligAdi(l: PremiumOlcumLig): string {
  return l.lig ? `${l.lig} (#${l.ligId})` : `Lig #${l.ligId}`;
}

function cikarmaMetni(l: PremiumOlcumLig, otomatik: number[]): string {
  const sonra = otomatik.filter((x) => x !== l.ligId);
  return (
    `${ligAdi(l)} "Otomatik rehber ligleri" ayarından (${LIG_AYARI}) çıkarılır: ` +
    `${otomatik.join(",") || "boş"} → ${sonra.join(",") || "boş"}. ` +
    (sonra.length ? "" : "Liste boşalınca hiçbir lig için kendiliğinden rehber üretilmez. ") +
    "Var olan rehberler kalır, bu lig için elle üretim yine çalışır. Kaydedildiği an geçerli; denetim kaydına yeni değer ve gerekçe yazılır."
  );
}

// ------------------------------------------------------------------ huni

function Huni({ adimlar }: { adimlar: PremiumHuniAdimi[] }) {
  const enCok = Math.max(1, ...adimlar.map((a) => a.tekil));
  return (
    <div className="premium-huni">
      {adimlar.map((a, i) => {
        const onceki = i > 0 ? adimlar[i - 1] : null;
        return (
          <div key={a.olay} className="premium-huni-satir">
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 13 }}>
                {a.ad || a.olay}
                {SUNUCU_OLAYLARI.has(a.olay) && (
                  <span className="badge" style={{ marginLeft: 6 }}>
                    sunucu
                  </span>
                )}
              </div>
              <div className="cell-sub">
                <code>{a.olay}</code>
              </div>
            </div>
            <div
              className="premium-huni-cubuk"
              role="img"
              aria-label={`${a.ad || a.olay}: ${a.tekil} tekil, ${a.toplam} toplam`}
            >
              <div style={{ width: `${Math.max(a.tekil > 0 ? 1.5 : 0, Math.min(100, (a.tekil * 100) / enCok))}%` }} />
            </div>
            <div className="premium-huni-sayi">
              <b>{sayi(a.tekil)}</b> tekil
              <span className="muted"> · {sayi(a.toplam)} toplam</span>
            </div>
            <div className="premium-huni-oran">
              {onceki && onceki.tekil === 0 ? (
                <span className="muted" title="Önceki adımda kimse yok">
                  —
                </span>
              ) : onceki ? (
                <>
                  <b>{yuzde(a.tekil, onceki.tekil)}</b>
                  <span className="muted"> önceki adımdan</span>
                </>
              ) : (
                <span className="muted">başlangıç</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// --------------------------------------------------------------- grafik

/** bas..son (dâhil) günleri; tarih bozuksa ya da aralık uzunsa gelen günler. */
function gunListesi(bas: string, son: string, gelen: string[]): string[] {
  const a = Date.parse(`${bas}T00:00:00Z`);
  const b = Date.parse(`${son}T00:00:00Z`);
  if (Number.isFinite(a) && Number.isFinite(b) && b >= a && (b - a) / 86_400_000 <= 400) {
    const l: string[] = [];
    for (let t = a; t <= b; t += 86_400_000) l.push(new Date(t).toISOString().slice(0, 10));
    return l;
  }
  return [...gelen].sort();
}

/** Eksen tavanı: 1-2-5 × 10^k basamağına yuvarlanır. */
function yuvarlakTavan(n: number): number {
  if (n <= 0) return 1;
  const k = Math.pow(10, Math.floor(Math.log10(n)));
  for (const c of [1, 2, 5, 10]) if (c * k >= n) return c * k;
  return 10 * k;
}

const G = 600;
const Y = 160;

function GunlukGrafik({ o, kip }: { o: PremiumOlcum; kip: Kip }) {
  const gunler = gunListesi(
    o.donem.bas,
    o.donem.son,
    o.gunluk.map((g) => g.gun),
  );
  const harita = new Map(o.gunluk.map((g) => [g.gun, g.olaylar ?? {}]));
  const huni = new Map(o.huni.map((h) => [h.olay, h]));
  const seriler = GRAFIK_OLAYLARI.map((s) => {
    const degerler = gunler.map((g) => harita.get(g)?.[s.olay]?.[kip] ?? 0);
    // Açıklamadaki sayı dönemin kendisi (huniden): günlük tekillerin toplamı
    // dönemin tekili DEĞİL (aynı kişi iki gün gelince iki sayılır).
    const h = huni.get(s.olay);
    const donem = h ? h[kip] : kip === "toplam" ? degerler.reduce((t, v) => t + v, 0) : null;
    return { ...s, ad: h?.ad || s.yedekAd, degerler, donem };
  });
  const enCok = Math.max(0, ...seriler.flatMap((s) => s.degerler));
  if (gunler.length === 0 || enCok === 0) {
    return <div className="muted">Bu dönemde bu olaylardan hiçbiri yok.</div>;
  }
  const tavan = yuvarlakTavan(enCok);
  const n = gunler.length;
  const x = (i: number) => (n === 1 ? G / 2 : (i * G) / (n - 1));
  const y = (v: number) => Y - (v / tavan) * Y;
  const nokta = (d: number[]) =>
    n === 1 ? `0,${y(d[0])} ${G},${y(d[0])}` : d.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const genislik = G / n;
  const orta = Math.floor((n - 1) / 2);

  return (
    <div>
      <div className="premium-grafik">
        <div className="premium-grafik-eksen" aria-hidden>
          <span style={{ top: 0 }}>{sayi(tavan)}</span>
          <span style={{ top: "50%" }}>{sayi(tavan / 2)}</span>
          <span style={{ top: "100%" }}>0</span>
        </div>
        <svg
          viewBox={`0 0 ${G} ${Y}`}
          preserveAspectRatio="none"
          className="premium-grafik-svg"
          role="img"
          aria-label={`Gün gün ${kip === "tekil" ? "tekil" : "toplam"} olay sayıları`}
        >
          {[0, Y / 2, Y].map((gy) => (
            <line
              key={gy}
              x1={0}
              x2={G}
              y1={gy}
              y2={gy}
              stroke="var(--border-strong)"
              strokeWidth={1}
              strokeDasharray={gy === Y ? undefined : "4 4"}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {seriler.map((s) => (
            <polyline
              key={s.olay}
              points={nokta(s.degerler)}
              fill="none"
              stroke={s.renk}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {gunler.map((g, i) => (
            <rect key={g} x={i * genislik} y={0} width={genislik} height={Y} fill="transparent">
              <title>
                {gunYaz(g) + "\n" + seriler.map((s) => `${s.ad}: ${sayi(s.degerler[i])}`).join("\n")}
              </title>
            </rect>
          ))}
        </svg>
      </div>
      <div className="premium-grafik-gunler" aria-hidden>
        <span>{gunYaz(gunler[0], false)}</span>
        {n > 2 && <span>{gunYaz(gunler[orta], false)}</span>}
        {n > 1 && <span>{gunYaz(gunler[n - 1], false)}</span>}
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 10, fontSize: 12 }}>
        {seriler.map((s) => (
          <span key={s.olay} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 14, height: 3, borderRadius: 2, background: s.renk, display: "inline-block" }} />
            {s.ad}
            {s.donem != null && (
              <span className="muted">
                · dönemde {sayi(s.donem)} {kip === "tekil" ? "tekil" : "kez"}
              </span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
