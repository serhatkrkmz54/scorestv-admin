"use client";

import { useEffect, useState } from "react";
import {
  ApiError,
  apiPremiumAppleTest,
  apiPremiumDenemeHatirlatmasi,
  apiPremiumOdemeBildirimleri,
  apiPremiumSatinAlmaYenile,
  apiPremiumSatinAlmalar,
} from "@/lib/api-client";
import type { PremiumOdemeBildirimi, PremiumSatinAlma, PremiumSatinAlmaSayfasi } from "@/lib/types";
import TeleskorOnayModal from "../TeleskorOnayModal";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { Kutu, okumaHatasi, sayi, tarih } from "./ortak";

/**
 * MAĞAZA ÖDEMESİ (api-1 V113, `/admin/premium/satin-almalar`).
 *
 * <p>Tepede satış kipi — Android ve iPhone için AYRI (V140; KAPALI / TEST / ACIK) —, deneme hesapları ve
 * ürün kimlikleri — Ayarlar sekmesindeki satırların aynısı. Altında sunucunun
 * yapılandırma durumu (Apple / Google hazır mı, eksik ortam değişkenleri),
 * sayaçlar (yalnız üretim ortamı), abonelik listesi ve mağaza bildirimleri
 * defteri. "Mağazaya yeniden sor" aboneliğin son hâlini Apple / Google'a sorar
 * ve üyeliği yeniden hesaplar; "Apple test bildirimi" Apple'dan bu sunucunun
 * bildirim adresine TEST ister (gelen bildirim defterde TEST satırı olur).
 * İkisi de gerekçe ister ve denetime `PREMIUM_ODEME_YONETILDI` olarak geçer.
 * İşlem kimliği, satın alma belirteci ve hesap anahtarı panele hiç gelmez.
 *
 * <p>V114: ödeme ayarlarının altında "Kancalar ve ücretsiz hak" kartı (ücretsiz
 * ekranlardaki kilitli Premium yüzeyleri ve haftalık ücretsiz hak — iç ad tadım; ikisi de
 * yalnız satın alma o kullanıcıya açıkken görünür).
 *
 * <p>V123: "Ücretsiz deneme bitiyor" bildirimi — kartında iki ayarı (aç/kapa, kaç saat önce), satırda bildirimin
 * gittiği an ("Hatırlatma gitti: …", Türkiye saati) ve hatırlatması gitmemiş DENEME satırında "Hatırlatmayı şimdi
 * gönder" (gerekçe zorunlu; pencereye ve saate bakılmaz, abonelik başına yine bir kez; 200'de giden başlık ve metin,
 * 409/404'te sunucunun Türkçe sebebi pencerede). Düğme yalnız sunucu V123'ü tanıyorsa (kataloğunda ayar var ya da bir
 * satırda hatırlatma anı var): eski api-1'de uç yok, hiçbir şey çizilmez.
 */
const ODEME_AYARLARI = [
  "premium_satin_alma_android",
  "premium_satin_alma_ios",
  "premium_satin_alma", // V140 öncesi api-1: iki telefonun ortak kipi (yeni sunucuda yok, çizilmez)
  "premium_satin_alma_test",
  "premium_urun_aylik",
  "premium_urun_yillik",
];

/**
 * V114 (tadımlık Premium): ücretsiz ekranlardaki kilitli Premium kancaları ve
 * haftalık ücretsiz hak. Kipe bağlı oldukları için ödeme ayarlarının hemen
 * altında: yalnız satın alma o kullanıcıya açıkken (ACIK ya da TEST'te deneme
 * hesabı) görünür, KAPALI kipte hiçbir şey çizilmez. Ayarlar sekmesindeki
 * satırların aynısı (aynı gerekçe ve denetim akışı).
 */
const KANCA_AYARLARI = ["premium_kanca_acik", "premium_tadim_acik", "premium_tadim_haftalik"];

/**
 * V123: "Ücretsiz deneme bitiyor" bildirimi (aç/kapa, kaç saat önce). Ayarlar sekmesindeki satırların aynısı; kataloğda
 * ilk anahtar varsa sunucu elle gönderim ucunu da tanıyor demek.
 */
