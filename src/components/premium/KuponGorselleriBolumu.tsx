"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, apiPremiumKuponGorselleri } from "@/lib/api-client";
import type { PremiumKuponGorseli, PremiumKuponGorselSayfasi, UygulamaAyari } from "@/lib/types";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { dolar, hataMetni, sayi, tarih, yuzde } from "./ortak";

/**
 * KUPON FOTOĞRAFI OKUMALARI (api-1 V124, `GET /admin/premium/kupon-gorselleri`; sözleşme 16h).
 *
 * <p>Premium üye başka yerde yaptığı kuponun fotoğrafını yükler, yapay zekâ yalnız maç satırlarını okur, kod maçları
 * ve tahmin türlerini eşleştirir. GÖRSEL SAKLANMAZ ve burada da yoktur: okumanın doğruluğu sayılarla izlenir
 * (okunan / hazır ayak, ayak durumlarının sayısı). Satırda kim, ne zaman, durum, model, token, maliyet, süre,
 * kullanıcının gördüğü ve teknik hata, okumadan kupon yorumu yazıldıysa ona bağlantı (aynı sekmedeki listede açar).
 *
 * <p>Tepede dört ayar (aç / kapa, günlük hak, toplam tavan, model) — Ayarlar sekmesindeki satırların aynısı. Ayar
 * kapalıysa (ya da "Kuponumu yorumla" kapalı, hak 0) bölümün başında not. Eski api-1'de uç yok (404): bölüm yalnız
 * "bu sunucuda yok" der; ayarlar da yoksa hiç çizilmez.
 */
const GORSEL_AYARLARI = [
  "premium_kupon_gorsel_acik",
  "premium_kupon_gorsel_gunluk",
  "premium_kupon_gorsel_gunluk_tavan",
  "premium_kupon_gorsel_model",
];

const BOYUT = 50;

type Rozet = { sinif: string; ad: string };

/** Okumanın kendi durumu. ISLENIYOR yalnız panelde görünür (kullanıcıya BEKLIYOR). */
const OKUMA_DURUMU: Record<string, Rozet> = {
  BEKLIYOR: { sinif: "badge badge-scheduled", ad: "Bekliyor" },
  ISLENIYOR: { sinif: "badge badge-scheduled", ad: "Okunuyor" },
  HAZIR: { sinif: "badge badge-published", ad: "Hazır" },
  HATA: { sinif: "badge badge-flag", ad: "Hata" },
};

/** Ayak durumları, sunucunun sırasıyla (sözleşme 16e); listede olmayan kod sonda, koduyla. */
const AYAK_DURUMLARI: { kod: string; ad: string; sinif: string; aciklama: string }[] = [
  { kod: "HAZIR", ad: "Hazır", sinif: "badge badge-published", aciklama: "Maç ve tahmin türü eşleşti; yorumlanabilir." },
  {
    kod: "BELIRSIZ",
    ad: "Belirsiz",
    sinif: "badge badge-scheduled",
    aciklama: "Birden çok maç adayı çıktı; kullanıcı adaylardan seçer.",
  },
  {
    kod: "BULUNAMADI",
    ad: "Bulunamadı",
    sinif: "badge badge-scheduled",
    aciklama: "Maç fikstürümüzde bulunamadı; kullanıcı Kupon kur'da elle ekleyebilir.",
  },
  {
    kod: "BASKETBOL",
    ad: "Basketbol",
    sinif: "badge badge-draft",
    aciklama: "Basketbol ayağı; kupon yorumu yalnız futbol.",
  },
  {
    kod: "DESTEKLENMIYOR",
    ad: "Desteklenmiyor",
    sinif: "badge badge-draft",
    aciklama: "Tahmin türü (korner, kart, oyuncu, bileşik…) ya da seçim yorumlanamıyor.",
  },
  { kod: "ESKI", ad: "Eski maç", sinif: "badge badge-draft", aciklama: "Maç 2 günden eski; eşleştirilmez." },
  { kod: "UZAK", ad: "İleri tarih", sinif: "badge badge-draft", aciklama: "Maç 7 günden ileride; eşleştirilmez." },
  { kod: "TEKRAR", ad: "Tekrar", sinif: "badge badge-draft", aciklama: "Aynı maçta aynı tahmin türü kuponda zaten var." },
  { kod: "OKUNAMADI", ad: "Okunamadı", sinif: "badge badge-flag", aciklama: "Satır net okunamadı." },
];

function rozet(kod: string | null | undefined) {
  if (!kod) return <span className="muted">—</span>;
  const r = OKUMA_DURUMU[kod] ?? { sinif: "badge", ad: kod };
  return <span className={r.sinif}>{r.ad}</span>;
}

