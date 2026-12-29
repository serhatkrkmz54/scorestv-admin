"use client";

import { useEffect, useState } from "react";
import { apiAkisDenetimi, apiIcerikKaldir, apiKaldirmaOnizleme, ApiError } from "@/lib/api-client";
import { cezaMetni, sureMetni, TUR_ADI } from "@/lib/akis-denetimi";
import { useEscIleKapat } from "@/lib/esc-kapat";
import { formatDate } from "@/lib/format";
import type { AkisDenetimOzeti, IcerikTuru, KaldirmaIstegi, KaldirmaOnizlemesi } from "@/lib/types";

export interface KaldirmaHedefi {
  tur: IcerikTuru;
  id: number;
  uyeId?: number;
  kullaniciAdi?: string;
}

type CezaSecimi = "ONERILEN" | "YOK" | "UYARI" | "HESAP" | `SUSTUR:${number}`;

/**
 * KALDIRMA PENCERESİ (V132) — gönderi, yorum ve sohbet mesajı için tek pencere.
 *
 * Sebep seçilince sunucu sıradaki cezayı söyler (hiçbir şey yazmaz); yönetici
 * değiştirebilir. Birden çok hedefte her üyenin İLK içeriği seçilen cezayı
 * alır, öbürleri "Önerilen" gider: sunucu uyarıdan önce paylaşılmış içeriği
 * cezasız kaldırıyor, aynı anda beş gönderi beş basamak saymıyor.
 */
