"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  apiPremiumMacAnalizi,
  apiPremiumMacAnalizleri,
  apiPremiumMacAnaliziGizle,
  apiPremiumMacAnaliziUret,
} from "@/lib/api-client";
import type {
  PremiumAnalizDegisiklik,
  PremiumAnalizKirilma,
  PremiumAnalizOyuncu,
  PremiumAnalizPenceresi,
  PremiumAnalizTakimKarnesi,
  PremiumMacAnalizi,
  PremiumMacAnaliziDetayi,
  PremiumMacAnaliziListesi,
  PremiumMacAnaliziSatiri,
  PremiumMacAnaliziSuzgeci,
} from "@/lib/types";
import { useEscIleKapat } from "@/lib/esc-kapat";
import TeleskorOnayModal from "../TeleskorOnayModal";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { Kutu, dolar, hataMetni, okumaHatasi, sayi, tarih } from "./ortak";

/**
 * MAÇ SONU ANALİZİ (api-1 V115, `GET /admin/premium/mac-analizleri`).
 *
 * <p>Kesin biten futbol maçının kırılma anları, değişiklik karnesi ve oyuncu
 * karnesi: sayılar KODLA, başlık ve cümleler yapay zekâyla. Tepede özelliğin
 * panel ayarları, bugünün sayaçları (açılan / tavan, hazır, hata) ve durum
 * sayıları; süzgeçli liste; "Ayrıntı" penceresi (analizin tamamı — metni
 * olmayan maddede "kod başlığı" rozeti — ve üretim defteri), gerekçeli
 * "Gizle" / "Göster" ve "Yeniden üret", maç kimliğiyle elle üretim.
 *
 * <p>Kural api-1'de: elle üretim hedef denetimini atlar, günlük tavana bakmaz
 * (yeni satır açarsa sayılır); HAZIR analizin içeriği yenisi yazılana kadar
 * uygulamada kalır; şu an üretilen maça 409. Her işlem denetime geçer
 * (`PREMIUM_MAC_ANALIZI_YONETILDI`); analiz metni kayda girmez.
 */

const BOYUT = 50;

const AYARLAR = [
  "premium_mac_analizi_acik",
  "premium_mac_analizi_ligler",
  "premium_mac_analizi_gunluk_tavan",
  "premium_bildirim_mac_analizi",
  "premium_canli_model",
];

const SUZGECLER: { kod: PremiumMacAnaliziSuzgeci; ad: string }[] = [
  { kod: "TUMU", ad: "Tümü" },
  { kod: "HAZIR", ad: "Hazır" },
  { kod: "HATA", ad: "Hata" },
  { kod: "BEKLIYOR", ad: "Bekliyor" },
  { kod: "VERISIZ", ad: "Verisiz" },
  { kod: "HEDEF_DEGIL", ad: "Hedef dışı" },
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
    aciklama: "maçın dakika kaydı, anlatımı ve oyuncu istatistiği yok; veri gelirse bir kez yeniden bakılır",
  },
  HEDEF_DEGIL: {
    sinif: "badge badge-draft",
    ad: "Hedef dışı",
    aciklama: "favori oyuncu sahaya çıkmadı",
  },
};

const SEBEP: Record<string, string> = {
  LIG: "Lig",
  TAKIM: "Takım",
  OYUNCU: "Oyuncu",
  ELLE: "Elle",
  TAZELEME: "İkinci bakış",
};

const SEBEP_ACIKLAMASI: Record<string, string> = {
  LIG: "maç analiz liglerinden",
  TAKIM: "bir Premium üyenin favori takımı oynadı",
  OYUNCU: "bir Premium üyenin favori oyuncusunun kulübü oynadı",
  ELLE: "panelden elle istendi",
};

const KAYNAK: Record<string, string> = {
  KAYIT: "Dakika kaydı",
  ANLATIM: "Anlatım",
  MOMENTUM: "Momentum",
  YOK: "Veri yok",
};

const KIRILMA_TURU: Record<string, string> = {
  GOL: "Gol",
  KIRMIZI: "Kırmızı kart",
  DEGISIKLIK: "Değişiklik",
  BASKI: "Baskı değişimi",
};

const SONUC: Record<string, Rozet> = {
  OLUMLU: { sinif: "badge badge-published", ad: "Olumlu" },
  OLUMSUZ: { sinif: "badge badge-flag", ad: "Olumsuz" },
  NOTR: { sinif: "badge", ad: "Nötr" },
};