const DENEME_AYARLARI = ["premium_deneme_hatirlatma", "premium_deneme_hatirlatma_saat"];

/** Satış kipinin panelde okunan adı. */
const KIP_ADI: Record<string, string> = { KAPALI: "kapalı", TEST: "yalnız deneme hesapları", ACIK: "herkese açık" };

const BOYUT = 50;

type Rozet = { sinif: string; ad: string };

const DURUM: Record<string, Rozet> = {
  DENEME: { sinif: "badge badge-info", ad: "Deneme" },
  AKTIF: { sinif: "badge badge-published", ad: "Aktif" },
  EK_SURE: { sinif: "badge badge-scheduled", ad: "Ek süre" },
  ODEME_SORUNU: { sinif: "badge badge-flag", ad: "Ödeme sorunu" },
  DURAKLATILDI: { sinif: "badge badge-draft", ad: "Duraklatıldı" },
  BEKLIYOR: { sinif: "badge badge-scheduled", ad: "Onay bekliyor" },
  SURESI_DOLDU: { sinif: "badge badge-archived", ad: "Süresi doldu" },
  IADE: { sinif: "badge badge-flag", ad: "İade" },
};

const SONUC: Record<string, Rozet> = {
  ALINDI: { sinif: "badge badge-scheduled", ad: "Alındı" },
  ISLENDI: { sinif: "badge badge-published", ad: "İşlendi" },
  SAHIPSIZ: { sinif: "badge badge-info", ad: "Sahipsiz" },
  YOK_SAYILDI: { sinif: "badge badge-draft", ad: "Yok sayıldı" },
  HATA: { sinif: "badge badge-flag", ad: "Hata" },
};

const PLATFORM: Record<string, string> = { APP_STORE: "App Store", GOOGLE_PLAY: "Google Play" };

function rozet(tablo: Record<string, Rozet>, kod: string | null | undefined) {
  if (!kod) return <span className="muted">—</span>;
  const r = tablo[kod] ?? { sinif: "badge", ad: kod };
  return <span className={r.sinif}>{r.ad}</span>;
}

function urunAdi(urun: string): string {
  if (urun.endsWith("_yillik")) return "Yıllık";
  if (urun.endsWith("_aylik")) return "Aylık";
  return urun;
}

