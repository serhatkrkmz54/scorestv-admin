"use client";

import { useEffect, useRef, useState } from "react";
import { apiPremiumKuponYorumlari, apiPremiumKuponYorumuSil } from "@/lib/api-client";
import type { PremiumKuponAyagi, PremiumKuponHesabi, PremiumKuponYorumSayfasi, PremiumKuponYorumu } from "@/lib/types";
import TeleskorOnayModal from "../TeleskorOnayModal";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { Kutu, MetinKutusu, dolar, okumaHatasi, sayi, tarih } from "./ortak";
import KuponGorselleriBolumu from "./KuponGorselleriBolumu";

/**
 * "KUPONUMU YORUMLA" DEFTERİ (api-1 V102, `GET/DELETE /admin/premium/kupon-yorumlari`).
 *
 * <p>En yeni önce, sayfa sayfa. Satırda yorumun durumu, kim istedi, kaç ayak,
 * kuponun tutma olasılığı ve durumu, maliyet; "Ayrıntı" ayakları (olasılık,
 * piyasa, değer etiketi, oran, sonuç), toplamı, en zayıf ayağı, aynı maç bağını
 * ve yapay zekânın yorumunu açar. Sayılar yorumun İSTENDİĞİ ANDA kodla
 * hesaplanıp saklanan hesap (sonradan değişen skor burada güncellenmez).
 * "Sil" yorumu kuponuyla siler (gerekçe ister, denetime
 * `PREMIUM_KUPON_YORUMU_SILINDI` olarak geçer; kupon ve yorum metni kayda girmez).
 * V114: Premium üyesi olmayan hesabın haftalık ücretsiz hakkıyla (iç ad: tadım)
 * yorumlattığı satırda "Ücretsiz hak" rozeti (günlük hak yerine haftalık
 * ücretsiz haktan).
 *
 * <p>Tepede kupon yorumu ve canlı olasılık ayarları — Ayarlar sekmesindeki
 * satırların aynısı (aynı gerekçe ve denetim akışı, kaydedildiği an geçerli).
 *
 * <p>V124: altta "Kupon fotoğrafı okumaları" (`KuponGorselleriBolumu`: kendi
 * ayarları, okumaların defteri; görsel yok). Fotoğraftan okunup yorumlatılan
 * satırın "Yorum #N" düğmesi bu listedeki yorumu açar: yorum bu sayfada değilse
 * listeden (en yeni önce) sayfa sayfa aranır.
 */
const KUPON_AYARLARI = [
  "premium_kupon_acik",
  "premium_kupon_gunluk",
  "premium_kupon_gunluk_tavan",
  "premium_canli_olasilik_acik",
];

const BOYUT = 50;
/** Kapalı satırda gösterilen ayak sayısı; kalanı "ve N ayak daha". */
const KISA_AYAK = 3;

type Rozet = { sinif: string; ad: string };

const YORUM_DURUMU: Record<string, Rozet> = {
  BEKLIYOR: { sinif: "badge badge-scheduled", ad: "Bekliyor" },
  ISLENIYOR: { sinif: "badge badge-scheduled", ad: "İşleniyor" },
  CEVAPLANDI: { sinif: "badge badge-published", ad: "Cevaplandı" },
  HATA: { sinif: "badge badge-flag", ad: "Hata" },
};

const KUPON_DURUMU: Record<string, Rozet> = {
  SURUYOR: { sinif: "badge badge-info", ad: "Kupon sürüyor" },
  TUTTU: { sinif: "badge badge-published", ad: "Kupon tuttu" },
  YATTI: { sinif: "badge badge-flag", ad: "Kupon yattı" },
};

const AYAK_DURUMU: Record<string, Rozet> = {
  BASLAMADI: { sinif: "badge badge-notr", ad: "Başlamadı" },
  CANLI: { sinif: "badge badge-info", ad: "Canlı" },
  BITTI: { sinif: "badge badge-draft", ad: "Bitti" },
  OYNANMIYOR: { sinif: "badge badge-archived", ad: "Oynanmıyor" },
};

const SONUC: Record<string, Rozet> = {
  TUTTU: { sinif: "badge badge-published", ad: "Tuttu" },
  TUTMADI: { sinif: "badge badge-flag", ad: "Tutmadı" },
};

const DEGER: Record<string, Rozet> = {
  DEGERLI: { sinif: "badge badge-published", ad: "Değerli" },
  SINIRDA: { sinif: "badge badge-scheduled", ad: "Sınırda" },
  KARSILAMIYOR: { sinif: "badge badge-flag", ad: "Karşılamıyor" },
};

