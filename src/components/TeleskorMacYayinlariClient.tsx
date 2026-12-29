"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  apiMacYayinBak,
  apiMacYayiniEkle,
  apiMacYayiniKaldir,
  apiMacYayiniOnayla,
  apiMacYayinlari,
  apiMacYayinMaclari,
  ApiError,
} from "@/lib/api-client";
import type { MacYayinBakisi, MacYayini, MacYayinMaci, MacYayinSayfasi } from "@/lib/types";

/**
 * MAÇ YAYINLARI (Teleskor V134) — bir maçın YouTube canlı yayını uygulamada
 * maç sayfasındaki "Canlı Yayın" düğmesiyle açılır.
 *
 * İki yol: bağlantıyı yapıştırmak (hemen görünür) ve Video Kanalları'ndaki
 * kanalların yayınlarının kendiliğinden buraya düşmesi (onaylanınca görünür).
 * Durum kuralı ve maç bulma sunucuda.
 */

const HAL: Record<string, { ad: string; sinif: string }> = {
  CANLI: { ad: "Canlı", sinif: "badge badge-published" },
  BEKLIYOR: { ad: "Başlamadı", sinif: "badge badge-scheduled" },
  BITTI: { ad: "Bitti", sinif: "badge badge-draft" },
  KAYIP: { ad: "YouTube'da yok", sinif: "badge badge-draft" },
};
const TAZELEME_MS = 30_000;
const hataMetni = (e: unknown) => (e instanceof ApiError ? e.message : "Beklenmeyen bir hata oluştu.");

function bugun(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
}