export default function SatinAlmalarSekmesi() {
  const [durum, setDurum] = useState("");
  const [platform, setPlatform] = useState("");
  const [arama, setArama] = useState("");
  const [q, setQ] = useState("");
  const [sayfa, setSayfa] = useState(0);
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<{ anahtar: string; s: PremiumSatinAlmaSayfasi } | null>(null);
  const [bildirimler, setBildirimler] = useState<PremiumOdemeBildirimi[] | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [yenile, setYenile] = useState<PremiumSatinAlma | null>(null);
  const [test, setTest] = useState<"PRODUCTION" | "SANDBOX" | null>(null);
  // V123: ayar kataloğunda deneme bildirimi var mı (yoksa eski api-1: elle gönderim düğmesi çizilmez).
  const [denemeAyari, setDenemeAyari] = useState(false);
  const [hatirlat, setHatirlat] = useState<PremiumSatinAlma | null>(null);
  const [giden, setGiden] = useState<{ k: PremiumSatinAlma; baslik: string; metin: string } | null>(null);

  const anahtar = `${durum}|${platform}|${q}|${sayfa}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${durum}|${platform}|${q}|${sayfa}|${surum}`;
    apiPremiumSatinAlmalar({ durum, platform, q, sayfa, boyut: BOYUT }).then(
      (s) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, s });
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(okumaHatasi(e, "Satın almalar", "V113"));
      },
    );
    return () => {
      iptal = true;
    };
  }, [durum, platform, q, sayfa, surum]);

  useEffect(() => {
    let iptal = false;
    apiPremiumOdemeBildirimleri(100).then(
      (b) => {
        if (!iptal) setBildirimler(b);
      },
      () => {
        if (!iptal) setBildirimler([]);
      },
    );
    return () => {
      iptal = true;
    };
  }, [surum]);

  async function yenileOnayla(k: PremiumSatinAlma, gerekce: string) {
    const r = await apiPremiumSatinAlmaYenile(k.id, gerekce);
    setYenile(null);
    setBilgi(
      `#${k.id} (@${k.kullaniciAdi}) mağazaya soruldu: ${DURUM[r.durum]?.ad ?? r.durum}` +
        (r.erisimBitis ? `, erişim ${tarih(r.erisimBitis)}` : "") +
        (r.otomatikYenileme ? "" : ", yenileme kapalı") +
        ".",
    );
    setSurum((x) => x + 1);
  }

  async function hatirlatmaOnayla(k: PremiumSatinAlma, gerekce: string) {
    try {
      const r = await apiPremiumDenemeHatirlatmasi(k.id, gerekce);
      setHatirlat(null);
      setGiden({ k, baslik: r.baslik, metin: r.metin });
    } catch (e) {
      // 409 / 404: liste bayat olabilir (zaten gitmiş, deneme bitmiş, abonelik yok) — arkada tazelenir, sebep
      // pencerede kalır (TeleskorOnayModal hatayı kendi içinde gösterir).
      if (e instanceof ApiError && (e.status === 409 || e.status === 404)) setSurum((x) => x + 1);
      throw e;
    }
    setSurum((x) => x + 1);
  }

  async function testOnayla(ortam: "PRODUCTION" | "SANDBOX", gerekce: string) {
    await apiPremiumAppleTest(ortam === "SANDBOX", gerekce);
    setTest(null);
    setBilgi(
      "Apple'dan test bildirimi istendi. Birkaç saniye içinde aşağıdaki Bildirimler listesinde TEST satırı görünmeli; " +
        "görünmezse Cloudflare'in bu adrese gelen isteği engelleyip engellemediğine bakın (rehber 4.5).",
    );
    // Bildirimin gelmesi için kısa bir süre sonra defter yeniden okunur.
    window.setTimeout(() => setSurum((x) => x + 1), 4000);
  }

  const s = veri?.s ?? null;
  const y = s?.yapilandirma;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const toplamSayfa = s ? Math.max(1, Math.ceil(s.toplam / BOYUT)) : 1;
  // V123 ucunu sunucu tanıyor mu: kataloğunda ayar ya da listede hatırlatma anı.
  const hatirlatmaUcu = denemeAyari || !!s?.satirlar.some((k) => k.denemeHatirlatmasi);
  const isleBasla = () => {
    setBilgi(null);
    setGiden(null);
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <TeleskorAyarlarClient anahtarlar={ODEME_AYARLARI} baslik="Mağaza ödemesi" />
      <TeleskorAyarlarClient anahtarlar={KANCA_AYARLARI} baslik="Kancalar ve ücretsiz hak" />
      <TeleskorAyarlarClient
        anahtarlar={DENEME_AYARLARI}
        baslik="Ücretsiz deneme bitiyor bildirimi"
        onDegisim={(l) => setDenemeAyari(l.some((a) => a.anahtar === DENEME_AYARLARI[0]))}
      />

      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}
      {giden && (
        <div className="alert alert-success" data-deneme-giden={giden.k.id} style={{ display: "grid", gap: 4 }}>
          <div>{`#${giden.k.id} (@${giden.k.kullaniciAdi}) için "Ücretsiz deneme bitiyor" bildirimi gönderildi:`}</div>
          <b style={{ overflowWrap: "anywhere" }}>{giden.baslik}</b>
          <div style={{ overflowWrap: "anywhere" }}>{giden.metin}</div>
        </div>
      )}

      {y && (
        <div className="card card-pad" data-yapilandirma>
          <div className="spread" style={{ marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
            <div className="card-title" style={{ margin: 0 }}>
              Sunucu yapılandırması
            </div>
            <span className="muted">
              {y.kipAndroid && y.kipIos ? (
                <>
                  Android: <b>{KIP_ADI[y.kipAndroid] ?? y.kipAndroid}</b> · iPhone: <b>{KIP_ADI[y.kipIos] ?? y.kipIos}</b>
                </>
              ) : (
                <>
                  Kip: <b>{KIP_ADI[y.kip] ?? y.kip}</b>
                </>
              )}
              {[y.kip, y.kipAndroid, y.kipIos].includes("TEST") && y.testHesaplari.length > 0 && ` · deneme hesapları: ${y.testHesaplari.map((h) => "@" + h).join(", ")}`}
            </span>
          </div>
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            {(
              [
                ["Apple (App Store Server API)", y.apple],
                ["Google Play Developer API", y.google],
              ] as const
            ).map(([ad, d]) => (
              <div key={ad} style={{ display: "grid", gap: 4, alignContent: "start" }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span className={d.hazir ? "badge badge-published" : "badge badge-flag"}>
                    {d.hazir ? "Hazır" : "Kapalı"}
                  </span>
                  <b>{ad}</b>
                </div>
                {!d.hazir && d.eksik.length > 0 && (
                  <div className="cell-sub">
                    Eksik: <code>{d.eksik.join(", ")}</code> (api-1 <code>.env</code>; rehber 4. bölüm)
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="spread" style={{ marginTop: 10, flexWrap: "wrap", gap: 8 }}>
            <div className="muted" style={{ fontSize: 12.5, flex: "1 1 320px", minWidth: 0 }}>
              Ürünler: {y.urunler.map((u) => <code key={u} style={{ marginRight: 6 }}>{u}</code>)}
            </div>
            <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
              <button
                className="btn btn-ghost btn-sm"
                disabled={!y.apple.hazir}
                onClick={() => {
                  isleBasla();
                  setTest("SANDBOX");
                }}
              >
                Apple test bildirimi (sandbox)
              </button>
              <button
                className="btn btn-ghost btn-sm"
                disabled={!y.apple.hazir}
                onClick={() => {
                  isleBasla();
                  setTest("PRODUCTION");
                }}
              >
                Apple test bildirimi (üretim)
              </button>
            </span>
          </div>
        </div>
      )}

      {s && (
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
          <Kutu baslik="Erişimli abone" deger={sayi(s.sayaclar.erisimli)} ipucu="Deneme + aktif + ek süre (üretim)" />
          <Kutu baslik="Denemede" deger={sayi(s.sayaclar.deneme)} />
          <Kutu baslik="Ücretli" deger={sayi(s.sayaclar.ucretli)} />
          <Kutu baslik="App Store" deger={sayi(s.sayaclar.apple)} />
          <Kutu baslik="Google Play" deger={sayi(s.sayaclar.google)} />
          <Kutu baslik="Yenilemesi kapalı" deger={sayi(s.sayaclar.yenilemesiKapali)} ipucu="Dönem sonunda bitecek" />
          <Kutu baslik="İade" deger={sayi(s.sayaclar.iade)} />
          <Kutu baslik="Deneme ortamı" deger={sayi(s.sayaclar.deneme_ortami)} ipucu="Sandbox / test satın almaları" />
        </div>
      )}

      <div className="card card-pad" style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
        <div className="spread" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
          <div className="card-title" style={{ margin: 0 }}>
            Abonelikler
          </div>
          {s && <span className="muted">{sayi(s.toplam)} abonelik · en son değişen önce</span>}
        </div>
        <form
          style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            setSayfa(0);
            setQ(arama.trim());
          }}
        >
          <select
            className="input"
            aria-label="Durum"
            value={durum}
            onChange={(e) => {
              setSayfa(0);
              setDurum(e.target.value);
            }}
            style={{ maxWidth: 200 }}
          >
            <option value="">Bütün durumlar</option>
            {Object.entries(DURUM).map(([k, r]) => (
              <option key={k} value={k}>
                {r.ad}
              </option>
            ))}
          </select>
          <select
            className="input"
            aria-label="Platform"
            value={platform}
            onChange={(e) => {
              setSayfa(0);
              setPlatform(e.target.value);
            }}
            style={{ maxWidth: 180 }}
          >
            <option value="">İki mağaza</option>
            <option value="APP_STORE">App Store</option>
            <option value="GOOGLE_PLAY">Google Play</option>
          </select>
          <input
            className="input"
            placeholder="Kullanıcı adı"
            aria-label="Kullanıcı adı"
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            style={{ flex: "1 1 160px", minWidth: 0 }}
          />
          <button className="btn btn-ghost btn-sm" type="submit">
            Ara
          </button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => setSurum((x) => x + 1)}>
            Yenile
          </button>
        </form>
        {!s ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : s.satirlar.length === 0 ? (
          <div className="muted">Bu süzgeçte abonelik yok.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Kullanıcı</th>
                  <th>Plan</th>
                  <th>Durum</th>
                  <th>Erişim sonu</th>
                  <th>Son kontrol</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {s.satirlar.map((k) => (
                  <tr key={k.id} data-satin-alma={k.id}>
                    <td>
                      <div className="cell-title">@{k.kullaniciAdi}</div>
                      <div className="cell-sub">
                        #{k.id} · başladı {tarih(k.olusturuldu)}
                      </div>
                    </td>
                    <td>
                      <div>
                        {urunAdi(k.urun)} · {PLATFORM[k.platform] ?? k.platform}
                      </div>
                      <div className="cell-sub">
                        {k.ortam === "SANDBOX" ? <span className="badge">Deneme ortamı</span> : null}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                        {rozet(DURUM, k.durum)}
                        {!k.otomatikYenileme && <span className="badge badge-draft">Yenileme kapalı</span>}
                      </div>
                      {k.denemeHatirlatmasi && (
                        <div
                          className="cell-sub"
                          data-deneme-hatirlatmasi
                          title="Ücretsiz deneme bitiyor bildiriminin gittiği an (Türkiye saati)"
                          style={{ whiteSpace: "nowrap" }}
                        >
                          Hatırlatma gitti: {tarih(k.denemeHatirlatmasi)}
                        </div>
                      )}
                    </td>
                    <td>{k.erisimBitis ? tarih(k.erisimBitis) : <span className="muted">—</span>}</td>
                    <td className="muted">{tarih(k.sonKontrol)}</td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <div style={{ display: "inline-flex", flexDirection: "column", gap: 6, alignItems: "stretch" }}>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            isleBasla();
                            setYenile(k);
                          }}
                        >
                          Mağazaya yeniden sor
                        </button>
                        {hatirlatmaUcu && k.durum === "DENEME" && !k.denemeHatirlatmasi && (
                          <button
                            className="btn btn-ghost btn-sm"
                            data-deneme-gonder={k.id}
                            title="Ücretsiz deneme bitiyor bildirimini şimdi gönder"
                            onClick={() => {
                              isleBasla();
                              setHatirlat(k);
                            }}
                          >
                            Hatırlatmayı şimdi gönder
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {s && s.toplam > BOYUT && (
          <div className="spread" style={{ marginTop: 12 }}>
            <button className="btn btn-ghost btn-sm" disabled={sayfa === 0} onClick={() => setSayfa(sayfa - 1)}>
              Önceki
            </button>
            <span className="muted">
              Sayfa {sayfa + 1} / {toplamSayfa}
            </span>
            <button
              className="btn btn-ghost btn-sm"
              disabled={sayfa + 1 >= toplamSayfa}
              onClick={() => setSayfa(sayfa + 1)}
            >
              Sonraki
            </button>
          </div>
        )}
      </div>

      <div className="card card-pad" data-bildirimler>
        <div className="spread" style={{ marginBottom: 12 }}>
          <div className="card-title" style={{ margin: 0 }}>
            Mağaza bildirimleri
          </div>
          <span className="muted">son 100</span>
        </div>
        <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>
          {
            "Apple ve Google'ın sunucuya gönderdiği bildirimler. \"Sahipsiz\": aboneliğin hesabı henüz bilinmiyor " +
              "(kullanıcı uygulamada doğrulayınca bağlanır). \"Hata\": şimdi işlenemedi, mağaza yeniden gönderir."
          }
        </div>
        {!bildirimler ? (
          <div className="muted">Yükleniyor…</div>
        ) : bildirimler.length === 0 ? (
          <div className="muted">Henüz bildirim gelmedi.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Zaman</th>
                  <th>Mağaza</th>
                  <th>Tür</th>
                  <th>Sonuç</th>
                  <th>Kullanıcı</th>
                </tr>
              </thead>
              <tbody>
                {bildirimler.map((b) => (
                  <tr key={b.id} data-bildirim={b.id}>
                    <td className="muted">{tarih(b.zaman)}</td>
                    <td>
                      {PLATFORM[b.platform] ?? b.platform}
                      {b.ortam === "SANDBOX" && <div className="cell-sub">deneme ortamı</div>}
                    </td>
                    <td>
                      <code>{b.tur}</code>
                      {b.altTur && <div className="cell-sub">{b.altTur}</div>}
                    </td>
                    <td>
                      {rozet(SONUC, b.sonuc)}
                      {b.deneme > 1 && <span className="muted"> · {b.deneme}. deneme</span>}
                      {b.hata && <div className="cell-sub">{b.hata}</div>}
                    </td>
                    <td>{b.kullaniciAdi ? `@${b.kullaniciAdi}` : <span className="muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {yenile && (
        <TeleskorOnayModal
          baslik="Mağazaya yeniden sor"
          uyari={`#${yenile.id} (@${yenile.kullaniciAdi}, ${urunAdi(yenile.urun)} · ${
            PLATFORM[yenile.platform] ?? yenile.platform
          }): aboneliğin son hâli mağazadan okunur ve üyelik yeniden hesaplanır. Denetim kaydına gerekçe yazılır.`}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu="Örn. Kullanıcı Premium'un açılmadığını yazdı"
          azamiUzunluk={300}
          enAzUzunluk={3}
          onayMetni="Sor"
          onKapat={() => setYenile(null)}
          onOnayla={(g) => yenileOnayla(yenile, g)}
        />
      )}
      {hatirlat && (
        <TeleskorOnayModal
          baslik="Hatırlatmayı şimdi gönder"
          uyari={`#${hatirlat.id} (@${hatirlat.kullaniciAdi}, ${urunAdi(hatirlat.urun)} · ${
            PLATFORM[hatirlat.platform] ?? hatirlat.platform
          }${hatirlat.erisimBitis ? `, deneme bitişi ${tarih(hatirlat.erisimBitis)}` : ""}): "Ücretsiz deneme bitiyor" ` +
            "bildirimi şimdi gönderilir; saate ve gönderim penceresine bakılmaz. Abonelik başına bir kez gider: " +
            "abonelik önce mağazaya yeniden sorulur, kullanıcının uygulaması (1.0.83 ve sonrası), bildirim tercihi ve " +
            "cihazı yine denetlenir. Denetim kaydına gerekçe yazılır."}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu="Örn. Test kipinde sandbox denemesi"
          azamiUzunluk={300}
          enAzUzunluk={3}
          onayMetni="Gönder"
          onKapat={() => setHatirlat(null)}
          onOnayla={(g) => hatirlatmaOnayla(hatirlat, g)}
        />
      )}
      {test && (
        <TeleskorOnayModal
          baslik={`Apple test bildirimi (${test === "SANDBOX" ? "sandbox" : "üretim"})`}
          uyari="Apple bu sunucunun bildirim adresine bir TEST bildirimi gönderir. Abonelikleri etkilemez; denetim kaydına gerekçe yazılır."
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu="Örn. Kurulum denemesi"
          azamiUzunluk={300}
          enAzUzunluk={3}
          onayMetni="Gönder"
          onKapat={() => setTest(null)}
          onOnayla={(g) => testOnayla(test, g)}
        />
      )}
    </div>
  );
}