/** Durum sayıları, sabit sırayla: [kod, ad, sınıf, açıklama, adet]. Bilinmeyen kod sonda, koduyla. */
function durumSirasi(d: Record<string, number> | null | undefined) {
  const l: { kod: string; ad: string; sinif: string; aciklama: string; adet: number }[] = [];
  if (!d) return l;
  for (const t of AYAK_DURUMLARI) {
    const n = d[t.kod];
    if (typeof n === "number" && n > 0) l.push({ ...t, adet: n });
  }
  for (const [kod, n] of Object.entries(d)) {
    if (!AYAK_DURUMLARI.some((t) => t.kod === kod) && typeof n === "number" && n > 0) {
      l.push({ kod, ad: kod, sinif: "badge", aciklama: "", adet: n });
    }
  }
  return l;
}

function DurumSayilari({ d }: { d: Record<string, number> | null | undefined }) {
  const l = durumSirasi(d);
  if (l.length === 0) return null;
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} data-durum-sayilari>
      {l.map((x) => (
        <span key={x.kod} className={x.sinif} title={x.aciklama || undefined} data-ayak-durumu={x.kod}>
          {x.ad} {sayi(x.adet)}
        </span>
      ))}
    </div>
  );
}

/**
 * Sayının belirtme hâli iyelik eki (Türkçe okunuşun son sözcüğüne göre): 1'i, 2'si, 3'ü, 4'ü, 6'sı, 9'u, 10'u, 40'ı,
 * 100'ü, 1000'i. "8 ayaktan 4'ü hazır" için.
 */
function iyelikEki(n: number): string {
  const birler = ["ı", "i", "si", "ü", "ü", "i", "sı", "si", "i", "u"];
  const onlar = ["", "u", "si", "u", "ı", "si", "ı", "i", "i", "ı"];
  const m = Math.abs(Math.trunc(n));
  if (m === 0) return "ı";
  if (m % 10 !== 0) return birler[m % 10];
  if (m % 100 !== 0) return onlar[(m % 100) / 10];
  if (m % 1000 !== 0) return "ü";
  if (m % 1_000_000 !== 0) return "i";
  return m % 1_000_000_000 !== 0 ? "u" : "ı";
}

function ayakMetni(r: PremiumKuponGorseli): string | null {
  if (r.durum !== "HAZIR" || r.kupon === false) return null;
  const okunan = r.okunanAyak ?? 0;
  const hazir = r.hazirAyak ?? 0;
  if (okunan === 0) return "Ayak okunamadı";
  if (hazir === 0) return `${sayi(okunan)} ayaktan hiçbiri hazır değil`;
  return `${sayi(okunan)} ayaktan ${sayi(hazir)}'${iyelikEki(hazir)} hazır`;
}

function sureYaz(ms: number | null | undefined): string | null {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return null;
  if (ms < 1000) return `${sayi(ms)} ms`;
  return `${(ms / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn`;
}

/** Bölümün başındaki not: okuma kullanıcıya kapalı mı, neden (ayarlar okununca; eski api-1'de ayar yok → not yok). */
function kapaliNedenleri(l: UygulamaAyari[]): { kapali: boolean; nedenler: string[] } | null {
  const deger = (k: string) => l.find((a) => a.anahtar === k)?.deger;
  const acik = deger("premium_kupon_gorsel_acik");
  if (acik === undefined) return null;
  const nedenler: string[] = [];
  if (acik !== "true") return { kapali: true, nedenler };
  if (deger("premium_kupon_acik") === "false") nedenler.push('"Kuponumu yorumla" kapalı (sayfanın üstündeki ayar)');
  if (deger("premium_kupon_gunluk") === "0") nedenler.push("kupon yorumunun günlük hakkı 0");
  if (deger("premium_kupon_gorsel_gunluk") === "0") nedenler.push("günlük fotoğraf okuma hakkı 0");
  return { kapali: false, nedenler };
}

/** Yüklenen sayfanın toplamı (sunucuda özet ucu yok; okuma doğruluğu buradan izlenir). */
function sayfaOzeti(l: PremiumKuponGorseli[]) {
  const o = { okundu: 0, kuponsuz: 0, hata: 0, bekleyen: 0, okunan: 0, hazir: 0, yorum: 0, maliyet: 0 };
  const durumlar: Record<string, number> = {};
  for (const r of l) {
    if (r.durum === "HAZIR") {
      o.okundu++;
      if (r.kupon === false) o.kuponsuz++;
      o.okunan += r.okunanAyak ?? 0;
      o.hazir += r.hazirAyak ?? 0;
      for (const [k, n] of Object.entries(r.durumlar ?? {})) durumlar[k] = (durumlar[k] ?? 0) + (n ?? 0);
    } else if (r.durum === "HATA") o.hata++;
    else o.bekleyen++;
    if (r.yorumaDondu) o.yorum++;
    o.maliyet += Number(r.maliyet ?? 0) || 0;
  }
  return { ...o, durumlar };
}