function tarih(s?: string | null): string {
  const d = new Date(s ?? "");
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("tr-TR", {
        timeZone: "Europe/Istanbul",
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
}

const macYazisi = (m: MacYayinMaci) =>
  [m.ad, m.lig, tarih(m.baslama), m.spor === "BASKETBALL" ? "Basketbol" : null].filter(Boolean).join(" · ");

/** Gün + ad ile maç arar; seçilen maç üste verilir. */
function MacSecici({ onSec }: { onSec: (m: MacYayinMaci) => void }) {
  const [gun, setGun] = useState(bugun);
  const [q, setQ] = useState("");
  const [sonuc, setSonuc] = useState<{ anahtar: string; maclar: MacYayinMaci[]; hata?: string } | null>(null);
  const aranan = q.trim();
  const anahtar = `${gun}|${aranan}`;

  useEffect(() => {
    if (aranan.length < 2) return;
    let iptal = false;
    const z = setTimeout(() => {
      apiMacYayinMaclari(gun, aranan)
        .then((maclar) => {
          if (!iptal) setSonuc({ anahtar, maclar });
        })
        .catch((e) => {
          if (!iptal) setSonuc({ anahtar, maclar: [], hata: hataMetni(e) });
        });
    }, 300);
    return () => {
      iptal = true;
      clearTimeout(z);
    };
  }, [gun, aranan, anahtar]);

  const guncel = sonuc?.anahtar === anahtar ? sonuc : null;
  return (
    <div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input
          type="date"
          className="input"
          style={{ maxWidth: 170 }}
          aria-label="Maçın günü"
          value={gun}
          onChange={(e) => e.target.value && setGun(e.target.value)}
        />
        <input
          className="input"
          style={{ flex: 1, minWidth: 180 }}
          aria-label="Maç ara"
          placeholder="Takım ya da lig adı"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {aranan.length >= 2 && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6, marginTop: 8 }}>
          {guncel == null ? (
            <span className="muted">Aranıyor...</span>
          ) : guncel.hata ? (
            <span style={{ color: "var(--danger)" }}>{guncel.hata}</span>
          ) : guncel.maclar.length === 0 ? (
            <span className="muted">Bu günde böyle bir maç yok.</span>
          ) : (
            guncel.maclar.slice(0, 12).map((m) => (
              <button key={m.id} type="button" className="btn btn-sm" style={{ textAlign: "left", whiteSpace: "normal" }} onClick={() => onSec(m)}>
                {macYazisi(m)}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function Kapak({ src }: { src?: string | null }) {
  return (
    <div style={{ width: 128, aspectRatio: "16 / 9", flex: "none", background: "var(--border)", borderRadius: 6, overflow: "hidden" }}>
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} referrerPolicy="no-referrer" />
      )}
    </div>
  );
}

/** Başlık, kanal, durum ve uyarılar — önizlemede de listede de aynı. */
function YayinBilgisi({ y }: { y: Pick<MacYayini, "videoId" | "baslik" | "kanal" | "hal" | "gomulebilir" | "turkiyede" | "planlanan"> }) {
  const h = HAL[y.hal] ?? { ad: y.hal, sinif: "badge" };
  return (
    <div style={{ minWidth: 0 }}>
      <a href={`https://www.youtube.com/watch?v=${y.videoId}`} target="_blank" rel="noopener noreferrer">
        <b style={{ overflowWrap: "anywhere" }}>{y.baslik || y.videoId}</b>
      </a>
      <div className="cell-sub">
        <span className={h.sinif}>{h.ad}</span> {y.kanal ?? "Kanal bilinmiyor"}
        {y.hal === "BEKLIYOR" && y.planlanan ? ` · ${tarih(y.planlanan)}` : ""}
      </div>
      {!y.gomulebilir && (
        <div className="cell-sub">Kanal başka uygulamada oynatmayı kapatmış: düğme YouTube&apos;u açar.</div>
      )}
      {!y.turkiyede && (
        <div className="cell-sub" style={{ color: "var(--danger)" }}>
          Türkiye&apos;de izlenemiyor; uygulamada görünmez.
        </div>
      )}
    </div>
  );
}

function MacSatiri({ y }: { y: MacYayini }) {
  return (
    <div style={{ marginTop: 6 }}>
      {y.macId ? (
        <>
          Maç: <b>{y.macAdi}</b> <span className="muted">{[y.lig, tarih(y.macBaslama)].filter(Boolean).join(" · ")}</span>
        </>
      ) : (
        <span className="muted">Maçı bulunamadı; siz seçin.</span>
      )}
    </div>
  );
}

export default function TeleskorMacYayinlariClient() {
  const [sayfa, setSayfa] = useState<MacYayinSayfasi | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);

  const [adres, setAdres] = useState("");
  const [bakis, setBakis] = useState<MacYayinBakisi | null>(null);
  const [secili, setSecili] = useState<MacYayinMaci | null>(null);
  const [macDegisen, setMacDegisen] = useState<number | null>(null);

  const yukle = useCallback(
    () =>
      apiMacYayinlari()
        .then((s) => {
          setSayfa(s);
          setHata(null);
        })
        .catch((e) => setHata(hataMetni(e))),
    [],
  );

  useEffect(() => {
    void yukle();
    const z = setInterval(() => {
      if (document.visibilityState === "visible") void yukle();
    }, TAZELEME_MS);
    return () => clearInterval(z);
  }, [yukle]);

  async function yap(is: () => Promise<unknown>, mesaj: string): Promise<boolean> {
    setMesgul(true);
    setHata(null);
    setBilgi(null);
    try {
      await is();
      await yukle();
      setBilgi(mesaj);
      return true;
    } catch (e) {
      setHata(hataMetni(e));
      return false;
    } finally {
      setMesgul(false);
    }
  }

  async function getir() {
    setMesgul(true);
    setHata(null);
    setBilgi(null);
    setBakis(null);
    setSecili(null);
    try {
      const b = await apiMacYayinBak(adres.trim());
      setBakis(b);
      setSecili(b.adaylar.length === 1 ? b.adaylar[0] : null);
    } catch (e) {
      setHata(hataMetni(e));
    } finally {
      setMesgul(false);
    }
  }

  async function ekle() {
    if (!bakis || !secili) return;
    const t = await yap(() => apiMacYayiniEkle(bakis.videoId, secili.id), `Yayın ${secili.ad} maçında görünüyor.`);
    if (t) {
      setAdres("");
      setBakis(null);
      setSecili(null);
    }
  }

  function onayla(y: MacYayini, m?: MacYayinMaci) {
    void yap(() => apiMacYayiniOnayla(y.id, m?.id), `Yayın ${m?.ad ?? y.macAdi} maçında görünüyor.`).then((t) => {
      if (t) setMacDegisen(null);
    });
  }

  function kaldir(y: MacYayini) {
    const onayli = y.karar === "ONAYLI";
    if (onayli && !window.confirm(`${y.macAdi} maçının yayını kaldırılsın mı? İzleyenlerde de kapanır.`)) return;
    void yap(() => apiMacYayiniKaldir(y.id), onayli ? "Yayın kaldırıldı." : "Yayın yok sayıldı.");
  }

  const hepsi = sayfa?.yayinlar ?? [];
  const suren = (y: MacYayini) => y.hal === "CANLI" || y.hal === "BEKLIYOR";
  const oneriler = hepsi.filter((y) => y.karar === "ONERI" && suren(y));
  const gorunen = hepsi.filter((y) => sayfa?.uygulamada.includes(y.videoId));
  const eskiler = hepsi.filter((y) => y.karar !== "ONERI" && !sayfa?.uygulamada.includes(y.videoId)).reverse();
  const eklenebilir = bakis != null && (bakis.hal === "CANLI" || bakis.hal === "BEKLIYOR") && bakis.turkiyede;

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Maç Yayınları</h1>
        <div className="muted">
          Maçın YouTube canlı yayını uygulamada maç sayfasındaki &quot;Canlı Yayın&quot; düğmesiyle açılır, maç listesinde küçük bir
          işaretle görünür. Yalnız yayın hakkı olan resmî kanalları ekleyin (federasyon, lig, kulüp, yayıncı).
        </div>
      </div>

      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}
      {sayfa && !sayfa.anahtarVar && (
        <div className="alert alert-error">
          Sunucuda YouTube anahtarı yok; yayın eklenemez. Kurulum: teleskor-backend <code>docs/VIDEO-KURULUM.md</code>.
        </div>
      )}
      {sayfa && !sayfa.acik && (
        <div className="alert alert-error">
          Maç yayınları panelden kapalı, uygulamada hiçbiri görünmüyor.{" "}
          <Link href="/teleskor/ayarlar#ayar-mac_yayini_acik">Uygulama Ayarları › Videolar</Link>
        </div>
      )}
      {sayfa?.sonHata && <div className="alert alert-error">YouTube&apos;dan son yenileme: {sayfa.sonHata}</div>}

      <div className="card card-pad">
        <div className="card-title" style={{ marginBottom: 10 }}>Yayın ekle</div>
        <div className="stack">
          <div className="field">
            <label className="label" htmlFor="yayin-adres">
              Yayının YouTube bağlantısı
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                id="yayin-adres"
                className="input"
                style={{ flex: 1, minWidth: 220 }}
                value={adres}
                onChange={(e) => {
                  setAdres(e.target.value);
                  setBakis(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && adres.trim() && !mesgul) void getir();
                }}
                placeholder="https://www.youtube.com/watch?v=..."
              />
              <button className="btn btn-primary" disabled={mesgul || !adres.trim()} onClick={() => void getir()}>
                {mesgul && !bakis ? "Bekleyin..." : "Getir"}
              </button>
            </div>
            <div className="hint">Yayında Paylaş &gt; Bağlantıyı kopyala. Henüz başlamamış, duyurulmuş yayın da olur.</div>
          </div>

          {bakis && (
            <>
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <Kapak src={bakis.kapak} />
                <YayinBilgisi y={bakis} />
              </div>
              {bakis.bagliMac && <div className="alert alert-info">Bu yayın şu an {bakis.bagliMac} maçında görünüyor.</div>}
              {!eklenebilir && bakis.turkiyede && (
                <div className="alert alert-error">
                  {bakis.hal === "BITTI" ? "Bu yayın bitmiş." : "Bu bağlantı canlı yayın değil; yayının ya da duyurusunun bağlantısı gerekli."}
                </div>
              )}
              {eklenebilir && (
                <div className="field">
                  <span className="label">Maçı</span>
                  {secili ? (
                    <div className="chips">
                      <span className="chip">
                        {macYazisi(secili)}
                        <button type="button" className="chip-x" aria-label="Maçı değiştir" onClick={() => setSecili(null)}>
                          ×
                        </button>
                      </span>
                    </div>
                  ) : (
                    <>
                      {bakis.adaylar.length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                          {bakis.adaylar.map((m) => (
                            <button key={m.id} type="button" className="btn btn-sm" onClick={() => setSecili(m)}>
                              {macYazisi(m)}
                            </button>
                          ))}
                        </div>
                      )}
                      <MacSecici onSec={setSecili} />
                    </>
                  )}
                </div>
              )}
              {eklenebilir && (
                <div>
                  <button className="btn btn-primary" disabled={mesgul || !secili} onClick={() => void ekle()}>
                    Uygulamada göster
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="card card-pad">
        <div className="card-title" style={{ marginBottom: 10 }}>Onay bekleyen{oneriler.length > 0 ? ` (${oneriler.length})` : ""}</div>
        {sayfa == null ? (
          <div className="muted">Yükleniyor...</div>
        ) : oneriler.length === 0 ? (
          <div className="muted">
            Yok. <Link href="/teleskor/video-kanallari">Video Kanalları</Link>&apos;na eklediğiniz kanalların canlı yayınları kendiliğinden
            buraya düşer.
          </div>
        ) : (
          <div className="stack">
            {oneriler.map((y) => (
              <div key={y.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                <Kapak src={y.kapak} />
                <div style={{ flex: 1, minWidth: 240 }}>
                  <YayinBilgisi y={y} />
                  <MacSatiri y={y} />
                  <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                    {y.macId && (
                      <button className="btn btn-sm btn-primary" disabled={mesgul || !y.turkiyede} onClick={() => onayla(y)}>
                        Onayla
                      </button>
                    )}
                    <button className="btn btn-sm" disabled={mesgul} onClick={() => setMacDegisen(macDegisen === y.id ? null : y.id)}>
                      {macDegisen === y.id ? "Vazgeç" : y.macId ? "Başka maç seç" : "Maçı seç"}
                    </button>
                    <button className="btn btn-sm btn-ghost" disabled={mesgul} onClick={() => kaldir(y)}>
                      Yok say
                    </button>
                  </div>
                  {macDegisen === y.id && (
                    <div style={{ marginTop: 8 }}>
                      <MacSecici onSec={(m) => onayla(y, m)} />
                      <div className="hint">Maça dokununca yayın onaylanır.</div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card card-pad">
        <div className="card-title" style={{ marginBottom: 10 }}>Uygulamada görünen{gorunen.length > 0 ? ` (${gorunen.length})` : ""}</div>
        {gorunen.length === 0 ? (
          <div className="muted">{sayfa == null ? "Yükleniyor..." : "Yok."}</div>
        ) : (
          <div className="stack">
            {gorunen.map((y) => (
              <div key={y.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                <Kapak src={y.kapak} />
                <div style={{ flex: 1, minWidth: 240 }}>
                  <YayinBilgisi y={y} />
                  <MacSatiri y={y} />
                </div>
                <div>
                  <button className="btn btn-sm btn-danger" disabled={mesgul} onClick={() => kaldir(y)}>
                    Kaldır
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {eskiler.length > 0 && (
        <div className="card">
          <div className="card-pad">
            <div className="card-title">Son üç gün</div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Maç</th>
                  <th>Yayın</th>
                  <th>Durum</th>
                </tr>
              </thead>
              <tbody>
                {eskiler.map((y) => (
                  <tr key={y.id}>
                    <td>
                      {y.macAdi ?? "—"}
                      <div className="cell-sub">{tarih(y.macBaslama)}</div>
                    </td>
                    <td>
                      <a href={`https://www.youtube.com/watch?v=${y.videoId}`} target="_blank" rel="noopener noreferrer">
                        {y.baslik || y.videoId}
                      </a>
                      <div className="cell-sub">{y.kanal}</div>
                    </td>
                    <td>{y.karar === "KALDIRILDI" ? "Kaldırıldı" : (HAL[y.hal]?.ad ?? y.hal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
