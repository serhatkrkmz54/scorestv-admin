"use client";

import { useEffect, useState } from "react";
import {
  apiPremiumAnket,
  apiPremiumAnketDurum,
  apiPremiumAnketKaydet,
  apiPremiumAnketSil,
  apiPremiumAnketYorumSil,
  apiPremiumAnketler,
} from "@/lib/api-client";
import type { PremiumAnket, PremiumAnketDurumu, PremiumAnketListesi } from "@/lib/types";
import { useEscIleKapat } from "@/lib/esc-kapat";
import TeleskorOnayModal from "../TeleskorOnayModal";
import TeleskorAyarlarClient from "../TeleskorAyarlarClient";
import { hataMetni, okumaHatasi, sayi, tarih } from "./ortak";

/**
 * PREMIUM ANKETLERİ (api-1 V109, `/admin/premium/anketler`).
 *
 * <p>Panel soru ve seçenekleri yazar (taslak), yayımlar, kapatır ya da yeniden
 * açar; Premium üyeler Premium merkezinde oy verir (anket açıkken
 * değiştirebilir), anket izin veriyorsa kısa yorum yazar. Sonuç ve yorumlar
 * ayrıntı penceresinde (sonucu üyelere gizli ankette de). Oy verilmiş ankette
 * seçenekler ve seçim biçimi değiştirilemez (api-1 409). Her yazma gerekçe
 * ister ve denetime `PREMIUM_ANKET_YONETILDI` olarak geçer.
 */
const DURUM: Record<string, { sinif: string; ad: string }> = {
  TASLAK: { sinif: "badge badge-draft", ad: "Taslak" },
  YAYINDA: { sinif: "badge badge-published", ad: "Yayında" },
  KAPALI: { sinif: "badge badge-archived", ad: "Kapalı" },
};

function durumRozeti(a: PremiumAnket) {
  if (a.durum === "YAYINDA" && !a.acik) return <span className="badge badge-scheduled">Süresi doldu</span>;
  const d = DURUM[a.durum] ?? { sinif: "badge", ad: a.durum };
  return <span className={d.sinif}>{d.ad}</span>;
}

