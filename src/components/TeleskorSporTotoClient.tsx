"use client";

import { useCallback, useEffect, useState } from "react";
import MacSecici from "@/components/MacSecici";
import {
  apiTeleskorUygulamaAyariKaydet,
  apiToto,
  apiTotoEkle,
  apiTotoGizle,
  apiTotoMac,
  apiTotoYenile,
  ApiError,
} from "@/lib/api-client";
import { tarih } from "@/lib/mac-yazisi";
import type { TotoHaftasi, TotoMaci, TotoSayfasi } from "@/lib/types";

/**
 * SPOR TOTO (Teleskor V136). Liste, sonuçlar ve ikramiyeler resmî siteden kendiliğinden gelir; bu sayfa denetlemek,
 * bulunamayan maçı bağlamak ve resmî siteye ulaşılamazsa listeyi yapıştırmak için.
 */

const DURUM: Record<TotoHaftasi["durum"], { ad: string; sinif: string }> = {
  ACIK: { ad: "Oynanıyor", sinif: "badge badge-published" },
  KAPANDI: { ad: "Kapandı, maçlar sürüyor", sinif: "badge badge-scheduled" },
  SONUCLANDI: { ad: "Sonuçlandı", sinif: "badge badge-draft" },
};
const KAYNAK: Record<string, string> = { ORAN: "bahis oranı", MODEL: "bizim modelimiz", ORTALAMA: "genel ortalama" };
const TAZELEME_MS = 30_000;
const hataMetni = (e: unknown) => (e instanceof ApiError ? e.message : "Beklenmeyen bir hata oluştu.");
const para = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " TL";
const gunu = (s: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date(s));