const ROL: Record<string, string> = {
  GOLCU: "gol",
  ASIST: "asist",
  GIREN: "giren",
  CIKAN: "çıkan",
  OYUNCU: "oyuncu",
};

/** Kırılma maddesindeki kişinin rolü; kırmızı kart maddesinde OYUNCU kartı gören. */
function rolAdi(rol: string, tur: string): string {
  if (rol === "OYUNCU" && tur === "KIRMIZI") return "kırmızı kart";
  return ROL[rol] ?? rol;
}

function DurumRozetleri({ r }: { r: PremiumMacAnaliziSatiri }) {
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

function isaretli(n: number | null | undefined, basamak = 2): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  const v = Number(n);
  return (v > 0 ? "+" : "") + ondalik(v, basamak);
}

/** Bir pencerenin ev–dep ölçüleri, yalnız olanlar ("şut 1-2 · xG 0,04-0,13 · baskı −32"). */
function pencereMetni(
  p: { ev?: PremiumAnalizPenceresi; dep?: PremiumAnalizPenceresi; baski?: number; baskiPayi?: number } | null | undefined,
): string {
  if (!p) return "";
  const ev = p.ev ?? {};
  const dep = p.dep ?? {};
  const parca: string[] = [];
  const cift = (ad: string, a?: number, b?: number, basamak = 0) => {
    if (a == null && b == null) return;
    parca.push(`${ad} ${ondalik(a, basamak)}-${ondalik(b, basamak)}`);
  };
  cift("şut", ev.sut, dep.sut);
  cift("isabetli", ev.isabetliSut, dep.isabetliSut);
  cift("tehlikeli atak", ev.tehlikeliAtak, dep.tehlikeliAtak);
  cift("korner", ev.korner, dep.korner);
  cift("xG", ev.xg, dep.xg, 2);
  if (p.baski != null) parca.push(`baskı ${p.baski}`);
  if (p.baskiPayi != null) parca.push(`ev payı %${p.baskiPayi}`);
  return parca.join(" · ");
}

/**
 * Takımın kendi penceresinde değişim ("şut +4 · xG +0,33 · baskı +75 · baskı payı +91").
 *
 * <p>Değişiklik karnesinin ölçüleri TAKIMIN gözünden (sunucu `DegisiklikKarnesi.takimBakisi`: deplasmanda baskı
 * ters, baskı payı `100 − ev payı`; bölüm başlığı "takımın kendi penceresinde" diyor). Bu yüzden buradaki pay
 * "ev payı" DEĞİL, takımın kendi payı; kırılma maddesinin `pencereMetni`'ndeki pay ise gerçekten ev sahibinin.
 */
function farkMetni(f: PremiumAnalizPenceresi | null | undefined): string {
  if (!f) return "";
  const parca: string[] = [];
  const ekle = (ad: string, v?: number, basamak = 0) => {
    if (v != null) parca.push(`${ad} ${isaretli(v, basamak)}`);
  };
  ekle("şut", f.sut);
  ekle("isabetli", f.isabetliSut);
  ekle("tehlikeli atak", f.tehlikeliAtak);
  ekle("korner", f.korner);
  ekle("xG", f.xg, 2);
  ekle("baskı", f.baski);
  ekle("baskı payı", f.baskiPayi);
  return parca.join(" · ");
}

function KodRozeti({ metin, title }: { metin: string; title: string }) {
  return (
    <span className="badge badge-draft" title={title}>
      {metin}
    </span>
  );
}

