"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ApiError, apiOranDurumu, apiOranOyunlari, apiOranTazele, apiTeleskorUygulamaAyariKaydet } from "@/lib/api-client";
import type { OranDurumu, OranOyunu } from "@/lib/types";
import { useEscIleKapat } from "@/lib/esc-kapat";
import { Kutu, hataMetni, kutuSinifi, sayi, tarih } from "./premium/ortak";

/**
 * ORANLAR — maç oranlarının çekimi (api-1 `oran/`; ayrıntılı oyunlar V117, `docs/ORAN-AYRINTI.md`).
 *
 * <p>İki çekim var, ikisi de kredi harcar: PROGRAM (günün maç listesi + maç sonucu ve 2,5 alt/üst; zamanlanmış, gün
 * × spor kadar istek, günlük istek tavanı sunucunun `.env`'inde) ve "TÜM ORANLAR" AYRINTISI (maçın bütün oyunları;
 * kullanıcı açınca maç başına bir istek, günlük tavan ve aç/kapa Uygulama Ayarları'nda). Ekran: ayrıntının bugünkü
 * isteği / kredisi / tavanı (çubuk), son çekim ve son hata; programın durumu ve spor başına eşleşme; "Programı şimdi
 * çek" (onaylı, denetime geçer); ayrıntılarda görülen oyun adları (gün seçici, arama, grup ve spor süzgeci) —
 * Premium'a bağlanacak oyunları gerçek veriyle seçmek için.
 *
 * <p>KAYNAK (1 Ocak 2027, V139): iddaa bülteni (kredisiz) ya da kredili sağlayıcı; en üstteki düğme `oran_iddaa_acik`
 * ayarını değiştirir (Uygulama Ayarları'ndakinin aynısı). Açılınca bülten hemen çekilir; kapatılınca çekilmez
 * (kredi harcar), sunucu sıradaki okumada kendisi çeker. Sayaç ve tavanlar o anki kaynağın. Durum yanıtında
 * `kaynak` yoksa (V139 öncesi api-1) düğme çizilmez.
 *
 * <p>Oranlar sunucuda kapalıysa (`ORAN_ENABLED=false`) uçların hiçbiri yok (404). V117 öncesi api-1'de durum
 * `detay`'sız gelir, oyun listesi 404.
 */

const GUNLER = [1, 3, 7] as const;

/** Ayarların satırı Uygulama Ayarları'nda; bağlantı doğrudan o satıra kayar. */
const AYAR_BAGLANTISI = "/teleskor/ayarlar#ayar-oran_detay_gunluk_tavan";
const IDDAA_AYAR_BAGLANTISI = "/teleskor/ayarlar#ayar-oran_iddaa_detay_tavan";

function bulten(d: OranDurumu): boolean {
  return d.kaynak === "IDDAA";
}

const SPOR_ADI: Record<string, string> = { FUTBOL: "Futbol", BASKETBOL: "Basketbol" };

function sporAdi(s: string): string {
  return SPOR_ADI[s] ?? s;
}

/** Kullanım çubuğunun rengi: tavana yaklaştıkça sarı, dolunca kırmızı. */
function cubukRengi(oran: number): string {
  if (oran >= 1) return "var(--danger)";
  if (oran >= 0.8) return "var(--warning)";
  return "var(--success)";
}

function KullanimCubugu({ deger, tavan, etiket }: { deger: number; tavan: number; etiket: string }) {
  const oran = tavan > 0 ? Math.min(1, deger / tavan) : deger > 0 ? 1 : 0;
  const yuzde = Math.round(oran * 100);
  return (
    <div className="bar-row" style={{ gridTemplateColumns: "minmax(0, 160px) minmax(0, 1fr) auto" }}>
      <span className="bar-label" title={etiket}>
        {etiket}
      </span>
      <div
        className="bar-track"
        role="progressbar"
        aria-label={etiket}
        aria-valuemin={0}
        aria-valuemax={tavan}
        aria-valuenow={deger}
      >
        <div className="bar-fill" style={{ width: `${yuzde}%`, background: cubukRengi(oran) }} />
      </div>
      <span className="bar-val" style={{ minWidth: 88 }}>
        {sayi(deger)} / {sayi(tavan)}
      </span>
    </div>
  );
}