function MacSatiri({
  m,
  mesgul,
  onDegis,
}: {
  m: TotoMaci;
  mesgul: boolean;
  onDegis: (d: { macId?: number; sonuc?: string; noter?: boolean }) => void;
}) {
  const [secim, setSecim] = useState(false);
  return (
    <tr>
      <td>{m.sira}</td>
      <td>
        <b>
          {m.ev} - {m.dep}
        </b>
        <div className="cell-sub">{tarih(m.baslama)}</div>
      </td>
      <td style={{ minWidth: 220 }}>
        {m.macId ? (
          (m.macAdi ?? `Maç ${m.macId}`)
        ) : (
          <span style={{ color: "var(--danger)" }}>Bulunamadı</span>
        )}{" "}
        <button type="button" className="btn btn-sm btn-ghost" disabled={mesgul} onClick={() => setSecim(!secim)}>
          {secim ? "Vazgeç" : m.macId ? "Değiştir" : "Maçı seç"}
        </button>
        {secim && (
          <div style={{ marginTop: 6 }}>
            <MacSecici
              spor="FOOTBALL"
              ilkGun={gunu(m.baslama)}
              onSec={(x) => {
                setSecim(false);
                onDegis({ macId: x.id });
              }}
            />
          </div>
        )}
      </td>
      <td style={{ whiteSpace: "nowrap" }}>
        {m.ihtimal ? `%${m.ihtimal[0]} · %${m.ihtimal[1]} · %${m.ihtimal[2]}` : "—"}
        <div className="cell-sub">{m.kaynak ? KAYNAK[m.kaynak] : ""}</div>
      </td>
      <td>
        <select
          className="input"
          style={{ minWidth: 110 }}
          aria-label={`${m.sira}. maçın sonucu`}
          disabled={mesgul}
          value={m.sonuc ? m.sonuc + (m.noter ? "n" : "") : ""}
          onChange={(e) => onDegis({ sonuc: e.target.value.slice(0, 1), noter: e.target.value.endsWith("n") })}
        >
          <option value="">Belli değil</option>
          {["1", "0", "2"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
          {["1", "0", "2"].map((s) => (
            <option key={s + "n"} value={s + "n"}>
              {s} (noter)
            </option>
          ))}
        </select>
      </td>
    </tr>
  );
}

function Hafta({
  h,
  acik,
  mesgul,
  yap,
}: {
  h: TotoHaftasi;
  acik: boolean;
  mesgul: boolean;
  yap: (is: () => Promise<unknown>, mesaj: string) => Promise<boolean>;
}) {
  const [gor, setGor] = useState(acik);
  const d = DURUM[h.durum];
  const eksik = h.maclar.filter((m) => !m.macId).length;
  return (
    <div className="card">
      <div className="card-pad">
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <div className="card-title">{h.ad}</div>
          <span className={d.sinif}>{d.ad}</span>
          {h.gizli && <span className="badge badge-draft">Gizli</span>}
          {h.resmiId == null && <span className="badge badge-scheduled">Elle eklendi</span>}
          <span style={{ flex: 1 }} />
          <button
            className="btn btn-sm"
            disabled={mesgul}
            onClick={() =>
              void yap(() => apiTotoGizle(h.id, !h.gizli), h.gizli ? `${h.ad} uygulamada görünüyor.` : `${h.ad} gizlendi.`)
            }
          >
            {h.gizli ? "Göster" : "Gizle"}
          </button>
          <button className="btn btn-sm" aria-expanded={gor} onClick={() => setGor(!gor)}>
            {gor ? "Kapat" : "Maçlar"}
          </button>
        </div>
        <div className="muted" style={{ marginTop: 6 }}>
          Kapanış {tarih(h.kapanis)} · {h.kisi} kullanıcı {h.kupon} kupon kaydetti
          {eksik > 0 && (
            <b style={{ color: "var(--danger)" }}> · {eksik} maç fikstürümüzde bulunamadı</b>
          )}
        </div>
        {h.oneriler.length > 0 && (
          <div style={{ marginTop: 6 }}>
            Önerdiğimiz kuponlar:{" "}
            {h.oneriler
              .map(
                (o) =>
                  `${o.kolon} kolon ` +
                  (o.dogru != null
                    ? `${o.dogru} doğru${o.odul ? ` (${para(o.odul)})` : ""}`
                    : `12 ve üstü %${o.ihtimal.toLocaleString("tr-TR")}`),
              )
              .join(" · ")}
          </div>
        )}
        {Object.keys(h.oduller).length > 0 && (
          <div className="muted" style={{ marginTop: 6 }}>
            {["15", "14", "13", "12"]
              .filter((k) => h.oduller[k])
              .map((k) =>
                h.oduller[k].kisi > 0
                  ? `${k} bilen ${h.oduller[k].kisi.toLocaleString("tr-TR")} (${para(h.oduller[k].tl)})`
                  : `${k} bilen yok, devretti`,
              )
              .join(" · ")}
          </div>
        )}
      </div>
      {gor && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Resmî liste</th>
                <th>Bizdeki maç</th>
                <th>1 · 0 · 2</th>
                <th>Sonuç</th>
              </tr>
            </thead>
            <tbody>
              {h.maclar.map((m) => (
                <MacSatiri
                  key={m.sira}
                  m={m}
                  mesgul={mesgul}
                  onDegis={(x) =>
                    void yap(() => apiTotoMac(h.id, m.sira, x), `${m.sira}. maç: ${m.ev} - ${m.dep} güncellendi.`)
                  }
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function TeleskorSporTotoClient() {
  const [sayfa, setSayfa] = useState<TotoSayfasi | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [elle, setElle] = useState(false);
  const [ad, setAd] = useState("");
  const [metin, setMetin] = useState("");

  const yukle = useCallback(
    () =>
      apiToto()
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

  async function ekle() {
    if (await yap(() => apiTotoEkle(ad.trim(), metin), `${ad.trim()} eklendi; maçlar birazdan bulunur.`)) {
      setElle(false);
      setAd("");
      setMetin("");
    }
  }

  /** Bütün modül: `spor_toto_acik` ayarı (Uygulama Ayarları'ndakinin aynısı). */
  function acKapa(ac: boolean) {
    if (!ac && !window.confirm("Spor Toto uygulamada kapatılsın mı? Girişleri kalkar; kayıtlı kuponlar silinmez.")) return;
    void yap(
      () =>
        apiTeleskorUygulamaAyariKaydet("spor_toto_acik", {
          deger: String(ac),
          reason: ac ? "Spor Toto sayfasından açıldı" : "Spor Toto sayfasından kapatıldı",
        }),
      ac ? "Spor Toto açıldı." : "Spor Toto kapatıldı; uygulamada en geç bir dakika içinde kalkar.",
    );
  }

  return (
    <div className="stack">
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <h1 className="page-title">Spor Toto</h1>
          <div className="muted">
            Haftanın 15 maçı, sonuçları ve ikramiyeleri resmî siteden kendiliğinden gelir; bir şey yapmanız gerekmez. Kırmızı
            &quot;Bulunamadı&quot; yazan maçı seçin, yoksa kuponda ihtimali ortalamayla hesaplanır.
            {sayfa?.sonOkuma ? ` Son okuma ${tarih(sayfa.sonOkuma)}.` : ""} Kolon ücreti Uygulama Ayarları &gt; Spor
            Toto&apos;dan değişir.
          </div>
        </div>
        {sayfa && (
          <button
            className={sayfa.acik ? "btn btn-danger" : "btn btn-primary"}
            disabled={mesgul}
            onClick={() => acKapa(!sayfa.acik)}
          >
            {sayfa.acik ? "Spor Toto'yu kapat" : "Spor Toto'yu aç"}
          </button>
        )}
        <button
          className="btn"
          disabled={mesgul || !sayfa?.acik}
          onClick={() => void yap(apiTotoYenile, "Resmî liste yeniden okunuyor; birkaç saniye sonra güncellenir.")}
        >
          Şimdi yenile
        </button>
        <button className="btn" disabled={mesgul} aria-expanded={elle} onClick={() => setElle(!elle)}>
          Listeyi elle ekle
        </button>
      </div>

      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}
      {sayfa && !sayfa.acik && (
        <div className="alert alert-error">
          Spor Toto kapalı; liste okunmuyor, uygulamada görünmüyor. Kayıtlı kuponlar duruyor.
        </div>
      )}
      {sayfa?.sonHata && (
        <div className="alert alert-error">
          Resmî siteye ulaşılamıyor ({sayfa.sonHata}). 10 dakikada bir yeniden denenir; yeni hafta başladıysa listeyi elle ekleyin.
        </div>
      )}

      {elle && (
        <div className="card card-pad">
          <div className="stack">
            <div className="field">
              <label className="label" htmlFor="toto-ad">
                Listenin adı
              </label>
              <input id="toto-ad" className="input" value={ad} onChange={(e) => setAd(e.target.value)} placeholder="26. Oyun Programı" />
            </div>
            <div className="field">
              <label className="label" htmlFor="toto-metin">
                15 maç, her satırda bir maç
              </label>
              <textarea
                id="toto-metin"
                className="input"
                rows={15}
                value={metin}
                onChange={(e) => setMetin(e.target.value)}
                placeholder={"1. Hull City - Leeds United 29.12.2026 22:30\n2. Tottenham - Brighton 29.12.2026 22:30"}
              />
              <div className="hint">
                Sıra kupondaki sırayla aynı olmalı. Resmî site düzelince aynı hafta kendiliğinden resmî listeye bağlanır.
              </div>
            </div>
            <div>
              <button className="btn btn-primary" disabled={mesgul || !ad.trim() || !metin.trim()} onClick={() => void ekle()}>
                Ekle
              </button>
            </div>
          </div>
        </div>
      )}

      {sayfa == null ? (
        <div className="card card-pad muted">Yükleniyor...</div>
      ) : sayfa.haftalar.length === 0 ? (
        <div className="card card-pad muted">Henüz liste yok. Sunucu açıldıktan sonra ilk okuma bir dakika sürer.</div>
      ) : (
        sayfa.haftalar.map((h, i) => <Hafta key={h.id} h={h} acik={i === 0} mesgul={mesgul} yap={yap} />)
      )}
    </div>
  );
}
