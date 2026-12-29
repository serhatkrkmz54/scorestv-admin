"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  apiKadroTakimAra,
  apiVideoKanaliEkle,
  apiVideoKanaliGuncelle,
  apiVideoKanaliSil,
  apiVideoKanaliSirala,
  apiVideoKanallari,
  apiVideoKarari,
  apiVideolar,
  apiVideoTara,
  ApiError,
} from "@/lib/api-client";
import type { KadroTakimBulgusu, VideoKanali, VideoKanalSayfasi, VideoSatiri, VideoSuzgeci } from "@/lib/types";

/**
 * VİDEO KANALLARI (Teleskor V131) — uygulamanın Akış › Videolar sekmesi.
 *
 * Kanal eklenince sunucu YouTube'dan adını, logosunu ve son videolarını alır;
 * dikey ve kısa olanlar uygulamada görünür. Kural sunucuda; burada elenen
 * videonun sebebi yazılır ve tek tek "Göster" / "Gizle" denebilir.
 */

/** Teleskor `VideoKurali.Elenme` ile aynı kodlar. */
const ELENME: Record<string, string> = {
  YATAY: "Yatay video",
  UZUN: "Çok uzun",
  HENUZ_HAZIR_DEGIL: "YouTube henüz işliyor",
  GOMULEMEZ: "Sahibi kapatmış",
  HERKESE_ACIK_DEGIL: "Herkese açık değil",
  CANLI: "Canlı yayın",
  BOLGE: "Türkiye'de izlenemiyor",
  YAS_SINIRI: "Yaş sınırlı",
  COCUK: "Çocuklara yönelik işaretli",
};
/** Kendiliğinden anlaşılmayan sebebin açıklaması (etiketin altında). */
const ACIKLAMA: Record<string, string> = {
  CANLI: "Maç yayınıysa Maç Yayınları sayfasına düşer.",
  HENUZ_HAZIR_DEGIL: "Birazdan kendiliğinden yeniden bakılır.",
  GOMULEMEZ: "Kanal bu videonun başka uygulamada oynatılmasına izin vermiyor.",
  YAS_SINIRI: "YouTube bunu yalnız kendi uygulamasında açıyor.",
  COCUK: "YouTube'un çocuk içeriği kuralları yüzünden gösterilmiyor.",
};
/** Sunucu yalnız bu ikisinde "Göster"i kabul eder; öbürleri uygulamada açılmaz. */
const GOSTERILEBILIR = new Set(["YATAY", "UZUN"]);

const SUZGECLER: { kod: VideoSuzgeci; ad: string }[] = [
  { kod: "GORUNEN", ad: "Uygulamada görünen" },
  { kod: "ELENEN", ad: "Elenen" },
  { kod: "GIZLENEN", ad: "Gizlenen" },
];

const sayi = (n: number) => n.toLocaleString("tr-TR");
const hataMetni = (e: unknown) => (e instanceof ApiError ? e.message : "Beklenmeyen bir hata oluştu.");