export default function KuponGorselleriBolumu({ yorumaGit }: { yorumaGit: (yorumId: number) => void }) {
  const [sayfa, setSayfa] = useState(0);
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<{ anahtar: string; s: PremiumKuponGorselSayfasi } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [yok, setYok] = useState(false);
  const [ayarDurumu, setAyarDurumu] = useState<{ kapali: boolean; nedenler: string[] } | null>(null);

  const anahtar = `${sayfa}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${sayfa}|${surum}`;
    apiPremiumKuponGorselleri(sayfa, BOYUT).then(
      (s) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, s });
        setHata(null);
        setYok(false);
      },
      (e) => {
        if (iptal) return;
        if (e instanceof ApiError && e.status === 404) setYok(true);
        else setHata(hataMetni(e));
      },
    );
    return () => {
      iptal = true;
    };
  }, [sayfa, surum]);

  const s = veri?.s ?? null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const toplamSayfa = s ? Math.max(1, Math.ceil(s.toplam / BOYUT)) : 1;
  const ozet = s ? sayfaOzeti(s.satirlar) : null;

  return (
    <div id="kupon-fotograflari" style={{ display: "grid", gap: 12, scrollMarginTop: 96 }} data-kupon-gorselleri>
      {ayarDurumu?.kapali && (
        <div className="alert alert-warning" data-gorsel-kapali>
          <b>Kupon fotoğrafı okuma kapalı — Ayarlar&apos;dan açılır.</b>
          {" Uygulamada \"Fotoğraftan oku\" görünmez, yükleme 404 alır; yarıda kalan okumalar yine sonuçlanır. Aşağıdaki " +
            '"Kupon fotoğrafını okut" satırından ya da Ayarlar sekmesinden açılır.'}
        </div>
      )}
      {ayarDurumu && !ayarDurumu.kapali && ayarDurumu.nedenler.length > 0 && (
        <div className="alert alert-warning" data-gorsel-etkisiz>
          <b>Kupon fotoğrafı okuma açık ama şu an etkisiz:</b> {ayarDurumu.nedenler.join("; ")}. Uygulamada &quot;Fotoğraftan
          oku&quot; görünmez, yükleme 404 alır.
        </div>
      )}

      <TeleskorAyarlarClient
        anahtarlar={GORSEL_AYARLARI}
        baslik="Kupon fotoğrafı okuma"
        onDegisim={(l) => setAyarDurumu(kapaliNedenleri(l))}
      />

      {yok ? (
        <div className="card card-pad muted" data-gorsel-yok>
          Kupon fotoğrafı okumaları bu sunucuda yok: api-1&apos;in yeni sürümü (V124) gerekiyor.
        </div>
      ) : (
        <div className="card card-pad" style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
          <div className="spread" style={{ marginBottom: 8, gap: 8, flexWrap: "wrap" }}>
            <div className="card-title" style={{ margin: 0 }}>
              Kupon fotoğrafı okumaları
            </div>
            <span style={{ display: "inline-flex", gap: 8, alignItems: "center", marginLeft: "auto" }}>
              {s && <span className="muted">{sayi(s.toplam)} okuma · en yeni önce</span>}
              <button className="btn btn-ghost btn-sm" onClick={() => setSurum((x) => x + 1)}>
                Yenile
              </button>
            </span>
          </div>
          <div className="muted" style={{ fontSize: 12.5, marginBottom: 12 }}>
            {"Görsel saklanmaz ve burada gösterilmez: okununca (en geç 1 saat içinde) silinir. Okumanın doğruluğu " +
              "ayak sayılarıyla izlenir; hazır = maçı ve tahmin türü eşleşen, yorumlanabilir ayak. Okunamayan fotoğrafın " +
              "hakkı geri verilir; görselde kupon yoksa verilmez. Okumalar 7 gün tutulur."}
          </div>
          {hata && <div className="alert alert-error">{hata}</div>}
          {!s ? (
            !hata && <div className="muted">Yükleniyor…</div>
          ) : s.satirlar.length === 0 ? (
            <div className="muted">Henüz kupon fotoğrafı okuması yok.</div>
          ) : (
            <>
              {ozet && <SayfaOzeti o={ozet} adet={s.satirlar.length} tumu={s.toplam <= s.satirlar.length} />}
              <div>
                {s.satirlar.map((r) => (
                  <OkumaSatiri key={r.id} r={r} yorumaGit={yorumaGit} />
                ))}
              </div>
            </>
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
      )}
    </div>
  );
}

function SayfaOzeti({ o, adet, tumu }: { o: ReturnType<typeof sayfaOzeti>; adet: number; tumu: boolean }) {
  return (
    <div className="premium-kupon-ayrinti" style={{ marginBottom: 14, gap: 8 }} data-gorsel-ozet>
      <div style={{ fontSize: 13 }}>
        <b>{tumu ? `Bütün okumalar (${sayi(adet)})` : `Bu sayfadaki ${sayi(adet)} okuma`}:</b> {sayi(o.okundu)} okundu
        {o.kuponsuz > 0 ? ` (${sayi(o.kuponsuz)}'${iyelikEki(o.kuponsuz)} kuponsuz)` : ""} · {sayi(o.hata)} hata
        {o.bekleyen > 0 ? ` · ${sayi(o.bekleyen)} bekliyor` : ""} · {sayi(o.yorum)} yoruma döndü ·{" "}
        {dolar(o.maliyet, 4)}
      </div>
      {o.okunan > 0 && (
        <div style={{ fontSize: 13 }}>
          <span className="muted">Okunan ayak </span>
          <b>{sayi(o.okunan)}</b>
          <span className="muted">, hazır </span>
          <b>{sayi(o.hazir)}</b>
          <span className="muted"> ({yuzde(o.hazir, o.okunan)})</span>
        </div>
      )}
      <DurumSayilari d={o.durumlar} />
    </div>
  );
}

function OkumaSatiri({ r, yorumaGit }: { r: PremiumKuponGorseli; yorumaGit: (yorumId: number) => void }) {
  const ayak = ayakMetni(r);
  const sure = sureYaz(r.sureMs);
  const token =
    r.girdiToken != null || r.ciktiToken != null
      ? `${sayi(r.girdiToken ?? 0)} girdi + ${sayi(r.ciktiToken ?? 0)} çıktı token`
      : null;
  const meta = [
    r.model ?? null,
    token,
    r.maliyet != null ? dolar(r.maliyet, 5) : null,
    sure ? `süre ${sure}` : null,
    r.islendi ? `işlendi ${tarih(r.islendi)}` : null,
    r.deneme ? `${sayi(r.deneme)} kez yeniden denendi` : null,
  ].filter((x): x is string => !!x);
  return (
    <div className="premium-soru" data-gorsel={r.id} data-gorsel-durum={r.durum}>
      <div className="premium-soru-ust">
        {rozet(r.durum)}
        <span className="muted">{tarih(r.zaman)}</span>
        <span>
          {r.kullaniciAdi ? (
            <Link href={`/teleskor/uyeler?q=${encodeURIComponent(r.kullaniciAdi)}`} title="Üye kartı">
              @{r.kullaniciAdi}
            </Link>
          ) : (
            "silinmiş hesap"
          )}{" "}
          <span className="muted">#{r.userId}</span>
        </span>
        {ayak && (
          <span className="badge badge-info" data-gorsel-ayak>
            {ayak}
          </span>
        )}
        {r.durum === "HAZIR" && r.kupon === false && (
          <span
            className="badge badge-notr"
            data-gorsel-kuponsuz
            title="Model çalıştı ama görselde kupon görmedi; okuma hakkı iade edilmez"
          >
            Görselde kupon yok
          </span>
        )}
        {r.yorumaDondu && (
          <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }} data-gorsel-yorum={r.yorumId ?? ""}>
            <span className="badge badge-published">Yoruma döndü</span>
            {r.yorumId != null && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                title="Bu okumadan yazılan kupon yorumunu yukarıdaki listede aç"
                onClick={() => yorumaGit(r.yorumId as number)}
              >
                Yorum #{r.yorumId}
              </button>
            )}
          </span>
        )}
        <span className="muted" style={{ marginLeft: "auto" }}>
          #{r.id}
        </span>
      </div>
      <DurumSayilari d={r.durumlar} />
      {meta.length > 0 && (
        <div className="cell-sub" style={{ overflowWrap: "anywhere" }}>
          {meta.join(" · ")}
        </div>
      )}
      {r.durum === "HATA" && (r.hata || r.teknikHata) && (
        <div style={{ display: "grid", gap: 2, fontSize: 12.5, overflowWrap: "anywhere" }} data-gorsel-hata>
          {r.hata && (
            <div style={{ color: "var(--danger)" }}>
              <span className="muted">Kullanıcıya: </span>
              {r.hata}
            </div>
          )}
          {r.teknikHata && (
            <div className="muted">
              Teknik: <code>{r.teknikHata}</code>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
