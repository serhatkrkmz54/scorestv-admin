"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  apiVeriEksik,
  apiVeriKayit,
  apiVeriOyuncular,
  apiVeriStadyumAc,
  apiVeriStadyumlar,
  apiVeriUlkeler,
  apiVeriTeknikDirektorler,
  apiVeriTeknikDirektorAc,
  apiVeriTdUyusmazlik,
  apiVeriVatandaslikYaz,
  apiVeriGorsel,
  apiVeriYaz,
  apiTeleskorLigAra,
  apiKadroTakimAra,
  ApiError,
} from "@/lib/api-client";
import type {
  KadroTakimBulgusu,
  TakimEksigi,
  VeriAlanDurumu,
  VeriKaydi,
  VeriOyuncusu,
  VeriStadyumu,
  VeriUlkesi,
  VatandaslikDurumu,
  VeriTeknikDirektor,
  VeriTdUyusmazlik,
} from "@/lib/types";
import { govdeKaydirmasiniKilitle } from "@/lib/kaydirma-kilidi";

/**
 * VERİ DÜZELTME MASASI — alan yamaları (motor V96).
 *
 * <h3>Neden gerekli</h3>
 * Sağlayıcı alt liglerde eksik veri gönderiyor: stadyumun kapasitesi ve şehri
 * boş, oyuncunun mevkisi/doğum tarihi/boyu yok. Serhat (11 Eylül 2026):
 * <i>"Bazı oyuncuların içinde hiç veri yok. Bunları tek tek kendimiz doldurmak
 * istiyoruz."</i>
 *
 * <h3>Yama SENKRONLA EZİLMİYOR</h3>
 * Yazılan değer motorun {@code veri_duzeltme} tablosuna gidiyor; ana tablodaki
 * alanı bir veritabanı tetikleyicisi basıyor ve senkronun üstüne yazmasını
 * engelliyor. Panel ana tabloya HİÇ yazmıyor.
 *
 * <h3>Ekranın kurgusu: "listeyi bitirmek"</h3>
 * Asıl zorluk yazmak değil, NEYİ yazacağını bulmak — 2. Lig ≈ 36 takım ×
 * ~25 oyuncu. Bu yüzden merkezde eksik raporu var ve her şey en eksik olandan
 * sıralı: liste yukarıdan aşağı doldurulduğunda en çok iş gören kayıtlar önce
 * bitiyor.
 *
 * <h3>ADLAR BURADA DEĞİL</h3>
 * Takım/oyuncu/stadyum ADI Çeviri Düzeltme sayfasında ({@code
 * translation_override}). Aynı kavramın iki masada iki doğrusu olmasın diye
 * motorun beyaz listesi {@code name_tr} taşımıyor.
 */

type Durum = "" | "kaydediliyor" | "ok" | "hata";