/** Ayrıntı penceresinin bölüm başlığı. */
function Bolum({ baslik, children, ek }: { baslik: string; children: ReactNode; ek?: ReactNode }) {
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ fontWeight: 600 }}>
        {baslik}
        {ek && (
          <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>
            {" "}
            · {ek}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

function takimAdi(a: PremiumMacAnalizi, taraf?: string | null): string {
  if (taraf === "EV") return a.kunye?.ev?.ad ?? "Ev sahibi";
  if (taraf === "DEP") return a.kunye?.dep?.ad ?? "Deplasman";
  return taraf ?? "";
}

function KirilmaMaddesi({ k, a }: { k: PremiumAnalizKirilma; a: PremiumMacAnalizi }) {
  const kod = k.metinKaynagi === "KOD";
  return (
    <div className="premium-soru" data-kirilma={k.no}>
      <div className="premium-soru-ust">
        <b>#{k.no}</b>
        <span>{k.dakika ?? (k.dakikaSayi != null ? `${k.dakikaSayi}'` : "—")}</span>
        <span className="badge">{KIRILMA_TURU[k.tur] ?? k.tur}</span>
        <b style={{ fontSize: 13.5 }}>{k.baslik ?? "—"}</b>
        {kod && <KodRozeti metin="kod başlığı" title="Model bu madde için metin yazmadı: başlık kodun, cümle yok." />}
      </div>
      {k.cumle && <div className="premium-soru-metin">{k.cumle}</div>}
      <div className="cell-sub" style={{ display: "grid", gap: 2 }}>
        {(k.olayTarafi || k.lehine || (k.etki != null && k.etki > 0)) && (
          <span>
            {k.olayTarafi ? `Olay: ${takimAdi(a, k.olayTarafi)}` : ""}
            {k.lehine ? `${k.olayTarafi ? " · " : ""}lehine: ${takimAdi(a, k.lehine)}` : ""}
            {k.etki != null && k.etki > 0 ? `${k.olayTarafi || k.lehine ? " · " : ""}etki ${k.etki}` : ""}
          </span>
        )}
        {k.kisiler && k.kisiler.length > 0 && (
          <span>{k.kisiler.map((x) => `${x.ad ?? "?"} (${rolAdi(x.rol, k.tur)})`).join(", ")}</span>
        )}
        {k.pencereDk != null && k.once && k.sonra ? (
          <>
            <span>
              Önce ({k.pencereDk} dk, ev-dep): {pencereMetni(k.once) || "—"}
            </span>
            <span>
              Sonra ({k.pencereDk} dk): {pencereMetni(k.sonra) || "—"}
            </span>
          </>
        ) : (
          <span>Pencere sayısı yok (uzatma devresi ya da maçın başı / sonu).</span>
        )}
      </div>
    </div>
  );
}

function DegisiklikKalemi({ d }: { d: PremiumAnalizDegisiklik }) {
  const s = d.sonuc ? SONUC[d.sonuc] ?? { sinif: "badge", ad: d.sonuc } : null;
  return (
    <div className="premium-soru">
      <div className="premium-soru-ust">
        <b>#{d.no}</b>
        <span>{d.dakika ?? (d.dakikaSayi != null ? `${d.dakikaSayi}'` : "—")}</span>
        <span className="badge">{KIRILMA_TURU[d.tur] ?? d.tur}</span>
        {s && <span className={s.sinif}>{s.ad}</span>}
        {d.metinKaynagi === "KOD" && <KodRozeti metin="cümle yok" title="Model bu kalem için cümle yazmadı." />}
      </div>
      {d.degisenler && d.degisenler.length > 0 && (
        <div style={{ fontSize: 13 }}>
          {d.degisenler.map((g, i) => (
            <div key={i}>
              {g.cikan?.ad ?? "?"}
              {g.cikan?.puan != null ? ` (${ondalik(g.cikan.puan, 1)})` : ""} → {g.giren?.ad ?? "?"}
              {g.giren?.puan != null ? ` (${ondalik(g.giren.puan, 1)})` : ""}
            </div>
          ))}
        </div>
      )}
      {d.kisi?.ad && <div style={{ fontSize: 13 }}>{d.kisi.ad}</div>}
      {d.cumle && <div className="premium-soru-metin">{d.cumle}</div>}
      {d.pencereDk != null && d.fark ? (
        <div className="cell-sub">
          {d.pencereDk} dk önce / sonra farkı: {farkMetni(d.fark) || "—"}
        </div>
      ) : (
        <div className="cell-sub">Pencere sayısı yok.</div>
      )}
    </div>
  );
}

function TakimKarnesi({ ad, t }: { ad: string; t: PremiumAnalizTakimKarnesi }) {
  const o = t.ozet;
  return (
    <div style={{ display: "grid", gap: 4 }}>
      <div style={{ fontWeight: 600, fontSize: 13.5 }}>
        {ad}
        {t.teknikDirektor ? <span className="muted"> · {t.teknikDirektor}</span> : null}
        {o && (
          <span className="muted" style={{ fontWeight: 400 }}>
            {" "}
            · {o.sayi} hamle: {o.olumlu} olumlu, {o.olumsuz} olumsuz, {o.notr} nötr
          </span>
        )}
      </div>
      {(t.kalemler ?? []).length === 0 ? (
        <div className="muted" style={{ fontSize: 13 }}>
          Kalem yok.
        </div>
      ) : (
        (t.kalemler ?? []).map((d) => <DegisiklikKalemi key={d.no} d={d} />)
      )}
    </div>
  );
}

function OyuncuMaddesi({ o, a }: { o: PremiumAnalizOyuncu; a: PremiumMacAnalizi }) {
  return (
    <div className="premium-soru" data-oyuncu={o.no}>
      <div className="premium-soru-ust">
        <b>#{o.no}</b>
        <b style={{ fontSize: 13.5 }}>{o.ad ?? "?"}</b>
        <span className="muted">{takimAdi(a, o.takim)}</span>
        {o.puan != null && <span className="badge">puan {ondalik(o.puan, 1)}</span>}
        {o.metinKaynagi === "KOD" && <KodRozeti metin="cümle yok" title="Model bu oyuncu için cümle yazmadı." />}
      </div>
      <div className="cell-sub">
        {o.sezonOrtalamasi != null ? `sezon ortalaması ${ondalik(o.sezonOrtalamasi, 1)}` : "sezon ortalaması yok"}
        {o.fark != null ? ` (${isaretli(o.fark, 1)})` : ""}
        {o.dakika != null ? ` · ${o.dakika} dk` : ""}
        {o.yuzdelik ? ` · ${o.yuzdelik.ad}: sezonun %${o.yuzdelik.yuzdelik} dilimi` : ""}
      </div>
      {o.kalemler && o.kalemler.length > 0 && (
        <div className="cell-sub">
          {o.kalemler
            .map((k) => `${k.ad} ${ondalik(k.mac, 2)}${k.beklenen != null ? ` (beklenen ${ondalik(k.beklenen, 2)})` : ""}`)
            .join(" · ")}
        </div>
      )}
      {o.cumle && <div className="premium-soru-metin">{o.cumle}</div>}
    </div>
  );
}

function AnalizGovdesi({ a }: { a: PremiumMacAnalizi }) {
  const k = a.kunye;
  const skor = k?.skor;
  const kirilmalar = a.kirilmalar ?? [];
  const deg = a.degisiklikler;
  const one = a.oyuncular?.oneCikan ?? [];
  const alt = a.oyuncular?.beklentininAltinda ?? [];
  const kodSayisi =
    kirilmalar.filter((x) => x.metinKaynagi === "KOD").length +
    [...(deg?.ev?.kalemler ?? []), ...(deg?.dep?.kalemler ?? [])].filter((x) => x.metinKaynagi === "KOD").length +
    [...one, ...alt].filter((x) => x.metinKaynagi === "KOD").length;
  return (
    <>
      <div style={{ display: "grid", gap: 6 }}>
        {k && (
          <div style={{ fontSize: 15 }}>
            <b>
              {k.ev?.ad ?? "?"} {k.skorMetni ?? (skor ? `${skor.ev ?? "?"}-${skor.dep ?? "?"}` : "")} {k.dep?.ad ?? "?"}
            </b>
            {skor?.ilkYariEv != null && skor.ilkYariDep != null && (
              <span className="muted">
                {" "}
                (İY {skor.ilkYariEv}-{skor.ilkYariDep})
              </span>
            )}
            {k.penaltiMetni && <span className="muted"> · {k.penaltiMetni}</span>}
            {k.lig?.ad && <span className="muted"> · {k.lig.ad}</span>}
          </div>
        )}
        {a.baslik && <div style={{ fontWeight: 600, fontSize: 14 }}>{a.baslik}</div>}
        {a.ozet && <div className="premium-soru-metin">{a.ozet}</div>}
        <div className="muted" style={{ fontSize: 12.5 }}>
          Kaynak: {KAYNAK[a.kapsam?.kaynak ?? ""] ?? a.kapsam?.kaynak ?? "—"} · momentum{" "}
          {a.kapsam?.momentum ? "var" : "yok"} · oyuncu istatistiği {a.kapsam?.oyuncu ? "var" : "yok"}
          {kodSayisi > 0 ? ` · ${kodSayisi} maddede model metni yok` : ""}
          {a.uretildi ? ` · yazıldı ${tarih(a.uretildi)}` : ""}
        </div>
      </div>

      <Bolum baslik="Kırılma anları" ek={`${kirilmalar.length} madde · sayılar kodun, başlık ve cümle modelin`}>
        {kirilmalar.length === 0 ? (
          <div className="muted" style={{ fontSize: 13 }}>
            Kırılma anı yok.
          </div>
        ) : (
          <div>
            {kirilmalar.map((x) => (
              <KirilmaMaddesi key={x.no} k={x} a={a} />
            ))}
          </div>
        )}
      </Bolum>

      {deg && (deg.ev || deg.dep) && (
        <Bolum baslik="Değişiklik karnesi" ek="takımın kendi penceresinde önce / sonra">
          {deg.ev && <TakimKarnesi ad={takimAdi(a, "EV")} t={deg.ev} />}
          {deg.dep && <TakimKarnesi ad={takimAdi(a, "DEP")} t={deg.dep} />}
        </Bolum>
      )}

      {(one.length > 0 || alt.length > 0) && (
        <Bolum baslik="Oyuncular" ek="maç puanı ve kalemler sezon ortalamasıyla">
          {one.length > 0 && (
            <div>
              <div className="muted" style={{ fontSize: 12.5, marginBottom: 4 }}>
                Öne çıkanlar
              </div>
              {one.map((o) => (
                <OyuncuMaddesi key={o.no} o={o} a={a} />
              ))}
            </div>
          )}
          {alt.length > 0 && (
            <div>
              <div className="muted" style={{ fontSize: 12.5, marginBottom: 4 }}>
                Beklentinin altında kalanlar
              </div>
              {alt.map((o) => (
                <OyuncuMaddesi key={o.no} o={o} a={a} />
              ))}
            </div>
          )}
        </Bolum>
      )}
    </>
  );
}

// ------------------------------------------------------------- ayrıntı

type Islem = { tur: "URET" | "GIZLE" | "GOSTER"; macId: number; ad: string };

const ISLEM_METNI: Record<Islem["tur"], { baslik: string; uyari: string; onay: string; tehlikeli?: boolean }> = {
  URET: {
    baslik: "Maç analizini yeniden üret",
    uyari:
      "Analiz kodla yeniden hesaplanır, başlık ve cümleler yapay zekâyla yeniden yazılır (web araması yok; Haiku'da ~$0,001-0,005). " +
      "Hazır analiz yenisi yazılana kadar uygulamada kalır. Hedef dışı, verisiz ya da hata vermiş analiz yeniden sıraya girer; " +
      "hedef denetimi elle üretimde atlanır. Deneme deftere ve maliyete yazılır.",
    onay: "Üret",
  },
  GIZLE: {
    baslik: "Maç analizini gizle",
    uyari: "Analiz uygulamadan ve Premium vitrininden kalkar. Kayıt ve üretim defteri silinmez; istenince yeniden gösterilir.",
    onay: "Gizle",
    tehlikeli: true,
  },
  GOSTER: {
    baslik: "Maç analizini göster",
    uyari: "Analiz yeniden uygulamada ve (hazırsa) Premium vitrininde görünür.",
    onay: "Göster",
  },
};

function MacAnaliziDetayi({
  macId,
  onKapat,
  onIslem,
  surumDis,
}: {
  macId: number;
  onKapat: () => void;
  onIslem: (i: Islem) => void;
  /** Dışarıdaki işlem (gizle / üret) bitince artar: pencere de tazelenir. */
  surumDis: number;
}) {
  const pencere = useEscIleKapat(onKapat);
  const [veri, setVeri] = useState<{ anahtar: string; d: PremiumMacAnaliziDetayi } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const anahtar = `${macId}|${surumDis}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${macId}|${surumDis}`;
    apiPremiumMacAnalizi(macId).then(
      (d) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, d });
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(hataMetni(e));
      },
    );
    return () => {
      iptal = true;
    };
  }, [macId, surumDis]);

  // Başka bir maçın (geç gelen) yanıtı bu pencerede çizilmez.
  const d = veri && veri.anahtar.startsWith(`${macId}|`) ? veri.d : null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const r = d?.satir ?? null;
  const ad = r?.mac ?? `Maç #${macId}`;

  return (
    <div ref={pencere} className="modal-overlay" onClick={onKapat} data-mac-analizi={macId}>
      <div className="modal" style={{ maxWidth: 920 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="card-title" style={{ margin: 0 }}>
            {ad} · maç sonu analizi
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
            gap: 14,
            gridTemplateColumns: "minmax(0, 1fr)",
            opacity: bayat ? 0.55 : 1,
            transition: "opacity 0.15s",
          }}
        >
          {hata && <div className="alert alert-error">{hata}</div>}
          {!d || !r ? (
            !hata && <div className="muted">Yükleniyor…</div>
          ) : (
            <>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <DurumRozetleri r={r} />
                <SebepRozeti sebep={r.sebep} />
                <span className="muted" style={{ fontSize: 13 }}>
                  {r.lig ?? (r.ligId != null ? `Lig ${r.ligId}` : "")} · {tarih(r.baslama)} · #{r.macId}
                </span>
              </div>
              <div className="muted" style={{ fontSize: 13 }}>
                Toplam {dolar(r.toplamMaliyet ?? 0, 4)}
                {r.uretildi ? ` · yazıldı ${tarih(r.uretildi)}` : ""}
                {r.tazelendi ? ` · ikinci bakış ${tarih(r.tazelendi)}` : ""}
                {r.bildirimZamani
                  ? ` · bildirim ${tarih(r.bildirimZamani)} (${sayi(r.bildirimSayisi ?? 0)} kişi)`
                  : " · bildirim yok"}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={r.durum === "ISLENIYOR"}
                  title={r.durum === "ISLENIYOR" ? "Analiz şu an üretiliyor" : undefined}
                  onClick={() => onIslem({ tur: "URET", macId: r.macId, ad })}
                >
                  Yeniden üret
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => onIslem({ tur: r.gizli ? "GOSTER" : "GIZLE", macId: r.macId, ad })}
                >
                  {r.gizli ? "Göster" : "Gizle"}
                </button>
              </div>
              {r.durum === "HEDEF_DEGIL" && (
                <div className="alert alert-info">
                  Hedef dışı: maçı analize sokan favori oyuncu sahaya çıkmadı (model çağrılmadı, tavana sayılmadı).
                  İstersen &quot;Yeniden üret&quot; ile elle üretilir.
                </div>
              )}
              {r.durum === "VERISIZ" && (
                <div className="alert alert-info">
                  Verisiz: maçın dakika kaydı, anlatımı ve oyuncu istatistiği yok (model çağrılmadı). Veri sonradan
                  gelirse bir kez kendiliğinden yeniden bakılır.
                </div>
              )}
              {r.hata && <div className="alert alert-error">Son hata: {r.hata}</div>}
              {r.gizli && (
                <div className="alert alert-warning">Gizli: analiz uygulamada ve vitrinde görünmüyor.</div>
              )}

              {d.analiz ? (
                <AnalizGovdesi a={d.analiz} />
              ) : (
                <div className="muted">Bu maçın analizi henüz yazılmadı.</div>
              )}

              <Bolum baslik="Üretim defteri">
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
                              {u.sureMs != null ? `${(u.sureMs / 1000).toFixed(1)} sn` : "—"}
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

export default function MacAnalizleriSekmesi() {
  const [filtre, setFiltre] = useState<PremiumMacAnaliziSuzgeci>("TUMU");
  const [sayfa, setSayfa] = useState(0);
  // Yenile ve işlem sonrası tazeleme: aynı süzgeçle yeniden yükleme (pencere de).
  const [surum, setSurum] = useState(0);
  // Yanıt hangi süzgecin: süzgeç hızlı değişince geç gelen ESKİ yanıt yenisinin üstüne yazmasın.
  const [veri, setVeri] = useState<{ anahtar: string; l: PremiumMacAnaliziListesi } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [acik, setAcik] = useState<number | null>(null);
  const [islem, setIslem] = useState<Islem | null>(null);
  const [macGirdi, setMacGirdi] = useState("");
  const [macHata, setMacHata] = useState<string | null>(null);
  // Üretimden sonraki gecikmeli tazeleme; sekme kapanınca iptal.
  const zamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);

  const anahtar = `${filtre}|${sayfa}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${filtre}|${sayfa}|${surum}`;
    apiPremiumMacAnalizleri(filtre, sayfa, BOYUT).then(
      (l) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, l });
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(okumaHatasi(e, "Maç analizleri", "V115"));
      },
    );
    return () => {
      iptal = true;
    };
  }, [filtre, sayfa, surum]);

  useEffect(
    () => () => {
      if (zamanlayici.current) clearTimeout(zamanlayici.current);
    },
    [],
  );

  function sonraTazele() {
    if (zamanlayici.current) clearTimeout(zamanlayici.current);
    zamanlayici.current = setTimeout(() => setSurum((x) => x + 1), 4000);
  }

  async function uygula(i: Islem, gerekce: string) {
    if (i.tur === "URET") {
      const y = await apiPremiumMacAnaliziUret(i.macId, gerekce);
      setBilgi(`${i.ad}: ${y?.mesaj ?? "Maç analizi sıraya alındı."} Birkaç saniye içinde yazılır; liste kendiliğinden tazelenir.`);
      setIslem(null);
      setSurum((x) => x + 1);
      sonraTazele();
    } else {
      const gizli = i.tur === "GIZLE";
      await apiPremiumMacAnaliziGizle(i.macId, gizli, gerekce);
      setBilgi(gizli ? `${i.ad}: analiz gizlendi.` : `${i.ad}: analiz yeniden görünür.`);
      setIslem(null);
      setSurum((x) => x + 1);
    }
  }

  function macIleUret() {
    const t = macGirdi.trim();
    if (!/^\d{1,12}$/.test(t)) {
      setMacHata("Maç kimliği yalnız rakam olmalı.");
      return;
    }
    setMacHata(null);
    setBilgi(null);
    setIslem({ tur: "URET", macId: Number(t), ad: `Maç #${t}` });
  }

  const l = veri?.l ?? null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const s = l?.sayilar ?? null;
  const toplamSayfa = l ? Math.max(1, Math.ceil(l.toplam / l.boyut)) : 1;
  const islemMetni = islem ? ISLEM_METNI[islem.tur] : null;

  // minmax(0, 1fr): geniş tablo ızgarayı (ve sayfayı) genişletmesin, kendi kutusunda kaysın.
  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <TeleskorAyarlarClient anahtarlar={AYARLAR} baslik="Maç sonu analizi" />
      <div className="card card-pad" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <div className="muted" style={{ fontSize: 12.5, flex: "1 1 320px", minWidth: 0 }}>
          Kesin biten futbol maçında kırılma anları, değişiklik karnesi ve oyuncu karnesi. Sayılar kodla, başlık ve
          cümleler yapay zekâyla yazılır (web araması yok). Hedef: maç analizi ligleri ya da bir Premium üyenin favori
          takımı / sahaya çıkan favori oyuncusu. Kesin bitişten ~20 dk sonra hazırlanır; veri sonradan gelirse bir kez
          yeniden bakılır.
        </div>
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={() => setSurum((x) => x + 1)}>
          Yenile
        </button>
      </div>
      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}

      {s && (
        <div className="stat-grid" data-mac-analizi-sayilar>
          <Kutu
            baslik="Bugün açılan"
            deger={`${sayi(s.bugunAcilan)} / ${sayi(s.tavan)}`}
            ipucu="günlük tavan · Türkiye günü (verisiz ve hedef dışı sayılmaz)"
          />
          <Kutu baslik="Bugün hazır" deger={sayi(s.bugunHazir)} ipucu="bugün açılıp yazılan" />
          <Kutu baslik="Bugün hata" deger={sayi(s.bugunHata)} ipucu="bugün açılıp hata veren" />
          <Kutu baslik="Hazır" deger={sayi(s.hazir)} ipucu="uygulamada görünen (gizli hariç)" />
          <Kutu baslik="Hata" deger={sayi(s.hata)} ipucu="30 dk sonra yeniden denenir (en çok 3)" />
          <Kutu baslik="Gizli" deger={sayi(s.gizli)} ipucu="uygulamada ve vitrinde yok" />
          <Kutu baslik="Verisiz" deger={sayi(s.verisiz)} ipucu="maçın verisi yok, model çağrılmadı" />
          <Kutu baslik="Hedef dışı" deger={sayi(s.hedefDegil)} ipucu="favori oyuncu sahaya çıkmadı" />
        </div>
      )}

      <form
        className="card card-pad"
        style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
        onSubmit={(e) => {
          e.preventDefault();
          macIleUret();
        }}
      >
        <div style={{ fontWeight: 600, fontSize: 13.5 }}>Maç kimliğiyle üret</div>
        <input
          className="input"
          inputMode="numeric"
          aria-label="Maç kimliği"
          placeholder="Örn. 16921"
          value={macGirdi}
          onChange={(e) => setMacGirdi(e.target.value)}
          style={{ width: 140 }}
        />
        <button type="submit" className="btn btn-ghost btn-sm">
          Üret
        </button>
        <span className="muted" style={{ fontSize: 12.5, flex: "1 1 260px", minWidth: 0 }}>
          Kesin bitmiş futbol maçı olmalı; lig ve favori şartı aranmaz, günlük tavana bakılmaz (yeni satır açarsa
          sayılır).
        </span>
        {macHata && (
          <span style={{ color: "var(--danger)", fontSize: 13 }} role="alert">
            {macHata}
          </span>
        )}
      </form>

      <div className="card card-pad" aria-busy={bayat} style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
          {SUZGECLER.map((f) => (
            <button
              key={f.kod}
              className={`btn btn-sm ${filtre === f.kod ? "btn-primary" : "btn-ghost"}`}
              aria-pressed={filtre === f.kod}
              onClick={() => {
                setFiltre(f.kod);
                setSayfa(0);
              }}
            >
              {f.ad}
            </button>
          ))}
          {l && (
            <span className="muted" style={{ marginLeft: "auto", fontSize: 12.5 }}>
              {sayi(l.toplam)} analiz · en yeni maç önce
            </span>
          )}
        </div>
        {!l ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : l.satirlar.length === 0 ? (
          <div className="muted">{bayat ? "Yükleniyor…" : "Bu süzgeçte analiz yok."}</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Maç</th>
                  <th>Başlama</th>
                  <th>Sebep</th>
                  <th>Durum</th>
                  <th title="kırılma anı · değişiklik · oyuncu">Bölümler</th>
                  <th style={{ textAlign: "right" }}>Maliyet</th>
                  <th>Bildirim</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {l.satirlar.map((r) => {
                  const ad = r.mac ?? `Maç #${r.macId}`;
                  const d = DURUM[r.durum];
                  return (
                    <tr key={r.macId} data-analiz-satiri={r.macId}>
                      <td style={{ minWidth: 170 }}>
                        <div className="cell-title">{ad}</div>
                        <div className="cell-sub">
                          {r.lig ?? (r.ligId != null ? `Lig ${r.ligId}` : "")} · #{r.macId}
                        </div>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>{tarih(r.baslama)}</td>
                      <td>
                        <SebepRozeti sebep={r.sebep} />
                      </td>
                      <td>
                        <DurumRozetleri r={r} />
                        {d?.aciklama && r.durum === "HEDEF_DEGIL" && <div className="cell-sub">({d.aciklama})</div>}
                        {r.hata && (
                          <div className="cell-sub" style={{ color: "var(--danger)", maxWidth: 260 }}>
                            {r.hata}
                          </div>
                        )}
                      </td>
                      <td>
                        {r.uretildi || (r.kirilma ?? 0) > 0 ? (
                          <>
                            <span style={{ whiteSpace: "nowrap" }}>{sayi(r.kirilma ?? 0)} kırılma</span> ·{" "}
                            <span style={{ whiteSpace: "nowrap" }}>{sayi(r.degisiklik ?? 0)} değişiklik</span> ·{" "}
                            <span style={{ whiteSpace: "nowrap" }}>{sayi(r.oyuncu ?? 0)} oyuncu</span>
                            {r.kaynak && <div className="cell-sub">{KAYNAK[r.kaynak] ?? r.kaynak}</div>}
                          </>
                        ) : (
                          <span className="muted">—</span>
                        )}
                        {r.tazelendi && (
                          <div
                            className="cell-sub"
                            title="Veri (oyuncu puanları, dakika kaydı) sonradan geldiği için bir kez yeniden bakıldı"
                          >
                            ikinci bakış {tarih(r.tazelendi)}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>{dolar(r.toplamMaliyet ?? 0, 4)}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {r.bildirimZamani ? (
                          <>
                            {tarih(r.bildirimZamani)}
                            <div className="cell-sub">{sayi(r.bildirimSayisi ?? 0)} kişi</div>
                          </>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => setAcik(r.macId)}>
                            Ayrıntı
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setBilgi(null);
                              setIslem({ tur: r.gizli ? "GOSTER" : "GIZLE", macId: r.macId, ad });
                            }}
                          >
                            {r.gizli ? "Göster" : "Gizle"}
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            disabled={r.durum === "ISLENIYOR"}
                            title={r.durum === "ISLENIYOR" ? "Analiz şu an üretiliyor" : undefined}
                            onClick={() => {
                              setBilgi(null);
                              setIslem({ tur: "URET", macId: r.macId, ad });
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
        {l && l.toplam > l.boyut && (
          <div className="spread" style={{ marginTop: 10 }}>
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

      {acik != null && (
        <MacAnaliziDetayi
          macId={acik}
          surumDis={surum}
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
          uyari={`${islem.ad} (#${islem.macId}): ${islemMetni.uyari}`}
          alanEtiketi="Gerekçe (zorunlu)"
          alanIpucu="Örn. Oyuncu puanları düzeldi"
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