export default function AnketlerSekmesi() {
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<PremiumAnketListesi | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [form, setForm] = useState<{ anket: PremiumAnket | null } | null>(null);
  const [secili, setSecili] = useState<number | null>(null);

  useEffect(() => {
    let iptal = false;
    apiPremiumAnketler().then(
      (v) => {
        if (iptal) return;
        setVeri(v);
        setHata(null);
      },
      (e) => {
        if (!iptal) setHata(okumaHatasi(e, "Premium anketleri", "V109"));
      },
    );
    return () => {
      iptal = true;
    };
  }, [surum]);

  const yenile = () => setSurum((x) => x + 1);

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <TeleskorAyarlarClient anahtarlar={["premium_anket_acik"]} baslik="Premium anketleri" />
      {hata && <div className="alert alert-error">{hata}</div>}
      {veri && !veri.acik && (
        <div className="alert alert-warning">Anketler panelde kapalı: üyeler anket görmüyor, oy veremiyor.</div>
      )}
      <div className="card card-pad">
        <div className="spread" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
          <div className="card-title" style={{ margin: 0 }}>
            Anketler
          </div>
          <div style={{ display: "inline-flex", gap: 6 }}>
            <button className="btn btn-primary btn-sm" onClick={() => setForm({ anket: null })}>
              Yeni anket
            </button>
            <button className="btn btn-ghost btn-sm" onClick={yenile}>
              Yenile
            </button>
          </div>
        </div>
        <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>
          Anket Premium merkezinde yalnız üyelere görünür. Üye oyunu anket açıkken değiştirebilir; sonuç (açıksa) oy
          verdikten ya da anket bittikten sonra görünür. Biten anket 30 gün listede kalır.
        </div>
        {!veri ? (
          !hata && <div className="muted">Yükleniyor…</div>
        ) : veri.anketler.length === 0 ? (
          <div className="muted">Henüz anket yok. &quot;Yeni anket&quot; ile başla.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Soru</th>
                  <th>Durum</th>
                  <th style={{ textAlign: "right" }}>Oy</th>
                  <th style={{ textAlign: "right" }}>Yorum</th>
                  <th>Bitiş</th>
                  <th>Oluşturma</th>
                </tr>
              </thead>
              <tbody>
                {veri.anketler.map((a) => (
                  <tr key={a.id} style={{ cursor: "pointer" }} onClick={() => setSecili(a.id)}>
                    <td style={{ minWidth: 220 }}>
                      {a.soru}
                      <div className="cell-sub">
                        {a.secenekler.length} seçenek · {a.coklu ? `çoklu${a.enCok ? ` (en çok ${a.enCok})` : ""}` : "tek"}{" "}
                        seçim{a.yorumAcik ? " · yorum açık" : ""}
                        {a.sonucGorunur ? "" : " · sonuç gizli"}
                      </div>
                    </td>
                    <td>{durumRozeti(a)}</td>
                    <td style={{ textAlign: "right" }}>{sayi(a.oyVeren ?? 0)}</td>
                    <td style={{ textAlign: "right" }}>{sayi(a.yorumSayisi ?? 0)}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{a.bitis ? tarih(a.bitis) : "elle"}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{tarih(a.olusturma)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {form && (
        <AnketFormu
          anket={form.anket}
          onKapat={() => setForm(null)}
          onKaydedildi={(a) => {
            setForm(null);
            yenile();
            setSecili(a.id);
          }}
        />
      )}
      {secili != null && !form && (
        <AnketAyrintisi
          id={secili}
          onKapat={() => setSecili(null)}
          onDegisti={yenile}
          onSilindi={() => {
            setSecili(null);
            yenile();
          }}
          onDuzenle={(a) => setForm({ anket: a })}
        />
      )}
    </div>
  );
}

type Islem =
  | { tur: "DURUM"; durum: PremiumAnketDurumu; baslik: string; uyari: string }
  | { tur: "SIL" }
  | { tur: "YORUM"; userId: number; kim: string };

function AnketAyrintisi({
  id,
  onKapat,
  onDegisti,
  onSilindi,
  onDuzenle,
}: {
  id: number;
  onKapat: () => void;
  onDegisti: () => void;
  onSilindi: () => void;
  onDuzenle: (a: PremiumAnket) => void;
}) {
  const pencere = useEscIleKapat(onKapat);
  const [surum, setSurum] = useState(0);
  const [d, setD] = useState<PremiumAnket | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [islem, setIslem] = useState<Islem | null>(null);

  useEffect(() => {
    let iptal = false;
    apiPremiumAnket(id).then(
      (a) => {
        if (!iptal) {
          setD(a);
          setHata(null);
        }
      },
      (e) => {
        if (!iptal) setHata(hataMetni(e));
      },
    );
    return () => {
      iptal = true;
    };
  }, [id, surum]);

  async function uygula(gerekce: string) {
    if (!islem) return;
    if (islem.tur === "DURUM") await apiPremiumAnketDurum(id, islem.durum, gerekce);
    else if (islem.tur === "SIL") {
      await apiPremiumAnketSil(id, gerekce);
      setIslem(null);
      onSilindi();
      return;
    } else await apiPremiumAnketYorumSil(id, islem.userId, gerekce);
    setIslem(null);
    setSurum((x) => x + 1);
    onDegisti();
  }

  const oy = d?.sonuc?.oyVeren ?? 0;
  return (
    <div ref={pencere} className="modal-overlay" onClick={onKapat}>
      <div className="modal" style={{ maxWidth: 760 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="card-title" style={{ margin: 0 }}>
            Anket #{id}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onKapat}>
            Kapat
          </button>
        </div>
        <div className="card-pad" style={{ display: "grid", gap: 14, gridTemplateColumns: "minmax(0, 1fr)" }}>
          {hata && <div className="alert alert-error">{hata}</div>}
          {!d ? (
            !hata && <div className="muted">Yükleniyor…</div>
          ) : (
            <>
              <div>
                <div style={{ fontWeight: 700, fontSize: 16 }}>{d.soru}</div>
                {d.aciklama && <div className="muted" style={{ marginTop: 4 }}>{d.aciklama}</div>}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
                  {durumRozeti(d)}
                  <span className="muted" style={{ fontSize: 12.5 }}>
                    {d.coklu ? `Çoklu seçim${d.enCok ? `, en çok ${d.enCok}` : ""}` : "Tek seçim"} ·{" "}
                    {d.yorumAcik ? "yorum açık" : "yorum yok"} · sonuç {d.sonucGorunur ? "üyelere görünür" : "gizli"} ·
                    bitiş {d.bitis ? tarih(d.bitis) : "elle kapatılana kadar"}
                    {d.yayin ? ` · yayın ${tarih(d.yayin)}` : ""}
                    {d.kapanis ? ` · kapanış ${tarih(d.kapanis)}` : ""}
                  </span>
                </div>
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button className="btn btn-ghost btn-sm" onClick={() => onDuzenle(d)}>
                  Düzenle
                </button>
                {d.durum === "TASLAK" && (
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      setIslem({
                        tur: "DURUM",
                        durum: "YAYINDA",
                        baslik: "Anketi yayımla",
                        uyari: "Anket Premium merkezinde bütün üyelere görünür ve oy almaya başlar.",
                      })
                    }
                  >
                    Yayımla
                  </button>
                )}
                {d.durum === "YAYINDA" && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      setIslem({
                        tur: "DURUM",
                        durum: "KAPALI",
                        baslik: "Anketi kapat",
                        uyari: "Oy alınmaz; sonuç (açıksa) oy vermeyen üyelere de görünür, anket 30 gün listede kalır.",
                      })
                    }
                  >
                    Kapat
                  </button>
                )}
                {d.durum === "KAPALI" && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      setIslem({
                        tur: "DURUM",
                        durum: "YAYINDA",
                        baslik: "Anketi yeniden aç",
                        uyari: "Anket yeniden oy alır; verilmiş oylar yerinde kalır.",
                      })
                    }
                  >
                    Yeniden aç
                  </button>
                )}
                {d.durum !== "TASLAK" && oy === 0 && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      setIslem({
                        tur: "DURUM",
                        durum: "TASLAK",
                        baslik: "Taslağa al",
                        uyari: "Anket üyelerden kalkar (henüz oy yok).",
                      })
                    }
                  >
                    Taslağa al
                  </button>
                )}
                <button className="btn btn-danger btn-sm" onClick={() => setIslem({ tur: "SIL" })}>
                  Sil
                </button>
              </div>

              <div>
                <div className="card-title" style={{ marginBottom: 8 }}>
                  Sonuç · {sayi(oy)} kişi oy verdi
                </div>
                <div style={{ display: "grid", gap: 8 }}>
                  {d.secenekler.map((s) => {
                    const r = d.sonuc?.secenekler.find((x) => x.id === s.id);
                    const yuzde = r?.yuzde ?? 0;
                    return (
                      <div key={s.id} data-anket-secenek={s.id}>
                        <div className="spread" style={{ fontSize: 13.5, gap: 8 }}>
                          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                            {s.id}. {s.metin}
                          </span>
                          <span style={{ whiteSpace: "nowrap" }}>
                            {sayi(r?.sayi ?? 0)} oy · %{yuzde.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}
                          </span>
                        </div>
                        <div style={{ height: 8, borderRadius: 4, background: "var(--line, #e5e7eb)", marginTop: 4 }}>
                          <div
                            style={{
                              width: `${Math.min(100, yuzde)}%`,
                              height: "100%",
                              borderRadius: 4,
                              background: "var(--accent, #f97316)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                {d.coklu && (
                  <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                    Çoklu seçimde yüzde oy verenlere göre; toplam 100&apos;ü aşabilir.
                  </div>
                )}
              </div>

              {d.yorumAcik || (d.yorumlar?.length ?? 0) > 0 ? (
                <div>
                  <div className="card-title" style={{ marginBottom: 8 }}>
                    Yorumlar ({sayi(d.yorumlar?.length ?? 0)})
                  </div>
                  {(d.yorumlar?.length ?? 0) === 0 ? (
                    <div className="muted">Henüz yorum yok.</div>
                  ) : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Üye</th>
                            <th>Seçimi</th>
                            <th>Yorum</th>
                            <th>Zaman</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {d.yorumlar!.map((y) => {
                            const kim = y.yazar.kullaniciAdi ? `@${y.yazar.kullaniciAdi}` : `#${y.userId}`;
                            return (
                              <tr key={y.userId}>
                                <td style={{ whiteSpace: "nowrap" }}>{kim}</td>
                                <td>{y.secimler.join(", ")}</td>
                                <td style={{ minWidth: 200, overflowWrap: "anywhere" }}>{y.yorum}</td>
                                <td style={{ whiteSpace: "nowrap" }}>{tarih(y.zaman)}</td>
                                <td>
                                  <button
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => setIslem({ tur: "YORUM", userId: y.userId, kim })}
                                  >
                                    Sil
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
              ) : null}
            </>
          )}
        </div>
      </div>
      {islem && (
        <TeleskorOnayModal
          baslik={
            islem.tur === "DURUM" ? islem.baslik : islem.tur === "SIL" ? "Anketi sil" : `${islem.kim} yorumunu sil`
          }
          uyari={
            islem.tur === "DURUM"
              ? islem.uyari
              : islem.tur === "SIL"
                ? `Anket ve ${sayi(oy)} oy kalıcı olarak silinir.`
                : "Yalnız yorum silinir; üyenin oyu sayılmaya devam eder."
          }
          alanEtiketi="Gerekçe"
          alanIpucu="Denetim kaydına yazılır."
          enAzUzunluk={3}
          azamiUzunluk={200}
          tehlikeli={islem.tur !== "DURUM"}
          onayMetni={islem.tur === "DURUM" ? "Onayla" : "Sil"}
          onKapat={() => setIslem(null)}
          onOnayla={(g) => uygula(g)}
        />
      )}
    </div>
  );
}

/** "2026-12-20T20:59:00Z" → panelin tarih-saat kutusu (Türkiye saati) "2026-12-20T23:59". */
function yerelSaat(iso: string | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const v = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${v("year")}-${v("month")}-${v("day")}T${v("hour")}:${v("minute")}`;
}

function AnketFormu({
  anket,
  onKapat,
  onKaydedildi,
}: {
  anket: PremiumAnket | null;
  onKapat: () => void;
  onKaydedildi: (a: PremiumAnket) => void;
}) {
  const pencere = useEscIleKapat(onKapat);
  const [soru, setSoru] = useState(anket?.soru ?? "");
  const [aciklama, setAciklama] = useState(anket?.aciklama ?? "");
  const [secenekler, setSecenekler] = useState<string[]>(anket?.secenekler.map((s) => s.metin) ?? ["", ""]);
  const [coklu, setCoklu] = useState(anket?.coklu ?? false);
  const [enCok, setEnCok] = useState(anket?.enCok ? String(anket.enCok) : "");
  const [yorumAcik, setYorumAcik] = useState(anket?.yorumAcik ?? false);
  const [sonucGorunur, setSonucGorunur] = useState(anket?.sonucGorunur ?? true);
  const [bitis, setBitis] = useState(yerelSaat(anket?.bitis));
  const [gerekce, setGerekce] = useState("");
  const [hata, setHata] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const oyVar = (anket?.oyVeren ?? anket?.sonuc?.oyVeren ?? 0) > 0;

  async function kaydet() {
    setMesgul(true);
    setHata(null);
    try {
      const a = await apiPremiumAnketKaydet(anket?.id ?? null, {
        soru,
        aciklama,
        secenekler: secenekler.map((s) => s.trim()).filter((s) => s.length > 0),
        coklu,
        enCok: coklu && enCok.trim() ? Number(enCok) : null,
        yorumAcik,
        sonucGorunur,
        bitis: bitis || null,
        reason: gerekce,
      });
      onKaydedildi(a);
    } catch (e) {
      setHata(hataMetni(e));
    } finally {
      setMesgul(false);
    }
  }

  const dolu = secenekler.filter((s) => s.trim()).length;
  const kaydedilir = soru.trim().length >= 3 && dolu >= 2 && gerekce.trim().length >= 3 && !mesgul;

  return (
    <div ref={pencere} className="modal-overlay" onClick={onKapat}>
      <div className="modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="card-title" style={{ margin: 0 }}>
            {anket ? `Anketi düzenle #${anket.id}` : "Yeni anket"}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onKapat}>
            Vazgeç
          </button>
        </div>
        <div className="card-pad" style={{ display: "grid", gap: 12 }}>
          {hata && <div className="alert alert-error">{hata}</div>}
          {oyVar && (
            <div className="alert alert-warning">
              Bu ankete oy verilmiş: seçenekler ve seçim biçimi değiştirilemez (yazım düzeltmesi dahil). Soru,
              açıklama, yorum, sonuç ve bitiş değişebilir.
            </div>
          )}
          <label className="field">
            <span className="label">Soru (3-200)</span>
            <input className="input" maxLength={200} value={soru} onChange={(e) => setSoru(e.target.value)} />
          </label>
          <label className="field">
            <span className="label">Açıklama (isteğe bağlı, en çok 500)</span>
            <textarea
              className="input"
              rows={2}
              maxLength={500}
              value={aciklama}
              onChange={(e) => setAciklama(e.target.value)}
            />
          </label>
          <div className="field">
            <span className="label">Seçenekler (2-8, her biri en çok 80 karakter)</span>
            <div style={{ display: "grid", gap: 6 }}>
              {secenekler.map((s, i) => (
                <div key={i} style={{ display: "flex", gap: 6 }}>
                  <input
                    className="input"
                    aria-label={`Seçenek ${i + 1}`}
                    maxLength={80}
                    value={s}
                    disabled={oyVar}
                    onChange={(e) => setSecenekler(secenekler.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  <button
                    className="btn btn-ghost btn-sm"
                    disabled={oyVar || secenekler.length <= 2}
                    onClick={() => setSecenekler(secenekler.filter((_, j) => j !== i))}
                  >
                    Çıkar
                  </button>
                </div>
              ))}
              <div>
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={oyVar || secenekler.length >= 8}
                  onClick={() => setSecenekler([...secenekler, ""])}
                >
                  Seçenek ekle
                </button>
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
            <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
              <input type="radio" checked={!coklu} disabled={oyVar} onChange={() => setCoklu(false)} /> Tek seçim
            </label>
            <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
              <input type="radio" checked={coklu} disabled={oyVar} onChange={() => setCoklu(true)} /> Çoklu seçim
            </label>
            {coklu && (
              <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                En çok
                <input
                  className="input"
                  style={{ width: 70 }}
                  type="number"
                  min={1}
                  max={secenekler.length}
                  placeholder="hepsi"
                  value={enCok}
                  disabled={oyVar}
                  onChange={(e) => setEnCok(e.target.value)}
                />
              </label>
            )}
          </div>
          <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
            <input type="checkbox" checked={yorumAcik} onChange={(e) => setYorumAcik(e.target.checked)} /> Üyeler kısa
            yorum yazabilsin (en çok 500 karakter)
          </label>
          <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
            <input type="checkbox" checked={sonucGorunur} onChange={(e) => setSonucGorunur(e.target.checked)} /> Oy
            verdikten sonra üyeler sonucu görsün
          </label>
          <label className="field">
            <span className="label">Bitiş (Türkiye saati; boş = elle kapatılana kadar)</span>
            <input
              className="input"
              type="datetime-local"
              value={bitis}
              onChange={(e) => setBitis(e.target.value)}
              style={{ maxWidth: 260 }}
            />
          </label>
          <label className="field">
            <span className="label">Gerekçe (denetim kaydına yazılır)</span>
            <input className="input" maxLength={200} value={gerekce} onChange={(e) => setGerekce(e.target.value)} />
          </label>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button className="btn btn-ghost" onClick={onKapat}>
              Vazgeç
            </button>
            <button className="btn btn-primary" disabled={!kaydedilir} onClick={() => void kaydet()}>
              {mesgul ? "Kaydediliyor…" : anket ? "Kaydet" : "Taslak olarak kaydet"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