export default function TeleskorVeriClient() {
  const [ligAramasi, setLigAramasi] = useState("");
  const [ligSecenekleri, setLigSecenekleri] = useState<
    { ligId: number; ad?: string | null; ulke?: string | null }[]
  >([]);
  const [lig, setLig] = useState<{ id: number; ad: string } | null>(null);

  // Takımı DOĞRUDAN adıyla bulmak (Serhat: "takımın ligini bilmiyorum").
  // Lig seçmeden de düzenleme modalı açılabiliyor; arama uygulamanın
  // katalog aramasıyla aynı (Kadro Masası'nın takım araması).
  const [takimAramasi, setTakimAramasi] = useState("");
  const [takimSecenekleri, setTakimSecenekleri] = useState<KadroTakimBulgusu[]>([]);

  const [eksikler, setEksikler] = useState<TakimEksigi[]>([]);
  // Teknik direktör kontrol listesi (motor V107). Ayrı yükleniyor: gelmezse
  // eksik raporu yine çalışır.
  const [tdListe, setTdListe] = useState<VeriTdUyusmazlik[] | null>(null);
  const kadrosuzSayisi = eksikler.filter((e) => e.kadroKaynak === "YOK").length;
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState("");

  // Açık düzenleme: hangi takımın paneli açık, içinde hangi sekme.
  const [acikTakim, setAcikTakim] = useState<TakimEksigi | null>(null);
  const [oyuncular, setOyuncular] = useState<VeriOyuncusu[]>([]);
  const [kayit, setKayit] = useState<VeriKaydi | null>(null);

  // --- lig arama (350 ms bekletici; bayat sonuç ekrana basılmıyor) ---
  // 2 harften kısa aramada liste efektte değil, aramayı değiştiren yerde
  // boşaltılır (ligAramasiDegisti, ligSec).
  useEffect(() => {
    const q = ligAramasi.trim();
    if (q.length < 2) return;
    let iptal = false;
    const z = setTimeout(async () => {
      try {
        const r = await apiTeleskorLigAra("FOOTBALL", q);
        if (!iptal) setLigSecenekleri(r.slice(0, 12));
      } catch {
        if (!iptal) setLigSecenekleri([]);
      }
    }, 350);
    return () => {
      iptal = true;
      clearTimeout(z);
    };
  }, [ligAramasi]);

  // --- takım arama (aynı bekletici kalıbı; kısa aramada boşaltma
  // takimAramasiDegisti ve aramadanTakimAc'ta) ---
  useEffect(() => {
    const q = takimAramasi.trim();
    if (q.length < 2) return;
    let iptal = false;
    const z = setTimeout(async () => {
      try {
        const r = await apiKadroTakimAra(q);
        if (!iptal) setTakimSecenekleri(r.slice(0, 12));
      } catch {
        if (!iptal) setTakimSecenekleri([]);
      }
    }, 350);
    return () => {
      iptal = true;
      clearTimeout(z);
    };
  }, [takimAramasi]);

  function ligAramasiDegisti(deger: string) {
    setLigAramasi(deger);
    if (deger.trim().length < 2) setLigSecenekleri([]);
  }

  function takimAramasiDegisti(deger: string) {
    setTakimAramasi(deger);
    if (deger.trim().length < 2) setTakimSecenekleri([]);
  }

  const raporuYukle = useCallback(async (ligId: number) => {
    setYukleniyor(true);
    setHata("");
    try {
      setEksikler(await apiVeriEksik(ligId));
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : "Eksik raporu alınamadı.");
      setEksikler([]);
    } finally {
      setYukleniyor(false);
    }
    tdListesiniYukle(ligId);
  }, []);

  function tdListesiniYukle(ligId: number) {
    apiVeriTdUyusmazlik(ligId)
      .then(setTdListe)
      .catch(() => setTdListe(null));
  }

  async function ligSec(ligId: number, ad: string) {
    setLig({ id: ligId, ad });
    setLigSecenekleri([]);
    setLigAramasi("");
    kapat();
    await raporuYukle(ligId);
  }

  const kayitRef = useRef<HTMLDivElement | null>(null);

  function kapat() {
    // Modalda TD değiştirilmiş olabilir: kontrol listesi tazelenir.
    if (acikTakim && lig) tdListesiniYukle(lig.id);
    setAcikTakim(null);
    setKayit(null);
    setOyuncular([]);
  }

  // MODAL AÇIKKEN: Esc kapatıyor, arka plan KAYDIRILMIYOR.
  //
  // İkincisi görsel bir ayrıntı değil: kilit olmasaydı modalın içindeki
  // oyuncu listesinin sonuna gelince tekerlek arkadaki eksik raporunu
  // kaydırmaya başlardı ve modal kapanınca rapor bambaşka bir yerde olurdu.
  useEffect(() => {
    if (!acikTakim) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") kapat();
    };
    window.addEventListener("keydown", onKey);
    const kilidiAc = govdeKaydirmasiniKilitle();
    return () => {
      window.removeEventListener("keydown", onKey);
      // Eski değere DÖNÜLÜYOR, boşaltılmıyor: başka bir yer kilidi
      // koymuşsa onu kaldırmış olurduk.
      kilidiAc();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acikTakim]);

  // Alan düzenleyici modalın İÇİNDE, oyuncu listesinin altında açılıyor;
  // 25 kişilik bir kadroda o da "aşağıda" kalıyor. Açılan kayıt görünür
  // alana getiriliyor.
  //
  // Ölçüt kaydın KİMLİĞİ, nesnenin kendisi DEĞİL: her kaydetmeden sonra
  // `kayit` yeniden okunuyor ve nesne değişiyor — nesneye bağlansaydı her
  // kaydetmede ekran zıplardı.
  useEffect(() => {
    if (!kayit) return;
    kayitRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kayit?.tur, kayit?.id]);

  async function takimAc(t: TakimEksigi) {
    setAcikTakim(t);
    setKayit(null);
    // Liste ÖNCE boşaltılıyor. Modal anında açıldığı için, temizlenmeseydi
    // istek dönene kadar YENİ takımın başlığı altında ESKİ takımın kadrosu
    // görünürdü — sayfa altında açılırken göze çarpmayan bir kusur.
    setOyuncular([]);
    try {
      setOyuncular(await apiVeriOyuncular(t.takimId));
    } catch {
      setOyuncular([]);
    }
  }

  /**
   * Aramadan seçilen takımı modalda açar. Eksik raporunun satırı yok;
   * stadyum kimliği takım kaydının `venue_id` alanından okunuyor, sayılar
   * modalda kullanılmadığı için sıfır. Takım bilgileri hemen açılır.
   */
  async function aramadanTakimAc(b: KadroTakimBulgusu) {
    setTakimSecenekleri([]);
    setTakimAramasi("");
    setHata("");
    const ad = b.ad ?? b.adEn ?? `#${b.id}`;
    let takimKaydi: VeriKaydi | null = null;
    try {
      takimKaydi = await apiVeriKayit("TEAM", b.id);
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : "Takım kaydı alınamadı.");
      return;
    }
    const venue = takimKaydi.alanlar.find((a) => a.alan === "venue_id")?.deger;
    const venueId = venue && /^\d+$/.test(venue) ? Number(venue) : null;
    await takimAc({
      takimId: b.id,
      takim: ad,
      venueId,
      stadyum: null,
      kapasiteVar: true,
      sehirVar: true,
      oyuncu: 0,
      mevkiEksik: 0,
      dogumEksik: 0,
      boyEksik: 0,
      bosOyuncu: 0,
      kadroKaynak: "",
      kadro: 0,
      turetmeMac: 0,
    });
    setKayit(takimKaydi);
  }

  async function kayitAc(tur: string, id: number) {
    setKayit(null);
    try {
      setKayit(await apiVeriKayit(tur, id));
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : "Kayıt alınamadı.");
    }
  }


  return (
    <div style={{ display: "grid", gap: 16 }}>
      {/* ---------- Lig seçimi ---------- */}
      <div className="card card-pad">
        <div className="card-title">Veri Düzeltme Masası</div>
        <p className="muted" style={{ fontSize: 13, margin: "6px 0 16px" }}>
          Sağlayıcının eksik ya da yanlış gönderdiği alanları elle doldurur.
          Yazdığın değer <b>senkronla ezilmez</b>. Takım/oyuncu/stadyum{" "}
          <b>adları</b> için Çeviri Düzeltme sayfasını kullan.
        </p>

        <label className="label" htmlFor="veri-takim-ara">
          Takımı adıyla bul
        </label>
        <input
          id="veri-takim-ara"
          className="input"
          placeholder="Takım ara (en az 2 harf) — örn. Sakaryaspor"
          value={takimAramasi}
          onChange={(e) => takimAramasiDegisti(e.target.value)}
        />

        {takimSecenekleri.length > 0 && (
          <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
            {takimSecenekleri.map((t) => (
              <button
                key={t.id}
                className="btn btn-sm"
                style={{ justifyContent: "flex-start" }}
                onClick={() => aramadanTakimAc(t)}
              >
                {t.ad ?? t.adEn ?? `#${t.id}`}
                {t.ulke ? <span className="muted"> · {t.ulke}</span> : null}
                <span className="muted"> · #{t.id}</span>
              </button>
            ))}
          </div>
        )}

        <div className="muted" style={{ fontSize: 12.5, margin: "16px 0 6px" }}>
          ya da bir ligin bütün takımlarını eksik raporuyla gör:
        </div>

        <label className="label" htmlFor="veri-lig-ara">
          Lig seç
        </label>
        <input
          id="veri-lig-ara"
          className="input"
          placeholder="Lig ara (en az 2 harf) — örn. 2. Lig"
          value={ligAramasi}
          onChange={(e) => ligAramasiDegisti(e.target.value)}
        />

        {ligSecenekleri.length > 0 && (
          <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
            {ligSecenekleri.map((l) => (
              <button
                key={l.ligId}
                className="btn btn-sm"
                style={{ justifyContent: "flex-start" }}
                onClick={() => ligSec(l.ligId, l.ad ?? `#${l.ligId}`)}
              >
                {l.ad ?? `#${l.ligId}`}
                {l.ulke ? <span className="muted"> · {l.ulke}</span> : null}
              </button>
            ))}
          </div>
        )}

        {lig && (
          <div
            style={{
              marginTop: 14,
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <span className="muted" style={{ fontSize: 12.5 }}>
              Seçili lig
            </span>
            <span style={{ fontWeight: 600 }}>{lig.ad}</span>
            <button className="btn btn-sm" onClick={() => raporuYukle(lig.id)}>
              Yenile
            </button>
            <button
              className="btn btn-sm"
              onClick={() => kayitAc("COMPETITION", lig.id)}
            >
              Lig logoları
            </button>
          </div>
        )}
        {/* Lig kaydı (motor V124: koyu/açık zemin logosu) takım modalının
            dışında, lig satırının altında açılır. */}
        {!acikTakim && kayit && kayit.tur === "COMPETITION" && (
          <div ref={kayitRef} style={{ marginTop: 14 }}>
            <KayitDuzenle
              kayit={kayit}
              onDegisti={async () => {
                setKayit(await apiVeriKayit(kayit.tur, kayit.id));
              }}
            />
            <button
              className="btn btn-ghost btn-sm"
              style={{ marginTop: 8 }}
              onClick={() => setKayit(null)}
            >
              Kapat
            </button>
          </div>
        )}
      </div>

      {hata && <div className="alert alert-error">{hata}</div>}

      {yukleniyor && (
        <div className="card card-pad muted" style={{ fontSize: 13 }}>
          Yükleniyor…
        </div>
      )}

      {!yukleniyor && lig && eksikler.length === 0 && !hata && (
        <div className="card card-pad muted" style={{ fontSize: 13 }}>
          Bu ligde takım bulunamadı. (Kupa ve alt gruplarda takımlar fikstürden
          türetiliyor; fikstür henüz çekilmemiş olabilir.)
        </div>
      )}

      {/* ---------- Eksik raporu ---------- */}
      {eksikler.length > 0 && (
        <div className="card card-pad">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div className="card-title">Eksik raporu</div>
            {/* ÖZET SAYI, LİSTEYİ SAYMAYA GEREK BIRAKMIYOR. Kadrosu olmayan
                takım sayısı, bu ekranda verilecek tek kararın ("bugün neyi
                dolduracağım") girdisi; 60 satırlık bir listede onu göz
                kararı çıkarmak zor. */}
            <span className="muted" style={{ fontSize: 12.5 }}>
              {kadrosuzSayisi > 0 && (
                <>
                  <b style={{ color: "var(--danger)" }}>
                    {kadrosuzSayisi} takımda kadro yok
                  </b>
                  {" · "}
                </>
              )}
              {eksikler.length} takım
            </span>
          </div>
          <p className="muted" style={{ fontSize: 12, margin: "6px 0 14px" }}>
            Kırmızı sayılar eksik kayıt adedidir; liste en eksik takımdan
            başlar. <b>Kadrosu olmayan takımlar en üstte</b> — kadro sekmesinin
            bomboş açılması, tek tek alan eksiklerinden daha görünür bir
            arızadır.
          </p>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Takım</th>
                  <th>Kadro</th>
                  <th>Stadyum</th>
                  <th style={{ textAlign: "right" }}>Oyuncu</th>
                  <th style={{ textAlign: "right" }}>Mevki yok</th>
                  <th style={{ textAlign: "right" }}>Doğum yok</th>
                  <th style={{ textAlign: "right" }}>Boy yok</th>
                  <th style={{ textAlign: "right" }}>Boş kayıt</th>
                  <th style={{ width: 96 }} />
                </tr>
              </thead>
              <tbody>
                {eksikler.map((t) => (
                  <tr key={t.takimId}>
                    <td>
                      <div className="cell-title" style={{ maxWidth: 240 }}>
                        {t.takim}
                      </div>
                    </td>
                    <td>
                      <Kadro satir={t} />
                    </td>
                    <td>
                      {t.stadyum ? (
                        <div style={{ maxWidth: 260 }}>{t.stadyum}</div>
                      ) : (
                        <Eksik>stadyum bağlı değil</Eksik>
                      )}
                      {t.stadyum && (!t.kapasiteVar || !t.sehirVar) && (
                        <div className="cell-sub">
                          {!t.kapasiteVar && <Eksik>kapasite yok</Eksik>}
                          {!t.kapasiteVar && !t.sehirVar && " · "}
                          {!t.sehirVar && <Eksik>şehir yok</Eksik>}
                        </div>
                      )}
                    </td>
                    <Sayi deger={t.oyuncu} notr />
                    <Sayi deger={t.mevkiEksik} />
                    <Sayi deger={t.dogumEksik} />
                    <Sayi deger={t.boyEksik} />
                    <Sayi deger={t.bosOyuncu} />
                    <td>
                      <button className="btn btn-sm" onClick={() => takimAc(t)}>
                        Düzenle
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tdListe && tdListe.length > 0 && (
        <TdKontrolKarti
          liste={tdListe}
          duzelt={async (takimId) => {
            const t = eksikler.find((e) => e.takimId === takimId);
            if (!t) return;
            await takimAc(t);
            await kayitAc("TEAM", takimId);
          }}
        />
      )}

      {/* ---------- Seçili takım: MODAL ----------
          Eskiden sayfanın ALTINA açılıyordu ve uzun eksik raporlarında
          kullanıcı onu görmek için kaydırmak zorunda kalıyordu (Serhat:
          "en altta geliyor zor oluyor"). Aynı sorun üye sayfasında bir kez
          çözülmüş; kalıp oradan alındı — zemine tıklamak ve Esc kapatıyor. */}
      {acikTakim && (
        <div className="modal-overlay" onClick={kapat}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="card-title" style={{ margin: 0 }}>
                {acikTakim.takim}{" "}
                <span
                  className="muted"
                  style={{ fontWeight: 400, fontSize: 13 }}
                >
                  #{acikTakim.takimId}
                </span>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={kapat}>
                Kapat
              </button>
            </div>

            <div className="card-pad">
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  alignItems: "center",
                  marginBottom: 14,
                }}
              >
                <button
                  className="btn btn-sm"
                  onClick={() => kayitAc("TEAM", acikTakim.takimId)}
                >
                  Takım bilgileri
                </button>
                {acikTakim.venueId ? (
                  <button
                    className="btn btn-sm"
                    onClick={() => kayitAc("VENUE", acikTakim.venueId!)}
                  >
                    Stadyum bilgileri
                  </button>
                ) : (
                  <span className="muted" style={{ fontSize: 12.5 }}>
                    Stadyum bağlı değil — önce &quot;Takım bilgileri&quot;
                    içinden stadyum seç.
                  </span>
                )}
              </div>

              {oyuncular.length === 0 && acikTakim.kadroKaynak === "YOK" && (
                <p className="muted" style={{ fontSize: 12.5, margin: "0 0 14px" }}>
                  Bu takımın kadro sekmesi uygulamada boş. Oyuncu eklemek için{" "}
                  <a href="/teleskor/kadro">Kadro Masası</a>&apos;nı kullan; eklenen
                  oyuncular burada da listelenir.
                </p>
              )}

              {oyuncular.length > 0 && (
                <p className="muted" style={{ fontSize: 12, margin: "0 0 8px" }}>
                  Liste uygulamanın kadro sekmesiyle aynı (Kadro Masası
                  düzeltmeleri dâhil); en eksik oyuncu en üstte.
                </p>
              )}

              {oyuncular.length > 0 && (
                <div className="table-wrap" style={{ marginBottom: 14 }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Oyuncu</th>
                        <th>Mevki</th>
                        <th>Doğum</th>
                        <th>Boy</th>
                        <th style={{ textAlign: "right" }}>Eksik</th>
                        <th style={{ width: 96 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {oyuncular.map((o) => (
                        <tr key={o.id}>
                          <td>
                            <div
                              className="cell-title"
                              style={{ maxWidth: 260 }}
                            >
                              {o.forma && (
                                <span className="muted" style={{ marginRight: 6 }}>
                                  {o.forma}
                                </span>
                              )}
                              {o.ad}
                              {o.geldigi === "MAC" && (
                                <span
                                  className="badge badge-draft"
                                  style={{ marginLeft: 8 }}
                                  title="Sağlayıcının kadro listesinde yok; bu takımda son maçlarda oynadığı için kadroya eklendi"
                                >
                                  maçtan
                                </span>
                              )}
                              {o.geldigi === "ELLE" && (
                                <span
                                  className="badge badge-scheduled"
                                  style={{ marginLeft: 8 }}
                                  title="Kadro Masası'ndan elle eklendi"
                                >
                                  Kadro Masası
                                </span>
                              )}
                              {o.yamali && (
                                <span
                                  className="badge badge-lang"
                                  style={{ marginLeft: 8 }}
                                  title="Bu kayıtta elle yama var — senkron dokunamıyor"
                                >
                                  yamalı
                                </span>
                              )}
                            </div>
                          </td>
                          <td>{o.mevki ?? <Eksik>—</Eksik>}</td>
                          <td>{o.dogum ?? <Eksik>—</Eksik>}</td>
                          <td>{o.boy ?? <Eksik>—</Eksik>}</td>
                          <Sayi deger={o.eksik} />
                          <td>
                            <button
                              className="btn btn-sm"
                              onClick={() => kayitAc("PLAYER", o.id)}
                            >
                              Düzenle
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {kayit && (
                <div ref={kayitRef}>
                  <KayitDuzenle
                    kayit={kayit}
                    takimId={acikTakim?.takimId}
                    onDegisti={async () => {
                      setKayit(await apiVeriKayit(kayit.tur, kayit.id));
                      if (acikTakim) {
                        setOyuncular(await apiVeriOyuncular(acikTakim.takimId));
                        if (lig) await raporuYukle(lig.id);
                      }
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Eksik/uyarı vurgusu. Renk SABİT HEX DEĞİL: panelde koyu tema var. */
/**
 * Kadronun NEREDEN geldiğini söyleyen hücre.
 *
 * <p>Üç durum üç ayrı iş demek ve bu yüzden üçü de AYRI gösteriliyor:
 * <ul>
 *   <li><b>Sağlayıcı</b> — yapılacak bir şey yok.</li>
 *   <li><b>Maçlardan</b> — sekme dolu ama liste bizim çıkarımımız; kaç maçtan
 *       türetildiği yazılı, çünkü iki maçtan çıkan bir kadro on maçtan
 *       çıkana göre çok daha az güvenilir.</li>
 *   <li><b>Yok</b> — sekme bomboş açılıyor. <b>Elle doldurulacak liste
 *       budur.</b></li>
 * </ul>
 *
 * <p>Renk TEK BAŞINA bilgi taşımıyor: her durumun kendi METNİ var. Yalnız
 * renkle ayrılsaydı renk körü bir kullanıcı üç durumu da aynı görürdü — ve
 * bu ekranın tek işi zaten o ayrımı göstermek.
 */
function Kadro({ satir }: { satir: TakimEksigi }) {
  if (satir.kadroKaynak === "YOK") {
    return <Eksik>kadro yok</Eksik>;
  }
  if (satir.kadroKaynak === "MAC_KADROLARI") {
    return (
      <div style={{ maxWidth: 190 }}>
        <div style={{ fontVariantNumeric: "tabular-nums" }}>
          {satir.kadro} kişi
        </div>
        <div className="cell-sub" style={{ color: "var(--warning)" }}>
          maçlardan türetildi ({satir.turetmeMac} maç)
        </div>
      </div>
    );
  }
  if (satir.kadroKaynak === "SAGLAYICI") {
    return (
      <div style={{ fontVariantNumeric: "tabular-nums" }}>
        {satir.kadro} kişi
      </div>
    );
  }
  // TANINMAYAN DEĞER SESSİZCE ATILMIYOR. Sunucu yeni bir kaynak eklerse
  // panel onu ham hâliyle gösteriyor — "kadro yok" demek yanlış bilgi olurdu.
  return <span className="muted">{satir.kadroKaynak}</span>;
}

function Eksik({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ color: "var(--danger)", fontWeight: 600 }}>{children}</span>
  );
}

/**
 * Sağa yaslı sayı hücresi.
 *
 * {@code tabular-nums} olmadan rakamlar farklı genişlikte çiziliyor ve alt
 * alta gelen sayılar hizalanmıyor — 18 takımlık bir sütunda göz taramayı
 * bırakıyor. {@code notr} sayının bir EKSİK değil bir toplam olduğunu
 * söylüyor (kadro mevcudu): orada sıfır da, büyük sayı da olağan.
 */
function Sayi({ deger, notr = false }: { deger: number; notr?: boolean }) {
  const eksik = !notr && deger > 0;
  return (
    <td
      className={!notr && deger === 0 ? "muted" : undefined}
      style={{
        textAlign: "right",
        fontVariantNumeric: "tabular-nums",
        ...(eksik ? { color: "var(--danger)", fontWeight: 600 } : null),
      }}
    >
      {deger}
    </td>
  );
}

/** Tek kaydın alanları: değer + gerekçe yazılıp kaydediliyor. */
function KayitDuzenle({
  kayit,
  takimId,
  onDegisti,
}: {
  kayit: VeriKaydi;
  /** Açık takım — yamadan sonra o takımın kadro ve künye önbelleği de silinsin. */
  takimId?: number;
  onDegisti: () => Promise<void>;
}) {
  // Eski motor sürümünde alan hiç gelmiyor; boş liste "paylaşım yok" DEĞİL
  // "bilinmiyor" demek ve o durumda uyarı da çıkmıyor — yanlış bir güvence
  // vermektense susmak doğru.
  const paylasan = kayit.paylasanTakimlar ?? [];

  return (
    <div style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
      <div className="card-title" style={{ fontSize: 14, marginBottom: 12 }}>
        {kayit.ad}{" "}
        <span className="muted" style={{ fontWeight: 400 }}>
          ({kayit.tur} #{kayit.id})
        </span>
      </div>
      {/* STADYUM PAYLAŞIMI UYARISI — hata değil, BİLGİ.
          Stadyum paylaşmak olağan: aynı kulübün kadın/genç takımları, tek
          millî stadı olan küçük ülkeler, aynı sahayı kullanan kulüpler.
          Panel bunu söylemeyince kullanıcı bir takımın stadını düzeltiyor,
          ötekinin de değiştiğini görüyor ve sistemi bozuk sanıyor. */}
      {paylasan.length > 1 && (
        <div
          style={{
            marginBottom: 12,
            padding: "10px 12px",
            borderRadius: 8,
            background: "var(--warning-soft)",
            color: "var(--warning)",
            fontSize: 12.5,
            lineHeight: 1.5,
          }}
        >
          <b>Bu stadyumu {paylasan.length} takım kullanıyor.</b> Burada
          yaptığın değişiklik hepsinde birden görünür:{" "}
          {paylasan.join(", ")}
          {kayit.paylasanTakimlar!.length === 25 ? " …" : ""}
          <div style={{ marginTop: 4, opacity: 0.85 }}>
            Yanlışsa çare bu alanları değiştirmek değil: ilgili takımın
            &quot;Takım bilgileri&quot; içinden <b>Stadyum</b> alanını doğru
            stadyuma yöneltmek.
          </div>
        </div>
      )}

      <div style={{ display: "grid", gap: 12 }}>
        {kayit.alanlar.map((a) => (
          <AlanSatiri
            key={a.alan}
            tur={kayit.tur}
            id={kayit.id}
            takimId={takimId}
            alan={a}
            onDegisti={onDegisti}
          />
        ))}
      </div>
      {kayit.tur === "PLAYER" && kayit.vatandaslik && (
        <VatandaslikDuzenle
          oyuncuId={kayit.id}
          durum={kayit.vatandaslik}
          onDegisti={onDegisti}
        />
      )}
    </div>
  );
}

/** Referans alanının değerindeki kimlik (stadyum, teknik direktör); boş ya da geçersizse null. */
function alanKimligi(deger: string): number | null {
  const n = Number(deger);
  return !deger.trim() || !Number.isInteger(n) || n <= 0 ? null : n;
}

/**
 * STADYUM SEÇİCİ — `referans` alanların çıplak sayı kutusunu bitiren bileşen.
 *
 * <h3>Neden var</h3>
 * `TEAM.venue_id` motorun beyaz listesinde V96'dan beri yamalanabilir
 * duruyordu, ama panel onu "kimlik (sayı)" yazan bir metin kutusu olarak
 * çiziyordu: doğru stadyumu yazmak için kimliğini EZBERE bilmek gerekiyordu.
 * Yani teknik olarak açık, pratikte kullanılamaz bir alandı.
 *
 * <h3>Takım sayısı SEÇMEDEN ÖNCE görünüyor</h3>
 * Stadyum paylaşmak olağan (aynı kulübün genç/kadın takımları, tek millî
 * stadı olan ülkeler, aynı şehirde aynı sahayı kullanan kulüpler). Serhat'ta
 * yaşanan karışıklık ("Bodrumspor'un stadını düzelttim, Muğlaspor'unki de
 * değişti") bunu görmemekten doğuyordu. Sayı seçim anında gösteriliyor —
 * sonradan uyarmak, kararı verdikten sonra uyarmak demek.
 *
 * <h3>Yalnız VENUE</h3>
 * `PLAYER.team_id` de bir `referans` alan ama seçicisi henüz yok; orada eski
 * sayı kutusu duruyor. Bilerek: takım seçicisi ayrı bir uç ister ve bu tur
 * takım sayfasını hedefliyor.
 */
function StadyumSecici({
  deger,
  takimId,
  onSec,
  onYazmayaBasla,
}: {
  deger: string;
  /**
   * Stadyum HANGİ takım için seçiliyor. Yeni stadyum açılırken spor ve ülke
   * bundan miras alınıyor — panele ayrı bir ülke seçicisi koymamak için.
   * VENUE kaydının kendi sayfasından gelindiğinde yok.
   */
  takimId?: number;
  onSec: (id: string) => void;
  onYazmayaBasla: () => void;
}) {
  const [secili, setSecili] = useState<VeriStadyumu | null>(null);
  // Geçerli kimlikle açılınca çözüm efektten hemen başlıyor: true başlar.
  const [cozuluyor, setCozuluyor] = useState(() => alanKimligi(deger) !== null);
  const [acik, setAcik] = useState(false);
  const [q, setQ] = useState("");
  const [sonuc, setSonuc] = useState<VeriStadyumu[]>([]);
  const [araniyor, setAraniyor] = useState(false);
  const [hata, setHata] = useState("");
  // Uçuştaki aramanın hangi metne ait olduğu. Kutu değiştiyse gelen sonuç
  // BAYAT sayılıyor ve ekrana basılmıyor — onboarding aramasında ödenen ders.
  const sonAramaRef = useRef("");
  // Yeni stadyum formu — yalnız arama boş döndüğünde açılıyor.
  const [ekleAcik, setEkleAcik] = useState(false);
  const [yeniAd, setYeniAd] = useState("");
  const [yeniSehir, setYeniSehir] = useState("");
  const [yeniKapasite, setYeniKapasite] = useState("");
  const [yeniGerekce, setYeniGerekce] = useState("");
  const [ekleniyor, setEkleniyor] = useState(false);
  const [ekleHata, setEkleHata] = useState("");
  // 409 geldiyse (aynı adda kayıt var) ısrar düğmesi beliriyor.
  const [cakisma, setCakisma] = useState(false);

  // Mevcut değerin adını çöz. `secili` bağımlılığa KONMUYOR: konsaydı her
  // çözümden sonra effect yeniden koşar ve sonsuz istek üretirdi.
  // Değer değişince ilk yazımlar (geçersizde seçimi sil, geçerlide "çözülüyor")
  // efekt yerine çizim sırasında; istek ve sonucu efektte.
  const [oncekiDeger, setOncekiDeger] = useState(deger);
  if (deger !== oncekiDeger) {
    setOncekiDeger(deger);
    if (alanKimligi(deger) === null) setSecili(null);
    else setCozuluyor(true);
  }
  useEffect(() => {
    const n = alanKimligi(deger);
    if (n === null) return;
    let iptal = false;
    apiVeriStadyumlar({ ids: [n] })
      .then((liste) => {
        if (!iptal) setSecili(liste[0] ?? null);
      })
      .catch(() => {
        // Çözülemedi — ekranda ham kimlik kalıyor. Uydurma bir ad basmak,
        // kimlik göstermekten kötü olurdu.
        if (!iptal) setSecili(null);
      })
      .finally(() => {
        if (!iptal) setCozuluyor(false);
      });
    return () => {
      iptal = true;
    };
  }, [deger]);

  // Arama: 350 ms bekletici. Her tuşta istek atmak motora gereksiz yük,
  // beklemeden aramak da yazarken ekranı zıplatır.
  // Arama metni ya da kutunun açıklığı değişince ilk yazımlar (kısa aramada
  // boşalt, değilse "aranıyor") efekt yerine çizim sırasında.
  const [oncekiArama, setOncekiArama] = useState({ q, acik });
  if (oncekiArama.q !== q || oncekiArama.acik !== acik) {
    setOncekiArama({ q, acik });
    if (acik) {
      if (q.trim().length < 2) {
        setSonuc([]);
        setAraniyor(false);
      } else {
        setAraniyor(true);
      }
    }
  }
  useEffect(() => {
    if (!acik) return;
    const ara = q.trim();
    sonAramaRef.current = ara;
    if (ara.length < 2) return;
    const zaman = setTimeout(() => {
      apiVeriStadyumlar({ q: ara })
        .then((liste) => {
          if (sonAramaRef.current !== ara) return;
          setSonuc(liste);
          setHata("");
        })
        .catch((e) => {
          if (sonAramaRef.current !== ara) return;
          setHata(e instanceof ApiError ? e.message : "Arama başarısız.");
        })
        .finally(() => {
          if (sonAramaRef.current === ara) setAraniyor(false);
        });
    }, 350);
    return () => clearTimeout(zaman);
  }, [q, acik]);

  function sec(s: VeriStadyumu) {
    onSec(String(s.id));
    setSecili(s);
    setAcik(false);
    setQ("");
    setSonuc([]);
    kapatFormu();
    onYazmayaBasla();
  }

  function kapatFormu() {
    setEkleAcik(false);
    setEkleHata("");
    setCakisma(false);
    setYeniSehir("");
    setYeniKapasite("");
    setYeniGerekce("");
  }

  async function ekle(yineDeAc: boolean) {
    const ad = yeniAd.trim();
    if (ad.length < 2) {
      setEkleHata("Stadyum adı en az iki harf olmalı.");
      return;
    }
    if (yeniGerekce.trim().length < 3) {
      setEkleHata("Gerekçe zorunlu: bu stadyumun adını nereden aldın?");
      return;
    }
    setEkleniyor(true);
    setEkleHata("");
    try {
      const olusan = await apiVeriStadyumAc({
        ad,
        sehir: yeniSehir.trim() || null,
        // Boş bırakılan kapasite null; sayı olmayan değer de null — motor
        // zaten akla yatkınlık denetimi yapıyor, burada ikinci bir kural
        // yazmıyoruz.
        kapasite: Number(yeniKapasite.trim()) || null,
        takimId: takimId ?? null,
        gerekce: yeniGerekce.trim(),
        yineDeAc,
      });
      sec(olusan);
    } catch (e) {
      // 409 = aynı adda kayıt var. Motorun mesajı var olanı adıyla
      // söylüyor; ısrar düğmesini burada açıyoruz.
      setCakisma(e instanceof ApiError && e.status === 409);
      setEkleHata(e instanceof ApiError ? e.message : "Stadyum açılamadı.");
    } finally {
      setEkleniyor(false);
    }
  }

  if (!acik) {
    return (
      <div style={{ display: "grid", gap: 4 }}>
        <div
          className="input"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            cursor: "pointer",
            minHeight: 36,
          }}
          onClick={() => setAcik(true)}
        >
          <span style={{ minWidth: 0 }}>
            {secili ? (
              <>
                <span className="cell-title">{secili.ad}</span>
                <span className="cell-sub">{stadyumAltYazi(secili)}</span>
              </>
            ) : cozuluyor ? (
              <span className="muted">çözülüyor…</span>
            ) : deger.trim() ? (
              <span className="muted">#{deger} — katalogda bulunamadı</span>
            ) : (
              <span className="muted">Stadyum seçilmemiş</span>
            )}
          </span>
          <span className="muted" style={{ fontSize: 11, whiteSpace: "nowrap" }}>
            değiştir
          </span>
        </div>
        {secili && secili.takimSayisi > 1 && (
          <div style={{ fontSize: 11, color: "var(--warning)" }}>
            Bu stadyuma {secili.takimSayisi} takım bakıyor — burada yapılan
            stadyum düzeltmesi hepsinde görünür.
          </div>
        )}
        {secili?.taslak && (
          <div style={{ fontSize: 11, color: "var(--warning)" }}>
            Yer tutucu kayıt — gerçek bir stadyum seçilmeli.
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 6 }}>
      <input
        className="input"
        autoFocus
        value={q}
        placeholder="Stadyum ara (ad, özgün ad ya da şehir)"
        onChange={(e) => setQ(e.target.value)}
      />
      <div
        style={{
          border: "1px solid var(--border)",
          borderRadius: 8,
          maxHeight: 260,
          overflowY: "auto",
        }}
      >
        {q.trim().length < 2 ? (
          <div className="muted" style={{ fontSize: 12, padding: 10 }}>
            En az iki harf yaz. Türkçe harf şart değil: “mugla” da “Muğla”yı
            bulur.
          </div>
        ) : hata ? (
          <div style={{ fontSize: 12, padding: 10, color: "var(--danger)" }}>
            {hata}
          </div>
        ) : araniyor ? (
          <div className="muted" style={{ fontSize: 12, padding: 10 }}>
            aranıyor…
          </div>
        ) : sonuc.length === 0 ? (
          <div style={{ padding: 10, display: "grid", gap: 8 }}>
            <div className="muted" style={{ fontSize: 12 }}>
              Eşleşen stadyum yok. Sağlayıcı alt liglerde stadyumu çoğu zaman
              hiç göndermiyor.
            </div>
            {!ekleAcik && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setYeniAd(q.trim());
                  setEkleAcik(true);
                  setEkleHata("");
                  setCakisma(false);
                }}
              >
                “{q.trim()}” adıyla yeni stadyum ekle
              </button>
            )}
          </div>
        ) : (
          sonuc.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => sec(s)}
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                background: "none",
                border: "none",
                borderBottom: "1px solid var(--border)",
                padding: "8px 10px",
                cursor: "pointer",
              }}
            >
              <span className="cell-title">{s.ad}</span>
              <span className="cell-sub">{stadyumAltYazi(s)}</span>
            </button>
          ))
        )}
      </div>
      {ekleAcik && (
        <div
          className="card-pad"
          style={{
            border: "1px solid var(--border)",
            borderRadius: 8,
            display: "grid",
            gap: 6,
          }}
        >
          <div className="card-title" style={{ marginBottom: 0 }}>
            Yeni stadyum
          </div>
          <input
            className="input"
            value={yeniAd}
            placeholder="Stadyum adı (zorunlu)"
            onChange={(e) => setYeniAd(e.target.value)}
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            <input
              className="input"
              value={yeniSehir}
              placeholder="Şehir"
              onChange={(e) => setYeniSehir(e.target.value)}
            />
            <input
              className="input"
              value={yeniKapasite}
              inputMode="numeric"
              placeholder="Kapasite"
              onChange={(e) => setYeniKapasite(e.target.value)}
            />
          </div>
          <input
            className="input"
            style={{ fontSize: 12 }}
            value={yeniGerekce}
            placeholder="Gerekçe (zorunlu): adı nereden aldın?"
            onChange={(e) => setYeniGerekce(e.target.value)}
          />
          <div className="muted" style={{ fontSize: 11 }}>
            {takimId
              ? "Spor ve ülke düzenlediğin takımdan alınır. Kayıt sağlayıcıya gönderilmez; senkron ona asla dokunmaz."
              : "Ülke boş kalır (takım bağlamı yok). Kayıt sağlayıcıya gönderilmez; senkron ona asla dokunmaz."}
          </div>
          {ekleHata && (
            <div style={{ fontSize: 11, color: "var(--danger)" }}>{ekleHata}</div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={ekleniyor}
              onClick={() => ekle(false)}
            >
              {ekleniyor ? "Ekleniyor…" : "Ekle ve seç"}
            </button>
            {cakisma && (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                disabled={ekleniyor}
                onClick={() => ekle(true)}
              >
                Yine de ekle
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              disabled={ekleniyor}
              onClick={kapatFormu}
            >
              Vazgeç
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={() => {
            setAcik(false);
            setQ("");
            kapatFormu();
          }}
        >
          Vazgeç
        </button>
        {deger.trim() !== "" && (
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            title="Takımın stadyumu bilinmiyor olarak işaretlenir"
            onClick={() => {
              onSec("");
              setSecili(null);
              setAcik(false);
              setQ("");
              onYazmayaBasla();
            }}
          >
            Boşalt
          </button>
        )}
      </div>
    </div>
  );
}

/** Seçici satırının alt yazısı: şehir · ülke · kapasite · kaç takım. */
function stadyumAltYazi(s: VeriStadyumu): string {
  const parcalar: string[] = [];
  if (s.sehir) parcalar.push(s.sehir);
  if (s.ulke) parcalar.push(s.ulke);
  if (s.kapasite) parcalar.push(`${s.kapasite.toLocaleString("tr-TR")} kişi`);
  if (s.ozgunAd && s.ozgunAd !== s.ad) parcalar.push(`özgün: ${s.ozgunAd}`);
  parcalar.push(
    s.takimSayisi === 0 ? "takım bağlı değil" : `${s.takimSayisi} takım`,
  );
  // Elle açılmış kayıtlar işaretli: sağlayıcı aynı stadyumu sonradan
  // gönderirse hangisinin bizim olduğunu söyleyen tek bilgi bu.
  if (s.elle) parcalar.push("elle eklendi");
  parcalar.push(`#${s.id}`);
  return parcalar.join(" · ");
}

function AlanSatiri({
  tur,
  id,
  takimId,
  alan,
  onDegisti,
}: {
  tur: string;
  id: number;
  takimId?: number;
  alan: VeriAlanDurumu;
  onDegisti: () => Promise<void>;
}) {
  // Motor NULL alanları hiç göndermiyor, yani `yama !== null` yaması OLMAYAN
  // alanda da true döner. Tek yerde hesaplanıyor: iki kullanım yerine
  // kopyalansaydı biri düzeltilirken diğeri unutulurdu.
  const yamaliMi = alan.yama !== null && alan.yama !== undefined;
  // Seçicisi olan referans türü VENUE. `PLAYER.team_id` 26 Eylül'den beri
  // bu masadan düzenlenmiyor (Kadro Masası'na yönlendiriliyor).
  const stadyumAlani = alan.tip === "referans" && alan.referansTur === "VENUE";
  // Kodlu alan (mevki, ayak, uyruk, para birimi): seçenekleri motor veriyor,
  // panel kod ezberlemiyor ve motor listenin dışındaki değeri reddediyor.
  const secenekler = alan.secenekler ?? null;
  // Oyuncunun takımı bu masadan değil Kadro Masası'ndan değişiyor: buradaki
  // yama kadroları değiştirmezdi.
  const kadroMasasina = alan.yonlendirme === "KADRO_MASASI";
  // Ülke (motor V106): arama kutusu; kimlik ezberlenmiyor.
  const ulkeAlani = alan.tip === "referans" && alan.referansTur === "COUNTRY";
  // Teknik direktör (motor V107): arama + katalogda yoksa elle açma.
  const tdAlani = alan.tip === "referans" && alan.referansTur === "COACH";
  // Görsel (motor V106): dosya yüklenir, motor görsel hattından geçirip
  // yamayı kendisi yazar. Adres elle yazılamaz.
  const gorselAlani = alan.tip === "gorsel";
  // Kulüp rengi (motor V110): armadan otomatik hesaplanıyor; burada yazılan
  // elle düzeltme. Motor "#RRGGBB" dışını reddediyor.
  const renkAlani = alan.tip === "renk";
  // Zemine göre logo (motor V123): önizleme o zeminde çizilsin ki siyah
  // logonun koyu zeminde kaybolduğu burada da görünsün.
  const onizlemeZemini =
    alan.alan === "logo_koyu_url" ? "#111318" : alan.alan === "logo_acik_url" ? "#ffffff" : null;
  const [ulkeAd, setUlkeAd] = useState<string | null>(alan.degerAd ?? null);
  const [dosya, setDosya] = useState<string | null>(null);
  const [deger, setDeger] = useState(alan.yama ?? alan.deger ?? "");
  const [gerekce, setGerekce] = useState(alan.gerekce ?? "");
  const [durum, setDurum] = useState<Durum>("");
  const [mesaj, setMesaj] = useState("");

  // Sunucudan yeni değer gelince taslak ona eşitlenir. Efekt yerine çizim
  // sırasında (React'in "prop değişince durumu ayarla" kalıbı).
  const [oncekiAlan, setOncekiAlan] = useState({
    yama: alan.yama,
    deger: alan.deger,
    gerekce: alan.gerekce,
    degerAd: alan.degerAd,
  });
  if (
    !Object.is(oncekiAlan.yama, alan.yama) ||
    !Object.is(oncekiAlan.deger, alan.deger) ||
    !Object.is(oncekiAlan.gerekce, alan.gerekce) ||
    !Object.is(oncekiAlan.degerAd, alan.degerAd)
  ) {
    setOncekiAlan({ yama: alan.yama, deger: alan.deger, gerekce: alan.gerekce, degerAd: alan.degerAd });
    setDeger(alan.yama ?? alan.deger ?? "");
    setGerekce(alan.gerekce ?? "");
    setUlkeAd(alan.degerAd ?? null);
    setDosya(null);
  }

  function dosyaSec(f: File | undefined) {
    yazmayaBasla();
    if (!f) return;
    if (f.size > AZAMI_GORSEL) {
      setDurum("hata");
      setMesaj("Dosya çok büyük: en fazla 4 MB.");
      return;
    }
    const okuyucu = new FileReader();
    okuyucu.onload = () => setDosya(String(okuyucu.result));
    okuyucu.onerror = () => {
      setDurum("hata");
      setMesaj("Dosya okunamadı.");
    };
    okuyucu.readAsDataURL(f);
  }

  async function gorselYukle() {
    if (!dosya) {
      setDurum("hata");
      setMesaj("Önce bir dosya seç.");
      return;
    }
    setDurum("kaydediliyor");
    setMesaj("");
    try {
      await apiVeriGorsel(takimId, {
        tur: tur as "PLAYER" | "TEAM" | "COMPETITION",
        id,
        dosya,
        gerekce,
        alan: alan.alan,
      });
      setDurum("ok");
    } catch (e) {
      setDurum("hata");
      setMesaj(e instanceof ApiError ? e.message : "Görsel yüklenemedi.");
      return;
    }
    try {
      await onDegisti();
    } catch {
      setMesaj("Yüklendi. (Liste tazelenemedi — sayfayı yenile.)");
    }
  }

  async function kaydet(kaldir = false) {
    // Biçimi bozuk renk gönderilmiyor: uyarı zaten kutunun altında; motorun
    // aynı uyarısı ikinci kez yazılmasın.
    if (!kaldir && renkAlani && deger.trim() !== "" && !gecerliRenk(deger)) {
      return;
    }
    setDurum("kaydediliyor");
    setMesaj("");

    let yazildi = false;
    try {
      const r = await apiVeriYaz(takimId, {
        tur,
        id,
        alan: alan.alan,
        deger: kaldir ? null : deger,
        gerekce: kaldir ? undefined : gerekce,
        kaldir,
      });
      yazildi = true;
      setDurum("ok");
      if (r.not) setMesaj(r.not);
    } catch (e) {
      setDurum("hata");
      setMesaj(e instanceof ApiError ? e.message : "Kaydedilemedi.");
    }

    // TAZELEME AYRI TUTULUYOR — yama bu noktada ZATEN YAZILDI.
    //
    // Eskiden tek try içindeydi ve tazelemedeki bir hata "Kaydedilemedi."
    // yazdırıyordu. Yaşandı: eksik bir BFF rotası (`veri/oyuncular`) 404
    // dönüyordu, PUT başarılıyken ekranda hata görünüyor ve kullanıcı
    // yazılmış bir yamayı tekrar tekrar yazmaya çalışıyordu.
    //
    // Kayıt başarısızsa tazelemeye hiç girilmiyor: gösterilecek yeni bir
    // durum yok ve ikinci bir hata mesajı birinciyi örterdi.
    if (!yazildi) return;
    try {
      await onDegisti();
    } catch {
      setMesaj("Kaydedildi. (Liste tazelenemedi — sayfayı yenile.)");
    }
  }

  // Kullanıcı yeniden yazmaya başlayınca düğme "Kaydedildi ✓" durumundan
  // çıkıyor. Çıkmasaydı kaydetmeden SONRA düğme sonsuza kadar o metinde
  // kalırdı — tıklanabilir görünmez ve kullanıcı düğmenin kaybolduğunu
  // sanardı. Eski mesaj da siliniyor: yeni bir değer için eski not yanıltıcı.
  function yazmayaBasla() {
    if (durum !== "") setDurum("");
    if (mesaj !== "") setMesaj("");
  }

  return (
    <div
      className="mobil-tek-sutun"
      style={{
        display: "grid",
        // ÜÇÜNCÜ SÜTUN SABİT — `auto` DEĞİL. İçeriğe göre ölçülseydi (ve
        // ölçülüyordu) kaydetmeden sonra düğmeler değiştiği an sütun
        // genişliği değişir ve İKİ INPUT birden yana kayardı: "Yamayı
        // kaldır" belirip kaybolduğunda ~100px, "Kaydet" metni kısaldığında
        // ~30px. Serhat'ın gördüğü kayma buydu.
        //
        // 140px TAHMİN DEĞİL: düğme metinleri headless Chromium'da
        // panelin kendi .btn-sm kuralıyla (12px/600, padding 6px 11px)
        // ölçüldü — "Kaydediliyor…" 121px (en genişi), "Yamayı kaldır"
        // 115px, "Kaydedildi ✓" 110px. Ölçüm Ubuntu yerine DejaVu Sans ile
        // yapıldı; o font DAHA GENİŞ, yani sayı üst sınır.
        gridTemplateColumns: "minmax(150px,1fr) minmax(200px,1.6fr) 140px",
        gap: 12,
        alignItems: "start",
      }}
    >
      <div style={{ paddingTop: 8 }}>
        <span className="label" style={{ marginBottom: 0, display: "inline" }}>
          {alan.etiket}
        </span>
        {yamaliMi && (
          <span
            className="badge badge-lang"
            style={{ marginLeft: 8 }}
            title="Elle yamalı — senkron dokunamıyor"
          >
            yamalı
          </span>
        )}
        {alan.tip === "referans" && !stadyumAlani && !kadroMasasina && !ulkeAlani && !tdAlani && (
          <div className="cell-sub">kimlik (sayı)</div>
        )}
        {alan.sapma && (
          <div style={{ fontSize: 11, color: "var(--warning)", marginTop: 4 }}>
            Sağlayıcı artık &quot;{alan.saglayiciSonDeger}&quot; gönderiyor.
          </div>
        )}
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        {kadroMasasina ? (
          <div style={{ fontSize: 13, paddingTop: 8 }}>
            <div>
              Sağlayıcı kartındaki takım:{" "}
              <b>{alan.degerAd ?? (alan.deger ? `#${alan.deger}` : "yok")}</b>
            </div>
            {alan.aciklama && (
              <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                {alan.aciklama}
              </div>
            )}
            <a
              href="/teleskor/kadro"
              className="btn btn-sm"
              style={{ marginTop: 8, display: "inline-block" }}
            >
              Kadro Masası&apos;nı aç
            </a>
          </div>
        ) : gorselAlani ? (
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <div
              style={{
                width: 64,
                height: 64,
                flex: "0 0 64px",
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: onizlemeZemini ?? "var(--surface-2, #f4f4f5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              {dosya || alan.degerAd ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={dosya ?? alan.degerAd ?? ""}
                  alt=""
                  style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                />
              ) : (
                <span className="muted" style={{ fontSize: 11 }}>yok</span>
              )}
            </div>
            <div style={{ display: "grid", gap: 4, minWidth: 0 }}>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={(e) => dosyaSec(e.target.files?.[0])}
                style={{ fontSize: 12 }}
              />
              <span className="muted" style={{ fontSize: 11 }}>
                PNG, JPG, WebP ya da SVG, en fazla 4 MB. Kare görsel önerilir;
                256 piksele küçültülür.
              </span>
              {onizlemeZemini && (
                <span className="muted" style={{ fontSize: 11 }}>
                  {alan.alan === "logo_koyu_url"
                    ? "Uygulama ve web karanlık temada bu logoyu çizer. Boşsa varsayılan logo."
                    : "Uygulama ve web aydınlık temada bu logoyu çizer. Boşsa varsayılan logo."}
                </span>
              )}
            </div>
          </div>
        ) : renkAlani ? (
          <RenkGirdisi
            deger={deger}
            onDegis={(v) => {
              setDeger(v);
              yazmayaBasla();
            }}
            yamali={yamaliMi}
          />
        ) : tdAlani ? (
          <TeknikDirektorSecici
            // Kayıt sonrası yeniden kurulur: seçilenin "sayfasında" takımı
            // artık bu takım; eski künye ekranda kalmasın.
            key={`${alan.yama ?? ""}|${alan.deger ?? ""}`}
            deger={deger}
            degerAd={deger === (alan.yama ?? alan.deger ?? "") ? alan.degerAd ?? null : null}
            takimId={tur === "TEAM" ? id : undefined}
            onSec={(tdId) => {
              setDeger(String(tdId));
              yazmayaBasla();
            }}
          />
        ) : ulkeAlani ? (
          <UlkeSecici
            secili={deger ? { id: Number(deger), ad: ulkeAd ?? undefined, taslak: false } : null}
            onSec={(u) => {
              setDeger(String(u.id));
              setUlkeAd(u.ad ?? null);
              yazmayaBasla();
            }}
          />
        ) : stadyumAlani ? (
          <StadyumSecici
            deger={deger}
            takimId={tur === "TEAM" ? id : undefined}
            onSec={setDeger}
            onYazmayaBasla={yazmayaBasla}
          />
        ) : secenekler ? (
          <select
            className="input"
            value={deger}
            onChange={(e) => {
              setDeger(e.target.value);
              yazmayaBasla();
            }}
          >
            <option value="">Seçiniz</option>
            {deger !== "" &&
              !secenekler.some(
                (s) => s.kod.toLowerCase() === deger.toLowerCase(),
              ) && <option value={deger}>{deger} (tanınmayan değer)</option>}
            {secenekler.map((s) => (
              <option key={s.kod} value={s.kod}>
                {s.ad}
              </option>
            ))}
          </select>
        ) : (
          <input
            className="input"
            type={
              alan.tip === "tarih"
                ? "date"
                : alan.tip === "tamsayi"
                  ? "number"
                  : "text"
            }
            inputMode={alan.tip === "tamsayi" ? "numeric" : undefined}
            value={deger}
            onChange={(e) => {
              setDeger(e.target.value);
              yazmayaBasla();
            }}
          />
        )}
        {!kadroMasasina && (
          <input
            className="input"
            style={{ fontSize: 12 }}
            value={gerekce}
            placeholder="Gerekçe (zorunlu): bu değeri nereden aldın?"
            onChange={(e) => {
              setGerekce(e.target.value);
              yazmayaBasla();
            }}
          />
        )}
        {mesaj && (
          <div
            className={durum === "hata" ? undefined : "muted"}
            style={{
              fontSize: 11,
              ...(durum === "hata" ? { color: "var(--danger)" } : null),
            }}
          >
            {mesaj}
          </div>
        )}
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        {!kadroMasasina && (
          <button
            className="btn btn-sm"
            disabled={durum === "kaydediliyor"}
            onClick={() => (gorselAlani ? gorselYukle() : kaydet(false))}
          >
            {durum === "kaydediliyor"
              ? "Kaydediliyor…"
              : durum === "ok"
                ? "Kaydedildi ✓"
                : "Kaydet"}
          </button>
        )}
        {yamaliMi && (
          <button
            className="btn btn-sm"
            onClick={() => kaydet(true)}
            title="Yamayı kaldır — yamadan önceki değer (ya da sağlayıcının son gönderdiği) geri yazılır"
          >
            Yamayı kaldır
          </button>
        )}
      </div>
    </div>
  );
}

/** Görsel yükleme tavanı: ürün backend'inin önündeki nginx 6 MB gövde alıyor, Base64 ~1,33 kat. */
const AZAMI_GORSEL = 4 * 1024 * 1024;

/**
 * ÜLKE SEÇİCİ (motor V106) — oyuncunun Ülke alanı ve vatandaşlık listesi.
 * Ülke tablosu küçük; tek harften aranıyor, Türkçe harf şart değil.
 */
function UlkeSecici({
  secili,
  onSec,
  yerTutucu = "Ülke ara",
}: {
  secili: VeriUlkesi | null;
  onSec: (u: VeriUlkesi) => void;
  yerTutucu?: string;
}) {
  const [q, setQ] = useState("");
  const [sonuc, setSonuc] = useState<VeriUlkesi[]>([]);
  const [hata, setHata] = useState("");
  const sonAramaRef = useRef("");

  // Boş aramada liste efektte değil, kutuyu değiştiren yerde boşaltılır.
  function qDegisti(deger: string) {
    setQ(deger);
    if (!deger.trim()) setSonuc([]);
  }

  useEffect(() => {
    const ara = q.trim();
    sonAramaRef.current = ara;
    if (!ara) return;
    const zaman = setTimeout(() => {
      apiVeriUlkeler({ q: ara })
        .then((liste) => {
          if (sonAramaRef.current !== ara) return;
          setSonuc(liste);
          setHata("");
        })
        .catch((e) => {
          if (sonAramaRef.current !== ara) return;
          setHata(e instanceof ApiError ? e.message : "Arama başarısız.");
        });
    }, 250);
    return () => clearTimeout(zaman);
  }, [q]);

  return (
    <div style={{ display: "grid", gap: 6 }}>
      {secili && (
        <div style={{ fontSize: 13 }}>
          Seçili: <b>{secili.ad ?? `#${secili.id}`}</b>
        </div>
      )}
      <input
        className="input"
        value={q}
        placeholder={yerTutucu}
        onChange={(e) => qDegisti(e.target.value)}
      />
      {q.trim() && (
        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: 8,
            maxHeight: 220,
            overflowY: "auto",
          }}
        >
          {hata ? (
            <div style={{ fontSize: 12, padding: 10, color: "var(--danger)" }}>{hata}</div>
          ) : sonuc.length === 0 ? (
            <div className="muted" style={{ fontSize: 12, padding: 10 }}>
              Eşleşen ülke yok.
            </div>
          ) : (
            sonuc.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  onSec(u);
                  setQ("");
                  setSonuc([]);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  width: "100%",
                  textAlign: "left",
                  background: "none",
                  border: "none",
                  borderBottom: "1px solid var(--border)",
                  padding: "7px 10px",
                  cursor: "pointer",
                }}
              >
                {u.bayrak && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={u.bayrak} alt="" width={18} height={18} style={{ objectFit: "contain" }} />
                )}
                <span className="cell-title">{u.ad}</span>
                <span className="cell-sub" style={{ marginLeft: "auto" }}>#{u.id}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/**
 * VATANDAŞLIK DÜZELTMESİ (motor V106). Uygulamanın Bilgi kartında
 * "Vatandaşlık / İkinci vatandaşlık" satırları bu listeden: sıra önemli
 * (ilki birinci vatandaşlık). Sağlayıcının listesi ayrı tabloda ve her
 * senkronda baştan yazılıyor — düzeltme ayrı saklanıyor, uygulama onu öne
 * alıyor. Boş kaydedilirse uygulamada vatandaşlık gösterilmez.
 */
function VatandaslikDuzenle({
  oyuncuId,
  durum,
  onDegisti,
}: {
  oyuncuId: number;
  durum: VatandaslikDurumu;
  onDegisti: () => Promise<void>;
}) {
  const [liste, setListe] = useState<VeriUlkesi[]>(durum.duzeltme ?? durum.saglayici);
  const [gerekce, setGerekce] = useState(durum.gerekce ?? "");
  const [kayit, setKayit] = useState<Durum>("");
  const [mesaj, setMesaj] = useState("");

  // Kayıt başka bir alan kaydedilince de yeniden yükleniyor ve `durum` her
  // seferinde YENİ nesne. Nesneye bağlansaydı kaydedilmemiş seçim silinirdi
  // (denemede yaşandı: fotoğraf yüklenince seçilen ülke kayboldu, ardından
  // boş liste kaydedildi). İçerik değişince sıfırlanıyor.
  // Efekt yerine çizim sırasında (React'in "prop değişince durumu ayarla" kalıbı).
  const durumAnahtari = JSON.stringify(durum);
  const [oncekiDurumAnahtari, setOncekiDurumAnahtari] = useState(durumAnahtari);
  if (durumAnahtari !== oncekiDurumAnahtari) {
    setOncekiDurumAnahtari(durumAnahtari);
    setListe(durum.duzeltme ?? durum.saglayici);
    setGerekce(durum.gerekce ?? "");
  }

  const adlar = (l: VeriUlkesi[]) =>
    l.length === 0 ? "yok" : l.map((u) => u.ad ?? `#${u.id}`).join(", ");

  async function yaz(kaldir: boolean) {
    const ayni = (a: VeriUlkesi[], b: VeriUlkesi[]) =>
      a.length === b.length && a.every((u, i) => u.id === b[i].id);
    if (!kaldir && !durum.duzeltme && ayni(liste, durum.saglayici)) {
      setKayit("hata");
      setMesaj("Değişiklik yok: liste sağlayıcınınkiyle aynı.");
      return;
    }
    setKayit("kaydediliyor");
    setMesaj("");
    try {
      await apiVeriVatandaslikYaz(
        kaldir
          ? { id: oyuncuId, kaldir: true }
          : { id: oyuncuId, ulkeIdler: liste.map((u) => u.id), gerekce },
      );
      setKayit("ok");
    } catch (e) {
      setKayit("hata");
      setMesaj(e instanceof ApiError ? e.message : "Kaydedilemedi.");
      return;
    }
    try {
      await onDegisti();
    } catch {
      setMesaj("Kaydedildi. (Liste tazelenemedi — sayfayı yenile.)");
    }
  }

  function degisti(yeni: VeriUlkesi[]) {
    setListe(yeni);
    if (kayit !== "") setKayit("");
    if (mesaj !== "") setMesaj("");
  }

  return (
    <div
      className="mobil-tek-sutun"
      style={{
        marginTop: 16,
        paddingTop: 12,
        borderTop: "1px dashed var(--border)",
        display: "grid",
        gridTemplateColumns: "minmax(150px,1fr) minmax(200px,1.6fr) 140px",
        gap: 12,
        alignItems: "start",
      }}
    >
      <div style={{ paddingTop: 4 }}>
        <span className="label" style={{ marginBottom: 0, display: "inline" }}>
          Vatandaşlık
        </span>
        {durum.duzeltme && (
          <span className="badge badge-lang" style={{ marginLeft: 8 }}>
            yamalı
          </span>
        )}
        <div className="cell-sub">Sağlayıcı: {adlar(durum.saglayici)}</div>
        {durum.sapma && (
          <div style={{ fontSize: 11, color: "var(--warning)", marginTop: 4 }}>
            Sağlayıcının listesi düzeltmeden sonra değişti.
          </div>
        )}
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {liste.length === 0 && (
            <span className="muted" style={{ fontSize: 12 }}>
              Boş — kaydedilirse uygulamada vatandaşlık gösterilmez.
            </span>
          )}
          {liste.map((u, i) => (
            <span
              key={u.id}
              className="badge"
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              {i === 0 ? "1." : `${i + 1}.`} {u.ad ?? `#${u.id}`}
              {i > 0 && (
                <button
                  type="button"
                  title="Öne al"
                  onClick={() => {
                    const y = [...liste];
                    [y[i - 1], y[i]] = [y[i], y[i - 1]];
                    degisti(y);
                  }}
                  style={{ border: "none", background: "none", cursor: "pointer", padding: 0 }}
                >
                  ↑
                </button>
              )}
              <button
                type="button"
                title="Çıkar"
                onClick={() => degisti(liste.filter((x) => x.id !== u.id))}
                style={{ border: "none", background: "none", cursor: "pointer", padding: 0 }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
        {liste.length < 4 && (
          <UlkeSecici
            secili={null}
            yerTutucu="Vatandaşlık ekle: ülke ara"
            onSec={(u) => {
              if (!liste.some((x) => x.id === u.id)) degisti([...liste, u]);
            }}
          />
        )}
        <input
          className="input"
          style={{ fontSize: 12 }}
          value={gerekce}
          placeholder="Gerekçe (zorunlu): bu bilgiyi nereden aldın?"
          onChange={(e) => {
            setGerekce(e.target.value);
            if (kayit !== "") setKayit("");
          }}
        />
        {mesaj && (
          <div
            className={kayit === "hata" ? undefined : "muted"}
            style={{ fontSize: 11, ...(kayit === "hata" ? { color: "var(--danger)" } : null) }}
          >
            {mesaj}
          </div>
        )}
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <button
          className="btn btn-sm"
          disabled={kayit === "kaydediliyor"}
          onClick={() => yaz(false)}
        >
          {kayit === "kaydediliyor" ? "Kaydediliyor…" : kayit === "ok" ? "Kaydedildi ✓" : "Kaydet"}
        </button>
        {durum.duzeltme && (
          <button
            className="btn btn-sm"
            onClick={() => yaz(true)}
            title="Düzeltmeyi kaldır — uygulama sağlayıcının listesini gösterir"
          >
            Düzeltmeyi kaldır
          </button>
        )}
      </div>
    </div>
  );
}

function tarihKisa(s?: string): string {
  if (!s) return "";
  const d = new Date(s);
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/**
 * TEKNİK DİREKTÖR SEÇİCİ (motor V107). Arama taslak kayıtları göstermez (adı
 * takım sayfasında görünmez). Aranan kişi katalogda yoksa elle açılır;
 * açılan kayıt seçilir, alanın "Kaydet"i onu takıma bağlar.
 */
function TeknikDirektorSecici({
  deger,
  degerAd,
  takimId,
  onSec,
}: {
  deger: string;
  degerAd: string | null;
  takimId?: number;
  onSec: (id: number) => void;
}) {
  const [secili, setSecili] = useState<VeriTeknikDirektor | null>(null);
  const [q, setQ] = useState("");
  const [sonuc, setSonuc] = useState<VeriTeknikDirektor[]>([]);
  const [araniyor, setAraniyor] = useState(false);
  const [hata, setHata] = useState("");
  const sonAramaRef = useRef("");
  const [ekleAcik, setEkleAcik] = useState(false);
  const [yeniAd, setYeniAd] = useState("");
  const [yeniGerekce, setYeniGerekce] = useState("");
  const [ekleHata, setEkleHata] = useState("");
  const [cakisma, setCakisma] = useState(false);
  const [ekleniyor, setEkleniyor] = useState(false);

  // Mevcut değerin künyesi (TD sayfasındaki takımı, son kulübesi).
  // Geçersiz değerde seçimi silmek efekt yerine çizim sırasında; istek efektte.
  const [oncekiDeger, setOncekiDeger] = useState(deger);
  if (deger !== oncekiDeger) {
    setOncekiDeger(deger);
    if (alanKimligi(deger) === null) setSecili(null);
  }
  useEffect(() => {
    const n = alanKimligi(deger);
    if (n === null) return;
    let iptal = false;
    apiVeriTeknikDirektorler({ ids: [n] })
      .then((l) => {
        if (!iptal) setSecili(l[0] ?? null);
      })
      .catch(() => {
        if (!iptal) setSecili(null);
      });
    return () => {
      iptal = true;
    };
  }, [deger]);

  // Arama metni değişince ilk yazımlar (kısa aramada boşalt, değilse
  // "aranıyor") efekt yerine çizim sırasında; istek efektte.
  const [oncekiQ, setOncekiQ] = useState(q);
  if (q !== oncekiQ) {
    setOncekiQ(q);
    if (q.trim().length < 2) {
      setSonuc([]);
      setAraniyor(false);
    } else {
      setAraniyor(true);
    }
  }
  useEffect(() => {
    const ara = q.trim();
    sonAramaRef.current = ara;
    if (ara.length < 2) return;
    const zaman = setTimeout(() => {
      apiVeriTeknikDirektorler({ q: ara })
        .then((l) => {
          if (sonAramaRef.current !== ara) return;
          setSonuc(l);
          setHata("");
        })
        .catch((e) => {
          if (sonAramaRef.current !== ara) return;
          setHata(e instanceof ApiError ? e.message : "Arama başarısız.");
        })
        .finally(() => {
          if (sonAramaRef.current === ara) setAraniyor(false);
        });
    }, 300);
    return () => clearTimeout(zaman);
  }, [q]);

  function sec(t: VeriTeknikDirektor) {
    setSecili(t);
    onSec(t.id);
    setQ("");
    setSonuc([]);
    setEkleAcik(false);
  }

  async function ekle(yineDeAc: boolean) {
    const ad = yeniAd.trim();
    if (ad.length < 3) {
      setEkleHata("Ad en az 3 harf olmalı.");
      return;
    }
    if (yeniGerekce.trim().length < 3) {
      setEkleHata("Gerekçe zorunlu: bu teknik direktörü nereden öğrendin?");
      return;
    }
    setEkleniyor(true);
    setEkleHata("");
    try {
      const td = await apiVeriTeknikDirektorAc({
        ad,
        takimId,
        gerekce: yeniGerekce.trim(),
        yineDeAc,
      });
      sec(td);
      setYeniGerekce("");
    } catch (e) {
      setCakisma(e instanceof ApiError && e.status === 409);
      setEkleHata(e instanceof ApiError ? e.message : "Teknik direktör açılamadı.");
    } finally {
      setEkleniyor(false);
    }
  }

  const altYazi = (t: VeriTeknikDirektor) =>
    [
      t.takim ? `sayfasında: ${t.takim}` : "sayfasında takım yok",
      t.sonKulube ? `son kulübe: ${t.sonKulube} (${tarihKisa(t.sonKulubeTarihi)})` : null,
      t.ulke,
      t.elle ? "elle eklendi" : null,
      `#${t.id}`,
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <div style={{ display: "grid", gap: 6 }}>
      <div style={{ fontSize: 13 }}>
        {secili ? (
          <>
            <b>{secili.ad ?? `#${secili.id}`}</b>
            <div className="cell-sub">{altYazi(secili)}</div>
          </>
        ) : deger ? (
          <b>{degerAd ?? `#${deger}`}</b>
        ) : (
          <span className="muted">Teknik direktör yok</span>
        )}
      </div>
      <input
        className="input"
        value={q}
        placeholder="Teknik direktör ara (en az 2 harf)"
        onChange={(e) => setQ(e.target.value)}
      />
      {q.trim().length >= 2 && (
        <div style={{ border: "1px solid var(--border)", borderRadius: 8, maxHeight: 260, overflowY: "auto" }}>
          {hata ? (
            <div style={{ fontSize: 12, padding: 10, color: "var(--danger)" }}>{hata}</div>
          ) : araniyor ? (
            <div className="muted" style={{ fontSize: 12, padding: 10 }}>aranıyor…</div>
          ) : (
            <>
              {sonuc.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => sec(t)}
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    background: "none",
                    border: "none",
                    borderBottom: "1px solid var(--border)",
                    padding: "8px 10px",
                    cursor: "pointer",
                  }}
                >
                  <span className="cell-title">{t.ad}</span>
                  <span className="cell-sub">{altYazi(t)}</span>
                </button>
              ))}
              <div style={{ padding: 10, display: "grid", gap: 6 }}>
                {sonuc.length === 0 && (
                  <div className="muted" style={{ fontSize: 12 }}>Eşleşen teknik direktör yok.</div>
                )}
                {!ekleAcik && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setYeniAd(q.trim());
                      setEkleAcik(true);
                      setEkleHata("");
                      setCakisma(false);
                    }}
                  >
                    Listede yok: “{q.trim()}” adıyla yeni teknik direktör ekle
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
      {ekleAcik && (
        <div className="card-pad" style={{ border: "1px solid var(--border)", borderRadius: 8, display: "grid", gap: 6 }}>
          <div className="card-title" style={{ marginBottom: 0 }}>Yeni teknik direktör</div>
          <input
            className="input"
            value={yeniAd}
            placeholder="Ad soyad (zorunlu)"
            onChange={(e) => setYeniAd(e.target.value)}
          />
          <input
            className="input"
            value={yeniGerekce}
            placeholder="Gerekçe (zorunlu): bu bilgiyi nereden aldın?"
            onChange={(e) => setYeniGerekce(e.target.value)}
          />
          {ekleHata && <div style={{ fontSize: 12, color: "var(--danger)" }}>{ekleHata}</div>}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button className="btn btn-sm btn-primary" disabled={ekleniyor} onClick={() => ekle(false)}>
              {ekleniyor ? "Ekleniyor…" : "Ekle ve seç"}
            </button>
            {cakisma && (
              <button className="btn btn-sm" disabled={ekleniyor} onClick={() => ekle(true)}>
                Yine de ekle
              </button>
            )}
            <button className="btn btn-sm btn-ghost" onClick={() => setEkleAcik(false)}>
              Vazgeç
            </button>
          </div>
          <div className="muted" style={{ fontSize: 11 }}>
            Eklenen kayıt seçilir; takıma bağlamak için alanın Kaydet düğmesine bas.
          </div>
        </div>
      )}
    </div>
  );
}

const TD_DURUM: Record<VeriTdUyusmazlik["durum"], { ad: string; renk: string }> = {
  AYNI: { ad: "Aynı", renk: "var(--success)" },
  FARKLI: { ad: "Kulübede başkası", renk: "var(--danger)" },
  TEK_MAC: { ad: "Son maçta başkası", renk: "var(--warning)" },
  KAYIT_BOS: { ad: "Sayfada yok", renk: "var(--warning)" },
  KULUBE_YOK: { ad: "Kulübe bilgisi yok", renk: "var(--text-muted, #888)" },
};

/**
 * TEKNİK DİREKTÖR KONTROLÜ (motor V107): takım sayfasındaki TD ile son 3 maçın
 * kulübesi farklı olan takımlar. KARAR DEĞİL, KONTROL LİSTESİ: kulübedeki kişi
 * her zaman gerçek TD değil (ceza, lisans, yeni atama — Çorum FK ve İnegölspor
 * ölçümde böyle çıktı). Doğrusunu biliyorsan "Düzelt" takım kaydını açar.
 */
function TdKontrolKarti({
  liste,
  duzelt,
}: {
  liste: VeriTdUyusmazlik[];
  duzelt: (takimId: number) => void;
}) {
  const [hepsi, setHepsi] = useState(false);
  // Elle seçilmiş takımda karar verildi: sayılara ve "kontrol edilecekler"e girmez.
  const dikkat = liste.filter(
    (r) => !r.yamali && (r.durum === "FARKLI" || r.durum === "TEK_MAC" || r.durum === "KAYIT_BOS"),
  );
  const gorunen = hepsi ? liste : dikkat;
  const say = (d: VeriTdUyusmazlik["durum"]) => liste.filter((r) => !r.yamali && r.durum === d).length;
  const elle = liste.filter((r) => r.yamali).length;

  return (
    <div className="card card-pad">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div className="card-title">Teknik direktör kontrolü</div>
        <span className="muted" style={{ fontSize: 12.5 }}>
          {say("FARKLI") > 0 && <b style={{ color: "var(--danger)" }}>{say("FARKLI")} takımda kulübede başkası · </b>}
          {say("TEK_MAC") + say("KAYIT_BOS") > 0 && <>{say("TEK_MAC") + say("KAYIT_BOS")} kontrol edilmeli · </>}
          {say("AYNI")} aynı · {say("KULUBE_YOK")} takımda kulübe bilgisi yok
          {elle > 0 && <> · {elle} elle seçildi</>}
        </span>
      </div>
      <p className="muted" style={{ fontSize: 12, margin: "6px 0 12px" }}>
        Takım sayfasında görünen teknik direktör ile son maçlarda kulübede oturan kişi yan yana.
        Kulübedeki kişi her zaman gerçek teknik direktör değildir (ceza, lisans, yeni atama);
        bu liste kontrol içindir. Doğrusunu biliyorsan <b>Düzelt</b> ile takım kaydından seç.
      </p>
      {gorunen.length === 0 ? (
        <div className="muted" style={{ fontSize: 13 }}>Bu ligde kontrol edilecek takım yok.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Takım</th>
                <th>Durum</th>
                <th>Sayfada görünen</th>
                <th>Son maçlarda kulübede</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {gorunen.map((r) => (
                <tr key={r.takimId}>
                  <td>{r.takim}</td>
                  <td>
                    {r.yamali ? (
                      <span className="muted" style={{ fontWeight: 600, fontSize: 12.5, whiteSpace: "nowrap" }}>
                        Elle seçildi
                      </span>
                    ) : (
                      <span style={{ color: TD_DURUM[r.durum].renk, fontWeight: 600, fontSize: 12.5, whiteSpace: "nowrap" }}>
                        {TD_DURUM[r.durum].ad}
                      </span>
                    )}
                  </td>
                  <td>
                    {r.kayitTd ?? <span className="muted">yok</span>}
                    {r.yamali && (
                      <span className="badge badge-lang" style={{ marginLeft: 6 }} title="Veri Düzeltme ile seçildi">
                        elle
                      </span>
                    )}
                  </td>
                  <td style={{ fontSize: 12.5 }}>
                    {r.kulube.length === 0 ? (
                      <span className="muted">bilgi yok</span>
                    ) : (
                      r.kulube.map((k, i) => (
                        <div key={i}>
                          {k.td ?? `#${k.tdId}`} <span className="muted">{tarihKisa(k.tarih)}</span>
                        </div>
                      ))
                    )}
                  </td>
                  <td>
                    <button className="btn btn-sm" onClick={() => duzelt(r.takimId)}>
                      Düzelt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button className="btn btn-ghost btn-sm" style={{ marginTop: 10 }} onClick={() => setHepsi(!hepsi)}>
        {hepsi ? "Yalnız kontrol edilecekleri göster" : `Bütün takımları göster (${liste.length})`}
      </button>
    </div>
  );
}

/** "#RRGGBB" mi — motorun kabul ettiği biçim (V110). */
function gecerliRenk(v: string): boolean {
  return /^#?[0-9a-fA-F]{6}$/.test(v.trim());
}

/**
 * KULÜP RENGİ GİRDİSİ: renk seçici + metin kutusu (kulübün resmi sitesinden
 * kopyalanan "#A90432" doğrudan yapıştırılabilsin) + önizleme. Uygulamanın
 * maç ekranındaki çubuklar bu rengi alıyor; boşsa ev/deplasman rengine
 * düşüyor.
 */
function RenkGirdisi({
  deger,
  onDegis,
  yamali,
}: {
  deger: string;
  onDegis: (v: string) => void;
  yamali: boolean;
}) {
  const gecerli = deger === "" || gecerliRenk(deger);
  const hex = gecerliRenk(deger)
    ? `#${deger.trim().replace(/^#/, "").toUpperCase()}`
    : "#000000";
  return (
    <div style={{ display: "grid", gap: 4 }}>
      {/* flexWrap açıkça: telefonda kutu ile metin alt alta düşmesin. */}
      <div style={{ display: "flex", flexWrap: "nowrap", gap: 8, alignItems: "center" }}>
        <input
          type="color"
          value={hex}
          onChange={(e) => onDegis(e.target.value.toUpperCase())}
          aria-label="Renk seç"
          style={{
            width: 40,
            height: 34,
            padding: 0,
            border: "1px solid var(--border)",
            borderRadius: 6,
            background: "transparent",
            flex: "0 0 40px",
          }}
        />
        <input
          className="input"
          value={deger}
          placeholder="#A90432"
          onChange={(e) => onDegis(e.target.value)}
          style={{ fontFamily: "monospace", minWidth: 0, flex: 1 }}
        />
      </div>
      {!gecerli ? (
        <span style={{ fontSize: 11, color: "var(--danger)" }}>
          #RRGGBB biçiminde olmalı (ör. #A90432).
        </span>
      ) : (
        <span className="muted" style={{ fontSize: 11 }}>
          {yamali
            ? "Elle girildi; arma değişse de bu renk kalır."
            : deger === ""
              ? "Henüz hesaplanmadı ya da arma okunamadı."
              : "Armadan otomatik hesaplandı. Yanlışsa buradan düzelt."}
        </span>
      )}
    </div>
  );
}