export default function KaldirPenceresi({
  hedefler,
  sebep: ilkSebep,
  onKapat,
  onBitti,
}: {
  hedefler: KaldirmaHedefi[];
  sebep?: string;
  onKapat: () => void;
  /** Kaldırılanların kimlikleri (yarıda kalırsa yalnız kaldırılanlar). */
  onBitti: (idler: number[], ozet: string) => void;
}) {
  const [bilgi, setBilgi] = useState<AkisDenetimOzeti | null>(null);
  const [sebep, setSebep] = useState(ilkSebep ?? "");
  const [onizleme, setOnizleme] = useState<{ sebep: string; veri: KaldirmaOnizlemesi } | null>(null);
  const [ceza, setCeza] = useState<CezaSecimi>("ONERILEN");
  const [aciklama, setAciklama] = useState("");
  const [rozetAl, setRozetAl] = useState(true);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [biten, setBiten] = useState<number[]>([]);
  const kapat = () => (biten.length > 0 ? onBitti(biten, `${biten.length} içerik kaldırıldı.`) : onKapat());
  const pencere = useEscIleKapat(kapat);

  const ilk = hedefler[0];
  const uyeler = new Set(hedefler.map((h) => h.uyeId ?? h.id)).size;
  const tekUye = uyeler === 1;

  useEffect(() => {
    let iptal = false;
    apiAkisDenetimi().then(
      (o) => !iptal && setBilgi(o),
      (e) => !iptal && setHata(e instanceof ApiError ? e.message : "Sebepler alınamadı."),
    );
    return () => {
      iptal = true;
    };
  }, []);

  // Sebep hızlı değişince geç gelen eski cevap yenisini ezmesin.
  useEffect(() => {
    if (!sebep) return;
    let iptal = false;
    apiKaldirmaOnizleme(ilk.tur, ilk.id, sebep).then(
      (veri) => {
        if (iptal) return;
        setOnizleme({ sebep, veri });
        setHata(null);
      },
      (e) => !iptal && setHata(e instanceof ApiError ? e.message : "Ceza hesaplanamadı."),
    );
    return () => {
      iptal = true;
    };
  }, [sebep, ilk.tur, ilk.id]);

  const guncel = onizleme?.sebep === sebep ? onizleme.veri : null;
  const oneri = guncel?.oneri;
  const hesapOnerisi = oneri?.ceza === "HESAP";
  // Basamaklar bittiyse sunucu "Önerilen"i kabul etmez: yönetici elle seçmeli.
  const secilmeli = hesapOnerisi && ceza === "ONERILEN";
  const kural = bilgi?.sebepler.find((s) => s.kod === sebep)?.kural;
  const yonetici = guncel?.uye.yonetici === true;

  async function kaldir() {
    if (!sebep || !guncel || secilmeli) return;
    setMesgul(true);
    setHata(null);
    const gorulen = new Set<number>();
    const tamam = [...biten];
    let son = "";
    for (const h of hedefler) {
      if (tamam.includes(h.id)) {
        gorulen.add(h.uyeId ?? h.id);
        continue;
      }
      const ilkMi = !gorulen.has(h.uyeId ?? h.id);
      gorulen.add(h.uyeId ?? h.id);
      const istek: KaldirmaIstegi = {
        tur: h.tur,
        id: h.id,
        sebep,
        aciklama: aciklama.trim() || undefined,
        ceza: "ONERILEN",
        rozetAl,
      };
      if (ilkMi && ceza !== "ONERILEN") {
        if (ceza.startsWith("SUSTUR:")) {
          istek.ceza = "SUSTUR";
          istek.saat = Number(ceza.slice(7));
        } else {
          istek.ceza = ceza as KaldirmaIstegi["ceza"];
        }
      }
      try {
        const r = await apiIcerikKaldir(istek);
        tamam.push(h.id);
        if (ilkMi) son = `@${r.kullaniciAdi ?? "?"}: ${cezaMetni(r.ceza, r.saat)}`;
      } catch (e) {
        setBiten(tamam);
        setMesgul(false);
        const m = e instanceof ApiError ? e.message : "Kaldırılamadı.";
        setHata(
          tamam.length > 0 ? `${tamam.length} içerik kaldırıldı, sonraki kaldırılamadı: ${m}` : m,
        );
        return;
      }
    }
    onBitti(
      tamam,
      tamam.length === 1 ? `${TUR_ADI[ilk.tur]} kaldırıldı. ${son}` : `${tamam.length} içerik kaldırıldı.${tekUye ? ` ${son}` : ""}`,
    );
  }

  const sureler = [...new Set((bilgi?.basamaklar ?? []).filter((s) => s > 0))];

  return (
    <div ref={pencere} className="modal-overlay" style={{ zIndex: 110 }} onClick={kapat}>
      <div className="modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="card-title" style={{ margin: 0 }}>
            {hedefler.length === 1 ? `${TUR_ADI[ilk.tur]} kaldır` : `${hedefler.length} içeriği kaldır`}
            {tekUye && ilk.kullaniciAdi && (
              <span className="muted" style={{ fontWeight: 400, marginLeft: 8 }}>
                @{ilk.kullaniciAdi}
              </span>
            )}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={kapat}>
            Kapat
          </button>
        </div>
        <div className="card-pad">
          {hata && <div className="alert alert-error">{hata}</div>}

          <div className="field">
            <label className="label" htmlFor="kaldirma-sebebi">
              Sebep (kullanıcı görür)
            </label>
            <select
              id="kaldirma-sebebi"
              className="select"
              value={sebep}
              disabled={mesgul}
              onChange={(e) => {
                setSebep(e.target.value);
                setCeza("ONERILEN");
              }}
            >
              <option value="">Seç…</option>
              {bilgi?.sebepler.map((s) => (
                <option key={s.kod} value={s.kod}>
                  {s.ad}
                </option>
              ))}
            </select>
            {kural && (
              <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                {kural}
              </div>
            )}
          </div>

          <div className="field">
            <label className="label" htmlFor="kaldirma-aciklamasi">
              Açıklama (isteğe bağlı, kullanıcı görür)
            </label>
            <input
              id="kaldirma-aciklamasi"
              className="input"
              maxLength={160}
              value={aciklama}
              disabled={mesgul}
              onChange={(e) => setAciklama(e.target.value)}
              placeholder="Örn. Kuponunu Akış'taki Kupon bölümüyle paylaşabilirsin."
            />
          </div>

          {sebep && !guncel && !hata && (
            <div className="muted" style={{ fontSize: 13 }}>
              Ceza hesaplanıyor…
            </div>
          )}

          {guncel && oneri && (
            <>
              <div className="field">
                <label className="label" htmlFor="ceza-secimi">
                  Ceza
                </label>
                {yonetici ? (
                  <div style={{ fontSize: 13 }}>Yönetici hesabı: içerik kalkar, ceza verilmez.</div>
                ) : (
                  <select
                    id="ceza-secimi"
                    className="select"
                    value={ceza}
                    disabled={mesgul}
                    onChange={(e) => setCeza(e.target.value as CezaSecimi)}
                  >
                    <option value="ONERILEN">
                      {hesapOnerisi
                        ? "Ceza basamakları bitti, aşağıdan seç"
                        : tekUye
                          ? `Önerilen: ${cezaMetni(oneri.ceza, oneri.saat)}`
                          : "Önerilen (her üyenin kendi sırasına göre)"}
                    </option>
                    <option value="YOK">Yalnız kaldır, ceza yok</option>
                    <option value="UYARI">Uyarı</option>
                    {sureler.map((s) => (
                      <option key={s} value={`SUSTUR:${s}`}>
                        {sureMetni(s)} paylaşım yasağı
                      </option>
                    ))}
                    <option value="HESAP">Hesabı askıya al</option>
                  </select>
                )}
                {tekUye && !yonetici && (
                  <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                    {oneri.oncekiKapsam
                      ? "Bu içerik son uyarıdan önce paylaşılmış; yeni ihlal sayılmaz."
                      : oneri.basamak > 0
                        ? `Sıradaki basamak: ${oneri.basamak}. ihlal.`
                        : null}
                    {hedefler.length > 1 && !oneri.oncekiKapsam && " Seçilenlerin hepsi tek ihlal sayılır."}
                  </div>
                )}
              </div>

              {guncel.uye.onayli && (
                <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 12 }}>
                  <input
                    type="checkbox"
                    checked={rozetAl}
                    disabled={mesgul}
                    onChange={(e) => setRozetAl(e.target.checked)}
                  />
                  Onay rozetini de kaldır
                </label>
              )}

              {tekUye && guncel.gecmis.length > 0 && (
                <div style={{ fontSize: 12.5, marginBottom: 12 }}>
                  <div className="label">Önceki ihlalleri</div>
                  {guncel.gecmis.map((k) => (
                    <div key={k.id} className={k.gecerli ? undefined : "muted"} style={{ padding: "3px 0" }}>
                      {formatDate(k.zaman)} · {k.sebepAdi} · {cezaMetni(k.ceza, k.saat)}
                      {k.geriAlindi ? " (geri alındı)" : !k.gecerli && k.basamak > 0 ? " (süresi doldu)" : ""}
                    </div>
                  ))}
                </div>
              )}

              <div className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
                Kullanıcıya bildirim gider. Fotoğraf ve videolar kalıcı olarak silinir, içerik geri getirilemez.
              </div>
            </>
          )}

          <div className="form-actions">
            <button className="btn btn-danger" disabled={!guncel || mesgul || secilmeli} onClick={kaldir}>
              {mesgul
                ? `Kaldırılıyor…${hedefler.length > 1 ? ` ${biten.length}/${hedefler.length}` : ""}`
                : ceza === "HESAP"
                  ? "Kaldır ve hesabı askıya al"
                  : "Kaldır"}
            </button>
            <button className="btn btn-ghost" onClick={kapat} disabled={mesgul}>
              Vazgeç
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