function tarih(s?: string | null): string {
  const d = new Date(s ?? "");
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function sure(sn?: number | null): string {
  return sn ? `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, "0")}` : "";
}

/** Takım seçici: yazınca arar, seçilince adı kalır. */
function TakimSecici({
  secili,
  onSec,
}: {
  secili: { id: number; ad: string } | null;
  onSec: (t: { id: number; ad: string } | null) => void;
}) {
  const [q, setQ] = useState("");
  const [bulunan, setBulunan] = useState<KadroTakimBulgusu[]>([]);

  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) return;
    let iptal = false;
    const z = setTimeout(() => {
      apiKadroTakimAra(t)
        .then((l) => {
          if (!iptal) setBulunan(l);
        })
        .catch(() => {
          if (!iptal) setBulunan([]);
        });
    }, 300);
    return () => {
      iptal = true;
      clearTimeout(z);
    };
  }, [q]);

  if (secili) {
    return (
      <div className="chips">
        <span className="chip">
          {secili.ad}
          <button type="button" className="chip-x" aria-label="Takımı kaldır" onClick={() => onSec(null)}>
            ×
          </button>
        </span>
      </div>
    );
  }
  return (
    <div>
      <input
        className="input"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          if (e.target.value.trim().length < 2) setBulunan([]);
        }}
        placeholder="Takım ara (isteğe bağlı)"
        aria-label="Takım ara"
      />
      {bulunan.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
          {bulunan.slice(0, 8).map((t) => (
            <button
              key={t.id}
              type="button"
              className="btn btn-sm"
              onClick={() => {
                onSec({ id: t.id, ad: t.ad ?? t.adEn ?? `#${t.id}` });
                setQ("");
                setBulunan([]);
              }}
            >
              {t.ad ?? t.adEn}
              {t.ulke ? ` · ${t.ulke}` : ""}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TeleskorVideoKanallariClient() {
  const [sayfa, setSayfa] = useState<VideoKanalSayfasi | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [adres, setAdres] = useState("");
  const [takim, setTakim] = useState<{ id: number; ad: string } | null>(null);
  const [yalnizYayin, setYalnizYayin] = useState(false);
  const [takimDuzenlenen, setTakimDuzenlenen] = useState<number | null>(null);

  const [suzgec, setSuzgec] = useState<VideoSuzgeci>("GORUNEN");
  const [kanal, setKanal] = useState<number | null>(null);
  const [videolar, setVideolar] = useState<VideoSatiri[] | null>(null);
  const [devam, setDevam] = useState(false);
  const [surum, setSurum] = useState(0);

  const yukle = useCallback(
    () =>
      apiVideoKanallari()
        .then((s) => {
          setSayfa(s);
          setHata(null);
        })
        .catch((e) => setHata(hataMetni(e))),
    [],
  );

  useEffect(() => {
    void yukle();
  }, [yukle]);

  // Süzgeç hızlı değişince geç gelen eski yanıt yenisini ezmesin.
  useEffect(() => {
    let iptal = false;
    apiVideolar({ suzgec, kanal: kanal ?? undefined })
      .then((s) => {
        if (iptal) return;
        setVideolar(s.videolar);
        setDevam(s.devam);
      })
      .catch((e) => {
        if (!iptal) setHata(hataMetni(e));
      });
    return () => {
      iptal = true;
    };
  }, [suzgec, kanal, surum]);

  /** Eklenen/taranan kanalın videoları arka planda gelir: birkaç saniye sonra yeniden okunur. */
  function birazSonraTazele() {
    for (const ms of [2500, 7000]) {
      setTimeout(() => {
        void yukle();
        setSurum((s) => s + 1);
      }, ms);
    }
  }

  async function yap(is: () => Promise<unknown>, mesaj: string): Promise<boolean> {
    setMesgul(true);
    setHata(null);
    setBilgi(null);
    try {
      await is();
      setBilgi(mesaj);
      await yukle();
      setSurum((s) => s + 1);
      return true;
    } catch (e) {
      setHata(hataMetni(e));
      return false;
    } finally {
      setMesgul(false);
    }
  }

  async function ekle() {
    const tamam = await yap(
      () => apiVideoKanaliEkle({ adres: adres.trim(), takimId: takim?.id, takimAdi: takim?.ad, yalnizYayin }),
      "Kanal eklendi, videoları alınıyor.",
    );
    if (tamam) {
      setAdres("");
      setTakim(null);
      setYalnizYayin(false);
      birazSonraTazele();
    }
  }

  function tasi(i: number, yon: -1 | 1) {
    if (!sayfa) return;
    const l = [...sayfa.kanallar];
    [l[i], l[i + yon]] = [l[i + yon], l[i]];
    setSayfa({ ...sayfa, kanallar: l });
    void yap(() => apiVideoKanaliSirala(l.map((k) => k.id)), "Sıra kaydedildi.");
  }

  function sil(k: VideoKanali) {
    if (!window.confirm(`${k.ad} listeden silinsin mi? Videoları da uygulamadan kalkar.`)) return;
    void yap(() => apiVideoKanaliSil(k.id), `${k.ad} silindi.`).then((t) => {
      if (t && kanal === k.id) setKanal(null);
    });
  }

  function dahaGetir() {
    const son = videolar?.at(-1);
    if (!son) return;
    setMesgul(true);
    apiVideolar({ suzgec, kanal: kanal ?? undefined, oncesi: son.zaman, oncesiId: son.sira })
      .then((s) => {
        setVideolar((e) => [...(e ?? []), ...s.videolar]);
        setDevam(s.devam);
      })
      .catch((e) => setHata(hataMetni(e)))
      .finally(() => setMesgul(false));
  }

  function karar(v: VideoSatiri, k: "GIZLE" | "GOSTER" | null) {
    void yap(
      () => apiVideoKarari(v.id, k),
      k === "GIZLE" ? "Video gizlendi." : k === "GOSTER" ? "Video gösteriliyor." : "Video kurala döndü.",
    );
  }

  const d = sayfa?.durum;
  const kanallar = sayfa?.kanallar ?? [];

  return (
    <div className="stack">
      <div className="spread">
        <div>
          <h1 className="page-title">Video Kanalları</h1>
          <div className="muted">
            Uygulamada Akış › Videolar sekmesi. Eklediğiniz YouTube kanallarının kısa, dikey videoları kendiliğinden gelir.
            Canlı yayınları <Link href="/teleskor/mac-yayinlari">Maç Yayınları</Link>&apos;na düşer. Süre sınırı ve aç/kapa: <Link href="/teleskor/ayarlar#ayar-video_acik">Uygulama Ayarları › Videolar</Link>.
          </div>
        </div>
        <button
          className="btn"
          disabled={mesgul || !d?.anahtarVar || kanallar.length === 0}
          onClick={() =>
            void yap(apiVideoTara, "Kanallar taranıyor.").then((t) => {
              if (t) birazSonraTazele();
            })
          }
        >
          Şimdi tara
        </button>
      </div>

      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}
      {d && !d.anahtarVar && (
        <div className="alert alert-error">
          Sunucuda YouTube anahtarı yok; kanal eklenemez. Kurulum: teleskor-backend <code>docs/VIDEO-KURULUM.md</code>.
        </div>
      )}
      {d?.sonHata && <div className="alert alert-error">Son tarama: {d.sonHata}</div>}
      {d && (
        <div className="card card-pad muted">
          {d.uygulamada
            ? "Sekme uygulamada görünüyor."
            : !d.acik
              ? "Sekme panelden kapalı."
              : "Sekme uygulamada görünmüyor: gösterilecek video yok."}{" "}
          Her kanal {d.taramaDk} dakikada bir taranır, {d.enUzunSn} saniyeden uzun ve {d.saklamaGun} günden eski videolar
          alınmaz. Bugünkü istek: {sayi(d.bugunkuIstek)} / {sayi(d.istekTavani)}. Son tarama: {tarih(d.sonTur)}.
        </div>
      )}

      <div className="card card-pad">
        <div className="card-title">Kanal ekle</div>
        <div className="stack">
          <div className="field">
            <label className="label" htmlFor="video-adres">
              Kanalın adresi
            </label>
            <input
              id="video-adres"
              className="input"
              value={adres}
              onChange={(e) => setAdres(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && adres.trim() && !mesgul) void ekle();
              }}
              placeholder="https://www.youtube.com/@uefa ya da @uefa"
            />
          </div>
          <div className="field">
            <span className="label">Kulüp kanalıysa takımı</span>
            <TakimSecici secili={takim} onSec={setTakim} />
            <div className="hint">Takımı favorileyen kullanıcıya bu kanalın videoları önce gösterilir.</div>
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" checked={yalnizYayin} onChange={(e) => setYalnizYayin(e.target.checked)} />
            Yalnız maç yayınları için (kısa videoları gösterilmez)
          </label>
          <div>
            <button className="btn btn-primary" disabled={mesgul || !adres.trim()} onClick={() => void ekle()}>
              {mesgul ? "Bekleyin..." : "Ekle"}
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-pad">
          <div className="card-title">Kanallar</div>
        </div>
        {sayfa == null ? (
          <div className="card-pad muted">Yükleniyor...</div>
        ) : kanallar.length === 0 ? (
          <div className="card-pad muted">Henüz kanal yok.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sıra</th>
                  <th>Kanal</th>
                  <th>Takım</th>
                  <th style={{ textAlign: "right" }}>Görünen</th>
                  <th style={{ textAlign: "right" }}>Elenen</th>
                  <th>Son video</th>
                  <th>Açık</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {kanallar.map((k, i) => (
                  <tr key={k.id} className={k.acik ? "" : "row-muted"}>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <button className="btn btn-sm btn-ghost" disabled={mesgul || i === 0} aria-label={`${k.ad} yukarı`} onClick={() => tasi(i, -1)}>
                        ↑
                      </button>
                      <button className="btn btn-sm btn-ghost" disabled={mesgul || i === kanallar.length - 1} aria-label={`${k.ad} aşağı`} onClick={() => tasi(i, 1)}>
                        ↓
                      </button>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        {k.logo && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={k.logo} alt="" width={36} height={36} style={{ borderRadius: "50%", objectFit: "cover" }} referrerPolicy="no-referrer" />
                        )}
                        <div>
                          <a href={`https://www.youtube.com/channel/${k.youtubeId}`} target="_blank" rel="noopener noreferrer">
                            <b>{k.ad}</b>
                          </a>
                          <div className="cell-sub">{k.kullaniciAdi ?? k.youtubeId}</div>
                          {k.yalnizYayin != null && (
                            <button
                              className="btn btn-sm btn-ghost"
                              disabled={mesgul}
                              title="Değiştirmek için dokunun"
                              onClick={() =>
                                void yap(
                                  () =>
                                    apiVideoKanaliGuncelle(k.id, {
                                      acik: k.acik,
                                      takimId: k.takimId ?? null,
                                      takimAdi: k.takimAdi ?? null,
                                      yalnizYayin: !k.yalnizYayin,
                                    }),
                                  k.yalnizYayin ? `${k.ad}: kısa videoları da gösteriliyor.` : `${k.ad}: yalnız maç yayınları.`,
                                )
                              }
                            >
                              {k.yalnizYayin ? "Yalnız maç yayınları" : "Kısa videolar ve maç yayınları"}
                            </button>
                          )}
                          {k.hata && <div className="cell-sub" style={{ color: "var(--danger)" }}>{k.hata}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={{ minWidth: 150 }}>
                      {takimDuzenlenen === k.id ? (
                        <TakimSecici
                          secili={k.takimId ? { id: k.takimId, ad: k.takimAdi ?? `#${k.takimId}` } : null}
                          onSec={(t) => {
                            setTakimDuzenlenen(null);
                            void yap(
                              () => apiVideoKanaliGuncelle(k.id, { acik: k.acik, takimId: t?.id ?? null, takimAdi: t?.ad ?? null }),
                              t ? "Takım kaydedildi." : "Takım kaldırıldı.",
                            );
                          }}
                        />
                      ) : (
                        <button className="btn btn-sm btn-ghost" disabled={mesgul} onClick={() => setTakimDuzenlenen(k.id)}>
                          {k.takimAdi ?? "Takım seç"}
                        </button>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>{sayi(k.gorunen)}</td>
                    <td style={{ textAlign: "right" }}>{sayi(k.elenen)}</td>
                    <td>{tarih(k.sonVideo)}</td>
                    <td>
                      <label className="switch" title={k.acik ? "Açık" : "Kapalı"}>
                        <input
                          type="checkbox"
                          checked={k.acik}
                          disabled={mesgul}
                          aria-label={`${k.ad} açık`}
                          onChange={() =>
                            void yap(
                              () => apiVideoKanaliGuncelle(k.id, { acik: !k.acik, takimId: k.takimId ?? null, takimAdi: k.takimAdi ?? null }),
                              k.acik ? `${k.ad} kapatıldı.` : `${k.ad} açıldı.`,
                            )
                          }
                        />
                        <span className="slider" />
                      </label>
                    </td>
                    <td>
                      <button className="btn btn-sm btn-danger" disabled={mesgul} onClick={() => sil(k)}>
                        Sil
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card card-pad">
        <div className="spread">
          <div className="tabs" role="tablist">
            {SUZGECLER.map((s) => (
              <button
                key={s.kod}
                role="tab"
                aria-selected={suzgec === s.kod}
                className={`tab${suzgec === s.kod ? " active" : ""}`}
                onClick={() => {
                  setSuzgec(s.kod);
                  setVideolar(null);
                }}
              >
                {s.ad}
              </button>
            ))}
          </div>
          <select
            className="input"
            style={{ maxWidth: 260 }}
            aria-label="Kanal süzgeci"
            value={kanal ?? ""}
            onChange={(e) => {
              setKanal(e.target.value ? Number(e.target.value) : null);
              setVideolar(null);
            }}
          >
            <option value="">Bütün kanallar</option>
            {kanallar.map((k) => (
              <option key={k.id} value={k.id}>
                {k.ad}
              </option>
            ))}
          </select>
        </div>
        {suzgec === "ELENEN" && d && (
          <div className="muted" style={{ marginTop: 12 }}>
            Kanalın bütün yeni videolarına bakılır; uygulamaya yalnız dikey ve en çok{" "}
            {d.enUzunSn % 60 === 0 ? `${d.enUzunSn / 60} dakikalık` : `${d.enUzunSn} saniyelik`} olanlar girer. Maç özeti, röportaj
            gibi yatay videoların burada olması normal. Yatay ya da uzun bir videoyu yine de istiyorsanız <b>Göster</b> deyin.
          </div>
        )}
        {videolar == null ? (
          <div className="muted">Yükleniyor...</div>
        ) : videolar.length === 0 ? (
          <div className="muted">Bu listede video yok.</div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 14, marginTop: 12 }}>
            {videolar.map((v) => (
              <div key={v.id} data-video={v.id}>
                <a href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noopener noreferrer" title="YouTube'da aç">
                  {v.kapak ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={v.kapak}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      style={{
                        width: "100%",
                        aspectRatio: "9 / 16",
                        // Yatay videonun kapağı kırpılmaz: dikey gibi görünmesin.
                        objectFit: v.elenme === "YATAY" ? "contain" : "cover",
                        borderRadius: 8,
                        background: "var(--border)",
                      }}
                    />
                  ) : (
                    <div style={{ width: "100%", aspectRatio: "9 / 16", borderRadius: 8, background: "var(--border)" }} />
                  )}
                </a>
                {v.elenme && v.gorunur && (
                  <div style={{ marginTop: 6 }}>
                    <span className="badge badge-published">Elle gösterildi</span>
                  </div>
                )}
                {v.elenme && !v.gorunur && (
                  <div style={{ marginTop: 6 }}>
                    <span className="badge badge-scheduled">
                      {ELENME[v.elenme] ?? v.elenme}
                      {v.elenme === "UZUN" && v.sure ? `: ${sure(v.sure)}` : ""}
                    </span>
                    {ACIKLAMA[v.elenme] && (
                      <div className="cell-sub" style={{ marginTop: 4 }}>
                        {ACIKLAMA[v.elenme]}
                      </div>
                    )}
                  </div>
                )}
                <div style={{ fontWeight: 600, fontSize: 13, marginTop: 6 }}>{v.baslik}</div>
                <div className="cell-sub">
                  {v.kanalAdi} · {tarih(v.zaman)}
                </div>
                <div className="cell-sub">
                  {[sure(v.sure), v.izlenme != null ? `${sayi(v.izlenme)} izlenme` : ""].filter(Boolean).join(" · ")}
                </div>
                <div style={{ marginTop: 6 }}>
                  {v.gorunur ? (
                    <button className="btn btn-sm" disabled={mesgul} onClick={() => karar(v, "GIZLE")}>
                      Gizle
                    </button>
                  ) : v.karar === "GIZLE" ? (
                    <button className="btn btn-sm" disabled={mesgul} onClick={() => karar(v, null)}>
                      Gizlemeyi kaldır
                    </button>
                  ) : v.elenme && GOSTERILEBILIR.has(v.elenme) ? (
                    <button className="btn btn-sm" disabled={mesgul} onClick={() => karar(v, "GOSTER")}>
                      Göster
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
        {devam && (
          <div style={{ marginTop: 14 }}>
            <button className="btn" disabled={mesgul} onClick={dahaGetir}>
              Daha fazla
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