function rozet(tablo: Record<string, Rozet>, kod: string | null | undefined) {
  if (!kod) return <span className="muted">—</span>;
  const r = tablo[kod] ?? { sinif: "badge", ad: kod };
  return <span className={r.sinif}>{r.ad}</span>;
}

function sayiMi(n: number | null | undefined): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

/** Yüzde değeri (sunucu zaten yüzde veriyor), bir ondalık: "%43", "%0,5". */
function yuzdeYaz(n: number | null | undefined): string {
  if (!sayiMi(n)) return "—";
  return "%" + n.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
}

/** İşaretli yüzde (beklenen getiri): "+%12,3", "−%5". */
function getiriYaz(n: number | null | undefined): string {
  if (!sayiMi(n)) return "—";
  const isaret = n > 0 ? "+" : n < 0 ? "−" : "";
  return `${isaret}%${Math.abs(n).toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`;
}

/** İşaretli puan farkı (olasılık − piyasa): "+3,2 puan". */
function farkYaz(n: number | null | undefined): string {
  if (!sayiMi(n)) return "";
  const isaret = n > 0 ? "+" : n < 0 ? "−" : "";
  return `${isaret}${Math.abs(n).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} puan`;
}

function oranYaz(n: number | null | undefined): string {
  if (!sayiMi(n)) return "—";
  return n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Listedeki yorum satırına kayar ve kısa bir süre işaretler (satır çizildikten sonra). */
function yorumaKay(id: number) {
  requestAnimationFrame(() => {
    const el = document.getElementById(`kupon-yorum-${id}`);
    if (!el) return;
    el.scrollIntoView({ block: "start", behavior: "smooth" });
    el.classList.add("ayar-vurgu");
    setTimeout(() => el.classList.remove("ayar-vurgu"), 2500);
  });
}

function macAdi(a: Pick<PremiumKuponAyagi, "mac" | "macId">): string {
  return a.mac || `Maç #${a.macId}`;
}

/** Kapalı satırdaki tek satırlık ayak özeti. */
function ayakOzeti(h: PremiumKuponHesabi | null | undefined): string {
  const l = h?.ayaklar ?? [];
  if (l.length === 0) return "";
  const ilk = l.slice(0, KISA_AYAK).map((a) => `${a.sira}. ${macAdi(a)}: ${a.ad}`);
  return ilk.join(" · ") + (l.length > KISA_AYAK ? ` · ve ${l.length - KISA_AYAK} ayak daha` : "");
}

export default function KuponYorumlariSekmesi() {
  const [sayfa, setSayfa] = useState(0);
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<{ anahtar: string; s: PremiumKuponYorumSayfasi } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [acik, setAcik] = useState<Set<number>>(() => new Set());
  const [sil, setSil] = useState<PremiumKuponYorumu | null>(null);
  // Fotoğraf okumasından "Yorum #N": bu sayfada yoksa aranan yorum (sayfa yüklenince bakılır).
  const aranan = useRef<number | null>(null);

  const anahtar = `${sayfa}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${sayfa}|${surum}`;
    apiPremiumKuponYorumlari(sayfa, BOYUT).then(
      (s) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, s });
        setHata(null);
        const hedef = aranan.current;
        if (hedef == null) return;
        if (s.satirlar.some((k) => k.id === hedef)) {
          aranan.current = null;
          setAcik((a) => new Set(a).add(hedef));
          yorumaKay(hedef);
          return;
        }
        // Liste en yeni önce (kimlik azalan): hedef bu sayfanın en küçüğünden de küçükse sonraki sayfada olabilir.
        const enKucuk = s.satirlar.length ? Math.min(...s.satirlar.map((k) => k.id)) : null;
        if (enKucuk != null && hedef < enKucuk && (sayfa + 1) * BOYUT < s.toplam) {
          setSayfa(sayfa + 1);
          return;
        }
        aranan.current = null;
        setBilgi(`Kupon yorumu #${hedef} listede yok (silinmiş olabilir).`);
      },
      (e) => {
        if (!iptal) setHata(okumaHatasi(e, "Kupon yorumları", "V102"));
      },
    );
    return () => {
      iptal = true;
    };
  }, [sayfa, surum]);

  function ac(id: number) {
    setAcik((a) => {
      const y = new Set(a);
      if (y.has(id)) y.delete(id);
      else y.add(id);
      return y;
    });
  }

  /** Fotoğraf okumasının "Yorum #N" düğmesi: yorum bu sayfadaysa açılır, değilse listede aranır. */
  function yorumaGit(id: number) {
    setBilgi(null);
    const satirlar = veri?.s.satirlar ?? [];
    if (satirlar.some((k) => k.id === id)) {
      setAcik((a) => new Set(a).add(id));
      yorumaKay(id);
      return;
    }
    aranan.current = id;
    // Baştan aranır (kimlik azalan); sayfa zaten 0 ise yeniden yüklenir.
    setSayfa(0);
    setSurum((x) => x + 1);
  }

  async function yorumuSil(k: PremiumKuponYorumu, gerekce: string) {
    await apiPremiumKuponYorumuSil(k.id, gerekce);
    setSil(null);
    setBilgi(`Kupon yorumu #${k.id} silindi.`);
    // Sayfadaki son satır silindiyse bir önceki sayfaya dön (boş sayfa kalmasın).
    if (sayfa > 0 && (veri?.s.satirlar.length ?? 0) <= 1) setSayfa(sayfa - 1);
    setSurum((x) => x + 1);
  }

  const s = veri?.s ?? null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const toplamSayfa = s ? Math.max(1, Math.ceil(s.toplam / BOYUT)) : 1;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <TeleskorAyarlarClient anahtarlar={KUPON_AYARLARI} baslik="Kupon yorumu ve canlı olasılık" />
      <div className="card card-pad" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <div className="muted" style={{ fontSize: 12.5, flex: "1 1 320px", minWidth: 0 }}>
          {"Kuponun sayıları (olasılık, piyasa, oran, beklenen getiri) yorum istendiği anda kodla hesaplanır ve öyle " +
            "saklanır; yapay zekânın yorumu kuyruktan gelir. Hata alan yorumun hakkı kullanıcıya geri verilir " +
            '("Ücretsiz hak" rozetli satırda haftalık ücretsiz hak).'}
        </div>
        <span style={{ marginLeft: "auto", display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
          <a className="btn btn-ghost btn-sm" href="#kupon-fotograflari">
            Fotoğraf okumaları
          </a>
          <button className="btn btn-ghost btn-sm" onClick={() => setSurum((x) => x + 1)}>
            Yenile
          </button>
        </span>
      </div>
      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}

      <div className="card card-pad" style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
        <div className="spread" style={{ marginBottom: 12 }}>
          <div className="card-title" style={{ margin: 0 }}>
            Kupon yorumları
          </div>
          {s && <span className="muted">{sayi(s.toplam)} yorum · en yeni önce</span>}
        </div>
        {!s ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : s.satirlar.length === 0 ? (
          <div className="muted">Henüz kupon yorumu yok.</div>
        ) : (
          <div>
            {s.satirlar.map((k) => {
              const t = k.hesap?.toplam;
              const acikMi = acik.has(k.id);
              const ozet = ayakOzeti(k.hesap);
              return (
                <div
                  key={k.id}
                  id={`kupon-yorum-${k.id}`}
                  className="premium-soru"
                  data-kupon={k.id}
                  style={{ scrollMarginTop: 96 }}
                >
                  <div className="premium-soru-ust">
                    {rozet(YORUM_DURUMU, k.durum)}
                    <span className="muted">{tarih(k.zaman)}</span>
                    <span>
                      {k.kullaniciAdi ? `@${k.kullaniciAdi}` : "silinmiş hesap"}{" "}
                      <span className="muted">#{k.userId}</span>
                    </span>
                    <span className="badge">{sayi(t?.ayak ?? k.hesap?.ayaklar.length ?? 0)} ayak</span>
                    {t && (
                      <span title="Kodun hesapladığı tutma olasılığı (istek anı)">
                        <span className="muted">Olasılık </span>
                        <b>{yuzdeYaz(t.olasilik)}</b>
                      </span>
                    )}
                    {t && rozet(KUPON_DURUMU, t.durum)}
                    {k.akistan && (
                      <span
                        className="badge"
                        data-akistan={k.id}
                        title="Akışta başkasının paylaştığı kupon; sahibine bildirim gitmez"
                      >
                        Akıştan{k.gonderiSahibi ? ` · @${k.gonderiSahibi}` : ""}
                      </span>
                    )}
                    {k.tadim && (
                      <span
                        className="badge badge-notr"
                        data-tadim={k.id}
                        title="Premium üyesi olmayan hesap haftalık ücretsiz hakkıyla yorumlattı: günlük kupon hakkından düşmez, günlük toplam tavana sayılır; yorum hata alırsa ücretsiz hak geri verilir"
                      >
                        Ücretsiz hak
                      </span>
                    )}
                    {k.gonderiId != null && <span className="muted">gönderi #{k.gonderiId}</span>}
                    <span className="muted">{k.maliyet != null ? dolar(k.maliyet, 4) : ""}</span>
                    <span style={{ marginLeft: "auto", display: "inline-flex", gap: 6 }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        aria-expanded={acikMi}
                        onClick={() => ac(k.id)}
                      >
                        {acikMi ? "Kapat" : "Ayrıntı"}
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          setBilgi(null);
                          setSil(k);
                        }}
                      >
                        Sil
                      </button>
                    </span>
                  </div>
                  {!acikMi && ozet && <div className="premium-soru-metin muted">{ozet}</div>}
                  {!acikMi && k.durum === "HATA" && k.hata && (
                    <div className="cell-sub" style={{ color: "var(--danger)" }}>
                      Hata: {k.hata}
                    </div>
                  )}
                  {acikMi && <KuponAyrintisi k={k} />}
                </div>
              );
            })}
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

      <KuponGorselleriBolumu yorumaGit={yorumaGit} />

      {sil && (
        <TeleskorOnayModal
          baslik="Kupon yorumunu sil"
          uyari={`#${sil.id} (@${sil.kullaniciAdi ?? sil.userId}, ${sayi(
            sil.hesap?.toplam?.ayak ?? sil.hesap?.ayaklar.length ?? 0,
          )} ayak): kupon ve yapay zekânın yorumu kalıcı olarak silinir. Denetim kaydına işlem ve gerekçe yazılır; kupon ve yorum metni yazılmaz.`}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu="Örn. Kullanıcı istedi"
          azamiUzunluk={300}
          enAzUzunluk={3}
          tehlikeli
          onayMetni="Sil"
          onKapat={() => setSil(null)}
          onOnayla={(g) => yorumuSil(sil, g)}
        />
      )}
    </div>
  );
}

/** Açılan satır: ayaklar, toplam, en zayıf ayak, aynı maç bağı, yorum. */
function KuponAyrintisi({ k }: { k: PremiumKuponYorumu }) {
  const h = k.hesap;
  const ayaklar = h?.ayaklar ?? [];
  const t = h?.toplam;
  const zayif = h?.enZayif ? ayaklar.find((a) => a.sira === h.enZayif?.sira) : undefined;
  return (
    <div className="premium-kupon-ayrinti">
      {ayaklar.length === 0 ? (
        <div className="muted">Bu yorumun kupon hesabı yok.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table premium-kupon-ayaklar">
            <thead>
              <tr>
                <th>#</th>
                <th>Maç</th>
                <th>Tahmin</th>
                <th>Durum</th>
                <th className="sayi">Olasılık</th>
                <th className="sayi">Piyasa</th>
                <th>Değer</th>
                <th className="sayi">Oran</th>
                <th>Sonuç</th>
              </tr>
            </thead>
            <tbody>
              {ayaklar.map((a) => (
                <AyakSatiri key={a.sira} a={a} enZayif={h?.enZayif?.sira === a.sira} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {t && (
        <>
          <div className="stat-grid">
            <Kutu
              baslik="Tutma olasılığı"
              deger={yuzdeYaz(t.olasilik)}
              ipucu={`kodun hesabı · ${sayi(t.ayak)} ayak`}
            />
            <Kutu
              baslik="Piyasa"
              deger={yuzdeYaz(t.piyasa)}
              ipucu={
                sayiMi(t.piyasa)
                  ? "ayakların marjsız piyasa olasılığı"
                  : "bir ayağın piyasası yok ya da aynı maçta iki piyasalı ayak var"
              }
            />
            <Kutu
              baslik="Toplam oran"
              deger={oranYaz(t.oran)}
              ipucu={sayiMi(t.oran) ? "ayakların oranlarının çarpımı" : "en az bir ayağın oranı yok"}
            />
            <Kutu
              baslik="Beklenen getiri"
              deger={getiriYaz(t.beklenenGetiri)}
              ipucu="1 birim için: olasılık × oran − 1"
            />
          </div>
          <div className="premium-dogrulama-ozeti">
            {rozet(KUPON_DURUMU, t.durum)}
            <span className="muted">
              {sayi(t.tutan)} tuttu · {sayi(t.tutmayan)} tutmadı
              {sayiMi(t.oynanmayan) && t.oynanmayan > 0 ? ` · ${sayi(t.oynanmayan)} oynanmıyor` : ""}
            </span>
          </div>
        </>
      )}

      {h?.enZayif && (
        <div className="premium-soru-metin">
          <span className="muted">En zayıf ayak: </span>
          <b>
            {h.enZayif.sira}. ayak · {yuzdeYaz(h.enZayif.olasilik)}
          </b>
          {zayif ? ` — ${macAdi(zayif)}: ${zayif.ad}` : ""}
        </div>
      )}

      {h?.ayniMac && h.ayniMac.length > 0 && (
        <div className="premium-soru-metin">
          <div className="muted">Aynı maçta birden fazla ayak (birbirinden bağımsız değil, birlikte hesaplandı):</div>
          <ul className="premium-kupon-bag">
            {h.ayniMac.map((b) => (
              <li key={b.macId}>
                <b>{b.mac || `Maç #${b.macId}`}</b>: birlikte {yuzdeYaz(b.birlikte)}
                <span className="muted"> · ayrı ayrı çarpılsaydı {yuzdeYaz(b.ayriAyriCarpim)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div style={{ display: "grid", gap: 6 }}>
        <div className="muted" style={{ fontSize: 12.5 }}>
          Yapay zekânın yorumu
          {k.cevaplandi ? ` · ${tarih(k.cevaplandi)}` : ""} · istendi {tarih(k.zaman)}
          {k.gonderiId != null ? ` · gönderi #${k.gonderiId}` : ""}
          {k.akistan
            ? ` · akıştaki kupon${k.gonderiSahibi ? ` (sahibi @${k.gonderiSahibi})` : " (gönderi silinmiş)"}`
            : ""}
        </div>
        {k.yorum ? (
          <MetinKutusu metin={k.yorum} />
        ) : k.durum === "HATA" ? (
          <div className="alert alert-error" style={{ margin: 0 }}>
            Yorum yazılamadı{k.hata ? `: ${k.hata}` : "."} Kullanıcının hakkı geri verildi.
          </div>
        ) : (
          <div className="muted" style={{ fontSize: 12.5 }}>
            Yorum kuyrukta.
          </div>
        )}
        {k.yorum && k.durum === "HATA" && k.hata && (
          <div className="cell-sub" style={{ color: "var(--danger)" }}>
            Hata: {k.hata}
          </div>
        )}
      </div>
    </div>
  );
}

function AyakSatiri({ a, enZayif }: { a: PremiumKuponAyagi; enZayif: boolean }) {
  const anlik = [a.skor, sayiMi(a.dakika) ? `${a.dakika}'` : null].filter(Boolean).join(" · ");
  return (
    <tr className={enZayif ? "en-zayif" : undefined}>
      <td style={{ whiteSpace: "nowrap" }}>
        {a.sira}
        {enZayif && (
          <div className="cell-sub" style={{ color: "var(--warning)", fontWeight: 600 }}>
            en zayıf
          </div>
        )}
      </td>
      <td>
        {macAdi(a)}
        <div className="cell-sub">
          #{a.macId}
          {a.baslama ? ` · ${tarih(a.baslama)}` : ""}
        </div>
      </td>
      <td>
        {a.ad}
        <div className="cell-sub">
          {a.pazar} {a.secim}
        </div>
      </td>
      <td>
        {rozet(AYAK_DURUMU, a.durum)}
        {anlik && <div className="cell-sub">{anlik}</div>}
      </td>
      <td className="sayi">
        <b>{yuzdeYaz(a.olasilik)}</b>
      </td>
      <td className="sayi">{yuzdeYaz(a.piyasa)}</td>
      <td>
        {a.deger ? rozet(DEGER, a.deger) : <span className="muted">—</span>}
        {sayiMi(a.fark) && <div className="cell-sub">{farkYaz(a.fark)}</div>}
      </td>
      <td className="sayi">
        {oranYaz(a.oran)}
        {a.oranKaynagi && (
          <div className="cell-sub">{a.oranKaynagi === "KULLANICI" ? "kullanıcının" : a.oranKaynagi === "PIYASA" ? "piyasa" : a.oranKaynagi}</div>
        )}
      </td>
      <td>{a.sonuc ? rozet(SONUC, a.sonuc) : <span className="muted">—</span>}</td>
    </tr>
  );
}