function TazeleOnayi({
  kredisiz,
  onKapat,
  onOnayla,
}: {
  kredisiz: boolean;
  onKapat: () => void;
  onOnayla: () => Promise<void>;
}) {
  const pencere = useEscIleKapat(onKapat);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  async function onayla() {
    setGonderiliyor(true);
    setHata(null);
    try {
      await onOnayla();
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : "Program çekilemedi.");
      setGonderiliyor(false);
    }
  }

  return (
    <div ref={pencere} className="modal-overlay" style={{ zIndex: 110 }} onClick={gonderiliyor ? undefined : onKapat}>
      <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <div className="card-title" style={{ margin: 0 }}>
            Programı şimdi çek
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onKapat} disabled={gonderiliyor}>
            Kapat
          </button>
        </div>
        <div className="card-pad">
          <div style={{ fontSize: 13, lineHeight: 1.45, marginBottom: 12 }}>
            {kredisiz ? (
              <>
                Bülten her spor için bir istekle hemen çekilir ve maçlarımızla eşleştirilir; kredi harcamaz. Birkaç saniye
                sürebilir; işlem Denetim Kaydı&apos;na geçer.
              </>
            ) : (
              <>
                Bugünün ve sonraki günlerin programı her spor için sağlayıcıdan hemen çekilir ve maçlarımızla
                eşleştirilir. Her istek programın günlük istek tavanından düşer ve kredi harcar (zamanlanmış çekim de
                aynı sayaca yazıyor). Birkaç saniye sürebilir; işlem Denetim Kaydı&apos;na geçer.
              </>
            )}
          </div>
          {hata && <div className="alert alert-error">{hata}</div>}
          <div className="form-actions">
            <button className="btn btn-primary" disabled={gonderiliyor} onClick={() => void onayla()} autoFocus>
              {gonderiliyor ? "Çekiliyor…" : "Çek"}
            </button>
            <button className="btn btn-ghost" onClick={onKapat} disabled={gonderiliyor}>
              Vazgeç
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Ayrıntılı oranların ("Tüm oranlar") bugünkü sayaçları. */
function DetayKarti({ d }: { d: OranDurumu }) {
  const x = d.detay;
  if (!x) {
    return (
      <div className="card card-pad">
        <div className="card-title">Tüm oranlar (maçın bütün oyunları)</div>
        <div className="alert alert-info" style={{ marginTop: 8 }}>
          Ayrıntılı oranların sayaçları için api-1&apos;in yeni sürümü (V117) gerekiyor; sunucunun durum yanıtında{" "}
          <code>detay</code> bölümü yok.
        </div>
      </div>
    );
  }
  const dolu = x.tavan > 0 && x.bugunIstek >= x.tavan;
  return (
    <div className="card card-pad" data-oran-detay>
      <div className="spread" style={{ gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
        <div className="card-title" style={{ margin: 0 }}>
          Tüm oranlar (maçın bütün oyunları)
        </div>
        <span className={x.acik ? "badge badge-published" : "badge badge-flag"}>{x.acik ? "Açık" : "Kapalı"}</span>
      </div>
      <div className="muted" style={{ fontSize: 12.5, marginBottom: 12 }}>
        Kullanıcı maç detayında &quot;Tüm oranlar&quot;ı açınca maç başına bir istek; çekilen ayrıntı saklanır, tazelik
        dolana kadar yeniden çekilmez. Tavan Türkiye gününe göre ve kalıcı sayaçta; dolunca yeni maç çekilmez, çekilmiş
        olanlar sunulur.
      </div>
      <div style={{ display: "grid", gap: 10, marginBottom: 14 }}>
        <KullanimCubugu deger={x.bugunIstek} tavan={x.tavan} etiket="Bugünkü ayrıntı isteği" />
      </div>
      {!x.acik && (
        <div className="alert alert-warning">
          &quot;Tüm oranlar&quot; kapalı: uygulama bağlantıyı çizmez, uç yeni çekim yapmaz.
        </div>
      )}
      {x.acik && x.tavan === 0 && (
        <div className="alert alert-warning">Günlük tavan 0: yeni çekim yok, yalnız saklanmış ayrıntılar sunulur.</div>
      )}
      {x.acik && dolu && x.tavan > 0 && (
        <div className="alert alert-warning">
          Bugünün tavanı doldu: yarına (Türkiye günü) kadar yeni maçın ayrıntısı çekilmez.
        </div>
      )}
      <div className={`stat-grid${kutuSinifi(bulten(d) ? 3 : 4)}`} style={{ marginBottom: 12 }}>
        <Kutu baslik="Bugünkü istek" deger={`${sayi(x.bugunIstek)} / ${sayi(x.tavan)}`} ipucu="Türkiye günü · tavana karşı" />
        {!bulten(d) && (
          <Kutu baslik="Bugünkü kredi" deger={sayi(x.bugunKredi)} ipucu="sağlayıcının bildirdiği, başarılı ya da değil" />
        )}
        <Kutu baslik="Saklanan maç" deger={sayi(x.macSayisi)} ipucu="ayrıntısı veritabanında olan" />
        <Kutu baslik="Şu an çekilen" deger={sayi(x.ucusta)} ipucu="uçuştaki istek" />
      </div>
      <div className="muted" style={{ fontSize: 13 }}>
        Son çekim: <b>{x.sonCekim ? tarih(x.sonCekim) : "henüz yok"}</b>
      </div>
      {x.sonHata && (
        <div className="alert alert-warning" style={{ marginTop: 8, overflowWrap: "anywhere" }} data-oran-son-hata>
          <b>Son hata</b>
          {x.sonHataAni ? ` (${tarih(x.sonHataAni)})` : ""}: {x.sonHata}
        </div>
      )}
      <div style={{ marginTop: 10, fontSize: 13 }}>
        Günlük tavan ve aç/kapa Uygulama Ayarları&apos;nda (Özellikler grubu: &quot;Tüm oranlar&quot;,{" "}
        {bulten(d)
          ? "\"iddaa bülteni: günde en çok kaç maçın bütün oyunları\""
          : "\"Tüm oranlar günlük istek tavanı\""}
        ):{" "}
        <Link href={bulten(d) ? IDDAA_AYAR_BAGLANTISI : AYAR_BAGLANTISI} style={{ color: "var(--brand)", fontWeight: 600 }}>
          Ayarlara git
        </Link>
      </div>
    </div>
  );
}

/** Kaynak: iddaa bülteni açık mı; düğme `oran_iddaa_acik` ayarını değiştirir. */
function KaynakKarti({ d, mesgul, onDegis }: { d: OranDurumu; mesgul: boolean; onDegis: (ac: boolean) => void }) {
  const acik = bulten(d);
  return (
    <div className="card card-pad" data-oran-kaynak>
      <div className="spread" style={{ gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
        <div style={{ display: "inline-flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <div className="card-title" style={{ margin: 0 }}>
            iddaa bülteni
          </div>
          <span className={acik ? "badge badge-published" : "badge badge-flag"}>{acik ? "Açık" : "Kapalı"}</span>
        </div>
        <button
          className={`btn btn-sm ${acik ? "btn-danger" : "btn-primary"}`}
          disabled={mesgul}
          onClick={() => onDegis(!acik)}
        >
          {mesgul ? "Değiştiriliyor…" : acik ? "iddaa bültenini kapat" : "iddaa bültenini aç"}
        </button>
      </div>
      <div className="muted" style={{ fontSize: 13 }}>
        {acik
          ? "Oranlar iddaa bülteninden geliyor: kredi harcamaz, kredili sağlayıcıya hiç istek gitmez. Belgesiz bir adres olduğu için bir gün kapanabilir; o zaman yalnız yeni oran gelmez, aşağıda son hata görünür."
          : "Oranlar kredili sağlayıcıdan geliyor. Sağlayıcı yanıt vermiyorsa iddaa bültenini açın."}
      </div>
    </div>
  );
}

/** Programın (günün maç listesi) durumu. */
function ProgramKarti({ d, onCek }: { d: OranDurumu; onCek: () => void }) {
  const sporlar = d.sporlar ?? [];
  return (
    <div className="card card-pad" data-oran-program>
      <div className="spread" style={{ gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
        <div className="card-title" style={{ margin: 0 }}>
          Program (günün maç listesi)
        </div>
        <button className="btn btn-primary btn-sm" onClick={onCek}>
          Programı şimdi çek
        </button>
      </div>
      <div className="muted" style={{ fontSize: 12.5, marginBottom: 12 }}>
        {bulten(d)
          ? "Maç sonucu ve 2,5 alt/üst oranları; yarım saatte bir, spor başına tek istekle bir hafta ilerisine kadar."
          : "Maç sonucu ve 2,5 alt/üst oranları; zamanlanmış çekim gün × spor kadar istek atar."}{" "}
        İstek tavanı sunucunun ayarında (.env), sayaç gün içinde bellekte.
      </div>
      <div style={{ display: "grid", gap: 10, marginBottom: 14 }}>
        <KullanimCubugu deger={d.bugunIstek} tavan={d.gunlukIstekTavani} etiket="Bugünkü program isteği" />
      </div>
      <div className={`stat-grid${kutuSinifi(bulten(d) ? 3 : 4)}`} style={{ marginBottom: 12 }}>
        <Kutu
          baslik="Bugünkü istek"
          deger={`${sayi(d.bugunIstek)} / ${sayi(d.gunlukIstekTavani)}`}
          ipucu={`sayaç günü ${d.gun}`}
        />
        {!bulten(d) && <Kutu baslik="Bugünkü kredi" deger={sayi(d.bugunKredi)} ipucu="program istekleri" />}
        <Kutu
          baslik="Son tur"
          deger={`${sayi(d.sonTurEslesen)} / ${sayi(d.sonTurMac)}`}
          ipucu="eşleşen / programdaki maç"
        />
        <Kutu baslik="Son tazeleme" deger={d.sonTazeleme ? tarih(d.sonTazeleme) : "—"} ipucu="başarılı son çekim" />
      </div>
      {d.sonHata && (
        <div className="alert alert-warning" style={{ overflowWrap: "anywhere" }}>
          <b>Son hata</b>
          {d.sonHataAni ? ` (${tarih(d.sonHataAni)})` : ""}: {d.sonHata}
        </div>
      )}
      {sporlar.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Spor</th>
                <th style={{ textAlign: "right" }}>Programda</th>
                <th style={{ textAlign: "right" }}>Fikstürde</th>
                <th style={{ textAlign: "right" }}>Eşleşen</th>
                <th>Eşleşmeyen (örnek)</th>
              </tr>
            </thead>
            <tbody>
              {sporlar.map((s) => (
                <tr key={s.spor}>
                  <td>{sporAdi(s.spor)}</td>
                  <td style={{ textAlign: "right" }}>{sayi(s.programda)}</td>
                  <td style={{ textAlign: "right" }}>{sayi(s.fiksturde)}</td>
                  <td style={{ textAlign: "right" }}>{sayi(s.eslesen)}</td>
                  <td style={{ minWidth: 220 }}>
                    {s.eslesmeyen.length === 0 ? (
                      <span className="muted">—</span>
                    ) : (
                      <div style={{ display: "grid", gap: 2, fontSize: 12.5 }}>
                        {s.eslesmeyen.map((e, i) => (
                          <span key={i}>{e}</span>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Ayrıntılarda görülen oyun adları — gün seçici, arama, grup ve spor süzgeci. */
function OyunlarKarti() {
  const [gun, setGun] = useState<number>(7);
  const [surum, setSurum] = useState(0);
  const [veri, setVeri] = useState<{ anahtar: string; gun: number; l: OranOyunu[] } | null>(null);
  const [hata, setHata] = useState<{ anahtar: string; metin: string; kod: number | null } | null>(null);
  const [arama, setArama] = useState("");
  const [grup, setGrup] = useState("");
  const [spor, setSpor] = useState("");

  const anahtar = `${gun}|${surum}`;

  useEffect(() => {
    let iptal = false;
    const istenen = `${gun}|${surum}`;
    apiOranOyunlari(gun).then(
      (l) => {
        if (iptal) return;
        setVeri({ anahtar: istenen, gun, l });
        setHata(null);
      },
      (e) => {
        if (iptal) return;
        const kod = e instanceof ApiError ? e.status : null;
        setHata({
          anahtar: istenen,
          kod,
          metin:
            kod === 404
              ? "Oyun listesi için api-1'in yeni sürümü (V117) gerekiyor; sunucu bu ucu henüz tanımıyor."
              : hataMetni(e),
        });
      },
    );
    return () => {
      iptal = true;
    };
  }, [gun, surum]);

  // Yalnız bu günün yanıtı süzgece girer; gün değişince eski liste soluk kalır.
  const l = veri?.l ?? null;
  const bayat = !!veri && veri.anahtar !== anahtar;
  const hataBu = hata && hata.anahtar === anahtar ? hata : null;

  const gruplar = useMemo(() => {
    const k = new Set<string>();
    for (const o of l ?? []) for (const g of o.gruplar) k.add(g);
    return [...k].sort((a, b) => a.localeCompare(b, "tr"));
  }, [l]);
  const sporlar = useMemo(() => [...new Set((l ?? []).map((o) => o.spor))].sort(), [l]);

  const suzulmus = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase("tr");
    return (l ?? []).filter(
      (o) =>
        (!grup || o.gruplar.includes(grup)) &&
        (!spor || o.spor === spor) &&
        (!q ||
          o.ad.toLocaleLowerCase("tr").includes(q) ||
          o.secenekler.some((s) => s.toLocaleLowerCase("tr").includes(q))),
    );
  }, [l, arama, grup, spor]);

  return (
    <div className="card card-pad" data-oran-oyunlar>
      <div className="spread" style={{ gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
        <div className="card-title" style={{ margin: 0 }}>
          Görülen oyun adları
        </div>
        <div style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
          {GUNLER.map((g) => (
            <button
              key={g}
              className={`btn btn-sm ${gun === g ? "btn-primary" : "btn-ghost"}`}
              aria-pressed={gun === g}
              onClick={() => setGun(g)}
            >
              Son {g} gün
            </button>
          ))}
          <button className="btn btn-ghost btn-sm" onClick={() => setSurum((x) => x + 1)}>
            Yenile
          </button>
        </div>
      </div>
      <div className="muted" style={{ fontSize: 12.5, marginBottom: 12 }}>
        Son günlerde çekilmiş ayrıntılardaki farklı oyunlar, en çok maçta görülen önce (en çok 500). Adlar sağlayıcının;
        Premium&apos;a bağlanacak oyunları (korner, kart, handikap…) gerçek veriyle seçmek için. Aynı maçta iki kez geçen
        oyun o maçta bir sayılır.
      </div>
      <div className="filters-bar" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <input
          className="input"
          type="search"
          aria-label="Oyun ya da seçenek ara"
          placeholder="Oyun ya da seçenek ara (örn. korner)"
          value={arama}
          onChange={(e) => setArama(e.target.value)}
          style={{ flex: "1 1 220px", minWidth: 0, maxWidth: 360 }}
        />
        <select
          className="select"
          aria-label="Grup"
          value={grup}
          onChange={(e) => setGrup(e.target.value)}
          style={{ flex: "0 1 200px", minWidth: 0 }}
        >
          <option value="">Bütün gruplar</option>
          {gruplar.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
          {grup && !gruplar.includes(grup) && <option value={grup}>{grup}</option>}
        </select>
        {sporlar.length > 1 && (
          <select
            className="select"
            aria-label="Spor"
            value={spor}
            onChange={(e) => setSpor(e.target.value)}
            style={{ flex: "0 1 160px", minWidth: 0 }}
          >
            <option value="">Bütün sporlar</option>
            {sporlar.map((s) => (
              <option key={s} value={s}>
                {sporAdi(s)}
              </option>
            ))}
          </select>
        )}
      </div>
      {hataBu && (
        <div className={hataBu.kod === 503 ? "alert alert-warning" : "alert alert-error"} data-oran-oyun-hata>
          {hataBu.metin}
          {hataBu.kod === 503 && gun > 1 && (
            <div style={{ marginTop: 6 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setGun(GUNLER[0])}>
                Son 1 güne bak
              </button>
            </div>
          )}
        </div>
      )}
      {!l ? (
        !hataBu && <div className="muted">Yükleniyor…</div>
      ) : (
        <div aria-busy={bayat} style={{ opacity: bayat ? 0.55 : 1, transition: "opacity 0.15s" }}>
          <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>
            {l.length === 0
              ? `Son ${veri?.gun} günde çekilmiş ayrıntı yok.`
              : `${sayi(l.length)} oyun${suzulmus.length !== l.length ? ` · süzgeçte ${sayi(suzulmus.length)}` : ""}`}
            {bayat ? " · yükleniyor…" : ""}
          </div>
          {l.length > 0 &&
            (suzulmus.length === 0 ? (
              <div className="muted">Bu süzgeçte oyun yok.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Oyun</th>
                      <th>Spor</th>
                      <th>Grup</th>
                      <th>Seçenekler</th>
                      <th style={{ textAlign: "right" }}>Kaç maçta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suzulmus.map((o) => (
                      <tr key={`${o.spor}|${o.ad}`}>
                        <td style={{ minWidth: 180 }}>
                          <div className="cell-title">{o.ad}</div>
                        </td>
                        <td>{sporAdi(o.spor)}</td>
                        <td style={{ minWidth: 120 }}>
                          <span style={{ display: "inline-flex", gap: 4, flexWrap: "wrap" }}>
                            {o.gruplar.map((g) => (
                              <span key={g} className="badge">
                                {g}
                              </span>
                            ))}
                          </span>
                        </td>
                        <td style={{ minWidth: 200, fontSize: 12.5 }}>
                          {o.secenekler.length > 12
                            ? `${o.secenekler.slice(0, 12).join(" · ")} · +${o.secenekler.length - 12}`
                            : o.secenekler.join(" · ")}
                        </td>
                        <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{sayi(o.macSayisi)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

export default function TeleskorOranlarClient() {
  const [surum, setSurum] = useState(0);
  const [durum, setDurum] = useState<OranDurumu | null>(null);
  const [hata, setHata] = useState<{ metin: string; kod: number | null } | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [onay, setOnay] = useState(false);
  const [degisiyor, setDegisiyor] = useState(false);

  useEffect(() => {
    let iptal = false;
    apiOranDurumu().then(
      (d) => {
        if (iptal) return;
        setDurum(d);
        setHata(null);
      },
      (e) => {
        if (iptal) return;
        const kod = e instanceof ApiError ? e.status : null;
        setHata({
          kod,
          metin:
            kod === 404
              ? "Oranlar bu api-1'de kapalı (ORAN_ENABLED=false): oran uçları hiç yok. Açmak için sunucunun .env " +
                "dosyasında oran ayarları doldurulup uygulama yeniden başlatılmalı."
              : hataMetni(e),
        });
      },
    );
    return () => {
      iptal = true;
    };
  }, [surum]);

  async function tazele() {
    const d = await apiOranTazele();
    setDurum(d);
    setHata(null);
    setOnay(false);
    const sporMetni = (d.sporlar ?? []).map((s) => `${sporAdi(s.spor)} ${s.eslesen}/${s.programda}`).join(", ");
    setBilgi(
      `Program çekildi: ${sayi(d.sonTurEslesen)} / ${sayi(d.sonTurMac)} maç eşleşti` +
        (sporMetni ? ` (${sporMetni})` : "") +
        ` · bugün ${sayi(d.bugunIstek)} / ${sayi(d.gunlukIstekTavani)} istek.` +
        (d.sonHata && d.sonHataAni && Date.now() - new Date(d.sonHataAni).getTime() < 60_000
          ? " Son hata yeni: aşağıda."
          : ""),
    );
  }

  async function kaynakDegis(ac: boolean) {
    if (!ac && !window.confirm("iddaa bülteni kapatılsın mı? Oranlar kredili sağlayıcıdan gelir; eldeki oranlar silinmez.")) {
      return;
    }
    setDegisiyor(true);
    setBilgi(null);
    try {
      await apiTeleskorUygulamaAyariKaydet("oran_iddaa_acik", {
        deger: String(ac),
        reason: ac ? "Oranlar sayfasından açıldı" : "Oranlar sayfasından kapatıldı",
      });
      if (ac) {
        await tazele();
      } else {
        setBilgi("iddaa bülteni kapatıldı; oranlar kredili sağlayıcıdan gelecek.");
        setSurum((x) => x + 1);
      }
    } catch (e) {
      setHata({ kod: e instanceof ApiError ? e.status : null, metin: hataMetni(e) });
      setSurum((x) => x + 1);
    } finally {
      setDegisiyor(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div className="card card-pad" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ flex: "1 1 320px", minWidth: 0 }}>
          <div className="card-title" style={{ marginBottom: 4 }}>
            Maç oranları
          </div>
          <div className="muted" style={{ fontSize: 13 }}>
            İki çekim var: günün programı (maç sonucu, 2,5 alt/üst) ve kullanıcı açınca maçın bütün oyunları
            (&quot;Tüm oranlar&quot;). Uygulamada kaynak gösterilmez.
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={() => setSurum((x) => x + 1)}>
          Yenile
        </button>
      </div>
      {hata && <div className="alert alert-error">{hata.metin}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}
      {!durum ? (
        !hata && <div className="card card-pad muted">Yükleniyor…</div>
      ) : (
        <>
          {durum.kaynak && <KaynakKarti d={durum} mesgul={degisiyor} onDegis={(ac) => void kaynakDegis(ac)} />}
          <DetayKarti d={durum} />
          <ProgramKarti
            d={durum}
            onCek={() => {
              setBilgi(null);
              setOnay(true);
            }}
          />
        </>
      )}
      {(durum || hata?.kod !== 404) && <OyunlarKarti />}
      {onay && <TazeleOnayi kredisiz={!!durum && bulten(durum)} onKapat={() => setOnay(false)} onOnayla={tazele} />}
    </div>
  );
}
